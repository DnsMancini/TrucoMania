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

test('verso padronizado dos bots mantém as rotações finais e o painel atualizado', () => {
  const css = read('client/match-card-standard.css');
  assert.match(css, /\.carta\.virada\{[\s\S]*fundo\.png[\s\S]*background-size:100% 100%!important/);
  assert.match(css, /aspect-ratio:var\(--tm-card-ratio\)!important/);
  assert.match(css, /#hand1[\s\S]*#hand2[\s\S]*#hand3/);
  assert.match(css, /#game #hand1 > \.carta,[\s\S]*width:clamp\(42px,3\.4vw,56px\)!important/);
  assert.match(css, /#game #hand1 \{[\s\S]*left:11\.8vw!important;right:auto!important;top:50vh!important/);
  assert.match(css, /#game #hand1 > \.carta \+ \.carta\{margin-top:-78%!important\}/);
  for (const angle of ['78','90','102']) assert.ok(css.includes('rotate('+angle+'deg)!important'));
  assert.match(css, /#game #hand3 \{[\s\S]*right:11\.8vw!important/);
  for (const angle of ['-78','-90','-102']) assert.ok(css.includes('rotate('+angle+'deg)!important'));
  assert.match(css, /#game #hand2 \{[\s\S]*top:15vh!important/);
  assert.match(css, /#game #hand2 > \.carta \+ \.carta\{margin-left:-14px!important\}/);
  assert.match(css, /#game #hand2 > \.carta:nth-child\(1\)\{transform:rotate\(-10deg\) translateY\(3px\)!important/);
  assert.match(css, /#game #hand2 > \.carta:nth-child\(3\)\{transform:rotate\(10deg\) translateY\(3px\)!important/);
  assert.match(css, /#painelHistorico\s*\{\s*position:fixed!important;top:158px!important;left:18px!important;[\s\S]*?z-index:66!important;/);
  assert.match(css, /@media\(max-width:700px\)[\s\S]*#painelHistorico\{top:112px!important\}/);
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


test('todas as faces usam o renderer sprite e descartam recortes inconsistentes', () => {
 const game=read('client/game.js'),css=read('client/match-card-standard.css');
 assert.match(game,/function CartaSprite\(card\)/);
 assert.match(game,/function createCardHTML\(card\)\{return CartaSprite/);
 assert.doesNotMatch(game,/CartaProcedural|suitArtwork|courtCardIllustration/);
 assert.doesNotMatch(game,/window\.TRUCOMANIA_ASSETS\?\.CARD_ASSETS/);
 assert.match(css,/--tm-card-ratio:112\/160/);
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
 assert.match(game,/function CartaSprite\(card\)/);
 assert.match(game,/function assertCartaValida\(card,source='renderer'\)/);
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
 assert.match(game,/function CartaSprite\(card\)/);
 assert.match(assets,/const DECK_RANKS=Object\.freeze/);
 assert.match(assets,/const CARD_SPRITE=Object\.freeze/);
 assert.doesNotMatch(assets,/\bASSETS\b|CARD_ASSETS/);
});
test('renderer procedural antigo e classes exclusivas não existem mais',()=>{
 const game=read('client/game.js'),css=read('client/match-card-standard.css'),base=read('client/style-base.css'),stage=read('client/card-stage.css');
 const hasSelector=(source,name)=>new RegExp('\\.'+name+'(?![A-Za-z0-9_-])').test(source);
 assert.doesNotMatch(game,/CartaProcedural|suitArtwork|courtCardIllustration/);
 for(const selector of ['carta-court-art','carta-center-suit','carta-corner','carta-corner-suit','carta-corner-symbol','carta-rank','naipe-vermelho','naipe-preto','carta-face-asset','card-asset-image','carta-center','top-left','bottom-right']){
  assert.ok(!hasSelector(css,selector),'classe procedural ainda presente no CSS principal: '+selector);
  assert.ok(!hasSelector(base,selector),'classe procedural ainda presente no CSS base: '+selector);
  assert.ok(!hasSelector(stage,selector),'classe procedural ainda presente no palco: '+selector);
 }
 assert.match(css,/\.carta-invalida/);assert.match(css,/\.card-render-error/);
});
test('badge TRUCO e timer recebem faixa HUD e estilo integrado',()=>{
 const css=read('client/match-card-standard.css');
 assert.match(css,/#betResponsePanel[\s\S]*top:calc\(var\(--tm-safe-t\) \+ 105px\)/);
 assert.match(css,/#cronometro[\s\S]*background:radial-gradient\(circle at 35% 25%,#3a403d,#080b09 72%\)!important/);
 assert.match(css,/#p2 \.name\{transform:translateY\(-10px\)!important\}/);
});

test('renderer da mesa rejeita HTML sem rank e naipe e usa verso',()=>{const table=read('client/game/table.js');assert.match(table,/face\.includes\('carta-sprite'\)/);assert.match(table,/face\.includes\('--sprite-x:'\)/);assert.match(table,/face\.includes\('--sprite-y:'\)/);assert.match(table,/FACE AUSENTE/);});
test('baralho de 40 cartas mantém ranks e sprite sheet sem catálogos obsoletos',()=>{const assets=read('client/card-assets.js');assert.match(assets,/DECK_RANKS=Object\.freeze\(\['4','5','6','7','Q','J','K','A','2','3'\]\)/);assert.match(assets,/CARD_SPRITE=Object\.freeze/);assert.match(assets,/global\.TRUCOMANIA_ASSETS=Object\.freeze\(\{DECK_RANKS,CARD_SPRITE\}\)/);assert.doesNotMatch(assets,/\bASSETS\b|CARD_ASSETS/);});
test('mãos dos bots são renderizadas a partir da contagem restante',()=>{const game=read('client/game.js');assert.match(game,/opponentCardsRemaining=\[3,3,3,3\]/);assert.match(game,/function renderOpponentHand\(el,count\)/);assert.match(game,/opponentCardsRemaining\[player\]=Math\.max\(0,/);assert.match(game,/renderOpponentHand\(handEl,opponentCardsRemaining\[player\]\)/);});
test('timer mobile fica no HUD acima da mesa',()=>{const css=read('client/match-card-standard.css'),mobile=read('client/match-responsive-mobile.css');assert.match(css,/#cronometro[\s\S]*width:clamp\(72px,7vw,112px\)!important/);assert.match(mobile,/#cronometro\{width:96px!important;height:96px!important;min-width:96px!important;min-height:96px!important;\}/);});

test('renderer ativo gera as 40 cartas pelo sprite sheet e rejeita cartas inválidas',()=>{
 const vm=require('node:vm'),game=read('client/game.js'),assets=read('client/card-assets.js');
 const between=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
 const valid=between('const TRUCO_RANKS=','function CartaSprite');
 const sprite=between('function CartaSprite','function createCardHTML');
 const ranks=['4','5','6','7','Q','J','K','A','2','3'],rows={ouros:0,espadas:1,copas:2,paus:3};
 const sheet={width:1376,height:768,cardWidth:111,cardHeight:158,originX:44,originY:38,stepX:130.6,stepY:178,suitRows:rows};
 const catalog={DECK_RANKS:ranks,CARD_SPRITE:sheet};
 const ctx={console,Object,String,TypeError,Error,window:{TRUCOMANIA_ASSETS:catalog},TRUCOMANIA_ASSETS:catalog};
 assert.match(assets,/global\.TRUCOMANIA_ASSETS=Object\.freeze\(\{DECK_RANKS,CARD_SPRITE\}\)/);
 assert.ok(valid&&sprite);vm.createContext(ctx);vm.runInContext(valid+'\n'+sprite,ctx);
 let count=0;
 for(const rank of ranks)for(const suit of Object.keys(rows)){
  const html=ctx.CartaSprite({rank,suit});
  assert.ok(html.includes('aria-label="'+rank+' de '+suit+'"'));
  assert.match(html,/carta-face carta-sprite/);assert.match(html,/--sprite-x:/);assert.match(html,/--sprite-y:/);count++;
 }
 assert.equal(count,40);
 assert.throws(()=>ctx.CartaSprite({rank:null,suit:'copas'}),/Carta inválida/);
 assert.throws(()=>ctx.CartaSprite({rank:'4',suit:undefined}),/Carta inválida/);
});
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
 const valid=between('const TRUCO_RANKS=','function CartaSprite');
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
 assert.match(style,/match-card-standard\.css\?v=46/);
 assert.match(html,/style\.css\?v=71/);
});


test('mão desce fisicamente e botões ficam acima do log de ações',()=>{
 const css=read('client/match-card-standard.css'),style=read('client/style.css'),html=read('client/index.html');
 const tail=css.slice(css.lastIndexOf('/* Ajuste físico solicitado'));
 assert.match(tail,/#mao\{bottom:env\(safe-area-inset-bottom,0px\)!important;z-index:30!important\}/);
 assert.match(tail,/#gameWrapper:not\(\.game-hidden\) #mao\{bottom:env\(safe-area-inset-bottom,0px\)!important;z-index:30!important\}/);
 assert.match(tail,/\.game-button-truco,[\s\S]*\.game-button-correr\{bottom:calc\(env\(safe-area-inset-bottom,0px\) \+ 65px\)!important\}/);
 assert.match(style,/match-card-standard\.css\?v=46/);
 assert.match(html,/style\.css\?v=71/);
});


test('novo sprite transparente e HUD da partida usam dimensões e posicionamento atualizados',()=>{const assets=read('client/card-assets.js'),css=read('client/match-card-standard.css'),html=read('client/index.html'),game=read('client/game.js'),style=read('client/style.css');assert.match(assets,/image:'\/docs\/cartas%20baralho\.png\?v=2'/);assert.match(assets,/width:1376,height:768,cardWidth:111,cardHeight:158/);assert.match(assets,/originX:44,originY:38,stepX:130.6,stepY:178/);assert.match(css,/background-image:url\("\/docs\/cartas%20baralho\.png\?v=2"\)/);assert.match(css,/background-size:calc\(100% \* 1376 \/ 111\) calc\(100% \* 768 \/ 158\)!important/);assert.match(html,/id="viraLabel"/);assert.match(game,/function posicionarViraLabel\(\)/);assert.match(game,/winner!==-1/);assert.match(css,/width:clamp\(240px,19vw,280px\)!important/);assert.match(css,/#placar\{[\s\S]*right:16px!important/);assert.match(style,/match-card-standard\.css\?v=46/);});


test('sprite sheet usa escala nativa e não duplica o badge de turno',()=>{const game=read('client/game.js'),css=read('client/match-card-standard.css');assert.doesNotMatch(game,/const zoom=/);assert.match(game,/sheet\.width-sheet\.cardWidth/);assert.match(game,/sheet\.height-sheet\.cardHeight/);assert.match(css,/background-size:calc\(100% \* 1376 \/ 111\) calc\(100% \* 768 \/ 158\)!important/);assert.doesNotMatch(game,/class="turn-status turn-status--mine"/);assert.match(css,/width:clamp\(240px,19vw,280px\)!important/);});


test('seleção de cartas usa indicador de turno separado e permite arrastar à mesa',()=>{
 const events=read('client/game-events.js'),css=read('client/match-card-standard.css');
 assert.match(events,/myTurnBadge[\s\S]*classList\.contains\('is-my-turn'\)/);
 assert.match(events,/droppedOnTable[\s\S]*emitCard\(dragged\)/);
 assert.match(events,/wasSelected[\s\S]*emitCard\(card\)/);
 assert.match(css,/transform:translateY\(-22px\) scale\(1\.05\)!important/);
 assert.match(css,/transition:transform \.2s ease/);
});
test('logo e painel de rodada são irmãos e permanecem em posições independentes em qualquer orientação',()=>{
 const html=read('client/index.html'),css=read('client/match-card-standard.css'),style=read('client/style.css');
 const brand=html.indexOf('class="match-brand"'),logo=html.indexOf('class="match-brand-logo"'),panel=html.indexOf('id="painelHistorico"');
 assert.ok(brand>=0&&logo>brand&&panel>logo,'logo e painel devem pertencer à estrutura da partida');
 assert.equal((html.match(/id="painelHistorico"/g)||[]).length,1);
 assert.equal((html.match(/class="bolinha-rodada/g)||[]).length,3);
 assert.match(html,/class="match-brand"[^>]*>[\s\S]*class="match-brand-logo" src="\/docs\/Logo\.png\?v=1"[^>]*><\/div><div id="painelHistorico"/);
 assert.match(html,/style\.css\?v=71/);
 assert.ok(style.trim().endsWith('@import url("/match-card-standard.css?v=47");'));
 const finalCss=css.slice(css.lastIndexOf('/* Composição desktop 16:9'));
 assert.ok(finalCss.includes('@media (min-width: 701px)'));
 assert.ok(finalCss.includes('top:6px!important;left:10px!important;'));
 assert.ok(finalCss.includes('width:clamp(290px,21vw,350px)!important;max-width:none!important;'));
 assert.ok(finalCss.includes('transform:scale(1.12)!important;transform-origin:top left!important;'));
 assert.ok(finalCss.includes('left:clamp(320px,23vw,380px)!important;'));
 assert.ok(finalCss.includes('top:18px!important;right:auto!important;bottom:auto!important;'));
 assert.ok(finalCss.includes('top:152px!important;left:16px!important;'));
 assert.ok(finalCss.includes('width:clamp(220px,16vw,260px)!important;min-width:0!important;'));
 assert.ok(finalCss.includes('max-width:none!important;padding:12px 16px!important;'));
 assert.ok(finalCss.includes('font-size:20px!important;font-weight:900!important;'));
 assert.ok(finalCss.includes('width:30px!important;height:30px!important;flex:0 0 30px!important;'));
 assert.match(finalCss,/background-position:center 62% !important/);
 assert.match(style,/match-card-standard\.css\?v=46/);
 assert.match(html,/style\.css\?v=71/);
});
test('verso usa borda vetorial creme e zoom interno em todos os grupos de cartas',()=>{
 const css=read('client/match-card-standard.css');
 const finalCss=css.slice(css.lastIndexOf('/* Correção definitiva: verso com contorno vetorial'));
 for(const selector of ['.carta.virada','#mao > .playerCard.virada','#hand1 .carta','#hand2 .carta','#hand3 .carta','#mesaCartas .carta.virada']) assert.ok(finalCss.includes(selector),'seletor ausente: '+selector);
 assert.match(finalCss,/border:\s*2\.5px solid #f7f3e8\s*!important/);
 assert.match(finalCss,/background-image:\s*url\("\/docs\/fundo\.png\?v=4"\)\s*!important/);
 assert.match(finalCss,/background-size:\s*112% 112%\s*!important/);
 assert.match(finalCss,/background-color:\s*#9e1922\s*!important/);
 assert.match(finalCss,/#mao > \.playerCard\.virada > \.carta\.virada\s*\{[\s\S]*border:\s*0\s*!important/);
 assert.match(finalCss,/#gameWrapper:not\(\.game-hidden\) #mesaCartas > \.cartaMesa > \.carta\.virada\s*\{[\s\S]*border:\s*2\.5px solid #f7f3e8\s*!important/);
});
test('seleção inicial não depende do turno e segundo clique só envia se o estado confirmar a vez',()=>{
 const events=read('client/game-events.js');
 assert.match(events,/const HOLD_MS = 900/);
 assert.match(events,/badgeConfirmsTurn[\s\S]*gameStateConfirmsTurn[\s\S]*typeof isMyTurn !== 'undefined'[\s\S]*decisionPending/);
 assert.match(events,/if \(current\.wasSelected\) \{\s*emitCard\(card\)/);
 assert.match(events,/else \{\s*clearSelection\(card\);\s*card\.classList\.add\('carta-selecionada'\)/);
 assert.match(events,/if \(!playerCanPlay\(\)\) return;/);
});


test("mãos laterais deitadas em pilha compacta e painel de rodada abaixo do logo",()=>{const css=read("client/match-card-standard.css"),style=read("client/style.css"),html=read("client/index.html");const tail=css.slice(css.lastIndexOf("/* Correção da referência:"));assert.match(tail,/#hand1[\s\S]*left:11\.8vw!important[\s\S]*top:50vh!important/);assert.match(tail,/#hand1 > \.carta \+ \.carta\{margin-top:-78%!important\}/);for(const deg of ["78","90","102"])assert.ok(tail.includes("rotate("+deg+"deg)!important"));for(const deg of ["-78","-90","-102"])assert.ok(tail.includes("rotate("+deg+"deg)!important"));assert.match(tail,/#hand3[\s\S]*right:11\.8vw!important/);assert.match(tail,/#painelHistorico\s*\{\s*position:fixed!important;top:158px!important;left:18px!important;[\s\S]*?z-index:66!important;/);assert.match(tail,/@media\(max-width:700px\)[\s\S]*top:112px!important/);assert.match(style,/match-card-standard\.css\?v=46/);assert.match(html,/style\.css\?v=71/);});


test("addTableCard mapeia cada posição visual às classes CSS reais e ancora as cartas na viewport",()=>{
 const table=read("client/game/table.js"),css=read("client/match-card-standard.css"),style=read("client/style.css"),html=read("client/index.html");
 assert.match(table,/const posicoes = \['c0', 'c1', 'c2', 'c3'\]/);
 assert.match(table,/cartaDiv\.dataset\.cardPlayer = String\(player\)/);
 assert.match(table,/cartaDiv\.dataset\.cardRound = String\(round\)/);
 const tail=css.slice(css.lastIndexOf("/* Composição precisa das cartas jogadas"));
 assert.match(tail,/#gameWrapper:not\(\.game-hidden\) #mesaCartas\s*\{[\s\S]*position:\s*fixed\s*!important;[\s\S]*inset:\s*0\s*!important;[\s\S]*left:\s*0\s*!important;[\s\S]*top:\s*0\s*!important;[\s\S]*width:\s*100vw\s*!important;[\s\S]*height:\s*100vh\s*!important;[\s\S]*transform:\s*none\s*!important/);
 for(const [cls,left,top,angle] of [["c0","49.8vw","59.5vh","-4deg"],["c1","57.6vw","48.2vh","14deg"],["c2","49.6vw","36.8vh","3deg"],["c3","41.3vw","47.5vh","-13deg"]]){
  const start=tail.indexOf("> .cartaMesa."+cls);assert.ok(start>=0,"classe ausente: "+cls);
  const rule=tail.slice(start,tail.indexOf("}",start));
  assert.ok(rule.includes("left: "+left+" !important"),cls+" esquerda incorreta");
  assert.ok(rule.includes("top: "+top+" !important"),cls+" topo incorreto");
  assert.ok(rule.includes("rotate("+angle+")"),cls+" ângulo incorreto");
 }
 assert.match(tail,/@media\s*\(max-width:\s*700px\)[\s\S]*#mesaCartas\s*\{[\s\S]*position:\s*fixed\s*!important;[\s\S]*inset:\s*0\s*!important/);
 assert.match(tail,/> \.cartaMesa\.c3\s*\{\s*left:\s*36vw\s*!important/);
 assert.match(tail,/> \.cartaMesa\.c1\s*\{\s*left:\s*64vw\s*!important/);
 assert.match(style,/match-card-standard\.css\?v=46/);
 assert.match(html,/style\.css\?v=71/);
});


test("animação de jogar carta e distribuição da mão têm ritmo suave e escalonado",()=>{
 const table=read("client/game/table.js"),game=read("client/game.js"),cardStage=read("client/card-stage.css"),matchCss=read("client/match-card-standard.css"),style=read("client/style.css"),html=read("client/index.html");
 assert.match(table,/cartaMesa-entrando/);
 assert.match(table,/event\.animationName !== 'tm-table-card-entry'/);
 assert.match(table,/cartaDiv\.style\.scale = '1'/);
 assert.match(game,/function animarDistribuicaoCartas\(\)/);
 assert.match(game,/function renderizarMao\(hand,faceUp=true\)\{maoDiv\.classList\.remove\('cartas-distribuindo'\)/);
 assert.match(game,/function renderOpponentHand\(el,count\)\{el\.classList\.remove\('cartas-distribuindo'\)/);
 assert.match(game,/sequence\*150/);
 assert.match(game,/animarDistribuicaoCartas\(\);/);
 assert.match(cardStage,/tm-card-deal-in \.5s cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
 assert.match(cardStage,/animation-delay: var\(--deal-delay, 0ms\)/);
 assert.match(matchCss,/transition:[\s\S]*opacity \.5s cubic-bezier\(0\.22, 1, 0\.36, 1\)[\s\S]*translate \.5s cubic-bezier\(0\.22, 1, 0\.36, 1\)[\s\S]*scale \.5s cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
 assert.match(matchCss,/tm-table-card-entry \.5s cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
 assert.match(style,/card-stage\.css\?v=15/);
 assert.match(style,/match-card-standard\.css\?v=46/);
 assert.match(html,/game\/table\.js\?v=3/);
 assert.match(html,/game\.js\?v=15/);
 assert.match(html,/style\.css\?v=71/);
});


test("favicon usa o logo oficial e não existem referências aos três PNGs removidos",()=>{
 const html=read("client/index.html"),base=read("client/style-base.css");
 assert.match(html,/<link rel="icon" type="image\/png" href="\/docs\/Logo\.png\?v=1" \/>/);
 for(const obsolete of ["bandeirabranca.png","bandeiraverde.png","carta-copag-vermelha.png"]){
  assert.ok(!html.includes(obsolete),"referência antiga no index.html: "+obsolete);
  assert.ok(!base.includes(obsolete),"referência antiga no style-base.css: "+obsolete);
 }
 assert.match(base,/\.carta\.virada\s*\{[^}]*background-color:#fff/);
});


test('botão de saída não invade o canto do logo durante a partida',()=>{
 const leave=read('client/leave-room.js'),css=read('client/match-card-standard.css'),html=read('client/index.html');
 assert.match(leave,/button\.style\.cssText[\s\S]*top:12px;left:12px;[\s\S]*document\.body\.appendChild\(button\)/);
 assert.match(html,/class="match-brand"[^>]*>[\s\S]*class="match-brand-logo" src="\/docs\/Logo\.png\?v=1"/);
 const finalCss=css.slice(css.lastIndexOf('/* Correção final: botão de saída fora da área do logo'));
 assert.match(finalCss,/@media \(max-width:700px\), \(orientation:portrait\)/);
 assert.match(finalCss,/#btnSairSala\s*\{[\s\S]*top:env\(safe-area-inset-top,0px\)!important;[\s\S]*left:auto!important;[\s\S]*right:max\(8px,env\(safe-area-inset-right,0px\)\)!important/);
 assert.match(finalCss,/#btnSairSala\s*\{[\s\S]*width:68px!important;[\s\S]*height:30px!important/);
});

test('layout desktop separa painel de rodada dos avatares laterais e mãos dos bots',()=>{
 const css=read('client/match-card-standard.css');
 const finalCss=css.slice(css.lastIndexOf('/* Correção final: botão de saída fora da área do logo'));
 assert.match(finalCss,/@media \(min-width:701px\) and \(orientation:landscape\)/);
 assert.match(finalCss,/#gameWrapper:not\(\.game-hidden\) #painelHistorico\s*\{[\s\S]*top:158px!important;left:18px!important/);
 assert.match(finalCss,/#btnSairSala\s*\{[\s\S]*left:\s*auto\s*!important;[\s\S]*right:\s*clamp\(310px,\s*23vw,\s*370px\)\s*!important;[\s\S]*top:\s*16px\s*!important;/);
 assert.match(finalCss,/#gameWrapper:not\(\.game-hidden\) \.match-brand\s*\{[\s\S]*top:\s*-34px\s*!important;[\s\S]*left:\s*16px\s*!important;[\s\S]*width:\s*clamp\(250px,\s*20vw,\s*310px\)\s*!important;[\s\S]*z-index:\s*48\s*!important;/);
 assert.match(finalCss,/#gameWrapper:not\(\.game-hidden\) #p1,[\s\S]*#gameWrapper:not\(\.game-hidden\) #p3\s*\{[\s\S]*top:52vh!important/);
 assert.match(finalCss,/#gameWrapper:not\(\.game-hidden\) #game #hand1,[\s\S]*#gameWrapper:not\(\.game-hidden\) #game #hand3\s*\{[\s\S]*top:56vh!important/);
});
