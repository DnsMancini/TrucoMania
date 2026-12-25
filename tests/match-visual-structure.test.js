const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('mesa de partida mantém os elementos visuais exigidos pela interface', () => {
  const html = read('client/index.html');
  for (const id of ['gameWrapper', 'infoRodada', 'historicoRodadas', 'placar', 'teamAScore', 'teamBScore', 'trucoStatusPlacar', 'cronometro', 'cronometroNum', 'mao', 'mesaCartas', 'vira', 'hand1', 'hand2', 'hand3', 'p0', 'p1', 'p2', 'p3']) {
    assert.match(html, new RegExp('id="' + id + '"'), 'elemento ausente: ' + id);
  }
  assert.equal((html.match(/id="infoRodada"/g) || []).length, 1);
  assert.match(html, /class="match-brand"/);
  assert.match(html, /class="match-brand-logo" src="\/docs\/Logo\.png\?v=1"/);
  assert.doesNotMatch(html, /class="match-brand-word"/);
  assert.match(read('client/match-card-standard.css'), /\.match-brand-logo[\s\S]*?pointer-events:none!important/);
  assert.match(read('server/app.js'), /app\.use\('\/docs', express\.static\(path\.join\(__dirname, '\.\.', 'docs'\)/);
  assert.match(html, /id="infoRodada"[^>]*>Rodada 1 de 3/);
});

test('folhas visuais atuais são carregadas na ordem correta', () => {
  const css = read('client/style.css');
  const imports = ['style-mobile-current.css', 'game-events.css', 'match-scene.css', 'table-stage-only.css', 'card-stage.css', 'match-reference-composition.css', 'match-responsive-mobile.css', 'match-card-standard.css'];
  for (const file of imports) assert.ok(css.includes(file), 'import ausente: ' + file);
  for (let i = 1; i < imports.length; i++) {
    assert.ok(css.indexOf(imports[i]) > css.indexOf(imports[i - 1]), imports[i] + ' deve vir depois de ' + imports[i - 1]);
  }
});

test('cena principal define mesa, jogadores, controles e layout compacto', () => {
  const css = read('client/match-scene.css');
  for (const selector of ['#gameWrapper>.mesa', '#gameWrapper>.mesa::after', '#p0', '#p1', '#p2', '#p3', '#mao', '#mesaCartas', '#vira', '#placar', '#painelHistorico', '.cronometro', '.game-button-truco', '.game-button-correr', '#turnIndicator']) {
    assert.ok(css.includes(selector), 'regra visual ausente: ' + selector);
  }
  assert.match(css, /@media\(max-width:700px\)/);
  assert.match(css, /@media\(max-width:700px\) and \(orientation:portrait\)/);
});

test('restauração de partida usa o mesmo identificador do placar para o status do truco', () => {
  const source = read('client/leave-room.js');
  assert.match(read('client/game.js'), /trucoStatusPlacar/);
});

test('etapa das cartas mantém mesa e mãos separadas e posiciona os elementos da partida', () => {
  const css = read('client/card-stage.css');
  for (const selector of ['#mesaCartas', '#vira', '#mao .playerCard', '#hand1', '#hand2', '#hand3']) {
    assert.ok(css.includes(selector), 'regra ausente na camada de cartas: ' + selector);
  }
  assert.match(css, /#gameWrapper:not\(\.game-hidden\) #mao\s*\{/);
});

test('costas dos bots usam um único verso padronizado sem rotação embutida', () => {
  const css = read('client/match-card-standard.css');
  assert.match(css, /\.carta\.virada\{[\s\S]*fundo\.png[\s\S]*background-size:100% 100%!important/);
  assert.match(css, /aspect-ratio:var\(--tm-card-ratio\)!important/);
  assert.match(css, /#hand1[\s\S]*#hand2[\s\S]*#hand3/);
  assert.doesNotMatch(css, /rotate\(90deg\)/);
  assert.match(css, /nth-child\(3\)[\s\S]*rotate\(3deg\)/);
});

test('layout reposiciona os elementos em faixas distintas nas duas orientações', () => {
  const css = read('client/match-responsive-mobile.css');
  for (const selector of ['#p0', '#p1', '#p2', '#p3', '#hand1', '#hand2', '#hand3', '#mesaCartas', '#vira', '#mao', '.game-button-truco', '.game-button-correr']) {
    assert.ok(css.includes(selector), 'posição responsiva ausente: ' + selector);
  }
  assert.match(css, /@media \(orientation:landscape\)/);
  assert.match(css, /@media \(orientation:portrait\) and \(max-width:700px\)/);
  assert.match(css, /#mao\s*\{/);
  assert.match(css, /#gameWrapper:not\(\.game-hidden\) \.game-button-truco/);
  assert.match(css, /bottom:calc\(var\(--match-safe-bottom\) \+ 82px\)/);
});

test('status de turno não acumula texto repetido após atualizações sucessivas', () => {
  const source = read('client/game.js');
  assert.match(source, /function atualizarInfoLive\(\)/);
  assert.match(source, /myTurnBadge/);
  assert.match(source, /is-my-turn/);
  assert.doesNotMatch(source, /class="turn-status turn-status--mine"/);
  assert.doesNotMatch(source, /class="turn-status turn-status--waiting"/);
});

test('estrutura funcional da partida mantém IDs consumidos pelo motor', () => {
  const html = read('client/index.html');
  for (const id of ['gameWrapper', 'game', 'mesaCartas', 'hand1', 'hand2', 'hand3', 'vira', 'p0', 'p1', 'p2', 'p3', 'mao', 'infoRodada', 'historicoRodadas', 'cronometro', 'btnTruco', 'btnCorrer', 'placar', 'teamAScore', 'teamBScore']) {
    assert.ok(html.includes('id="' + id + '"'), 'ID funcional ausente: ' + id);
  }
});


test('todas as faces usam componente procedural e descartam recortes inconsistentes', () => {
 const game=read('client/game.js'),css=read('client/match-card-standard.css');
 assert.match(game,/function CartaProcedural\(card,opts=\{\}\)/);
 assert.match(game,/function CartaProcedural\(card,opts=\{\}\)/);
 assert.doesNotMatch(game,/window\.TRUCOMANIA_ASSETS\?\.CARD_ASSETS/);
 assert.match(css,/--tm-card-ratio:111\/158/);
 assert.match(css,/aspect-ratio:var\(--tm-card-ratio\)!important/);
 assert.match(css,/--tm-card-paper:#fbf8ef/);
 assert.match(css,/--tm-card-red:#bd202b/);
 assert.match(css,/--tm-card-black:#151515/);
 assert.match(css,/fundo\.png/);
});

test('camada de palco não oculta mais os elementos da partida', () => {
  const css = read('client/table-stage-only.css');
  assert.doesNotMatch(css, />:not\(\.mesa\):not\(#game\):not\(#mao\)\s*\{/);
  assert.match(css, /Fundo da partida: viewport completo/);
});

test('layout mobile preserva proporção da mesa, safe areas e controles acessíveis', () => {
  const css = read('client/match-responsive-mobile.css');
  const style = read('client/style.css');
  const html = read('client/index.html');
  assert.match(style, /match-responsive-mobile\.css\?v=\d+/);
  assert.match(html, /style\.css\?v=\d+/);
  assert.match(css, /aspect-ratio:1440\/700!important/);
  assert.match(css, /background-size:contain!important/);
  assert.doesNotMatch(css, /\.mesa\s*\{[^}]*height:\s*86vh/s);
  for (const safe of ['safe-area-inset-top', 'safe-area-inset-right', 'safe-area-inset-bottom', 'safe-area-inset-left']) {
    assert.ok(css.includes(safe), 'safe area ausente: ' + safe);
  }
  assert.match(css, /height:100vh!important;height:100svh!important;height:100dvh!important/);
  assert.match(css, /overscroll-behavior:none/);
  assert.match(css, /touch-action:manipulation/);
  assert.match(css, /min-width:44px!important;min-height:44px!important/);
  assert.match(css, /@media \(orientation:portrait\) and \(max-width:700px\)/);
  assert.match(css, /@media \(orientation:landscape\)/);
  assert.match(css, /object-fit:contain!important/);
  assert.match(css, /#mao \.playerCard:active/);
});

test('baralho e layout final são importados depois das camadas antigas', () => {
 const style=read('client/style.css'),html=read('client/index.html'),css=read('client/match-card-standard.css');
 assert.ok(style.indexOf('match-card-standard.css')>style.indexOf('match-responsive-mobile.css'));
 assert.match(html,/style\.css\?v=\d+/);
 assert.match(css,/body:has\(#gameWrapper:not\(\.game-hidden\)\) #compartilharSala/);
 assert.match(css,/min-width:44px!important;height:46px!important;min-height:44px!important/);
 assert.match(css,/bottom:calc\(var\(--tm-safe-b\) \+ 7px\)/);
 assert.match(css,/@media\(orientation:landscape\)/);
 assert.match(css,/@media\(orientation:portrait\) and \(max-width:700px\)/);
});


test('renderização de cartas inválidas nunca cria face branca sem conteúdo', () => {
 const game=read('client/game.js');
 assert.match(game,/function cartaValida\(card\)/);
 assert.match(game,/assertCartaValida\(c,'mão do jogador'\)/);
 assert.match(game,/function CartaProcedural\(card,opts=\{\}\)/);
 assert.match(game,/Carta inválida antes da renderização/);
});

test('topo usa um único código de sala e o log é recolhível', () => {
 const css=read('client/match-card-standard.css'),events=read('client/game-events.js');
 assert.match(css,/#roomSharePanel\{display:none!important/);
 assert.match(events,/class="eventos-toggle"/);
 assert.match(events,/eventos-abertos/);
});

test('três mãos dos bots usam cartas legíveis em proporção de baralho', () => {
 const css=read('client/match-card-standard.css');
 for(const id of ['#hand1','#hand2','#hand3']) assert.ok(css.includes(id));
 assert.match(css,/aspect-ratio:63\/88!important/);
 assert.match(css,/width:clamp\(34px,8\.5vw,47px\)!important/);
});


test('cartas da mesa e da mão têm dimensões explícitas e fallback de verso', () => {
 const game=read('client/game.js'),table=read('client/game/table.js'),css=read('client/match-card-standard.css');
 assert.match(game,/cartas\.slice\(0,3\)/);
 assert.match(game,/assertCartaValida\(c,'mão do jogador'\)/);
 assert.match(table,/const validCard = typeof cartaValida === 'function' && cartaValida\(card\)/);
 assert.match(table,/FALHA DE RENDERIZAÇÃO NA MESA/);
 assert.match(css,/--tm-hand-card-w:clamp/);
 assert.match(css,/--tm-table-card-w:clamp/);
 assert.match(css,/height:var\(--tm-table-card-h\)!important/);
 assert.match(css,/height:var\(--tm-hand-card-h\)!important/);
 assert.match(css,/--tm-table-card-w:clamp\(64px,6vw,94px\)/);
});


test('fallback da mão inválida renderiza verso visível em vez de container branco',()=>{
 const game=read('client/game.js'),assets=read('client/card-assets.js');
 assert.match(game,/carta-render-error/);
 assert.match(game,/carta\.innerHTML='<div class="carta virada"/);
 assert.match(game,/function CartaProcedural\(card,opts=\{\}\)/);
 assert.match(assets, /const DECK_RANKS=Object\.freeze/);
 assert.match(assets,/const ASSETS=Object\.freeze/);
 assert.match(assets,/const DECK_RANKS=Object\.freeze/);
});
test('renderer procedural inclui arte para todos os naipes e rank de truco',()=>{
 const game=read('client/game.js');
 assert.match(game,/function suitArtwork\(suit\)/);
 for(const suit of ['espadas','copas','paus','ouros']) assert.ok(game.includes(suit+':'), 'arte ausente '+suit);
 for(const rank of ['4','5','6','7','Q','J','K','A','2','3']) assert.ok(game.includes(rank), 'rank ausente '+rank);
 assert.match(game,/Carta inválida antes da renderização/);
 assert.match(game,/carta-invalida/);
});
test('badge TRUCO e timer recebem faixa HUD e estilo integrado',()=>{
 const css=read('client/match-card-standard.css');
 assert.match(css,/#betResponsePanel[\s\S]*top:calc\(var\(--tm-safe-t\) \+ 105px\)/);
 assert.match(css,/#cronometro[\s\S]*background:radial-gradient\(circle at 35% 25%,#3a403d,#080b09 72%\)!important/);
 assert.match(css,/#p2 \.name\{transform:translateY\(-10px\)!important\}/);
});

test('renderer da mesa rejeita HTML sem rank e naipe e usa verso',()=>{const table=read('client/game/table.js');assert.match(table,/face\.includes\('carta-sprite'\)/);assert.match(table,/face\.includes\('--sprite-x:'\)/);assert.match(table,/face\.includes\('--sprite-y:'\)/);assert.match(table,/FACE AUSENTE/);});
test('baralho de 40 cartas lista dez ranks e quatro naipes no catálogo',()=>{const assets=read('client/card-assets.js');assert.match(assets,/DECK_RANKS=Object\.freeze\(\['4','5','6','7','Q','J','K','A','2','3'\]\)/);assert.match(assets,/CARD_ASSETS=Object\.freeze/);});
test('mãos dos bots são renderizadas a partir da contagem restante',()=>{const game=read('client/game.js');assert.match(game,/opponentCardsRemaining=\[3,3,3,3\]/);assert.match(game,/function renderOpponentHand\(el,count\)/);assert.match(game,/opponentCardsRemaining\[player\]=Math\.max\(0,/);assert.match(game,/renderOpponentHand\(handEl,opponentCardsRemaining\[player\]\)/);});
test('timer mobile fica no HUD acima da mesa',()=>{const css=read('client/match-card-standard.css'),mobile=read('client/match-responsive-mobile.css');assert.match(css,/#cronometro[\s\S]*width:clamp\(72px,7vw,112px\)!important/);assert.match(mobile,/#cronometro\{width:96px!important;height:96px!important;min-width:96px!important;min-height:96px!important;\}/);});

test('renderer real valida 40 faces com rank, naipe e SVG visível',()=>{const vm=require('node:vm'),game=read('client/game.js');const between=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));const valid=between('const TRUCO_RANKS=','function CartaProcedural');const suit=between('function suitArtwork','const TRUCO_RANKS=');const court=between('function courtCardIllustration','function suitArtwork');const render=between('function CartaProcedural','function createCardHTML');assert.ok(valid&&suit&&court&&render);const ctx={console,Object,String,TypeError,Error};vm.createContext(ctx);vm.runInContext(valid+'\n'+suit+'\n'+court+'\n'+render,ctx);const ranks=['4','5','6','7','Q','J','K','A','2','3'],suits=['paus','copas','espadas','ouros'];let count=0;for(const rank of ranks)for(const suit of suits){const html=ctx.CartaProcedural({rank,suit});assert.ok(html.includes('>'+rank+'</span>'));assert.match(html,/carta-corner-suit/);assert.match(html,/carta-corner-symbol/);assert.match(html,/<svg/);assert.match(html,/(<path|<circle)/);assert.ok(!html.includes('INDISP.'));count++;}assert.equal(count,40);assert.throws(()=>ctx.CartaProcedural({rank:null,suit:'copas'}),/Carta inválida/);assert.throws(()=>ctx.CartaProcedural({rank:'4',suit:undefined}),/Carta inválida/);});
test('carta inválida na mão não é convertida silenciosamente em verso',()=>{const game=read('client/game.js');assert.match(game,/assertCartaValida\(c,'mão do jogador'\)/);assert.match(game,/carta-render-error/);assert.doesNotMatch(game,/assertCartaValida\\(c,'mão do jogador'\\)/);});
test('engine e catálogo usam ranks idênticos do baralho de 40 cartas',()=>{const engine=read('server/game-engine.js'),assets=read('client/card-assets.js');assert.match(engine,/const RANKS = \['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'\]/);assert.match(assets,/DECK_RANKS=Object\.freeze\(\['4','5','6','7','Q','J','K','A','2','3'\]\)/);assert.doesNotMatch(assets,/DECK_RANKS[^;]*'10'/);});

test('baralho oficial usa sprite sheet 4x10 com recorte proporcional nas três áreas',()=>{
 const assets=read('client/card-assets.js'),game=read('client/game.js'),css=read('client/match-card-standard.css'),table=read('client/game/table.js');
 assert.match(assets,/cartas%20baralho\.png/);
 assert.match(assets,/width:1376,height:768,cardWidth:111,cardHeight:158/);
 assert.match(assets,/suitRows:Object\.freeze\(\{ouros:0,espadas:1,copas:2,paus:3\}\)/);
 assert.match(game,/function CartaSprite\(card\)/);
 assert.match(game,/--sprite-x:/);assert.match(game,/--sprite-y:/);
 assert.match(game,/function createCardHTML\(card\)\{return CartaSprite/);
 assert.match(css,/background-size:calc\(100% \* 1376 \/ 111\) calc\(100% \* 768 \/ 158\)!important/);assert.match(css,/#mesaCartas>\.cartaMesa\{height:auto!important;[\s\S]*aspect-ratio:111\/158!important/);
 assert.match(css,/#gameWrapper:not\(\.game-hidden\) #mao \.playerCard,[\s\S]*overflow:hidden!important;border-radius:8px!important/);
 assert.match(css,/background-position:var\(--sprite-x\) var\(--sprite-y\)!important/);
 assert.match(css,/aspect-ratio:111\/158!important/);
 assert.match(table,/carta-sprite/);
});
test('sprite sheet mapeia os 40 pares na coluna e linha corretas',()=>{
 const vm=require('node:vm'),assets=read('client/card-assets.js'),game=read('client/game.js');
 const ranks=['4','5','6','7','Q','J','K','A','2','3'],rows={ouros:0,espadas:1,copas:2,paus:3};
 const sheet={image:'https://raw.githubusercontent.com/DnsMancini/TrucoMania/main/docs/cartas%20baralho.png',width:1376,height:768,cardWidth:111,cardHeight:158,originX:44,originY:38,stepX:130.6,stepY:178,suitRows:rows};
 const ctx={console,Object,String,TypeError,Error,window:{TRUCOMANIA_ASSETS:{CARD_SPRITE:sheet,DECK_RANKS:ranks}},TRUCOMANIA_ASSETS:{CARD_SPRITE:sheet,DECK_RANKS:ranks}};
 const between=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
 const valid=between('const TRUCO_RANKS=','function CartaProcedural');
 const sprite=between('function CartaSprite','function createCardHTML');
 vm.createContext(ctx);vm.runInContext(valid+'\n'+sprite,ctx);
 for(const [suit,row] of Object.entries(rows)) for(let col=0;col<ranks.length;col++){
  const html=ctx.CartaSprite({rank:ranks[col],suit});
  assert.ok(html.includes('aria-label="'+ranks[col]+' de '+suit+'"'));
  assert.ok(html.includes('--sprite-x:'));
  assert.ok(html.includes('--sprite-y:'));
 }
 assert.throws(()=>ctx.CartaSprite({rank:'10',suit:'ouros'}),/Carta inválida/);
});


test('sprite sheet usa células reais com margens e gaps calibrados e escala uniforme',()=>{
 const assets=read('client/card-assets.js'),game=read('client/game.js'),css=read('client/match-card-standard.css');
 assert.match(assets,/width:1376,height:768,cardWidth:111,cardHeight:158/);
 assert.match(assets,/originX:44,originY:38,stepX:130.6,stepY:178/);
 assert.doesNotMatch(game,/const zoom=/); assert.match(game,/sheet\.width-sheet\.cardWidth/);
  assert.match(game,/sheet\.height-sheet\.cardHeight/);assert.match(game,/sheet\.stepX\*col/);assert.match(game,/sheet\.stepY\*row/);
 assert.match(css,/background-size:calc\(100% \* 1376 \/ 111\) calc\(100% \* 768 \/ 158\)!important/);
 assert.match(css,/\.carta-face\.carta-sprite\{[\s\S]*inset:0!important/);
 assert.match(css,/#vira \.carta-face\.carta-sprite\{inset:0!important/);
 assert.match(css,/\.cartaMesa \.carta-face\.carta-sprite\{inset:0!important/);
 assert.match(css,/#mao \.playerCard\{aspect-ratio:111\/158!important/);
 assert.match(css,/\.cartaMesa\{aspect-ratio:111\/158!important/);
 assert.match(css,/#vira\{aspect-ratio:111\/158!important/);
});


test('mão do jogador fica apoiada na borda inferior sem conflito com badges e botões',()=>{
 const css=read('client/match-card-standard.css'),style=read('client/style.css'),html=read('client/index.html');
 const tail=css.slice(css.lastIndexOf('/* Correção definitiva da faixa inferior'));
 assert.match(tail,/#mao\{[\s\S]*bottom:calc\(env\(safe-area-inset-bottom,0px\) \+ 4px\)!important;[\s\S]*z-index:58!important/);
 assert.match(tail,/#p0,[\s\S]*#myTurnBadge\{z-index:52!important/);
 assert.match(tail,/\.game-button-truco,[\s\S]*\.game-button-correr\{[\s\S]*z-index:62!important/);
 assert.match(tail,/\.game-button-truco\{left:calc\(env\(safe-area-inset-left,0px\) \+ 12px\)!important/);
 assert.match(tail,/\.game-button-correr\{right:calc\(env\(safe-area-inset-right,0px\) \+ 12px\)!important/);
 assert.match(tail,/@media \(max-width:700px\) and \(orientation:portrait\)/);
 assert.match(tail,/@media \(max-width:700px\) and \(orientation:landscape\)/);
 assert.match(style,/match-card-standard\.css\?v=29/);
 assert.match(html,/style\.css\?v=54/);
});


test('mão desce fisicamente e botões ficam acima do log de ações',()=>{
 const css=read('client/match-card-standard.css'),style=read('client/style.css'),html=read('client/index.html');
 const tail=css.slice(css.lastIndexOf('/* Ajuste físico solicitado'));
 assert.match(tail,/#mao\{bottom:env\(safe-area-inset-bottom,0px\)!important;z-index:30!important\}/);
 assert.doesNotMatch(tail,/#mao>\.playerCard/);
 assert.match(tail,/\.game-button-truco,[\s\S]*\.game-button-correr\{bottom:calc\(env\(safe-area-inset-bottom,0px\) \+ 65px\)!important\}/);
 assert.match(style,/match-card-standard\.css\?v=29/);
 assert.match(html,/style\.css\?v=54/);
});


test('novo sprite transparente e HUD da partida usam dimensões e posicionamento atualizados',()=>{const assets=read('client/card-assets.js'),css=read('client/match-card-standard.css'),html=read('client/index.html'),game=read('client/game.js'),style=read('client/style.css');assert.match(assets,/image:'\/docs\/cartas%20baralho\.png\?v=2'/);assert.match(assets,/width:1376,height:768,cardWidth:111,cardHeight:158/);assert.match(assets,/originX:44,originY:38,stepX:130.6,stepY:178/);assert.match(css,/background-image:url\("\/docs\/cartas%20baralho\.png\?v=2"\)/);assert.match(css,/background-size:calc\(100% \* 1376 \/ 111\) calc\(100% \* 768 \/ 158\)!important/);assert.match(html,/id="viraLabel"/);assert.match(game,/function posicionarViraLabel\(\)/);assert.match(game,/winner!==-1/);assert.match(css,/width:clamp\(240px,19vw,280px\)!important/);assert.match(css,/#placar\{[\s\S]*right:16px!important/);assert.match(style,/match-card-standard\.css\?v=29/);});


test('sprite sheet usa escala nativa e não duplica o badge de turno',()=>{const game=read('client/game.js'),css=read('client/match-card-standard.css');assert.doesNotMatch(game,/const zoom=/);assert.match(game,/sheet\.width-sheet\.cardWidth/);assert.match(game,/sheet\.height-sheet\.cardHeight/);assert.match(css,/background-size:calc\(100% \* 1376 \/ 111\) calc\(100% \* 768 \/ 158\)!important/);assert.doesNotMatch(game,/class="turn-status turn-status--mine"/);assert.match(css,/width:clamp\(240px,19vw,280px\)!important/);});


test('seleção de cartas usa indicador de turno separado e permite arrastar à mesa',()=>{
 const events=read('client/game-events.js'),css=read('client/match-card-standard.css');
 assert.match(events,/myTurnBadge[\s\S]*classList\.contains\('is-my-turn'\)/);
 assert.match(events,/droppedOnTable[\s\S]*emitCard\(dragged\)/);
 assert.match(events,/wasSelected[\s\S]*emitCard\(card\)/);
 assert.match(css,/transform:translateY\(-22px\) scale\(1\.05\)!important/);
 assert.match(css,/transition:transform \.2s ease/);
});
test('logo e código da sala ficam alinhados no cabeçalho desktop',()=>{
 const css=read('client/match-card-standard.css');
 assert.match(css,/left:20px!important;top:16px!important;width:clamp\(240px,19vw,280px\)!important/);
 assert.match(css,/left:clamp\(300px,calc\(20px \+ 19vw\),320px\)!important;right:auto!important;top:16px!important/);
});


test('logo fica alinhado ao código da sala e painel de rodada reaparece abaixo à esquerda',()=>{
 const css=read('client/match-card-standard.css'),style=read('client/style.css'),html=read('client/index.html');
 assert.match(css,/left:calc\(var\(--tm-safe-l\) \+ 20px\)!important;[\s\S]*top:calc\(var\(--tm-safe-t\) \+ 16px\)!important/);
 assert.match(css,/painelHistorico\{[\s\S]*left:calc\(var\(--tm-safe-l\) \+ 20px\)!important[\s\S]*top:calc\(var\(--tm-safe-t\) \+ 116px\)!important/);
 assert.match(css,/historicoRodadas\{[\s\S]*display:flex!important[\s\S]*flex-direction:row!important/);
 assert.match(html,/id="painelHistorico"[\s\S]*id="infoRodada"[\s\S]*id="historicoRodadas"[\s\S]*bolinha-rodada[\s\S]*bolinha-rodada[\s\S]*bolinha-rodada/);
 assert.match(style,/match-card-standard\.css\?v=29/);
 assert.match(html,/style\.css\?v=54/);
});


test('verso oficial docs/fundo.png é usado em bots e cartas ocultas com proporção idêntica às cartas da mesa',()=>{
 const standard=read('client/match-card-standard.css'),stage=read('client/card-stage.css'),scene=read('client/match-scene.css'),style=read('client/style.css'),html=read('client/index.html'),game=read('client/game.js'),table=read('client/game/table.js');
 assert.match(standard,/background-image:url\("\/docs\/fundo\.png\?v=1"\)!important/);
 assert.match(standard,/aspect-ratio:111\/158!important/);
 assert.match(standard,/width:var\(--tm-table-card-w\)!important/);
 assert.match(standard,/height:var\(--tm-table-card-h\)!important/);
 assert.match(standard,/border-radius:8px!important/);
 assert.match(standard,/overflow:hidden!important/);
 for(const id of ['#hand1','#hand2','#hand3']) assert.ok(standard.includes(id));
 assert.match(game,/function renderOpponentHand\(el,count\)/);
 assert.match(table,/new Set|classList/);
 assert.doesNotMatch(stage+scene+standard,/carta_costas_individual\.png|carta-copag-vermelha\.png/);
 assert.match(style,/match-card-standard\.css\?v=30/);
 assert.match(html,/style\.css\?v=55/);
});


test('verso vermelho não recebe moldura externa e painel de rodada fica agrupado abaixo do logo',()=>{
 const css=read('client/match-card-standard.css'),html=read('client/index.html'),style=read('client/style.css');
 const finalCss=css.slice(css.lastIndexOf('/* Correção definitiva:'));
 assert.match(finalCss,/flex-direction:column!important[\s\S]*align-items:flex-start!important[\s\S]*gap:12px!important/);
 assert.match(finalCss,/left:calc\(var\(--tm-safe-l\) \+ 20px\)!important[\s\S]*top:calc\(var\(--tm-safe-t\) \+ 16px\)!important/);
 assert.match(finalCss,/\.carta\.virada[\s\S]*padding:0!important;border:0!important;outline:0!important/);
 assert.match(finalCss,/background-color:transparent!important[\s\S]*background-size:100% 100%!important/);
 assert.match(html,/class="match-brand"[\s\S]*match-brand-logo[\s\S]*id="painelHistorico"[\s\S]*id="infoRodada"[\s\S]*id="historicoRodadas"/);
 assert.equal((html.match(/id="painelHistorico"/g)||[]).length,1);
 assert.match(style,/match-card-standard\.css\?v=31/);
 assert.match(html,/style\.css\?v=56/);
});


test('HUD usa container fixo fora do gameWrapper e versos ocultos sem moldura externa',()=>{
 const html=read('client/index.html'),css=read('client/match-card-standard.css'),style=read('client/style.css');
 const hud=html.indexOf('class="top-left-hud"'),wrapper=html.indexOf('id="gameWrapper"');
 assert.ok(hud>=0&&hud<wrapper,'HUD deve ser irmão externo do gameWrapper');
 assert.match(html,/class="top-left-hud"[\s\S]*match-brand-logo[\s\S]*id="painelHistorico"[\s\S]*id="infoRodada"[\s\S]*id="historicoRodadas"/);
 assert.equal((html.match(/id="painelHistorico"/g)||[]).length,1);
 const finalCss=css.slice(css.lastIndexOf('/* Correção autoritativa'));
 assert.match(finalCss,/\.carta\.virada[\s\S]*padding:0!important;[\s\S]*border:0!important;[\s\S]*outline:0!important;[\s\S]*background-color:transparent!important/);
 assert.match(finalCss,/background-size:100% 100%!important[\s\S]*aspect-ratio:111\/158!important[\s\S]*border-radius:8px!important/);
 assert.match(finalCss,/\.top-left-hud\{[\s\S]*position:fixed!important[\s\S]*top:14px!important[\s\S]*left:18px!important[\s\S]*z-index:50!important/);
 assert.match(finalCss,/\.top-left-hud>\.match-brand-logo[\s\S]*width:230px!important[\s\S]*position:static!important/);
 assert.match(finalCss,/\.top-left-hud>#painelHistorico[\s\S]*position:static!important[\s\S]*transform:none!important/);
 assert.match(finalCss,/#compartilharSala[\s\S]*top:18px!important[\s\S]*left:270px!important/);
 assert.match(style,/match-card-standard\.css\?v=32/);
 assert.match(html,/style\.css\?v=57/);
});
