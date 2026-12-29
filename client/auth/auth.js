// =============================================
// TRUCOMANIA AUTH - Fluxo de Autenticação Robusto
// =============================================

const AuthLog = {
  info: (msg, data) => console.log(`[AUTH ✅] ${msg}`, data || ''),
  warn: (msg, data) => console.warn(`[AUTH ⚠️] ${msg}`, data || ''),
  error: (msg, data, stack) => {
    console.error(`[AUTH 🛑] ${msg}`, data || '');
    if (stack) console.error('[AUTH Stack]', stack);
  }
};

const AUTH_STATE = {
  CHECKING: 'checking',
  SPLASH: 'splash',
  LOGIN: 'login',
  REGISTER: 'register',
  FORGOT: 'forgot',
  AUTHENTICATED: 'authenticated'
};

let currentState = AUTH_STATE.CHECKING;
let particlesSystem = null;
let hazeEffect = null;
let currentUserData = null;
let isSubmitting = false;
let isLoggingOut = false;
let authFlowStarted = false;
let authCheckResolved = false;

const splashScreen = document.getElementById('splashScreen');
const loginScreen = document.getElementById('loginScreen');
const registerScreen = document.getElementById('registerScreen');
const forgotScreen = document.getElementById('forgotScreen');
const authOverlay = document.getElementById('authOverlay');

AuthLog.info('Módulo auth.js carregado');

function validarEmail(email) {
  const re = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  return re.test(email);
}

