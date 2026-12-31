/* keep.js — everything this browser remembers about you, as one thing.

   The record, the puzzles you are part of the way through, the ones you brought
   in and the lessons you had open are each kept under a key of their own. This
   file gathers them into one parcel, puts two parcels together, and lays one
   out again. A saved copy is a parcel in a file, and sync.js keeps one where your
   other devices can reach it.

   Putting two together never loses a game and never counts one twice, whichever
   way round it is done and however often. That is what lets you restore last
   month's backup over today's record and get both.

   It doesn't touch the page. The settings travel in a backup but are laid out
   only where there are none: a phone and a desk can want different ones. */
(function (root) {
  'use strict';
  const C = root.SudokuCore, I = root.SudokuImport, Ga = root.SudokuGame, Re = root.SudokuReplay;
  const POSITION = 'ast:position', SHELF = 'ast:shelf', IMPORTS = 'ast:imports', GONE = 'ast:gone',
        READ = 'ast:read', SETTINGS = 'ast:settings', TIER = 'ast-tier', THEME = 'ast:theme';
  const ROOM = 6;                           // puzzles on the shelf
  const KINDS = 8, LET_GO = 80;             // and in a parcel, imports and what has gone
  const { read, write, count, own } = Ga;

  /* ---------------- a puzzle part of the way through ----------------
     One as it comes back out of storage, or nothing if it isn't one. */
  function revive(v) {
    try {
      const puzzle = v && I.tidy(v.puzzle), is81 = a => Array.isArray(a) && a.length === 81;
      if (!puzzle || !is81(v.grid) || !is81(v.notes)) return null;
      const digit = d => Number.isInteger(d) && d >= 1 && d <= 9;
      const layer = (a, ok) => (is81(a) ? a.map(x => (Array.isArray(x) ? x.filter(ok || digit) : [])) : Array.from({ length: 81 }, () => []));
      /* Notes with a digit over them carry a mark of their own: see core.js. */
      const covered = n => Number.isInteger(n) && n > 0 && n < 40 && n % 10 > 0;
      const from = v.from && is81(v.from.grid) && is81(v.from.notes) ? v.from : null;
      const given = C.parse(puzzle.p), t = v.tally || {}, whole = n => Math.floor(count(n));
      /* How far each hint has been opened: play-coach.js. */
      const steps = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, n]) => /^\w+ [\d.]+ \d+$/.test(k) && Number.isInteger(n) && n > 0 && n < 7).slice(0, 400));
      /* The hint you were working from: follow.js. */
      const inHand = h => (h && /^\w+ [\d.]+ \d+$/.test(h.k) && Number.isInteger(h.level) && h.level > 0 && h.level < 7 && Array.isArray(h.takes)
        ? { k: h.k, level: h.level, quiet: h.quiet === true, takes: h.takes.filter(n => Number.isInteger(n) && n >= 0 && n < 729).slice(0, 81) } : null);
      return {
        puzzle, grid: v.grid.map((x, i) => given[i] || (digit(x) ? x : 0)),
        notes: layer(v.notes), off: layer(v.off), hi: layer(v.hi), under: is81(v.under) ? layer(v.under, covered) : null,
        drill: v.drill === true,
        from: from && { grid: from.grid.map((x, i) => given[i] || (digit(x) ? x : 0)), notes: layer(from.notes) },
        tally: { hints: whole(t.hints), checks: whole(t.checks), lost: Array.isArray(t.lost) ? t.lost.filter(i => Number.isInteger(i) && i >= 0 && i < 81) : [], applied: whole(t.applied), slips: whole(t.slips), begun: whole(t.begun), opened: steps(t.opened) },
        helped: Array.isArray(v.helped) ? v.helped.filter(x => typeof x === 'string').slice(0, 40) : [],
        hint: inHand(v.hint), log: Re.tidy(v.log), ms: count(v.ms), own: v.own === true, at: count(v.at)
      };
    } catch (e) { return null; }
  }
  /* Whether anything has been done to it. Only then is it worth keeping: not a
     drill, and not a puzzle as dealt. */
  function started(v) {
    if (!v || v.drill) return false;
    const given = C.parse(v.puzzle.p), base = v.own ? null : C.baseCandidates(given);
    return v.grid.some((x, i) => x !== given[i]) || v.off.some(x => x.length) || v.hi.some(x => x.length) ||
      v.notes.some((x, i) => !given[i] && x.length !== (base ? base[i].size : 0));
  }
  function shelf() {
    /* It held one, not a list, until there was a New game button to press. */
    const v = read(SHELF);
    return (Array.isArray(v) ? v : [v]).map(revive).filter(Boolean);
  }

  /* ---------------- let go of ----------------
     A puzzle you finished or threw away has to stay that way when another copy
     still has it, so what went and when is remembered too. */
  function gone() {
    const v = read(GONE), out = {};
    if (v && typeof v === 'object') {
      Object.keys(v).filter(k => /^[ig]:[0-9.]{81}$/.test(k) && count(v[k]))
        .sort((a, b) => v[b] - v[a] || (a < b ? -1 : 1)).slice(0, LET_GO).forEach(k => { out[k] = v[k]; });
    }
    return out;
  }
  function drop(kind, p) {
    const v = gone();
    v[kind + ':' + p] = Date.now();
    write(GONE, v);
  }

  /* ---------------- the parcel ---------------- */
  function gather() {
    const here = revive(read(POSITION));
    return {
      app: 'ast', v: 1, at: Date.now(),
      record: Ga.kept(),
      games: (started(here) ? [here] : []).concat(shelf()),
      imports: I.saved(), gone: gone(), read: read(READ) || {}
    };
  }
  /* One from somewhere else, made safe, or null if it isn't one. */
  function tidy(v) {
    if (!v || v.app !== 'ast' || v.v !== 1 || !v.record) return null;
    const list = a => (Array.isArray(a) ? a.slice(0, 40) : []);
    const g = v.gone && typeof v.gone === 'object' ? v.gone : {}, out = {};
    Object.keys(g).slice(0, 200).forEach(k => { if (/^[ig]:[0-9.]{81}$/.test(k) && count(g[k])) out[k] = g[k]; });
    const r = v.read && typeof v.read === 'object' ? v.read : {}, seen = {};
    ['advanced', 'master'].forEach(t => { if (typeof r[t] === 'string' && /^[\w-]{1,40}$/.test(r[t])) seen[t] = r[t]; });
    return {
      app: 'ast', v: 1, at: count(v.at), record: Ga.tidyRecord(v.record),
      games: list(v.games).map(revive).filter(x => x && started(x)),
      imports: list(v.imports).map(I.tidy).filter(Boolean), gone: out, read: seen
    };
  }
  function merge(a, b) {
    const out = { app: 'ast', v: 1, at: Math.max(a.at, b.at), record: Ga.mergeRecord(a.record, b.record), gone: {} };
    const went = {};
    [a, b].forEach(x => Object.keys(x.gone).forEach(k => {
      went[k] = Math.max(x.gone[k], own(went, k) ? went[k] : 0);
    }));
    Object.keys(went).sort((x, y) => went[y] - went[x] || (x < y ? -1 : 1)).slice(0, LET_GO).forEach(k => { out.gone[k] = went[k]; });
    const over = (k, at) => own(out.gone, k) && out.gone[k] >= at;
    /* The one touched last, of two copies of the same puzzle. If that is no
       help, the one with more time on it, and then either, so long as it is the
       same one whichever way round they came. */
    const later = (x, y, at) => at(x) - at(y) || count(x.ms) - count(y.ms) || (plain(x) > plain(y) ? 1 : -1);
    const newest = (lists, key, at) => {
      const by = new Map();
      [].concat(...lists).forEach(x => {
        const had = by.get(key(x));
        if (!had || later(x, had, at) > 0) by.set(key(x), x);
      });
      return [...by.values()].sort((x, y) => at(y) - at(x) || (key(x) < key(y) ? -1 : 1));
    };
    out.games = newest([a.games, b.games], x => x.puzzle.p, x => x.at).filter(x => !over('g:' + x.puzzle.p, x.at));
    out.imports = newest([a.imports, b.imports], x => x.p, x => count(x.imported)).filter(x => !over('i:' + x.p, count(x.imported))).slice(0, KINDS);
    out.read = Object.assign({}, b.read, a.read);
    return out;
  }

  /* As text that is the same for two things that say the same, whatever order
     their parts are in. */
  function plain(v) {
    if (Array.isArray(v)) return '[' + v.map(plain).join() + ']';
    if (!v || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + plain(v[k])).join() + '}';
  }

  /* Lay a parcel out here, on top of what there is. The board in front of you is
     not touched: a newer copy of the puzzle on it comes back as `here`, for the
     page to decide about, and everything else goes on the shelf.

     Clearing the record beats whatever was counted before it, but not here. The
     copy was asked for by name, so it counts even against a record cleared since,
     and a clearing in its own past doesn't empty the record it is added to. */
  function lay(v) {
    const was = gather();
    v.record.since = was.record.since;
    return spread(was, merge(was, v));
  }
  /* `at` is when the puzzle on the board was last touched, if that isn't to be believed. */
  function spread(was, all, at) {
    const on = revive(read(POSITION)), begun = started(on);
    /* Not a drill's, and not one that Name it has had put to one side: neither is the
       board you were playing, and its puzzle belongs on the shelf like any other. */
    const p = on && !on.drill && !shelf().some(x => x.puzzle.p === on.puzzle.p) && on.puzzle.p;
    const same = p && all.games.find(x => x.puzzle.p === p);
    Ga.store(all.record);
    const rest = all.games.filter(x => x.puzzle.p !== p).slice(0, ROOM);
    write(SHELF, rest.length ? rest : null);
    write(IMPORTS, all.imports);
    write(GONE, all.gone);
    write(READ, all.read);
    const n = r => Object.keys(r.parts).reduce((t, k) => t + Object.values(r.parts[k].levels).reduce((m, l) => m + l.n, 0), 0);
    const had = new Set(was.games.map(x => x.puzzle.p)), last = at === undefined ? on && on.at : at;
    return {
      here: same && (same.at > last || !begun) ? same : null,
      over: !!p && begun && !same && own(all.gone, 'g:' + p) && all.gone['g:' + p] >= last,
      ms: same && begun && same.at === on.at ? same.ms : 0,
      solved: n(all.record) - n(was.record),
      games: rest.filter(x => !had.has(x.puzzle.p)).length
    };
  }

  /* ---------------- the other devices ----------------
     The same with the parcel they all share, which sync.js fetches and sends. There a
     clearing is news like anything else, and the newest one wins. Only when a browser
     first joins (`join`) is it put aside, or a record that had been cleared would throw
     away whatever the new one brings.

     `early` is the puzzle on the board as it was when the page was opened. The answer
     takes a moment to come, and a digit put in meanwhile would make an old board look
     newer than the hour somebody has spent on it elsewhere since.

     `all` is the two together, for everybody, and `next` the puzzle that was the last
     thing done on any of them, where that wasn't here. `news` is whether anything kept
     here is different for it, and `send` whether anything there would be: in `file`, where
     that isn't all there was to look at. */
  const SHARED = 20;                        // unfinished puzzles in it
  const both = (a, b) => { const all = merge(a, b); all.games = all.games.slice(0, SHARED); return all; };
  /* What it says, whatever order that is in. When it was put together is nothing to go
     by, and which lesson is open is each device's own business. */
  const says = v => plain(Object.assign({}, v, { at: 0, read: 0 }));
  const text = v => says(both(v || gather(), v || gather()));
  function level(v, { join, early, file } = {}) {
    const was = gather(), on = revive(read(POSITION)), theirs = v || Object.assign({}, was, { games: [] });
    /* Before anything is put aside, or a browser whose own clearing was out of date would
       look as if it had nothing to learn, and lose its record to the newer one next time. */
    const sent = text(file || theirs), had = text(was);
    if (join) was.record.since = theirs.record.since = Math.max(was.record.since, theirs.record.since);
    let at;
    if (early && on && on.puzzle.p === early.p && on.at > early.at) {
      const mine = was.games.find(x => x.puzzle.p === early.p), x = theirs.games.find(g => g.puzzle.p === early.p);
      if ((x && x.at > early.at && x.at !== on.at) || (own(theirs.gone, 'g:' + early.p) && theirs.gone['g:' + early.p] > early.at)) {
        at = early.at;
        if (mine) mine.at = at;
      }
    }
    const all = both(was, theirs), now = says(all);
    const got = now !== had ? spread(was, all, at) : { here: null, over: false, ms: 0, solved: 0, games: 0 };
    const top = all.games[0], mine = top && was.games.find(x => x.puzzle.p === top.puzzle.p);
    const ended = Math.max(0, ...Object.keys(all.gone).filter(k => k[0] === 'g').map(k => all.gone[k]), ...all.record.recent.map(g => g.at));
    return Object.assign(got, {
      all, news: now !== had && text() !== had, send: !v || now !== sent,
      next: top && top.at > ended && !(mine && mine.at >= top.at) ? top.puzzle.p : ''
    });
  }
  /* Only what `there` hasn't got, which is small: the puzzle on the board, and one just
     finished. `key` is the same for two that say the same but for the clock. Nothing, if
     there is nothing. */
  function newer(there) {
    const v = gather(), had = new Map(there.games.map(g => [g.puzzle.p, g.at])), rest = x => plain([x.record, x.imports, x.gone]);
    v.games = v.games.filter(g => !(had.get(g.puzzle.p) >= g.at));
    if (!v.games.length && rest(v) === rest(there)) return null;
    const { days, prints, recent } = v.record;
    v.record = Object.assign({}, v.record, { days: days.slice(-5), recent: recent.slice(0, 2),
      prints: Object.fromEntries(Object.keys(prints).sort().slice(-5).map(k => [k, prints[k]])) });
    v.read = {};
    return { v, key: plain([v.games.map(g => [g.puzzle.p, g.at])]) + rest(v) };
  }
  /* The parcel as it is sent. */
  const wrap = v => Object.assign({}, v, { at: Date.now(), record: Ga.thin(v.record) });

  /* ---------------- a file ---------------- */
  function toFile() {
    const v = wrap(gather());
    v.settings = read(SETTINGS) || undefined;
    try { v.tier = root.localStorage.getItem(TIER) || undefined; v.theme = root.localStorage.getItem(THEME) || undefined; }
    catch (e) { /* left out */ }
    return JSON.stringify(v);
  }
  function fromFile(text) {
    let raw = null;
    try { raw = JSON.parse(text); } catch (e) { return null; }
    const v = tidy(raw);
    if (!v) return null;
    const got = lay(v);
    try {
      const L = root.localStorage;
      if (raw.settings && typeof raw.settings === 'object' && !L.getItem(SETTINGS)) write(SETTINGS, raw.settings);
      if (/^(advanced|master)$/.test(raw.tier) && !L.getItem(TIER)) L.setItem(TIER, raw.tier);
      if (/^(light|dark|auto|system)$/.test(raw.theme) && !L.getItem(THEME)) L.setItem(THEME, raw.theme);
    } catch (e) { /* the record is what matters */ }
    got.at = v.at;
    return got;
  }

  /* Ask the browser not to clear any of it to make room. Safari throws away
     what a site has kept after a week without a visit, unless the site is on
     the Home Screen, and nothing a page asks for changes that. */
  function hold() {
    try { if (root.navigator.storage && root.navigator.storage.persist) root.navigator.storage.persist().catch(() => {}); }
    catch (e) { /* it may be cleared, as it always could */ }
  }

  root.SudokuKeep = { ROOM, SHELF, revive, started, shelf, drop, gather, tidy, merge, lay, level, newer, wrap, toFile, fromFile, hold };
})(typeof window !== 'undefined' ? window : globalThis);
