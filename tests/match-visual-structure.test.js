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

test('mãos dos bots laterais ficam em linha horizontal sem inclinação', () => {
  const css = read('client/card-stage.css');
  for (const selector of [
    '#hand1 .carta:nth-child(1)', '#hand1 .carta:nth-child(2)', '#hand1 .carta:nth-child(3)',
    '#hand3 .carta:nth-child(1)', '#hand3 .carta:nth-child(2)', '#hand3 .carta:nth-child(3)'
  ]) assert.ok(css.includes(selector), 'posição individual ausente: ' + selector);
  assert.match(css, /#hand1 \.carta:nth-child\(1\)\s*\{[^}]*left:0[^}]*top:0/s);
  assert.match(css, /#hand1 \.carta:nth-child\(2\)\s*\{[^}]*left:82px[^}]*top:0/s);
  assert.match(css, /#hand1 \.carta:nth-child\(3\)\s*\{[^}]*left:164px[^}]*top:0/s);
  assert.match(css, /#hand3 \.carta:nth-child\(1\)\s*\{[^}]*right:0[^}]*top:0/s);
  assert.match(css, /#hand3 \.carta:nth-child\(2\)\s*\{[^}]*right:82px[^}]*top:0/s);
  assert.match(css, /#hand3 \.carta:nth-child\(3\)\s*\{[^}]*right:164px[^}]*top:0/s);
  assert.match(css, /#hand1 \.carta,\s*#gameWrapper:not\(\.game-hidden\) #hand3 \.carta\s*\{[^}]*transform:none!important/s);
  assert.match(css, /#hand1,\s*#gameWrapper:not\(\.game-hidden\) #hand3\s*\{[^}]*display:block/s);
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
