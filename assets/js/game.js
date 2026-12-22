/* game.js — what makes the trainer a game you can always play: a new puzzle
   whenever you want one, the same one for everybody once a day, and a record of
   the ones you finished.

   Nothing here touches the page. trainer.js owns the board, the clock and every
   button; this file answers three questions for it:

     what can I play next    make(), take() and fill()
     what is today's         today(), makeToday()
     how have I done         add(), record(), run()

   Everything is kept in this browser and nowhere else, under the ast: prefix
   the rest of the site uses. Storage throws in some privacy modes, and none of
   this is a reason to take the board down: without it there is no record, and a
   new game takes the moment it needs to be made. */
(function (root) {
  'use strict';
  const I = root.SudokuImport;

  /* The five difficulties, in order, and what each one asks of you. The rule
     itself is SudokuImport.tierOf. */
  const LEVELS = [
    { id: 'easy', name: 'Easy', asks: 'Nothing but singles' },
    { id: 'normal', name: 'Normal', asks: 'Pairs, triples and pointing pairs' },
    { id: 'challenging', name: 'Challenging', asks: 'One advanced pattern' },
    { id: 'extra', name: 'Extra', asks: 'Two advanced patterns or more' },
    { id: 'master', name: 'Master', asks: 'A pattern from the Master tier' }
  ];
  const nameOf = id => (LEVELS.find(l => l.id === id) || { name: '' }).name;

  function read(key) {
    try { return JSON.parse(root.localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }
  function write(key, v) {
    try {
      if (v === null) root.localStorage.removeItem(key);
      else root.localStorage.setItem(key, JSON.stringify(v));
      return true;
    } catch (e) { return false; }
  }

  /* ---------------- making one ----------------
     A search for a puzzle, off the page in a worker so the board stays live.
     One worker per search, thrown away when it answers or is stopped: a worker
     in the middle of a search cannot be interrupted any other way, and a fresh
     one is a few milliseconds. Where there are no workers (file://) the same
     search runs on the page in slices, with the page breathing in between.

     `on` is told { tick(n), done(puzzle, tries, ms), fail(n) }, never more than
     one of the last two, and nothing once it has been stopped. `spare` is for
     work nobody is waiting on, which is not worth slowing the page for. */
  function make(spec, on, spare) {
    spec = Object.assign({ want: [], cap: 4000, every: 25 }, spec);
    let worker = null, timer = null, over = false;
    const end = () => {
      over = true;
      if (worker) { worker.terminate(); worker = null; }
      clearTimeout(timer);
    };
    const say = (what, ...rest) => {
      if (over) return;
      if (what !== 'tick') end();
      if (on[what]) on[what](...rest);
    };
    function inline() {
      const G = root.SudokuGen, t0 = Date.now();
      if (!G || spare) { say('fail', 0); return; }
      const rand = spec.seed ? G.dice(spec.seed) : Math.random;
      let n = 0;
      const slice = () => {
        for (const stop = Date.now() + 40; Date.now() < stop;) {
          const puzzle = G.attempt(spec, rand);
          n++;
          if (puzzle) { say('done', puzzle, n, Date.now() - t0); return; }
          if (n >= spec.cap) { say('fail', n); return; }
        }
        say('tick', n);
        if (!over) timer = setTimeout(slice, 0);
      };
      timer = setTimeout(slice, 0);
    }
    try { worker = new root.Worker('assets/js/gen.js'); } catch (e) { worker = null; }
    if (!worker) { inline(); return end; }
    worker.onmessage = e => {
      const m = e.data || {};
      if (m.type === 'progress') say('tick', m.tries);
      else if (m.type === 'done') say('done', m.puzzle, m.tries, m.ms);
      else if (m.type === 'fail') say('fail', m.tries);
    };
    /* One that cannot start, usually because its file could not be fetched,
       says so once, and the page does the work instead. */
    worker.onerror = () => {
      if (over) return;
      worker.terminate(); worker = null;
      inline();
    };
    worker.postMessage(spec);
    return end;
  }

  /* ---------------- one in hand ----------------
     The next puzzle at each difficulty, made ahead while you play this one, so
     that asking for it is immediate. An Extra can take a phone several seconds
     to find. */
  const NEXT = 'ast:next';
  let hand = {}, filling = null;
  /* Read each time: another tab may have dealt one of them. */
  function inHand() {
    const kept = read(NEXT) || hand;
    hand = {};
    LEVELS.forEach(l => {
      const p = I.tidy(kept[l.id]);
      if (p && I.tierOf(p) === l.id) hand[l.id] = p;
    });
    return hand;
  }
  function take(level) {
    const p = inHand()[level] || null;
    if (p) { delete hand[level]; write(NEXT, hand); }
    return p;
  }
  /* The one you are likeliest to ask for first, then today's, then the rest,
     one search at a time. */
  function fill(first) {
    if (filling) return;
    const level = [first].concat(LEVELS.map(l => l.id)).find(id => nameOf(id) && !inHand()[id]);
    const day = today();
    const next = on => {
      if (level && (level === first || day.puzzle)) {
        filling = make({ tier: level }, {
          done: p => { inHand()[level] = p; write(NEXT, hand); on(); }, fail: () => { filling = null; }
        }, true);
      } else if (!day.puzzle) {
        filling = makeToday({ done: on, fail: () => { filling = null; } }, true);
      }
    };
    next(() => { filling = null; fill(first); });
  }
  /* Somebody is waiting, so nothing else should be using the processor. */
  function hold() { if (filling) { filling(); filling = null; } }

  /* ---------------- today's ----------------
     Made on the device from the date, so it is the same puzzle on the phone and
     the desk and there is nothing to download. It gets harder through the
     week, Monday to Sunday. The day is the one on your clock. */
  const DAILY = 'ast:daily';
  const WEEK = ['extra', 'easy', 'normal', 'normal', 'challenging', 'challenging', 'extra'];
  const two = n => String(n).padStart(2, '0');
  const keyOf = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  /* Noon, so that a clock change cannot move it into the day before. */
  const dateOf = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const dayBefore = key => { const d = dateOf(key); d.setDate(d.getDate() - 1); return keyOf(d); };
  function today() {
    const now = new Date(), key = keyOf(now), kept = read(DAILY);
    const p = kept && kept.key === key ? I.tidy(kept.puzzle) : null;
    return { key, date: now, level: WEEK[now.getDay()], puzzle: p && p.daily === key ? p : null };
  }
  function makeToday(on, spare) {
    const day = today();
    if (day.puzzle) { on.done(day.puzzle); return () => {}; }
    return make({ tier: day.level, seed: 'ast ' + day.key }, Object.assign({}, on, {
      done: p => {
        p.daily = day.key;
        write(DAILY, { key: day.key, puzzle: p });
        on.done(p);
      }
    }), spare);
  }

  /* ---------------- the record ----------------
     A count for each difficulty, the days whose puzzle you finished, and the
     last few games in enough detail to play one again.

     A time counts only if it was yours: your first go at the puzzle, with no
     move played for you. Hints are fine, since pressing for one costs you the
     time it takes to read it. */
  const RECORD = 'ast:record', RECENT = 20, DAYS = 800;
  const count = v => (Number.isFinite(v) && v > 0 ? v : 0);
  function record() {
    const v = read(RECORD) || {}, out = { levels: {}, days: [], recent: [] };
    LEVELS.forEach(l => {
      const x = (v.levels || {})[l.id] || {};
      out.levels[l.id] = { n: count(x.n), clean: count(x.clean), timed: count(x.timed), ms: count(x.ms), best: count(x.best) };
    });
    if (Array.isArray(v.days)) out.days = v.days.filter(k => /^\d{4}-\d\d-\d\d$/.test(k));
    if (Array.isArray(v.recent)) {
      out.recent = v.recent.filter(g => g && /^[0-9.]{81}$/.test(g.p) && nameOf(g.level)).map(g => ({
        p: g.p, level: g.level, ms: count(g.ms), hints: count(g.hints), applied: count(g.applied),
        slips: count(g.slips), at: count(g.at), daily: typeof g.daily === 'string' ? g.daily : ''
      }));
    }
    return out;
  }
  /* A game just finished: { p, level, ms, hints, applied, slips, again, daily }.
     The answer is what the finish has to say about it. */
  function add(game) {
    const r = record(), l = r.levels[game.level];
    const again = game.again || r.recent.some(g => g.p === game.p);
    const fair = !again && !game.applied;
    const before = Object.assign({}, l);
    l.n++;
    if (!again && !game.hints && !game.applied) l.clean++;
    if (fair) {
      l.timed++; l.ms += game.ms;
      if (!l.best || game.ms < l.best) l.best = game.ms;
    }
    if (game.daily && !r.days.includes(game.daily)) r.days = r.days.concat(game.daily).sort().slice(-DAYS);
    r.recent = [{ p: game.p, level: game.level, ms: game.ms, hints: game.hints, applied: game.applied,
                  slips: game.slips, at: Date.now(), daily: game.daily || '' }]
      .concat(r.recent.filter(g => g.p !== game.p)).slice(0, RECENT);
    write(RECORD, r);
    return { game, again, fair, before, level: l, best: fair && (!before.best || game.ms < before.best), run: run(r) };
  }
  function clear() { write(RECORD, null); }
  /* Days in a row, up to today, or up to yesterday while today's is still to
     do. And the longest there has been. */
  function run(r) {
    const days = (r || record()).days, has = new Set(days);
    let k = today().key, now = 0, best = 0, len = 0, was = '';
    if (!has.has(k)) k = dayBefore(k);
    for (; has.has(k); k = dayBefore(k)) now++;
    days.forEach(d => { len = was && dayBefore(d) === was ? len + 1 : 1; was = d; best = Math.max(best, len); });
    return { now, best };
  }

  /* 4:32, or 1:04:32. */
  function clock(ms) {
    const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ':' + two(m) : m) + ':' + two(s % 60);
  }

  root.SudokuGame = {
    LEVELS, nameOf, read, write, make, take, fill, hold, today, makeToday, dateOf, keyOf, dayBefore,
    record, add, clear, run, clock
  };
})(typeof window !== 'undefined' ? window : globalThis);
