/* core.js — grid model, units, peers, candidate maths, solver. */
(function (root) {
  'use strict';

  const ROWS = [], COLS = [], BOXES = [];
  for (let r = 0; r < 9; r++) { const u = []; for (let c = 0; c < 9; c++) u.push(r * 9 + c); ROWS.push(u); }
  for (let c = 0; c < 9; c++) { const u = []; for (let r = 0; r < 9; r++) u.push(r * 9 + c); COLS.push(u); }
  for (let br = 0; br < 3; br++) for (let bc = 0; bc < 3; bc++) {
    const u = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) u.push((br * 3 + r) * 9 + bc * 3 + c);
    BOXES.push(u);
  }
  const UNITS = ROWS.concat(COLS, BOXES);

  const PEERS = [];
  for (let i = 0; i < 81; i++) PEERS.push(new Set());
  UNITS.forEach(u => u.forEach(a => u.forEach(b => { if (a !== b) PEERS[a].add(b); })));

  const rowOf = i => (i / 9) | 0;
  const colOf = i => i % 9;
  const boxOf = i => (((i / 9) | 0) / 3 | 0) * 3 + ((i % 9) / 3 | 0);
  const cellName = i => 'r' + (rowOf(i) + 1) + 'c' + (colOf(i) + 1);
  const unitName = u => {
    if (u === null || u === undefined) return '';
    const rows = new Set(u.map(rowOf)), cols = new Set(u.map(colOf)), boxes = new Set(u.map(boxOf));
    if (rows.size === 1) return 'row ' + (rowOf(u[0]) + 1);
    if (cols.size === 1) return 'column ' + (colOf(u[0]) + 1);
    if (boxes.size === 1) return 'box ' + (boxOf(u[0]) + 1);
    return '';
  };

  function parse(str) {
    const g = [];
    for (let i = 0; i < 81; i++) {
      const ch = str[i];
      g.push(ch === '.' || ch === '0' ? 0 : +ch);
    }
    return g;
  }

  /* Candidates implied purely by placed digits — what Autofill would produce. */
  function baseCandidates(grid) {
    const cand = [];
    for (let i = 0; i < 81; i++) {
      if (grid[i]) { cand.push(new Set()); continue; }
      const s = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      PEERS[i].forEach(p => { if (grid[p]) s.delete(grid[p]); });
      cand.push(s);
    }
    return cand;
  }

  /* Which square stops `i` being a `d`: the peer already holding it, or -1 if
     nothing on the board does. */
  function seenAt(grid, i, d) {
    for (const p of PEERS[i]) if (grid[p] === d) return p;
    return -1;
  }

  /* ---------------- a digit, and the notes under it ----------------
     A digit going in covers notes: all of them in its own square, and that digit
     in every square that can see it. They are covered, not thrown away. They used
     to be, and a slip put right a second later had still cost the squares round it
     a note each, often the true one, with nothing on the board to say so.

     So a digit that comes out, or has another written over it, puts back what it
     covered and nothing else. A note you rubbed out yourself was never under it.

     A board here is anything with `grid`, `notes` and `under`, and on the Play page
     `off` and `hi` as well. What is under a square is the digit of each note, with
     10 added if it was crossed off and 20 if it was highlighted. */
  function tuck(b, i, d) {
    if (!b.notes[i].delete(d)) return false;
    const off = !!b.off && b.off[i].delete(d), hi = !!b.hi && b.hi[i].delete(d);
    [0, 10, 20, 30].forEach(k => b.under[i].delete(d + k));
    b.under[i].add(d + (off ? 10 : 0) + (hi ? 20 : 0));
    return true;
  }
  /* Whatever is under an empty square that no digit rules out any more. */
  function surface(b, i) {
    if (b.grid[i]) return;
    [...b.under[i]].forEach(n => {
      const d = n % 10, was = Math.floor(n / 10);
      if (seenAt(b.grid, i, d) >= 0) return;
      b.under[i].delete(n);
      if (b.notes[i].has(d)) return;
      b.notes[i].add(d);
      if (was & 1) b.off[i].add(d);
      if (was & 2) b.hi[i].add(d);
    });
  }
  /* Write d in square i. `round` is whether it comes off the squares round it as
     well as covering its own. Returns the ones it came off. */
  function cover(b, i, d, round) {
    if (b.grid[i]) uncover(b, i);
    [...b.notes[i]].forEach(n => tuck(b, i, n));
    b.grid[i] = d;
    return round ? [...PEERS[i]].filter(p => tuck(b, p, d)) : [];
  }
  function uncover(b, i) {
    b.grid[i] = 0;
    surface(b, i);
    PEERS[i].forEach(p => surface(b, p));
  }
  /* What must be under a board whose notes came from somewhere that didn't say:
     every note the printed digits allow, that isn't showing, and that a digit
     written since rules out. */
  function buried(given, grid, notes) {
    return baseCandidates(given).map((s, i) => new Set(given[i] ? [] :
      [...s].filter(d => grid[i] || (!notes[i].has(d) && seenAt(grid, i, d) >= 0))));
  }

  /* Backtracking solver. limit=2 lets us test uniqueness.

     Always the first empty square with the fewest digits that fit, tried in
     ascending order — so the solutions come out in a fixed order and a
     uniqueness test is the same test every time. The bookkeeping is three
     rows of bitmasks, one bit per digit, rather than a Set per square: the
     maker in gen.js runs this eighty-one times per puzzle and the importer a
     few hundred times per refusal, and the masks made it twenty times faster
     without changing what it finds.

     `budget` is for a grid somebody typed: a { left: n } of squares it may try,
     shared between calls if the same one is passed again. A printed puzzle uses
     a few thousand at the very worst; a handful of scattered wrong digits can
     ask for a hundred million. Run out and it stops with left at 0, and the
     solutions found so far are then only that, not a count. */
  const ROW_OF = [], COL_OF = [], BOX_OF = [];
  for (let i = 0; i < 81; i++) { ROW_OF.push(rowOf(i)); COL_OF.push(colOf(i)); BOX_OF.push(boxOf(i)); }
  const BITS = [];
  for (let m = 0; m < 1024; m++) { let n = 0, x = m; while (x) { n += x & 1; x >>= 1; } BITS.push(n); }
  const ALL = 0b1111111110;
  function solve(grid, limit, budget) {
    limit = limit || 1;
    const g = grid.slice();
    const found = [];
    const rows = new Array(9).fill(0), cols = new Array(9).fill(0), boxes = new Array(9).fill(0);
    for (let i = 0; i < 81; i++) if (g[i]) {
      const bit = 1 << g[i];
      rows[ROW_OF[i]] |= bit; cols[COL_OF[i]] |= bit; boxes[BOX_OF[i]] |= bit;
    }
    function rec() {
      if (budget && --budget.left <= 0) { budget.left = 0; return true; }
      let best = -1, bestMask = 0, bestN = 10;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const m = ALL & ~(rows[ROW_OF[i]] | cols[COL_OF[i]] | boxes[BOX_OF[i]]);
        if (!m) return false;
        const n = BITS[m];
        if (n < bestN) { best = i; bestMask = m; bestN = n; if (n === 1) break; }
      }
      if (best === -1) { found.push(g.slice()); return found.length >= limit; }
      const r = ROW_OF[best], c = COL_OF[best], b = BOX_OF[best];
      for (let d = 1; d <= 9; d++) {
        const bit = 1 << d;
        if (!(bestMask & bit)) continue;
        g[best] = d; rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        const enough = rec();
        g[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
        if (enough) return true;
      }
      return false;
    }
    rec();
    return found;
  }

  /* What a square says out loud. Its nine note slots are all in the page all
     the time, so read as text every square is "1 2 3 4 5 6 7 8 9". */
  function squareLabel(i, digit, notes, more) {
    return 'Row ' + (rowOf(i) + 1) + ', column ' + (colOf(i) + 1) + ': ' +
      (digit || (notes.length ? 'empty, notes ' + notes.join(' ') : 'empty')) + (more ? ', ' + more : '');
  }
  function relabel(el, text) {
    if (el.getAttribute('aria-label') !== text) el.setAttribute('aria-label', text);
  }

  /* The nine rows a grid has to have to be read as one. They are only there to
     be announced: .sqrow is display:contents, so the squares are still the
     board's own grid items. */
  function rowsIn(board) {
    const out = [];
    for (let r = 0; r < 9; r++) {
      const el = document.createElement('div');
      el.className = 'sqrow';
      el.setAttribute('role', 'row');
      board.appendChild(el);
      out.push(el);
    }
    return out;
  }

  /* The square an arrow key goes to: one over, and stopping at the edge rather
     than coming round onto the next row. With nowhere to start from, it is the
     corner the arrow leads away from. null for any other key. */
  const ARROWS = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
  function step(at, key) {
    const m = ARROWS[key];
    if (!m) return null;
    if (at === null || at === undefined) return m > 0 ? 0 : 80;
    if ((m === -1 && colOf(at) === 0) || (m === 1 && colOf(at) === 8)) return at;
    const to = at + m;
    return to < 0 || to > 80 ? at : to;
  }

  /* The geometry overlay: a technique's `lines` — [[a, b, style], ...] over
     cell indexes, style 'lead' (solid) or 'cross' (dotted) — drawn into an SVG
     with a 9x9 viewBox. The trainer and the check board both draw with this,
     so a skyscraper is the same picture on either.

     Four of them that are the sides of a rectangle are drawn as one: a frame
     round the outside of its corner squares, which crosses no digit. That is an
     X-Wing and a unique rectangle. mini.py does the same.

     Otherwise, colour first, because it is the rule the generated pages share (mini.py,
     which draws every figure the site does not draw live — change one, change
     the other). Every solid segment is a pair, or a strong link, and gets its
     own ink in drawing order, cycling through the six --link-* colours. A
     dotted segment is a crossing line, and a crossing line joins two pairs —
     so it is drawn in two halves, each in the ink of the pair at its own end,
     meeting in the middle. A dotted segment touching one solid takes that
     ink whole; touching none, the first ink.

     A connector runs through the centre of every square between its ends,
     which is exactly where the 4, 5 and 6 notes sit — so both how it is
     drawn and where it stops are about staying out of the digits' way.

     How: two strokes, a pale casing first and the ink over it, so the line
     has an edge wherever it crosses something. Both classes carry `cross`
     on a dotted link so the casing is dotted to match — see .geo2 line.case
     in the stylesheet.

     Where: a free end stops short of the centre it points at. Drawn the
     whole way, the cap landed on the middle note of a pattern square — the
     digit the line exists to talk about — and buried it. An end another
     segment also lands on is drawn full length instead, because that
     junction IS the geometry: a swordfish whose corners do not meet is six
     loose lines. The midpoint where two halves of a dotted line meet is never
     inset: it is the middle of a line, not an end. */
  const PALETTE = 6;
  function lineColours(lines) {
    const solid = [];
    lines.forEach((l, k) => { if (l[2] !== 'cross') solid.push(k); });
    const own = new Map(solid.map((k, n) => [k, n % PALETTE]));
    const at = new Map();
    solid.forEach(k => {
      if (!at.has(lines[k][0])) at.set(lines[k][0], own.get(k));
      if (!at.has(lines[k][1])) at.set(lines[k][1], own.get(k));
    });
    return lines.map(([a, b], k) => {
      if (own.has(k)) return [own.get(k), own.get(k)];
      let ca = at.get(a), cb = at.get(b);
      if (ca === undefined && cb === undefined) ca = cb = 0;
      if (ca === undefined) ca = cb;
      if (cb === undefined) cb = ca;
      return [ca, cb];
    });
  }

  /* The top left and bottom right of the rectangle these four are the sides of. */
  function rectangle(lines) {
    if (lines.length !== 4) return null;
    const ends = new Map();
    for (const [a, b] of lines) {
      if (a === b || (rowOf(a) !== rowOf(b) && colOf(a) !== colOf(b))) return null;
      ends.set(a, (ends.get(a) || 0) + 1);
      ends.set(b, (ends.get(b) || 0) + 1);
    }
    const all = [...ends.keys()].sort((a, b) => a - b);
    return all.length === 4 && [...ends.values()].every(n => n === 2) &&
      new Set(all.map(rowOf)).size === 2 && new Set(all.map(colOf)).size === 2 ? [all[0], all[3]] : null;
  }

  /* What a move did to a board, for both of them, worked out by comparing the last
     drawing with this one: nothing that makes a move plays an animation, so a digit lands
     the same way whoever wrote it and Undo needs no code of its own. A drawing is its
     grid, notes, off, hi, wrong, focus, twos and solo, as far as the board has them. `at` is
     the beat each new digit lands on, and `put(el, effect, beat)` takes what there is to play.

     Everything here has its opposite, and past a couple of dozen of anything it is no
     longer something you watch happen a piece at a time: then a square's notes go together.

     A note fades because it is marked, and what isn't marked changes at once. So lighting a
     digit marks its own notes, and the coach setting the rest of a board back marks all of
     them. Never the board itself: a mark on that is a new look to work out for every one of
     the thousand things on it, twice over, and cost more than all the fading does. */
  /* A board is drawn again on every tap, and most of it is as it was. Text put back the same is still new text to a
     browser, which laid all 81 squares out again for it: more than everything else a press costs. */
  function wear(el, cls) { if (el.className !== cls) el.className = cls; }
  function write(val, v) {
    const text = v ? String(v) : '', shown = v ? '' : 'none';
    if (val.textContent !== text) val.textContent = text;
    if (val.style.display !== shown) val.style.display = shown;
  }
  const apart = (a, b) => Math.max(Math.abs(rowOf(a) - rowOf(b)), Math.abs(colOf(a) - colOf(b)));
  function changed(was, now, cells, at, put) {
    const has = (all, i, d) => !!all && all[i].has(d), note = (i, d) => cells[i].notes[d - 1];
    const filled = [...at.keys()], few = (list, most, fn) => {
      if (list.length <= most) list.forEach(fn);
      else new Set(list.map(x => (x[0] || x).parentElement)).forEach(el => put(el, 'wash', 0));
    };
    const lights = d => d && was.focus !== now.focus && (d === was.focus || d === now.focus);
    const all = was.solo !== now.solo, quiet = !was.focus !== !now.focus || was.twos !== now.twos;
    const washed = new Map(), lit = [], unlit = [], crossed = [], cleared = [];
    for (let i = 0; i < 81; i++) {
      if (was.grid[i] && !now.grid[i]) {
        const v = cells[i].val;
        v.dataset.was = was.grid[i];
        v.toggleAttribute('data-bad', !!(was.wrong && was.wrong[i]));
        v.toggleAttribute('data-hit', was.grid[i] === was.focus);
        put(v, 'lift', 0);
      }
      if (now.grid[i]) { if (lights(now.grid[i]) && !at.has(i)) put(cells[i].val, 'wash'); continue; }
      for (let d = 1; d <= 9; d++) {
        const had = was.notes[i].has(d), on = now.notes[i].has(d);
        if (had !== on) {
          /* One that a digit took goes as the news of it gets there. */
          const by = on ? undefined : filled.find(c => now.grid[c] === d && PEERS[c].has(i));
          washed.set(note(i, d), by === undefined ? 0 : at.get(by) + apart(by, i));
        }
        if (!on) continue;
        if (had && (all || lights(d) || (quiet && has(now.hi, i, d)))) put(note(i, d), 'wash');
        if (has(now.hi, i, d) !== has(was.hi, i, d)) (has(now.hi, i, d) ? lit : unlit).push(note(i, d));
        if (has(now.off, i, d) !== has(was.off, i, d)) (has(now.off, i, d) ? crossed : cleared).push(note(i, d));
      }
    }
    few([...washed], 40, ([el, i]) => put(el, 'wash', i));
    few(unlit, 24, el => put(el, 'wash', 0));
    few(lit, 24, el => put(el, 'light', 0));
    few(cleared, 24, el => put(el, 'unstrike', 0));
    few(crossed, 24, (el, k) => put(el, 'strike', k * Math.min(2, 18 / crossed.length)));
  }

  /* The boards call this every time they redraw, which is every tap, so lines
     that are already up are left alone. `beats` is given only when they are to
     be drawn in front of you: motion.js's word on when each one starts, and
     which end it starts from. */
  function drawGeo(svg, lines, beats) {
    const key = lines && lines.length ? JSON.stringify(lines) : '';
    if (key === (svg.dataset.drawn || '') && !(beats && beats.length)) return;
    const motion = root.SudokuMotion, clear = () => { svg.innerHTML = ''; };
    svg.dataset.drawn = key;
    if (svg.parentElement) svg.parentElement.classList.toggle('lined', !!key);
    if (!key) { if (motion) motion.out(svg, clear); else clear(); return; }
    /* Only what was marked: ending everything makes the browser settle there and then, on squares
       that have their new colours and haven't been told yet which beat to change on. */
    if (motion) motion.finish(svg, true);
    clear();
    const box = rectangle(lines);
    if (box) {
      const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      r.setAttribute('class', 'frame');
      r.setAttribute('x', colOf(box[0]) - 0.035); r.setAttribute('y', rowOf(box[0]) - 0.035);
      r.setAttribute('width', colOf(box[1]) - colOf(box[0]) + 1.07);
      r.setAttribute('height', rowOf(box[1]) - rowOf(box[0]) + 1.07);
      r.setAttribute('rx', 0.3); r.setAttribute('pathLength', 1);
      svg.appendChild(r);
      if (motion && beats && beats[0]) motion.play(r, 'draw', beats[0].i);
      return;
    }
    const ends = new Map();
    lines.forEach(([a, b]) => {
      ends.set(a, (ends.get(a) || 0) + 1);
      ends.set(b, (ends.get(b) || 0) + 1);
    });
    const inks = lineColours(lines);
    lines.forEach(([a, b, style], k) => {
      const dotted = style === 'cross';
      let x1 = colOf(a) + 0.5, y1 = rowOf(a) + 0.5,
          x2 = colOf(b) + 0.5, y2 = rowOf(b) + 0.5;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      /* .42 of a cell clears the outer column of pencil marks — the 3/6/9
         or 1/4/7 stack — which is as far in as an end ever needs to sit. A
         segment between neighbouring squares cannot afford that twice, and
         keeps whatever is left over .4. */
      const inset = Math.min(0.42, (len - 0.4) / 2);
      if (inset > 0) {
        const ux = (x2 - x1) / len * inset, uy = (y2 - y1) / len * inset;
        if (ends.get(a) === 1) { x1 += ux; y1 += uy; }
        if (ends.get(b) === 1) { x2 -= ux; y2 -= uy; }
      }
      const [ca, cb] = inks[k];
      /* Each half starts at its own end, so the dots set out from each pair
         and meet in the middle rather than running through it. */
      const parts = ca === cb
        ? [[x1, y1, x2, y2, ca]]
        : [[x1, y1, (x1 + x2) / 2, (y1 + y2) / 2, ca], [x2, y2, (x1 + x2) / 2, (y1 + y2) / 2, cb]];
      /* Casings before inks, so the second half's casing cannot paint over
         the first half's ink where they meet. */
      [true, false].forEach(casing => parts.forEach(([px1, py1, px2, py2, ink]) => {
        const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        l.setAttribute('x1', px1); l.setAttribute('y1', py1);
        l.setAttribute('x2', px2); l.setAttribute('y2', py2);
        l.setAttribute('class', casing
          ? 'case' + (dotted ? ' cross' : '')
          : (dotted ? 'cross ' : '') + 'c' + ink);
        /* One dash is the whole line, whatever its length: what the drawing
           effect counts in. Not on a dotted one, whose dots are in squares. */
        if (!dotted) l.setAttribute('pathLength', 1);
        svg.appendChild(l);
        if (motion && beats && beats[k]) {
          motion.play(l, 'draw', beats[k].i);
          if (beats[k].back) l.style.setProperty('--dash', -1.02);
        }
      }));
    });
  }

  /* ---------------- picking squares ----------------
     How a press on a board becomes a selection, for both boards:

       tap a square        that one, and only that one; with `adding` on, or
                           Shift or Ctrl held, that one as well
       tap a selected one  takes it off, and leaves any others
       drag                every empty square you cross. One with a digit in it
                           is passed over, the one you started on as well: a
                           drag is for marking, and only a tap means a digit.
                           Starting on one that is already selected carries on
                           from the ones you have
       tap anywhere else   lets go of them all

     A finger drags too, so one finger on the board cannot scroll the page:
     .board says so with touch-action, which is read when the finger lands, so
     asking for it from here would be too late. Two fingers still zoom.

     `on` is { now() the squares selected, adding(), full(i), tap(i, add), drag(list),
     hold() anything to put back, back(held), letGo() }. */
  function picking(board, on) {
    let press = null, dragged = false;

    /* The square at a point on the screen, or -1. Only its middle counts: a
       diagonal goes through the corner where four squares meet, and picking up
       the two it only brushes is never what was meant. */
    function squareAt(x, y) {
      const r = board.getBoundingClientRect(), w = board.clientWidth / 9;
      const c = (x - r.left - board.clientLeft) / w, v = (y - r.top - board.clientTop) / w;
      const col = Math.floor(c), row = Math.floor(v);
      if (col < 0 || row < 0 || col > 8 || row > 8) return -1;
      return Math.max(Math.abs(c - col - 0.5), Math.abs(v - row - 0.5)) <= 0.4 ? row * 9 + col : -1;
    }

    board.addEventListener('pointerdown', e => {
      const sq = e.target.closest('.sq');
      if (!sq || e.button > 0) return;
      /* A second finger is a zoom, and the first was the start of it. */
      if (press && press.id !== e.pointerId && e.pointerType === 'touch') { undo(); return; }
      const i = +sq.dataset.i, was = on.now().slice();
      press = {
        i, was, id: e.pointerId, x: e.clientX, y: e.clientY, list: null, held: on.hold(),
        add: on.adding() || e.shiftKey || e.ctrlKey || e.metaKey, on: was.indexOf(i) >= 0
      };
      dragged = false;
      /* Taking one off waits for the finger to lift: until then it may be the
         start of a drag that carries on from it. */
      if (!press.on) on.tap(i, press.add);
    });

    window.addEventListener('pointermove', e => {
      if (!press || e.pointerId !== press.id) return;
      if (e.pointerType === 'mouse' && !e.buttons) { press = null; return; }
      const dx = e.clientX - press.x, dy = e.clientY - press.y;
      /* A quick finger jumps squares between one event and the next, so the
         line between the two is walked rather than its ends looked at. */
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (board.clientWidth / 45)));
      let grew = false;
      for (let k = 1; k <= n; k++) {
        const i = squareAt(press.x + dx * k / n, press.y + dy * k / n);
        if (i < 0 || (!press.list && i === press.i)) continue;
        if (!press.list) {
          press.list = (press.add || press.on ? press.was : []).filter(j => j !== press.i);
          if (!on.full(press.i)) press.list.push(press.i);
          grew = true;
        }
        if (press.list.indexOf(i) < 0 && !on.full(i)) { press.list.push(i); grew = true; }
      }
      press.x = e.clientX; press.y = e.clientY;
      if (press.list) dragged = true;
      if (grew) on.drag(press.list.slice(), press.held);
    });

    window.addEventListener('pointerup', e => {
      if (!press || e.pointerId !== press.id) return;
      const p = press;
      press = null;
      if (p.on && !p.list) on.tap(p.i, true);
    });

    /* The browser took the press for something of its own. */
    function undo() {
      const p = press;
      press = null; dragged = false;
      if (p) on.back(p.held);
    }
    window.addEventListener('pointercancel', e => { if (press && e.pointerId === press.id) undo(); });

    /* A drag must not finish as a click on whatever it ended over. */
    board.addEventListener('click', e => {
      if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; }
    }, true);

    /* Anywhere else. The pads keep the selection, gaps and all, because a thumb
       that just misses a key was not asking to start again; so does anything
       that can be pressed, and a report, which is about the squares selected.
       `.sq` and not `.board`: a phone gives a touch in the page's thin margin
       to the board beside it, and that is still a touch that missed the squares.
       Told by the lift rather than the touch, and only if it stayed put, so
       that scrolling the page or selecting its text is not letting go. */
    const KEEPS = '.sq,.cover,.padrow,.report,button,a,input,select,textarea,label,summary,dialog';
    let away = null;
    document.addEventListener('pointerdown', e => {
      away = e.button > 0 || !e.target.closest || e.target.closest(KEEPS)
        ? null : { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    document.addEventListener('pointerup', e => {
      const a = away;
      away = null;
      if (a && a.id === e.pointerId && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 10) on.letGo();
    });
    document.addEventListener('pointercancel', () => { away = null; });
  }

  /* ---------------- one answer out of several readings ----------------
     The same squares can often be read more than one way: they share a 2 and a 5,
     or either pair of lines could be the base. audit(), in techniques.js and
     master.js, reads them once for each and keeps the best, because "no" is only
     true when every reading fails. It used to stop at the first, so a pointing pair
     on 5 was refused for what its 2s did.

     read(choose) goes through the squares once. Where there is a choice it calls
     choose(options), with a function that lists them, and is handed a different one
     on each pass. A yes beats a maybe and a maybe beats a no; between two alike, one
     that deletes something, and then the first. */
  function bestReading(read) {
    const WORTH = { yes: 4, maybe: 2 }, trail = [];
    let best = null, top = -1;
    for (let n = 0; n < 500 && top < 5; n++) {
      let depth = 0;
      const r = read(options => {
        if (depth === trail.length) trail.push({ list: options(), at: 0 });
        const t = trail[depth++];
        return t.list[t.at];
      });
      const worth = WORTH[r.verdict] || 0, score = worth && r.kills.length + r.zone.length ? worth + 1 : worth;
      if (score > top) { best = r; top = score; }
      while (trail.length && trail[trail.length - 1].at + 1 >= trail[trail.length - 1].list.length) trail.pop();
      if (!trail.length) break;
      trail[trail.length - 1].at++;
    }
    return best;
  }

  root.SudokuCore = {
    ROWS, COLS, BOXES, UNITS, PEERS,
    rowOf, colOf, boxOf, cellName, unitName,
    parse, baseCandidates, seenAt, solve, step, cover, uncover, buried,
    squareLabel, relabel, rowsIn,
    lineColours, rectangle, wear, write, changed, drawGeo, picking, bestReading
  };
})(typeof window !== 'undefined' ? window : globalThis);
