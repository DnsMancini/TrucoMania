(function () {
  'use strict';

  const socket = window.trucoSocket;
  const wrapper = document.getElementById('gameWrapper');
  const runButton = document.getElementById('btnCorrer');
  const signalButton = document.getElementById('btnSinais');
  const signalPanel = document.getElementById('painelSinais');
  const SIGNAL_ASSETS = Object.freeze({
    zap: '/docs/sinal-zap.png?v=1',
    copas: '/docs/sinal-copas.png?v=1',
    espadas: '/docs/sinal-espadas.png?v=1',
    ouros: '/docs/sinal-ouros.png?v=1',
    tres: '/docs/sinal-tres.png?v=1'
  });
  const signalTimers = new Map();

  if (!socket || !wrapper || !runButton || !signalButton || !signalPanel) {
    console.error('[sinais] Estrutura do sistema de sinais não encontrada.');
    return;
  }

  function elementVisible(element) {
    if (!element || element.hidden || element.classList.contains('oculto') || element.classList.contains('hidden')) return false;
    const style = window.getComputedStyle(element);
    return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0;
  }

  function controlsAvailable() {
    if (wrapper.classList.contains('game-hidden')) return false;
    const responsePanel = document.getElementById('betResponsePanel');
    return elementVisible(runButton) || elementVisible(responsePanel);
  }

  function closeSignalPanel() {
    signalPanel.classList.add('oculto');
    signalButton.setAttribute('aria-expanded', 'false');
  }

  function syncSignalButton() {
    const available = controlsAvailable();
    signalButton.classList.toggle('oculto', !available);
    if (!available) closeSignalPanel();
  }

  signalButton.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!controlsAvailable()) return closeSignalPanel();
    const opening = signalPanel.classList.contains('oculto');
    signalPanel.classList.toggle('oculto', !opening);
    signalButton.setAttribute('aria-expanded', String(opening));
  });

  signalPanel.addEventListener('click', (event) => {
    event.stopPropagation();
    const choice = event.target.closest('button[data-signal]');
    if (!choice || !controlsAvailable()) return;
    const signal = choice.dataset.signal;
    if (!Object.prototype.hasOwnProperty.call(SIGNAL_ASSETS, signal)) return;
    closeSignalPanel();
    socket.emit('sendSignal', { signal }, (result) => {
      if (result?.error) {
        console.warn('[sinais] Envio recusado pelo servidor:', result.error);
        const toast = document.getElementById('toast');
        if (toast) {
          toast.textContent = result.error;
          toast.style.display = 'block';
          window.setTimeout(() => { toast.style.display = 'none'; }, 2500);
        }
      }
    });
  });

  document.addEventListener('pointerdown', (event) => {
    if (!signalPanel.contains(event.target) && !signalButton.contains(event.target)) closeSignalPanel();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeSignalPanel();
  });

  function showPrivateSignal(data) {
    if (!data || !Object.prototype.hasOwnProperty.call(SIGNAL_ASSETS, data.signal)) return;
    if (!Number.isInteger(data.relativeSeat) || data.relativeSeat < 0 || data.relativeSeat > 3) return;
    const seat = document.getElementById('p' + data.relativeSeat);
    if (!seat) return;

    const previousTimer = signalTimers.get(data.relativeSeat);
    if (previousTimer) window.clearTimeout(previousTimer);
    seat.querySelector('.private-signal-bubble')?.remove();

    const image = document.createElement('img');
    image.className = 'private-signal-bubble';
    image.src = SIGNAL_ASSETS[data.signal];
    image.alt = 'Sinal enviado ao parceiro';
    image.draggable = false;
    image.dataset.signal = data.signal;
    seat.appendChild(image);

    const timer = window.setTimeout(() => {
      image.remove();
      signalTimers.delete(data.relativeSeat);
    }, 3000);
    signalTimers.set(data.relativeSeat, timer);
  }

  socket.on('privateSignal', showPrivateSignal);

  const observer = new MutationObserver(syncSignalButton);
  observer.observe(wrapper, { attributes: true, attributeFilter: ['class', 'style'], subtree: true });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  syncSignalButton();
})();
