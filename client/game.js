const socket = io(window.location.origin);
window.trucoSocket = socket;

// Lobby
const lobbyDiv = document.getElementById('lobby');
const gameWrapper = document.getElementById('gameWrapper');
const nameInput = document.getElementById('nameInput');
const createBtn = document.getElementById('createBtn');
const roomsListEl = document.getElementById('roomsList');
const contagemEl = document.getElementById('contagemRegressiva');
const contagemNumero = document.getElementById('contagemNumero');
const roomVisibilityEl = document.getElementById('roomVisibility');
const roomFillBotsEl = document.getElementById('roomFillBots');
const roomCodeInput = document.getElementById('roomCodeInput');
const joinCodeBtn = document.getElementById('joinCodeBtn');
const randomMatchBtn = document.getElementById('randomMatchBtn');

// Elementos do jogo
const gameContainer = document.getElementById('game');
const mesaCartas = document.getElementById('mesaCartas');
const viraEl = document.getElementById('vira');
const viraLabelEl = document.getElementById('viraLabel');
const hand1 = document.getElementById('hand1');
const hand2 = document.getElementById('hand2');
const hand3 = document.getElementById('hand3');
const maoDiv = document.getElementById('mao');
const infoRodadaEl = document.getElementById('infoRodada');
let roundLabelText='Rodada 1 de 3';
function definirTextoRodada(text){roundLabelText=String(text||'Rodada 1 de 3');if(infoRodadaEl){const match=roundLabelText.match(/^Rodada ([0-9]+) de 3$/);if(match){infoRodadaEl.replaceChildren(document.createTextNode('Rodada '));const numero=document.createElement('span');numero.className='rodada-numero';numero.textContent=match[1];infoRodadaEl.append(numero,document.createTextNode(' de 3'));}else{infoRodadaEl.textContent=roundLabelText;}infoRodadaEl.hidden=false;infoRodadaEl.setAttribute('aria-live','polite');infoRodadaEl.setAttribute('aria-atomic','true');}}
const trucoStatusEl = document.getElementById('trucoStatusPlacar');
const btnTruco = document.getElementById('btnTruco');
const btnCorrer = document.getElementById('btnCorrer');
const teamAScoreEl = document.getElementById('teamAScore');
const teamBScoreEl = document.getElementById('teamBScore');
const painelHistorico = document.getElementById('historicoRodadas');
const toastEl = document.getElementById('toast');
const telaFinal = document.getElementById('telaFinal');
const textoFinal = document.getElementById('textoFinal');
const resumoFinal = document.getElementById('resumoFinal');
const cronometroEl = document.getElementById('cronometro');
const cronometroNum = document.getElementById('cronometroNum');
// O cronômetro fica fora do painel de rodada para ter posicionamento independente.
if (cronometroEl && gameWrapper && cronometroEl.parentElement !== gameWrapper) gameWrapper.appendChild(cronometroEl);

