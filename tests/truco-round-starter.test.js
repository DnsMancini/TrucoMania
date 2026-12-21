const test = require('node:test');
const assert = require('node:assert/strict');
const { Game4P } = require('../server/game');

test('quando parceiros empatam com a maior carta, começa a próxima rodada quem jogou primeiro', () => {
  const events = [];
  const players = Array.from({ length: 4 }, (_, index) => ({
    id: `player-${index}`,
    name: `Jogador ${index + 1}`,
    isBot: false,
    online: true,
    team: index % 2
  }));
  const game = new Game4P('SAME-TEAM-TIE', players, (event, data) => events.push({ event, data }));

  game.vira = { suit: 'ouros', rank: '4' };
  game.roundCards = [[
    { suit: 'copas', rank: 'A' },
    { suit: 'espadas', rank: '3' },
    { suit: 'paus', rank: '2' },
    { suit: 'ouros', rank: '3' }
  ]];
  game.currentRound = 0;
  game.roundStarter = 3;
  game.currentPlayer = 0;
  game.playersInRound = 4;
  game.roundWins = [0, 0];
  game.roundWinners = [];
  game.turnStage = 'play';

  // Ordem: 3 -> 2 -> 1 -> 0. Os jogadores 3 e 1 empatam pela maior carta.
  game.resolveRound();

  assert.equal(game.roundWinners[0], 1);
  assert.equal(game.currentPlayer, 3);
  assert.equal(game.roundStarter, 3);

  if (game.roundTransitionTimer) clearTimeout(game.roundTransitionTimer);
  if (game.offlineActionTimer) clearTimeout(game.offlineActionTimer);
});
