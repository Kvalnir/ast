/* replay.js — a game as it was played, small enough to keep.

   A log is a list. The first item is [1] if the puzzle came without its notes
   and [0] if it came with them. Every one after that is a move:

     [seconds on the clock, who, change, change, ...]

   where who is 0 for you, 1 for the coach and 2 for a board that came in part
   way through, out of a screenshot. A change is one number: what
   happened, to which digit, in which square. What follows from a move is not
   written down. A digit going in takes that digit off the notes of every square
   that can see it, so only what differs from that is listed, and a whole game is
   two or three kilobytes.

   The board is compared with the last one written down, so nothing that makes a
   move has to know about any of this. Lists are never changed once made: Undo
   keeps the old one and simply goes back to it. */
(function (root) {
  'use strict';
  const C = root.SudokuCore;
  const WRITE = 0, RUB = 1, CROSS = 2, UNCROSS = 3, DROP = 4, NOTE = 5, SIZE = 729;
  const LONGEST = 1200;                     // moves; past this it stops keeping
  const code = (kind, i, d) => kind * SIZE + i * 9 + d - 1;
  const read = n => ({ kind: Math.floor(n / SIZE), i: Math.floor(n % SIZE / 9), d: n % 9 + 1 });
  const bit = d => 1 << d;
  const mask = s => { let m = 0; s.forEach(d => { m |= bit(d); }); return m; };
  const digits = m => { const a = []; for (let d = 1; d <= 9; d++) if (m & bit(d)) a.push(d); return a; };

  /* The board a puzzle starts from. */
  function start(p, own) {
    const grid = C.parse(p), base = own ? null : C.baseCandidates(grid);
    return { grid, notes: grid.map((v, i) => (v || own ? 0 : mask(base[i]))), off: new Array(81).fill(0) };
  }
  const look = (grid, notes, off) => ({
    grid: grid.slice(), notes: notes.map((s, i) => (grid[i] ? 0 : mask(s))), off: off.map((s, i) => (grid[i] ? 0 : mask(s)))
  });

  /* The board after a move. */
  function after(was, move) {
    const b = { grid: was.grid.slice(), notes: was.notes.slice(), off: was.off.slice() };
    move.slice(2).forEach(n => {
      const { kind, i, d } = read(n);
      if (kind === WRITE) {
        b.grid[i] = d; b.notes[i] = b.off[i] = 0;
        C.PEERS[i].forEach(x => { b.notes[x] &= ~bit(d); b.off[x] &= ~bit(d); });
      } else if (kind === RUB) b.grid[i] = 0;
      else if (kind === CROSS) { b.notes[i] |= bit(d); b.off[i] |= bit(d); }
      else if (kind === UNCROSS) b.off[i] &= ~bit(d);
      else if (kind === DROP) { b.notes[i] &= ~bit(d); b.off[i] &= ~bit(d); }
      else if (kind === NOTE) b.notes[i] |= bit(d);
    });
    return b;
  }

  /* What one move did, or null if nothing did. `first` is the squares it filled,
     in the order they were filled. */
  function move(was, now, secs, who, first) {
    const out = [Math.max(0, Math.round(secs)), who || 0], wrote = [];
    for (let i = 0; i < 81; i++) {
      if (now.grid[i] === was.grid[i]) continue;
      if (now.grid[i]) wrote.push(i); else out.push(code(RUB, i, was.grid[i]));
    }
    const at = i => { const k = (first || []).indexOf(i); return k < 0 ? 99 : k; };
    wrote.sort((a, b) => at(a) - at(b)).forEach(i => out.push(code(WRITE, i, now.grid[i])));
    const then = after(was, out);
    for (let i = 0; i < 81; i++) {
      if (now.grid[i] || (now.notes[i] === then.notes[i] && now.off[i] === then.off[i])) continue;
      digits(then.notes[i] & ~now.notes[i]).forEach(d => out.push(code(DROP, i, d)));
      digits(now.notes[i] & ~then.notes[i] & ~now.off[i]).forEach(d => out.push(code(NOTE, i, d)));
      digits(now.off[i] & ~then.off[i]).forEach(d => out.push(code(CROSS, i, d)));
      digits(then.off[i] & ~now.off[i] & now.notes[i]).forEach(d => out.push(code(UNCROSS, i, d)));
    }
    return out.length > 2 ? out : null;
  }

  /* A log out of storage, or null if it isn't one all the way through. */
  function tidy(log) {
    if (!Array.isArray(log) || !log.length || log.length > LONGEST + 1) return null;
    const whole = a => Array.isArray(a) && a.length && a.length < 1500 && a.every(n => Number.isInteger(n) && n >= 0);
    if (!log.every(whole)) return null;
    return log.slice(1).every(m => m.length > 2 && m[1] < 3 && m.slice(2).every(n => n < SIZE * 6)) ? log : null;
  }

  /* Every board of a game, the first and the one after each move. */
  function boards(p, log) {
    const all = [start(p, log[0][0] === 1)];
    log.slice(1).forEach(m => all.push(after(all[all.length - 1], m)));
    return all;
  }

  root.SudokuReplay = {
    start, look, after, move, tidy, boards, read, digits, LONGEST,
    WRITE, RUB, CROSS, UNCROSS, DROP, NOTE
  };
})(typeof window !== 'undefined' ? window : globalThis);
