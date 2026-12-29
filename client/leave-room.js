(() => {
  const setup = () => {
    const gameWrapper = document.getElementById('gameWrapper');
    const authOverlay = document.getElementById('authOverlay');
    const splashScreen = document.getElementById('splashScreen');
    const lobby = document.getElementById('lobby');
    if (!gameWrapper || typeof socket === 'undefined') return;

    let button = document.getElementById('btnSairSala');
    if (!button) {
      button = document.createElement('button');
      button.id = 'btnSairSala';
      button.type = 'button';
      button.innerHTML = '<span class="exit-room-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/><path d="M3 12h12m-4-4 4 4-4 4"/><path d="M14 3v4m0 10v4"/></svg></span><span class="exit-room-label">Sair</span>';
      button.hidden = true;
      button.style.cssText = 'display:none;';
      document.body.appendChild(button);
      button.addEventListener('click', () => {
        if (!window.confirm('Sair da sala e voltar ao Hub?')) return;
        button.disabled = true;
        button.innerHTML = '<span class="exit-room-label">Saindo…</span>';
        socket.emit('leaveRoom', (result) => {
          if (result?.error) {
            button.disabled = false;
            button.innerHTML = '<span class="exit-room-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/><path d="M3 12h12m-4-4 4 4-4 4"/><path d="M14 3v4m0 10v4"/></svg></span><span class="exit-room-label">Sair</span>';
            return alert(result.error);
          }
          location.reload();
        });
      });
    }

    if (!button.textContent.trim()) button.innerHTML = '<span class="exit-room-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/><path d="M3 12h12m-4-4 4 4-4 4"/><path d="M14 3v4m0 10v4"/></svg></span><span class="exit-room-label">Sair</span>';
    button.setAttribute('aria-label', 'Sair da sala');

    const isVisibleScreen = (element) => !!element && element.style.display !== 'none';
    const updateExitVisibility = () => {
      const matchIsActive = !gameWrapper.classList.contains('game-hidden');
      const authIsOpen = isVisibleScreen(authOverlay);
      const splashIsOpen = isVisibleScreen(splashScreen);
      const lobbyIsOpen = isVisibleScreen(lobby);
      const showExit = matchIsActive && !authIsOpen && !splashIsOpen && !lobbyIsOpen;
      button.hidden = !showExit;
      button.style.setProperty('display', showExit ? 'inline-flex' : 'none', 'important');
      button.setAttribute('aria-hidden', showExit ? 'false' : 'true');
      button.tabIndex = showExit ? 0 : -1;
    };
    const visibilityObserver = new MutationObserver(updateExitVisibility);
    [gameWrapper, authOverlay, splashScreen, lobby].filter(Boolean).forEach((element) => {
      visibilityObserver.observe(element, {
        attributes: true,
        attributeFilter: ['class', 'style']
      });
    });
    updateExitVisibility();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();;

// Ajuste responsivo do painel de compartilhamento da sala.
(() => {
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
