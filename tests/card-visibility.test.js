const test = require('node:test');
const assert = require('node:assert/strict');
const { Game4P } = require('../server/game');

test('cliente não consegue ocultar carta fora da mão de ferro', () => {
  const events = [];
  const players = Array.from({ length: 4 }, (_, index) => ({
    id: `player-${index}`,
    name: `Jogador ${index + 1}`,
    isBot: false,
    online: true,
    team: index % 2
  }));
  const game = new Game4P('CARD-VISIBILITY', players, (event, data) => events.push({ event, data }));
  const card = { suit: 'copas', rank: '3' };
  game.maoDeFerro = false;
  game.hands[0] = [card];
  game.currentPlayer = 0;
  game.currentRound = 0;
  game.turnStage = 'play';

  assert.equal(game.playCard(0, { suit: 'copas', rank: '3', hidden: true }), true);

  const played = events.find(item => item.event === 'cardPlayed');
  assert.deepEqual(played?.data, {
    player: 0,
    card,
    hidden: false,
    round: 0
  });
  assert.deepEqual(game.roundCards[0][0], card);
  assert.equal(game.hands[0].length, 0);
});
