const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('mesa de partida possui os elementos visuais exigidos pela interface', () => {
  const html = read('client/index.html');
  for (const id of ['gameWrapper', 'infoRodada', 'historicoRodadas', 'placar', 'teamAScore', 'teamBScore', 'trucoStatusPlacar', 'cronometro', 'cronometroNum', 'mao', 'mesaCartas', 'vira', 'hand1', 'hand2', 'hand3', 'p0', 'p1', 'p2', 'p3']) {
    assert.match(html, new RegExp('id="' + id + '"'), 'elemento ausente: ' + id);
  }
  assert.equal((html.match(/id="infoRodada"/g) || []).length, 1, 'infoRodada deve existir uma única vez');
  assert.match(html, /class="match-brand"/, 'marca da mesa não foi incluída');
  assert.match(html, /id="infoRodada"[^>]*>Rodada 1 de 3/, 'informação da rodada precisa ter conteúdo inicial');
});

test('folha visual canônica é carregada por último e preserva lobby e componentes funcionais', () => {
  const css = read('client/style.css');
  assert.match(css, /style-mobile-current\.css/, 'estilos do lobby precisam continuar carregados');
  assert.match(css, /game-events\.css/, 'estilos dos eventos precisam continuar carregados');
  assert.match(css, /match-layer-audit\.css/, 'camadas de turno/anúncio precisam continuar carregadas');
  assert.match(css, /match-visual-redesign\.css/, 'nova camada visual não foi carregada');
  assert.ok(css.indexOf('match-visual-redesign.css') > css.indexOf('match-layer-audit.css'), 'redesign deve ser aplicado depois das camadas auxiliares');
});

test('redesign define mesa oval, cartas, quatro jogadores e breakpoints compactos', () => {
  const css = read('client/match-visual-redesign.css');
  for (const selector of ['#gameWrapper > .mesa', '#gameWrapper > .mesa::before', '#gameWrapper > .mesa::after', '#mesaCartas', '#vira', '#mao', '#hand1', '#hand2', '#hand3', '#p0', '#p1', '#p2', '#p3', '#placar', '#painelEventosPartida', '#painelHistorico', '.cronometro', '.game-button-truco', '.game-button-correr']) {
    assert.ok(css.includes(selector), 'regra visual ausente: ' + selector);
  }
  assert.match(css, /@media \(max-width: 700px\)/);
  assert.match(css, /@media \(max-width: 700px\) and \(orientation: portrait\)/);
});

test('restauração de partida usa o mesmo identificador do placar para o status do truco', () => {
  const source = read('client/leave-room.js');
  assert.match(source, /getElementById\('trucoStatusPlacar'\) \|\| document\.getElementById\('trucoStatus'\)/);
});


test('mesa usa a arte texturizada original e calibra os elementos para o layout de referência', () => {
  const css = read('client/match-visual-redesign.css');
  assert.match(css, /background:\s*#120904 url\("\/img\/mesa\.png\?v=2"\) center center \/ 100% 100% no-repeat/);
  assert.match(css, /#mesaCartas\s*\{[^}]*top:\s*41\.5%/s);
  assert.match(css, /#vira\s*\{[^}]*left:\s*69%/s);
  assert.match(css, /#painelHistorico\s*\{[^}]*top:\s*15%/s);
  assert.match(css, /#placar\s*\{[^}]*top:\s*2%/s);
  assert.match(css, /#hand2\s*\{[^}]*top:\s*10\.2%/s);
  assert.match(css, /#mao\s*\{[^}]*bottom:\s*2\.2vh/s);
  assert.match(css, /#gameWrapper > \.mesa::before,[\s\S]*?#gameWrapper > \.mesa::after \{ content: none; \}/);
});


test('status de turno não acumula texto repetido após atualizações sucessivas', () => {
  const source = read('client/game.js');
  assert.match(source, /function atualizarInfoLive\(\)[^{]*\{[^}]*textContent\.replace\([\s\S]*Sua vez![\s\S]*Aguardando oponente/s);
  assert.match(source, /class="turn-status turn-status--mine"/);
  assert.match(source, /class="turn-status turn-status--waiting"/);
});

test('ajuste fino da mesa separa mão, controles e assento do jogador', () => {
  const css = read('client/match-visual-redesign.css');
  assert.ok(css.includes('#p0 { bottom: 29%; }'));
  assert.ok(css.includes('#mao { bottom: max(12px, calc(var(--safe-bottom) + 8px)); max-width: 82vw; }'));
  assert.ok(css.includes('.game-button-truco { left: calc(50% - clamp(410px, 27vw, 445px)); }'));
  assert.match(css, /#infoRodada \.turn-status--mine/);
});


test('nova cena da partida substitui as camadas antigas de posicionamento', () => {
  const style = read('client/style.css');
  assert.match(style, /match-scene\.css/);
  assert.doesNotMatch(style, /match-visual-redesign\.css|match-layer-audit\.css/);
  const scene = read('client/match-scene.css');
  for (const selector of ['#gameWrapper>.mesa', '#p0', '#p1', '#p2', '#p3', '#mao', '#mesaCartas', '#vira', '#placar', '#painelHistorico', '#btnTruco', '#btnCorrer', '#turnIndicator']) {
    assert.ok(scene.includes(selector), 'seletor ausente na nova cena: ' + selector);
  }
  assert.match(scene, /@media\(max-width:700px\)/);
  assert.match(scene, /naipe-vermelho/);
  assert.match(scene, /naipe-preto/);
});

test('estrutura funcional da partida mantém IDs consumidos pelo motor', () => {
  const html = read('client/index.html');
  for (const id of ['gameWrapper', 'game', 'mesaCartas', 'hand1', 'hand2', 'hand3', 'vira', 'p0', 'p1', 'p2', 'p3', 'mao', 'infoRodada', 'historicoRodadas', 'cronometro', 'btnTruco', 'btnCorrer', 'placar', 'teamAScore', 'teamBScore']) {
    assert.ok(html.includes('id="' + id + '"'), 'ID funcional ausente: ' + id);
  }
});
