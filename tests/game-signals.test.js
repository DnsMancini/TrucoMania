'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('servidor aceita somente os cinco sinais oficiais', () => {
  const source = read('server/socketHandler-core.js');
  for (const signal of ['zap', 'copas', 'espadas', 'ouros', 'tres']) {
    assert.match(source, new RegExp("'" + signal + "'"));
  }
  assert.match(source, /socket\.on\('sendSignal'/);
  assert.match(source, /allowedSignals\.has\(signal\)/);
});

test('sinal é entregue somente ao remetente e ao parceiro humano', () => {
  const source = read('server/socketHandler-core.js');
  assert.match(source, /socket\.emit\('privateSignal',eventFor\(playerIndex\)\)/);
  assert.match(source, /io\.to\(partner\.id\)\.emit\('privateSignal',eventFor\(partnerIndex\)\)/);
  assert.doesNotMatch(source, /io\.to\(room\.code\)\.emit\('privateSignal'/);
  assert.match(source, /!partner\.isBot&&partner\.online!==false&&partner\.id/);
});

test('servidor valida turno, resposta e decisão da Mão de 11', () => {
  const source = read('server/socketHandler-core.js');
  assert.match(source, /game\.turnStage==='play'\)controlsAvailable=game\.currentPlayer===playerIndex/);
  assert.match(source, /game\.turnStage==='respond'&&game\.betState\)controlsAvailable=playerIndex%2===game\.betState\.responderTeam/);
  assert.match(source, /game\.turnStage==='mao11Decision'/);
});

test('cliente usa os cinco PNGs, confirmação de 3 segundos e substitui o sinal anterior', () => {
  const source = read('client/game-signals.js');
  for (const file of ['sinal-zap.png', 'sinal-copas.png', 'sinal-espadas.png', 'sinal-ouros.png', 'sinal-tres.png']) {
    assert.ok(source.includes(file), 'asset ausente: ' + file);
  }
  assert.match(source, /signalTimers\.get\(data\.relativeSeat\)/);
  assert.match(source, /seat\.querySelector\('\.private-signal-bubble'\)\?\.remove\(\)/);
  assert.match(source, /\}, 3000\)/);
});

test('botão acompanha a disponibilidade dos controles e painel fecha fora/ESC', () => {
  const source = read('client/game-signals.js');
  assert.match(source, /elementVisible\(runButton\) \|\| elementVisible\(responsePanel\)/);
  assert.match(source, /document\.addEventListener\('pointerdown'/);
  assert.match(source, /event\.key === 'Escape'/);
});
