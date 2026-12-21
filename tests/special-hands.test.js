const test = require('node:test');
const assert = require('node:assert/strict');
const { Game4P } = require('../server/game');

function makePlayers() {
  return Array.from({ length: 4 }, (_, index) => ({
    id: `player-${index}`,
    name: `Jogador ${index + 1}`,
    isBot: false,
    online: true,
    team: index % 2
  }));
}

function createGame(scores) {
  const events = [];
  const game = new Game4P('SPECIAL-HAND', makePlayers(), (event, data) => events.push({ event, data }));
  game.scores = scores.slice();
  game.scheduleMaoDe11Decision = () => {};
  game.scheduleOfflineTurn = () => {};
  return { game, events };
}

test('Mão de 11 é ativada quando somente uma equipe chega a onze', () => {
  const { game, events } = createGame([11, 7]);
  game.startNewHand();

  assert.equal(game.maoDe11, true);
  assert.equal(game.maoDeFerro, false);
  assert.equal(game.maoDe11Team, 0);
  assert.equal(game.handValue, 3);
  assert.equal(game.turnStage, 'mao11Decision');
  assert.equal(game.currentPlayer, null);
  assert.equal(events.filter(event => event.event === 'maoDe11Decision').length, 2);
});

test('Mão de 11 permite jogar ou fugir, mas impede decisão da equipe adversária e repetição', () => {
  const { game, events } = createGame([11, 4]);
  game.startNewHand();

  assert.equal(game.respondMaoDe11(1, 'play'), false);
  assert.equal(game.respondMaoDe11(0, 'play'), true);
  assert.equal(game.turnStage, 'play');
  assert.equal(game.handValue, 3);
  assert.equal(game.currentPlayer, game.roundStarter);
  assert.equal(game.respondMaoDe11(2, 'flee'), false);
  assert.equal(events.filter(event => event.event === 'maoDe11Started').length, 1);
});

test('fugir da Mão de 11 entrega um ponto e encerra a decisão uma única vez', () => {
  const { game, events } = createGame([11, 6]);
  let advanced = 0;
  game.advanceToNextHand = () => { advanced++; };
  game.startNewHand();

  assert.equal(game.respondMaoDe11(2, 'flee'), true);
  assert.deepEqual(game.scores, [11, 7]);
  assert.equal(game.respondMaoDe11(0, 'play'), false);
  assert.equal(advanced, 1);
  const result = events.find(event => event.event === 'handEnd');
  assert.equal(result.data.winnerTeam, 1);
  assert.equal(result.data.points, 1);
  assert.equal(result.data.maoDe11Flee, true);
});

test('Mão de Ferro é ativada quando as duas equipes chegam a onze e bloqueia apostas e fuga', () => {
  const { game } = createGame([11, 11]);
  game.startNewHand();

  assert.equal(game.maoDeFerro, true);
  assert.equal(game.maoDe11, false);
  assert.equal(game.handValue, 1);
  assert.equal(game.turnStage, 'play');
  assert.equal(game.callBet(game.currentPlayer, 'truco'), false);
  assert.equal(game.fleeHand(game.currentPlayer), false);
});

test('Mão de 11 não permite truco nem fuga depois da decisão de jogar', () => {
  const { game } = createGame([11, 2]);
  game.startNewHand();
  assert.equal(game.respondMaoDe11(0, 'play'), true);
  assert.equal(game.callBet(game.currentPlayer, 'truco'), false);
  assert.equal(game.fleeHand(game.currentPlayer), false);
});
