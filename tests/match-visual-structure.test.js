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