function normalizarNicknamePerfil(value) {
  const candidate = String(value || '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^A-Za-zÀ-ÿ0-9_ ]/g, '')
    .slice(0, 15);
  return candidate.length >= 3 ? candidate : 'Jogador';
}

function validarNickname(nick) {
  if (!nick || nick.length < 3 || nick.length > 15) return false;
  return /^[A-Za-zÀ-ÿ0-9_ ]+$/.test(nick);
}

function initVisualEffects() {
  try {
    const canvas = document.getElementById('particlesCanvas');
    const hazeCanvas = document.getElementById('hazeCanvas');
    if (canvas && typeof ParticleSystem === 'function') {
      particlesSystem = new ParticleSystem(canvas);
      particlesSystem.start();
    }
    if (hazeCanvas && typeof HazeEffect === 'function') {
      hazeEffect = new HazeEffect(hazeCanvas);
      hazeEffect.start();
    }
  } catch (e) {
    AuthLog.warn('Erro ao iniciar efeitos (não crítico):', e.message);
  }
}

function forceShowLoginScreen() {
  try {
    // Não deixe o lobby antigo continuar acessível quando a sessão expirar.
    const lobby = document.getElementById('lobby');
    const gameWrapper = document.getElementById('gameWrapper');
    if (lobby) {
      lobby.style.opacity = '1';
      lobby.style.display = 'none';
      lobby.classList.remove('game-hidden');
    }
    if (gameWrapper) gameWrapper.classList.add('game-hidden');
    currentUserData = null;
    if (splashScreen) splashScreen.style.display = 'none';
    if (authOverlay) {
      authOverlay.style.display = 'flex';
    }
    showScreen(AUTH_STATE.LOGIN);
  } catch (e) {
    AuthLog.error('Erro ao forçar login screen:', e.message);
    location.reload();
  }
}

let initTimeoutId = null;

async function initAuthFlow() {
  if (authFlowStarted) return;
  authFlowStarted = true;
  authCheckResolved = false;

  AuthLog.info('Iniciando fluxo de autenticação');

  initTimeoutId = setTimeout(() => {
    AuthLog.warn('Timeout de inicialização - forçando tela de login');
    if (!authCheckResolved) {
      authCheckResolved = true;
      forceShowLoginScreen();
    }
  }, 8000);

  try {
    if (splashScreen) splashScreen.style.display = 'flex';
    showScreen(AUTH_STATE.SPLASH);
    initVisualEffects();

    const loadingBar = document.getElementById('splashLoadingBar');
    if (loadingBar && typeof AuthTransitions !== 'undefined') {
      await AuthTransitions.animateLoading(loadingBar, 2000).catch((error) => {
        AuthLog.warn('Animação de carregamento interrompida:', error?.message || error);
      });
    } else {
      await new Promise(r => setTimeout(r, 1500));
    }

    if (typeof firebase === 'undefined' || typeof auth === 'undefined') {
      AuthLog.warn('Firebase não carregou, abrindo login como alternativa');
      forceShowLoginScreen();
      return;
    }

    // Aguarda o Firebase concluir a restauração da sessão persistida.
    // Ler auth.currentUser imediatamente pode retornar null durante a inicialização.
    const user = await new Promise((resolve) => {
      let settled = false;
      let unsubscribe = null;
      const finish = (resolvedUser) => {
        if (settled) return;
        settled = true;
        clearTimeout(authStateTimeout);
        if (typeof unsubscribe === 'function') unsubscribe();
        resolve(resolvedUser || null);
      };
      const authStateTimeout = setTimeout(() => {
        AuthLog.warn('Firebase demorou para restaurar a sessão; usando estado atual');
        finish(auth.currentUser || null);
      }, 5000);
      try {
        unsubscribe = auth.onAuthStateChanged(
          (resolvedUser) => finish(resolvedUser),
          (error) => {
            AuthLog.warn('Não foi possível confirmar a sessão Firebase:', error?.message || error);
            finish(auth.currentUser || null);
          }
        );
      } catch (error) {
        AuthLog.warn('Falha ao observar sessão Firebase:', error?.message || error);
        finish(auth.currentUser || null);
      }
    });

    authCheckResolved = true;
    if (initTimeoutId) clearTimeout(initTimeoutId);
    
    if (user) {
      AuthLog.info('Sessão existente encontrada:', user.email);
      try {
        // Uma sessão restaurada não deve deixar a abertura presa caso o Firestore
        // esteja lento ou sem conexão. Limita a espera do perfil e libera o login.
        let profileTimeoutId;
        try {
          await Promise.race([
            loadUserProfile(user),
            new Promise((_, reject) => {
              profileTimeoutId = setTimeout(
                () => reject(new Error('Tempo limite ao carregar perfil. Verifique sua conexão.')),
                7000
              );
            })
          ]);
        } finally {
          if (profileTimeoutId) clearTimeout(profileTimeoutId);
        }
        enterLobby();
      } catch (profileErr) {
        AuthLog.error('Erro ao carregar perfil da sessão existente:', profileErr.message);
        forceShowLoginScreen();
      }
    } else {
      try {
        if (typeof authTransitions !== 'undefined' && splashScreen && authOverlay) {
          await authTransitions.splashToAuth(splashScreen, authOverlay);
        } else {
          if (splashScreen) splashScreen.style.display = 'none';
          if (authOverlay) authOverlay.style.display = 'flex';
        }
      } catch (transErr) {
        AuthLog.warn('Erro na transição splash:', transErr.message);
        if (splashScreen) splashScreen.style.display = 'none';
        if (authOverlay) authOverlay.style.display = 'flex';
      }
      setTimeout(() => showScreen(AUTH_STATE.LOGIN), 500);
    }
  } catch (err) {
    AuthLog.error('ERRO no initAuthFlow:', err.message);
    authCheckResolved = true;
    if (initTimeoutId) clearTimeout(initTimeoutId);
    forceShowLoginScreen();
  }
}

function showScreen(screen) {
  currentState = screen;
  [loginScreen, registerScreen, forgotScreen].forEach(s => {
    if (s) { s.classList.remove('active'); s.style.display = 'none'; }
  });
  switch (screen) {
    case AUTH_STATE.SPLASH:
      if (splashScreen) splashScreen.style.display = 'flex';
      break;
    case AUTH_STATE.LOGIN:
      if (loginScreen) {
        loginScreen.style.display = 'flex';
        setTimeout(() => loginScreen.classList.add('active'), 10);
      }
      break;
    case AUTH_STATE.REGISTER:
      if (registerScreen) {
        registerScreen.style.display = 'flex';
        setTimeout(() => registerScreen.classList.add('active'), 10);
      }
      break;
    case AUTH_STATE.FORGOT:
      if (forgotScreen) {
        forgotScreen.style.display = 'flex';
        setTimeout(() => forgotScreen.classList.add('active'), 10);
      }
      break;
  }
}

async function loadUserProfile(user) {
  if (!user) return null;
  AuthLog.info('Carregando perfil para:', user.uid);

  try {
    const doc = await db.collection('players').doc(user.uid).get();
    if (doc.exists) {
      currentUserData = doc.data();
      AuthLog.info('Perfil encontrado:', currentUserData.nickname);
    } else {
      AuthLog.info('Criando novo perfil no Firestore');
      const emailNome = user.email ? user.email.split('@')[0] : 'Jogador';
      const nickname = normalizarNicknamePerfil(user.displayName || emailNome || 'Jogador');
      currentUserData = {
        uid: user.uid,
        email: user.email || '',
        nickname,
        coins: 0,
        gems: 0,
        rank: 'Iniciante',
        avatar: (user.displayName || 'J').charAt(0).toUpperCase(),
        wins: 0,
        losses: 0,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      await db.collection('players').doc(user.uid).set(currentUserData);
      AuthLog.info('Perfil criado com sucesso');
    }
    return currentUserData;
  } catch (error) {
    AuthLog.error('Falha ao acessar Firestore:', error.message, error.stack);
    currentUserData = null;
    throw error;
  }
}

async function saveProfileNickname(uid, nickname) {
  try {
    await db.collection('players').doc(uid).update({ nickname, avatar: nickname.charAt(0).toUpperCase() });
  } catch (e) {
    try {
      const playerRef = db.collection('players').doc(uid);
      const playerDoc = await playerRef.get();

      if (playerDoc.exists) {
        // O perfil já existe: nunca substitua campos de progresso por valores padrão.
        await playerRef.set({
          nickname,
          avatar: nickname.charAt(0).toUpperCase()
        }, { merge: true });
      } else {
        // O perfil realmente não existe: somente aqui é seguro inicializar os padrões.
        await playerRef.set({
          uid,
          email: auth.currentUser?.email || '',
          nickname,
          avatar: nickname.charAt(0).toUpperCase(),
          coins: 0,
          gems: 0,
          rank: 'Iniciante',
          wins: 0,
          losses: 0,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      }
    } catch (e2) {
      AuthLog.warn('Falha ao salvar nickname no perfil:', e2.message);
    }
  }
}

function enterLobby() {
  AuthLog.info('ENTRANDO NO LOBBY:', currentUserData?.nickname || 'desconhecido');

  // Quando o Firebase restaura uma sessão existente, o fluxo vai direto ao lobby.
  // A splash precisa ser escondida aqui também, ou continuará cobrindo a página.
  if (splashScreen) {
    splashScreen.style.opacity = '0';
    splashScreen.style.display = 'none';
  }

  try {
    const lobby = document.getElementById('lobby');
    if (lobby) lobby.classList.remove('game-hidden');
    if (typeof authTransitions !== 'undefined') {
      authTransitions.authToLobby(authOverlay, lobby;
    } else {
      if (authOverlay) authOverlay.style.display = 'none';
      const lobby = document.getElementById('lobby');
      if (lobby) lobby.style.display = 'block';
    }

    if (typeof window.updateLobbyUI === 'function') {
      window.updateLobbyUI(currentUserData);
    } else {
      const displayName = document.getElementById('playerDisplayName');
      if (displayName && currentUserData) displayName.textContent = currentUserData.nickname || 'Truqueiro';
      const avatarEl = document.getElementById('playerAvatar');
      if (avatarEl && currentUserData) avatarEl.textContent = currentUserData.avatar || (currentUserData.nickname ? currentUserData.nickname.charAt(0).toUpperCase() : 'TM');
      const coinsEl = document.getElementById('playerCoins');
      if (coinsEl && currentUserData) coinsEl.textContent = (currentUserData.coins || 0).toLocaleString('pt-BR');
      const gemsEl = document.getElementById('playerGems');
      if (gemsEl && currentUserData) gemsEl.textContent = (currentUserData.gems || 0).toLocaleString('pt-BR');
    }

    document.dispatchEvent(new CustomEvent('user-authenticated', {
      detail: currentUserData
    }));
  } catch (err) {
    AuthLog.error('Erro na transição:', err.message);
    const lobby = document.getElementById('lobby');
    if (lobby) {
      if (authOverlay) authOverlay.style.display = 'none';
      lobby.style.display = 'block';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  AuthLog.info('DOMContentLoaded - registrando handlers');

  const loginForm = document.getElementById('loginForm');
  const btnLogin = document.getElementById('btnLogin');
  const btnGoRegister = document.getElementById('btnGoToRegister');
  const btnGoForgot = document.getElementById('btnGoToForgot');

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      const rememberMe = document.getElementById('rememberMe')?.checked || false;

      if (!email) { UIEffects.showToast('Digite seu email', 'error'); return; }
      if (!validarEmail(email)) { UIEffects.showToast('Email inválido', 'error'); return; }
      if (!password) { UIEffects.showToast('Digite sua senha', 'error'); return; }
      if (password.length < 6) { UIEffects.showToast('Senha deve ter no mínimo 6 caracteres', 'error'); return; }

      isSubmitting = true;
      btnLogin.disabled = true;
      UIEffects.showLoading(btnLogin);
      AuthLog.info('Tentando login:', email);

      try {
        try {
          const persistence = rememberMe
            ? firebase.auth.Auth.Persistence.LOCAL
            : firebase.auth.Auth.Persistence.SESSION;
          await auth.setPersistence(persistence);
        } catch (pe) { AuthLog.warn('Não foi possível aplicar a preferência de persistência; o login continuará com a configuração atual:', pe.message); }

        const result = await auth.signInWithEmailAndPassword(email, password);
        AuthLog.info('Login OK! UID:', result.user.uid);

        await loadUserProfile(result.user);
        enterLobby();
      } catch (error) {
        AuthLog.error('ERRO LOGIN:', error.code, error.message);
        let msg = 'Erro ao fazer login';
        switch (error.code) {
          case 'auth/user-not-found': case 'auth/wrong-password': case 'auth/invalid-credential':
            msg = 'Email ou senha inválidos'; break;
          case 'auth/invalid-email': msg = 'Formato de email inválido'; break;
          case 'auth/too-many-requests': msg = 'Muitas tentativas. Tente mais tarde'; break;
          case 'auth/user-disabled': msg = 'Conta desativada'; break;
          case 'auth/invalid-api-key': msg = 'ERRO: Firebase API Key inválida'; break;
          case 'auth/network-request-failed': msg = 'Falha de conexão. Verifique sua internet'; break;
          case 'profile/save-failed': msg = 'Não foi possível carregar seu perfil. Tente novamente'; break;
          case 'permission-denied': msg = 'Sem permissão para acessar seu perfil. Entre em contato com o suporte'; break;
          case 'auth/configuration-not-found': msg = 'ERRO: Projeto Firebase não encontrado. Verifique credenciais'; break;
          case 'auth/operation-not-allowed': msg = 'Login não habilitado no Firebase Console'; break;
          default: msg = `Erro: ${error.message}`;
        }
        UIEffects.showToast(msg, 'error');
      } finally {
        isSubmitting = false;
        btnLogin.disabled = false;
        UIEffects.hideLoading(btnLogin);
      }
    });
  }

  if (btnGoRegister) {
    btnGoRegister.addEventListener('click', async () => {
      if (typeof authTransitions !== 'undefined') await authTransitions.switchScreen(loginScreen, registerScreen);
      showScreen(AUTH_STATE.REGISTER);
    });
  }
  if (btnGoForgot) {
    btnGoForgot.addEventListener('click', async () => {
      if (typeof authTransitions !== 'undefined') await authTransitions.switchScreen(loginScreen, forgotScreen);
      showScreen(AUTH_STATE.FORGOT);
    });
  }

  const registerForm = document.getElementById('registerForm');
  const btnRegister = document.getElementById('btnRegister');
  const btnGoToLoginFromRegister = document.getElementById('btnGoToLoginFromRegister');
  const btnCloseRegister = document.getElementById('btnCloseRegister');
  const regPassword = document.getElementById('regPassword');
  const regConfirm = document.getElementById('regConfirm');
  const regNickname = document.getElementById('regNickname');
  const nicknameFeedback = document.getElementById('nicknameFeedback');

  if (regNickname && nicknameFeedback) {
    regNickname.addEventListener('input', () => {
      const nick = regNickname.value.trim();
      if (nick.length === 0) { nicknameFeedback.textContent = ''; }
      else if (nick.length < 3) { nicknameFeedback.textContent = 'Mínimo de 3 caracteres'; nicknameFeedback.style.color = 'var(--auth-text-muted)'; }
      else if (nick.length > 15) { nicknameFeedback.textContent = 'Máximo de 15 caracteres'; nicknameFeedback.style.color = 'var(--auth-danger)'; }
      else if (!/^[A-Za-zÀ-ÿ0-9_ ]+$/.test(nick)) { nicknameFeedback.textContent = 'Apenas letras, números e _'; nicknameFeedback.style.color = 'var(--auth-danger)'; }
      else { nicknameFeedback.textContent = '✓ Nickname válido'; nicknameFeedback.style.color = 'var(--auth-success)'; }
    });
  }

  if (regConfirm && regPassword) {
    regConfirm.addEventListener('input', () => {
      if (regConfirm.value && regConfirm.value !== regPassword.value) regConfirm.setCustomValidity('Senhas não conferem');
      else regConfirm.setCustomValidity('');
    });
    regPassword.addEventListener('input', () => {
      if (regConfirm.value && regConfirm.value !== regPassword.value) regConfirm.setCustomValidity('Senhas não conferem');
      else regConfirm.setCustomValidity('');
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const email = document.getElementById('regEmail').value.trim();
      const nickname = regNickname?.value.trim();
      const password = regPassword?.value;
      const confirm = regConfirm?.value;

      AuthLog.info('Submit registro:', { email, nickname, pwLen: password?.length });

      if (!email || !nickname || !password || !confirm) { UIEffects.showToast('Preencha todos os campos', 'error'); return; }
      if (!validarEmail(email)) { UIEffects.showToast('Email inválido', 'error'); return; }
      if (!validarNickname(nickname)) { UIEffects.showToast('Nickname deve ter 3-15 caracteres', 'error'); return; }
      if (password !== confirm) { UIEffects.showToast('Senhas não conferem', 'error'); return; }
      if (password.length < 6) { UIEffects.showToast('Senha deve ter no mínimo 6 caracteres', 'error'); return; }

      isSubmitting = true;
      btnRegister.disabled = true;
      UIEffects.showLoading(btnRegister);

      try {
        AuthLog.info('Criando usuário:', email);
        const result = await auth.createUserWithEmailAndPassword(email, password);
        AuthLog.info('Usuário criado! UID:', result.user.uid);

        try {
          await result.user.updateProfile({ displayName: nickname });
          AuthLog.info('displayName atualizado para:', nickname);
        } catch (upErr) {
          AuthLog.warn('Falha ao atualizar displayName:', upErr.message);
        }

        const playerData = {
          uid: result.user.uid,
          email: email,
          nickname: nickname,
          coins: 0, gems: 0,
          rank: 'Iniciante',
          avatar: nickname.charAt(0).toUpperCase(),
          wins: 0, losses: 0,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        try {
          await db.collection('players').doc(result.user.uid).set(playerData);
          AuthLog.info('Perfil salvo!');
        } catch (fsErr) {
          AuthLog.error('Falha ao salvar perfil após criar conta:', fsErr.message);
          const profileError = new Error('A conta foi criada, mas não foi possível salvar seu perfil. Entre novamente para tentarmos concluir a configuração.');
          profileError.code = 'profile/save-failed';
          throw profileError;
        }

        currentUserData = playerData;
        AuthLog.info('REGISTRO COMPLETO!');
        UIEffects.showToast('Conta criada com sucesso!', 'success');
        setTimeout(() => enterLobby(), 500);

      } catch (error) {
        AuthLog.error('ERRO REGISTRO:', error.code, error.message);
        let msg = 'Erro ao criar conta';
        switch (error.code) {
          case 'profile/save-failed': msg = error.message; break;
          case 'auth/email-already-in-use': msg = 'Este email já está em uso'; break;
          case 'auth/invalid-email': msg = 'Email inválido'; break;
          case 'auth/weak-password': msg = 'Senha muito fraca. Use 6+ caracteres'; break;
          case 'auth/operation-not-allowed': msg = 'Cadastro não habilitado no Firebase'; break;
          case 'auth/invalid-api-key': msg = 'ERRO: Firebase API Key inválida'; break;
          case 'auth/network-request-failed': msg = 'Falha de conexão'; break;
          case 'auth/configuration-not-found': msg = 'ERRO: Firebase não configurado. Verifique as credenciais'; break;
          case 'auth/too-many-requests': msg = 'Muitas tentativas. Aguarde'; break;
          default: msg = `Erro: ${error.message}`;
        }
        UIEffects.showToast(msg, 'error');
      } finally {
        isSubmitting = false;
        btnRegister.disabled = false;
        UIEffects.hideLoading(btnRegister);
      }
    });
  }

  if (btnGoToLoginFromRegister) {
    btnGoToLoginFromRegister.addEventListener('click', async () => {
      if (typeof authTransitions !== 'undefined') await authTransitions.switchScreen(registerScreen, loginScreen);
      showScreen(AUTH_STATE.LOGIN);
    });
  }
  if (btnCloseRegister) {
    btnCloseRegister.addEventListener('click', async () => {
      if (typeof authTransitions !== 'undefined') await authTransitions.switchScreen(registerScreen, loginScreen);
      showScreen(AUTH_STATE.LOGIN);
    });
  }

  const forgotForm = document.getElementById('forgotForm');
  const btnForgot = document.getElementById('btnForgot');
  const forgotSuccess = document.getElementById('forgotSuccess');
  const btnBackToLoginFromSuccess = document.getElementById('btnBackToLoginFromSuccess');
  const btnBackToLoginFromForgot = document.getElementById('btnBackToLoginFromForgot');

  if (forgotForm) {
    const showRecoveryConfirmation = () => {
      forgotForm.style.display = 'none';
      if (forgotSuccess) forgotSuccess.style.display = 'block';
      UIEffects.showToast('Se o email estiver cadastrado, enviaremos um link de recuperação.', 'success');
    };

    forgotForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const email = document.getElementById('forgotEmail').value.trim();
      if (!email) { UIEffects.showToast('Digite seu email', 'error'); return; }
      if (!validarEmail(email)) { UIEffects.showToast('Email inválido', 'error'); return; }

      isSubmitting = true;
      btnForgot.disabled = true;
      UIEffects.showLoading(btnForgot);

      try {
        await auth.sendPasswordResetEmail(email);
        AuthLog.info('Solicitação de recuperação processada');
        showRecoveryConfirmation();
      } catch (error) {
        AuthLog.error('Erro recuperação:', error.code, error.message);
        if (error.code === 'auth/user-not-found') {
          // Não revelar se um endereço possui conta cadastrada.
          showRecoveryConfirmation();
        } else {
          let msg = 'Não foi possível processar a solicitação. Tente novamente.';
          switch (error.code) {
            case 'auth/invalid-email': msg = 'Email inválido'; break;
            case 'auth/too-many-requests': msg = 'Muitas tentativas. Tente mais tarde'; break;
            case 'auth/network-request-failed': msg = 'Falha de conexão. Verifique sua internet e tente novamente'; break;
            default: msg = 'Erro ao enviar email. Tente novamente mais tarde';
          }
          UIEffects.showToast(msg, 'error');
        }
      } finally {
        isSubmitting = false;
        btnForgot.disabled = false;
        UIEffects.hideLoading(btnForgot);
      }
    });
  }

  if (btnBackToLoginFromSuccess) {
    btnBackToLoginFromSuccess.addEventListener('click', async () => {
      forgotForm.style.display = 'block';
      if (forgotSuccess) forgotSuccess.style.display = 'none';
      if (typeof authTransitions !== 'undefined') await authTransitions.switchScreen(forgotScreen, loginScreen);
      showScreen(AUTH_STATE.LOGIN);
    });
  }
  if (btnBackToLoginFromForgot) {
    btnBackToLoginFromForgot.addEventListener('click', async () => {
      forgotForm.style.display = 'block';
      if (forgotSuccess) forgotSuccess.style.display = 'none';
      if (typeof authTransitions !== 'undefined') await authTransitions.switchScreen(forgotScreen, loginScreen);
      showScreen(AUTH_STATE.LOGIN);
    });
  }

  const btnLogout = document.getElementById('btnLogout');
  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      if (typeof window.logout === 'function') window.logout();
      else logout();
    });
  }
});

