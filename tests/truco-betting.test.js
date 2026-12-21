const test = require('node:test');
const assert = require('node:assert/strict');
const { Game4P } = require('../server/game');

function createGame() {
  const events = [];
  const players = Array.from({ length: 4 }, (_, index) => ({
    id: `player-${index}`,
    name: `Jogador ${index + 1}`,
    isBot: false,
    online: true,
    team: index % 2
  }));
  const game = new Game4P('BETTING', players, (event, data) => events.push({ event, data }));
  game.vira = { suit: 'ouros', rank: '4' };
  game.currentPlayer = 0;
  game.turnStage = 'play';
  game.handValue = 1;
  game.maoDe11 = false;
  game.maoDeFerro = false;
  return { game, events };
}

function clearTimers(game) {
  if (game.offlineActionTimer) clearTimeout(game.offlineActionTimer);
  if (game.roundTransitionTimer) clearTimeout(game.roundTransitionTimer);
  if (game.handTransitionTimer) clearTimeout(game.handTransitionTimer);
}

test('progressão truco, retruco e valenove respeita a equipe que aumentou a aposta', () => {
  const { game } = createGame();

  assert.equal(game.callBet(0, 'truco'), true);
  assert.equal(game.turnStage, 'respond');
  assert.equal(game.betState.level, 'truco');
  assert.equal(game.betState.responderTeam, 1);
  assert.equal(game.callBet(0, 'truco'), false);

  assert.equal(game.respondBet(1, 'retruco'), true);
  assert.equal(game.betState.level, 'retruco');
  assert.equal(game.betState.responderTeam, 0);
  assert.equal(game.lastBetTeam, 1);

  assert.equal(game.respondBet(0, 'accept'), true);
  assert.equal(game.handValue, 6);
  assert.equal(game.turnStage, 'play');
  assert.equal(game.currentPlayer, 0);

  assert.equal(game.callBet(0, 'valenove'), true);
  assert.equal(game.betState.level, 'valenove');
  assert.equal(game.respondBet(1, 'accept'), true);
  assert.equal(game.handValue, 9);
  assert.equal(game.lastBetTeam, 0);

  // A equipe que acabou de aumentar para nove não pode pedir doze novamente.
  assert.equal(game.callBet(0, 'valedoze'), false);
  clearTimers(game);
});

test('fugir de retruco entrega somente o valor anterior da mão', () => {
  const { game, events } = createGame();
  game.callBet(0, 'truco');
  game.respondBet(1, 'retruco');

  assert.equal(game.respondBet(0, 'flee'), true);
  const handEnd = events.find(item => item.event === 'handEnd');
  assert.equal(handEnd?.data.winnerTeam, 1);
  assert.equal(handEnd?.data.points, 3);
  assert.deepEqual(game.scores, [0, 3]);
  clearTimers(game);
});

test('somente jogadores da equipe que responde podem aceitar ou aumentar a aposta', () => {
  const { game } = createGame();
  game.callBet(0, 'truco');

  assert.equal(game.respondBet(2, 'accept'), false);
  assert.equal(game.turnStage, 'respond');
  assert.equal(game.betState.level, 'truco');
  assert.equal(game.respondBet(1, 'accept'), true);
  assert.equal(game.handValue, 3);
  clearTimers(game);
});
