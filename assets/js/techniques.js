/* techniques.js — detectors. Each returns findings shaped for the hint ladder:
   { id, name, family, rank, digits, cells, pivot, elims:[{cell,digit}],
     units:[cellArray], lines:[[a,b,style]], region, why }                */
(function (root) {
  'use strict';
  const C = root.SudokuCore;
  const { ROWS, COLS, BOXES, UNITS, PEERS, rowOf, colOf, boxOf, cellName, unitName } = C;

  const combos = (arr, k) => {
    const out = [];
    (function rec(start, cur) {
      if (cur.length === k) { out.push(cur.slice()); return; }
      for (let i = start; i < arr.length; i++) { cur.push(arr[i]); rec(i + 1, cur); cur.pop(); }
    })(0, []);
    return out;
  };
  const list = cells => cells.map(cellName).join(', ');
  /* For sentences: "a, b and c", and "an 8" but "a 6". */
  const sayList = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
  const aDigit = d => (String(d) === '8' ? 'an ' : 'a ') + d;
  /* Two marks are written smallest first, as they sit in the square. */
  const pair = (a, b) => (a < b ? a + '/' + b : b + '/' + a);

  /* Whether it takes all of them. Three squares on three digits with a pair among them
     are the pair, and what it leaves of the third. So nothing smaller may do it alone:
     no fewer of these sets with only as many things in them. Asked of a naked set's
     squares, a hidden set's digits and a fish's lines. */
  const within = sets => {
    for (let m = 1; m < (1 << sets.length) - 1; m++) {
      const at = sets.map((s, k) => k).filter(k => m >> k & 1);
      if (new Set([].concat(...at.map(k => [...sets[k]]))).size <= at.length) return at;
    }
    return null;
  };

  /* Candidates the detectors reason over: the player's notes where they exist,
     otherwise the candidates implied by placed digits. A note some digit on the board
     already rules out isn't one: with Clear notes on entry off they stay in sight, and
     a pattern read off them strikes digits that are right. */
  function effective(grid, notes) {
    const base = C.baseCandidates(grid);
    const out = [];
    for (let i = 0; i < 81; i++) {
      if (grid[i]) { out.push(new Set()); continue; }
      const live = notes && notes[i] ? [...notes[i]].filter(d => base[i].has(d)) : [];
      out.push(live.length ? new Set(live) : base[i]);
    }
    return out;
  }

  /* ---------------- singles ---------------- */
  function nakedSingles(g, cand) {
    const out = [];
    for (let i = 0; i < 81; i++) {
      if (g[i] || cand[i].size !== 1) continue;
      const d = [...cand[i]][0];
      out.push({
        id: 'naked_single', name: 'Naked single', family: 'Single', rank: 1,
        digits: [d], cells: [i], elims: [], placement: { cell: i, digit: d },
        units: [], lines: [], region: cellName(i),
        why: cellName(i) + ' has only one candidate left, so it must be ' + d + '.'
      });
    }
    return out;
  }

  function hiddenSingles(g, cand) {
    const out = [];
    for (const u of UNITS) {
      for (let d = 1; d <= 9; d++) {
        if (u.some(i => g[i] === d)) continue;
        const spots = u.filter(i => !g[i] && cand[i].has(d));
        if (spots.length === 1) {
          out.push({
            id: 'hidden_single', name: 'Hidden single', family: 'Single', rank: 2,
            digits: [d], cells: spots, elims: [], placement: { cell: spots[0], digit: d },
            units: [u], lines: [], region: unitName(u),
            why: 'In ' + unitName(u) + ', ' + d + ' can only go in ' + cellName(spots[0]) + '.'
          });
        }
      }
    }
    return out;
  }

  /* ---------------- locked candidates ---------------- */
  function locked(g, cand) {
    const out = [];
    BOXES.forEach((b, bi) => {
      for (let d = 1; d <= 9; d++) {
        const spots = b.filter(i => !g[i] && cand[i].has(d));
        if (spots.length < 2) continue;
        for (const line of [ROWS[rowOf(spots[0])], COLS[colOf(spots[0])]]) {
          if (!spots.every(i => line.includes(i))) continue;
          const elims = line.filter(i => !b.includes(i) && !g[i] && cand[i].has(d)).map(i => ({ cell: i, digit: d }));
          if (elims.length) out.push({
            id: 'pointing', name: 'Pointing pair', family: 'Interaction', rank: 3,
            digits: [d], cells: spots, elims, units: [b, line],
            lines: [[spots[0], spots[spots.length - 1], 'lead']],
            region: 'box ' + (bi + 1),
            why: 'Every place left for ' + d + ' in box ' + (bi + 1) + ' is in ' + unitName(line) +
                 ' (' + list(spots) + '), so the box\u2019s ' + d + ' must be on that line, and the rest of ' +
                 'the line loses it.'
          });
        }
      }
    });
    for (const line of ROWS.concat(COLS)) {
      for (let d = 1; d <= 9; d++) {
        const spots = line.filter(i => !g[i] && cand[i].has(d));
        if (spots.length < 2) continue;
        const b = BOXES[boxOf(spots[0])];
        if (!spots.every(i => b.includes(i))) continue;
        const elims = b.filter(i => !line.includes(i) && !g[i] && cand[i].has(d)).map(i => ({ cell: i, digit: d }));
        if (elims.length) out.push({
          id: 'claiming', name: 'Claiming', family: 'Interaction', rank: 3,
          digits: [d], cells: spots, elims, units: [line, b],
          lines: [[spots[0], spots[spots.length - 1], 'lead']],
          region: unitName(line),
          why: 'In ' + unitName(line) + ', ' + d + ' can only go in ' + list(spots) +
               ', all inside box ' + (boxOf(spots[0]) + 1) + '. So that box\u2019s ' + d +
               ' must be on the line, and the rest of the box loses it.'
        });
      }
    }
    return out;
  }

  /* ---------------- subsets ----------------
     Two or three squares here. The Master tier asks both of these, and fish(), for
     four, and gives what comes back a rank of its own: see master.js. */
  const SIZE = { 2: ['pair', 'two'], 3: ['triple', 'three'], 4: ['quad', 'four'] };
  function nakedSubset(g, cand, size) {
    const out = [];
    for (const u of UNITS) {
      const cells = u.filter(i => !g[i] && cand[i].size >= 2 && cand[i].size <= size);
      for (const combo of combos(cells, size)) {
        const union = new Set();
        combo.forEach(i => cand[i].forEach(d => union.add(d)));
        if (union.size !== size || within(combo.map(i => cand[i]))) continue;
        const elims = [];
        u.forEach(i => {
          if (combo.includes(i) || g[i]) return;
          union.forEach(d => { if (cand[i].has(d)) elims.push({ cell: i, digit: d }); });
        });
        if (!elims.length) continue;
        const ds = [...union].sort();
        out.push({
          id: 'naked_' + SIZE[size][0],
          name: 'Naked ' + SIZE[size][0],
          family: 'Subset', rank: size === 2 ? 4 : 6,
          digits: ds, cells: combo, elims, units: [u],
          lines: [[combo[0], combo[combo.length - 1], 'lead']],
          region: unitName(u),
          why: sayList(combo.map(cellName)) + ' in ' + unitName(u) + ' hold only ' + ds.join('/') +
               ' between them, so those ' + SIZE[size][1] + ' digits are used up there, and the rest of the unit loses them.'
        });
      }
    }
    return out;
  }

  function hiddenSubset(g, cand, size) {
    const out = [];
    for (const u of UNITS) {
      const free = u.filter(i => !g[i]);
      const digs = [];
      for (let d = 1; d <= 9; d++) if (free.some(i => cand[i].has(d))) digs.push(d);
      for (const combo of combos(digs, size)) {
        const spots = new Set();
        combo.forEach(d => free.forEach(i => { if (cand[i].has(d)) spots.add(i); }));
        if (spots.size !== size || within(combo.map(d => free.filter(i => cand[i].has(d))))) continue;
        const elims = [];
        spots.forEach(i => cand[i].forEach(d => { if (!combo.includes(d)) elims.push({ cell: i, digit: d }); }));
        if (!elims.length) continue;
        const cells = [...spots].sort((a, b) => a - b);
        out.push({
          id: 'hidden_' + SIZE[size][0],
          name: 'Hidden ' + SIZE[size][0],
          /* The triple ranks with the naked triple, as engine.py orders them.
             In a unit of six open squares each is the other read from the far
             side, striking the same marks, and the naked side is the one a
             density scan finds; the stable sort lists it first. */
          family: 'Subset', rank: size === 2 ? 5 : 6,
          digits: combo, cells, elims, units: [u],
          lines: [[cells[0], cells[cells.length - 1], 'lead']],
          region: unitName(u),
          why: 'In ' + unitName(u) + ', the ' + sayList(combo.map(String)) + ' can only go in ' + sayList(cells.map(cellName)) +
               '. Those squares must hold them, so every other candidate there goes.'
        });
      }
    }
    return out;
  }

  /* ---------------- fish ---------------- */
  function fish(g, cand, size) {
    const out = [];
    const [id, name] = { 2: ['xwing', 'X-Wing'], 3: ['swordfish', 'Swordfish'], 4: ['jellyfish', 'Jellyfish'] }[size];
    for (let d = 1; d <= 9; d++) {
      for (const [lines, other, kind] of [[ROWS, COLS, 'row'], [COLS, ROWS, 'column']]) {
        const avail = [];
        lines.forEach((line, li) => {
          const spots = line.filter(i => !g[i] && cand[i].has(d));
          if (spots.length >= 2 && spots.length <= size) avail.push({ li, spots });
        });
        const across = kind === 'row' ? colOf : rowOf;
        for (const combo of combos(avail, size)) {
          const cross = new Set();
          combo.forEach(x => x.spots.forEach(i => cross.add(across(i))));
          if (cross.size !== size || within(combo.map(x => x.spots.map(across)))) continue;
          const base = [].concat(...combo.map(x => x.spots));
          const elims = [];
          cross.forEach(x => other[x].forEach(i => {
            if (base.includes(i) || g[i]) return;
            if (cand[i].has(d)) elims.push({ cell: i, digit: d });
          }));
          if (!elims.length) continue;
          /* base lines solid, crossing lines dotted — same geometry as the lesson figures */
          const segs = [];
          combo.forEach(x => segs.push([x.spots[0], x.spots[x.spots.length - 1], 'lead']));
          cross.forEach(x => {
            const onCross = base.filter(i => (kind === 'row' ? colOf(i) : rowOf(i)) === x)
                                .sort((p, q) => p - q);
            if (onCross.length > 1) segs.push([onCross[0], onCross[onCross.length - 1], 'cross']);
          });
          const units = combo.map(x => lines[x.li]);
          const crossName = kind === 'row' ? 'columns' : 'rows';
          out.push({
            id, name, family: 'Single digit', rank: size === 2 ? 7 : 9,
            digits: [d], cells: base, elims, units,
            lines: segs, region: kind + 's ' + combo.map(x => x.li + 1).join(', '),
            soloDigit: d,
            why: 'The ' + d + 's in ' + kind + 's ' + sayList(combo.map(x => x.li + 1)) +
                 ' can only go in ' + crossName + ' ' + sayList([...cross].sort((a, b) => a - b).map(x => x + 1)) +
                 '. Each of those ' + kind + 's needs ' + aDigit(d) + ' and each of those ' + crossName +
                 ' can only hold one, so every other ' + d + ' in those ' + crossName + ' goes.'
          });
        }
      }
    }
    return out;
  }

  /* ---------------- skyscraper ---------------- */
  function skyscraper(g, cand) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      for (const [lines, kind] of [[ROWS, 'row'], [COLS, 'column']]) {
        const strong = [];
        lines.forEach((line, li) => {
          const spots = line.filter(i => !g[i] && cand[i].has(d));
          if (spots.length === 2) strong.push({ li, spots });
        });
        for (const [A, B] of combos(strong, 2)) {
          for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) {
            const a1 = A.spots[k], b1 = A.spots[1 - k];
            const a2 = B.spots[j], b2 = B.spots[1 - j];
            const aligned = kind === 'row' ? colOf(a1) === colOf(a2) : rowOf(a1) === rowOf(a2);
            const offset = kind === 'row' ? colOf(b1) !== colOf(b2) : rowOf(b1) !== rowOf(b2);
            if (!aligned || !offset) continue;
            if (boxOf(b1) === boxOf(b2)) continue;
            const elims = [];
            for (let i = 0; i < 81; i++) {
              if (g[i] || !cand[i].has(d)) continue;
              if ([a1, a2, b1, b2].includes(i)) continue;
              if (PEERS[b1].has(i) && PEERS[b2].has(i)) elims.push({ cell: i, digit: d });
            }
            if (!elims.length) continue;
            out.push({
              id: 'skyscraper', name: 'Skyscraper', family: 'Single digit', rank: 8,
              digits: [d], cells: [a1, a2, b1, b2], roof: [b1, b2], elims,
              units: [lines[A.li], lines[B.li]],
              lines: [[a1, b1, 'lead'], [a2, b2, 'lead'], [a1, a2, 'cross']],
              region: kind + 's ' + (A.li + 1) + ' and ' + (B.li + 1),
              soloDigit: d,
              why: kind.charAt(0).toUpperCase() + kind.slice(1) + 's ' + (A.li + 1) + ' and ' + (B.li + 1) +
                   ' each have just two ' + d + 's, and they share ' +
                   (kind === 'row' ? 'column ' + (colOf(a1) + 1) : 'row ' + (rowOf(a1) + 1)) +
                   '. They can\u2019t both have the ' + d + ' there, so ' + cellName(b1) + ' or ' +
                   cellName(b2) + ' is ' + aDigit(d) + ', and any square that sees both loses it.'
            });
          }
        }
      }
    }
    return out;
  }

  /* ---------------- XY-Wing ---------------- */
  function xyWing(g, cand) {
    const out = [];
    const bi = [];
    for (let i = 0; i < 81; i++) if (!g[i] && cand[i].size === 2) bi.push(i);
    for (const p of bi) {
      const [X, Y] = [...cand[p]].sort();
      for (const a of bi) {
        if (a === p || !PEERS[p].has(a) || !cand[a].has(X)) continue;
        const restA = [...cand[a]].filter(d => d !== X);
        if (restA.length !== 1) continue;
        const Z = restA[0];
        if (Z === Y) continue;
        for (const b of bi) {
          if (b === p || b === a || !PEERS[p].has(b)) continue;
          if (!(cand[b].has(Y) && cand[b].has(Z) && cand[b].size === 2)) continue;
          if (PEERS[a].has(b)) continue;   // all three in one line or box: a naked triple, which takes out more
          const elims = [];
          for (let i = 0; i < 81; i++) {
            if (g[i] || [p, a, b].includes(i) || !cand[i].has(Z)) continue;
            if (PEERS[a].has(i) && PEERS[b].has(i)) elims.push({ cell: i, digit: Z });
          }
          if (!elims.length) continue;
          out.push({
            id: 'xy_wing', name: 'XY-Wing', family: 'Chain', rank: 10,
            digits: [Z], cells: [p, a, b], pivot: p, wings: [a, b], elims,
            units: [], lines: [[p, a, 'lead'], [p, b, 'lead']],
            region: 'hinge ' + cellName(p),
            why: 'Hinge ' + cellName(p) + ' is ' + pair(X, Y) + ' and sees ' + cellName(a) + ' (' + pair(X, Z) +
                 ') and ' + cellName(b) + ' (' + pair(Y, Z) + '). Whichever digit the hinge turns out to be, one wing must be ' +
                 Z + ', so no square that sees both wings can be ' + Z + '.'
          });
        }
      }
    }
    return out;
  }

  /* ---------------- verify ----------------
     The board's other question, asked the other way round.

     findAll answers "what can I play here?", and every detector past the
     singles bails the moment a pattern kills nothing — a move that changes no
     candidate is not a move. verify() answers "am I reading these squares
     right?", where a pattern that kills nothing is still a pattern correctly
     read. It is exactly the one findAll can never mention, so if the inspector
     ran off findAll it would answer "nothing here" precisely when you had got
     it right, which is the worst thing a confidence check can do.

     So these tests look at shape alone and count the kills afterwards, and
     `kills: []` is a result rather than a rejection. Everything else — which
     patterns are one square away from what you picked — comes off findAll,
     which already knows.                                                     */

  const NAME = {
    naked_single: 'Naked single', hidden_single: 'Hidden single',
    pointing: 'Pointing pair', claiming: 'Claiming',
    naked_pair: 'Naked pair', naked_triple: 'Naked triple',
    hidden_pair: 'Hidden pair', hidden_triple: 'Hidden triple',
    xwing: 'X-Wing', swordfish: 'Swordfish', skyscraper: 'Skyscraper', xy_wing: 'XY-Wing'
  };

  function verify(grid, notes, sel, findings) {
    const cand = effective(grid, notes);
    const filled = sel.filter(i => grid[i]).sort((a, b) => a - b);
    const cells = sel.filter(i => !grid[i]).sort((a, b) => a - b);
    const n = cells.length;
    const shapes = [];
    const seen = new Set();
    const push = o => {
      const key = o.id + '|' + o.cells.join(',') + '|' + o.digits.join(',');
      if (seen.has(key)) return;
      seen.add(key);
      o.name = o.name || NAME[o.id];
      shapes.push(o);
    };
    const kill = (arr, d) => arr.filter(i => !grid[i] && !cells.includes(i) && cand[i].has(d))
                                .map(i => ({ cell: i, digit: d }));
    /* Units every selected square is in — the thing a subset needs and the
       commonest thing to have got wrong. */
    const shared = n > 1 ? UNITS.filter(u => cells.every(i => u.includes(i))) : [];
    const allHave = d => n > 0 && cells.every(i => cand[i].has(d));
    const rows = [...new Set(cells.map(rowOf))], cols = [...new Set(cells.map(colOf))],
          boxes = [...new Set(cells.map(boxOf))];

    /* one square: what it holds, and whether it is already forced */
    if (n === 1) {
      const i = cells[0], ds = [...cand[i]].sort((a, b) => a - b);
      if (ds.length === 1) push({
        id: 'naked_single', digits: ds, cells: [i], region: cellName(i), kills: [],
        placement: { cell: i, digit: ds[0] },
        why: ds[0] + ' is the only candidate left in ' + cellName(i) + ', so it must be ' + ds[0] + '.'
      });
      ds.forEach(d => UNITS.forEach(u => {
        if (!u.includes(i)) return;
        if (u.filter(x => !grid[x] && cand[x].has(d)).length === 1) push({
          id: 'hidden_single', digits: [d], cells: [i], region: unitName(u), kills: [],
          placement: { cell: i, digit: d },
          why: cellName(i) + ' is the only square in ' + unitName(u) + ' that can still take ' + d + '.'
        });
      }));
    }

    /* naked subset: the union of what they hold is as small as their number */
    if (n >= 2 && n <= 3 && shared.length) {
      const union = new Set();
      cells.forEach(i => cand[i].forEach(d => union.add(d)));
      if (union.size === n && !within(cells.map(i => cand[i]))) {
        const ds = [...union].sort((a, b) => a - b);
        const kills = [];
        shared.forEach(u => ds.forEach(d => kill(u, d).forEach(k => {
          if (!kills.some(x => x.cell === k.cell && x.digit === k.digit)) kills.push(k);
        })));
        push({
          id: n === 2 ? 'naked_pair' : 'naked_triple', digits: ds, cells, kills,
          region: shared.map(unitName).join(' and '),
          why: sayList(cells.map(cellName)) + ' hold only ' + ds.join('/') + ' between them, so those ' +
               (n === 2 ? 'two' : 'three') + ' digits are used up in ' + shared.map(unitName).join(' and ') + '.'
        });
      }
    }

    /* hidden subset: digits with nowhere else in the unit to go */
    if (n >= 2 && n <= 3) shared.forEach(u => {
      const ds = [];
      for (let d = 1; d <= 9; d++) {
        const spots = u.filter(i => !grid[i] && cand[i].has(d));
        if (spots.length && spots.every(i => cells.includes(i))) ds.push(d);
      }
      if (ds.length !== n || within(ds.map(d => cells.filter(i => cand[i].has(d))))) return;
      const kills = [];
      cells.forEach(i => cand[i].forEach(d => { if (!ds.includes(d)) kills.push({ cell: i, digit: d }); }));
      push({
        id: n === 2 ? 'hidden_pair' : 'hidden_triple', digits: ds, cells, kills,
        region: unitName(u),
        why: 'In ' + unitName(u) + ', ' + sayList(ds.map(String)) + ' can only go in ' + sayList(cells.map(cellName)) +
             ', so those squares must hold them.'
      });
    });

    /* pointing and claiming: one digit, one box, one line */
    if (n >= 2 && n <= 3 && boxes.length === 1 && (rows.length === 1 || cols.length === 1)) {
      const box = BOXES[boxes[0]], line = rows.length === 1 ? ROWS[rows[0]] : COLS[cols[0]];
      for (let d = 1; d <= 9; d++) {
        if (!allHave(d)) continue;
        const inBox = box.filter(i => !grid[i] && cand[i].has(d));
        if (inBox.length === n && inBox.every(i => cells.includes(i))) push({
          id: 'pointing', digits: [d], cells, kills: kill(line.filter(i => !box.includes(i)), d),
          region: 'box ' + (boxes[0] + 1),
          why: 'Every place left for ' + d + ' in box ' + (boxes[0] + 1) + ' is in ' + unitName(line) +
               ', so the box\u2019s ' + d + ' must be on that line.'
        });
        const onLine = line.filter(i => !grid[i] && cand[i].has(d));
        if (onLine.length === n && onLine.every(i => cells.includes(i))) push({
          id: 'claiming', digits: [d], cells, kills: kill(box.filter(i => !line.includes(i)), d),
          region: unitName(line),
          why: 'In ' + unitName(line) + ', ' + d + ' can only go inside box ' + (boxes[0] + 1) +
               ', so the rest of that box loses it.'
        });
      }
    }

    /* fish: k lines whose digit is confined to the same k crossing lines */
    if (n >= 4 && rows.length === cols.length && (rows.length === 2 || rows.length === 3)) {
      const k = rows.length;
      for (let d = 1; d <= 9; d++) {
        if (!allHave(d)) continue;
        for (const [lines, cross, base, over, kind] of
             [[ROWS, COLS, rows, cols, 'row'], [COLS, ROWS, cols, rows, 'column']]) {
          const ok = base.every(li => {
            const spots = lines[li].filter(i => !grid[i] && cand[i].has(d));
            return spots.length >= 2 && spots.every(i => cells.includes(i));
          });
          if (!ok || within(base.map(li => lines[li].filter(i => cells.includes(i)).map(kind === 'row' ? colOf : rowOf)))) continue;
          const kills = [];
          over.forEach(ci => kill(cross[ci], d).forEach(x => kills.push(x)));
          push({
            id: k === 2 ? 'xwing' : 'swordfish', digits: [d], cells, kills, soloDigit: d,
            region: kind + 's ' + base.map(x => x + 1).join(', '),
            why: 'The ' + d + 's in ' + kind + 's ' + sayList(base.map(x => x + 1)) +
                 ' can only go in ' + (kind === 'row' ? 'columns ' : 'rows ') +
                 sayList(over.map(x => x + 1)) + ', which can only hold ' + (k === 2 ? 'two' : 'three') + '.'
          });
        }
      }
    }

    /* skyscraper: two strong links sharing one end line */
    if (n === 4) {
      for (let d = 1; d <= 9; d++) {
        if (!allHave(d)) continue;
        for (const [lines, kind] of [[ROWS, 'row'], [COLS, 'column']]) {
          const by = new Map();
          cells.forEach(i => {
            const li = kind === 'row' ? rowOf(i) : colOf(i);
            if (!by.has(li)) by.set(li, []);
            by.get(li).push(i);
          });
          if (by.size !== 2) continue;
          const pairs = [...by.entries()];
          if (!pairs.every(([li, p]) => p.length === 2 &&
              lines[li].filter(i => !grid[i] && cand[i].has(d)).length === 2)) continue;
          const [[l1, p1], [l2, p2]] = pairs;
          for (const [a1, b1] of [[p1[0], p1[1]], [p1[1], p1[0]]]) {
            for (const [a2, b2] of [[p2[0], p2[1]], [p2[1], p2[0]]]) {
              const aligned = kind === 'row' ? colOf(a1) === colOf(a2) : rowOf(a1) === rowOf(a2);
              const offset = kind === 'row' ? colOf(b1) !== colOf(b2) : rowOf(b1) !== rowOf(b2);
              if (!aligned || !offset || boxOf(b1) === boxOf(b2)) continue;
              const kills = [];
              for (let i = 0; i < 81; i++) {
                if (grid[i] || cells.includes(i) || !cand[i].has(d)) continue;
                if (PEERS[b1].has(i) && PEERS[b2].has(i)) kills.push({ cell: i, digit: d });
              }
              push({
                id: 'skyscraper', digits: [d], cells, kills, soloDigit: d, roof: [b1, b2],
                region: kind + 's ' + (l1 + 1) + ' and ' + (l2 + 1),
                why: kind.charAt(0).toUpperCase() + kind.slice(1) + 's ' + (l1 + 1) + ' and ' + (l2 + 1) +
                     ' have two ' + d + 's each and line up at one end, so ' + cellName(b1) + ' or ' +
                     cellName(b2) + ' is ' + aDigit(d) + '.'
              });
            }
          }
        }
      }
    }

    /* XY-Wing: a two-candidate hinge seeing two two-candidate wings */
    if (n === 3 && cells.every(i => cand[i].size === 2)) {
      for (const p of cells) {
        const [a, b] = cells.filter(i => i !== p);
        if (!PEERS[p].has(a) || !PEERS[p].has(b) || PEERS[a].has(b)) continue;
        const P = [...cand[p]], A = [...cand[a]], B = [...cand[b]];
        const Z = A.find(d => B.includes(d) && !P.includes(d));
        if (Z === undefined) continue;
        const X = A.find(d => d !== Z), Y = B.find(d => d !== Z);
        if (X === Y || !P.includes(X) || !P.includes(Y)) continue;
        const kills = [];
        for (let i = 0; i < 81; i++) {
          if (grid[i] || cells.includes(i) || !cand[i].has(Z)) continue;
          if (PEERS[a].has(i) && PEERS[b].has(i)) kills.push({ cell: i, digit: Z });
        }
        push({
          id: 'xy_wing', digits: [Z], cells, kills, pivot: p, wings: [a, b],
          region: 'hinge ' + cellName(p),
          why: 'Hinge ' + cellName(p) + ' is ' + pair(X, Y) + ' and sees ' + cellName(a) + ' (' + pair(X, Z) +
               ') and ' + cellName(b) + ' (' + pair(Y, Z) + '), so one wing has to be ' + Z + '.'
        });
      }
    }

    /* What you nearly picked. findAll only carries patterns that kill, which is
       the right source here: a near miss is only worth reporting if the thing
       you were reaching for is a move.

       The findings may include the tier above, which has no shape tests here.
       So an exact hit on one of those is taken from the finding itself, and
       every name comes from the finding rather than from the table of nine. */
    const near = [];
    if (n) {
      (findings || findAll(grid, notes).findings).forEach(f => {
        const missing = f.cells.filter(i => !cells.includes(i));
        const extra = cells.filter(i => !f.cells.includes(i));
        if (!missing.length && !extra.length) {
          if (NAME[f.id]) return;                               // the shape tests own an exact hit
          push({ id: f.id, name: f.name, digits: f.digits, cells, region: f.region, why: f.why,
                 kills: f.elims || [], placement: f.placement });
          return;
        }
        if (f.cells.length - missing.length < 2) return;        // barely overlaps; not a near miss
        /* All of it is there and you have more: a smaller pattern inside what looked like a bigger one. */
        if (missing.length + extra.length > (missing.length ? 2 : 3)) return;
        near.push({ id: f.id, name: f.name || NAME[f.id], digits: f.digits, cells: f.cells, missing, extra });
      });
      near.sort((a, b) => (a.missing.length + a.extra.length) - (b.missing.length + b.extra.length));
    }

    return {
      cand, cells, filled, shapes, near: near.slice(0, 3),
      shared: shared.map(unitName)
    };
  }

  /* ---------------- audit ----------------
     The board's third question, and the one a real puzzle cannot ask.

     findAll answers "what can I play here?" and verify() answers "am I reading
     these squares right?" — both on a full position, where a square you have
     not marked still has the candidates its peers leave it. audit() answers
     "would this BE one?" on a blank board carrying nothing but the handful of
     marks you copied off the puzzle in front of you. Different question,
     different honest answer.

     The difference is what an empty square means. Here it means nothing at
     all: you have not told us about it, and the code must not invent
     something. That splits every technique's conditions in two.

       * The ones the marks in front of us settle — two cells holding the same
         two digits, a hinge that sees both wings, four cells making a
         rectangle. These come back ok or bad.
       * The ones that are claims about squares you have NOT written down —
         "row 2 has no other 6", "nothing else in box 4 can take a 5". These
         come back `assume`: named, in full, as the scan you still owe.

     Reporting the second kind as ok would be guessing, and guessing
     confidently is the exact failure this page exists to fix. So a shape whose
     local conditions all pass but whose global ones are unchecked comes back
     `maybe` rather than `yes`, and says which count is still outstanding.

     A typed square that CONTRADICTS an assumption is a third case: if you have
     written a third 6 into row 2, the assumption is not unchecked, it is
     false, and the answer is no. So the more of the position you copy in, the
     more of the work this can do — which is the right incentive.

     A fourth: there was nothing to ask about — an empty board, or squares
     picked with no marks in them. That is `none`, with its own heading,
     because "no, that's not an X-Wing" is an answer about an X-Wing.

     `grid` is the digits written on that board, 0 for none, and it may be left
     out. A digit settles more than its own square: no square that sees a 6 can
     take one, so a blank square seeing it is not a claim left to check. The
     board takes a digit's marks off every square seeing it and refuses new
     ones, so no mark here ever argues with a digit. */

  /* `name` is for the three the Master tier has at a size of four, which are read here
     with the rest of their kind and named there. */
  const audit = (notes, id, sel, grid, name) => C.bestReading(choose => reading(notes, id, sel, grid, choose, name));
  function reading(notes, id, sel, grid, choose, name) {
    const marked = [];
    for (let i = 0; i < 81; i++) if (notes[i] && notes[i].size) marked.push(i);
    const src = (sel && sel.length ? sel.slice() : marked.slice());
    const cells = src.filter(i => notes[i] && notes[i].size).sort((a, b) => a - b);
    const of = i => [...notes[i]].sort((a, b) => a - b);
    const digitsOf = i => of(i).join('/');

    const R = {
      id, name: name || NAME[id], cells, unmarked: src.filter(i => !(notes[i] && notes[i].size)),
      conditions: [], kills: [], zone: [], digits: [], lines: [], pivot: null,
      wings: [], roof: [], units: [], also: [], zoneText: '', note: ''
    };
    /* A square reference keeps its lower-case r — `R5c7` is not how this site
       writes one — and everything else takes a capital, because these are
       sentences and half of them start with a unit name. */
    const cap = t => (/^r\d+c\d+/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1));
    const ok = t => (R.conditions.push({ state: 'ok', text: cap(t) }), true);
    const bad = t => (R.conditions.push({ state: 'bad', text: cap(t) }), true);
    const assume = t => (R.conditions.push({ state: 'assume', text: cap(t) }), true);
    const none = (head, t) => { assume(t); R.verdict = 'none'; R.head = head; return R; };
    const done = () => {
      R.verdict = R.conditions.some(c => c.state === 'bad') ? 'no'
        : R.conditions.some(c => c.state === 'assume') ? 'maybe' : 'yes';
      if (R.verdict === 'no' && R.also.length) R.note = 'It isn’t one on the ' + R.also.join(' or the ') + ' either.';
      const seen = new Set();
      R.zone = R.zone.filter(i => (seen.has(i) ? false : (seen.add(i), true)));
      const kseen = new Set();
      R.kills = R.kills.filter(k => {
        const key = k.cell + ':' + k.digit;
        return kseen.has(key) ? false : (kseen.add(key), true);
      });
      return R;
    };

    /* Where a deletion would land. A square you have written marks into gives a
       real answer — it loses the digit, or it never had it. A square you have
       not is the part of the job that stays yours, so it is counted as ground
       to check rather than claimed as a kill. */
    function land(region, d, skip) {
      region.forEach(i => {
        if (skip.indexOf(i) >= 0) return;
        if (notes[i] && notes[i].size) { if (notes[i].has(d)) R.kills.push({ cell: i, digit: d }); }
        else if (open(i, d)) R.zone.push(i);
      });
    }
    const shared = cs => UNITS.filter(u => cs.every(i => u.includes(i)));
    /* Marks you have typed that sit in `u`, are not part of the pattern, and
       carry the digit — the only evidence available for a claim about the rest
       of a unit. */
    const witness = (u, d, skip) => u.filter(i => skip.indexOf(i) < 0 && notes[i] && notes[i].has(d));
    const common = cs => {
      const out = [];
      for (let d = 1; d <= 9; d++) if (cs.every(i => notes[i].has(d))) out.push(d);
      return out;
    };
    const listc = cs => cs.map(cellName).join(', ');
    const plural = (n, one, many) => (n === 1 ? one : many);
    const andList = xs => (xs.length < 2 ? xs.join('') :
      xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);
    const WORD = { 2: 'Two', 3: 'Three', 4: 'Four', 6: 'Six' };
    const an = n => (/^[AEIOUX]/.test(n) ? 'an ' : 'a ');
    /* Squares of `u` that could still turn out to hold one of `ds`, because
       nothing on the board says otherwise: no marks, no digit, and no peer
       already holding it. */
    const open = (i, d) => !grid || (!grid[i] && C.seenAt(grid, i, d) < 0);
    const blanks = (u, skip, ds) => u.filter(i => skip.indexOf(i) < 0 &&
      !(notes[i] && notes[i].size) && [].concat(ds).some(d => open(i, d)));

    /* The digit they are being read for, where they could be read for several. */
    const oneOf = ds => {
      const d = choose(() => ds), rest = ds.filter(x => x !== d);
      R.digits = [d];
      R.also = rest;
      return d;
    };
    const alsoShared = () => (R.also.length ? ' (they also share the ' + R.also.join('/') + '; the ' + R.digits[0] +
      ' is the one checked below)' : '');

    if (R.unmarked.length) return none('There’s nothing to check in ' +
      (cells.length ? 'some of those squares.' : 'those squares.'),
      listc(R.unmarked) + ' ' + plural(R.unmarked.length, 'has no marks in it', 'have no marks in them') +
      '. Mark ' + plural(R.unmarked.length, 'it', 'them') + ', or leave ' +
      plural(R.unmarked.length, 'it', 'them') + ' out of the selection.');
    if (!cells.length) return none('Nothing to check yet.', 'Write some pencil marks in first.');

    /* ---- the subsets: everything they claim is in the marks themselves ---- */
    if (id === 'naked_pair' || id === 'naked_triple' || id === 'naked_quad') {
      const n = { naked_pair: 2, naked_triple: 3, naked_quad: 4 }[id];
      const what = n > 3 ? 'quad' : 'pair or triple';
      if (cells.length !== n) { bad('A ' + R.name.toLowerCase() + ' is ' + WORD[n].toLowerCase() +
        ' squares, and you’ve marked ' + cells.length + '.'); return done(); }
      ok(WORD[n] + ' squares.');
      const su = shared(cells);
      if (!su.length) { bad(listc(cells) + ' don’t share a row, column or box, so they can’t form ' +
        'a ' + what + '.'); return done(); }
      ok('They share ' + su.map(unitName).join(' and ') + '.');
      const big = cells.filter(i => notes[i].size > n);
      if (big.length) { bad(listc(big) + ' ' + plural(big.length, 'holds', 'hold') + ' more than ' +
        n + ' marks (' + big.map(digitsOf).join(', ') + '), and a square with more marks than the ' +
        'pattern has digits can never be part of one.'); return done(); }
      const lone = cells.filter(i => notes[i].size === 1);
      if (lone.length) { bad(listc(lone) + ' ' + plural(lone.length, 'has', 'have') + ' only one mark, so ' +
        plural(lone.length, 'that square is', 'those squares are') + ' settled: write the digit in.'); return done(); }
      ok('Each holds ' + ['two marks', 'two or three marks', 'two, three or four marks'][n - 2] + '.');
      const union = new Set();
      cells.forEach(i => notes[i].forEach(d => union.add(d)));
      const ds = [...union].sort((a, b) => a - b);
      if (ds.length !== n) { bad('Between them they hold ' + ds.join('/') + ': ' + ds.length +
        ' digits in ' + n + ' squares, which proves nothing.'); return done(); }
      ok('Between them they hold exactly ' + ds.join('/') + '.');
      const part = within(cells.map(i => notes[i]));
      if (part) {
        const few = part.map(k => cells[k]), theirs = ds.filter(d => few.some(i => notes[i].has(d)));
        bad(sayList(few.map(cellName)) + ' hold only ' + theirs.join('/') + ', so they’re a naked ' + SIZE[few.length][0] +
          ' without the rest. That’s the simpler move, and it settles the others.');
        return done();
      }
      R.digits = ds;
      R.lines = [[cells[0], cells[cells.length - 1], 'lead']];
      su.forEach(u => { R.units.push(u); ds.forEach(d => land(u, d, cells)); });
      R.zoneText = 'Every other square in ' + su.map(unitName).join(' and ') + ' loses ' +
        andList(ds.map(String)) + '.';
      R.note = 'There’s nothing else to check. A naked ' + what + ' depends only on these ' +
        WORD[n].toLowerCase() + ' squares: if their marks are right, so is the pattern.';
      return done();
    }

    if (id === 'hidden_pair') {
      if (cells.length !== 2) { bad('A hidden pair is two squares, and you’ve marked ' +
        cells.length + '.'); return done(); }
      ok('Two squares.');
      const su = shared(cells);
      if (!su.length) { bad(listc(cells) + ' don’t share a row, column or box.'); return done(); }
      ok('They share ' + su.map(unitName).join(' and ') + '.');
      const both = common(cells);
      if (both.length < 2) { bad('They have ' + (both.length ? 'only the ' + both[0] : 'no digit') +
        ' in common, and a hidden pair needs two digits that both squares can take.'); return done(); }
      /* Which two digits? Any pair they share is a candidate until a mark
         elsewhere in the unit rules it out — so what you have typed chooses
         between them, and where it cannot, the panel says so rather than
         picking one and sounding sure. */
      const live = [];
      for (let a = 0; a < both.length; a++) for (let b = a + 1; b < both.length; b++) {
        const pair = [both[a], both[b]];
        /* One unit is enough. Two squares can share a line and a box, and a pair
           hidden in the line owes nothing to what else is in the box. */
        const ways = su.map(u => ({
          u, clash: [].concat(...pair.map(d => witness(u, d, cells).map(i => [d, i]))), blank: blanks(u, cells, pair).length
        }));
        const fits = ways.filter(w => !w.clash.length);
        live.push({ pair, ways, fits, sure: fits.filter(w => !w.blank) });
      }
      const clean = live.filter(x => x.fits.length);
      if (!clean.length) {
        bad(live[0].ways.map(w => 'the ' + w.clash[0][0] + ' also fits ' + cellName(w.clash[0][1]) + ' in ' + unitName(w.u)).join(', and ') +
          ', so ' + (live.length > 1 ? 'no two of these digits are' : 'the pair isn’t') +
          ' limited to these two squares.');
        return done();
      }
      const pick = clean.find(x => x.sure.length) || clean[0];
      R.digits = pick.pair;
      ok('Both squares can take ' + pick.pair.join(' and ') + '.');
      if (pick.sure.length) {
        ok(pick.pair.join(' and ') + ' have nowhere else to go in ' + unitName(pick.sure[0].u) + ', and what you typed shows it.');
        R.units.push(pick.sure[0].u);
      } else {
        if (clean.length > 1) assume('These two share ' + both.join('/') + ', so ' + clean.length +
          ' different pairs still fit what you’ve typed. Write in the rest of ' + unitName(pick.fits[0].u) +
          ' and at most one will be left; ' + pick.pair.join('/') + ' is the one checked below.');
        const n = pick.fits.map(w => w.blank), all = n.reduce((x, y) => x + y, 0);
        assume(pick.pair.join(' and ') + ' must have nowhere else to go in ' + pick.fits.map(w => unitName(w.u)).join(' or in ') +
          (n.length > 1 ? '; either is enough' : '') + '. ' + n.map((x, k) => x + ' ' + plural(x, 'square', 'squares') +
          (n.length > 1 ? ' of ' + unitName(pick.fits[k].u) : ' there')).join(' and ') + ' ' + plural(all, 'is', 'are') +
          ' still blank here, and checking ' + plural(all, 'it', n.length > 1 ? 'one lot' : 'them') + ' is the whole move.');
        pick.fits.forEach(w => R.units.push(w.u));
      }
      cells.forEach(i => notes[i].forEach(d => {
        if (pick.pair.indexOf(d) < 0) R.kills.push({ cell: i, digit: d });
      }));
      R.lines = [[cells[0], cells[1], 'lead']];
      R.zoneText = R.kills.length
        ? 'Every other mark in ' + listc(cells) + ' goes.'
        : 'Those two squares already hold nothing but ' + pick.pair.join('/') + ', so there’s ' +
          'nothing to delete. What you have is a naked pair, which tells you the same thing.';
      return done();
    }

    /* ---- box and line ---- */
    if (id === 'pointing' || id === 'claiming') {
      if (cells.length < 2 || cells.length > 3) {
        bad('This needs two or three squares, and you’ve marked ' + cells.length + '.'); return done(); }
      ok(WORD[cells.length] + ' squares.');
      const bs = [...new Set(cells.map(boxOf))], rs = [...new Set(cells.map(rowOf))],
            cls = [...new Set(cells.map(colOf))];
      if (bs.length !== 1) { bad('They’re spread over ' + bs.length + ' boxes, and this pattern ' +
        'has to be inside one box.'); return done(); }
      if (rs.length !== 1 && cls.length !== 1) { bad('They don’t share a row or a column, so ' +
        'there’s no line for the box to point along.'); return done(); }
      const bx = BOXES[bs[0]], line = rs.length === 1 ? ROWS[rs[0]] : COLS[cls[0]];
      ok('All inside box ' + (bs[0] + 1) + ', and all on ' + unitName(line) + '.');
      const ds = common(cells);
      if (!ds.length) { bad('They don’t share a digit (' + cells.map(digitsOf).join(', ') +
        '), and this pattern is about one digit.'); return done(); }
      const d = oneOf(ds);
      ok('Every one of them can take the ' + d + alsoShared() + '.');
      const home = id === 'pointing' ? bx : line;
      const out = id === 'pointing' ? line : bx;
      const homeName = id === 'pointing' ? 'box ' + (bs[0] + 1) : unitName(line);
      const clash = witness(home, d, cells);
      if (clash.length) { bad('You’ve typed ' + aDigit(d) + ' at ' + listc(clash) + ', inside ' +
        homeName + ' but outside the pattern, so its ' + d + 's aren’t all in ' +
        (id === 'pointing' ? unitName(line) : 'box ' + (bs[0] + 1)) + '.'); return done(); }
      const unknown = blanks(home, cells, d);
      if (unknown.length) assume('No other square in ' + homeName + ' can take the ' + d + '. ' +
        unknown.length + ' of them ' + plural(unknown.length, 'is', 'are') + ' blank here, so you’ll ' +
        'need to check ' + plural(unknown.length, 'it', 'them') + ' yourself, and that’s the whole move.');
      else ok('Nothing else in ' + homeName + ' can take the ' + d + ', and what you typed shows it.');
      R.units = [home];
      R.lines = [[cells[0], cells[cells.length - 1], 'lead']];
      land(out.filter(i => (id === 'pointing' ? bx.indexOf(i) < 0 : line.indexOf(i) < 0)), d, cells);
      R.zoneText = 'The ' + d + ' comes out of ' + (id === 'pointing'
        ? 'the rest of ' + unitName(line) + ', outside box ' + (bs[0] + 1)
        : 'the rest of box ' + (bs[0] + 1) + ', off ' + unitName(line)) + '.';
      return done();
    }

    /* ---- the fish ---- */
    if (id === 'xwing' || id === 'swordfish' || id === 'jellyfish') {
      const size = { xwing: 2, swordfish: 3, jellyfish: 4 }[id];
      const fish = size === 2 ? R.name : R.name.toLowerCase();   // X-Wing keeps its capital
      if (cells.length < size * 2 || cells.length > size * size) {
        bad(an(R.name).replace(/^./, c => c.toUpperCase()) + fish + ' is ' + ['four', 'six to nine', 'eight to sixteen'][size - 2] + ' squares' +
          ', and you’ve marked ' + cells.length + '.'); return done(); }
      const ds = common(cells);
      if (!ds.length) { bad('They don’t share a digit, and this pattern is about one digit.'); return done(); }
      const d = oneOf(ds);
      ok('All ' + cells.length + ' squares can take the ' + d + alsoShared() + '.');
      const rs = [...new Set(cells.map(rowOf))].sort((a, b) => a - b),
            cls = [...new Set(cells.map(colOf))].sort((a, b) => a - b);
      if (rs.length !== size || cls.length !== size) {
        bad('They cover ' + rs.length + ' rows and ' + cls.length + ' columns. ' +
          an(R.name).replace(/^./, c => c.toUpperCase()) + fish + ' needs exactly ' +
          SIZE[size][1] + ' of each.'); return done(); }
      ok('They cover ' + size + ' rows (' + rs.map(x => x + 1).join(', ') + ') and ' + size +
         ' columns (' + cls.map(x => x + 1).join(', ') + ').');
      const perRow = rs.map(r => cells.filter(i => rowOf(i) === r));
      const perCol = cls.map(c => cells.filter(i => colOf(i) === c));
      if (perRow.some(g => g.length < 2) && perCol.some(g => g.length < 2)) {
        bad('One of the lines has only one of your squares, so the pattern doesn’t work in ' +
          'either direction.'); return done(); }
      /* Which way round is it? Rows as the base, unless a mark you typed rules
         that out or the columns are the ones you copied in full. The other
         reading gets named either way, because a fish read backwards deletes
         from the wrong lines. */
      const rowClash = rs.some(r => witness(ROWS[r], d, cells).length);
      const colClash = cls.some(c => witness(COLS[c], d, cells).length);
      const rowsFit = !rowClash && !perRow.some(g => g.length < 2);
      const colsFit = !colClash && !perCol.some(g => g.length < 2);
      if (!rowsFit && !colsFit) {
        const r = rs.filter(x => witness(ROWS[x], d, cells).length)[0];
        const c = cls.filter(x => witness(COLS[x], d, cells).length)[0];
        const line = r !== undefined ? ROWS[r] : COLS[c];
        bad('You’ve typed another ' + d + ' at ' + listc(witness(line, d, cells)) + ', in ' +
          unitName(line) + '. A line with an extra spot proves nothing, and it’s the ' +
          'most common false alarm there is.');
        return done();
      }
      const useRows = choose(() => [rowsFit && 'rows', colsFit && 'columns'].filter(Boolean)) === 'rows';
      const base = useRows ? rs.map(r => ROWS[r]) : cls.map(c => COLS[c]);
      const cross = useRows ? cls.map(c => COLS[c]) : rs.map(r => ROWS[r]);
      R.units = base;
      const part = within(base.map(u => cells.filter(i => u.includes(i)).map(useRows ? colOf : rowOf)));
      if (part) {
        bad(sayList(part.map(k => unitName(base[k]))) + ' have all their ' + d + 's in the same ' + SIZE[part.length][1] + ' ' +
          (useRows ? 'columns' : 'rows') + ', so they’re ' + (part.length === 2 ? 'an X-Wing' : 'a swordfish') + ' without the rest. That’s the simpler move.');
        return done();
      }
      base.forEach(u => {
        const unknown = blanks(u, cells, d);
        if (unknown.length) assume(unitName(u) + ' must have no other ' + d + '. ' + unknown.length +
          ' of its squares ' + plural(unknown.length, 'is', 'are') + ' blank here, so check ' +
          plural(unknown.length, 'it', 'them') + ' on the real grid before you delete anything.');
        else ok(unitName(u) + ' has no other ' + d + ', and what you typed shows it.');
      });
      base.concat(cross).forEach((u, n) => {
        const g = cells.filter(i => u.indexOf(i) >= 0).sort((a, b) => a - b);
        if (g.length > 1) R.lines.push([g[0], g[g.length - 1],
          (n < base.length || size === 2) ? 'lead' : 'cross']);
      });
      cross.forEach(u => land(u, d, cells));
      R.zoneText = 'Taking the ' + (useRows ? 'rows' : 'columns') + ' as the starting lines, the ' + d +
        ' comes out of the rest of ' + andList(cross.map(unitName)) + '.';
      /* Which lines are the base is a choice, and a silent one would be the
         panel answering a question you did not ask. If your own marks ruled a
         direction out, that is the first thing said. */
      let flip = '';
      if (!useRows && rowsFit) flip = 'The rows still have blank squares in them, so this is taken by columns. ';
      else if (!useRows) {
        const r = rs.filter(x => witness(ROWS[x], d, cells).length)[0];
        flip = r !== undefined
          ? 'The rows can’t be the starting lines: you’ve typed another ' + d + ' in ' + unitName(ROWS[r]) +
            ', at ' + listc(witness(ROWS[r], d, cells)) + '. Taken by columns, it still works. '
          : 'The rows can’t be the starting lines, because one of them has only one of your squares, ' +
            'so this is taken by columns. ';
      }
      R.note = flip + 'This pattern works in either direction. If it’s ' + andList(cross.map(unitName)) +
        ' that have only these ' + d + 's, the deletions are in ' + andList(base.map(unitName)) +
        ' instead, so count in the lines you aren’t deleting from.';
      return done();
    }

    /* ---- skyscraper ---- */
    if (id === 'skyscraper') {
      if (cells.length !== 4) { bad('A skyscraper is four squares, and you’ve marked ' +
        cells.length + '.'); return done(); }
      const ds = common(cells);
      if (!ds.length) { bad('They don’t share a digit, and a skyscraper is about one digit.'); return done(); }
      const d = oneOf(ds);
      ok('Four squares, all able to take the ' + d + alsoShared() + '.');
      let found = null;
      [[ROWS, rowOf, colOf, 'row'], [COLS, colOf, rowOf, 'column']].forEach(pair => {
        if (found) return;
        const lines = pair[0], along = pair[1], across = pair[2], word = pair[3];
        const groups = {};
        cells.forEach(i => { (groups[along(i)] = groups[along(i)] || []).push(i); });
        const keys = Object.keys(groups);
        if (keys.length !== 2 || keys.some(k => groups[k].length !== 2)) return;
        const g1 = groups[keys[0]], g2 = groups[keys[1]];
        g1.forEach(a1 => g2.forEach(a2 => {
          if (found) return;
          const b1 = g1.filter(i => i !== a1)[0], b2 = g2.filter(i => i !== a2)[0];
          if (across(a1) !== across(a2) || across(b1) === across(b2)) return;
          found = { lines: lines, word: word, floor: [a1, a2], roof: [b1, b2],
                    keys: keys.map(Number) };
        }));
      });
      if (!found) { bad('These four aren’t laid out like a skyscraper. That’s two lines of two ' +
        'that line up at one end and not the other. If they line up at both ends, it’s an X-Wing; ' +
        'if they don’t line up at all, it’s nothing.'); return done(); }
      const met = found.lines === ROWS ? COLS[colOf(found.floor[0])] : ROWS[rowOf(found.floor[0])];
      ok('Two ' + found.word + 's of two, lined up in ' + unitName(met) + '.');
      if (boxOf(found.roof[0]) === boxOf(found.roof[1])) {
        bad('The loose ends ' + andList(found.roof.map(cellName)) + ' are in the same box, ' +
          'which makes this a ' +
          'pointing pair, a simpler and different move.'); return done(); }
      ok('The loose ends ' + andList(found.roof.map(cellName)) +
         ' don’t line up and are in different boxes.');
      R.roof = found.roof;
      R.units = found.keys.map(k => found.lines[k]);
      R.units.forEach(u => {
        const clash = witness(u, d, cells);
        const unknown = blanks(u, cells, d);
        if (clash.length) bad('You’ve typed a third ' + d + ' at ' + listc(clash) + ' in ' +
          unitName(u) + ', so that line doesn’t have just two spots and the pattern falls apart.');
        else if (unknown.length) assume(unitName(u) + ' must have exactly two ' + d + 's, just these ' +
          'two. ' + unknown.length + ' of its squares ' + plural(unknown.length, 'is', 'are') +
          ' blank here.');
        else ok(unitName(u) + ' has exactly two ' + d + 's, and what you typed shows it.');
      });
      if (R.conditions.some(c => c.state === 'bad')) return done();
      R.lines = [[found.floor[0], found.roof[0], 'lead'], [found.floor[1], found.roof[1], 'lead'],
                 [found.floor[0], found.floor[1], 'cross']];
      const seen = [];
      for (let i = 0; i < 81; i++) {
        if (cells.indexOf(i) >= 0) continue;
        if (PEERS[found.roof[0]].has(i) && PEERS[found.roof[1]].has(i)) seen.push(i);
      }
      land(seen, d, cells);
      R.zoneText = 'One of ' + andList(found.roof.map(cellName)) + ' is the ' + d +
        ', so every square that sees both ' +
        'of them loses it: ' + seen.length + ' squares in all.';
      return done();
    }

    /* ---- XY-Wing ---- */
    if (id === 'xy_wing') {
      if (cells.length !== 3) { bad('An XY-Wing is three squares, and you’ve marked ' +
        cells.length + '.'); return done(); }
      const wrong = cells.filter(i => notes[i].size !== 2);
      if (wrong.length) { bad(listc(wrong) + ' ' + plural(wrong.length, 'has', 'have') + ' ' +
        wrong.map(i => notes[i].size).join('/') + ' marks. All three squares need exactly two.');
        return done(); }
      ok('Three squares, two marks each.');
      /* In one row, column or box any of the three can be the hinge. */
      const hinges = cells.filter(p => cells.every(i => i === p || PEERS[p].has(i)));
      const hinge = hinges.length ? choose(() => hinges) : undefined;
      if (hinge === undefined) {
        const pairs = [];
        cells.forEach(a => cells.forEach(b => {
          if (a < b && !PEERS[a].has(b)) pairs.push(cellName(a) + ' and ' + cellName(b));
        }));
        bad('None of them sees the other two: ' + pairs.join('; ') + ' don’t share a row, column or ' +
          'box. The hinge must see both wings.');
        return done();
      }
      const wings = cells.filter(i => i !== hinge);
      ok(cellName(hinge) + ' (' + digitsOf(hinge) + ') sees both ' +
         andList(wings.map(cellName)) + '.');
      const H = of(hinge), A = of(wings[0]), B = of(wings[1]);
      const zs = A.filter(x => B.indexOf(x) >= 0 && H.indexOf(x) < 0);
      if (zs.length !== 1) { bad('The wings are ' + A.join('/') + ' and ' + B.join('/') + ', and ' +
        'they share ' + (zs.length ? zs.length + ' digits the hinge doesn’t have' :
        'no digit the hinge doesn’t have') + '. They need exactly one: that shared digit is the ' +
        'whole point of the pattern.'); return done(); }
      const Z = zs[0];
      const X = A.filter(x => x !== Z)[0], Y = B.filter(x => x !== Z)[0];
      if (X === Y || H.indexOf(X) < 0 || H.indexOf(Y) < 0) {
        bad('The hinge is ' + H.join('/') + ', and the wings’ other digits are ' + X + ' and ' +
          Y + '. For the pattern to work, the hinge has to have one of each.'); return done(); }
      ok('Hinge ' + H.join('/') + ', wings ' + pair(X, Z) + ' and ' + pair(Y, Z) +
         ': whichever digit the hinge turns out to be, one wing is the ' + Z + '.');
      if (PEERS[wings[0]].has(wings[1])) {
        bad('The wings see each other too, and they mustn’t. All three squares are in ' + unitName(shared(cells)[0]) +
          ', so this is a naked triple, which is simpler and takes out more: the ' + sayList([X, Y, Z].sort()) + ' all go from the rest of it.');
        return done();
      }
      R.digits = [Z];
      R.pivot = hinge;
      R.wings = wings;
      R.lines = [[hinge, wings[0], 'lead'], [hinge, wings[1], 'lead']];
      const seen = [];
      for (let i = 0; i < 81; i++) {
        if (cells.indexOf(i) >= 0) continue;
        if (PEERS[wings[0]].has(i) && PEERS[wings[1]].has(i)) seen.push(i);
      }
      land(seen, Z, cells);
      R.zoneText = 'Every square that sees both wings loses the ' + Z + ': ' + seen.length +
        ' squares in all.';
      R.note = 'There’s nothing else to check: the three squares are the whole argument. ' +
        'All that’s left is finding the squares that see both wings.';
      return done();
    }

    bad('No audit for ' + id + '.');
    return done();
  }

  /* ---------------- aggregate ---------------- */
  function findAll(grid, notes) {
    const cand = effective(grid, notes);
    let all = [].concat(
      nakedSingles(grid, cand), hiddenSingles(grid, cand), locked(grid, cand),
      nakedSubset(grid, cand, 2), hiddenSubset(grid, cand, 2), nakedSubset(grid, cand, 3),
      hiddenSubset(grid, cand, 3),
      fish(grid, cand, 2), skyscraper(grid, cand), fish(grid, cand, 3), xyWing(grid, cand)
    );
    // de-duplicate identical findings (same id, same cells, same elims)
    const seen = new Set();
    all = all.filter(f => {
      const key = f.id + '|' + f.cells.slice().sort().join(',') + '|' +
                  f.elims.map(e => e.cell + ':' + e.digit).sort().join(',') + '|' + f.digits.join(',');
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
    all.sort((a, b) => a.rank - b.rank || b.elims.length - a.elims.length);
    return { findings: all, candidates: cand };
  }

  /* The cheapest move alone. The walks — the importer's, which the drill
     builder, catch-up and the maker all play a few hundred steps at a time —
     only ever read findAll(...).findings[0], and most of those steps are a
     single. So: the same detectors in the same rank order, stopping at the
     first rank that yields anything, and the best of that rank by
     eliminations, which is exactly what heads findAll's list. Nothing here is
     a detector, so nothing here can drift from the coach. */
  function cheapest(grid, notes) {
    const cand = effective(grid, notes);
    const ranks = [
      () => nakedSingles(grid, cand), () => hiddenSingles(grid, cand), () => locked(grid, cand),
      () => nakedSubset(grid, cand, 2), () => hiddenSubset(grid, cand, 2),
      /* one rank, so one step: the best of the two by eliminations, as findAll sorts them */
      () => nakedSubset(grid, cand, 3).concat(hiddenSubset(grid, cand, 3)),
      () => fish(grid, cand, 2), () => skyscraper(grid, cand), () => fish(grid, cand, 3), () => xyWing(grid, cand)
    ];
    for (const at of ranks) {
      const found = at();
      if (!found.length) continue;
      found.sort((a, b) => a.rank - b.rank || b.elims.length - a.elims.length);
      return found[0];
    }
    return null;
  }

  root.SudokuTech = { findAll, cheapest, effective, verify, audit, NAME, nakedSubset, hiddenSubset, fish, within };
})(typeof window !== 'undefined' ? window : globalThis);
