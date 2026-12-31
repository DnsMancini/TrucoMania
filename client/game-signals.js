(() => {
  'use strict';
  const ASSETS = Object.freeze({
    zap: '/docs/sinal-zap.png',
    copas: '/docs/sinal-copas.png',
    espadas: '/docs/sinal-espadas.png',
    ouros: '/docs/sinal-ouros.png',
    tres: '/docs/sinal-tres.png'
  });
  const SLOT_ORDER = Object.freeze(['p0', 'p3', 'p2', 'p1']);
  const getVisualSeatId = (senderIndex, localPlayerIndex) => {
    if (!Number.isInteger(senderIndex) || senderIndex < 0 || senderIndex > 3 ||
        !Number.isInteger(localPlayerIndex) || localPlayerIndex < 0 || localPlayerIndex > 3) return null;
    const rotated = [0, 1, 2, 3].map((_, offset) => (localPlayerIndex - offset + 4) % 4);
    const visualPosition = rotated.indexOf(senderIndex);
    return SLOT_ORDER[visualPosition] || null;
  };
  let controlsAvailable = false;
  let activeBubble = null;
  let bubbleTimer = null;
  const button = document.getElementById('btnSinais');
  const panel = document.getElementById('sinaisPanel');
  const socket = window.trucoSocket;

  const closePanel = () => {
    panel?.classList.add('oculto');
    button?.setAttribute('aria-expanded', 'false');
  };
  const setControlsAvailable = available => {
    controlsAvailable = available === true;
    button?.classList.toggle('oculto', !controlsAvailable);
    if (!controlsAvailable) closePanel();
  };
  const showSignal = data => {
    if (!data || !Object.prototype.hasOwnProperty.call(ASSETS, data.signal)) return;
    const slotId = getVisualSeatId(data.senderIndex, window.myPlayerIndex);
    const slot = slotId ? document.getElementById(slotId) : null;
    if (!slot) return;
    if (bubbleTimer !== null) window.clearTimeout(bubbleTimer);
    activeBubble?.remove();
    const rect = slot.getBoundingClientRect();
    const bubble = document.createElement('img');
    bubble.className = 'private-signal-bubble';
    bubble.src = ASSETS[data.signal];
    bubble.alt = '';
    bubble.setAttribute('aria-hidden', 'true');
    bubble.style.left = (rect.left + rect.width / 2) + 'px';
    bubble.style.top = (rect.top - 2) + 'px';
    document.body.appendChild(bubble);
    activeBubble = bubble;
    bubbleTimer = window.setTimeout(() => {
      activeBubble?.remove();
      activeBubble = null;
      bubbleTimer = null;
    }, 3000);
  };

  window.trucoSignals = Object.freeze({ getVisualSeatId, setControlsAvailable, closePanel });
  if (button && panel) {
    button.addEventListener('click', event => {
      event.preventDefault();
      if (!controlsAvailable) return;
      const opening = panel.classList.contains('oculto');
      if (opening) panel.classList.remove('oculto');
      else closePanel();
      button.setAttribute('aria-expanded', String(opening));
    });
    panel.addEventListener('click', event => {
      const option = event.target?.closest?.('[data-sinal]');
      const signal = option?.dataset?.sinal;
      if (!controlsAvailable || !Object.prototype.hasOwnProperty.call(ASSETS, signal)) return;
      socket?.emit('sendSignal', { signal }, response => {
        if (!response?.ok) console.warn('[sinais] Não foi possível enviar o sinal:', response?.error || 'erro desconhecido');
      });
      closePanel();
    });
    document.addEventListener('click', event => {
      if (panel.classList.contains('oculto')) return;
      if (panel.contains(event.target) || button.contains(event.target)) return;
      closePanel();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closePanel();
    });
  }
  socket?.on?.('privateSignal', showSignal);
})();
