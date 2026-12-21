const test = require('node:test');
const assert = require('node:assert/strict');
const { chooseCard } = require('../server/bot');

test('bot tenta desempatar quando parceiro e adversário estão empatados na maior carta', () => {
  const hand = [
    { suit: 'ouros', rank: '4' },
    { suit: 'copas', rank: '2' },
    { suit: 'espadas', rank: 'K' }
  ];
  const roundCards = [];
  roundCards[0] = [null, { suit: 'paus', rank: 'A' }, { suit: 'copas', rank: 'A' }, { suit: 'ouros', rank: 'K' }];

  const chosen = chooseCard(hand, '4', {
    playerIndex: 0,
    currentRound: 0,
    roundCards,
    roundWins: [0, 0],
    scores: [0, 0],
    setWins: [0, 0]
  });

  // O 2 supera o A empatado e é a carta vencedora mais barata disponível.
  assert.deepEqual(chosen, { suit: 'copas', rank: '2' });
});

test('bot preserva carta forte quando apenas o parceiro está ganhando', () => {
  const hand = [
    { suit: 'ouros', rank: '4' },
    { suit: 'copas', rank: '2' },
    { suit: 'espadas', rank: 'K' }
  ];
  const roundCards = [];
  roundCards[0] = [null, { suit: 'paus', rank: 'K' }, { suit: 'copas', rank: 'A' }, null];

  const chosen = chooseCard(hand, '4', {
    playerIndex: 0,
    currentRound: 0,
    roundCards,
    roundWins: [0, 0],
    scores: [0, 0],
    setWins: [0, 0]
  });

  assert.deepEqual(chosen, { suit: 'ouros', rank: '4' });
});
