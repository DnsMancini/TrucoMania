const test = require('node:test');
const assert = require('node:assert/strict');
const { Game4P } = require('../server/game');

test('mão de ferro mantém cartas reais no servidor e oculta os eventos públicos', () => {
  const events = [];
  const players = Array.from({ length: 4 }, (_, index) => ({
    id: `player-${index}`,
    name: `Jogador ${index + 1}`,
    isBot: false,
    online: true,
    team: index % 2
  }));
  const game = new Game4P('TEST', players, (event, data) => events.push({ event, data }));

  game.maoDeFerro = true;
  game.vira = { suit: 'ouros', rank: '4' };
  game.hands = [
    [{ suit: 'copas', rank: '3' }],
    [{ suit: 'copas', rank: '2' }],
    [{ suit: 'copas', rank: 'A' }],
    [{ suit: 'copas', rank: 'K' }]
  ];
  game.roundCards = [];
  game.currentRound = 0;
  game.currentPlayer = 0;
  game.roundStarter = 0;
  game.playersInRound = 0;
  game.turnStage = 'play';

  // Ordem de jogo do motor: 0 -> 3 -> 2 -> 1.
  for (const playerIndex of [0, 3, 2, 1]) {
    assert.equal(game.playCard(playerIndex, { blindIndex: 0 }), true);
  }

  const playedCards = game.roundCards[0];
  assert.deepEqual(playedCards.map(card => card.rank), ['3', '2', 'A', 'K']);
  assert.ok(playedCards.every(card => card && !card.hidden && card.suit && card.rank));
  assert.ok(game.hands.every(hand => hand.length === 0));

  const publicCardEvents = events.filter(item => item.event === 'cardPlayed');
  assert.equal(publicCardEvents.length, 4);
  assert.ok(publicCardEvents.every(({ data }) =>
    data.hidden === true &&
    data.card?.hidden === true &&
    data.card?.suit === undefined &&
    data.card?.rank === undefined
  ));

  const result = events.find(item => item.event === 'roundResult');
  assert.deepEqual(result?.data, { round: 0, winner: 0 });
  assert.equal(game.roundWinners[0], 0);
  assert.equal(game.roundWins[0], 1);

  if (game.roundTransitionTimer) clearTimeout(game.roundTransitionTimer);
  if (game.offlineActionTimer) clearTimeout(game.offlineActionTimer);
});