// A restauração inicial da sessão é controlada exclusivamente por initAuthFlow().
// Não registrar um segundo observador global aqui: ele podia competir com a tela de login.

async function logout() {
  if (isLoggingOut) return;
  isLoggingOut = true;
  const logoutButton = document.getElementById('btnLogout');
  if (logoutButton) logoutButton.disabled = true;
  AuthLog.info('Logout');

  try {
    // Só limpar o estado visual depois que o Firebase confirmar o encerramento.
    // Se signOut falhar, manter a sessão e o lobby coerentes para nova tentativa.
    await auth.signOut();
  } catch (error) {
    AuthLog.warn('Não foi possível encerrar a sessão Firebase:', error?.message || error);
    isLoggingOut = false;
    if (logoutButton) logoutButton.disabled = false;
    if (typeof UIEffects !== 'undefined') {
      UIEffects.showToast('Não foi possível sair da conta. Verifique sua conexão e tente novamente.', 'error');
    }
    return;
  }

  currentUserData = null;
  currentState = AUTH_STATE.CHECKING;
  authFlowStarted = false;

  try {
    const lobby = document.getElementById('lobby');
    if (lobby) lobby.style.opacity = '0';
    setTimeout(() => {
      if (lobby) lobby.style.display = 'none';
      if (authOverlay) authOverlay.style.display = 'flex';
      showScreen(AUTH_STATE.LOGIN);
      isLoggingOut = false;
      if (logoutButton) logoutButton.disabled = false;
    }, 300);
    if (typeof UIEffects !== 'undefined') UIEffects.showToast('Desconectado', 'success');
  } catch (error) {
    isLoggingOut = false;
    if (logoutButton) logoutButton.disabled = false;
    location.reload();
  }
}

document.addEventListener('truco-auth-required', (event) => {
  AuthLog.warn('Servidor/socket solicitou nova autenticação:', event?.detail?.reason || 'sessão inválida');
  forceShowLoginScreen();
});

window.logout = logout;
window.getCurrentUser = () => currentUserData;
window.isAuthenticated = () => !!(auth && auth.currentUser);
window.AuthLog = AuthLog;

document.addEventListener('DOMContentLoaded', () => {
  AuthLog.info('DOM pronto. Iniciando fluxo...');
  initAuthFlow();
});
