(function () {
  function addTableCard(player, card, round, hidden = false, animate = true) {
    const mesaCartas = document.getElementById('mesaCartas');
    if (!mesaCartas || player === undefined || player === null) return;

    const existing = mesaCartas.querySelector(`[data-card-player="${player}"][data-card-round="${round}"]`);
    if (existing) return;

    const rotatedPlayers = rotateArrayForPlayer([0, 1, 2, 3], myPlayerIndex);
    const relPos = rotatedPlayers.indexOf(player);
    const posicoes = ['c0', 'c1', 'c2', 'c3'];
    const cartaDiv = document.createElement('div');

    cartaDiv.className = `cartaMesa ${posicoes[relPos >= 0 ? relPos : player]}`;
    cartaDiv.dataset.cardPlayer = String(player);
    cartaDiv.dataset.cardRound = String(round);
    const validCard = typeof cartaValida === 'function' && cartaValida(card);
    if (hidden) { cartaDiv.innerHTML = '<div class="carta virada" role="img" aria-label="Carta oculta na Mão de Ferro"></div>'; } else { try { const face=createCardHTML(assertCartaValida(card,'carta da mesa')); if(!face.includes('carta-sprite')||!face.includes('--sprite-x:')||!face.includes('--sprite-y:'))throw new Error('Face sem recorte válido do sprite sheet'); cartaDiv.innerHTML=face; } catch(error) { console.error('[TrucoMania] FALHA DE RENDERIZAÇÃO NA MESA; carta recebida:',card,error); cartaDiv.innerHTML='<div class="carta-face carta-invalida"><strong>ERRO</strong><span>FACE AUSENTE</span></div>'; cartaDiv.classList.add('card-render-error'); } }

    if (!animate) {
      cartaDiv.style.opacity = '1';
      cartaDiv.style.animation = 'none';
      cartaDiv.style.translate = '0 0';
      cartaDiv.style.scale = '1';
    } else {
      cartaDiv.classList.add('cartaMesa-entrando');
      const finalizarEntrada = event => {
        if (event.target !== cartaDiv || event.animationName !== 'tm-table-card-entry') return;
        cartaDiv.classList.remove('cartaMesa-entrando');
        cartaDiv.style.opacity = '1';
        cartaDiv.style.translate = '0 0';
        cartaDiv.style.scale = '1';
        cartaDiv.removeEventListener('animationend', finalizarEntrada);
      };
      cartaDiv.addEventListener('animationend', finalizarEntrada);
    }

    mesaCartas.appendChild(cartaDiv);
  }

  window.gameTable = { addTableCard };
})();
