(() => {
  const setup = () => {
    const gameWrapper = document.getElementById('gameWrapper');
    const createBtn = document.getElementById('createBtn');
    const entryPanel = document.querySelector('.entry-panel');
    const nameInput = document.getElementById('nameInput');
    if (!gameWrapper || !createBtn || !entryPanel || !nameInput || typeof socket === 'undefined') return;

    let button = document.getElementById('btnSairSala');
    if (!button) {
      button = document.createElement('button');
      button.id = 'btnSairSala';
      button.type = 'button';
      button.textContent = '↩️ Sair da sala';
      button.style.cssText = 'position:fixed;top:12px;left:12px;z-index:10000;padding:9px 14px;border:1px solid rgba(255,255,255,.25);border-radius:10px;background:rgba(0,0,0,.45);color:#fff;font-weight:700;cursor:pointer;backdrop-filter:blur(6px);display:none;';
      document.body.appendChild(button);
      button.addEventListener('click', () => {
        if (!window.confirm('Sair da sala e voltar ao Hub?')) return;
        button.disabled = true;
        button.textContent = 'Saindo...';
        socket.emit('leaveRoom', (result) => {
          if (result?.error) {
            button.disabled = false;
            button.textContent = '↩️ Sair da sala';
            return alert(result.error);
          }
          location.reload();
        });
      });
    }

    const updateExitVisibility = () => {
      button.style.display = gameWrapper.classList.contains('game-hidden') ? 'none' : 'block';
    };
    new MutationObserver(updateExitVisibility).observe(gameWrapper, { attributes: true, attributeFilter: ['class'] });
    updateExitVisibility();

    if (!document.getElementById('roomVisibility')) {
      const controls = document.createElement('div');
      controls.id = 'roomControls';
      controls.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:10px;align-items:center;';
      controls.innerHTML = '<label style="display:flex;align-items:center;gap:8px;font-size:13px;"><span>Tipo</span><select id="roomVisibility" class="lobby-input" style="flex:1;min-width:0;"><option value="public">🌐 Pública</option><option value="private">🔒 Privada</option></select></label><label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input id="roomFillBots" type="checkbox" checked /><span>Completar com bots</span></label>';
      entryPanel.appendChild(controls);
    }

    if (!document.getElementById('roomCodeInput')) {
      const codeRow = document.createElement('div');
      codeRow.id = 'roomCodeEntry';
      codeRow.style.cssText = 'display:flex;gap:10px;margin-top:10px;';
      codeRow.innerHTML = '<input id="roomCodeInput" class="lobby-input" placeholder="Código da sala" maxlength="4" autocomplete="off" style="text-transform:uppercase;flex:1;" /><button id="joinCodeBtn" class="lobby-button" type="button">Entrar por código</button>';
      entryPanel.appendChild(codeRow);
    }

    if (!document.getElementById('randomMatchBtn')) {
      const randomBtn = document.createElement('button');
      randomBtn.id = 'randomMatchBtn';
      randomBtn.className = 'lobby-button lobby-button-primary';
      randomBtn.type = 'button';
      randomBtn.textContent = '🎲 Partida Aleatória';
      randomBtn.style.cssText = 'width:100%;margin-top:10px;';
      entryPanel.appendChild(randomBtn);
    }

    const joinByCode = () => {
      const input = document.getElementById('roomCodeInput');
      const roomCode = input?.value.trim().toUpperCase();
      const name = nameInput.value.trim() || 'Jogador';
      if (!roomCode) return alert('Digite o código da sala.');
      socket.emit('joinRoom', { roomCode, playerName: name }, (result) => {
        if (result?.error) return alert(result.error);
        if (typeof currentGameCode !== 'undefined') currentGameCode = result.roomCode;
        if (typeof enterWaitingRoom === 'function') enterWaitingRoom(result);
      });
    };
    const joinBtn = document.getElementById('joinCodeBtn');
    if (joinBtn && !joinBtn.dataset.bound) {
      joinBtn.dataset.bound = '1';
      joinBtn.onclick = joinByCode;
      document.getElementById('roomCodeInput')?.addEventListener('keydown', e => { if (e.key === 'Enter') joinByCode(); });
      document.getElementById('roomCodeInput')?.addEventListener('input', e => { e.target.value = e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4); });
    }

    const updateRoomShareUI = () => {
      const code = typeof currentGameCode !== 'undefined' ? String(currentGameCode || '').trim().toUpperCase() : '';
      let panel = document.getElementById('roomSharePanel');
      if (!panel) {
        panel = document.createElement('div');
        panel.id = 'roomSharePanel';
        panel.style.cssText = 'position:fixed;top:12px;right:12px;z-index:10000;display:none;align-items:center;gap:8px;padding:8px 10px;border:1px solid rgba(255,255,255,.22);border-radius:12px;background:rgba(0,0,0,.5);color:#fff;backdrop-filter:blur(8px);box-shadow:0 8px 25px rgba(0,0,0,.2);font-size:13px;';
        panel.innerHTML = '<span style="font-weight:700;white-space:nowrap;">SALA: <b id="roomShareCode">----</b></span><button id="roomCopyBtn" type="button" style="padding:7px 9px;border:0;border-radius:8px;cursor:pointer;background:rgba(255,255,255,.14);color:#fff;font-weight:700;">📋</button><button id="roomShareBtn" type="button" style="padding:7px 9px;border:0;border-radius:8px;cursor:pointer;background:rgba(255,255,255,.14);color:#fff;font-weight:700;">📤</button>';
        document.body.appendChild(panel);

        document.getElementById('roomCopyBtn').addEventListener('click', async () => {
          const currentCode = typeof currentGameCode !== 'undefined' ? String(currentGameCode || '').trim().toUpperCase() : '';
          if (!currentCode) return;
          try {
            await navigator.clipboard.writeText(currentCode);
            const btn = document.getElementById('roomCopyBtn');
            btn.textContent = '✅';
            setTimeout(() => { btn.textContent = '📋'; }, 1200);
          } catch {
            alert(`Código da sala: ${currentCode}`);
          }
        });

        document.getElementById('roomShareBtn').addEventListener('click', async () => {
          const currentCode = typeof currentGameCode !== 'undefined' ? String(currentGameCode || '').trim().toUpperCase() : '';
          if (!currentCode) return;
          const url = `${window.location.origin}/?room=${encodeURIComponent(currentCode)}`;
          const text = `🃏 Vem jogar Truco comigo!\nCódigo da sala: ${currentCode}`;
          try {
            if (navigator.share) {
              await navigator.share({ title: 'TrucoMania', text, url });
            } else {
              await navigator.clipboard.writeText(`${text}\n${url}`);
              alert('Convite copiado! Agora é só enviar para seu amigo.');
            }
          } catch (e) {
            if (e?.name === 'AbortError') return;
            try {
              await navigator.clipboard.writeText(`${text}\n${url}`);
              alert('Convite copiado! Agora é só enviar para seu amigo.');
            } catch {
              alert(`${text}\n${url}`);
            }
          }
        });
      }
      panel.style.display = code && !gameWrapper.classList.contains('game-hidden') ? 'flex' : 'none';
      const codeEl = document.getElementById('roomShareCode');
      if (codeEl) codeEl.textContent = code || '----';
    };

    const roomObserver = new MutationObserver(updateRoomShareUI);
    roomObserver.observe(gameWrapper, { attributes: true, attributeFilter: ['class'] });
    updateRoomShareUI();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();

// Ajuste responsivo do painel de compartilhamento da sala.
(() => {
  const handsRemaining = [3, 3, 3, 3];

  let lastCardEvent = 0;
  socket.on('cardPlayed', () => { lastCardEvent = Date.now(); });
  socket.on('roundResult', () => {
    const snapshot = mesaCartas?.innerHTML || '';
    const eventAt = Date.now();
    setTimeout(() => {
      if (!mesaCartas || !snapshot || lastCardEvent > eventAt) return;
      if (!mesaCartas.innerHTML) mesaCartas.innerHTML = snapshot;
      setTimeout(() => {
        if (lastCardEvent <= eventAt && mesaCartas) mesaCartas.innerHTML = '';
      }, 1000);
    }, 1300);
  });
})();
