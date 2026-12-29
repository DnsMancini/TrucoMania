// TrucoMania - Autenticação do Socket.IO com Firebase Auth
(function () {
  'use strict';

  if (typeof io !== 'function') {
    console.error('[SOCKET-AUTH] Socket.IO não carregou.');
    return;
  }

  const originalIo = io;
  let currentSocket = null;
  let authListenerRegistered = false;
  let authStateObserverRegistered = false;
  let authStateInitialized = false;
  let authStateUser = null;
  const protectedEvents = new Set(['createRoom', 'joinRoom', 'randomMatch', 'reconnectToGame', 'leaveRoom', 'playCard', 'callBet', 'respondBet', 'respondMaoDe11', 'fleeHand', 'refreshPlayerProfile']);

  function requestSocketAuthentication(socket, token) {
    return new Promise((resolve) => {
      let settled = false;
      let timeoutId = null;
      const finish = (response) => {
        if (settled) return;
        settled = true;
        if (timeoutId) clearTimeout(timeoutId);
        resolve(response || { error: 'Resposta de autenticação vazia.' });
      };
      timeoutId = setTimeout(() => finish({ error: 'Tempo limite ao autenticar o socket.' }), 10000);
      socket.__trucoOriginalEmit('authenticate', token, finish);
    });
  }

  async function authenticateSocket(socket, reason) {
    if (!socket || !socket.connected) return false;
    if (typeof firebase === 'undefined' || !firebase.auth) {
      console.warn('[SOCKET-AUTH] Firebase Auth indisponível.');
      return false;
    }

    const initialUser = firebase.auth().currentUser;
    if (!initialUser) {
      console.info('[SOCKET-AUTH] Aguardando restauração da sessão Firebase.');
      return null;
    }

    if (socket.__trucoAuthPromise) return socket.__trucoAuthPromise;

    socket.__trucoAuthPromise = (async () => {
      socket.__trucoAuthRetrying = true;
      try {
        let authUser = initialUser;
        let token;
        try {
          token = await authUser.getIdToken();
        } catch (tokenError) {
          console.warn('[SOCKET-AUTH] Token ainda não disponível; tentando renovação controlada:', tokenError.message);
          await new Promise(resolve => setTimeout(resolve, 250));
          token = await authUser.getIdToken(true);
        }
        if (!socket.connected) return false;

        for (let attempt = 0; attempt < 3; attempt += 1) {
          const activeUser = firebase.auth().currentUser;
          if (!activeUser) return false;
          if (activeUser.uid === authUser.uid) break;
          authUser = activeUser;
          token = await authUser.getIdToken();
          if (!socket.connected) return false;
        }

        const latestUser = firebase.auth().currentUser;
        if (!latestUser || latestUser.uid !== authUser.uid) {
          socket.disconnect();
          socket.connect();
          return false;
        }

        let response = await requestSocketAuthentication(socket, token);
        if (!socket.connected) return false;

        // Uma rejeição isolada pode ocorrer quando o Chrome acabou de restaurar
        // a sessão anônima e o SDK ainda está renovando o ID token. Atualize uma
        // única vez antes de tratar a sessão como inválida.
        if (!response?.ok && response?.code !== 'ACCOUNT_BANNED' && response?.code !== 'RATE_LIMITED' && response?.error !== 'Tempo limite ao autenticar o socket.') {
          const activeUser = firebase.auth().currentUser;
          if (!activeUser) {
            response = { error: 'Sessão Firebase indisponível.' };
          } else {
            authUser = activeUser;
            const refreshedToken = await authUser.getIdToken(true);
            if (!socket.connected) return false;
            console.warn('[SOCKET-AUTH] Primeira validação recusada; repetindo uma vez com ID token renovado.');
            response = await requestSocketAuthentication(socket, refreshedToken);
          }
        }

        if (response?.ok) {
          socket.__trucoAuthUid = authUser.uid;
          socket.__trucoAuthPendingError = null;
          console.info('[SOCKET-AUTH] Socket autenticado:', reason || 'ok');
          return true;
        }

        console.error('[SOCKET-AUTH] Falha definitiva na autenticação:', response?.error || 'resposta inválida');
        document.dispatchEvent(new CustomEvent('truco-auth-required', {
          detail: { reason: 'socket-auth-rejected', message: response?.error || 'Sessão inválida' }
        }));
        return false;
      } catch (error) {
        console.error('[SOCKET-AUTH] Erro ao obter/validar token:', error.message);
        document.dispatchEvent(new CustomEvent('truco-auth-required', {
          detail: { reason: 'socket-auth-unavailable', message: error.message }
        }));
        return false;
      } finally {
        socket.__trucoAuthRetrying = false;
        socket.__trucoAuthPromise = null;
      }
    })();

    return socket.__trucoAuthPromise;
  }

  function flushQueue(socket, ok) {
    const queue = socket.__trucoAuthQueue || [];
    socket.__trucoAuthQueue = [];
    if (!queue.length) return;

    queue.forEach((entry) => {
      if (entry.timeoutId) clearTimeout(entry.timeoutId);
      if (!ok) {
        const callback = typeof entry.args[entry.args.length - 1] === 'function' ? entry.args[entry.args.length - 1] : null;
        callback?.({ error: 'Sessão não autenticada. Faça login novamente.', code: 'AUTH_REQUIRED' });
        return;
      }
      socket.__trucoOriginalEmit(...entry.args);
    });
  }

  function completeAuthentication(socket, reason) {
    return authenticateSocket(socket, reason).then((ok) => {
      if (!socket.connected) return false;
      // null significa que o Firebase ainda está restaurando a sessão. A fila
      // permanece intacta até onIdTokenChanged informar usuário ou logout.
      if (ok === null) return false;
      socket.__trucoManiaAuthenticated = ok;
      flushQueue(socket, ok);
      if (ok && socket.__trucoRoomsLoadedUid !== socket.__trucoAuthUid) {
        socket.__trucoRoomsLoadedUid = socket.__trucoAuthUid;
        socket.__trucoOriginalEmit('getRooms');
      }
      return ok;
    });
  }

  function installAuthListener() {
    if (authListenerRegistered || typeof firebase === 'undefined' || !firebase.auth) return;
    authListenerRegistered = true;

    const authInstance = firebase.auth();

    // O observador de estado confirma quando a restauração da persistência
    // terminou. Um onIdTokenChanged(null) isolado antes disso não prova logout.
    if (!authStateObserverRegistered && typeof authInstance.onAuthStateChanged === 'function') {
      authStateObserverRegistered = true;
      authInstance.onAuthStateChanged((user) => {
        authStateInitialized = true;
        const activeUser = authInstance.currentUser || firebase.auth().currentUser;
        // Um callback nulo atrasado não pode derrubar uma sessão que já foi
        // restaurada/reativada pelo Firebase.
        const resolvedUser = user || activeUser || null;
        authStateUser = resolvedUser;
        const socket = currentSocket;
        if (!socket) return;

        if (resolvedUser) {
          if (socket.connected) completeAuthentication(socket, 'estado de autenticação restaurado');
          else socket.connect();
          return;
        }

        socket.__trucoManiaAuthenticated = false;
        socket.__trucoAuthUid = null;
        socket.__trucoRoomsLoadedUid = null;
        flushQueue(socket, false);
        if (socket.connected) socket.disconnect();
        document.dispatchEvent(new CustomEvent('truco-auth-required', {
          detail: { reason: 'firebase-session-missing' }
        }));
      });
    }

    authInstance.onIdTokenChanged(async (user) => {
      const socket = currentSocket;
      if (!user) {
        // Quando onAuthStateChanged existe, ele é a fonte única para decidir
        // logout. onIdTokenChanged(null) pode chegar duplicado ou fora de ordem.
        if (authStateObserverRegistered) return;
        if (!authStateInitialized) {
          console.info('[SOCKET-AUTH] Ignorando estado nulo inicial até confirmar a restauração Firebase.');
          return;
        }
        authStateUser = null;
        if (!socket) return;
        socket.__trucoManiaAuthenticated = false;
        socket.__trucoAuthUid = null;
        socket.__trucoRoomsLoadedUid = null;
        // Só é logout depois de o observador de estado confirmar a inicialização.
        flushQueue(socket, false);
        if (socket.connected) socket.disconnect();
        document.dispatchEvent(new CustomEvent('truco-auth-required', {
          detail: { reason: 'firebase-session-missing' }
        }));
        return;
      }

      authStateUser = user;
      authStateInitialized = true;
      if (!socket) return;

      // onIdTokenChanged também dispara em renovação periódica do token.
      // Para a mesma conta, a sessão Socket.IO já autenticada continua válida;
      // reconectar aqui derrubava polling/WebSocket e interrompia eventos da mesa.
      if (socket.connected && socket.__trucoManiaAuthenticated && socket.__trucoAuthUid === user.uid) {
        return;
      }

      // Troca real de conta exige um socket novo, pois o servidor não aceita
      // autenticação de outra identidade na mesma conexão.
      if (socket.connected && socket.__trucoManiaAuthenticated && socket.__trucoAuthUid !== user.uid) {
        socket.__trucoManiaAuthenticated = false;
        socket.__trucoAuthUid = null;
        socket.__trucoRoomsLoadedUid = null;
        socket.disconnect();
        socket.connect();
      } else if (socket.connected) {
        // O socket pode ter conectado antes do login. Autentique assim que
        // Firebase entregar a primeira identidade, sem esperar um clique/jogada.
        completeAuthentication(socket, 'login concluído');
      } else {
        // O logout encerra a conexão; um login posterior precisa reabri-la.
        socket.connect();
      }
    });
  }

  window.io = function (...args) {
    const socket = originalIo(...args);
    currentSocket = socket;

    socket.__trucoManiaAuthenticated = false;
    socket.__trucoAuthUid = null;
    socket.__trucoRoomsLoadedUid = null;
    socket.__trucoAuthQueue = [];
    socket.__trucoAuthPromise = null;
    socket.__trucoOriginalEmit = socket.emit.bind(socket);

    socket.emit = function (eventName, ...eventArgs) {
      if (protectedEvents.has(eventName) && !socket.__trucoManiaAuthenticated) {
        const queuedEvent = { eventName, args: [eventName, ...eventArgs], timeoutId: null };
        socket.__trucoAuthQueue.push(queuedEvent);
        // Uma sessão Firebase que não restaura não pode deixar o botão de
        // criação/entrada preso para sempre. Remova apenas este evento da fila
        // antes de devolver o erro, evitando que ele seja executado mais tarde.
        queuedEvent.timeoutId = setTimeout(() => {
          const queue = socket.__trucoAuthQueue || [];
          const index = queue.indexOf(queuedEvent);
          if (index < 0) return;
          queue.splice(index, 1);
          const callback = typeof eventArgs[eventArgs.length - 1] === 'function'
            ? eventArgs[eventArgs.length - 1]
            : null;
          console.error('[SOCKET-AUTH] Tempo esgotado aguardando autenticação:', eventName);
          document.dispatchEvent(new CustomEvent('truco-auth-required', {
            detail: { reason: 'protected-event-timeout', eventName }
          }));
          callback?.({ error: 'Tempo esgotado ao validar sua sessão. Faça login novamente.', code: 'AUTH_REQUIRED' });
        }, 22000);
        console.warn('[SOCKET-AUTH] Evento protegido aguardando autenticação:', eventName);

        // Se o socket foi desconectado após uma falha anterior, reabra-o.
        // O listener "connect" autenticará a sessão e liberará a fila.
        if (!socket.connected) {
          const activeUser = firebase.auth().currentUser;
          if (authStateInitialized && !authStateUser && !activeUser) {
            flushQueue(socket, false);
            document.dispatchEvent(new CustomEvent('truco-auth-required', {
              detail: { reason: 'protected-event-without-session' }
            }));
            return socket;
          }
          socket.connect();
          return socket;
        }

        completeAuthentication(socket, 'evento protegido');
        return socket;
      }
      return socket.__trucoOriginalEmit(eventName, ...eventArgs);
    };

    socket.on('connect', () => {
      return completeAuthentication(socket, 'conexão');
    });

    socket.on('authError', (data) => {
      if (socket.__trucoAuthRetrying) {
        socket.__trucoAuthPendingError = data || null;
        console.warn('[SOCKET-AUTH] Rejeição inicial recebida; aguardando tentativa única com token renovado.');
        return;
      }
      socket.__trucoManiaAuthenticated = false;
      socket.__trucoAuthUid = null;
      socket.__trucoRoomsLoadedUid = null;
      flushQueue(socket, false);
      console.error('[SOCKET-AUTH] Servidor recusou a sessão:', data?.message || 'Sessão inválida');
      // Não mantenha o jogador no lobby com ações protegidas indisponíveis.
      document.dispatchEvent(new CustomEvent('truco-auth-required', {
        detail: { reason: 'socket-auth-rejected', message: data?.message || 'Sessão inválida' }
      }));
    });

    socket.on('disconnect', () => {
      socket.__trucoManiaAuthenticated = false;
    });

    installAuthListener();
    return socket;
  };

  installAuthListener();
  console.info('[SOCKET-AUTH] Ponte Firebase → Socket.IO instalada.');
})();

// Compatibilidade interna: o painel visual foi removido, mas o motor da partida
// ainda usa estes dois nós para manter rodada/status sem quebrar o fluxo do jogo.
(function ensureGameStatusNodes() {
  const createHiddenNode = (id) => {
    let node = document.getElementById(id);
    if (!node) {
      node = document.createElement('span');
      node.id = id;
      node.style.display = 'none';
      node.setAttribute('aria-hidden', 'true');
      document.body.appendChild(node);
    }
    return node;
  };
  createHiddenNode('infoRodada');
  createHiddenNode('trucoStatus');
})();
