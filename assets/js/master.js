/* master.js — the tier above the nine.
 *
 * Thirteen more techniques, in the same finding shape techniques.js uses, so the
 * trainer's coach, the inspector and the check page can read them without
 * knowing which tier a move came from. Loaded on every page; only consulted
 * when the tier switch says Master (see tier.js).
 *
 * Four are the next size up of ones below: a quad is a pair or a triple with four
 * squares, a jellyfish an X-Wing with four lines, and an XYZ-Wing an XY-Wing
 * whose hinge has the third digit too. The first three are techniques.js's own
 * detectors, asked for four.
 *
 * What the other nine have in common, and why they are worth learning as a set:
 * seven of them are one idea — the STRONG LINK, a unit where a digit has exactly two
 * homes, so one of them is true. The skyscraper on the Advanced tier is already
 * two strong links sharing an end. A kite is two strong links whose near ends
 * share a box; colouring is the whole network of them at once; a W-Wing is one
 * strong link between two identical pairs; an AIC is the general form that
 * produces all of them. Learn the primitive and the names stop mattering.
 *
 * The other two — the unique rectangle and BUG+1 — argue from a different
 * place: that the puzzle has exactly one solution. index.html's uniqueness
 * footnote says why that is dangerous on a grid you may have corrupted, and it
 * is the reason those two are gated here: `findAll` will not offer either
 * unless the digits currently on the board still lead to exactly one solution.
 * That is the check the README asked for if anyone ever added them.
 *
 * Every elimination any of these produces is checked against the puzzle's
 * solution by the harness in tools/harvest-master.js before a figure of it is
 * ever drawn, and by the same bank walk the Advanced detectors are checked
 * with. An unsound detector here would be a confident wrong answer, which is
 * the one thing this site cannot ship.
 */
