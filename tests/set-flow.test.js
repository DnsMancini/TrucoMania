const test = require('node:test');
const assert = require('node:assert/strict');
const { Game4P } = require('../server/game');

function players() {
  return Array.from({ length: 4 }, (_, index) => ({
    id: `set-player-${index}`,
    name: `Jogador ${index + 1}`,
    isBot: false,
    online: true,
    team: index % 2
  }));
}

test('duas vitórias de set encerram a partida e uma vitória reinicia a pontuação do set', () => {
  const events = [];
  let matchWinner = null;
  let nextHands = 0;
  const game = new Game4P(
    'SET-FLOW',
    players(),
    (event, data) => events.push({ event, data }),
    winner => { matchWinner = winner; }
  );
  game.advanceToNextHand = () => { nextHands++; };
  game.handValue = 1;
  game.scores = [11, 8];

  game.endHand(0);
  assert.deepEqual(game.setWins, [1, 0]);
  assert.deepEqual(game.scores, [0, 0]);
  assert.equal(nextHands, 1);
  assert.equal(matchWinner, null);

  game.scores = [11, 10];
  game.endHand(0);
  assert.deepEqual(game.setWins, [2, 0]);
  assert.deepEqual(game.scores, [12, 10]);
  assert.equal(matchWinner, 0);
  assert.equal(nextHands, 1);
  assert.equal(events.filter(event => event.event === 'setWin').length, 2);
  assert.equal(events.filter(event => event.event === 'setStart').length, 1);
  assert.equal(events.filter(event => event.event === 'matchOver').length, 1);
  assert.equal(game.matchFinished, true);
  assert.equal(game.turnStage, 'matchOver');

  const eventCount = events.length;
  const scoreAfterMatch = [...game.scores];
  game.endHand(0);
  assert.deepEqual(game.scores, scoreAfterMatch, 'encerramento repetido não altera a pontuação');
  assert.deepEqual(game.setWins, [2, 0], 'vitória de set não é contabilizada duas vezes');
  assert.equal(events.length, eventCount, 'nenhum evento duplicado após matchOver');
  assert.equal(matchWinner, 0, 'callback de resultado é executado uma única vez');
  assert.equal(game.playCard(0, { suit: 'copas', rank: 'A' }), false, 'motor rejeita ações após o fim da partida');
});

test('mão empatada não concede pontos a nenhuma equipe', () => {
  const events = [];
  let nextHands = 0;
  const game = new Game4P('DRAW-HAND', players(), (event, data) => events.push({ event, data }));
  game.advanceToNextHand = () => { nextHands++; };
  game.scores = [5, 7];
  game.handValue = 6;

  game.endHand(-1);

  assert.deepEqual(game.scores, [5, 7]);
  assert.equal(events.find(event => event.event === 'handEnd')?.data.draw, true);
  assert.equal(events.find(event => event.event === 'handEnd')?.data.points, 0);
  assert.equal(nextHands, 1);
});
