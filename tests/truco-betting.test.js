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


test('bot parceiro responde com a própria mão quando o humano da equipe está desconectado', async () => {
  const { game, events } = createGame();
  game.players[1] = {
    id: 'bot-1',
    name: 'Bot',
    isBot: true,
    online: true,
    team: 1,
    style: { aggression: 1, bluff: 0, courage: 1, patience: 1 }
  };
  game.players[3].online = false;
  game.vira = { suit: 'ouros', rank: '3' };
  game.hands[1] = [
    { suit: 'ouros', rank: '5' },
    { suit: 'copas', rank: '6' },
    { suit: 'espadas', rank: '7' }
  ];
  // A mão do parceiro desconectado é muito forte. O bot não pode usá-la.
  game.hands[3] = [
    { suit: 'paus', rank: '4' },
    { suit: 'copas', rank: '4' },
    { suit: 'espadas', rank: '4' }
  ];
  game.handValue = 9;
  game.turnStage = 'respond';
  game.betState = { challenger: 0, level: 'valedoze', responderTeam: 1 };
  game.checkBotResponse = () => {};

  game.scheduleOfflineResponse();
  await new Promise(resolve => setTimeout(resolve, 750));

  const handEnd = events.find(item => item.event === 'handEnd');
  assert.equal(handEnd?.data.winnerTeam, 0);
  assert.equal(handEnd?.data.points, 9);
  assert.deepEqual(game.scores, [9, 0]);
  clearTimers(game);
});


test('progressão completa chega a doze pontos e não permite nova aposta', () => {
  const { game } = createGame();
  assert.equal(game.callBet(0, 'truco'), true);
  assert.equal(game.respondBet(1, 'retruco'), true);
  assert.equal(game.respondBet(0, 'valenove'), true);
  assert.equal(game.betState.level, 'valenove');
  assert.equal(game.betState.responderTeam, 1);
  assert.equal(game.respondBet(1, 'valedoze'), true);
  assert.equal(game.betState.level, 'valedoze');
  assert.equal(game.betState.responderTeam, 0);
  assert.equal(game.respondBet(0, 'accept'), true);
  assert.equal(game.handValue, 12);
  assert.equal(game.betState, null);
  assert.equal(game.turnStage, 'play');
  assert.equal(game.callBet(0, 'truco'), false);
  clearTimers(game);
});