const audioTruco = document.getElementById('audioTruco');
const audioCarta = document.getElementById('audioCarta');
const audioDistribuir = document.getElementById('audioDistribuir');
const audioNove = document.getElementById('audioNove');
const audioSeis = document.getElementById('audioSeis');
const audioDoze = document.getElementById('audioDoze');
const apostaAudioSources = { truco:'/audio/Truco.mp3', retruco:'/audio/Seis.mp3', valenove:'/audio/Nove.mp3', valedoze:'/audio/Doze.mp3' };
const apostaAudioCache = {};
function tocarSomAposta(level){const existing={truco:audioTruco,retruco:audioSeis,valenove:audioNove,valedoze:audioDoze}[level];const audio=existing||(apostaAudioCache[level]||=new Audio(apostaAudioSources[level]||apostaAudioSources.truco));if(!audio)return;audio.preload='auto';audio.volume=1;audio.currentTime=0;audio.play().catch(()=>{});}
const nomesSlots={p0:document.querySelector('#p0 .name'),p1:document.querySelector('#p1 .name'),p2:document.querySelector('#p2 .name'),p3:document.querySelector('#p3 .name')};
const SLOT_ORDER=['p0','p3','p2','p1']; const HAND_SLOTS=[null,hand3,hand2,hand1];
let opponentCardsRemaining=[3,3,3,3],myPlayerIndex=null,playerHand=[],currentPlayers=[],gameActive=false,aguardandoResposta=false,isMyTurn=false,currentGameCode=null,currentHandValue=1,myNickname='',isMaoDe11Decision=false,isMaoDe11Hand=false,isMaoDeFerro=false,currentBetLevel=null,lastBetTeam=null,isRespondingToBet=false,renderedRound=-1,renderGeneration=0,betResponsePanel=null,trucoBubbleTimers={left:null,right:null,top:null};
const TRUCO_BUBBLE_SEATS=Object.freeze({left:{slot:'p1',relativeIndex:3,asset:'/docs/truco%20jogador%20esquerda.png?v=1'},right:{slot:'p3',relativeIndex:1,asset:'/docs/truco%20jogador%20direita.png?v=1'},top:{slot:'p2',relativeIndex:2,asset:'/docs/truco%20jogador%20superior.png?v=1'}});
function ensurePlayerTrucoBubble(position){
 const config=TRUCO_BUBBLE_SEATS[position];
 if(!config)return null;
 const seatEl=document.getElementById(config.slot);
 if(!seatEl)return null;
 let bubbleEl=document.getElementById('truco-bubble-'+position);
 if(bubbleEl)return{seatEl,bubbleEl};
 bubbleEl=document.createElement('div');
 bubbleEl.id='truco-bubble-'+position;
 bubbleEl.className='truco-speech-bubble bubble-'+position+' hidden';
 bubbleEl.setAttribute('aria-live','polite');
 bubbleEl.setAttribute('aria-atomic','true');
 const image=document.createElement('img');
 image.className='truco-speech-bg';
 image.src=config.asset;
 image.alt='';
 image.setAttribute('aria-hidden','true');
 const content=document.createElement('div');
 content.className='truco-speech-content';
 const caller=document.createElement('span');
 caller.className='truco-speech-caller';
 const points=document.createElement('span');
 points.className='truco-speech-points';
 content.append(caller,points);
 bubbleEl.append(image,content);
 seatEl.appendChild(bubbleEl);
 return{seatEl,bubbleEl};
}
function hidePlayerTrucoBubble(position){
 if(!Object.prototype.hasOwnProperty.call(trucoBubbleTimers,position))return;
 if(trucoBubbleTimers[position]){clearTimeout(trucoBubbleTimers[position]);trucoBubbleTimers[position]=null;}
 const config=TRUCO_BUBBLE_SEATS[position];
 const seatEl=document.getElementById(config.slot);
 const bubbleEl=document.getElementById('truco-bubble-'+position);
 if(bubbleEl){bubbleEl.classList.remove('is-animating');bubbleEl.classList.add('hidden');}
 if(seatEl)seatEl.classList.remove('calling-truco');
}
function hideAllTrucoBubbles(){Object.keys(TRUCO_BUBBLE_SEATS).forEach(hidePlayerTrucoBubble);}
function showPlayerTrucoBubble(position,playerName,points=3,durationMs=0,level='truco'){
 if(!Object.prototype.hasOwnProperty.call(TRUCO_BUBBLE_SEATS,position))return;
 hideAllTrucoBubbles();
 const elements=ensurePlayerTrucoBubble(position);
 if(!elements)return;
 const{seatEl,bubbleEl}=elements;
 const resolvedName=String(playerName||seatEl.querySelector('.name')?.textContent?.trim()||'Jogador');
 const callerEl=bubbleEl.querySelector('.truco-speech-caller');
 const pointsEl=bubbleEl.querySelector('.truco-speech-points');
 const levelName=({truco:'TRUCO',retruco:'SEIS',valenove:'NOVE',valedoze:'DOZE'})[level]||'TRUCO';
 callerEl.textContent=level==='truco'?resolvedName+' pediu TRUCO!':resolvedName+' aumentou para '+levelName+'!';
 pointsEl.textContent='Valendo '+points+' '+(points===1?'ponto':'pontos');
 bubbleEl.classList.remove('hidden','is-animating');
 void bubbleEl.offsetWidth;
 bubbleEl.classList.add('is-animating');
 seatEl.classList.add('calling-truco');
 if(durationMs>0)trucoBubbleTimers[position]=setTimeout(()=>hidePlayerTrucoBubble(position),durationMs);
}
function atualizarBalãoAposta(data){
 if(!data||!Number.isInteger(data.challenger)||myPlayerIndex===null){hideAllTrucoBubbles();return;}
 const relativePlayers=rotateArrayForPlayer([0,1,2,3],myPlayerIndex);
 const relativeIndex=relativePlayers.indexOf(data.challenger);
 const position=({1:'right',2:'top',3:'left'})[relativeIndex];
 if(!position){hideAllTrucoBubbles();return;}
 const player=currentPlayers[data.challenger];
 const level=data.level||'truco';
 const points=({truco:3,retruco:6,valenove:9,valedoze:12})[level]||currentHandValue||3;
 showPlayerTrucoBubble(position,player?.name||'Jogador',points,0,level);
}
function atualizarStatusTruco(level=currentBetLevel){if(!trucoStatusEl)return;if(isMaoDeFerro){trucoStatusEl.textContent='Mão de Ferro';return;}if(isMaoDe11Hand||isMaoDe11Decision){trucoStatusEl.textContent='Mão de 11';return;}const value=({truco:3,retruco:6,valenove:9,valedoze:12})[level]||currentHandValue;trucoStatusEl.textContent=value>1?`Truco: ${value} pts`:'Truco: Nenhum';}
function criarPainelResposta(){if(betResponsePanel)return betResponsePanel;betResponsePanel=document.createElement('div');betResponsePanel.id='betResponsePanel';betResponsePanel.innerHTML='<div class="bet-response-actions"><button type="button" id="betAcceptBtn" aria-label="ACEITAR"><span class="bet-accept-label">ACEITAR</span><img class="bet-accept-art" alt="" hidden /></button><button type="button" id="betRaiseBtn" aria-label="AUMENTAR"><span class="bet-raise-label">AUMENTAR</span><img class="bet-raise-art" alt="" hidden /></button><button type="button" id="betFleeBtn">CORRER</button></div>';gameWrapper.appendChild(betResponsePanel);betResponsePanel.querySelector('#betAcceptBtn').addEventListener('click',()=>responderApostaDentroDoJogo('accept'));betResponsePanel.querySelector('#betRaiseBtn').addEventListener('click',()=>{const raiseTo=currentBetLevel==='truco'?'retruco':currentBetLevel==='retruco'?'valenove':currentBetLevel==='valenove'?'valedoze':null;if(raiseTo)responderApostaDentroDoJogo(raiseTo);});betResponsePanel.querySelector('#betFleeBtn').addEventListener('click',()=>responderApostaDentroDoJogo('flee'));return betResponsePanel;}
function esconderPainelResposta(){if(betResponsePanel)betResponsePanel.classList.remove('visible');gameWrapper.classList.remove('bet-response-active');}
function configurarArteBotaoAceitar(level){if(!betResponsePanel)return;const button=betResponsePanel.querySelector('#betAcceptBtn');const image=button?.querySelector('.bet-accept-art');const label=button?.querySelector('.bet-accept-label');if(!button||!image||!label)return;const art=level==='truco'?'/docs/aceitar%20truco.png?v=2':level==='retruco'?'/docs/aceitar%20seis.png?v=2':null;const usarTexto=()=>{if(art&&image.dataset.requestedArt!==art)return;button.classList.remove('has-accept-art');image.removeAttribute('src');image.removeAttribute('data-requested-art');image.alt='';image.hidden=true;label.hidden=false;button.setAttribute('aria-label','ACEITAR');};if(!art){image.onerror=null;usarTexto();return;}image.onerror=()=>usarTexto();image.dataset.requestedArt=art;image.alt=level==='truco'?'Aceitar Truco':'Aceitar Seis';image.hidden=false;label.hidden=true;button.classList.add('has-accept-art');button.setAttribute('aria-label',image.alt.toUpperCase());image.src=art;}
function configurarArteBotaoAumentar(currentLevel,nextLevel){if(!betResponsePanel)return;const button=betResponsePanel.querySelector('#betRaiseBtn');const image=button?.querySelector('.bet-raise-art');const label=button?.querySelector('.bet-raise-label');if(!button||!image||!label)return;const art=currentLevel==='truco'&&nextLevel==='retruco'?'/docs/aceitar%20seis.png?v=3':null;const fallback=nextLevel?(`AUMENTAR PARA ${{retruco:'6',valenove:'9',valedoze:'12'}[nextLevel]||''}`):'AUMENTAR';const usarTexto=()=>{if(art&&image.dataset.requestedArt!==art)return;button.classList.remove('has-raise-art');image.removeAttribute('src');image.removeAttribute('data-requested-art');image.alt='';image.hidden=true;label.textContent=fallback;label.hidden=false;button.setAttribute('aria-label',fallback);};if(!art){image.onerror=null;usarTexto();return;}image.onerror=()=>usarTexto();image.dataset.requestedArt=art;image.alt='Responder com seis';image.hidden=false;label.hidden=true;button.classList.add('has-raise-art');button.setAttribute('aria-label','RESPONDER COM SEIS');image.src=art;}
function mostrarPainelResposta(){if(!isRespondingToBet||!currentBetLevel)return;const panel=criarPainelResposta();configurarArteBotaoAceitar(currentBetLevel);const nextLevel=currentBetLevel==='truco'?'retruco':currentBetLevel==='retruco'?'valenove':currentBetLevel==='valenove'?'valedoze':null;configurarArteBotaoAumentar(currentBetLevel,nextLevel);panel.querySelector('#betRaiseBtn').classList.toggle('oculto',!nextLevel);gameWrapper.classList.add('bet-response-active');panel.classList.add('visible');btnTruco.classList.add('oculto');btnCorrer.classList.add('oculto');}
function responderApostaDentroDoJogo(action){if(!gameActive||!isRespondingToBet||!currentBetLevel)return;if(action!=='accept'&&action!=='flee'&&!['retruco','valenove','valedoze'].includes(action))return;if(action!=='accept'&&action!=='flee')tocarSomAposta(action);socket.emit('respondBet',action);aguardandoResposta=false;isRespondingToBet=false;esconderPainelResposta();clearTurnTimer();}
document.addEventListener('user-authenticated',e=>{if(e.detail&&e.detail.nickname){myNickname=e.detail.nickname;if(nameInput)nameInput.value=myNickname;const p0avatar=document.querySelector('#p0 .avatar');if(p0avatar)p0avatar.textContent=e.detail.avatar||myNickname.charAt(0).toUpperCase();}});
function getPlayerName(){const profileName=myNickname||document.getElementById('playerDisplayName')?.textContent?.trim();return profileName||'Jogador';}
const turnIndicator=document.createElement('div');turnIndicator.id='turnIndicator';document.body.appendChild(turnIndicator);
function posicionarSeta(currentPlayer){if(!gameActive||currentPlayer===undefined||currentPlayer===null||myPlayerIndex===null){turnIndicator.classList.remove('visible');return;}const rotated=rotateArrayForPlayer([0,1,2,3],myPlayerIndex);const visualPos=rotated.indexOf(currentPlayer);if(visualPos<0){turnIndicator.classList.remove('visible');return;}const slotId=SLOT_ORDER[visualPos];const slot=document.getElementById(slotId);if(!slot){turnIndicator.classList.remove('visible');return;}const rect=slot.getBoundingClientRect();const rotations=[0,90,180,-90];turnIndicator.style.left=rect.left+rect.width/2+'px';turnIndicator.style.top=rect.top+rect.height/2+'px';turnIndicator.style.transform=`translate(-50%, -50%) rotate(${rotations[visualPos]}deg)`;turnIndicator.classList.add('visible');}
function posicionarViraLabel(){if(!viraLabelEl||!viraEl)return;if(viraEl.classList.contains('oculto')){viraLabelEl.classList.add('oculto');return;}const rect=viraEl.getBoundingClientRect();if(!rect.width||!rect.height)return;viraLabelEl.classList.remove('oculto');viraLabelEl.style.position='fixed';viraLabelEl.style.transform='none';viraLabelEl.style.left=rect.left+'px';viraLabelEl.style.top=(rect.top-26)+'px';}
window.addEventListener('resize',()=>requestAnimationFrame(posicionarViraLabel));
function esconderSeta(){turnIndicator.classList.remove('visible');} function rotateArrayForPlayer(arr,startIndex){return arr.map((_,i)=>arr[(startIndex-i+arr.length)%arr.length]);}
const TRUCO_RANKS=Object.freeze(['4','5','6','7','Q','J','K','A','2','3']);
const TRUCO_SUITS=Object.freeze(['paus','copas','espadas','ouros']);
function cartaValida(card){return Boolean(card&&typeof card==='object'&&!Array.isArray(card)&&typeof card.rank==='string'&&TRUCO_RANKS.includes(card.rank)&&typeof card.suit==='string'&&TRUCO_SUITS.includes(card.suit));}
function assertCartaValida(card,source='renderer'){if(!cartaValida(card)){const error=new TypeError('[TrucoMania] Carta inválida antes da renderização ('+source+'): '+JSON.stringify(card));console.error(error.message,{source,card,rank:card?.rank,naipe:card?.suit});throw error;}return card;}
function CartaSprite(card){
 assertCartaValida(card,'CartaSprite');
 const sheet=window.TRUCOMANIA_ASSETS?.CARD_SPRITE;
 if(!sheet)throw new Error('[TrucoMania] Sprite sheet do baralho não carregado.');
 const col=TRUCOMANIA_ASSETS.DECK_RANKS.indexOf(card.rank);
 const row=sheet.suitRows[card.suit];
 if(col<0||!Number.isInteger(row))throw new TypeError('[TrucoMania] Posição de sprite inválida: '+card.rank+'/'+card.suit);
 const x=((sheet.originX+sheet.stepX*col)/(sheet.width-sheet.cardWidth))*100;
 const y=((sheet.originY+sheet.stepY*row)/(sheet.height-sheet.cardHeight))*100;
 return '<div class="carta-face carta-sprite" role="img" aria-label="'+card.rank+' de '+card.suit+'" style="--sprite-x:'+x.toFixed(4)+'%;--sprite-y:'+y.toFixed(4)+'%"></div>';
}
function createCardHTML(card){return CartaSprite(assertCartaValida(card,'createCardHTML'));}
function atualizarCodigoSala(code) {
 if (!code) return;
 currentGameCode = code;
 if (typeof window.trucoSetRoomCode === 'function') window.trucoSetRoomCode(code);
}
function exibirErroAcaoLobby(result, fallback) {
 if (result?.code === 'AUTH_REQUIRED') return;
 alert(result?.error || fallback);
}
function joinRoomFromList(code) {
 const name = getPlayerName();
 socket.emit('joinRoom', { roomCode: code, playerName: name }, result => {
  if (result?.error) return exibirErroAcaoLobby(result, 'Não foi possível entrar na sala.');
  if (!result?.roomCode) return alert('O servidor não confirmou sua entrada na sala.');
  atualizarCodigoSala(result.roomCode);
  hideReconnectButton();
  enterWaitingRoom(result);
 });
}
let creatingRoom = false;
const createButtonLabel = createBtn?.textContent || 'Criar Sala';
function finishCreateRoomRequest() {
 creatingRoom = false;
 if (!createBtn) return;
 createBtn.disabled = false;
 createBtn.removeAttribute('aria-busy');
 createBtn.textContent = createButtonLabel;
}
if (createBtn) createBtn.addEventListener('click', event => {
 event.preventDefault();
 if (creatingRoom || createBtn.disabled) return;
 creatingRoom = true;
 createBtn.disabled = true;
 createBtn.setAttribute('aria-busy', 'true');
 createBtn.textContent = 'Conectando...';
 const name = getPlayerName();
 const options = {
  visibility: roomVisibilityEl?.value || 'public',
  fillWithBots: roomFillBotsEl?.checked !== false
 };
 socket.emit('createRoom', { playerName: name, options }, result => {
  finishCreateRoomRequest();
  if (result?.error) return exibirErroAcaoLobby(result, 'Não foi possível criar a sala.');
  if (!result?.roomCode) {
   console.error('[LOBBY] createRoom retornou uma resposta sem roomCode:', result);
   return alert('O servidor não confirmou a criação da sala. Tente novamente.');
  }
  atualizarCodigoSala(result.roomCode);
  hideReconnectButton();
  enterWaitingRoom(result);
 });
});
if (joinCodeBtn) joinCodeBtn.addEventListener('click', () => {
 const code = roomCodeInput?.value.trim().toUpperCase();
 if (!code) return alert('Informe o código da sala.');
 joinRoomFromList(code);
});
if (roomCodeInput) roomCodeInput.addEventListener('keydown', event => {
 if (event.key === 'Enter') joinCodeBtn?.click();
});
if (roomCodeInput) roomCodeInput.addEventListener('input', () => {
 roomCodeInput.value = roomCodeInput.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
});
if (randomMatchBtn) randomMatchBtn.addEventListener('click', () => {
 if (randomMatchBtn.disabled) return;
 randomMatchBtn.disabled = true;
 randomMatchBtn.textContent = '🎲 Procurando partida...';
 const restore = () => {
  randomMatchBtn.disabled = false;
  randomMatchBtn.textContent = '🎲 Partida Aleatória';
 };
 const name = getPlayerName();
 socket.emit('randomMatch', { playerName: name }, result => {
  if (result?.error) {
   restore();
   return exibirErroAcaoLobby(result, 'Não foi possível encontrar uma partida.');
  }
  if (result?.createNew) {
   socket.emit('createRoom', { playerName: name, options: { visibility: 'public', fillWithBots: true } }, createResult => {
    restore();
    if (createResult?.error) return exibirErroAcaoLobby(createResult, 'Não foi possível criar a sala.');
    if (!createResult?.roomCode) return alert('O servidor não confirmou a criação da sala.');
    atualizarCodigoSala(createResult.roomCode);
    hideReconnectButton();
    enterWaitingRoom(createResult);
   });
   return;
  }
  restore();
  if (!result?.roomCode) return alert('O servidor não confirmou sua entrada na partida.');
  atualizarCodigoSala(result.roomCode);
  hideReconnectButton();
  enterWaitingRoom(result);
 });
});
function hideReconnectButton() {
 const button = document.getElementById('reconnectGameBtn');
 if (button) button.style.display = 'none';
}
function showReconnectButton() {
 const entryPanel = document.querySelector('.entry-panel');
 if (!entryPanel || !socket) return;
 let button = document.getElementById('reconnectGameBtn');
 if (!button) {
  button = document.createElement('button');
  button.id = 'reconnectGameBtn';
  button.className = 'lobby-button';
  button.style.cssText = 'width:100%;margin-top:10px;border:1px solid rgba(241,196,15,.45);background:rgba(241,196,15,.08);color:#f1c40f;font-weight:700;';
  button.textContent = '↩️ Retornar à partida';
  entryPanel.appendChild(button);
  button.addEventListener('click', () => {
   if (button.disabled) return;
   button.disabled = true;
   button.textContent = '↩️ Retornando...';
   socket.emit('reconnectToGame', result => {
    if (result?.ok) {
     hideReconnectButton();
     return;
    }
    button.disabled = false;
    button.textContent = '↩️ Retornar à partida';
    exibirErroAcaoLobby(result, 'Não foi possível retornar à partida.');
   });
  });
 }
 button.disabled = false;
 button.textContent = '↩️ Retornar à partida';
 button.style.display = 'block';
}
socket.on('authenticated', data => data?.reconnectAvailable ? showReconnectButton() : hideReconnectButton());
socket.on('gameStateRestore', hideReconnectButton);
socket.on('authError', hideReconnectButton);
socket.on('disconnect', hideReconnectButton);
document.addEventListener('truco-auth-required', hideReconnectButton);
function enterWaitingRoom(res){lobbyDiv.classList.add('game-hidden');gameWrapper.classList.remove('game-hidden');window.trucoSignals?.setControlsAvailable(false);contagemEl.classList.remove('oculto');contagemNumero.textContent='15';maoDiv.innerHTML='';mesaCartas.innerHTML='';viraEl.classList.add('oculto');btnTruco.classList.add('oculto');btnCorrer.classList.add('oculto');telaFinal.classList.remove('show');esconderPainelResposta();esconderSeta();}
socket.on('connect',()=>socket.emit('getRooms'));
socket.on('roomsUpdate',rooms=>{if(!roomsListEl)return;roomsListEl.innerHTML='';if(!rooms.length){roomsListEl.innerHTML='<div class="lobby-empty">Nenhuma sala disponível no momento</div>';return;}rooms.forEach(room=>{const div=document.createElement('div');div.className='room-item';div.innerHTML=`<div class="room-item-main"><div class="room-tier">Mesa competitiva</div><strong class="room-code">Sala ${room.code}</strong><div class="room-meta">${room.players}/4 jogadores <span class="room-live-dot"></span> Ao vivo</div></div><button class="join-room-btn">Entrar</button>`;div.querySelector('.join-room-btn').addEventListener('click',()=>joinRoomFromList(room.code));roomsListEl.appendChild(div);});});
socket.on('lobbyCountdown',({count})=>{if(!contagemNumero||gameActive)return;contagemNumero.textContent=String(Math.max(0,count));if(count<=0)contagemEl.classList.add('oculto');});
function resetOpponentHands(handsRemaining=[3,3,3,3]){opponentCardsRemaining=Array.from({length:4},(_,i)=>Math.max(0,Math.min(3,Number.isInteger(handsRemaining?.[i])?handsRemaining[i]:3)));for(let visual=1;visual<=3;visual++){const el=HAND_SLOTS[visual];if(!el)continue;const realPlayer=rotateArrayForPlayer([0,1,2,3],myPlayerIndex)[visual];renderOpponentHand(el,opponentCardsRemaining[realPlayer]);}}function renderOpponentHand(el,count){el.classList.remove('cartas-distribuindo');el.replaceChildren();for(let i=0;i<count;i++){const back=document.createElement('div');back.className='carta virada';back.setAttribute('aria-label','Carta de costas');el.appendChild(back);}}
function animarDistribuicaoCartas(){
 const containers=[maoDiv,hand1,hand2,hand3].filter(Boolean);
 containers.forEach(el=>el.classList.remove('cartas-distribuindo'));
 let sequence=0;
 for(let cardIndex=0;cardIndex<3;cardIndex++){
  for(const el of containers){
   const card=el.children[cardIndex];
   if(!card)continue;
   card.style.setProperty('--deal-delay',`${sequence*150}ms`);
   sequence++;
  }
 }
 containers.forEach(el=>el.classList.add('cartas-distribuindo'));
 clearTimeout(animarDistribuicaoCartas.timer);
 animarDistribuicaoCartas.timer=setTimeout(()=>{
  containers.forEach(el=>{
   el.classList.remove('cartas-distribuindo');
   Array.from(el.children).forEach(card=>card.style.removeProperty('--deal-delay'));
  });
 },Math.max(0,(sequence-1)*150+550));
}
function isAllowedAvatarUrl(value){try{const url=new URL(value);return url.protocol==='https:'&&['firebasestorage.googleapis.com','storage.googleapis.com'].includes(url.hostname)}catch{return false}}
const BOT_SEAT_IMAGES=Object.freeze({p1:'/docs/bot%20esquerda.png?v=1',p2:'/docs/Bot%20parceiro.png?v=1',p3:'/docs/bot%20direita.png?v=1'});
function updatePlayerAvatar(slotId,player){const seatEl=document.getElementById(slotId);const avatarEl=seatEl?.querySelector('.avatar');if(!avatarEl)return;avatarEl.replaceChildren();const fallback=player?.avatar||(player?.isBot?'🤖':'🎮');const botImage=player?.isBot?BOT_SEAT_IMAGES[slotId]:null;seatEl.classList.toggle('bot-image-seat',Boolean(botImage));avatarEl.classList.toggle('bot-image-avatar',Boolean(botImage));if(botImage){const img=document.createElement('img');img.className='bot-seat-image';img.src=botImage;img.alt='';img.loading='eager';img.decoding='async';img.onerror=()=>{avatarEl.replaceChildren();avatarEl.textContent=fallback;avatarEl.classList.remove('bot-image-avatar');seatEl.classList.remove('bot-image-seat');avatarEl.style.background=''};avatarEl.appendChild(img);avatarEl.style.background='transparent'}else if(isAllowedAvatarUrl(player?.avatarUrl)){const img=document.createElement('img');img.src=player.avatarUrl;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>{avatarEl.replaceChildren();avatarEl.textContent=fallback};avatarEl.appendChild(img);avatarEl.style.background='none'}else{avatarEl.textContent=fallback;avatarEl.style.background=''}avatarEl.classList.add('has-avatar')}
function updatePlayerNames(players){if(!Array.isArray(players)||myPlayerIndex===null)return;currentPlayers=players.slice();const rotatedPlayers=rotateArrayForPlayer(players,myPlayerIndex);for(let i=0;i<4;i++){const slotId=SLOT_ORDER[i];const slotEl=nomesSlots[slotId];const player=rotatedPlayers[i];if(slotEl&&slotId!=='p0')slotEl.textContent=(player?.name||'')+(player?.isBot?' (Bot)':'');updatePlayerAvatar(slotId,player)}}
function renderCurrentRound(roundCards,round){mesaCartas.innerHTML='';renderedRound=round;const current=roundCards?.[round]||[];for(let player=0;player<4;player++){const card=current[player];if(card)gameTable.addTableCard(player,card,round,isMaoDeFerro||card.hidden===true,false);}}
socket.on('handStart',data=>{const loadingOverlay=document.getElementById('contagemRegressiva');loadingOverlay?.classList.add('oculto');loadingOverlay?.classList.remove('matchmaking-active');if(loadingOverlay)loadingOverlay.style.display='none';renderGeneration++;renderedRound=0;gameActive=true;myPlayerIndex=data.player;window.myPlayerIndex=myPlayerIndex;isMaoDeFerro=Boolean(data.maoDeFerro);isMaoDe11Hand=Boolean(data.maoDe11);playerHand=isMaoDeFerro?Array.from({length:Array.isArray(data.hand)?data.hand.length:3},()=>({hidden:true})):(Array.isArray(data.hand)?data.hand.slice():[]);currentHandValue=data.handValue;lastBetTeam=null;currentBetLevel=null;aguardandoResposta=false;isRespondingToBet=false;isMaoDe11Decision=Boolean(data.maoDe11&&data.turnStage==='mao11Decision'&&!data.maoDe11DecisionMade&&data.player%2===data.maoDe11Team);esconderPainelResposta();hideAllTrucoBubbles();updatePlayerNames(data.players);resetOpponentHands([3,3,3,3]);renderizarMao(playerHand,!isMaoDeFerro);animarDistribuicaoCartas();teamAScoreEl.textContent=data.scores[0];teamBScoreEl.textContent=data.scores[1];definirTextoRodada('Rodada 1 de 3');atualizarStatusTruco(null);isMyTurn=data.currentPlayer===myPlayerIndex;posicionarSeta(data.currentPlayer);viraEl.classList.remove('oculto','virada');viraEl.innerHTML=createCardHTML(data.vira);posicionarViraLabel();requestAnimationFrame(posicionarViraLabel);mesaCartas.innerHTML='';painelHistorico.querySelectorAll('.bolinha-rodada').forEach(b=>b.className='bolinha-rodada bolinha-pendente');audioDistribuir?.play().catch(()=>{});clearTurnTimer();if(isMaoDe11Decision)mostrarControlesMaoDe11();else if(isMyTurn){btnCorrer.classList.remove('oculto');atualizarBotaoTruco();startTurnTimer();}else{btnTruco.classList.add('oculto');btnCorrer.classList.add('oculto');}atualizarInfoLive();});
let canonicalGameStateRestoreRegistered=false;const originalSocketOn=socket.on.bind(socket);socket.on=function(eventName,...args){if(eventName==='gameStateRestore'&&canonicalGameStateRestoreRegistered)return this;return originalSocketOn(eventName,...args);};
socket.on('gameStateRestore',data=>{if(!data||myPlayerIndex===null||data.player!==myPlayerIndex)myPlayerIndex=data?.player??myPlayerIndex;window.myPlayerIndex=myPlayerIndex;if(myPlayerIndex===null||!Array.isArray(data?.players))return;renderGeneration++;gameActive=true;if(data.roomCode)atualizarCodigoSala(data.roomCode);isMaoDeFerro=Boolean(data.maoDeFerro);playerHand=isMaoDeFerro?Array.from({length:Number.isInteger(data.handsRemaining?.[myPlayerIndex])?data.handsRemaining[myPlayerIndex]:3},()=>({hidden:true})):(Array.isArray(data.hand)?data.hand.slice():[]);currentHandValue=data.handValue??1;isMaoDe11Decision=Boolean(data.maoDe11&&data.turnStage==='mao11Decision'&&!data.maoDe11DecisionMade&&myPlayerIndex%2===data.maoDe11Team);aguardandoResposta=data.turnStage==='respond';isRespondingToBet=Boolean(data.betState&&myPlayerIndex%2===data.betState.responderTeam);currentBetLevel=data.betState?.level||null;lastBetTeam=data.betState?data.betState.challenger%2:null;lobbyDiv.classList.add('game-hidden');gameWrapper.classList.remove('game-hidden');contagemEl.classList.add('oculto');telaFinal.classList.remove('show');updatePlayerNames(data.players);if(data.betState)atualizarBalãoAposta(data.betState);else hideAllTrucoBubbles();resetOpponentHands(data.handsRemaining||[3,3,3,3]);renderizarMao(playerHand,!isMaoDeFerro);teamAScoreEl.textContent=data.scores?.[0]??0;teamBScoreEl.textContent=data.scores?.[1]??0;definirTextoRodada(`Rodada ${(data.currentRound??0)+1} de 3`);atualizarStatusTruco(currentBetLevel);viraEl.classList.remove('oculto','virada');viraEl.innerHTML=createCardHTML(data.vira);posicionarViraLabel();requestAnimationFrame(posicionarViraLabel);painelHistorico.querySelectorAll('.bolinha-rodada').forEach((b,index)=>{const team=Array.isArray(data.roundWinners)?data.roundWinners[index]:undefined;if(team===0||team===1||team===-1)aplicarCorBolinha(index,team);else b.className='bolinha-rodada bolinha-pendente';});renderCurrentRound(data.roundCards||[],data.currentRound??0);isMyTurn=data.currentPlayer===myPlayerIndex&&data.turnStage==='play';posicionarSeta(data.currentPlayer);clearTurnTimer();if(isMaoDe11Decision)mostrarControlesMaoDe11();else if(isRespondingToBet)mostrarPainelResposta();else if(isMyTurn){btnCorrer.classList.remove('oculto');atualizarBotaoTruco();startTurnTimer();}else{btnTruco.classList.add('oculto');btnCorrer.classList.add('oculto');}atualizarInfoLive();});canonicalGameStateRestoreRegistered=true;
socket.on('playerStatus',players=>updatePlayerNames(players));
socket.on('maoDe11Decision',({team})=>{hideAllTrucoBubbles();isMaoDe11Decision=gameActive&&myPlayerIndex!==null&&myPlayerIndex%2===team;aguardandoResposta=false;isRespondingToBet=false;currentBetLevel=null;esconderPainelResposta();clearTurnTimer();if(isMaoDe11Decision)mostrarControlesMaoDe11();else{btnTruco.classList.add('oculto');btnCorrer.classList.add('oculto');}atualizarInfoLive();});
socket.on('maoDe11Started',({handValue,currentPlayer})=>{hideAllTrucoBubbles();isMaoDe11Decision=false;isMaoDe11Hand=true;currentHandValue=handValue;atualizarStatusTruco(null);posicionarSeta(currentPlayer);isMyTurn=currentPlayer===myPlayerIndex;aguardandoResposta=false;isRespondingToBet=false;currentBetLevel=null;esconderPainelResposta();clearTurnTimer();if(isMyTurn){btnCorrer.classList.remove('oculto');atualizarBotaoTruco();startTurnTimer();}else{btnTruco.classList.add('oculto');btnCorrer.classList.add('oculto');clearTurnTimer();}atualizarInfoLive();});
socket.on('turn',({currentPlayer})=>{if(isMaoDe11Decision)return;aguardandoResposta=false;isRespondingToBet=false;currentBetLevel=null;esconderPainelResposta();isMyTurn=currentPlayer===myPlayerIndex;posicionarSeta(currentPlayer);if(isMyTurn){btnCorrer.classList.remove('oculto');atualizarBotaoTruco();startTurnTimer();}else{btnTruco.classList.add('oculto');btnCorrer.classList.add('oculto');clearTurnTimer();}atualizarInfoLive();});
socket.on('cardPlayed',({player,card,round,hidden})=>{const effectiveRound=Number.isInteger(round)?round:Math.max(0,renderedRound);if(renderedRound!==effectiveRound&&renderedRound!==-1){mesaCartas.innerHTML='';renderedRound=effectiveRound;}gameTable.addTableCard(player,card,effectiveRound,Boolean(hidden)||isMaoDeFerro);audioCarta?.play().catch(()=>{});if(player===myPlayerIndex){const generationAtPlay=renderGeneration;requestAnimationFrame(()=>{if(generationAtPlay!==renderGeneration)return;if(hidden){if(playerHand.length)playerHand.shift();}else if(card){const idx=playerHand.findIndex(c=>c.suit===card.suit&&c.rank===card.rank);if(idx!==-1)playerHand.splice(idx,1);}renderizarMao(playerHand,!isMaoDeFerro);clearTurnTimer();});}else{const rotatedPlayers=rotateArrayForPlayer([0,1,2,3],myPlayerIndex);const relIndex=rotatedPlayers.indexOf(player);if(relIndex>0){const handEl=HAND_SLOTS[relIndex];if(handEl){opponentCardsRemaining[player]=Math.max(0,(opponentCardsRemaining[player]??3)-1);renderOpponentHand(handEl,opponentCardsRemaining[player]);}}}});
function aplicarCorBolinha(round,winnerTeam){const bolinha=painelHistorico.querySelectorAll('.bolinha-rodada')[round];if(!bolinha)return;const corClasse=winnerTeam===-1?'bolinha-empate':winnerTeam===myPlayerIndex%2?'bolinha-vitoria':'bolinha-derrota';bolinha.className='bolinha-rodada '+corClasse;}
socket.on('roundResult',({round,winner})=>{definirTextoRodada(round>=2?'Mão encerrada':`Rodada ${round+2} de 3`);aplicarCorBolinha(round,winner===-1?-1:winner%2);});
socket.on('handEnd',({winnerTeam,points,scores})=>{hideAllTrucoBubbles();mesaCartas.innerHTML='';renderedRound=-1;gameActive=false;isMaoDe11Hand=false;isMaoDe11Decision=false;isMaoDeFerro=false;aguardandoResposta=false;isRespondingToBet=false;currentBetLevel=null;lastBetTeam=null;isMyTurn=false;esconderPainelResposta();clearTurnTimer();teamAScoreEl.textContent=scores[0];teamBScoreEl.textContent=scores[1];btnTruco.classList.add('oculto');btnCorrer.classList.add('oculto');maoDiv.innerHTML='';hand1.innerHTML='';hand2.innerHTML='';hand3.innerHTML='';viraEl.classList.add('oculto');posicionarViraLabel();if(winnerTeam!==-1)mostrarMensagem(winnerTeam===myPlayerIndex%2?'Seu time ganhou a mão!':'Time adversário ganhou a mão.');else mostrarMensagem('Mão empatada — ninguém pontua.');esconderSeta();atualizarInfoLive();});
socket.on('setStart',({scores,setWins})=>{teamAScoreEl.textContent=scores?.[0]??0;teamBScoreEl.textContent=scores?.[1]??0;mostrarMensagem(`Novo set — ${setWins?.[0]??0} x ${setWins?.[1]??0}`);});
socket.on('matchOver',({winnerTeam,reason})=>{hideAllTrucoBubbles();gameActive=false;isMaoDe11Hand=false;isMaoDe11Decision=false;isMaoDeFerro=false;aguardandoResposta=false;isRespondingToBet=false;currentBetLevel=null;lastBetTeam=null;isMyTurn=false;esconderPainelResposta();clearTurnTimer();contagemEl.classList.add('oculto');telaFinal.classList.remove('vitoria','derrota','encerrada');if(reason==='all_offline')telaFinal.classList.add('encerrada');else telaFinal.classList.add(winnerTeam===myPlayerIndex%2?'vitoria':'derrota');telaFinal.classList.add('show');if(reason==='all_offline'){textoFinal.textContent='PARTIDA ENCERRADA';resumoFinal.textContent='Todos os jogadores ficaram offline.';}else{textoFinal.textContent=winnerTeam===myPlayerIndex%2?'VOCÊ VENCEU A PARTIDA!':'VOCÊ PERDEU A PARTIDA!';resumoFinal.textContent='Clique em Voltar ao Lobby para jogar novamente.';}document.getElementById('btnVoltarLobby').onclick=()=>location.reload();document.getElementById('btnBuscarNova').onclick=()=>location.reload();esconderSeta();atualizarVisibilidadeSinais();});
function handleBetChallenge({level,responderTeam,challenger}){if(isMaoDe11Decision)return;currentBetLevel=level;lastBetTeam=challenger%2;aguardandoResposta=true;isRespondingToBet=responderTeam===myPlayerIndex%2;atualizarStatusTruco(level);if(isRespondingToBet)mostrarPainelResposta();else{esconderPainelResposta();btnTruco.classList.add('oculto');btnCorrer.classList.add('oculto');}atualizarVisibilidadeSinais();}
socket.on('betCalled',data=>{handleBetChallenge(data);atualizarBalãoAposta(data);if(data.challenger!==myPlayerIndex)tocarSomAposta(data.level);});
socket.on('betRaised',data=>{handleBetChallenge(data);atualizarBalãoAposta(data);if(data.challenger!==myPlayerIndex)tocarSomAposta(data.level);});
socket.on('turnToRespond',({responderTeam})=>{if(isMaoDe11Decision)return;isRespondingToBet=responderTeam===myPlayerIndex%2;aguardandoResposta=true;if(isRespondingToBet)mostrarPainelResposta();else esconderPainelResposta();atualizarVisibilidadeSinais();});
socket.on('betAccepted',({handValue})=>{hideAllTrucoBubbles();if(isMaoDe11Decision)return;currentHandValue=handValue;atualizarStatusTruco(null);btnCorrer.classList.remove('oculto');aguardandoResposta=false;isRespondingToBet=false;currentBetLevel=null;esconderPainelResposta();if(isMyTurn){atualizarBotaoTruco();startTurnTimer();}atualizarInfoLive();});
function mostrarControlesMaoDe11(){btnTruco.disabled=false;btnTruco.classList.remove('oculto');btnTruco.textContent='JOGAR MÃO DE 11';btnCorrer.classList.remove('oculto');clearTurnTimer();}
function atualizarBotaoTruco(){if(isMaoDe11Hand&&!isMaoDe11Decision){btnTruco.classList.add('oculto');btnTruco.disabled=true;return;}if(!gameActive||isMaoDe11Decision||isMaoDeFerro){if(isMaoDe11Decision)mostrarControlesMaoDe11();else btnTruco.classList.add('oculto');return;}if(isRespondingToBet){btnTruco.classList.add('oculto');return;}if(aguardandoResposta||!isMyTurn){btnTruco.classList.add('oculto');return;}if(currentHandValue>=3&&lastBetTeam===myPlayerIndex%2){btnTruco.classList.add('oculto');return;}btnTruco.classList.remove('oculto');btnTruco.disabled=false;if(currentHandValue>=12)btnTruco.classList.add('oculto');else if(currentHandValue>=9)btnTruco.textContent='VALE DOZE';else if(currentHandValue>=6)btnTruco.textContent='VALE NOVE';else if(currentHandValue>=3)btnTruco.textContent='RETRUCO';else btnTruco.textContent='TRUCO';}
btnTruco.onclick=()=>{if(!gameActive)return;if(isMaoDe11Decision){socket.emit('respondMaoDe11','play');clearTurnTimer();return;}if(isMaoDe11Hand)return;if(isRespondingToBet)return;if(!isMyTurn||aguardandoResposta||isMaoDeFerro)return;let betType='truco';if(currentHandValue>=9)betType='valedoze';else if(currentHandValue>=6)betType='valenove';else if(currentHandValue>=3)betType='retruco';tocarSomAposta(betType);socket.emit('callBet',betType);clearTurnTimer();};
btnCorrer.onclick=()=>{if(!gameActive)return;if(isMaoDe11Decision)socket.emit('respondMaoDe11','flee');else if(isRespondingToBet)responderApostaDentroDoJogo('flee');else{if(!isMyTurn||isMaoDeFerro)return;socket.emit('fleeHand');}clearTurnTimer();};
function atualizarVisibilidadeSinais(){const disponivel=Boolean(gameActive&&myPlayerIndex!==null&&(isMaoDe11Decision||(aguardandoResposta?isRespondingToBet:isMyTurn)));window.trucoSignals?.setControlsAvailable(disponivel);}
function atualizarInfoLive(){atualizarVisibilidadeSinais();if(!gameActive||!infoRodadaEl)return;let turnBadge=document.getElementById('myTurnBadge');if(!turnBadge){turnBadge=document.createElement('div');turnBadge.id='myTurnBadge';turnBadge.innerHTML='<img class="my-turn-image" src="/assets/Sua%20Vez.png" alt="Sua vez" draggable="false">';gameWrapper.appendChild(turnBadge);}turnBadge.classList.toggle('is-my-turn',Boolean(isMyTurn&&!isMaoDe11Decision));turnBadge.classList.toggle('is-decision',Boolean(isMaoDe11Decision));if(infoRodadaEl.textContent!==roundLabelText)infoRodadaEl.textContent=roundLabelText;infoRodadaEl.hidden=false}
function renderizarMao(hand,faceUp=true){maoDiv.classList.remove('cartas-distribuindo');maoDiv.replaceChildren();const cartas=Array.isArray(hand)?hand:[];cartas.slice(0,3).forEach((c,index)=>{const carta=document.createElement('div');carta.className='carta playerCard';if(faceUp){try{carta.innerHTML=createCardHTML(assertCartaValida(c,'mão do jogador'));}catch(error){carta.classList.add('carta-render-error');carta.innerHTML='<div class="carta-face carta-invalida"><strong>ERRO DE CARTA</strong><span>Rank/naipe inválido</span></div>';carta.setAttribute('aria-label','Erro de carta inválida');}}else{carta.classList.add('virada');carta.innerHTML='<div class="carta virada" role="img" aria-label="Carta oculta na Mão de Ferro"></div>';}carta.style.pointerEvents='auto';carta.setAttribute('aria-pressed','false');carta.dataset.cardKey=faceUp&&cartaValida(c)?c.suit+':'+c.rank:'blind:'+index;carta.setAttribute('aria-label',faceUp&&cartaValida(c)?'Carta '+c.rank+' de '+c.suit:'Carta oculta');maoDiv.appendChild(carta);});}
function autoPlayRandomCard(){if(!gameActive||!isMyTurn||isMaoDe11Decision||playerHand.length===0)return;const idx=Math.floor(Math.random()*playerHand.length);socket.emit('playCard',isMaoDeFerro?{blindIndex:idx}:playerHand[idx]);}
function mostrarMensagem(texto){if(!texto||!toastEl)return;toastEl.textContent=texto;toastEl.style.display='block';setTimeout(()=>{toastEl.style.display='none';},3000);}
function suitSymbol(suit){const map={paus:'♣',copas:'♥',espadas:'♠',ouros:'♦'};return map[suit]||suit;}
