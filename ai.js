// Computer players for Lemon/Lime. They never look at other hands or at what order the deck is in.
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Rules;
  const LEVELS = ['Very Easy', 'Easy', 'Medium', 'Hard', 'Insane'];
  const NOISE = [12, 3, 0.6, 0.3, 0.05];   // how muddled each level's thinking is
  const DREAMS = [0, 0, 0, 1, 16];         // how many imaginary games Hard and Insane play before choosing

  // About how good a card is to keep in your hand. '?' is a card we can't see.
  const WORTH = { lemon: 0.6, lime: 0.6, lemonade: 0.6, limeade: 0.6, lemonthief: 1, limethief: 1, shortage: 0, '?': 0.55 };
  const worth = c => c[0] === 'm' ? 0.35 : WORTH[c];

  // Hide everything player `me` isn't allowed to know.
  function hide(g, me) {
    const h = R.clone(g);
    h.deck = h.deck.map(() => '?');
    h.players.forEach((p, i) => { if (i !== me) p.hand = p.hand.map(() => '?'); });
    return h;
  }

  function score(g, me) {
    const p = g.players[me], imp = g.important, oth = imp === 'lemons' ? 'limes' : 'lemons';
    if (g.over) { const top = R.ranking(g).filter(r => r.place === 1); return !top.some(r => r.i === me) ? -100 : top.length > 1 ? -5 : 100; }
    const rivals = g.players.filter((q, i) => i !== me);
    const lead = f => {
      const n = rivals.map(q => q[f]);
      return p[f] - (Math.max(...n) + n.reduce((a, b) => a + b, 0) / n.length) / 2;
    };
    const left = Math.min(1, g.deck.length / 60);   // the closer to the end, the more only the important fruit matters
    let s = lead(imp) + lead(oth) * (0.35 + 0.5 * left);
    const cards = p.hand.reduce((a, c) => a + worth(c), 0);
    s += cards <= 3.5 ? cards : 3.5 + (cards - 3.5) * 0.4;   // a big pile of cards is only good if you play them
    rivals.forEach(q => { s -= q.hand.length * 0.2 / rivals.length; });
    if (p.done) s += lead(imp) >= 2 ? 0.7 : -1.5;   // only call a shortage when it's going well
    return s;
  }

  // How good is the best way to finish this turn after doing move a?
  function value(g, a, me) {
    const h = R.clone(g);
    R.apply(h, a);
    if (h.moving) return Math.max(...R.legal(h).map(b => value(h, b, me)));
    return score(h, me);
  }

  function rank(g, noise, rng) {
    const me = g.turn, h = hide(g, me);
    return R.legal(h).map(a => ({ a, v: value(h, a, me) + (rng() - 0.5) * 2 * noise })).sort((x, y) => y.v - x.v);
  }

  // A made-up version of the game that fits what `me` can see: unseen cards get shuffled and dealt out again.
  function imagine(g, me, rng) {
    const h = R.clone(g), pool = h.deck.slice();
    h.players.forEach((p, i) => { if (i !== me) pool.push(...p.hand.filter(c => c !== 'shortage')); });
    R.shuffle(pool, rng);
    h.players.forEach((p, i) => { if (i !== me) p.hand = p.hand.map(c => c === 'shortage' ? c : pool.pop()); });
    h.deck = pool;
    return h;
  }

  function choose(g, level, rng) {
    rng = rng || Math.random;
    const list = rank(g, NOISE[level], rng);
    if (!DREAMS[level] || list.length === 1) return list[0].a;
    // Try the best few ideas in imaginary games and see how they turn out a couple of rounds later.
    const me = g.turn, tries = list.slice(0, 5), sum = tries.map(() => 0);
    for (let r = 0; r < DREAMS[level]; r++) {
      const world = imagine(g, me, rng);
      tries.forEach((t, k) => {
        const h = R.clone(world);
        R.apply(h, t.a);
        for (let n = 0; n < g.players.length * 3 && !h.over; n++) R.apply(h, rank(h, 0.3, rng)[0].a);
        sum[k] += Math.max(-25, Math.min(25, score(h, me)));
      });
    }
    let best = 0;
    sum.forEach((s, k) => { if (s > sum[best]) best = k; });
    return tries[best].a;
  }

  const api = { LEVELS, choose, hide, imagine };
  if (typeof module !== 'undefined') module.exports = api; else root.AI = api;
})(this);
