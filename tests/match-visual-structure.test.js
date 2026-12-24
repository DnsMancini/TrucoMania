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
  assert.match(html, /id="infoRodada"[^>]*>Rodada 1 de 3/);
});

test('folhas visuais atuais são carregadas na ordem correta', () => {
  const css = read('client/style.css');
  const imports = ['style-mobile-current.css', 'game-events.css', 'match-scene.css', 'table-stage-only.css', 'card-stage.css'];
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
  assert.match(source, /getElementById\('trucoStatusPlacar'\) \|\| document\.getElementById\('trucoStatus'\)/);
});

test('etapa das cartas mantém mesa e mãos separadas e posiciona os elementos da partida', () => {
  const css = read('client/card-stage.css');
  for (const selector of ['#mesaCartas', '#vira', '#mao .playerCard', '#hand1', '#hand2', '#hand3']) {
    assert.ok(css.includes(selector), 'regra ausente na camada de cartas: ' + selector);
  }
  assert.match(css, /#gameWrapper:not\(\.game-hidden\) #mao\s*\{/);
});

test('mãos laterais giram a arte Copag inteira sem cortar a imagem', () => {
  const css = read('client/card-stage.css');
  const style = read('client/style.css');
  const scene = read('client/match-scene.css');
  assert.match(scene, /#hand1\{left:14%;top:42%;transform:translateY\(-50%\)\}/);
  assert.match(scene, /#hand3\{right:14%;top:42%;transform:translateY\(-50%\)\}/);
  assert.match(css, /#hand1\{left:14%!important;right:auto!important;top:42%!important\}/);
  assert.match(css, /#hand3\{right:14%!important;left:auto!important;top:42%!important\}/);
  assert.match(css, /#hand1,\s*#gameWrapper:not\(\.game-hidden\) #hand3\s*\{[^}]*display:flex!important[^}]*flex-direction:column!important/s);
  assert.match(css, /#gameWrapper:not\(\.game-hidden\) #hand1 \.carta,\s*#gameWrapper:not\(\.game-hidden\) #hand3 \.carta\s*\{[^}]*width:clamp\(58px,5\.6vw,88px\)!important;[^}]*height:clamp\(86px,8\.1vw,128px\)!important;[^}]*transform:rotate\(90deg\)!important[^}]*background-size:100% 100%!important;[^}]*margin-top:-54px!important/s);
  assert.match(css, /#hand1,\s*#gameWrapper:not\(\.game-hidden\) #hand3\{gap:8px!important\}/);
  assert.match(css, /#hand1 \.carta:nth-child\(1\)\{transform:rotate\(78deg\)!important/);
  assert.match(css, /#hand3 \.carta:nth-child\(3\)\{transform:rotate\(78deg\)!important/);
  assert.match(style, /card-stage\.css\?v=11/);
  assert.match(css, /@media\(max-width:700px\)\{[^}]*#hand1 \.carta,\s*#gameWrapper:not\(\.game-hidden\) #hand3 \.carta\s*\{\s*width:34px!important;height:52px!important;[^}]*margin-top:-38px!important/s);
});;

test('layout reposiciona os elementos em faixas distintas nas duas orientações', () => {
  const css = read('client/match-responsive-mobile.css');
  for (const selector of ['#p0', '#p1', '#p2', '#p3', '#hand1', '#hand2', '#hand3', '#mesaCartas', '#vira', '#mao', '.game-button-truco', '.game-button-correr']) {
    assert.ok(css.includes(selector), 'posição responsiva ausente: ' + selector);
  }
  assert.match(css, /@media \(orientation:landscape\)/);
  assert.match(css, /@media \(orientation:portrait\) and \(max-width:700px\)/);
  assert.match(css, /#mao\\?\{/);
  assert.match(css, /#gameWrapper:not\(\.game-hidden\) \.game-button-truco/);
  assert.match(css, /bottom:calc\(var\(--match-safe-bottom\) \+ 82px\)/);
});

test('status de turno não acumula texto repetido após atualizações sucessivas', () => {
  const source = read('client/game.js');
  assert.match(source, /function atualizarInfoLive\(\)[^{]*\{[^}]*textContent\.replace\([\s\S]*Sua vez![\s\S]*Aguardando oponente/s);
  assert.match(source, /class="turn-status turn-status--mine"/);
  assert.match(source, /class="turn-status turn-status--waiting"/);
});

test('estrutura funcional da partida mantém IDs consumidos pelo motor', () => {
  const html = read('client/index.html');
  for (const id of ['gameWrapper', 'game', 'mesaCartas', 'hand1', 'hand2', 'hand3', 'vira', 'p0', 'p1', 'p2', 'p3', 'mao', 'infoRodada', 'historicoRodadas', 'cronometro', 'btnTruco', 'btnCorrer', 'placar', 'teamAScore', 'teamBScore']) {
    assert.ok(html.includes('id="' + id + '"'), 'ID funcional ausente: ' + id);
  }
});


test('cartas extraídas usam PNGs originais e preservam fallback procedural', () => {
 const game=read('client/game.js'),assets=read('client/card-assets.js'),css=read('client/card-stage.css'),html=read('client/index.html');
 assert.match(html,/card-assets\.js\?v=1/);
 assert.match(assets,/'K:copas':ASSETS\.handKingHearts/);
 assert.match(assets,/'Q:ouros':ASSETS\.playedQueenDiamonds/);
 assert.match(assets,/'J:espadas':ASSETS\.playedJackSpades/);
 assert.match(assets,/'A:espadas':ASSETS\.handAceSpades/);
 assert.match(assets,/DECK_RANKS/);
 assert.match(game,/window\.TRUCOMANIA_ASSETS\?\.CARD_ASSETS/);
 assert.match(game,/card-asset-image/);
 assert.match(game,/function CartaProcedural\(card,opts=\{\}\)/);
 assert.match(game,/return CartaProcedural\(card\)/);
 assert.match(css,/card-asset-image/);
 assert.match(css,/object-fit:contain/);
 assert.match(css,/carta_costas_individual\.png/);
 assert.doesNotMatch(css,/background-size:auto 487\.6%/);
});

test('camada de palco não oculta mais os elementos da partida', () => {
  const css = read('client/table-stage-only.css');
  assert.doesNotMatch(css, />:not\(\.mesa\):not\(#game\):not\(#mao\)\s*\{/);
  assert.match(css, /todos os elementos funcionais e visuais da partida/);
});

test('layout mobile preserva proporção da mesa, safe areas e controles acessíveis', () => {
  const css = read('client/match-responsive-mobile.css');
  const style = read('client/style.css');
  const html = read('client/index.html');
  assert.match(style, /match-responsive-mobile\.css\?v=1/);
  assert.match(html, /style\.css\?v=27/);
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
  assert.match(css, /@media \(orientation:landscape\) and \(min-width:701px\)/);
  assert.match(css, /object-fit:contain!important/);
  assert.match(css, /#mao \.playerCard:active/);
});
