const test = require('node:test');
const assert = require('node:assert/strict');
const { Game4P } = require('../server/game');

function createPlayers() {
  return Array.from({ length: 4 }, (_, index) => ({
    id: `p${index}`,
    name: `Jogador ${index + 1}`,
    isBot: false,
    online: true,
    team: index % 2
  }));
}

function createGame() {
  const events = [];
  const game = new Game4P('FULL-HAND', createPlayers(), (event, data) => events.push({ event, data }));
  game.vira = { suit: 'ouros', rank: '4' };
  game.hands = [
    [{ suit: 'copas', rank: 'A' }, { suit: 'copas', rank: '3' }],
    [{ suit: 'espadas', rank: 'J' }, { suit: 'espadas', rank: 'J' }],
    [{ suit: 'ouros', rank: 'Q' }, { suit: 'ouros', rank: 'Q' }],
    [{ suit: 'paus', rank: 'K' }, { suit: 'paus', rank: '7' }]
  ];
  game.currentPlayer = 0;
  game.currentRound = 0;
  game.roundStarter = 0;
  game.playersInRound = 0;
  game.turnStage = 'play';
  game.advanceToNextHand = () => { game.nextHandScheduled = true; };
  return { game, events };
}

function playRound(game, cards) {
  for (const playerIndex of [0, 3, 2, 1]) {
    assert.equal(game.playCard(playerIndex, cards[playerIndex]), true);
  }
}

test('quatro jogadores completam uma mão: duas rodadas vencidas encerram e pontuam corretamente', () => {
  const { game, events } = createGame();
  const firstRound = game.hands.map(hand => hand[0]);
  playRound(game, firstRound);

  assert.equal(game.roundWinners[0], 0);
  assert.equal(game.currentRound, 1);
  assert.equal(game.roundStarter, 0);
  if (game.roundTransitionTimer) clearTimeout(game.roundTransitionTimer);
  game.roundTransitionTimer = null;
  game.turnStage = 'play';

  const secondRound = game.hands.map(hand => hand[0]);
  playRound(game, secondRound);

  assert.deepEqual(game.roundWinners, [0, 0]);
  assert.deepEqual(game.scores, [1, 0]);
  assert.equal(game.nextHandScheduled, true);
  const handEnd = events.find(event => event.event === 'handEnd');
  assert.equal(handEnd?.data.winnerTeam, 0);
  assert.equal(handEnd?.data.points, 1);
  assert.equal(events.filter(event => event.event === 'roundResult').length, 2);
});

test('servidor rejeita jogada fora da vez e repetição de carta na mesma rodada', () => {
  const { game } = createGame();
  const firstCard = game.hands[0][0];

  assert.equal(game.playCard(3, game.hands[3][0]), false);
  assert.equal(game.playCard(0, firstCard), true);
  assert.equal(game.playCard(0, firstCard), false);
  assert.equal(game.playCard(2, game.hands[2][0]), false);
  if (game.offlineActionTimer) clearTimeout(game.offlineActionTimer);
});
