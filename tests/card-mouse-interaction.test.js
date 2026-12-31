const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('cartas aceitam somente gesto primário do mouse', () => {
  const events = read('client/game-events.js');
  assert.match(events, /event\.isPrimary === false/);
  assert.match(events, /event\.pointerType === 'mouse' && event\.button !== 0/);
  assert.match(events, /card\.setPointerCapture\(event\.pointerId\)/);
});

test('primeiro clique seleciona e segundo clique solicita a jogada', () => {
  const events = read('client/game-events.js');
  assert.match(events, /wasSelected:\s*card\.classList\.contains\('carta-selecionada'\)/);
  assert.match(events, /if \(current\.wasSelected\)\s*\{\s*emitCard\(card\)/);
  assert.match(events, /card\.classList\.add\('carta-selecionada'\)/);
  assert.match(events, /card\.setAttribute\('aria-pressed', 'true'\)/);
  assert.match(events, /card\.setAttribute\('aria-pressed', 'false'\)/);
  assert.match(events, /card\.setAttribute\('aria-label', 'Carta encoberta'\)/);\n  assert.match(events, /card\.classList\.toggle\('virada'\)/);\n  assert.match(events, /if \(hidden\) card\.innerHTML = ''/);\n  const css = read('client/mesa-v2.css');\n  assert.match(css, /\.playerCard\.virada\s*\{[^}]*background-image:\s*url\("\\/docs\\/fundo\.png\\?v=5"\)/s);
});

test('pressão longa alterna carta encoberta e arraste só joga ao soltar na mesa', () => {
  const events = read('client/game-events.js');
  assert.match(events, /const HOLD_MS = 900/);
  assert.match(events, /toggleCover\(card\)/);
  assert.match(events, /if \(!gesture \|\| gesture\.long\) return/);
  assert.match(events, /if \(current\.long\) return;\s*if \(current\.moved\)/);
  assert.match(events, /Math\.abs\(event\.clientX - gesture\.startX\) > 12/);
  assert.match(events, /Math\.abs\(event\.clientY - gesture\.startY\) > 12/);
  assert.match(events, /dropTarget\?\.closest\?\.\('#mesaCartas,\.mesa'\)/);
  assert.match(events, /if \(droppedOnTable && dragged\) emitCard\(dragged\)/);
});

test('jogada é bloqueada fora da vez e durante decisões/respostas', () => {
  const events = read('client/game-events.js');
  assert.match(events, /badgeConfirmsTurn/);
  assert.match(events, /gameStateConfirmsTurn/);
  assert.match(events, /decisionPending/);
  assert.match(events, /return \(badgeConfirmsTurn \|\| gameStateConfirmsTurn\) && !decisionPending/);
  assert.match(events, /if \(!playerCanPlay\(\)\) return;[\s\S]*clearSelection\(card\)/);
  const engine = read('server/game-engine.js');
  assert.match(engine, /this\.turnStage !== 'play' \|\| playerIndex !== this\.currentPlayer/);
});

test('feedback visual prevalece sobre regras responsivas e preserva recorte das cartas', () => {
  const css = read('client/mesa-v2.css');
  assert.match(css, /#mao > \.playerCard\s*\{[^}]*cursor: pointer/s);
  assert.match(css, /\.playerCard:hover:not\(\.carta-selecionada\):not\(\.carta-arrastando\)/);
  assert.match(css, /\.playerCard\.carta-selecionada/);
  assert.match(css, /\.playerCard\.carta-arrastando/);
  assert.match(css, /\.playerCard:first-child\.carta-selecionada/);
  assert.match(css, /\.playerCard:nth-child\(2\)\.carta-selecionada/);
  assert.match(css, /\.playerCard:nth-child\(3\)\.carta-selecionada/);
  assert.match(css, /transform: translate\(-50%, 40%\) !important/);
});

test('render da mão reinicia o estado acessível de seleção', () => {
  const game = read('client/game.js');
  assert.match(game, /carta\.setAttribute\('aria-pressed','false'\)/);
});
