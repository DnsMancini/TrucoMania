const test = require('node:test');
const assert = require('node:assert/strict');
const { Game4P } = require('../server/game');

function createPlayers() {
  return Array.from({ length: 4 }, (_, index) => ({
    id: `player-${index}`,
    name: `Jogador ${index + 1}`,
    isBot: false,
    online: true,
    team: index % 2
  }));
}

function prepareGame(id, maoDeFerro = false) {
  const events = [];
  const game = new Game4P(id, createPlayers(), (event, data) => events.push({ event, data }));
  game.maoDeFerro = maoDeFerro;
  game.vira = { rank: 'A' };
  game.currentPlayer = 0;
  game.currentRound = 0;
  game.turnStage = 'play';
  game.roundStarter = 0;
  game.hands = [
    [{ suit: 'copas', rank: '3' }],
    [{ suit: 'ouros', rank: '4' }],
    [{ suit: 'paus', rank: '5' }],
    [{ suit: 'espadas', rank: '6' }]
  ];
  return { game, events };
}

function playFour(game, hiddenByPlayer = {}) {
  // A ordem de jogo segue o sentido anti-horário: 0, 3, 2, 1.
  for (const player of [0, 3, 2, 1]) {
    const card = game.hands[player][0];
    const payload = game.maoDeFerro
      ? { blindIndex: 0 }
      : { suit: card.suit, rank: card.rank, ...(hiddenByPlayer[player] ? { hidden: true } : {}) };
    assert.equal(game.playCard(player, payload), true, `jogador ${player} deve jogar`);
  }
}

test('carta encoberta é ocultada publicamente e não vence cartas abertas', () => {
  const { game, events } = prepareGame('CARD-COVERED');
  playFour(game, { 0: true });

  const played = events.find(item => item.event === 'cardPlayed' && item.data.player === 0);
  assert.deepEqual(played?.data.card, { hidden: true });
  assert.equal(played?.data.hidden, true);
  assert.equal(game.roundCards[0][0].covered, true);
  assert.equal(game.roundCards[0][0].rank, '3');

  const result = events.find(item => item.event === 'roundResult');
  assert.equal(result?.data.winner, 3);
  game.cancelTimers();
});

test('cartas encobertas não vencem nem provocam empate contra cartas abertas', () => {
  const { game, events } = prepareGame('CARD-COVERED-ALL');
  playFour(game, { 0: true, 1: true, 2: true });
  const result = events.find(item => item.event === 'roundResult');
  assert.equal(result?.data.winner, 3);
  game.cancelTimers();
});

test('quando todas as cartas estão encobertas, a rodada fica sem vencedor', () => {
  const { game, events } = prepareGame('CARD-COVERED-DRAW');
  playFour(game, { 0: true, 1: true, 2: true, 3: true });
  const result = events.find(item => item.event === 'roundResult');
  assert.equal(result?.data.winner, -1);
  game.cancelTimers();
});

test('mão de ferro mantém as cartas ocultas ao público, mas compara a força real', () => {
  const { game, events } = prepareGame('CARD-IRON-HAND', true);
  playFour(game);

  const played = events.find(item => item.event === 'cardPlayed' && item.data.player === 0);
  assert.deepEqual(played?.data.card, { hidden: true });
  assert.equal(played?.data.hidden, true);
  assert.deepEqual(game.roundCards[0][0], { suit: 'copas', rank: '3' });

  const result = events.find(item => item.event === 'roundResult');
  assert.equal(result?.data.winner, 0);
  game.cancelTimers();
});

test('payload sem hidden continua jogando carta aberta', () => {
  const { game, events } = prepareGame('CARD-OPEN');
  assert.equal(game.playCard(0, { suit: 'copas', rank: '3' }), true);
  const played = events.find(item => item.event === 'cardPlayed');
  assert.deepEqual(played?.data.card, { suit: 'copas', rank: '3' });
  assert.equal(played?.data.hidden, false);
  assert.equal(game.roundCards[0][0].covered, undefined);
  game.cancelTimers();
});
