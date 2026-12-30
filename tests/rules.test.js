const test = require('node:test'), assert = require('node:assert');
const R = require('../rules.js'), AI = require('../ai.js');

function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function game(n) { return R.newGame(n || 2, seeded(1)); }

test('board has the right squares', () => {
  const n = {};
  Object.values(R.KIND).forEach(k => { n[k] = (n[k] || 0) + 1; });
  assert.deepEqual(n, { draw4: 5, move2: 8, lemonade: 3, limeade: 3, plain: 10 });
  assert.equal(Object.keys(R.NEXT).length, 29);
});

test('80 cards, 3 each plus a shortage', () => {
  assert.equal(Object.values(R.COUNTS).reduce((a, b) => a + b), 80);
  const g = game(4);
  assert.equal(g.deck.length, 68);
  g.players.forEach(p => { assert.equal(p.hand.length, 4); assert.ok(p.hand.includes('shortage')); });
  assert.equal(g.important, 'lemons');
});

test('moving is exact, with no turning back', () => {
  assert.deepEqual(Object.keys(R.reach('C', 1)).sort(), ['E2', 'N2', 'S2', 'W2']);
  assert.deepEqual(Object.keys(R.reach('2', 2)).sort(), ['0', '4']);
  assert.deepEqual(Object.keys(R.reach('1', 2)).sort(), ['19', '3', 'N1']);
});

test('draw or play uses the turn', () => {
  const g = game();
  R.apply(g, { t: 'draw' });
  assert.equal(g.turn, 1); assert.equal(g.players[0].hand.length, 5);
});

test('fruit cards give fruit and swap what is important', () => {
  const g = game();
  g.players[0].hand = ['lime'];
  R.apply(g, { t: 'play', card: 'lime' });
  assert.equal(g.players[0].limes, 1); assert.equal(g.important, 'limes');
});

test('you can play all your lemon or lime cards at once', () => {
  const g = game();
  g.players[0].hand = ['lime', 'lemon', 'lime', 'm1', 'lime'];
  assert.ok(R.legal(g).some(a => a.card === 'lime' && a.all));
  assert.ok(!R.legal(g).some(a => a.card === 'lemon' && a.all));
  R.apply(g, { t: 'play', card: 'lime', all: true });
  assert.equal(g.players[0].limes, 3); assert.deepEqual(g.players[0].hand, ['lemon', 'm1']);
  assert.equal(g.important, 'limes'); assert.equal(g.turn, 1);
});

test('stopping on a stand squeezes only that fruit, passing is safe', () => {
  const g = game(), p = g.players[0];
  Object.assign(p, { pos: '0', lemons: 4, limes: 3, hand: ['m2', 'm2'] });
  R.apply(g, { t: 'play', card: 'm2', to: '2' });
  assert.deepEqual([p.lemons, p.limes], [0, 3]);
  Object.assign(p, { pos: '4', limes: 3 }); g.turn = 0; p.hand = ['m4'];
  R.apply(g, { t: 'play', card: 'm4', to: '8' });
  assert.equal(p.limes, 3); assert.equal(p.hand.length, 4);
});

test('Move 2 goes on, and each one works once a turn', () => {
  const g = game(), p = g.players[0];
  Object.assign(p, { pos: '0', hand: ['m1'] });
  R.apply(g, { t: 'play', card: 'm1', to: '1' });
  assert.ok(g.moving); assert.equal(g.turn, 0);
  assert.throws(() => R.apply(g, { t: 'draw' }));
  R.apply(g, { t: 'step', to: 'N1' });
  assert.ok(g.moving);
  R.apply(g, { t: 'step', to: '1' });
  assert.ok(!g.moving); assert.equal(g.turn, 1); assert.deepEqual(g.used, []);
});

test('lemonade and limeade send the next player to a stand', () => {
  const g = game(3);
  g.players[0].hand = ['lemonade']; Object.assign(g.players[1], { pos: '16', lemons: 5, limes: 2 });
  R.apply(g, { t: 'play', card: 'lemonade' });
  assert.deepEqual([g.players[1].pos, g.players[1].lemons, g.players[1].limes], ['2', 0, 2]);
  assert.equal(g.turn, 1);
  assert.equal(R.nextStand('N1', 'lemonade'), '2');
  assert.equal(R.nextStand('N1', 'limeade'), '19');
  assert.equal(R.nextStand('E2', 'limeade'), '6');
});

test('thieves take up to 2 from everybody', () => {
  const g = game(4);
  g.players[0].hand = ['limethief']; g.players[1].limes = 5; g.players[2].limes = 1;
  R.apply(g, { t: 'play', card: 'limethief' });
  assert.deepEqual(g.players.map(p => p.limes), [3, 3, 0, 0]);
  assert.equal(g.important, 'lemons');
});

test('game ends when the last shortage is played', () => {
  const g = game();
  R.apply(g, { t: 'play', card: 'shortage' });
  assert.ok(!g.over);
  R.apply(g, { t: 'play', card: 'shortage' });
  assert.ok(g.over);
});

test('other fruit breaks ties, then it is shared', () => {
  const g = game(3);
  Object.assign(g.players[0], { lemons: 3, limes: 1 });
  Object.assign(g.players[1], { lemons: 3, limes: 2 });
  Object.assign(g.players[2], { lemons: 3, limes: 2 });
  assert.deepEqual(R.ranking(g).map(r => [r.i, r.place]), [[1, 1], [2, 1], [0, 3]]);
});

test('no cards anywhere means you are skipped', () => {
  const g = game(3);
  g.deck = []; g.players[0].hand = ['lemon', 'lemon']; g.players[1].hand = []; g.players[1].done = true;
  R.apply(g, { t: 'play', card: 'lemon' });
  assert.equal(g.turn, 2);
});

test('random games always end, and no card goes missing', () => {
  for (let s = 0; s < 200; s++) {
    const rng = seeded(s), g = R.newGame(2 + s % 3, rng);
    let n = 0;
    while (!g.over) {
      const l = R.legal(g); assert.ok(l.length);
      R.apply(g, l[Math.floor(rng() * l.length)]); assert.ok(++n < 3000);
    }
  }
});

test('computers do not peek', () => {
  const g = game(3);
  const h = AI.hide(g, 0);
  assert.ok(h.deck.every(c => c === '?')); assert.ok(h.players[1].hand.every(c => c === '?'));
  const w = AI.imagine(g, 0, seeded(3));
  assert.deepEqual(w.players[0].hand, g.players[0].hand);
  const all = x => x.deck.concat(...x.players.map(p => p.hand)).sort();
  assert.deepEqual(all(w), all(g));
});

test('the same seed gives the same game, so online players match', () => {
  assert.deepEqual(R.newGame(3, R.seeded(12345)), R.newGame(3, R.seeded(12345)));
  assert.notDeepEqual(R.newGame(3, R.seeded(1)).deck, R.newGame(3, R.seeded(2)).deck);
});
