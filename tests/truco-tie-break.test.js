const test = require('node:test');
const assert = require('node:assert/strict');
const { Game4P } = require('../server/game');

function createGame(roundWinners, roundWins, thirdRoundCards) {
  const events = [];
  const players = Array.from({ length: 4 }, (_, index) => ({
    id: `player-${index}`,
    name: `Jogador ${index + 1}`,
    isBot: false,
    online: true,
    team: index % 2
  }));
  const game = new Game4P('TIE-BREAK', players, (event, data) => events.push({ event, data }));
  game.vira = { suit: 'ouros', rank: '4' };
  game.roundCards = [[], [], thirdRoundCards];
  game.currentRound = 2;
  game.roundWinners = roundWinners;
  game.roundWins = roundWins;
  game.scores = [0, 0];
  game.handValue = 1;
  game.roundStarter = 0;
  game.playersInRound = 4;
  game.turnStage = 'play';
  game.resolveRound();
  return { game, events };
}

function clearTimers(game) {
  if (game.handTransitionTimer) clearTimeout(game.handTransitionTimer);
  if (game.roundTransitionTimer) clearTimeout(game.roundTransitionTimer);
  if (game.offlineActionTimer) clearTimeout(game.offlineActionTimer);
}

test('se cada dupla venceu uma rodada e a terceira empata, vence quem ganhou a primeira', () => {
  const { game, events } = createGame(
    [0, 1],
    [1, 1],
    [
      { suit: 'copas', rank: '3' },
      { suit: 'espadas', rank: '3' },
      { suit: 'paus', rank: '2' },
      { suit: 'ouros', rank: '2' }
    ]
  );

  const handEnd = events.find(item => item.event === 'handEnd');
  assert.equal(handEnd?.data.winnerTeam, 0);
  assert.equal(handEnd?.data.draw, false);
  assert.deepEqual(game.scores, [1, 0]);
  clearTimers(game);
});

test('se as três rodadas empatam, ninguém recebe ponto', () => {
  const { game, events } = createGame(
    [-1, -1],
    [0, 0],
    [
      { suit: 'copas', rank: '3' },
      { suit: 'espadas', rank: '3' },
      { suit: 'paus', rank: '2' },
      { suit: 'ouros', rank: '2' }
    ]
  );

  const handEnd = events.find(item => item.event === 'handEnd');
  assert.equal(handEnd?.data.winnerTeam, -1);
  assert.equal(handEnd?.data.draw, true);
  assert.deepEqual(game.scores, [0, 0]);
  clearTimers(game);
});

test('se a terceira rodada tem vencedor, esse time leva a mão', () => {
  const { game, events } = createGame(
    [0, 1],
    [1, 1],
    [
      { suit: 'copas', rank: '2' },
      { suit: 'espadas', rank: '3' },
      { suit: 'paus', rank: '2' },
      { suit: 'ouros', rank: 'A' }
    ]
  );

  const handEnd = events.find(item => item.event === 'handEnd');
  assert.equal(handEnd?.data.winnerTeam, 1);
  assert.deepEqual(game.scores, [0, 1]);
  clearTimers(game);
});