(function (root) {
  'use strict';

  const C = root.SudokuCore;
  const { ROWS, COLS, BOXES, UNITS, PEERS, rowOf, colOf, boxOf, cellName, unitName } = C;

  const NAME = {
    naked_quad: 'Naked quad', hidden_quad: 'Hidden quad', xyz_wing: 'XYZ-Wing', jellyfish: 'Jellyfish',
    unique_rect: 'Unique rectangle', bug: 'BUG+1', finned: 'Finned X-Wing',
    kite: '2-string kite', empty_rect: 'Empty rectangle', colouring: 'Simple colouring',
    w_wing: 'W-Wing', xy_chain: 'XY-chain', aic: 'AIC'
  };
  /* Rank continues techniques.js's scale, where 1 is a naked single and 10 the
     XY-Wing. The four that are a size up from one of those come straight after them,
     being the same search carried one further. After that the order is by what a move
     costs you to find, not by how clever it is: the two uniqueness moves are nearly
     free to spot, and the chain that could have found anything is last. */
  const RANK = {
    naked_quad: 11, hidden_quad: 12, xyz_wing: 13, jellyfish: 14,
    unique_rect: 15, bug: 16, finned: 17, kite: 18, empty_rect: 19,
    colouring: 20, w_wing: 21, xy_chain: 22, aic: 23
  };
  const IDS = Object.keys(RANK);
  const EXPLAIN = {
    naked_quad: 'Four squares in a unit holding only four candidates between them, though no square needs all four. Those four digits are used up, so the rest of the unit loses them.',
    hidden_quad: 'Four digits in a unit that can only go in the same four squares, though no square needs all four. Those squares must hold the four digits, so their other candidates go.',
    xyz_wing: 'A hinge square of X/Y/Z that sees one wing of X/Z and another of Y/Z, where the wings don’t see each other. One of the three must be Z, so any square that sees all three loses Z.',
    jellyfish: 'A swordfish with four lines: four rows where a digit fits only in the same four columns, two to four spots each (or the same with rows and columns swapped). The rows use up all four, so the rest of those columns lose the digit.',
    unique_rect: 'Four squares on the corners of a rectangle in two boxes, three of them holding just the same two candidates. If the fourth held only those two as well, the puzzle would have two solutions, so it loses them.',
    bug: 'Every unsolved square is down to two candidates except one, which has three. Of those three, the one that appears three times in that square’s row, column or box is the answer: without it, the puzzle would have more than one solution.',
    finned: 'An X-Wing with one or two extra spots in one of its lines, all inside one corner’s box. Its eliminations still hold, but only inside that box. With two extra spots, the corner beside them can even be missing.',
    kite: 'A row and a column with just two spots each for one digit, where one spot from each shares a box. Those two can’t both be the digit, so one of the other two ends must be, and any square that sees both loses it.',
    empty_rect: 'A box whose spots for a digit all lie on one of its rows and one of its columns, plus a line elsewhere with just two spots for that digit. Together they take the digit out of the one square where the two meet.',
    colouring: 'Follow one digit’s strong links across the board, colouring the spots in two alternating colours. If one colour turns up twice in a unit, every spot of that colour loses the digit; any square that sees both colours loses it too.',
    w_wing: 'Two squares holding the same two candidates, joined by a strong link on one of those digits. Either way, one of the pair must be the other digit, so any square that sees both loses it.',
    xy_chain: 'A chain of two-candidate squares, each sharing a digit with the next, that starts and ends on the same digit. One end or the other must be it, so any square that sees both ends loses it.',
    aic: 'A chain that alternates strong and weak links, starting and ending with a strong one. It proves at least one of its two ends is true, so anything that clashes with both ends can go.'
  };
  /* Anchors on master.html, for the coach's "read the full technique" link. */
  const LESSON = {
    naked_quad: 'naked-quad', hidden_quad: 'hidden-quad', xyz_wing: 'xyz-wing', jellyfish: 'jellyfish',
    unique_rect: 'unique-rectangle', bug: 'bug', finned: 'finned-fish', kite: 'kite',
    empty_rect: 'empty-rectangle', colouring: 'colouring', w_wing: 'w-wing',
    xy_chain: 'xy-chain', aic: 'aic'
  };

  /* ---------------- shared ---------------- */
  const list = cells => cells.map(cellName).join(', ');
  /* The same, read aloud: "r1c1, r2c2 and r3c3". For captions, where a bare
     comma list reads as one item too many. */
  const andList = cells => cells.length < 2 ? list(cells)
    : list(cells.slice(0, -1)) + ' and ' + cellName(cells[cells.length - 1]);
  const sees = (a, b) => PEERS[a].has(b);

  function spotsIn(g, cand, unit, d) {
    return unit.filter(i => !g[i] && cand[i].has(d));
  }

  /* A strong link: a unit where the digit has exactly two homes, so one of them
     is true. Seven of the techniques below are built out of these, which is why this
     is the first function in the file rather than a helper buried in one. */
  function strongLinks(g, cand, d) {
    const out = [], seen = new Set();
    UNITS.forEach(u => {
      const sp = spotsIn(g, cand, u, d);
      if (sp.length !== 2) return;
      const key = sp[0] + ':' + sp[1];
      if (seen.has(key)) return;          // a link can live in a row and a box both
      seen.add(key);
      out.push({ a: sp[0], b: sp[1], unit: u });
    });
    return out;
  }

  const seg = (a, b, style) => [a, b, style || 'lead'];

  /* ---------------- a size up ----------------
     The finder is the one that looks for two and for three. In a unit of eight empty
     squares each quad is the other seen from the far side, and in one of seven or
     fewer the nine have it already as a pair or a triple; the same goes for a
     jellyfish and the lines its digit has left. So all three are rare as the next
     move, and any of them that is there is worth having. */
  const T = root.SudokuTech;
  const ranked = found => found.map(f => Object.assign(f, { rank: RANK[f.id] }));
  const nakedQuad = (g, cand) => ranked(T.nakedSubset(g, cand, 4));
  const hiddenQuad = (g, cand) => ranked(T.hiddenSubset(g, cand, 4));
  const jellyfish = (g, cand) => ranked(T.fish(g, cand, 4));
  const SIZED = ['naked_quad', 'jellyfish'];

  /* The XY-Wing with the third digit in the hinge as well. The hinge can be the Z
     itself, so it isn't enough to see both wings: a square has to see all three. */
  function xyzWing(g, cand) {
    const out = [];
    for (let p = 0; p < 81; p++) {
      if (g[p] || cand[p].size !== 3) continue;
      const wings = [...PEERS[p]].filter(i => !g[i] && cand[i].size === 2 && [...cand[i]].every(d => cand[p].has(d)))
        .sort((a, b) => a - b);
      wings.forEach((a, k) => wings.slice(k + 1).forEach(b => {
        const both = [...cand[a]].filter(d => cand[b].has(d));
        if (both.length !== 1) return;          // the same two marks: a naked pair, or nothing
        if (sees(a, b)) return;                 // all three in one line or box: a naked triple, which takes out more
        const Z = both[0], X = [...cand[a]].find(d => d !== Z), Y = [...cand[b]].find(d => d !== Z);
        const elims = [];
        for (let i = 0; i < 81; i++) {
          if (!g[i] && cand[i].has(Z) && i !== p && i !== a && i !== b && sees(i, p) && sees(i, a) && sees(i, b)) elims.push({ cell: i, digit: Z });
        }
        if (!elims.length) return;
        out.push({
          id: 'xyz_wing', name: NAME.xyz_wing, family: 'Chain', rank: RANK.xyz_wing,
          digits: [Z], cells: [p, a, b], pivot: p, wings: [a, b], elims,
          units: [], lines: [seg(p, a), seg(p, b)], region: 'hinge ' + cellName(p),
          why: 'Hinge ' + cellName(p) + ' is ' + [...cand[p]].sort().join('/') + ' and sees ' + cellName(a) + ' (' + [...cand[a]].sort().join('/') +
               ') and ' + cellName(b) + ' (' + [...cand[b]].sort().join('/') + '). If the hinge is ' + X + ', ' + cellName(a) + ' is ' + Z +
               '; if it’s ' + Y + ', ' + cellName(b) + ' is ' + Z + '; and if it’s neither, it’s ' + Z + ' itself. So one of the three is ' +
               Z + ', and no square that sees all three can be.'
        });
      }));
    }
    return out;
  }

  /* ---------------- uniqueness ----------------
     Both of these reason from the puzzle having exactly one answer rather than
     from the marks in front of you, and both keep working — confidently, and
     wrongly — on a grid you have broken. `safe` is the gate: the digits on the
     board must still lead to exactly one solution. It cannot see a candidate
     you struck by mistake, so the lesson says plainly that these two are the
     only moves on the site that trust the puzzle rather than the grid. */
  function uniqueRect(g, cand, safe) {
    if (!safe) return [];
    const out = [];
    for (let r1 = 0; r1 < 9; r1++) for (let r2 = r1 + 1; r2 < 9; r2++) {
      for (let c1 = 0; c1 < 9; c1++) for (let c2 = c1 + 1; c2 < 9; c2++) {
        const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
        if (cells.some(i => g[i])) continue;
        /* Two boxes exactly. Four corners over four boxes are not a deadly
           pattern — the digits could not swap without leaving a box short. */
        if (new Set(cells.map(boxOf)).size !== 2) continue;
        const twos = cells.filter(i => cand[i].size === 2);
        if (twos.length < 2) continue;
        const pair = [...cand[twos[0]]].sort((a, b) => a - b);
        const [A, B] = pair;
        if (!cells.every(i => cand[i].has(A) && cand[i].has(B))) continue;
        const bare = cells.filter(i => cand[i].size === 2);
        const rest = cells.filter(i => cand[i].size > 2);

        /* Type 1 — three corners bare, the fourth carrying extras. If the
           fourth were only A/B the four could swap and the puzzle would have
           two answers, so it is one of its extras. */
        if (bare.length === 3 && rest.length === 1) {
          const t = rest[0];
          const elims = pair.filter(d => cand[t].has(d)).map(d => ({ cell: t, digit: d }));
          if (elims.length) out.push({
            id: 'unique_rect', name: NAME.unique_rect, family: 'Uniqueness', rank: RANK.unique_rect,
            kind: 'type 1', digits: pair, cells: cells.slice(), elims,
            units: [], lines: [seg(cells[0], cells[1]), seg(cells[2], cells[3]),
                               seg(cells[0], cells[2]), seg(cells[1], cells[3])],
            region: 'rows ' + (r1 + 1) + ' and ' + (r2 + 1) + ', columns ' + (c1 + 1) + ' and ' + (c2 + 1),
            why: andList(bare) + ' are all ' + A + '/' + B + ' on a rectangle in two boxes. If ' +
                 cellName(t) + ' were ' + A + ' or ' + B + ' as well, the four could swap and the ' +
                 'puzzle would have two solutions, so it must be one of its other candidates.'
          });
        }

        /* Type 2 — all four hold A/B, and two of them carry the same single
           extra. One of those two must be that extra, so anything seeing both
           loses it. */
        if (bare.length === 2 && rest.length === 2 &&
            rest.every(i => cand[i].size === 3)) {
          const e1 = [...cand[rest[0]]].filter(d => d !== A && d !== B)[0];
          const e2 = [...cand[rest[1]]].filter(d => d !== A && d !== B)[0];
          if (e1 === e2) {
            const elims = [];
            for (let i = 0; i < 81; i++) {
              if (g[i] || cells.indexOf(i) >= 0 || !cand[i].has(e1)) continue;
              if (sees(i, rest[0]) && sees(i, rest[1])) elims.push({ cell: i, digit: e1 });
            }
            if (elims.length) out.push({
              id: 'unique_rect', name: NAME.unique_rect, family: 'Uniqueness', rank: RANK.unique_rect,
              kind: 'type 2', digits: [e1], cells: cells.slice(), elims,
              units: [], lines: [seg(cells[0], cells[1]), seg(cells[2], cells[3]),
                                 seg(cells[0], cells[2]), seg(cells[1], cells[3])],
              region: 'rows ' + (r1 + 1) + ' and ' + (r2 + 1) + ', columns ' + (c1 + 1) + ' and ' + (c2 + 1),
              why: 'All four corners hold ' + A + '/' + B + ', and ' + andList(rest) + ' each have an ' +
                   'extra ' + e1 + '. One of those two has to be the ' + e1 + ', or the rectangle ' +
                   'could swap and the puzzle would have two solutions. So any square that sees both loses it.'
            });
          }
        }
      }
    }
    return out;
  }

  function bugPlusOne(g, cand, safe) {
    if (!safe) return [];
    let tri = -1;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const n = cand[i].size;
      if (n === 2) continue;
      if (n === 3 && tri < 0) { tri = i; continue; }
      return [];                       // any other size, and this is not the position
    }
    if (tri < 0) return [];
    /* Which of the three is the one holding the grave open? Not simply the one
       appearing three times in the odd cell's own units: a unit whose digits
       run 1, 3, 2 also has a three in it, and it also has a hidden single,
       which means the position is nothing like a grave. So the test is the
       definition itself — take the digit out and ask whether what is left is a
       bivalue universal grave, where every digit still needing a home in a unit
       has exactly two of them. Only then does removing it produce a board with
       an even number of answers, and only then is keeping it forced. */
    const isGrave = drop => {
      for (const u of UNITS) {
        for (let d = 1; d <= 9; d++) {
          let n = 0;
          for (const i of u) {
            if (g[i] || !cand[i].has(d)) continue;
            if (i === tri && d === drop) continue;
            n++;
          }
          if (n !== 0 && n !== 2) return false;
        }
      }
      return true;
    };
    for (const d of [...cand[tri]].sort((a, b) => a - b)) {
      if (!isGrave(d)) continue;
      return [{
        id: 'bug', name: NAME.bug, family: 'Uniqueness', rank: RANK.bug,
        digits: [d], cells: [tri], elims: [], placement: { cell: tri, digit: d },
        units: [], lines: [], region: cellName(tri),
        why: 'Every unsolved square has two candidates except ' + cellName(tri) + ', which has ' +
             'three. If you took the ' + d + ' out of it, every digit would have exactly two places ' +
             'in every unit, and a grid like that can\u2019t have just one solution. So ' +
             cellName(tri) + ' is the ' + d + '.'
      }];
    }
    return [];
  }

  /* ---------------- finned fish ----------------
     The X-Wing you had to throw away. One base line carries extra spots, and
     as long as they all sit in a single box the argument still runs: either
     the fish is real, or the digit is on one of the fins — and a cell that is
     both in the covered lines and in the fin's box loses it either way. */
  const cornerless = (d, kind, two, near, fins) => {
    const at = i => kind === 'row' ? colOf(i) : rowOf(i), beside = two.find(i => at(i) === at(near)), far = two.find(i => i !== beside);
    return 'This is a finned X-Wing with a corner missing. The ' + d + ' in ' + kind + ' ' + ((kind === 'row' ? rowOf(far) : colOf(far)) + 1) +
      ' is at ' + cellName(far) + ' or ' + cellName(beside) + '. If it’s at ' + cellName(beside) + ', ' + cellName(near) + ' can’t be the ' + d +
      ', so it’s on a fin, ' + cellName(fins[0]) + ' or ' + cellName(fins[1]) + '. So either ' + cellName(far) + ' is the ' + d +
      ' or a fin is, and any square that sees all three loses it.';
  };
  function finnedFish(g, cand) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      for (const [lines, cross, kind] of [[ROWS, COLS, 'row'], [COLS, ROWS, 'column']]) {
        const spots = lines.map(l => spotsIn(g, cand, l, d));
        const at = k => kind === 'row' ? colOf(k) : rowOf(k);
        const on = k => kind === 'row' ? rowOf(k) : colOf(k);
        for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) {
          /* A line with one spot is no side of an X-Wing: that spot is the digit. */
          if (spots[i].length < 2 || spots[j].length < 2) continue;
          if (spots[i].length + spots[j].length > 7) continue;
          const all = spots[i].concat(spots[j]);
          const xs = [...new Set(all.map(at))].sort((a, b) => a - b);
          if (xs.length < 3 || xs.length > 4) continue;   // 2 would be a plain X-Wing
          for (let a = 0; a < xs.length; a++) for (let b = a + 1; b < xs.length; b++) {
            const covers = [xs[a], xs[b]];
            const fins = all.filter(k => covers.indexOf(at(k)) < 0);
            if (!fins.length || fins.length > 3) continue;
            if (new Set(fins.map(boxOf)).size !== 1) continue;
            /* Every fin has to sit in ONE of the two base lines, and the other
               line has to be clean, or there is no fish left underneath. */
            if (new Set(fins.map(on)).size !== 1) continue;
            const fl = on(fins[0]), other = fl === i ? j : i;
            if (fl !== i && fl !== j) continue;
            if (spots[other].some(k => covers.indexOf(at(k)) < 0)) continue;
            const base = all.filter(k => covers.indexOf(at(k)) >= 0);
            const finBox = boxOf(fins[0]);
            if (spots[fl].every(k => boxOf(k) === finBox)) continue;   // the whole line in one box: claiming
            /* The corner beside the fins can be missing, as the argument never needs it.
               With one fin that is two lines of two: a skyscraper, and found as one. */
            const whole = base.length === 4;
            if (!whole && fins.length < 2) continue;
            const elims = [];
            covers.forEach(x => cross[x].forEach(k => {
              if (g[k] || !cand[k].has(d)) return;
              if (all.indexOf(k) >= 0) return;
              if (on(k) === i || on(k) === j) return;
              if (boxOf(k) !== finBox) return;
              elims.push({ cell: k, digit: d });
            }));
            if (!elims.length) continue;
            const sorted = base.slice().sort((x, y) => x - y);
            out.push({
              id: 'finned', name: NAME.finned, family: 'Single digit', rank: RANK.finned,
              digits: [d], cells: base.concat(fins), fins: fins.slice(), soloDigit: d,
              elims, units: [lines[i], lines[j]],
              lines: [seg(sorted[0], sorted[sorted.length - 1], 'cross')],
              region: kind + 's ' + (i + 1) + ' and ' + (j + 1),
              why: !whole ? cornerless(d, kind, spots[other], base.find(k => on(k) === fl), fins)
                 : 'The ' + d + 's in ' + kind + 's ' + (i + 1) + ' and ' + (j + 1) + ' would be an ' +
                   'X-Wing on ' + (kind === 'row' ? 'columns ' : 'rows ') +
                   covers.map(x => x + 1).join(' and ') + ' if it weren\u2019t for ' + andList(fins) + ', in ' +
                   'box ' + (finBox + 1) + '. So either the X-Wing is real or the ' + d + ' is on a fin, ' +
                   'and any square in that box and those ' +
                   (kind === 'row' ? 'columns' : 'rows') + ' loses it either way.'
            });
          }
        }
      }
    }
    return out;
  }

  /* ---------------- two strong links ----------------
     The kite. Two strong links whose near ends share a box cannot both be
     true there, so one of the far ends is the digit. The skyscraper is the
     same argument with the near ends sharing a line, which is why that one is
     on the Advanced tier and this one only fires when the ends are in a box
     without being on a line. */
  function kite(g, cand) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      const rows = [], cols = [];
      ROWS.forEach((u, li) => { const sp = spotsIn(g, cand, u, d); if (sp.length === 2) rows.push({ li, sp }); });
      COLS.forEach((u, li) => { const sp = spotsIn(g, cand, u, d); if (sp.length === 2) cols.push({ li, sp }); });
      rows.forEach(R => cols.forEach(K => {
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
          const nearR = R.sp[a], farR = R.sp[1 - a];
          const nearK = K.sp[b], farK = K.sp[1 - b];
          if (nearR === nearK || farR === farK) continue;
          if (boxOf(nearR) !== boxOf(nearK)) continue;
          if (rowOf(nearR) === rowOf(nearK) || colOf(nearR) === colOf(nearK)) continue;
          /* A line with both its spots in the box is claiming, which takes the other near end out. */
          if (boxOf(farR) === boxOf(nearR) || boxOf(farK) === boxOf(nearK)) continue;
          const elims = [];
          for (let i = 0; i < 81; i++) {
            if (g[i] || !cand[i].has(d)) continue;
            if ([nearR, farR, nearK, farK].indexOf(i) >= 0) continue;
            if (sees(i, farR) && sees(i, farK)) elims.push({ cell: i, digit: d });
          }
          if (!elims.length) continue;
          out.push({
            id: 'kite', name: NAME.kite, family: 'Single digit', rank: RANK.kite,
            digits: [d], cells: [farR, nearR, nearK, farK], roof: [farR, farK], soloDigit: d,
            elims, units: [ROWS[R.li], COLS[K.li]],
            lines: [seg(farR, nearR), seg(nearK, farK), seg(nearR, nearK, 'cross')],
            region: 'row ' + (R.li + 1) + ' and column ' + (K.li + 1),
            why: 'Row ' + (R.li + 1) + ' and column ' + (K.li + 1) + ' have two ' + d + 's each, and ' +
                 'their near ends, ' + cellName(nearR) + ' and ' + cellName(nearK) + ', share box ' +
                 (boxOf(nearR) + 1) + ', so they can\u2019t both be the ' + d + '. That means ' +
                 cellName(farR) + ' or ' + cellName(farK) + ' is, and any square that sees both loses it.'
          });
        }
      }));
    }
    return out;
  }

  /* ---------------- empty rectangle ----------------
     A box whose candidates for one digit all lie in one of its rows and one of
     its columns. That is a promise: the digit in this box is on that row or on
     that column. Cross it with a strong link and one cell pays. */
  function emptyRect(g, cand) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      const links = strongLinks(g, cand, d);
      BOXES.forEach((box, bi) => {
        const sp = spotsIn(g, cand, box, d);
        if (sp.length < 2) return;
        const rs = [...new Set(sp.map(rowOf))], cs = [...new Set(sp.map(colOf))];
        if (rs.length < 2 || cs.length < 2) return;    // one line only is a pointing pair
        rs.forEach(r => cs.forEach(c => {
          if (!sp.every(i => rowOf(i) === r || colOf(i) === c)) return;
          if (!sp.some(i => rowOf(i) === r && colOf(i) !== c)) return;
          if (!sp.some(i => colOf(i) === c && rowOf(i) !== r)) return;
          links.forEach(L => {
            [[L.a, L.b], [L.b, L.a]].forEach(([A, Z]) => {
              if (boxOf(A) === bi || boxOf(Z) === bi) return;
              /* Two ways round. A link down a COLUMN with one end on the box's
                 row kills where the far end's row crosses the box's column; a
                 link along a ROW with one end on the box's column kills where
                 the far end's column crosses the box's row. */
              let target = -1;
              if (colOf(A) === colOf(Z) && rowOf(A) === r && colOf(A) !== c) target = rowOf(Z) * 9 + c;
              else if (rowOf(A) === rowOf(Z) && colOf(A) === c && rowOf(A) !== r) target = r * 9 + colOf(Z);
              if (target < 0) return;
              if (g[target] || !cand[target].has(d)) return;
              if (boxOf(target) === bi) return;
              if (target === A || target === Z) return;
              if (sp.indexOf(target) >= 0) return;
              out.push({
                id: 'empty_rect', name: NAME.empty_rect, family: 'Single digit', rank: RANK.empty_rect,
                digits: [d], cells: sp.concat([A, Z]), soloDigit: d,
                elims: [{ cell: target, digit: d }],
                units: [box], lines: [seg(A, Z), seg(Z, target, 'cross')],
                region: 'box ' + (bi + 1) + ', row ' + (r + 1) + ' and column ' + (c + 1),
                why: 'In box ' + (bi + 1) + ', the ' + d + 's are all in row ' + (r + 1) + ' or column ' +
                     (c + 1) + ', so the box\u2019s ' + d + ' is on one of those two lines. ' + cellName(A) +
                     ' and ' + cellName(Z) + ' are a strong link: if ' + cellName(A) + ' is the ' + d +
                     ', the box\u2019s ' + d + ' must be in the ' + (rowOf(A) === r ? 'column' : 'row') + ', and if it isn\u2019t, ' + cellName(Z) +
                     ' is. Either way, ' + cellName(target) + ' loses the ' + d + '.'
              });
            });
          });
        }));
      });
    }
    return out;
  }

  /* ---------------- simple colouring ----------------
     Every strong link for one digit at once. Two-colour the network: two cells
     of one colour in a unit means that colour is false outright, and any cell
     seeing both colours cannot be the digit whichever colour is true. */
  function colouring(g, cand) {
    const out = [];
    for (let d = 1; d <= 9; d++) {
      const links = strongLinks(g, cand, d);
      if (links.length < 2) continue;
      const adj = new Map();
      links.forEach(L => {
        if (!adj.has(L.a)) adj.set(L.a, []);
        if (!adj.has(L.b)) adj.set(L.b, []);
        adj.get(L.a).push(L.b);
        adj.get(L.b).push(L.a);
      });
      const colour = new Map();
      [...adj.keys()].forEach(start => {
        if (colour.has(start)) return;
        const comp = [start];
        colour.set(start, 0);
        let broken = false;
        for (let qi = 0; qi < comp.length; qi++) {
          const cur = comp[qi];
          adj.get(cur).forEach(n => {
            if (colour.has(n)) {
              /* Strong links alternate by definition, so an odd cycle among
                 them means the position itself is already contradictory —
                 someone struck a candidate that was true. Colouring it would
                 hand out confident nonsense, so this walks away instead. */
              if (colour.get(n) === colour.get(cur)) broken = true;
              return;
            }
            colour.set(n, 1 - colour.get(cur));
            comp.push(n);
          });
        }
        if (broken || comp.length < 4) return;
        const A = comp.filter(i => colour.get(i) === 0), B = comp.filter(i => colour.get(i) === 1);
        const drawn = links.filter(L => comp.indexOf(L.a) >= 0)
                           .map(L => seg(L.a, L.b));

        /* Rule 1 — a colour twice in one unit. Both cannot be the digit, and
           they are the same colour, so that colour is false everywhere. */
        [[A, B], [B, A]].forEach(([same, ]) => {
          for (let x = 0; x < same.length; x++) for (let y = x + 1; y < same.length; y++) {
            if (!sees(same[x], same[y])) continue;
            const elims = same.map(i => ({ cell: i, digit: d }));
            out.push({
              id: 'colouring', name: NAME.colouring, family: 'Single digit', rank: RANK.colouring,
              digits: [d], cells: comp.slice(), soloDigit: d, elims, units: [], lines: drawn,
              region: comp.length + ' linked squares on the ' + d,
              why: cellName(same[x]) + ' and ' + cellName(same[y]) + ' are the same colour in the ' +
                   d + '’s chain, and they see each other. Each colour is all true or all false, and ' +
                   'these two can’t both be the ' + d + ', so that whole colour is false.'
            });
            return;
          }
        });

        /* Rule 2 — a cell outside the chain seeing both colours. One colour is
           true, so the digit is beside it either way. */
        const elims = [];
        for (let i = 0; i < 81; i++) {
          if (g[i] || !cand[i].has(d) || comp.indexOf(i) >= 0) continue;
          if (A.some(x => sees(i, x)) && B.some(x => sees(i, x))) elims.push({ cell: i, digit: d });
        }
        if (elims.length) out.push({
          id: 'colouring', name: NAME.colouring, family: 'Single digit', rank: RANK.colouring,
          digits: [d], cells: comp.slice(), soloDigit: d, elims, units: [], lines: drawn,
          region: comp.length + ' linked squares on the ' + d,
          why: 'The ' + d + '’s strong links join ' + comp.length + ' squares in a chain, coloured ' +
               'alternately. One colour is true, and ' + andList(elims.map(e => e.cell)) + ' ' +
               (elims.length === 1 ? 'sees' : 'see') + ' both colours, so whichever colour is true, ' +
               (elims.length === 1 ? 'it loses' : 'they lose') + ' the ' + d + '.'
        });
      });
    }
    return out;
  }

  /* ---------------- W-Wing ----------------
     Two cells reading the same two digits, with a strong link on one of them
     running between them. Whichever end of the link is true, one of the pair
     is forced onto the other digit. */
  function wWing(g, cand) {
    const out = [];
    const bi = [];
    for (let i = 0; i < 81; i++) if (!g[i] && cand[i].size === 2) bi.push(i);
    for (let x = 0; x < bi.length; x++) for (let y = x + 1; y < bi.length; y++) {
      const P = bi[x], Q = bi[y];
      if (sees(P, Q)) continue;
      const p = [...cand[P]].sort((a, b) => a - b), q = [...cand[Q]].sort((a, b) => a - b);
      if (p[0] !== q[0] || p[1] !== q[1]) continue;
      p.forEach((B, k) => {
        const A = p[1 - k];
        strongLinks(g, cand, B).forEach(L => {
          const ends = [[L.a, L.b], [L.b, L.a]];
          ends.forEach(([X, Y]) => {
            if (X === P || X === Q || Y === P || Y === Q) return;
            if (!sees(X, P) || !sees(Y, Q)) return;
            const elims = [];
            for (let i = 0; i < 81; i++) {
              if (g[i] || !cand[i].has(A) || i === P || i === Q) continue;
              if (sees(i, P) && sees(i, Q)) elims.push({ cell: i, digit: A });
            }
            if (!elims.length) return;
            out.push({
              id: 'w_wing', name: NAME.w_wing, family: 'Chain', rank: RANK.w_wing,
              digits: [A], cells: [P, X, Y, Q], roof: [P, Q], pivot: undefined,
              elims, units: [L.unit],
              lines: [seg(P, X, 'cross'), seg(X, Y), seg(Y, Q, 'cross')],
              region: cellName(P) + ' and ' + cellName(Q) + ', linked on the ' + B,
              why: cellName(P) + ' and ' + cellName(Q) + ' are both ' + p.join('/') + ', and ' +
                   cellName(X) + ' and ' + cellName(Y) + ' are the only ' + B + 's in ' + unitName(L.unit) +
                   '. One of those two is the ' + B + ', which rules out the ' + B + ' in ' +
                   (sees(X, P) ? cellName(P) : cellName(Q)) + ' or ' +
                   (sees(Y, Q) ? cellName(Q) : cellName(P)) + ', so one of the pair must be the ' + A +
                   ', and any square that sees both loses it.'
            });
          });
        });
      });
    }
    return out;
  }

  /* ---------------- XY-chain ----------------
     The XY-Wing with more links in it. Every cell holds two candidates and
     shares one with the next; if the first is not Z then the digits cascade
     along the chain and the last one is. */
  function xyChain(g, cand, cap) {
    const out = [];
    const bi = [];
    for (let i = 0; i < 81; i++) if (!g[i] && cand[i].size === 2) bi.push(i);
    const MAX = cap || 6;
    const between = new Map();
    const holds = (f, elims) => elims.every(e => f.elims.some(x => x.cell === e.cell));
    bi.forEach(start => {
      [...cand[start]].forEach(Z => {
        const other = [...cand[start]].find(x => x !== Z);
        const path = [start];
        (function walk(cur, need) {
          if (path.length > MAX) return;
          if (path.length >= 4) {
            /* It ends where the cascade FORCES a Z, not merely where a Z is
               still a candidate — `need` is the digit this square is pushed
               to, and the whole chain says nothing unless that digit is Z. */
            if (need === Z && cur !== start) {
              const a = start, b = cur;
              const key = Math.min(a, b) + ':' + Math.max(a, b) + ':' + Z;
              /* Its ends may see each other, but not all of it in one unit: that is a naked quad, or more. */
              if (!sees(a, b) || !UNITS.some(u => path.every(i => u.includes(i)))) {
                const elims = [];
                for (let i = 0; i < 81; i++) {
                  if (g[i] || !cand[i].has(Z) || path.indexOf(i) >= 0) continue;
                  if (sees(i, a) && sees(i, b)) elims.push({ cell: i, digit: Z });
                }
                /* One move is one chain, the shortest there is, however many ways round there
                   are between the same two ends. A longer one counts only if it takes out more:
                   a chain leaves its own squares alone. */
                if (!between.has(key)) between.set(key, []);
                const same = between.get(key);
                if (elims.length && !same.some(f => f.cells.length <= path.length && holds(f, elims))) {
                  const lines = [];
                  for (let k = 0; k + 1 < path.length; k++) lines.push(seg(path[k], path[k + 1]));
                  const longer = same.filter(f => f.cells.length > path.length && f.elims.every(e => elims.some(x => x.cell === e.cell)));
                  longer.forEach(f => { same.splice(same.indexOf(f), 1); out.splice(out.indexOf(f), 1); });
                  const chain = {
                    id: 'xy_chain', name: NAME.xy_chain, family: 'Chain', rank: RANK.xy_chain,
                    digits: [Z], cells: path.slice(), roof: [a, b], elims, units: [], lines,
                    region: path.length + ' two-mark squares, ' + cellName(a) + ' to ' + cellName(b),
                    why: 'Follow the chain ' + path.map(cellName).join(' → ') + ': each square ' +
                         'shares a digit with the next, and both ends can be ' + Z + '. If ' +
                         cellName(a) + ' isn’t the ' + Z + ', every square along the chain is forced in turn, and ' +
                         cellName(b) + ' ends up as the ' + Z + '. So one of them is, and any square that sees ' +
                         'both loses the ' + Z + '.'
                  };
                  same.push(chain);
                  out.push(chain);
                }
              }
            }
          }
          if (path.length >= MAX) return;
          bi.forEach(nxt => {
            if (path.indexOf(nxt) >= 0 || !sees(cur, nxt) || !cand[nxt].has(need)) return;
            const on = [...cand[nxt]].find(x => x !== need);
            path.push(nxt);
            walk(nxt, on);
            path.pop();
          });
        })(start, other);
      });
    });
    return out;
  }

  /* ---------------- AIC ----------------
     The general form, and the reason all but the two uniqueness moves above are
     worth learning as variations rather than as separate facts. A chain alternates strong
     links (one of these two is true) with weak ones (these two cannot both be
     true), starting and ending strong; that proves at least one end is true,
     and the eliminations follow from the two ends alone.

     Only searched when the cheaper detectors have come up empty — see findAll.
     It is the last resort by construction, and a full search on every keypress
     would cost more than the answer is worth. */
  /* A chain in words, in the usual notation: = is a strong link and − a weak
     one, and the first link of a chain is always strong. A chain through four
     spots has three links, which is why the count is one short of the path. */
  const chainText = path => path.map((p, k) =>
    (k ? (k % 2 ? ' = ' : ' − ') : '') + p.digit + ' in ' + cellName(p.cell)).join('');

  function aic(g, cand, limit) {
    const out = [];
    const key = (c, d) => c * 10 + d;
    /* strong: the two ends of a two-spot unit, and the two candidates of a
       two-candidate cell. */
    const strong = new Map();
    const add = (m, a, b) => { if (!m.has(a)) m.set(a, []); m.get(a).push(b); };
    for (let d = 1; d <= 9; d++) strongLinks(g, cand, d).forEach(L => {
      add(strong, key(L.a, d), { cell: L.b, digit: d, unit: L.unit });
      add(strong, key(L.b, d), { cell: L.a, digit: d, unit: L.unit });
    });
    for (let i = 0; i < 81; i++) {
      if (g[i] || cand[i].size !== 2) continue;
      const [x, y] = [...cand[i]];
      add(strong, key(i, x), { cell: i, digit: y, cellLink: true });
      add(strong, key(i, y), { cell: i, digit: x, cellLink: true });
    }
    const weakOf = (c, d) => {
      const res = [];
      PEERS[c].forEach(p => { if (!g[p] && cand[p].has(d)) res.push({ cell: p, digit: d }); });
      cand[c].forEach(e => { if (e !== d) res.push({ cell: c, digit: e }); });
      return res;
    };
    const MAX = 5;                      // links, so at most three strong ones
    let budget = 60000;                 // nodes visited, board-wide
    const found = new Set();
    const nodes = [];
    for (let i = 0; i < 81; i++) if (!g[i]) cand[i].forEach(d => nodes.push({ cell: i, digit: d }));

    for (const startNode of nodes) {
      if (out.length >= (limit || 6)) break;
      const path = [startNode];
      const used = new Set([key(startNode.cell, startNode.digit)]);
      (function walk(cur, depth, wantStrong) {
        if (out.length >= (limit || 6) || depth >= MAX || budget <= 0) return;
        const nexts = wantStrong ? (strong.get(key(cur.cell, cur.digit)) || [])
                                 : weakOf(cur.cell, cur.digit);
        for (const n of nexts) {
          const k = key(n.cell, n.digit);
          if (used.has(k)) continue;
          /* A weak link is only worth following if the node it lands on can
             carry the chain onward with a strong one. Without this the search
             fans out across every peer of every candidate and never returns. */
          if (!wantStrong && !(strong.get(k) || []).length) continue;
          if (--budget <= 0) return;
          used.add(k); path.push(n);
          if (wantStrong && path.length >= 4) {
            const A = path[0], B = n;
            const elims = [];
            if (A.digit === B.digit) {
              for (let i = 0; i < 81; i++) {
                if (g[i] || !cand[i].has(A.digit)) continue;
                if (path.some(p => p.cell === i)) continue;
                if (sees(i, A.cell) && sees(i, B.cell)) elims.push({ cell: i, digit: A.digit });
              }
            } else if (A.cell !== B.cell && sees(A.cell, B.cell)) {
              /* Different digits: if A held B's digit it would have to be the
                 other end too, and the two see each other. So each end loses
                 the other's digit. */
              if (cand[A.cell].has(B.digit)) elims.push({ cell: A.cell, digit: B.digit });
              if (cand[B.cell].has(A.digit)) elims.push({ cell: B.cell, digit: A.digit });
            } else if (A.cell === B.cell) {
              /* Both ends in one square: one of the two digits is true, so
                 every other candidate there dies. */
              cand[A.cell].forEach(e => {
                if (e !== A.digit && e !== B.digit) elims.push({ cell: A.cell, digit: e });
              });
            }
            if (elims.length) {
              const sig = path.map(p => key(p.cell, p.digit)).join('-');
              const rev = path.slice().reverse().map(p => key(p.cell, p.digit)).join('-');
              if (!found.has(sig) && !found.has(rev)) {
                found.add(sig);
                const lines = [];
                for (let k2 = 0; k2 + 1 < path.length; k2++) {
                  if (path[k2].cell !== path[k2 + 1].cell)
                    lines.push(seg(path[k2].cell, path[k2 + 1].cell, k2 % 2 ? 'cross' : 'lead'));
                }
                out.push({
                  id: 'aic', name: NAME.aic, family: 'Chain', rank: RANK.aic,
                  digits: [...new Set(path.map(p => p.digit))].sort((a, b) => a - b),
                  cells: [...new Set(path.map(p => p.cell))],
                  roof: [A.cell, B.cell], elims, units: [], lines,
                  chain: path.map(p => ({ cell: p.cell, digit: p.digit })),
                  region: (path.length - 1) + ' links, ' + (A.cell === B.cell
                    ? 'both ends in ' + cellName(A.cell)
                    : cellName(A.cell) + ' to ' + cellName(B.cell)),
                  why: 'The chain ' + chainText(path) + ' alternates strong links (=) and weak ones (−), ' +
                       'so at least one of its two ends is true. ' +
                       (A.digit === B.digit
                         ? 'Both ends are the ' + A.digit + ', so any square that sees both loses it.'
                         : A.cell === B.cell
                         ? 'Both ends are in ' + cellName(A.cell) + ', so it’s ' + Math.min(A.digit, B.digit) +
                           ' or ' + Math.max(A.digit, B.digit) + ', and its other candidates go.'
                         : 'The two ends see each other, so neither can hold the other’s digit.')
                });
              }
            }
          }
          walk(n, depth + 1, !wantStrong);
          used.delete(k); path.pop();
          if (out.length >= (limit || 6)) return;
        }
      })(startNode, 0, true);
    }
    return out;
  }

  /* ---------------- audit ----------------
     The check board's end of the master tier. Same contract as audit() in
     techniques.js — conditions the marks settle come back ok or bad, claims
     about squares you have not typed come back `assume` — but the tier makes
     the split sharper, because most of what is up here is a claim about a
     COUNT. A chain's links are strong links, and a strong link is the sentence
     "this unit has exactly two of these": something a fragment can never show
     you, and the whole reason a chain is hard to trust in play.

     So the honest yes on this tier is rare and worth having. The XY-chain can
     be settled outright. The unique rectangle never is, because it leans on the
     puzzle having one solution, which no board can show; and everything else
     comes back with its links listed as counts you still owe. */

  const audit = (notes, id, sel, grid) => SIZED.includes(id) ? T.audit(notes, id, sel, grid, NAME[id])
    : C.bestReading(choose => reading(notes, id, sel, grid, choose));
  function reading(notes, id, sel, grid, choose) {
    const marked = [];
    for (let i = 0; i < 81; i++) if (notes[i] && notes[i].size) marked.push(i);
    const src = (sel && sel.length ? sel.slice() : marked.slice());
    const cells = src.filter(i => notes[i] && notes[i].size).sort((a, b) => a - b);
    const of = i => [...notes[i]].sort((a, b) => a - b);
    const R = {
      id, name: NAME[id], cells, unmarked: src.filter(i => !(notes[i] && notes[i].size)),
      conditions: [], kills: [], zone: [], digits: [], lines: [], pivot: null,
      wings: [], roof: [], units: [], also: [], zoneText: '', note: ''
    };
    const cap = t => (/^r\d+c\d+/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1));
    const ok = t => (R.conditions.push({ state: 'ok', text: cap(t) }), true);
    const bad = t => (R.conditions.push({ state: 'bad', text: cap(t) }), true);
    const assume = t => (R.conditions.push({ state: 'assume', text: cap(t) }), true);
    /* Nothing could be asked, so there is no verdict: see audit() next door. */
    const none = (head, t) => { assume(t); R.verdict = 'none'; R.head = head; return R; };
    const done = () => {
      R.verdict = R.conditions.some(c => c.state === 'bad') ? 'no'
        : R.conditions.some(c => c.state === 'assume') ? 'maybe' : 'yes';
      if (R.verdict === 'no' && R.also.length) R.note = 'It isn’t one on the ' + R.also.join(' or the ') + ' either.';
      const s1 = new Set();
      R.zone = R.zone.filter(i => (s1.has(i) ? false : (s1.add(i), true)));
      const s2 = new Set();
      R.kills = R.kills.filter(k => {
        const key = k.cell + ':' + k.digit;
        return s2.has(key) ? false : (s2.add(key), true);
      });
      return R;
    };
    function land(region, d, skip) {
      region.forEach(i => {
        if (skip.indexOf(i) >= 0) return;
        if (notes[i] && notes[i].size) { if (notes[i].has(d)) R.kills.push({ cell: i, digit: d }); }
        else if (open(i, d)) R.zone.push(i);
      });
    }
    const seesBoth = (a, b, d, skip) => {
      const out = [];
      for (let i = 0; i < 81; i++) {
        if (skip.indexOf(i) >= 0) continue;
        if (sees(i, a) && sees(i, b)) out.push(i);
      }
      land(out, d, skip);
      return out;
    };
    const common = cs => {
      const out = [];
      for (let d = 1; d <= 9; d++) if (cs.every(i => notes[i].has(d))) out.push(d);
      return out;
    };
    const witness = (u, d, skip) => u.filter(i => skip.indexOf(i) < 0 && notes[i] && notes[i].has(d));
    const open = (i, d) => !grid || (!grid[i] && C.seenAt(grid, i, d) < 0);
    const blanks = (u, skip, d) => u.filter(i => skip.indexOf(i) < 0 &&
      !(notes[i] && notes[i].size) && open(i, d));
    const plural = (n, one, many) => (n === 1 ? one : many);
    /* The digit they are being read for, where they could be read for several. */
    const oneOf = ds => {
      const d = choose(() => ds);
      R.digits = [d];
      R.also = ds.filter(x => x !== d);
      return d;
    };
    const alsoShared = () => (R.also.length ? ' (they also share the ' + R.also.join('/') + '; the ' + R.digits[0] +
      ' is the one checked below)' : '');
    /* The unit where these two are the only spots for d, as far as what you typed
       goes, and one that is typed in full before one that isn't. Everything else
       in it counts against the link, a square of the pattern as much as any. */
    const linkUnit = (a, b, d) => {
      const us = UNITS.filter(u => u.includes(a) && u.includes(b) && !witness(u, d, [a, b]).length);
      return us.find(u => !blanks(u, [a, b], d).length) || us[0];
    };
    /* Every chain on this tier leans on strong links, and a fragment cannot
       prove one. This is the sentence that says so, once, in the same shape
       every time. */
    function linkCondition(u, d, skip) {
      const clash = witness(u, d, skip);
      if (clash.length) return bad('You’ve typed another ' + d + ' at ' + list(clash) + ' in ' +
        unitName(u) + ', so that isn’t a strong link: the chain needs exactly two ' + d + 's there.');
      const unknown = blanks(u, skip, d);
      if (unknown.length) return assume(unitName(u) + ' must have exactly two ' + d + 's, the two in ' +
        'the chain. ' + unknown.length + ' of its squares ' + plural(unknown.length, 'is', 'are') +
        ' blank here.');
      return ok(unitName(u) + ' has exactly two ' + d + 's, and what you typed shows it.');
    }

    /* ---- BUG+1: the one technique a fragment cannot support at all ---- */
    if (id === 'bug') {
      R.note = 'Use the Play page instead: on the Master tier the coach checks the whole ' +
               'position for it, and only offers it when the digits on the board still lead to ' +
               'exactly one solution.';
      return none('This board can’t settle a BUG+1.',
        'It’s about every unsolved square on the board: that all of them have two ' +
        'candidates except one, and that every digit has exactly two places in every unit. A ' +
        'handful of squares can’t show that either way.');
    }
    if (R.unmarked.length) return none('There’s nothing to check in ' +
      (cells.length ? 'some of those squares.' : 'those squares.'),
      list(R.unmarked) + ' ' + plural(R.unmarked.length, 'has no marks in it', 'have no marks in them') +
      '. Mark ' + plural(R.unmarked.length, 'it', 'them') + ', or leave ' +
      plural(R.unmarked.length, 'it', 'them') + ' out of the selection.');
    if (!cells.length) return none('Nothing to check yet.', 'Write some pencil marks in first.');

    /* ---- hidden quad: four digits with nowhere else to go. Four squares are never in
       a line and a box both, so there is one unit to ask about ---- */
    if (id === 'hidden_quad') {
      if (cells.length !== 4) { bad('A hidden quad is four squares, and you’ve marked ' + cells.length + '.'); return done(); }
      ok('Four squares.');
      const u = UNITS.find(x => cells.every(i => x.includes(i)));
      if (!u) { bad(andList(cells) + ' don’t share a row, column or box.'); return done(); }
      ok('They share ' + unitName(u) + '.');
      const held = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => cells.some(i => notes[i].has(d)));
      const free = held.filter(d => !witness(u, d, cells).length), gone = held.filter(d => !free.includes(d));
      if (free.length < 4) {
        bad((held.length < 4 ? 'They hold only ' + held.join('/') + ' between them, and'
          : gone.map(d => 'the ' + d + ' also fits ' + andList(witness(u, d, cells))).join(', ') + ', and') +
          ' a hidden quad needs four digits that fit nowhere else in ' + unitName(u) + '.');
        return done();
      }
      const four = choose(() => {
        const out = [];
        for (let m = 0; m < 1 << free.length; m++) {
          const ds = free.filter((d, k) => m >> k & 1);
          if (ds.length === 4 && cells.every(i => ds.some(d => notes[i].has(d)))) out.push(ds);
        }
        return out;
      });
      if (!four) { bad('There’s no four digits here that all four squares have a share of, so one of the squares isn’t part of it.'); return done(); }
      R.digits = four;
      R.units = [u];
      const said = four.slice(0, 3).join(', ') + ' and ' + four[3];
      const fits = four.map(d => cells.filter(i => notes[i].has(d))), part = T.within(fits);
      if (part) {
        const few = part.map(k => four[k]), where = cells.filter(i => few.some(d => notes[i].has(d)));
        bad(few.length === 1 ? 'The ' + few[0] + ' only fits ' + cellName(where[0]) + ', so it goes there: that’s a hidden single, and simpler.'
          : 'The ' + (few.length > 2 ? few[0] + ', ' + few[1] + ' and ' + few[2] : few.join(' and ')) + ' only fit ' + andList(where) +
            ', so they’re a hidden ' + (few.length > 2 ? 'triple' : 'pair') + ' without the rest. That’s the simpler move.');
        return done();
      }
      ok('Between them they can take ' + said + '.');
      const unknown = u.filter(i => four.some(d => blanks(u, cells, d).includes(i)));
      if (unknown.length) assume(said + ' must have nowhere else to go in ' + unitName(u) + '. ' + unknown.length + ' of its squares ' +
        plural(unknown.length, 'is', 'are') + ' blank here, and checking ' + plural(unknown.length, 'it', 'them') + ' is the whole move.' +
        (free.length > 4 ? ' More than one set of four still fits what you’ve typed, and at most one will be left.' : ''));
      else ok(said + ' have nowhere else to go in ' + unitName(u) + ', and what you typed shows it.');
      cells.forEach(i => notes[i].forEach(d => { if (!four.includes(d)) R.kills.push({ cell: i, digit: d }); }));
      R.zoneText = R.kills.length ? 'Every other mark in ' + andList(cells) + ' goes.'
        : 'Those four squares already hold nothing but ' + four.join('/') + ', so there’s nothing to delete. ' +
          'What you have is a naked quad, which tells you the same thing.';
      return done();
    }

    /* ---- XYZ-Wing ---- */
    if (id === 'xyz_wing') {
      if (cells.length !== 3) { bad('An XYZ-Wing is three squares, and you’ve marked ' + cells.length + '.'); return done(); }
      const three = cells.filter(i => notes[i].size === 3), two = cells.filter(i => notes[i].size === 2);
      if (three.length !== 1 || two.length !== 2) {
        bad(two.length === 3 ? 'All three have two marks, so if it’s anything it’s an XY-Wing.'
          : 'They have ' + cells.map(i => notes[i].size).join(', ') + ' marks. The hinge needs exactly three and each wing exactly two.');
        return done();
      }
      const hinge = three[0], H = of(hinge), [A, B] = two.map(of);
      ok('One square with three marks and two with two.');
      const blind = two.filter(i => !sees(i, hinge));
      if (blind.length) { bad('The hinge, ' + cellName(hinge) + ', doesn’t see ' + andList(blind) + ', and it has to see both wings.'); return done(); }
      ok(cellName(hinge) + ' (' + H.join('/') + ') sees both ' + andList(two) + '.');
      const odd = two.filter(i => of(i).some(d => !H.includes(d)));
      if (odd.length) { bad(andList(odd) + ' ' + plural(odd.length, 'has', 'have') + ' a mark the hinge doesn’t, so the hinge could be ' +
        'something that settles neither wing.'); return done(); }
      const both = A.filter(d => B.includes(d));
      if (both.length !== 1) { bad('The wings are both ' + A.join('/') + '. They need to share exactly one digit.'); return done(); }
      const Z = both[0];
      ok('The wings are ' + A.join('/') + ' and ' + B.join('/') + ', so whatever the hinge turns out to be, one of the three is the ' + Z + '.');
      if (sees(two[0], two[1])) {
        bad('The wings see each other too, and they mustn’t. All three squares are in ' + unitName(UNITS.find(u => cells.every(i => u.includes(i)))) +
          ', so this is a naked triple, which is simpler and takes out more: the ' + H[0] + ', ' + H[1] + ' and ' + H[2] + ' all go from the rest of it.');
        return done();
      }
      R.digits = [Z];
      R.pivot = hinge;
      R.wings = two;
      R.lines = two.map(w => [hinge, w, 'lead']);
      const all = [...PEERS[hinge]].filter(i => two.every(w => sees(i, w)));
      land(all, Z, cells);
      R.zoneText = 'Every square that sees all three loses the ' + Z + ': ' + all.length + ' ' + plural(all.length, 'square', 'squares') + ' in all.';
      R.note = 'There’s nothing else to check: the three squares are the whole argument. A square that sees only the two wings ' +
        'is safe, because the hinge might be the ' + Z + '.';
      return done();
    }

    /* ---- unique rectangle: everything it claims is in the four corners ---- */
    if (id === 'unique_rect') {
      if (cells.length !== 4) { bad('A unique rectangle is four corners, and you’ve marked ' +
        cells.length + '.'); return done(); }
      const rs = [...new Set(cells.map(rowOf))], cs = [...new Set(cells.map(colOf))];
      if (rs.length !== 2 || cs.length !== 2) { bad('These four don’t make a rectangle: they cover ' +
        rs.length + ' rows and ' + cs.length + ' columns.'); return done(); }
      ok('Four corners of a rectangle, rows ' + rs.map(x => x + 1).join(' and ') + ', columns ' +
         cs.map(x => x + 1).join(' and ') + '.');
      const bx = new Set(cells.map(boxOf));
      if (bx.size !== 2) { bad('The four corners are in ' + bx.size + ' boxes. The rectangle ' +
        'only works across exactly two: across four, the digits can’t swap without leaving a box short. ' +
        'This is the mistake that catches everyone out.'); return done(); }
      ok('They’re in exactly two boxes.');
      const pairs = common(cells);
      if (pairs.length < 2) { bad('The four corners share ' + (pairs.length ? 'only the ' + pairs[0] :
        'no digit') + '. A unique rectangle needs the same two candidates in all four.'); return done(); }
      const bare = cells.filter(i => notes[i].size === 2);
      const pool = bare.length ? of(bare[0]) : pairs.slice(0, 2);
      const [A, B] = pool;
      if (!cells.every(i => notes[i].has(A) && notes[i].has(B))) {
        bad('Not every corner can take both ' + A + ' and ' + B + '.'); return done(); }
      ok('All four can take ' + A + ' and ' + B + '.');
      R.digits = [A, B];
      R.lines = [[cells[0], cells[1], 'lead'], [cells[2], cells[3], 'lead'],
                 [cells[0], cells[2], 'lead'], [cells[1], cells[3], 'lead']];
      assume('This one relies on the puzzle having exactly one solution, not on the grid. It’s ' +
             'only safe on a puzzle you trust and a grid with no mistakes in it.');
      const extras = cells.filter(i => notes[i].size > 2);
      if (extras.length === 1) {
        ok('Three corners hold nothing but ' + A + '/' + B + ', and ' + cellName(extras[0]) +
           ' has ' + of(extras[0]).filter(d => d !== A && d !== B).join('/') + ' as well.');
        [A, B].forEach(d => { if (notes[extras[0]].has(d)) R.kills.push({ cell: extras[0], digit: d }); });
        R.zoneText = 'Type 1. ' + cellName(extras[0]) + ' loses ' + A + ' and ' + B + ', which leaves ' +
          'it with ' + of(extras[0]).filter(d => d !== A && d !== B).join('/') + '.';
      } else if (extras.length === 2 && extras.every(i => notes[i].size === 3)) {
        const e1 = of(extras[0]).filter(d => d !== A && d !== B)[0];
        const e2 = of(extras[1]).filter(d => d !== A && d !== B)[0];
        if (e1 !== e2) { bad('The two corners with extras have different ones (' + e1 + ' and ' + e2 +
          '), so nothing is forced. That’s a type 3 or 4 rectangle at best, and this only checks ' +
          'types 1 and 2.'); return done(); }
        ok(cellName(extras[0]) + ' and ' + cellName(extras[1]) + ' each have one extra ' + e1 + '.');
        R.digits = [e1];
        seesBoth(extras[0], extras[1], e1, cells);
        R.roof = extras.slice();
        R.zoneText = 'Type 2. One of ' + list(extras) + ' has to be the ' + e1 + ', so any square ' +
          'that sees both loses it.';
      } else {
        bad('For a type 1, exactly one corner has extras; for a type 2, exactly two, with one extra ' +
            'digit each. You have ' + extras.length + ' corners with extras.');
        return done();
      }
      return done();
    }

    /* ---- finned X-Wing ---- */
    if (id === 'finned') {
      if (cells.length < 4 || cells.length > 7) { bad('A finned X-Wing is the four corners plus its ' +
        'fins: four to seven squares. You’ve marked ' + cells.length + '.'); return done(); }
      const ds = common(cells);
      if (!ds.length) { bad('They don’t share a digit, and this pattern is about one digit.'); return done(); }
      const d = oneOf(ds);
      ok('All ' + cells.length + ' squares can take the ' + d + alsoShared() + '.');
      const layouts = [];
      [[ROWS, rowOf, colOf, 'row', 'column'], [COLS, colOf, rowOf, 'column', 'row']].forEach(cfg => {
        const [lines, on, at, word, crossWord] = cfg;
        const ls = [...new Set(cells.map(on))];
        if (ls.length !== 2) return;
        const xs = [...new Set(cells.map(at))].sort((a, b) => a - b);
        if (xs.length !== 3 && xs.length !== 4) return;
        for (let a = 0; a < xs.length; a++) for (let b = a + 1; b < xs.length; b++) {
          const covers = [xs[a], xs[b]];
          const fins = cells.filter(i => covers.indexOf(at(i)) < 0);
          if (!fins.length) continue;
          if (new Set(fins.map(boxOf)).size !== 1) continue;
          if (new Set(fins.map(on)).size !== 1) continue;
          const fl = on(fins[0]), other = ls.find(x => x !== fl);
          if (other === undefined) continue;
          if (cells.some(i => on(i) === other && covers.indexOf(at(i)) < 0)) continue;
          if (!cells.some(i => on(i) === fl && covers.indexOf(at(i)) >= 0)) continue;
          layouts.push({ lines, on, at, word, crossWord, ls, covers, fins, fl });
        }
      });
      const best = choose(() => layouts);
      if (!best) { bad('These aren’t laid out like a finned X-Wing: two lines whose spots, apart from the ' +
        'fins, line up in the same two places, with every fin in one box beside the pattern.'); return done(); }
      const bent = cells.filter(i => best.on(i) === best.fl), finned = boxOf(best.fins[0]);
      if (bent.every(i => boxOf(i) === finned)) { bad('The ' + d + 's in ' + best.word + ' ' + (best.fl + 1) + ' are all in box ' + (finned + 1) +
        ', so that’s claiming: simpler, and it takes out as much.'); return done(); }
      const corner = cells.length - best.fins.length === 4;
      if (!corner && best.fins.length < 2) { bad('That’s two ' + best.word + 's of two that line up at one end, which is a skyscraper. A finned X-Wing with ' +
        'a corner missing needs two fins beside the gap.'); return done(); }
      ok('Two ' + best.word + 's (' + best.ls.map(x => x + 1).sort().join(' and ') + ') lining up on ' +
         best.crossWord + 's ' + best.covers.map(x => x + 1).join(' and ') + ', with ' +
         list(best.fins) + ' left over' + (corner ? '.' : ' and the corner beside them missing. With two fins it still works.'));
      ok('The ' + plural(best.fins.length, 'fin is', 'fins are') + ' in box ' + (boxOf(best.fins[0]) + 1) +
         '. That’s what makes the eliminations work, and it limits them to that box.');
      best.ls.forEach(l => {
        const u = best.lines[l];
        const clash = witness(u, d, cells);
        if (clash.length) bad('You’ve typed another ' + d + ' at ' + list(clash) + ' in ' +
          unitName(u) + ', outside both the pattern and the fins, so there’s no X-Wing underneath.');
        else {
          const unknown = blanks(u, cells, d);
          if (unknown.length) assume(unitName(u) + ' must have no ' + d + ' outside these squares. ' +
            unknown.length + ' of its squares ' + plural(unknown.length, 'is', 'are') + ' blank here.');
          else ok(unitName(u) + ' has no other ' + d + ', and what you typed shows it.');
        }
      });
      if (R.conditions.some(c => c.state === 'bad')) return done();
      const finBox = boxOf(best.fins[0]);
      const region = [];
      best.covers.forEach(x => (best.at === colOf ? COLS[x] : ROWS[x]).forEach(i => {
        if (best.ls.indexOf(best.on(i)) >= 0) return;
        if (boxOf(i) !== finBox) return;
        region.push(i);
      }));
      land(region, d, cells);
      R.units = best.ls.map(l => best.lines[l]);
      R.zoneText = 'The ' + d + ' comes out of the part of ' + best.crossWord + 's ' +
        best.covers.map(x => x + 1).join(' and ') + ' inside box ' + (finBox + 1) +
        ', and nowhere else, because only those squares see every fin.';
      return done();
    }

    /* ---- 2-string kite ---- */
    if (id === 'kite') {
      if (cells.length !== 4) { bad('A kite is four squares: two in a row and two in a column. You’ve ' +
        'marked ' + cells.length + '.'); return done(); }
      const ds = common(cells);
      if (!ds.length) { bad('They don’t share a digit, and a kite is about one digit.'); return done(); }
      const d = oneOf(ds);
      ok('Four squares, all able to take the ' + d + alsoShared() + '.');
      const kites = [];
      cells.forEach(nr => cells.forEach(nk => {
        if (nr === nk) return;
        const fr = cells.find(i => i !== nr && i !== nk && rowOf(i) === rowOf(nr));
        const fk = cells.find(i => i !== nr && i !== nk && colOf(i) === colOf(nk));
        if (fr === undefined || fk === undefined || fr === fk) return;
        if (rowOf(nr) === rowOf(nk) || colOf(nr) === colOf(nk)) return;
        if (boxOf(nr) !== boxOf(nk)) return;
        kites.push({ nr, nk, fr, fk });
      }));
      const found = choose(() => kites);
      if (!found) { bad('These four aren’t a kite. A kite needs two on one row, two on one column, and ' +
        'the two near ends in the same box but not the same line.'); return done(); }
      const inside = [['Row ' + (rowOf(found.nr) + 1), found.fr], ['Column ' + (colOf(found.nk) + 1), found.fk]].find(x => boxOf(x[1]) === boxOf(found.nr));
      if (inside) { bad(inside[0] + ' has both its spots in box ' + (boxOf(found.nr) + 1) + ', so that’s claiming, which is simpler: the rest of the box loses the ' + d + '.'); return done(); }
      ok('Row ' + (rowOf(found.nr) + 1) + ' has ' + list([found.nr, found.fr]) + ', and column ' +
         (colOf(found.nk) + 1) + ' has ' + list([found.nk, found.fk]) + '.');
      ok('The near ends, ' + cellName(found.nr) + ' and ' + cellName(found.nk) + ', share box ' +
         (boxOf(found.nr) + 1) + ', so they can’t both be the ' + d + '.');
      linkCondition(ROWS[rowOf(found.nr)], d, [found.nr, found.fr]);
      linkCondition(COLS[colOf(found.nk)], d, [found.nk, found.fk]);
      if (R.conditions.some(c => c.state === 'bad')) return done();
      R.roof = [found.fr, found.fk];
      R.units = [ROWS[rowOf(found.nr)], COLS[colOf(found.nk)]];
      R.lines = [[found.fr, found.nr, 'lead'], [found.nk, found.fk, 'lead'],
                 [found.nr, found.nk, 'cross']];
      seesBoth(found.fr, found.fk, d, cells);
      R.zoneText = 'One of the far ends, ' + cellName(found.fr) + ' or ' + cellName(found.fk) + ', is the ' + d +
        ', so any square that sees both loses it.';
      return done();
    }

    /* ---- empty rectangle ---- */
    if (id === 'empty_rect') {
      if (cells.length < 4 || cells.length > 7) { bad('Mark the box’s spots for the digit and ' +
        'the two ends of the strong link: four to seven squares. You’ve marked ' + cells.length + '.');
        return done(); }
      const ds = common(cells);
      if (!ds.length) { bad('They don’t share a digit, and this pattern is about one digit.'); return done(); }
      const d = oneOf(ds);
      if (R.also.length) ok('All ' + cells.length + ' squares can take the ' + d + alsoShared() + '.');
      const layouts = [];
      [...new Set(cells.map(boxOf))].forEach(bi => {
        const inBox = cells.filter(i => boxOf(i) === bi);
        const out = cells.filter(i => boxOf(i) !== bi);
        if (inBox.length < 2 || out.length !== 2) return;
        const rs = [...new Set(inBox.map(rowOf))], cs = [...new Set(inBox.map(colOf))];
        rs.forEach(r => cs.forEach(c => {
          if (!inBox.every(i => rowOf(i) === r || colOf(i) === c)) return;
          if (!inBox.some(i => rowOf(i) === r && colOf(i) !== c)) return;
          if (!inBox.some(i => colOf(i) === c && rowOf(i) !== r)) return;
          [[out[0], out[1]], [out[1], out[0]]].forEach(([A, Z]) => {
            let target = -1, unit = null;
            if (colOf(A) === colOf(Z) && rowOf(A) === r && colOf(A) !== c) {
              target = rowOf(Z) * 9 + c; unit = COLS[colOf(A)];
            } else if (rowOf(A) === rowOf(Z) && colOf(A) === c && rowOf(A) !== r) {
              target = r * 9 + colOf(Z); unit = ROWS[rowOf(A)];
            }
            if (target < 0 || boxOf(target) === bi) return;
            layouts.push({ bi, r, c, A, Z, target, unit });
          });
        }));
      });
      const found = choose(() => layouts);
      if (!found) { bad('These aren’t laid out like an empty rectangle plus a link. The box’s ' +
        'spots must all lie on one row and one column, and the other two squares must be the only two ' +
        'spots on a line, with one end on that row or column.'); return done(); }
      ok('Box ' + (found.bi + 1) + '’s ' + d + 's are all in row ' + (found.r + 1) + ' or column ' +
         (found.c + 1) + ', so the box’s ' + d + ' is on one of them.');
      const box = BOXES[found.bi];
      const clash = witness(box, d, cells);
      if (clash.length) bad('You’ve typed ' + (String(d) === '8' ? 'an ' : 'a ') + d + ' at ' + list(clash) + ' in box ' +
        (found.bi + 1) + ', off both lines, so the box’s ' + d + ' isn’t limited to them.');
      else {
        const unknown = blanks(box, cells, d);
        if (unknown.length) assume('Box ' + (found.bi + 1) + ' must have no other ' + d + '. ' +
          unknown.length + ' of its squares ' + plural(unknown.length, 'is', 'are') + ' blank here.');
        else ok('Box ' + (found.bi + 1) + ' has no other ' + d + ', and what you typed shows it.');
      }
      linkCondition(found.unit, d, [found.A, found.Z]);
      if (R.conditions.some(c => c.state === 'bad')) return done();
      R.units = [box];
      R.lines = [[found.A, found.Z, 'lead'], [found.Z, found.target, 'cross']];
      land([found.target], d, cells);
      R.zoneText = 'It comes down to one square: ' + cellName(found.target) + '. If ' +
        cellName(found.A) + ' is the ' + d + ', the box’s ' + d + ' must be in ' +
        (rowOf(found.A) === found.r ? 'column ' + (found.c + 1) : 'row ' + (found.r + 1)) + '; if it isn’t, ' +
        cellName(found.Z) + ' is the ' + d + '. Either way, ' + cellName(found.target) +
        ' loses it.';
      return done();
    }

    /* ---- W-Wing ---- */
    if (id === 'w_wing') {
      if (cells.length !== 4) { bad('A W-Wing is four squares: the two with the same pair, and ' +
        'the two ends of the link between them. You’ve marked ' + cells.length + '.'); return done(); }
      const wings = [];
      cells.forEach(P => cells.forEach(Q => {
        if (P >= Q) return;
        if (notes[P].size !== 2 || notes[Q].size !== 2) return;
        const p = of(P), q = of(Q);
        if (p[0] !== q[0] || p[1] !== q[1] || sees(P, Q)) return;
        const rest = cells.filter(i => i !== P && i !== Q);
        if (rest.length !== 2) return;
        p.forEach((B, k) => {
          const A = p[1 - k];
          if (!rest.every(i => notes[i].has(B))) return;
          const [X, Y] = rest, turned = !(sees(X, P) && sees(Y, Q));
          if (turned && !(sees(Y, P) && sees(X, Q))) return;
          UNITS.filter(un => un.includes(X) && un.includes(Y)).forEach(u =>
            wings.push({ P, Q, A, B, X: turned ? Y : X, Y: turned ? X : Y, u }));
        });
      }));
      const found = choose(() => wings);
      if (!found) { bad('These four aren’t a W-Wing. Two of them must have the same two digits ' +
        'without seeing each other, and the other two must share a unit, both hold one of those ' +
        'digits, and each see one of the pair.'); return done(); }
      ok(cellName(found.P) + ' and ' + cellName(found.Q) + ' are both ' + found.A + '/' + found.B +
         ', and they don’t see each other.');
      ok(cellName(found.X) + ' and ' + cellName(found.Y) + ' share ' + unitName(found.u) +
         ', and each sees one of the pair.');
      /* The pair's own squares hold this digit too, so one of them in that unit
         is a third spot like any other. */
      linkCondition(found.u, found.B, [found.X, found.Y]);
      if (R.conditions.some(c => c.state === 'bad')) return done();
      R.digits = [found.A];
      R.roof = [found.P, found.Q];
      R.units = [found.u];
      R.lines = [[found.P, found.X, 'cross'], [found.X, found.Y, 'lead'], [found.Y, found.Q, 'cross']];
      /* The link's own squares can hold it too, and lose it like any other. */
      seesBoth(found.P, found.Q, found.A, [found.P, found.Q]);
      R.zoneText = cellName(found.P) + ' or ' + cellName(found.Q) + ' has to be the ' + found.A +
        ', so any square that sees both loses it.';
      return done();
    }

    /* ---- XY-chain: the one thing up here a fragment settles outright ---- */
    if (id === 'xy_chain') {
      if (cells.length < 3) { bad('A chain needs at least three squares, and you’ve marked ' +
        cells.length + '.'); return done(); }
      if (cells.length > 8) { bad('This can only put a chain of up to eight squares in order.');
        return done(); }
      const wrong = cells.filter(i => notes[i].size !== 2);
      if (wrong.length) { bad(list(wrong) + ' ' + plural(wrong.length, 'doesn’t have', 'don’t have') +
        ' exactly two marks. Every link in an XY-chain is a two-mark square.'); return done(); }
      ok(cells.length + ' squares, two marks each.');
      /* The selection is a set; the chain is an order. Find them, one for each two
         ends — every square used once, each seeing the next and sharing the digit
         it is forced to. */
      const chain = choose(() => {
        const chains = new Map();
        cells.forEach(start => of(start).forEach(Z => {
          const path = [start];
          (function walk(cur, need) {
            if (path.length === cells.length) {
              const ends = Z + ':' + [start, cur].sort((x, y) => x - y).join();
              if (need === Z && !chains.has(ends)) chains.set(ends, { path: path.slice(), Z });
              return;
            }
            cells.forEach(nxt => {
              if (path.indexOf(nxt) >= 0 || !sees(cur, nxt) || !notes[nxt].has(need)) return;
              path.push(nxt);
              walk(nxt, of(nxt).find(x => x !== need));
              path.pop();
            });
          })(start, of(start).find(x => x !== Z));
        }));
        return [...chains.values()];
      });
      if (!chain) { bad('These squares don’t make a chain: each has to see the next and have the digit ' +
        'the one before it is forced to be, and the two ends have to end up on the same digit.');
        return done(); }
      const a = chain.path[0], b = chain.path[chain.path.length - 1];
      const home = UNITS.find(u => cells.every(i => u.includes(i))), held = [...new Set([].concat(...cells.map(of)))].sort();
      if (home) {
        bad('All ' + cells.length + ' squares are in ' + unitName(home) + (held.length < cells.length
          ? ', and ' + held.join('/') + ' is too few digits to fill them. One of the marks is missing or wrong.'
          : ', and they hold only ' + held.join('/') + ', so this is ' + (cells.length === 3 ? 'a naked triple' : cells.length === 4 ? 'a naked quad' : 'a naked set') +
            ', which is simpler and takes out more: all of those go from the rest of it.'));
        return done();
      }
      ok('They make the chain ' + chain.path.map(cellName).join(' → ') + '.');
      ok('Both ends can be the ' + chain.Z + ': if ' + cellName(a) + ' isn’t, every square along the ' +
         'chain is forced in turn, and ' + cellName(b) + ' is.');
      R.digits = [chain.Z];
      R.roof = [a, b];
      R.cells = chain.path.slice();
      for (let k = 0; k + 1 < chain.path.length; k++) R.lines.push([chain.path[k], chain.path[k + 1], 'lead']);
      seesBoth(a, b, chain.Z, chain.path);
      R.zoneText = cellName(a) + ' or ' + cellName(b) + ' is the ' + chain.Z + ', so any square that sees both ' +
        'loses it.';
      R.note = (cells.length === 3 ? 'A chain of three is an XY-Wing, which is what the coach calls it. ' : '') + 'There’s nothing else to check. Every link is inside a square you ' +
        'typed, which makes this the one chain you can confirm from part of a grid.';
      return done();
    }

    /* ---- AIC ---- */
    if (id === 'aic') {
      if (cells.length < 3 || cells.length > 7) { bad('Mark the squares the chain runs through: ' +
        'three to seven of them. You’ve marked ' + cells.length + '.'); return done(); }
      /* Order the squares into an alternating chain. A link inside a square is
         strong only when the square has two marks; a link between squares is
         strong only if that unit has two spots, which a fragment cannot show —
         so those are found here and reported as assumptions below. A strong link
         will do for a weak one, never the other way about.

         `wantStrong` is the kind of link the next step must be, so a chain is
         finished when the step just taken was a STRONG one — that is, when the
         next one would be weak. Getting that the wrong way round accepts a
         chain ending on a weak link, which proves nothing at all.

         One for each two ends, as what a chain removes is read off those. A square
         can come up twice, on another digit, and both ends can be in one. */
      const key = n => n.cell * 10 + n.digit, chains = new Map(), known = new Map();
      const strongFrom = n => {
        if (known.has(key(n))) return known.get(key(n));
        const to = notes[n.cell].size === 2
          ? [{ cell: n.cell, digit: of(n.cell).find(d => d !== n.digit) }] : [];
        cells.forEach(c => {
          const unit = c !== n.cell && notes[c].has(n.digit) && linkUnit(n.cell, c, n.digit);
          if (unit) to.push({ cell: c, digit: n.digit, unit });
        });
        known.set(key(n), to);
        return to;
      };
      /* Only to where a strong link leads on, or it fans out over every mark. */
      const weakFrom = n => of(n.cell).filter(d => d !== n.digit).map(digit => ({ cell: n.cell, digit }))
        .concat(cells.filter(c => sees(c, n.cell) && notes[c].has(n.digit)).map(cell => ({ cell, digit: n.digit })))
        .filter(m => strongFrom(m).length);
      const look = longest => {
        let steps = 40000;
        cells.forEach(cell => of(cell).forEach(digit => {
          const path = [{ cell, digit }], used = new Set([key(path[0])]);
          (function walk(cur, wantStrong) {
            if (!wantStrong && path.length >= 4 && new Set(path.map(n => n.cell)).size === cells.length) {
              const ends = [key(path[0]), key(cur)].sort((x, y) => x - y).join(), had = chains.get(ends);
              if (!had || path.length < had.length) chains.set(ends, path.slice());
            }
            if (path.length >= longest || steps-- < 0) return;
            (wantStrong ? strongFrom(cur) : weakFrom(cur)).forEach(n => {
              if (used.has(key(n))) return;
              used.add(key(n)); path.push(n);
              walk(n, !wantStrong);
              path.pop(); used.delete(key(n));
            });
          })(path[0], true);
        }));
      };
      const chain = choose(() => {
        look(6);
        if (!chains.size && cells.length > 3) look(2 * cells.length);
        return [...chains.values()];
      });
      if (!chain) { bad('These squares don’t make an alternating chain. Strong and weak links ' +
        'have to alternate, and it has to start and end with a strong one: inside a two-mark square, ' +
        'or between two squares that are the only places for a digit in some unit.'); return done(); }
      const A = chain[0], B = chain[chain.length - 1];
      ok('The chain is ' + chainText(chain) + '.');
      ok('Strong links (=) and weak ones (−) alternate, and it starts and ends with a strong one, so at ' +
         'least one end is true.');
      chain.forEach((n, k) => { if (n.unit) linkCondition(n.unit, n.digit, [chain[k - 1].cell, n.cell]); });
      R.digits = [...new Set(chain.map(n => n.digit))].sort((a, b) => a - b);
      R.cells = [...new Set(chain.map(n => n.cell))];
      R.roof = [A.cell, B.cell];
      for (let k = 0; k + 1 < chain.length; k++) {
        if (chain[k].cell !== chain[k + 1].cell)
          R.lines.push([chain[k].cell, chain[k + 1].cell, k % 2 ? 'cross' : 'lead']);
      }
      if (A.digit === B.digit) {
        seesBoth(A.cell, B.cell, A.digit, R.cells);
        R.zoneText = 'Both ends are the ' + A.digit + ', so every square that sees ' + cellName(A.cell) +
          ' and ' + cellName(B.cell) + ' loses it.';
      } else if (A.cell === B.cell) {
        of(A.cell).forEach(d => {
          if (d !== A.digit && d !== B.digit) R.kills.push({ cell: A.cell, digit: d });
        });
        R.zoneText = 'Both ends are in ' + cellName(A.cell) + ', so it’s ' + A.digit + ' or ' +
          B.digit + ', and every other mark in it goes.';
      } else if (sees(A.cell, B.cell)) {
        if (notes[A.cell].has(B.digit)) R.kills.push({ cell: A.cell, digit: B.digit });
        if (notes[B.cell].has(A.digit)) R.kills.push({ cell: B.cell, digit: A.digit });
        R.zoneText = 'The ends have different digits and see each other, so neither can hold the ' +
          'other’s: ' + cellName(A.cell) + ' loses the ' + B.digit + ' and ' + cellName(B.cell) +
          ' loses the ' + A.digit + '.';
      } else {
        R.zoneText = 'The two ends have different digits and don’t see each other, so the chain is ' +
          'correct but removes nothing. Extend it, or start it somewhere else.';
      }
      return done();
    }

    /* ---- simple colouring ---- */
    if (id === 'colouring') {
      if (cells.length < 4) { bad('Colouring needs a chain: at least four squares linked in ' +
        'pairs. You’ve marked ' + cells.length + '.'); return done(); }
      const ds = common(cells);
      if (!ds.length) { bad('They don’t share a digit, and colouring works on one digit.'); return done(); }
      const d = oneOf(ds);
      ok('All ' + cells.length + ' squares can take the ' + d + alsoShared() + '.');
      /* Two squares count as a link here when nothing else you have typed in
         their unit can take the digit. That is a strong link as far as the
         fragment goes, and every one of them is listed below as a count. */
      const links = [];
      for (let a = 0; a < cells.length; a++) for (let b = a + 1; b < cells.length; b++) {
        const unit = linkUnit(cells[a], cells[b], d);
        if (unit) links.push({ a: cells[a], b: cells[b], unit, sure: !blanks(unit, [cells[a], cells[b]], d).length });
      }
      if (links.length < 2) { bad('Only ' + links.length + ' of these squares pair up in a unit, ' +
        'so there’s no chain to colour.'); return done(); }
      /* Every square the links reach, in two colours, or null when one comes out both. */
      const paint = set => {
        const colour = new Map([[set[0].a, 0]]);
        for (let changed = true; changed;) {
          changed = false;
          for (const { a, b } of set) {
            if (colour.has(a) && colour.has(b)) { if (colour.get(a) === colour.get(b)) return null; continue; }
            if (!colour.has(a) && !colour.has(b)) continue;
            if (colour.has(a)) colour.set(b, 1 - colour.get(a)); else colour.set(a, 1 - colour.get(b));
            changed = true;
          }
        }
        return colour;
      };
      /* The links your marks prove, if they reach every square: two squares of one
         colour can see each other, and a unit still to be typed in isn't a link then.
         Otherwise every one that could be. */
      const sure = links.filter(L => L.sure), proven = sure.length ? paint(sure) : new Map();
      if (!proven) { bad('The links you’ve marked can’t be coloured in two colours: following them round ' +
        'gives one square both colours. On a real board, that means an elimination somewhere was ' +
        'wrong.'); return done(); }
      const whole = proven.size === cells.length, used = whole ? sure : links, colour = whole ? proven : paint(links);
      if (!colour) {
        const owed = [...new Set(links.filter(L => !L.sure).map(L => unitName(L.unit)))];
        assume('Followed all the way round, these links give one square both colours, so they can’t all be ' +
          'links: ' + (owed.length > 1 ? 'at least one of ' + owed.slice(0, -1).join(', ') + ' and ' : '') +
          owed[owed.length - 1] + ' has a third ' + d + '. Mark the rest of the ' + d + 's there and ask again.');
        R.zoneText = 'Which squares lose the ' + d + ' depends on which of those isn’t a link.';
        return done();
      }
      const loose = cells.filter(i => !colour.has(i));
      if (loose.length) { bad(list(loose) + ' ' + plural(loose.length, 'is', 'are') +
        ' not linked to the rest, so the chain doesn’t reach ' + plural(loose.length, 'it', 'them') +
        '.'); return done(); }
      ok('They colour alternately: ' + list(cells.filter(i => colour.get(i) === 0)) + ' one colour, ' +
         list(cells.filter(i => colour.get(i) === 1)) + ' the other.');
      used.forEach(L => linkCondition(L.unit, d, [L.a, L.b]));
      if (R.conditions.some(c => c.state === 'bad')) return done();
      R.lines = used.map(L => [L.a, L.b, 'lead']);
      const A = cells.filter(i => colour.get(i) === 0), B = cells.filter(i => colour.get(i) === 1);
      let trap = null;
      [A, B].forEach(same => {
        if (trap) return;
        for (let x = 0; x < same.length; x++) for (let y = x + 1; y < same.length; y++)
          if (sees(same[x], same[y])) { trap = { same, pair: [same[x], same[y]] }; return; }
      });
      if (trap) {
        ok(list(trap.pair) + ' are the same colour and see each other, so that whole colour is false.');
        trap.same.forEach(i => R.kills.push({ cell: i, digit: d }));
        R.zoneText = 'Each colour is all true or all false. These two can’t both be the ' + d + ', so ' +
          'every square in their colour loses it.';
        return done();
      }
      const region = [];
      for (let i = 0; i < 81; i++) {
        if (cells.indexOf(i) >= 0) continue;
        if (A.some(x => sees(i, x)) && B.some(x => sees(i, x))) region.push(i);
      }
      land(region, d, cells);
      R.zoneText = region.length
        ? 'One colour is true. Any square that sees both colours loses the ' + d + ', whichever it is.'
        : 'The colouring is correct, but nothing sees both colours, so as it stands it removes ' +
          'nothing. Extend it with another link and try again.';
      return done();
    }

    bad('No audit for ' + id + '.');
    return done();
  }

  /* ---------------- aggregate ----------------
     Cheap first, and the chain search last and conditionally: an AIC that
     exists on a board where a naked single also exists is not information, it
     is noise, and finding it costs more than every other detector combined. */
  function findAll(grid, notes, opts) {
    const cand = T.effective(grid, notes);
    /* On a board with several wrong digits the count can take minutes, and a
       count that was not finished is not a yes. */
    const effort = { left: 200000 };
    const safe = C.solve(grid, 2, effort).length === 1 && effort.left > 0;
    let all = [].concat(
      nakedQuad(grid, cand), hiddenQuad(grid, cand), xyzWing(grid, cand), jellyfish(grid, cand),
      uniqueRect(grid, cand, safe), bugPlusOne(grid, cand, safe),
      finnedFish(grid, cand), kite(grid, cand), emptyRect(grid, cand),
      colouring(grid, cand), wWing(grid, cand), xyChain(grid, cand)
    );
    const base = (opts && opts.base) || [];
    if (!all.length && !base.length) all = all.concat(aic(grid, cand));
    const seen = new Set();
    all = all.filter(f => {
      const k = f.id + '|' + f.cells.slice().sort((a, b) => a - b).join(',') + '|' +
                f.elims.map(e => e.cell + ':' + e.digit).sort().join(',');
      if (seen.has(k)) return false;
      seen.add(k); return true;
    });
    all.sort((a, b) => a.rank - b.rank || b.elims.length - a.elims.length);
    return { findings: all, candidates: cand, unique: safe };
  }

  root.SudokuMaster = {
    findAll, audit, NAME, EXPLAIN, LESSON, RANK, IDS,
    nakedQuad, hiddenQuad, xyzWing, jellyfish, strongLinks, uniqueRect, bugPlusOne, finnedFish, kite, emptyRect, colouring,
    wWing, xyChain, aic
  };
})(typeof window !== 'undefined' ? window : globalThis);
