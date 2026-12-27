(() => {
  const setup = () => {
    const gameWrapper = document.getElementById('gameWrapper');
    if (!gameWrapper || typeof socket === 'undefined') return;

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

    if (!button.textContent.trim()) button.textContent = '↩️ Sair da sala';
    button.setAttribute('aria-label', 'Sair da sala');

    const updateExitVisibility = () => {
      button.style.display = gameWrapper.classList.contains('game-hidden') ? 'none' : 'block';
    };
    new MutationObserver(updateExitVisibility).observe(gameWrapper, {
      attributes: true,
      attributeFilter: ['class']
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
