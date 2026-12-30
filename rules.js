// Lemon/Lime rules. No screen stuff in here, so tests, computer players and (later) online play can all use it.
(function (root) {
  'use strict';

  // ---------- The board ----------
  // Circle squares are 0-19 going clockwise from the top. The cross is N1 N2 E1 E2 S1 S2 W1 W2 and C (the center).
  const KIND = {};
  const put = (kind, list) => list.forEach(s => { KIND[s] = kind; });
  put('draw4', ['3', '8', '13', '18', 'S2']);
  put('move2', ['1', '7', '11', '17', 'N1', 'E1', 'S1', 'W1']);
  put('lemonade', ['2', '9', '16']);
  put('limeade', ['6', '12', '19']);
  put('plain', ['0', '4', '5', '10', '14', '15', 'N2', 'E2', 'W2', 'C']);

  const NEXT = {};   // square -> the squares touching it
  const join = (a, b) => { (NEXT[a] = NEXT[a] || []).push(b); (NEXT[b] = NEXT[b] || []).push(a); };
  for (let i = 0; i < 20; i++) join(String(i), String((i + 1) % 20));
  [['N', '0'], ['E', '5'], ['S', '10'], ['W', '15']].forEach(([arm, ring]) => {
    join(ring, arm + '1'); join(arm + '1', arm + '2'); join(arm + '2', 'C');
  });

  // Every square you can stop on after exactly n steps with no turning back. Gives { square: [path to it] }.
  function reach(from, n) {
    const out = {};
    (function walk(path) {
      const at = path[path.length - 1];
      if (path.length === n + 1) { if (!out[at]) out[at] = path.slice(1); return; }
      for (const s of NEXT[at]) if (s !== path[path.length - 2]) walk(path.concat(s));
    })([from]);
    return out;
  }

  // The next stand: clockwise on the circle, or the closest one from the cross (ties: first clockwise from the top).
  function nextStand(from, kind) {
    if (/^\d+$/.test(from)) {
      for (let d = 1; d <= 20; d++) { const s = String((+from + d) % 20); if (KIND[s] === kind) return s; }
    }
    let ring = [from];
    const seen = new Set(ring);
    for (;;) {
      const hits = ring.filter(s => KIND[s] === kind).sort((a, b) => a - b);
      if (hits.length) return hits[0];
      const more = [];
      ring.forEach(s => NEXT[s].forEach(t => { if (!seen.has(t)) { seen.add(t); more.push(t); } }));
      ring = more;
    }
  }

  // ---------- The cards ----------
  const COUNTS = { m1: 6, m2: 6, m3: 6, m4: 6, m5: 6, lemon: 18, lime: 18, lemonade: 4, limeade: 4, lemonthief: 3, limethief: 3 };
  const START_CARDS = 3;

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Random numbers that come out the same for everybody who starts with the same seed (for online games).
  function seeded(s) {
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function newGame(count, rng) {
    rng = rng || Math.random;
    const deck = [];
    for (const c in COUNTS) for (let i = 0; i < COUNTS[c]; i++) deck.push(c);
    shuffle(deck, rng);
    const players = [];
    for (let i = 0; i < count; i++) {
      players.push({ lemons: 0, limes: 0, pos: 'C', done: false, hand: deck.splice(0, START_CARDS).concat('shortage') });
    }
    return { players, deck, important: 'lemons', turn: 0, moving: false, used: [], over: false };
  }

  function clone(g) {
    return {
      players: g.players.map(p => ({ lemons: p.lemons, limes: p.limes, pos: p.pos, done: p.done, hand: p.hand.slice() })),
      deck: g.deck.slice(), important: g.important, turn: g.turn, moving: g.moving, used: g.used.slice(), over: g.over
    };
  }

  // ---------- Turns ----------
  // Lemon and lime cards can have all:true, which plays every one of them you have.
  // Moves look like { t:'draw' }, { t:'play', card, to?, all? } or { t:'step', to } (the extra 2 from a Move 2 square).
  function legal(g) {
    if (g.over) return [];
    const p = g.players[g.turn], list = [];
    if (g.moving) return Object.keys(reach(p.pos, 2)).map(to => ({ t: 'step', to }));
    if (g.deck.length) list.push({ t: 'draw' });
    new Set(p.hand).forEach(card => {
      if (card[0] === 'm') Object.keys(reach(p.pos, +card[1])).forEach(to => list.push({ t: 'play', card, to }));
      else {
        list.push({ t: 'play', card });
        if ((card === 'lemon' || card === 'lime') && p.hand.filter(c => c === card).length > 1) list.push({ t: 'play', card, all: true });
      }
    });
    return list;
  }

  // Does the move (changing g) and gives back a list of what happened, so the screen can show it bit by bit.
  function apply(g, a) {
    if (g.over) throw new Error('The game is over');
    const me = g.turn, p = g.players[me], events = [];
    const say = (type, more) => events.push(Object.assign({
      type, who: me, important: g.important, deck: g.deck.length,
      players: g.players.map(q => ({ lemons: q.lemons, limes: q.limes, pos: q.pos, done: q.done, cards: q.hand.length }))
    }, more));
    const draw = n => { const got = g.deck.splice(0, n); p.hand.push(...got); say('draw', { got }); };

    const land = who => {
      const q = g.players[who], kind = KIND[q.pos];
      if (kind === 'lemonade' || kind === 'limeade') {
        const fruit = kind === 'lemonade' ? 'lemons' : 'limes', lost = q[fruit];
        q[fruit] = 0;
        say('squeeze', { who, fruit, lost });
      } else if (kind === 'draw4') draw(4);
      else if (kind === 'move2' && !g.used.includes(q.pos)) { g.used.push(q.pos); g.moving = true; say('move2'); }
    };
    const go = (n, to) => {
      const path = reach(p.pos, n)[to];
      if (!path) throw new Error('You cannot get there');
      p.pos = to; g.moving = false;
      say('move', { path });
      land(me);
    };

    if (g.moving) {
      if (a.t !== 'step') throw new Error('Finish moving first');
      go(2, a.to);
    } else if (a.t === 'draw') {
      if (!g.deck.length) throw new Error('The deck is empty');
      draw(1);
    } else if (a.t === 'play') {
      const i = p.hand.indexOf(a.card), c = a.card;
      if (i < 0) throw new Error('You do not have that card');
      if (c[0] === 'm' && !reach(p.pos, +c[1])[a.to]) throw new Error('You cannot get there');
      p.hand.splice(i, 1);
      say('play', { card: c });
      if (c[0] === 'm') go(+c[1], a.to);
      else if (c === 'lemon' || c === 'lime') {
        const fruit = c + 's', swapped = g.important !== fruit;
        let n = 1;
        if (a.all) { n += p.hand.filter(x => x === c).length; p.hand = p.hand.filter(x => x !== c); }
        p[fruit] += n; g.important = fruit;
        say('fruit', { fruit, swapped, n });
      } else if (c === 'lemonade' || c === 'limeade') {
        const who = (me + 1) % g.players.length, q = g.players[who];
        q.pos = nextStand(q.pos, c);
        say('sent', { target: who, kind: c });
        land(who);
      } else if (c === 'lemonthief' || c === 'limethief') {
        const fruit = c === 'lemonthief' ? 'lemons' : 'limes';
        let total = 0;
        g.players.forEach((q, j) => { if (j !== me) { const n = Math.min(2, q[fruit]); q[fruit] -= n; total += n; } });
        p[fruit] += total;
        say('steal', { fruit, total });
      } else if (c === 'shortage') {
        p.done = true;
        say('shortage', { left: g.players.filter(q => !q.done).length });
        if (g.players.every(q => q.done)) { g.over = true; say('over'); }
      }
    } else throw new Error('What move is that?');

    if (!g.over && !g.moving) endTurn(g);
    return events;
  }

  function endTurn(g) {
    g.used = [];
    // With no cards in the deck or your hand you can't do anything, so you get skipped.
    do g.turn = (g.turn + 1) % g.players.length; while (!g.deck.length && !g.players[g.turn].hand.length);
  }

  // Best first. Players with the same place are tied.
  function ranking(g) {
    const a = g.important, b = a === 'lemons' ? 'limes' : 'lemons';
    const cmp = (x, y) => y[a] - x[a] || y[b] - x[b];
    const list = g.players.map((p, i) => ({ i, lemons: p.lemons, limes: p.limes })).sort(cmp);
    list.forEach((r, k) => { r.place = k && !cmp(list[k - 1], r) ? list[k - 1].place : k + 1; });
    return list;
  }

  const api = { KIND, NEXT, COUNTS, START_CARDS, reach, nextStand, shuffle, seeded, newGame, clone, legal, apply, ranking };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
