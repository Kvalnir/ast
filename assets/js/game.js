/* game.js — what makes the trainer a game you can always play: a new puzzle
   whenever you want one, the same one for everybody once a day, and a record of
   the ones you finished.

   Nothing here touches the page. The Play page's own scripts have the board, the
   clock and every button; this file answers three questions for it:

     what can I play next    make(), take() and fill()
     what is today's         today(), makeToday()
     how have I done         add(), record(), run()

   Everything is kept in this browser, under the ast: prefix the rest of the
   site uses, and goes nowhere else unless you ask it to (sync.js). Storage throws in some privacy modes, and none of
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
     one search at a time. Where one can't be kept it stops there: it would be missing
     again the next time round, and be made for ever. */
  function fill(first) {
    if (filling) return;
    const level = [first].concat(LEVELS.map(l => l.id)).find(id => nameOf(id) && !inHand()[id]);
    const day = today();
    const next = on => {
      if (level && (level === first || day.puzzle)) {
        filling = make({ tier: level }, {
          done: p => { inHand()[level] = p; if (write(NEXT, hand)) on(); else filling = null; }, fail: () => { filling = null; }
        }, true);
      } else if (!day.puzzle) {
        filling = makeToday({ done: () => { filling = null; if (today().puzzle) on(); }, fail: () => { filling = null; } }, true);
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
  const levelOf = key => WEEK[dateOf(key).getDay()];
  function today() {
    const now = new Date(), key = keyOf(now), kept = read(DAILY);
    const p = kept && kept.key === key ? I.tidy(kept.puzzle) : null;
    return { key, date: now, level: levelOf(key), puzzle: p && p.daily === key ? p : null };
  }
  function makeToday(on, spare) {
    const day = today();
    if (day.puzzle) { on.done(day.puzzle); return () => {}; }
    return makeDay(day.key, Object.assign({}, on, {
      done: p => { write(DAILY, { key: day.key, puzzle: p }); on.done(p); }
    }), spare);
  }
  /* Any other day's is made the same way, so a day you missed can be gone back to,
     as far as the first. One dealt after its day says so (`late`), and doesn't
     count towards the days in a row. The first is late enough that nobody who comes
     to the calendar has a year of it to catch up on. */
  const FIRST = '2026-12-01';
  function makeDay(key, on, spare) {
    return make({ tier: levelOf(key), seed: 'ast ' + key }, Object.assign({}, on, {
      done: p => {
        p.daily = key;
        if (key !== today().key) p.late = true;
        on.done(p);
      }
    }), spare);
  }

  /* ---------------- the record ----------------
     A count for each difficulty, the last few games in enough detail to play one
     again, and every day's puzzle you finished: `prints` is what the calendar
     draws, one for each whenever it was done, and `days` is the ones done on
     their day, which is what the days in a row are counted from.

     A time counts only if it was yours: your first go at the puzzle, from the
     start of it, with no move played for you. Hints are fine, since pressing for one costs you the
     time it takes to read it. */
  const RECORD = 'ast:record', RECENT = 20, DAYS = 800, DEVICE = 'ast:device', DEVICES = 1000;
  const count = v => (Number.isFinite(v) && v > 0 ? v : 0);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const LETTERS = '0123456789abcdefghijklmnopqrstuvwxyz';
  const random = n => [...root.crypto.getRandomValues(new Uint8Array(n))].map(b => LETTERS[b % 36]).join('');
  /* This browser's own name, which means nothing to anybody. */
  function device() {
    const d = read(DEVICE);
    if (typeof d === 'string' && /^[a-z0-9]{10}$/.test(d)) return d;
    const made = random(10);
    write(DEVICE, made);
    return made;
  }

  /* How it is kept, which is not how it is read. Every browser has a part with
     its own name on it and only ever adds to that one, so two copies of the
     record can be put together in any order, any number of times, and no game is
     counted twice: a part is the larger of its two copies, and the total is the
     parts added up. `since` is when it was last cleared, and beats anything from
     before then. A record from before there were parts becomes this browser's.

     A browser that is cleared comes back under a new name, so somebody who does that
     every day has a part a day. There was room for sixty, and after that the count
     stood still. So there is room for a thousand, and none is kept with nothing in it. */
  const HELP = ['asked', 'missed', 'alone'];
  const isDay = k => /^\d{4}-\d\d-\d\d$/.test(k);
  const isTech = id => /^[a-z][a-z0-9_]{2,24}$/.test(id);
  function tidyPart(v) {
    const out = { levels: {}, help: {}, seen: {} }, lv = (v && v.levels) || {}, hp = (v && v.help) || {}, sn = (v && v.seen) || {};
    LEVELS.forEach(l => {
      const x = lv[l.id] || {};
      out.levels[l.id] = { n: count(x.n), clean: count(x.clean), timed: count(x.timed), ms: count(x.ms), best: count(x.best) };
    });
    Object.keys(hp).filter(isTech).slice(0, 60).forEach(id => {
      const x = hp[id] || {};
      out.help[id] = { asked: count(x.asked), missed: count(x.missed), alone: count(x.alone) };
    });
    Object.keys(sn).filter(isTech).slice(0, 60).forEach(id => {
      const x = sn[id] || {};
      out.seen[id] = { n: count(x.n), right: count(x.right) };
    });
    return out;
  }
  const bits = p => Object.values(p).flatMap(o => Object.values(o)).flatMap(x => Object.values(x));
  /* As it goes into storage: without the noughts, which are most of a part and which
     tidyPart() puts back. */
  const some = o => Object.fromEntries(Object.entries(o).filter(([, x]) => (typeof x === 'object' ? Object.keys(x).length : x)));
  const thin = v => Object.assign({}, v, {
    parts: Object.fromEntries(Object.entries(v.parts).map(([k, p]) => [k, some(Object.fromEntries(Object.entries(p)
      .map(([of, o]) => [of, some(Object.fromEntries(Object.entries(o).map(([id, x]) => [id, some(x)])))])))]))
  });
  const store = v => write(RECORD, thin(v));
  function tidyRecord(v) {
    v = v || {};
    const out = { v: 2, since: count(v.since), parts: {}, days: [], prints: {}, recent: [] };
    const parts = v.parts && typeof v.parts === 'object' ? v.parts : v.levels ? { [device()]: v } : {};
    Object.keys(parts).filter(k => /^[a-z0-9]{10}$/.test(k)).map(k => [k, tidyPart(parts[k])]).filter(([, p]) => bits(p).some(Boolean))
      .slice(0, DEVICES).forEach(([k, p]) => { out.parts[k] = p; });
    if (Array.isArray(v.days)) out.days = [...new Set(v.days.filter(isDay))].sort().slice(-DAYS);
    const pr = v.prints && typeof v.prints === 'object' ? v.prints : {};
    Object.keys(pr).filter(k => isDay(k) && pr[k] && /^[A-Za-z01]{81}$/.test(pr[k].s) && nameOf(pr[k].level)).sort().slice(-DAYS)
      .forEach(k => { out.prints[k] = { s: pr[k].s, level: pr[k].level, ms: count(pr[k].ms), at: count(pr[k].at) }; });
    if (Array.isArray(v.recent)) {
      out.recent = v.recent.filter(g => g && /^[0-9.]{81}$/.test(g.p) && nameOf(g.level)).map(g => ({
        p: g.p, level: g.level, ms: count(g.ms), hints: count(g.hints), checks: count(g.checks), applied: count(g.applied),
        slips: count(g.slips), at: count(g.at), daily: typeof g.daily === 'string' ? g.daily : '',
        log: Array.isArray(g.log) && g.log.every(m => Array.isArray(m) && m.every(n => Number.isInteger(n) && n >= 0)) ? g.log : null
      })).slice(0, RECENT);
    }
    return out;
  }
  const kept = () => tidyRecord(read(RECORD));
  const least = (a, b) => (a && b ? Math.min(a, b) : a || b);
  /* `best` is the only one that gets smaller. */
  function join(a, b, how) {
    const out = tidyPart(a), y = tidyPart(b);
    LEVELS.forEach(l => {
      const to = out.levels[l.id], from = y.levels[l.id];
      ['n', 'clean', 'timed', 'ms'].forEach(k => { to[k] = how(to[k], from[k]); });
      to.best = least(to.best, from.best);
    });
    Object.keys(y.help).forEach(id => {
      const to = own(out.help, id) ? out.help[id] : (out.help[id] = { asked: 0, missed: 0, alone: 0 });
      HELP.forEach(k => { to[k] = how(to[k], y.help[id][k]); });
    });
    Object.keys(y.seen).forEach(id => {
      const to = own(out.seen, id) ? out.seen[id] : (out.seen[id] = { n: 0, right: 0 });
      ['n', 'right'].forEach(k => { to[k] = how(to[k], y.seen[id][k]); });
    });
    return out;
  }
  function mergeRecord(a, b) {
    a = tidyRecord(a); b = tidyRecord(b);
    if (a.since > b.since) b = a; else if (b.since > a.since) a = b;
    const out = tidyRecord(a);
    Object.keys(b.parts).forEach(k => {
      if (own(out.parts, k)) out.parts[k] = join(out.parts[k], b.parts[k], Math.max);
      else if (Object.keys(out.parts).length < DEVICES) out.parts[k] = b.parts[k];
    });
    out.days = [...new Set(a.days.concat(b.days))].sort().slice(-DAYS);
    /* The first time it was finished, of two. */
    const sooner = (x, y) => x.at - y.at || x.ms - y.ms || (x.s < y.s ? -1 : 1), all = Object.assign({}, a.prints);
    Object.keys(b.prints).forEach(k => { if (!own(all, k) || sooner(b.prints[k], all[k]) < 0) all[k] = b.prints[k]; });
    out.prints = {};
    Object.keys(all).sort().slice(-DAYS).forEach(k => { out.prints[k] = all[k]; });
    const by = new Map();
    a.recent.concat(b.recent).forEach(g => {
      const had = by.get(g.p);
      if (!had || g.at > had.at || (g.at === had.at && g.ms > had.ms)) by.set(g.p, g);
    });
    out.recent = [...by.values()].sort((x, y) => y.at - x.at || (x.p < y.p ? -1 : 1)).slice(0, RECENT);
    return out;
  }

  /* The record as it is read: every part added up. */
  function record() {
    const v = kept();
    const all = Object.keys(v.parts).reduce((t, k) => join(t, v.parts[k], (x, y) => x + y), tidyPart(null));
    return { levels: all.levels, help: all.help, seen: all.seen, days: v.days, prints: v.prints, recent: v.recent };
  }
  const mine = v => (v.parts[device()] = v.parts[device()] || tidyPart(null));

  /* A game just finished: { p, level, ms, hints, checks, applied, slips, again, begun,
     daily, late, print, log }. Having your notes checked against the answer is help, as a hint is. `begun` is how many digits were in already when it arrived. The answer is what the finish has to say about it.

     A day counts as done on its day if that is when you began it, and it was finished by the end of the next. */
  function add(game) {
    const v = kept(), before = record().levels[game.level], l = mine(v).levels[game.level];
    const again = game.again || v.recent.some(g => g.p === game.p) || (!!game.daily && done(v, game.daily));
    const now = today().key, prompt = !again && !!game.daily && (game.daily === now || (!game.late && game.daily === dayBefore(now)));
    const fair = !again && !game.applied && !game.begun;
    l.n++;
    if (fair && !game.hints && !game.checks) l.clean++;
    if (fair) { l.timed++; l.ms += game.ms; l.best = least(l.best, game.ms); }
    if (prompt) v.days = v.days.concat(game.daily).sort().slice(-DAYS);
    if (!again && game.daily && game.print) v.prints[game.daily] = { s: game.print, level: game.level, ms: game.ms, at: Date.now() };
    v.recent = [{ p: game.p, level: game.level, ms: game.ms, hints: game.hints, checks: count(game.checks), applied: game.applied,
                  slips: game.slips, at: Date.now(), daily: game.daily || '', log: game.log || null }]
      .concat(v.recent.filter(g => g.p !== game.p)).slice(0, RECENT);
    store(v);
    const r = record();
    return { game, again, fair, prompt, before, level: r.levels[game.level],
             best: fair && (!before.best || game.ms < before.best), run: run(r) };
  }

  /* What you have needed help with, technique by technique: `asked` is a puzzle
     in which the coach named it for you, `missed` is a round of Name it you got
     wrong, and `alone` is a puzzle that needed it, or a round, done without. */
  function helped(kind, ids) {
    if (!HELP.includes(kind) || !ids.length) return;
    const v = kept(), h = mine(v).help;
    ids.filter(isTech).forEach(id => {
      const x = own(h, id) ? h[id] : (h[id] = { asked: 0, missed: 0, alone: 0 });
      x[kind]++;
    });
    store(v);
  }
  /* A figure on the Practise page, said yes or no to. Counted apart from `help`:
     there are ten to a round, and half of them would be right by guessing. */
  function spotted(id, right) {
    if (!isTech(id)) return;
    const v = kept(), s = mine(v).seen, x = own(s, id) ? s[id] : (s[id] = { n: 0, right: 0 });
    x.n++;
    if (right) x.right++;
    store(v);
  }
  /* The ones that have come up, the most helped first. A pattern also counts as
     one you need help with when you miss more than one in four of its figures,
     once there have been enough of them to say so. */
  const ENOUGH = 8;
  function weak(r) {
    r = r || record();
    return [...new Set(Object.keys(r.help).concat(Object.keys(r.seen)))].map(id => {
      const h = own(r.help, id) ? r.help[id] : { asked: 0, missed: 0, alone: 0 }, s = own(r.seen, id) ? r.seen[id] : { n: 0, right: 0 };
      const shaky = s.n >= ENOUGH && (s.n - s.right) * 4 > s.n;
      return { id, help: h.asked + h.missed, alone: h.alone, n: s.n, right: s.right, shaky };
    }).filter(x => x.help || x.shaky)
      .sort((a, b) => (b.help + b.shaky * 2) - (a.help + a.shaky * 2) || a.alone - b.alone);
  }
  /* Not simply gone: another copy would bring it straight back. */
  function clear() { write(RECORD, { v: 2, since: Date.now() }); }
  /* Whether that day's puzzle has been finished, on the day or since. */
  const done = (r, key) => own(r.prints, key) || r.days.includes(key);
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
    LEVELS, nameOf, read, write, make, take, fill, hold, today, makeToday, makeDay, levelOf, FIRST, dateOf, keyOf, dayBefore,
    record, done, add, clear, run, clock, helped, spotted, weak, kept, store, thin, mergeRecord, tidyRecord, count, own, random, RECORD
  };
})(typeof window !== 'undefined' ? window : globalThis);
