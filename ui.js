// The Lemon/Lime screen: menu, board, cards and animations. The rules are in rules.js.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const COLORS = [['Red', '#f04438'], ['Blue', '#3b82f6'], ['Purple', '#9b51e0'], ['Orange', '#ff8a1f'],
    ['Pink', '#ff7ac0'], ['Teal', '#14b8a6'], ['Green', '#2e9e3f'], ['Yellow', '#ffd21f']];
  const LEMON = '#ffe45c', LIME = '#a5e05a';
  const CARDS = {   // big picture, name, colour, what it does
    m1: ['1', 'Move', '#fff', 'Move 1 square.'], m2: ['2', 'Move', '#fff', 'Move 2 squares.'], m3: ['3', 'Move', '#fff', 'Move 3 squares.'],
    m4: ['4', 'Move', '#fff', 'Move 4 squares.'], m5: ['5', 'Move', '#fff', 'Move 5 squares.'],
    lemon: ['🍋', 'Lemon', LEMON, 'Get 1 lemon. Lemons become important!'],
    lime: ['🍈', 'Lime', LIME, 'Get 1 lime. Limes become important!'],
    lemonade: ['🥤', 'Lemonade', '#ffc93d', 'The next player goes to a lemonade stand and loses all their lemons!'],
    limeade: ['🥤', 'Limeade', '#6cc644', 'The next player goes to a limeade stand and loses all their limes!'],
    lemonthief: ['🦝', 'Lemon Thief', LEMON, 'Steal 2 lemons from each other player!'],
    limethief: ['🦝', 'Lime Thief', LIME, 'Steal 2 limes from each other player!'],
    shortage: ['🚫', 'Lemon Lime Shortage', '#ffb3a3', 'When everybody has played theirs, the game ends!']
  };
  const ORDER = Object.keys(CARDS);

  let setup = [{ color: 0, cpu: -1 }, { color: 1, cpu: 2 }];   // cpu: -1 is a person, 0-4 is a computer level
  const SAYINGS = ['Hi! 👋', 'Good luck! 🍀', 'Squeezed! 🥤', 'Nice one! 👍', 'Oh no! 😱', 'Haha! 😂', 'Sneaky! 😈', 'Hey, my fruit! 😤', 'Hurry up! ⏰', 'Good game! 🏆'];
  let net = null;   // online: { st, me, game, count (moves shown so far), said, left }
  let animating = false;
  let g = null, view = null, run = 0, busy = false, sel = null, fresh = [], log = [], showing = -1;

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const people = () => setup.filter(s => s.cpu < 0).length;
  const passing = () => !net && people() > 1;   // sharing one device
  const name = i => COLORS[setup[i].color][0];
  const hex = i => COLORS[setup[i].color][1];

  // There's no lime emoji on most devices (🍈 is a melon!), so every 🍈 in our text gets swapped for our own lime picture.
  function write(e, text) {
    e.replaceChildren();
    String(text).split('🍈').forEach((bit, i) => {
      if (i) { const m = document.createElement('img'); m.src = 'lime.svg'; m.alt = 'lime'; m.className = 'lime'; e.append(m); }
      e.append(bit);
    });
  }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) write(e, text); return e; }
  function btn(text, fn, cls) { const b = el('button', cls, text); b.onclick = fn; return b; }

  // ---------- Menu ----------
  function freeColor(from) { let c = from; do c = (c + 1) % COLORS.length; while (setup.some(s => s.color === c)); return c; }
  function drawSetup() {
    $('count').replaceChildren(...[2, 3, 4].map(n => btn(n, () => {
      while (setup.length < n) setup.push({ color: freeColor(setup.length - 1), cpu: 2 });
      setup.length = n; drawSetup();
    }, setup.length === n ? 'on' : '')));
    $('who').replaceChildren(...setup.map((s, i) => {
      const row = el('div', 'row'), dot = btn('', () => { s.color = freeColor(s.color); drawSetup(); }, 'dot');
      dot.style.background = hex(i); dot.title = 'Change colour'; dot.setAttribute('aria-label', name(i) + ', change colour');
      const pick = el('select'); pick.setAttribute('aria-label', name(i) + ' is played by');
      ['Person', ...AI.LEVELS.map(l => 'Computer: ' + l)].forEach((t, k) => { const o = el('option', '', t); o.value = k - 1; pick.append(o); });
      pick.value = s.cpu; pick.onchange = () => { s.cpu = +pick.value; };
      const label = el('b', '', name(i)); label.style.minWidth = '64px';
      row.append(dot, label, pick); return row;
    }));
  }

  // ---------- Board ----------
  const NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; return e; }
  const ARM = { N: 0, E: 90, S: 180, W: 270 };
  function place(s) {   // where a square is, and how much it's turned
    if (s === 'C') return [0, 0, 0];
    const ring = /^\d/.test(s), deg = ring ? s * 18 : ARM[s[0]], r = ring ? 212 : s[1] === '1' ? 141 : 71, a = deg * Math.PI / 180;
    return [Math.sin(a) * r, -Math.cos(a) * r, deg];
  }
  const LOOK = { plain: ['#fffdf0', ''], draw4: ['#7cc4ff', '+4'], move2: ['#ffb3dc', '➜2'], lemonade: ['#ffc400', '🍋'], limeade: ['#b6ef6e', '🍈'] };
  const TITLE = { plain: 'Plain square', draw4: 'Draw 4 cards', move2: 'Move 2 more', lemonade: 'Lemonade stand: lose all lemons', limeade: 'Limeade stand: lose all limes' };
  const tiles = {}, pawns = [];

  function buildBoard() {
    const b = $('board'); b.replaceChildren(); pawns.length = 0;
    b.append(svg('circle', { r: 212, fill: 'none', stroke: '#2d3a12', 'stroke-width': 10 }),
      svg('path', { d: 'M0-212V212M-212 0H212', stroke: '#2d3a12', 'stroke-width': 10 }));
    for (const s in Rules.KIND) {
      const [x, y, deg] = place(s), kind = Rules.KIND[s], [fill, text] = LOOK[kind], stand = kind.endsWith('ade');
      const t = svg('g', { transform: `translate(${x} ${y})` });
      t.append(svg('title', {}, TITLE[kind]), svg('rect', { class: 'sq', x: -28, y: -28, width: 56, height: 56, rx: 12, fill, transform: `rotate(${deg})` }));
      if (stand) {   // a little stand: striped roof with the fruit under it
        for (let k = 0; k < 4; k++) t.append(svg('rect', { x: -20 + k * 10, y: -20, width: 10, height: 13, fill: k % 2 ? '#fff' : '#e5383b' }));
        t.append(svg('rect', { x: -20, y: -20, width: 40, height: 13, fill: 'none', stroke: '#2d3a12', 'stroke-width': 2 }), kind === 'limeade' ? svg('image', { href: 'lime.svg', x: -15, y: -6, width: 30, height: 30 }) : svg('text', { y: 8, 'font-size': 23 }, text));
      } else if (text || s === 'C') t.append(svg('text', { 'font-size': text ? 23 : 14, fill: '#2d3a12' }, text || 'START'));
      b.append(t); tiles[s] = t;
    }
    setup.forEach((_, i) => {
      const p = svg('g', { class: 'pawn' });
      p.append(svg('circle', { r: 13, fill: hex(i), stroke: '#fff', 'stroke-width': 6 }), svg('circle', { r: 16, fill: 'none', stroke: '#2d3a12', 'stroke-width': 3 }),
        svg('text', { 'font-size': 14, fill: '#fff', stroke: '#2d3a12', 'stroke-width': 3, 'paint-order': 'stroke' }, name(i)[0]));
      b.append(p); pawns.push(p);
    });
  }

  function drawPawns(over) {   // over: { player: square } while someone is walking
    const at = view.players.map((p, i) => over && i in over ? over[i] : p.pos);
    at.forEach((s, i) => {
      const [x, y] = place(s), mates = at.map((t, j) => t === s ? j : -1).filter(j => j >= 0), k = mates.indexOf(i);
      const off = mates.length > 1 ? 16 : 0, a = k / mates.length * 2 * Math.PI;
      pawns[i].style.transform = `translate(${x + Math.cos(a) * off}px, ${y + Math.sin(a) * off}px)`;
    });
  }

  function light(squares, fn) {   // make squares glow and be tappable
    for (const s in tiles) {
      const t = tiles[s], on = squares.includes(s);
      t.classList.toggle('can', on);
      if (on) { t.setAttribute('tabindex', 0); t.setAttribute('role', 'button'); } else { t.removeAttribute('tabindex'); t.removeAttribute('role'); }
      t.onclick = on ? () => fn(s) : null;
      t.onkeydown = on ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(s); } } : null;
    }
  }

  // ---------- Everything else on screen ----------
  function snapshot() {
    return { important: g.important, deck: g.deck.length,
      players: g.players.map(p => ({ lemons: p.lemons, limes: p.limes, pos: p.pos, done: p.done, cards: p.hand.length })) };
  }
  function scoreRow(i, p, turn) {
    const r = el('div', 'panel score' + (turn ? ' turn' : '')), d = el('span', 'dot'), n = el('span', 'name', name(i));
    d.style.background = hex(i);
    n.append(el('br'), el('small', '', `${p.cards} card${p.cards === 1 ? '' : 's'}${p.done ? ' · 🚫' : ''}`));
    if (p.done) n.title = 'Played their Shortage card';
    r.append(d, n, el('span', view.important === 'lemons' ? 'imp' : '', '🍋' + p.lemons), el('span', view.important === 'limes' ? 'imp' : '', '🍈' + p.limes));
    return r;
  }
  function drawInfo(who) {
    document.body.classList.toggle('limes', view.important === 'limes');
    const box = $('important'), text = view.important === 'lemons' ? '🍋 LEMONS are important! 🍋' : '🍈 LIMES are important! 🍈';
    if (box.dataset.now !== text) { box.dataset.now = text; write(box, text); box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump'); }
    $('scores').replaceChildren(...view.players.map((p, i) => scoreRow(i, p, i === who)));
    $('log').replaceChildren(...log.slice(-5).map(t => el('div', '', t)));
  }
  function cardFace(c, tag) {
    const e = el(tag || 'div', 'c'), [big, small, bg] = CARDS[c];
    e.style.background = bg; e.append(el('b', '', big), el('span', '', small)); return e;
  }

  // Shows the cards of player `showing`. -1 means keep them hidden.
  function drawHand() {
    const box = $('hand'), mine = !busy && g.turn === showing && setup[g.turn].cpu < 0;
    $('acts').replaceChildren();
    if (showing < 0) { box.replaceChildren(...[0, 1, 2].map(() => el('div', 'c back'))); light([]); return; }
    const hand = g.players[showing].hand, kinds = ORDER.filter(c => hand.includes(c));
    box.replaceChildren(...kinds.map(c => {
      const e = cardFace(c, 'button'), n = hand.filter(x => x === c).length;
      if (n > 1) e.append(el('i', '', '×' + n));
      if (c === sel) e.classList.add('sel');
      if (fresh.includes(c)) e.classList.add('new');
      e.title = CARDS[c][3]; e.disabled = !mine || g.moving;
      e.onclick = () => { sel = sel === c ? null : c; fresh = []; drawHand(); };
      return e;
    }));
    if (!mine) { light([]); return; }
    const me = g.players[g.turn];
    if (g.moving) {
      $('msg').textContent = 'Move 2 more! Tap a glowing square.';
      light(Object.keys(Rules.reach(me.pos, 2)), to => act({ t: 'step', to })); return;
    }
    if (sel && sel[0] === 'm') {
      const card = sel;
      $('msg').textContent = 'Tap a glowing square to go there.';
      light(Object.keys(Rules.reach(me.pos, +card[1])), to => act({ t: 'play', card, to }));
    } else {
      light([]);
      $('msg').textContent = sel ? CARDS[sel][3] : g.deck.length ? name(g.turn) + ', draw a card or play a card!' : 'The deck is empty! ' + name(g.turn) + ', play a card.';
      if (sel) { const card = sel; 
        const n = me.hand.filter(c => c === card).length, many = n > 1 && (card === 'lemon' || card === 'lime');
        $('acts').append(btn('Play ' + (many ? '1 ' : '') + CARDS[card][1] + '!', () => act({ t: 'play', card }), 'big'));
        if (many) $('acts').append(btn(`Play all ${n}!`, () => act({ t: 'play', card, all: true }), 'big'));
      }
    }
    const d = btn(`Draw a card (${g.deck.length} left)`, () => act({ t: 'draw' }), sel ? '' : 'big');
    d.disabled = !g.deck.length; $('acts').append(d);
  }

  function describe(e) {
    const me = name(e.who), n = (k, f) => `${k} ${k === 1 ? f.slice(0, -1) : f}`;
    switch (e.type) {
      case 'draw': return `${me} drew ${e.got.length === 1 ? 'a card' : e.got.length + ' cards'}.`;
      case 'play': return e.card[0] === 'm' ? `${me} moved ${e.card[1]}.` : null;
      case 'fruit': return `${me} got ${n(e.n, e.fruit)}${e.n > 1 ? '!' : '.'}` + (e.swapped ? ` ${e.fruit.toUpperCase()} are important now!` : '');
      case 'squeeze': return `${me} hit a ${e.fruit === 'lemons' ? 'lemonade' : 'limeade'} stand` + (e.lost ? ` and lost ${n(e.lost, e.fruit)}!` : ', but had nothing to lose.');
      case 'move2': return `${me} gets to move 2 more.`;
      case 'sent': return `${me} played ${CARDS[e.kind][1]} on ${name(e.target)}!`;
      case 'steal': return `${me} stole ${n(e.total, e.fruit)}!`;
      case 'shortage': return `${me} played a Shortage!` + (e.left ? ` ${e.left} to go.` : '');
    }
    return null;
  }

  // ---------- Playing ----------
  let got = [];   // cards drawn this turn
  // Something was picked on this screen.
  function act(a) {
    if (busy || !g) return;
    if (net) sendMove(a); else perform(a);
  }
  // Do a move and show it.
  async function perform(a) {
    const id = run, who = g.turn, person = setup[who].cpu < 0, events = Rules.apply(g, a);
    busy = animating = true; sel = null; fresh = []; $('msg').textContent = ''; light([]); $('acts').replaceChildren();
    for (const e of events) {
      const text = describe(e); if (text) log.push(text);
      if (e.type === 'move') for (const s of e.path) { drawPawns({ [who]: s }); await wait(230); if (id !== run) return; }
      view = e; drawPawns(); drawInfo(who);
      if (e.type === 'draw') { got.push(...e.got); fresh = showing === who ? e.got : []; }
      if (showing === who) drawHand();
      const quick = e.type === 'move' || e.type === 'over' || e.type === 'move2' || (e.type === 'play' && e.card[0] === 'm');
      if (!quick) await wait(e.type === 'play' ? 250 : person ? 600 : 900);
      if (id !== run) return;
    }
    view = snapshot();
    if (g.over) { busy = animating = false; finish(); return; }
    if (!g.moving) {
      if (got.length && person && passing()) { await showGot(got); if (id !== run) return; }
      got = [];
    }
    busy = animating = false; next();
  }

  function popup(...kids) { $('overbox').replaceChildren(...kids); $('over').hidden = false; $('overbox').querySelector('button').focus(); }
  function showGot(cards) {   // sharing a device: see what you drew before passing it on
    return new Promise(done => {
      const row = el('div', 'row mid'); row.append(...cards.map(c => cardFace(c)));
      popup(el('h2', '', 'You got:'), row, btn('OK', () => { $('over').hidden = true; done(); }, 'big'));
    });
  }

  async function next() {
    const id = run, who = g.turn, s = setup[who];
    if (net) { nextOnline(); return; }
    drawInfo(who);
    if (s.cpu >= 0) {
      if (passing()) showing = -1;
      drawHand(); $('msg').textContent = name(who) + ' is thinking...';
      await wait(g.moving ? 250 : 650); if (id !== run) return;
      perform(AI.choose(g, s.cpu)); return;
    }
    if (passing() && who !== showing) {
      showing = -1; drawHand(); $('msg').textContent = '';
      const d = el('span', 'dot'); d.style.background = hex(who);
      popup(d, el('h2', '', `Pass to ${name(who)}!`), el('div', '', 'No peeking at the cards!'),
        btn("I'm " + name(who), () => { $('over').hidden = true; showing = who; drawHand(); }, 'big'));
      return;
    }
    showing = who; drawHand();
  }

  function finish() {
    light([]); drawInfo(-1); $('msg').textContent = 'Game over!';
    const list = Rules.ranking(g), top = list.filter(r => r.place === 1).map(r => name(r.i));
    const again = el('div', 'row mid');
    if (!net) again.append(btn('Play again', start, 'big'));
    else if (Online.isHost()) again.append(btn('Play again', () => Online.begin(net.st), 'big'));
    else again.append(el('div', '', 'Waiting for the room maker to play again...'));
    again.append(btn(net ? 'Leave' : 'Menu', menu));
    popup(el('h2', '', '🏆 ' + top.join(' and ') + (top.length > 1 ? ' win!' : ' wins!')),
      el('div', '', `${view.important === 'lemons' ? '🍋 Lemons' : '🍈 Limes'} were important at the end.`),
      ...list.map(r => scoreRow(r.i, view.players[r.i], r.place === 1)), again);
  }

  function screen(which) { ['setup', 'lobby', 'game'].forEach(s => { $(s).hidden = s !== which; }); $('over').hidden = true; }
  function start() { begin(Rules.newGame(setup.length), people() === 1 ? setup.findIndex(s => s.cpu < 0) : -1); }
  function begin(newGame, show) {
    run++; busy = animating = false; sel = null; fresh = []; got = []; log = ['Lemons are important first!'];
    g = newGame; view = snapshot(); showing = show;
    screen('game'); $('chat').hidden = !net; $('quit').textContent = net ? 'Leave the room' : 'Back to menu';
    buildBoard(); drawPawns(); next();
  }
  function menu(error) {
    run++; g = null; busy = animating = false;
    if (net) { net = null; Online.leave(); setup = localSetup; }
    screen('setup'); $('neterror').textContent = typeof error === 'string' ? error : '';
    document.body.classList.remove('limes'); drawSetup();
  }

  // ---------- Online ----------
  let localSetup = setup;
  const seatGone = i => { const s = net.st.seats[i]; return s.id && !(s.id in (net.st.players || {})); };

  async function connect(how) {
    const buttons = $('setup').querySelectorAll('button'); buttons.forEach(b => { b.disabled = true; });
    $('neterror').textContent = 'Connecting...';
    try { localSetup = setup; await how(); $('neterror').textContent = ''; } catch (e) { $('neterror').textContent = e.message; }
    buttons.forEach(b => { b.disabled = false; });
  }

  // The room changed.
  function onRoom(st) {
    if (!st) { menu('The room closed.'); return; }
    if (!net) { net = { said: st.said ? st.said.n : 0, left: {} }; $('talk').replaceChildren(); }
    net.st = st;
    hear(st);
    if (st.phase !== 'play') { drawLobby(); return; }
    if (net.game !== st.game) {
      const me = st.seats.findIndex(s => s.id === Online.myId);
      if (me < 0) { menu('The game started without you.'); return; }
      Object.assign(net, { game: st.game, me, count: 0, left: {}, thinking: -1 });
      setup = st.seats.map(s => ({ color: COLORS[s.color] ? s.color : 0, cpu: s.id ? -1 : s.cpu }));
      begin(Rules.newGame(setup.length, Rules.seeded(st.seed)), me);
      return;
    }
    if (g.over) return;
    st.seats.forEach((s, i) => {
      const gone = !!seatGone(i);
      if (gone !== !!net.left[i]) { net.left[i] = gone; log.push(gone ? `${name(i)} left. A computer is playing for them.` : `${name(i)} is back!`); if (!animating) drawInfo(g.turn); }
    });
    if (!animating) { if (Online.list(st.moves).length > net.count) nextOnline(); else hostTurn(); }
  }

  function nextOnline() {
    const moves = Online.list(net.st.moves), a = moves[net.count];
    drawInfo(g.turn);
    if (a) {
      const ok = Rules.legal(g).find(b => b.t === a.t && b.card === a.card && b.to === a.to && !!b.all === !!a.all);
      if (!ok) { menu('Something got mixed up in that game. Try a new room.'); return; }
      net.count++; perform(ok); return;
    }
    busy = false; drawHand();
    if (g.turn !== net.me) $('msg').textContent = `${name(g.turn)} is thinking...`;
    hostTurn();
  }

  // The room maker's device plays for the computers, and for anybody who left.
  function hostTurn() {
    const id = run, n = net.count, robot = () => setup[g.turn].cpu >= 0 || seatGone(g.turn);
    if (!Online.isHost() || !robot() || net.thinking === n) return;
    net.thinking = n;
    setTimeout(async () => {
      if (id !== run || !net || net.count !== n) return;
      net.thinking = -1;
      if (!robot()) return;
      const cpu = setup[g.turn].cpu, sent = await Online.send(n, AI.choose(g, cpu >= 0 ? cpu : 2));
      if (!sent && id === run && net && net.count === n) setTimeout(() => { if (id === run && net && !animating) hostTurn(); }, 1500);
    }, 700);
  }

  async function sendMove(a) {
    if (g.turn !== net.me) return;
    const id = run, n = net.count;
    busy = true; light([]); $('acts').replaceChildren(); $('msg').textContent = '...';
    const sent = await Online.send(n, a);
    if (!sent && id === run && net && net.count === n && !animating) { busy = false; drawHand(); $('msg').textContent = "That didn't send. Try again!"; }
  }

  function drawLobby() {
    const st = net.st, ids = Object.keys(st.players || {}), bots = Online.list(st.bots), host = Online.isHost(), total = ids.length + bots.length;
    if ($('lobby').hidden) screen('lobby');
    $('code').textContent = Online.code();
    $('here').replaceChildren(...ids.map(id => {
      const me = id === Online.myId, [label, color] = COLORS[st.players[id]] || COLORS[0], row = el('div', 'row'), dot = me ? btn('', Online.nextColor, 'dot') : el('span', 'dot');
      dot.style.background = color;
      if (me) { dot.title = 'Change colour'; dot.setAttribute('aria-label', label + ', change colour'); }
      row.append(dot, el('b', '', label + (me ? ' (you! tap to change colour)' : ''))); return row;
    }), ...bots.map((cpu, i) => {
      const row = el('div', 'row'); row.append(el('span', '', '🤖'));
      if (!host) { row.append(el('b', '', 'Computer: ' + AI.LEVELS[cpu])); return row; }
      const pick = el('select'); pick.setAttribute('aria-label', 'Computer level');
      AI.LEVELS.forEach((l, k) => { const o = el('option', '', 'Computer: ' + l); o.value = k; pick.append(o); });
      pick.value = cpu; pick.onchange = () => { const b = bots.slice(); b[i] = +pick.value; Online.setBots(b); };
      row.append(pick, btn('Remove', () => Online.setBots(bots.filter((_, k) => k !== i)))); return row;
    }));
    $('addbot').hidden = !host || total >= Online.MAX; $('addbot').onclick = () => Online.setBots(bots.concat(2));
    $('go').hidden = !host || total < 2; $('go').onclick = () => Online.begin(net.st);
    $('lobbymsg').textContent = !host ? 'Waiting for the room maker to press GO!' : total < 2 ? 'Tell your friends the code!' : 'Press GO when everybody is here!';
  }

  // Tap chat: only the number of a saying gets sent, so nobody can type anything.
  function hear(st) {
    const s = st.said;
    if (!s || s.n === net.said) return;
    net.said = s.n;
    const seat = st.phase === 'play' && Online.list(st.seats).find(x => x.id === s.id), c = COLORS[seat ? seat.color : (st.players || {})[s.id]];
    if (!c || !SAYINGS[s.m]) return;
    const line = el('div'), dot = el('span', 'dot'); dot.style.background = c[1];
    line.append(dot, el('span', '', `${c[0]}: ${SAYINGS[s.m]}`));
    $('talk').append(line); while ($('talk').children.length > 4) $('talk').firstChild.remove();
  }
  let quiet = 0;
  $('sayings').replaceChildren(...SAYINGS.map((t, i) => btn(t, () => { if (Date.now() > quiet) { quiet = Date.now() + 1000; Online.say(i); } })));
  $('make').onclick = () => connect(() => Online.create(onRoom));
  $('joinform').onsubmit = e => {
    e.preventDefault();
    const code = $('joincode').value.trim().toUpperCase();
    if (!/^[A-Z2-9]{4}$/.test(code)) { $('neterror').textContent = 'Type the 4-letter room code first.'; return; }
    connect(() => Online.join(code, onRoom));
  };
  $('lobbyleave').onclick = () => menu();

  $('start').onclick = start; $('quit').onclick = () => menu();
  drawSetup();
})();
