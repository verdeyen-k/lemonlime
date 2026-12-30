// Online rooms for Lemon/Lime. The room keeps a seed (so everybody shuffles the same deck) and the list of moves,
// and every device replays the moves to build the same game. Players are only colours, and chat only sends the
// number of a ready-made message: no names and no typing.
(function (root) {
  'use strict';
  const VERSION = 1, ROOMS = 'lemonlime/rooms', MAX = 4, COLORS = 8;
  const NO_SERVER = "Can't reach the game server. Check the internet connection.";
  const db = root.firebase ? (firebase.initializeApp({
    apiKey: 'AIzaSyAsJboNGVuESMhkivllUD0o8MUB5LUCMRQ',
    authDomain: 'kvgames.firebaseapp.com',
    databaseURL: 'https://kvgames-default-rtdb.firebaseio.com',
    projectId: 'kvgames',
    storageBucket: 'kvgames.firebasestorage.app',
    messagingSenderId: '463308384695',
    appId: '1:463308384695:web:5d57623ebd52101ad26032'
  }), firebase.database()) : null;
  const myId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  let room = null;   // { code, ref, host, color, stop }

  const list = v => !v ? [] : Array.isArray(v) ? v.filter(x => x != null) : Object.keys(v).sort((a, b) => a - b).map(k => v[k]);
  const freeColor = used => { for (let c = 0; c < COLORS; c++) if (!used.includes(c)) return c; return 0; };
  function genCode() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }
  // Firebase can wait forever when there's no internet, so give up after a while.
  const soon = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(NO_SERVER)), 12000))]);
  function friendly(e) {
    if (/permission/i.test(e.message + e.code)) return "Online play isn't turned on yet. A parent has to turn on the Lemon/Lime database rule.";
    return e.nice ? e.message : NO_SERVER;
  }
  const nice = text => Object.assign(new Error(text), { nice: true });

  async function create(onChange) {
    if (!db) throw new Error(NO_SERVER);
    try {
      let code, ref;
      for (let i = 0; i < 10; i++) {
        code = genCode(); ref = db.ref(`${ROOMS}/${code}`);
        if (!(await soon(ref.get())).exists()) break;
      }
      await soon(ref.set({ host: myId, v: VERSION, created: firebase.database.ServerValue.TIMESTAMP, phase: 'lobby', players: { [myId]: 0 } }));
      ref.onDisconnect().remove();
      enter(code, ref, true, onChange);
    } catch (e) { throw new Error(friendly(e)); }
  }

  async function join(code, onChange) {
    if (!db) throw new Error(NO_SERVER);
    try {
      const ref = db.ref(`${ROOMS}/${code}`), st = (await soon(ref.get())).val();
      if (!st || !st.host) throw nice(`There's no room ${code}.`);
      if (st.v !== VERSION) throw nice('That room has a different version. Everybody needs to refresh the page.');
      if (st.phase !== 'lobby') throw nice('That game already started.');
      const bots = list(st.bots).length;
      const res = await soon(ref.child('players').transaction(p => {
        if (!p) return p;   // Firebase tries with an empty guess first
        if (Object.keys(p).length + bots >= MAX) return;
        p[myId] = freeColor(Object.values(p));
        return p;
      }));
      if (!res.committed || !res.snapshot.exists()) throw nice('That room is full.');
      ref.child(`players/${myId}`).onDisconnect().remove();
      enter(code, ref, false, onChange);
    } catch (e) { throw new Error(friendly(e)); }
  }

  function enter(code, ref, host, onChange) {
    const r = room = { code, ref, host, color: 0 };
    const heard = ref.on('value', snap => {
      if (room !== r) return;
      const st = snap.val();
      if (!st || !st.host) { leave(); onChange(null); return; }
      if (st.players && myId in st.players) r.color = st.players[myId];
      onChange(st);
    });
    // If a friend's internet blinks off and on, put them back in.
    const link = db.ref('.info/connected');
    let first = true;
    const linked = link.on('value', snap => {
      if (room !== r || host || !snap.val()) return;
      if (first) { first = false; return; }
      const mine = ref.child(`players/${myId}`);
      mine.onDisconnect().remove(); mine.set(r.color);
    });
    r.stop = () => { ref.off('value', heard); link.off('value', linked); };
  }

  function leave() {
    const r = room;
    if (!r) return;
    room = null; r.stop();
    const gone = r.host ? r.ref : r.ref.child(`players/${myId}`);
    gone.onDisconnect().cancel(); gone.remove();
  }

  // Change to the next colour nobody has.
  function nextColor() {
    if (!room) return;
    room.ref.child('players').transaction(p => {
      if (!p || !(myId in p)) return p;
      let c = p[myId];
      do c = (c + 1) % COLORS; while (Object.values(p).includes(c));
      p[myId] = c; return p;
    });
  }

  // The room maker starts a game (or the next one) with everybody who's here.
  function begin(st) {
    const used = Object.values(st.players), seats = Object.keys(st.players).slice(0, MAX).map(id => ({ id, color: st.players[id] }));
    list(st.bots).slice(0, MAX - seats.length).forEach(cpu => { const color = freeColor(used); used.push(color); seats.push({ cpu, color }); });
    for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    return room.ref.update({ phase: 'play', seats, seed: Math.floor(Math.random() * 4294967296), game: Date.now(), moves: null });
  }

  // Put move number n in the room, only if nobody already did. Gives back whether it worked.
  async function send(n, move) {
    const r = room;
    if (!r) return false;
    try { return (await r.ref.child(`moves/${n}`).transaction(old => old === null ? move : undefined)).committed; } catch (e) { return false; }
  }

  root.Online = {
    myId, MAX, list, create, join, leave, nextColor, begin, send,
    code: () => room && room.code, isHost: () => !!room && room.host,
    setBots: bots => room && room.ref.child('bots').set(bots),
    say: m => room && room.ref.child('said').set({ id: myId, m, n: Math.floor(Math.random() * 1e9) })
  };
})(this);
