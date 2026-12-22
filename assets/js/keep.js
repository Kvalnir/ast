/* keep.js — everything this browser remembers about you, as one thing.

   The record, the puzzles you are part of the way through, the ones you brought
   in and the lessons you had open are each kept under a key of their own. This
   file gathers them into one parcel, puts two parcels together, and lays one
   out again. A backup is a parcel in a file; keeping two devices the same
   (sync.js) is the same parcel going back and forth.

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
  const GAMES = 12, KINDS = 8, LET_GO = 80; // and in a parcel: games, imports, and what has gone
  const { read, write, count, own } = Ga;

  /* ---------------- a puzzle part of the way through ----------------
     One as it comes back out of storage, or nothing if it isn't one. */
  function revive(v) {
    try {
      const puzzle = v && I.tidy(v.puzzle), is81 = a => Array.isArray(a) && a.length === 81;
      if (!puzzle || !is81(v.grid) || !is81(v.notes)) return null;
      const digit = d => Number.isInteger(d) && d >= 1 && d <= 9;
      const layer = a => (is81(a) ? a.map(x => (Array.isArray(x) ? x.filter(digit) : [])) : Array.from({ length: 81 }, () => []));
      const given = C.parse(puzzle.p), t = v.tally || {}, whole = n => Math.floor(count(n));
      return {
        puzzle, grid: v.grid.map((x, i) => given[i] || (digit(x) ? x : 0)),
        notes: layer(v.notes), off: layer(v.off), hi: layer(v.hi), drill: v.drill === true,
        tally: { hints: whole(t.hints), applied: whole(t.applied), slips: whole(t.slips), begun: whole(t.begun) },
        helped: Array.isArray(v.helped) ? v.helped.filter(x => typeof x === 'string').slice(0, 40) : [],
        log: Re.tidy(v.log), ms: count(v.ms), own: v.own === true, at: count(v.at)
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
       same one whichever way round they came: two devices that settled it
       differently would hand it back and forth for ever. */
    const later = (x, y, at) => at(x) - at(y) || count(x.ms) - count(y.ms) || (plain(x) > plain(y) ? 1 : -1);
    const newest = (lists, key, at) => {
      const by = new Map();
      [].concat(...lists).forEach(x => {
        const had = by.get(key(x));
        if (!had || later(x, had, at) > 0) by.set(key(x), x);
      });
      return [...by.values()].sort((x, y) => at(y) - at(x) || (key(x) < key(y) ? -1 : 1));
    };
    out.games = newest([a.games, b.games], x => x.puzzle.p, x => x.at).filter(x => !over('g:' + x.puzzle.p, x.at)).slice(0, GAMES);
    out.imports = newest([a.imports, b.imports], x => x.p, x => count(x.imported)).filter(x => !over('i:' + x.p, count(x.imported))).slice(0, KINDS);
    out.read = Object.assign({}, b.read, a.read);
    return out;
  }

  /* Everything in it that matters, as text that is the same for two parcels
     that say the same thing. When it was packed doesn't, and nor does which lesson
     this device has open. */
  function plain(v) {
    if (Array.isArray(v)) return '[' + v.map(plain).join() + ']';
    if (!v || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + plain(v[k])).join() + '}';
  }
  const text = v => plain({ record: v.record, games: v.games, imports: v.imports, gone: v.gone });

  /* Lay a parcel out here, on top of what there is. The board in front of you is
     not touched: a newer copy of the puzzle on it comes back as `here`, for the
     page to decide about, and everything else goes on the shelf.

     Clearing the record beats whatever was counted before it. Not when the two
     have never met, because then it was some other record that was cleared:
     `since` is the date to go by for both. */
  function lay(v, since) {
    const was = gather();
    if (since !== undefined) v.record.since = was.record.since = since;
    const all = merge(was, v), on = revive(read(POSITION)), p = on && on.puzzle.p;
    const same = p && all.games.find(x => x.puzzle.p === p);
    write(Ga.RECORD, all.record);
    const rest = all.games.filter(x => x.puzzle.p !== p).slice(0, ROOM);
    write(SHELF, rest.length ? rest : null);
    write(IMPORTS, all.imports);
    write(GONE, all.gone);
    write(READ, all.read);
    const n = r => Object.keys(r.parts).reduce((t, k) => t + Object.values(r.parts[k].levels).reduce((m, l) => m + l.n, 0), 0);
    const had = new Map(was.games.map(x => [x.puzzle.p, x.at])), top = rest[0];
    return {
      here: same && same.at > on.at ? same : null,
      done: !!p && !same && started(on) && all.record.recent.some(g => g.p === p && g.at >= on.at),
      solved: n(all.record) - n(was.record),
      games: rest.filter(x => !had.has(x.puzzle.p)).length,
      newest: top && !(had.get(top.puzzle.p) >= top.at) ? top : null
    };
  }

  /* ---------------- a file ---------------- */
  function toFile() {
    const v = gather();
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
    /* Asked for by name, so it counts even against a record cleared since. */
    const got = lay(v, Ga.kept().since);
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

  root.SudokuKeep = { ROOM, SHELF, revive, started, shelf, drop, gather, tidy, merge, text, lay, toFile, fromFile, hold };
})(typeof window !== 'undefined' ? window : globalThis);
