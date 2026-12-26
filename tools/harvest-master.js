/* harvest-master.js — the positions the Master pages are drawn from.
 *
 * The Advanced pages get their figures from tools/engine.py, which carries a
 * second implementation of the nine detectors. That was tolerable for nine and
 * is not for eighteen: a chain detector written twice is a chain detector that
 * disagrees with itself, and the disagreement would surface as a figure
 * claiming an elimination the trainer will not make.
 *
 * So the master tier has ONE implementation — assets/js/master.js, the one the
 * trainer runs — and this script walks real puzzles with it and writes down
 * what it finds. The Python generators render from the JSON; they do no
 * detecting of their own. Rebuilding the figures needs a JS runtime; redrawing
 * the pages does not, which is why the JSON is committed.
 *
 *   node tools/harvest-master.js > tools/master-examples.json
 *
 * With no node to hand, open dev/harvest.html in a browser and copy what it
 * prints. Either way, every instance written out has been checked against its
 * puzzle's solution first: nothing reaches a figure that would delete a digit
 * the answer needs.
 *
 * A near miss here is a real position that fails one condition of the
 * technique it is filed under — a rectangle over four boxes, fins in two
 * boxes, a chain that comes back on the wrong digit. Nothing is manufactured
 * by editing a grid, and each one is checked to contain no genuine instance of
 * its technique in the part of the board its figure will show.
 */
(function (root) {
  'use strict';

  function harvest(C, T, M, bank, opts) {
    opts = opts || {};
    const WANT_YES = opts.yes || 18;     // six for the page's own nine, and the lot for figures.js
    const WANT_NO = opts.no || 12;
    const PASSES = opts.passes || 20;
    const { ROWS, COLS, BOXES, UNITS, PEERS, rowOf, colOf, boxOf, cellName } = C;
    const sees = (a, b) => PEERS[a].has(b);
    const spots = (g, cand, u, d) => u.filter(i => !g[i] && cand[i].has(d));

    /* ---- puzzles: the bank, and the same puzzles seen from other angles.
       Transposing and relabelling gives a board with the same logic in a
       different orientation, which is all these figures need to stop looking
       like nine views of one position. */
    let seed = 20260909;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    function shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    }
    function transform(p, s, plain) {
      if (plain) return [p.slice(), s.slice()];
      const perm = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      const rowP = [], colP = [];
      shuffle([0, 1, 2]).forEach(b => shuffle([0, 1, 2]).forEach(x => rowP.push(b * 3 + x)));
      shuffle([0, 1, 2]).forEach(b => shuffle([0, 1, 2]).forEach(x => colP.push(b * 3 + x)));
      const flip = rnd() < 0.5;
      const map = grid => {
        const out = new Array(81).fill(0);
        for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
          const v = grid[rowP[r] * 9 + colP[c]];
          out[flip ? c * 9 + r : r * 9 + c] = v ? perm[v - 1] : 0;
        }
        return out;
      };
      return [map(p), map(s)];
    }

    /* The squares that would lose this digit if the near miss were the thing it
       looks like. A figure of a chain shows them, as it shows the ones a real one
       clears: without them a no is always a square or two short of a yes. */
    const lose = (g, cand, a, b, d, but) => {
      const out = [];
      for (let i = 0; i < 81; i++) {
        if (!g[i] && but.indexOf(i) < 0 && cand[i].has(d) && cand[i].size <= 4 && sees(i, a) && sees(i, b)) out.push(i);
      }
      return out.slice(0, 2);
    };

    /* ---- near misses. Each is a real configuration that fails exactly one
       condition of the technique it is filed under, and each says which. */
    function nearUniqueRect(g, cand) {
      const out = [];
      for (let r1 = 0; r1 < 9; r1++) for (let r2 = r1 + 1; r2 < 9; r2++)
        for (let c1 = 0; c1 < 9; c1++) for (let c2 = c1 + 1; c2 < 9; c2++) {
          const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
          if (cells.some(i => g[i])) continue;
          if (new Set(cells.map(boxOf)).size !== 4) continue;   // the whole point
          const bare = cells.filter(i => cand[i].size === 2);
          if (bare.length < 2) continue;
          const pair = [...cand[bare[0]]].sort((a, b) => a - b);
          if (!cells.every(i => pair.every(d => cand[i].has(d)))) continue;
          if (!bare.every(i => [...cand[i]].sort((a, b) => a - b).join() === pair.join())) continue;
          out.push({
            cells, digits: pair, elims: [], bad: null,
            miss: 'the four corners are in four different boxes. The rectangle only works ' +
                  'across two: across four, the digits can’t swap without leaving a box short. ' +
                  'This is the mistake that catches everyone out'
          });
        }
      return out;
    }

    function nearFinned(g, cand) {
      const out = [];
      for (let d = 1; d <= 9; d++) {
        for (const [lines, kind] of [[ROWS, 'row'], [COLS, 'column']]) {
          const sp = lines.map(l => spots(g, cand, l, d));
          const at = k => kind === 'row' ? colOf(k) : rowOf(k);
          for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) {
            if (sp[i].length < 2 || sp[j].length < 2) continue;
            const all = sp[i].concat(sp[j]);
            if (all.length > 6) continue;
            const xs = [...new Set(all.map(at))].sort((a, b) => a - b);
            if (xs.length !== 3) continue;
            for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
              const covers = [xs[a], xs[b]];
              const fins = all.filter(k => covers.indexOf(at(k)) < 0);
              if (fins.length < 2) continue;
              if (new Set(fins.map(boxOf)).size === 1) continue;   // that one works
              out.push({
                cells: all, digits: [d], elims: [], bad: fins[0], soloDigit: d,
                miss: 'the extra spots, ' + fins.slice(0, -1).map(cellName).join(', ') + ' and ' +
                      cellName(fins[fins.length - 1]) + ', are in ' +
                      ({ 2: 'two', 3: 'three' })[new Set(fins.map(boxOf)).size] + ' different boxes. Fins only help when they’re ' +
                      'all in one box, because only a square that sees every fin can lose the digit'
              });
            }
          }
        }
      }
      return out;
    }

    function nearKite(g, cand) {
      const out = [];
      for (let d = 1; d <= 9; d++) {
        const rows = [], cols = [];
        ROWS.forEach((u, li) => { const s = spots(g, cand, u, d); if (s.length === 2) rows.push({ li, s }); });
        COLS.forEach((u, li) => { const s = spots(g, cand, u, d); if (s.length === 2) cols.push({ li, s }); });
        rows.forEach(R => cols.forEach(K => {
          for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
            const nr = R.s[a], fr = R.s[1 - a], nk = K.s[b], fk = K.s[1 - b];
            if (nr === nk || fr === fk) return;
            if (boxOf(nr) === boxOf(nk)) return;
            if (rowOf(nr) === rowOf(nk) || colOf(nr) === colOf(nk)) return;
            if (sees(fr, fk)) return;
            out.push({
              cells: [fr, nr, nk, fk], digits: [d], elims: [], bad: nr, soloDigit: d,
              miss: 'the near ends, ' + cellName(nr) + ' and ' + cellName(nk) + ', don’t see each ' +
                    'other (they share no row, column or box), so nothing stops both being the ' + d +
                    ', and the far ends prove nothing'
            });
          }
        }));
      }
      return out;
    }

    function nearEmptyRect(g, cand) {
      const out = [];
      for (let d = 1; d <= 9; d++) {
        BOXES.forEach((box, bi) => {
          const sp = spots(g, cand, box, d);
          if (sp.length < 3 || sp.length > 5) return;
          const rs = [...new Set(sp.map(rowOf))], cs = [...new Set(sp.map(colOf))];
          if (rs.length < 2 || cs.length < 2) return;
          let fits = false;
          rs.forEach(r => cs.forEach(c => {
            if (sp.every(i => rowOf(i) === r || colOf(i) === c)) fits = true;
          }));
          if (fits) return;
          out.push({
            cells: sp, digits: [d], elims: [], bad: null, soloDigit: d,
            miss: 'box ' + (bi + 1) + '’s ' + d + 's don’t all lie on one row and one column. ' +
                  'Without that, you can’t say “the ' + d + ' is on this line or that one”, so ' +
                  'there’s nothing to combine with a strong link'
          });
        });
      }
      return out;
    }

    function nearColouring(g, cand) {
      const out = [];
      for (let d = 1; d <= 9; d++) {
        const links = M.strongLinks(g, cand, d);
        if (links.length < 3) continue;
        const adj = new Map();
        links.forEach(L => {
          if (!adj.has(L.a)) adj.set(L.a, []);
          if (!adj.has(L.b)) adj.set(L.b, []);
          adj.get(L.a).push(L.b); adj.get(L.b).push(L.a);
        });
        const colour = new Map();
        [...adj.keys()].forEach(start => {
          if (colour.has(start)) return;
          const comp = [start]; colour.set(start, 0);
          let broken = false;
          for (let qi = 0; qi < comp.length; qi++) adj.get(comp[qi]).forEach(n => {
            if (colour.has(n)) { if (colour.get(n) === colour.get(comp[qi])) broken = true; return; }
            colour.set(n, 1 - colour.get(comp[qi])); comp.push(n);
          });
          if (broken || comp.length < 4 || comp.length > 8) return;
          const A = comp.filter(i => colour.get(i) === 0), B = comp.filter(i => colour.get(i) === 1);
          const clash = [A, B].some(same => same.some((x, xi) => same.slice(xi + 1).some(y => sees(x, y))));
          if (clash) return;
          for (let i = 0; i < 81; i++) {
            if (g[i] || !cand[i].has(d) || comp.indexOf(i) >= 0) continue;
            if (A.some(x => sees(i, x)) && B.some(x => sees(i, x))) return;   // it works
          }
          out.push({
            cells: comp, digits: [d], elims: [], bad: null, soloDigit: d,
            lines: links.filter(L => comp.indexOf(L.a) >= 0).map(L => [L.a, L.b, 'lead']),
            miss: 'the colouring is correct, but it doesn’t help here: no two squares of one ' +
                  'colour share a unit, and no square outside the chain sees both colours. A ' +
                  'correct pattern that removes nothing still isn’t a move'
          });
        });
      }
      return out;
    }

    function nearWWing(g, cand) {
      const out = [];
      const bi = [];
      for (let i = 0; i < 81; i++) if (!g[i] && cand[i].size === 2) bi.push(i);
      for (let x = 0; x < bi.length; x++) for (let y = x + 1; y < bi.length; y++) {
        const P = bi[x], Q = bi[y];
        if (sees(P, Q)) continue;
        const p = [...cand[P]].sort((a, b) => a - b), q = [...cand[Q]].sort((a, b) => a - b);
        if (p.join() !== q.join()) continue;
        /* A link that one of the pair sees an end of and the other doesn't, on a pair
           that no link joins properly. A figure of the pair by itself was no
           question: two squares for a no and four for a yes. */
        let linked = false;
        const half = [];
        p.forEach((B, k) => M.strongLinks(g, cand, B).forEach(L => {
          [[L.a, L.b], [L.b, L.a]].forEach(([X, Y]) => [[P, Q], [Q, P]].forEach(([near, far]) => {
            if (X === P || X === Q || Y === P || Y === Q || !sees(X, near)) return;
            if (sees(Y, far)) linked = true; else half.push({ near, far, X, Y, A: p[1 - k], B, unit: L.unit });
          }));
        }));
        if (linked) continue;
        half.forEach(({ near, far, X, Y, A, B, unit }) => {
          const would = lose(g, cand, near, far, A, [near, far, X, Y]);
          if (!would.length) return;
          out.push({
            cells: [near, X, Y, far], digits: [A], elims: [], bad: Y, roof: [near, far], would,
            lines: [[near, X, 'cross'], [X, Y, 'lead']],
            miss: cellName(near) + ' and ' + cellName(far) + ' are both ' + p.join('/') + ', and ' + cellName(X) + ' and ' + cellName(Y) +
                  ' are the only ' + B + 's in ' + C.unitName(unit) + ', but ' + cellName(Y) + ' doesn’t see ' + cellName(far) + '. If ' +
                  cellName(Y) + ' is the ' + B + ', both of the pair can be ' + B + 's as well, and nothing is forced'
          });
        });
      }
      return out;
    }

    function nearXyChain(g, cand) {
      const out = [];
      const bi = [];
      for (let i = 0; i < 81; i++) if (!g[i] && cand[i].size === 2) bi.push(i);
      bi.forEach(start => {
        [...cand[start]].forEach(Z => {
          const other = [...cand[start]].find(x => x !== Z);
          const path = [start];
          (function walk(cur, need) {
            if (out.length > 400 || path.length > 5) return;
            if (path.length >= 4 && need !== Z && !sees(start, cur)) {
              const ends = [start, cur];
              const would = lose(g, cand, start, cur, Z, path);
              if (would.length) out.push({
                cells: path.slice(), would, digits: [Z], elims: [], bad: cur, chainEnds: ends,
                lines: path.slice(0, -1).map((c, k) => [c, path[k + 1], 'lead']),
                miss: 'the chain links up, but it ends on the wrong digit: start at ' +
                      cellName(start) + ' as the ' + Z + ', follow it through, and ' + cellName(cur) +
                      ' ends up as the ' + need + ', not the ' + Z + '. Both ends have to be the same ' +
                      'digit, or the chain proves nothing'
              });
            }
            if (path.length >= 5) return;
            bi.forEach(nxt => {
              if (path.indexOf(nxt) >= 0 || !sees(cur, nxt) || !cand[nxt].has(need)) return;
              path.push(nxt);
              walk(nxt, [...cand[nxt]].find(x => x !== need));
              path.pop();
            });
          })(start, other);
        });
      });
      return out;
    }

    function nearAic(g, cand) {
      /* A chain that alternates properly and proves something worth nothing:
         the two ends carry different digits and are strangers, so neither can
         be knocked out by the other. */
      const out = [];
      const key = (c, d) => c * 10 + d;
      const strong = new Map();
      const add = (a, b) => { if (!strong.has(a)) strong.set(a, []); strong.get(a).push(b); };
      for (let d = 1; d <= 9; d++) M.strongLinks(g, cand, d).forEach(L => {
        add(key(L.a, d), { cell: L.b, digit: d, unit: L.unit });
        add(key(L.b, d), { cell: L.a, digit: d, unit: L.unit });
      });
      for (let i = 0; i < 81; i++) {
        if (g[i] || cand[i].size !== 2) continue;
        const [x, y] = [...cand[i]];
        add(key(i, x), { cell: i, digit: y, inCell: true });
        add(key(i, y), { cell: i, digit: x, inCell: true });
      }
      const nodes = [];
      for (let i = 0; i < 81; i++) if (!g[i]) cand[i].forEach(d => nodes.push({ cell: i, digit: d }));
      let budget = 20000;
      for (const start of nodes) {
        if (out.length >= 60 || budget <= 0) break;
        const path = [start];
        const used = new Set([key(start.cell, start.digit)]);
        (function walk(cur, depth, wantStrong) {
          if (out.length >= 60 || depth >= 5 || budget <= 0) return;
          const nexts = wantStrong ? (strong.get(key(cur.cell, cur.digit)) || [])
            : (() => {
              const r = [];
              PEERS[cur.cell].forEach(p => { if (!g[p] && cand[p].has(cur.digit)) r.push({ cell: p, digit: cur.digit }); });
              cand[cur.cell].forEach(e => { if (e !== cur.digit) r.push({ cell: cur.cell, digit: e }); });
              return r;
            })();
          for (const n of nexts) {
            const k = key(n.cell, n.digit);
            if (used.has(k)) continue;
            if (!wantStrong && !(strong.get(k) || []).length) continue;
            if (--budget <= 0) return;
            used.add(k); path.push(n);
            if (wantStrong && (path.length === 4 || path.length === 6)) {
              const A = path[0], B = n, cells = [...new Set(path.map(p => p.cell))];
              const would = lose(g, cand, A.cell, B.cell, A.digit, cells);
              if (A.digit !== B.digit && A.cell !== B.cell && !sees(A.cell, B.cell) && would.length) {
                out.push({
                  cells, would, digits: [...new Set(path.map(p => p.digit))],
                  elims: [], bad: null, chain: path.map(p => ({ cell: p.cell, digit: p.digit })),
                  lines: path.slice(0, -1).map((p, i2) => [p.cell, path[i2 + 1].cell, i2 % 2 ? 'cross' : 'lead'])
                    .filter(l => l[0] !== l[1]),
                  miss: 'the links do alternate, but the two ends are the ' + A.digit + ' in ' +
                        cellName(A.cell) + ' and the ' + B.digit + ' in ' + cellName(B.cell) +
                        ': different digits, in squares that don’t see each other. One of them is true, ' +
                        'but neither affects the other, so the chain is correct and removes nothing'
                });
              }
            }
            walk(n, depth + 1, !wantStrong);
            used.delete(k); path.pop();
          }
        })(start, 0, true);
      }
      return out;
    }

    /* ---- the four that are a size up. A quad is asked about on one row, column or
       box with everything in it shown, and a jellyfish on its digit's whole map, so
       what these look at is the shape and not whether it is worth anything: a figure
       that says no can't have one in it that removes nothing. */
    const some = (list, n) => {
      const out = [];
      (function pick(from, got) {
        if (got.length === n) { out.push(got); return; }
        for (let i = from; i < list.length; i++) pick(i + 1, got.concat([list[i]]));
      })(0, []);
      return out;
    };
    const list = cs => cs.slice(0, -1).map(cellName).join(', ') + ' and ' + cellName(cs[cs.length - 1]);
    const union = (cells, cand) => new Set(cells.flatMap(i => [...cand[i]]));
    const openIn = (g, u) => u.filter(i => !g[i]);
    const homes = (g, cand, u, ds) => openIn(g, u).filter(i => ds.some(d => cand[i].has(d)));
    const digitsIn = (g, cand, u) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => spots(g, cand, u, d).length);
    const nakedIn = (g, cand, u, n) => some(openIn(g, u), n).some(cs => union(cs, cand).size <= n);
    const hiddenIn = (g, cand, u, n) => some(digitsIn(g, cand, u), n).some(ds => homes(g, cand, u, ds).length <= n);
    /* Four lines whose spots line up in `wide` the other way, and what each of those is.
       A pair or three of them that already fit are an X-Wing or a swordfish. */
    function fourLines(g, cand, d, wide) {
      const out = [];
      for (const [lines, kind] of [[ROWS, 'row'], [COLS, 'column']]) {
        const at = kind === 'row' ? colOf : rowOf, has = lines.map((l, li) => ({ li, sp: spots(g, cand, l, d) })).filter(x => x.sp.length);
        const across = xs => [...new Set(xs.flatMap(x => x.sp.map(at)))];
        some(has, 4).forEach(xs => {
          const over = across(xs);
          if (over.length === wide) out.push({ kind, at, xs, over, whole: ![2, 3].some(n => some(xs, n).some(ys => across(ys).length <= n)) });
        });
      }
      return out;
    }

    function nearNakedQuad(g, cand) {
      const out = [];
      UNITS.forEach(u => {
        const free = openIn(g, u);
        if (free.length < 6 || nakedIn(g, cand, u, 4)) return;
        some(free.filter(i => cand[i].size <= 4), 4).forEach(cells => {
          const all = [...union(cells, cand)].sort();
          if (all.length !== 5 || [2, 3].some(n => some(cells, n).some(cs => union(cs, cand).size <= n))) return;
          const lone = all.filter(d => cells.filter(i => cand[i].has(d)).length === 1);
          if (lone.length !== 1) return;
          const bad = cells.find(i => cand[i].has(lone[0]));
          out.push({ cells, unit: u, digits: all, elims: [], bad,
            miss: 'the closest four, ' + list(cells) + ', hold five digits between them, ' + all.join('/') + '. Without the ' + lone[0] + ' in ' + cellName(bad) +
                  ' they’d be a quad, but with it nothing is used up' });
        });
      });
      return out;
    }

    function nearHiddenQuad(g, cand) {
      const out = [];
      UNITS.forEach(u => {
        const ds = digitsIn(g, cand, u);
        if (ds.length < 6 || hiddenIn(g, cand, u, 4)) return;
        some(ds, 4).forEach(four => {
          const cells = homes(g, cand, u, four);
          if (cells.length !== 5 || four.some(d => spots(g, cand, u, d).length < 2)) return;
          /* One square that only one of the four is in, and there is the trouble. */
          const odd = cells.filter(i => four.filter(d => cand[i].has(d)).length === 1);
          if (odd.length !== 1) return;
          const d = four.find(x => cand[odd[0]].has(x)), rest = four.filter(x => x !== d), four4 = cells.filter(i => i !== odd[0]);
          out.push({ cells: four4, unit: u, digits: four, elims: [], bad: odd[0],
            miss: 'the ' + rest.slice(0, 2).join(', ') + ' and ' + rest[2] + ' can only go in ' + list(four4) + ', but the ' + d + ' that would make it four also fits ' +
                  cellName(odd[0]) + '. So those squares might not hold all four, and nothing can come out of them' });
        });
      });
      return out;
    }

    /* Is there one among the squares a figure would show, whatever it was drawn for? */
    function holdsXyz(cells, cand) {
      const of = n => cells.filter(i => cand[i].size === n), twos = of(2);
      return of(3).some(p => twos.some(a => twos.some(b => {
        if (a >= b || ![a, b].every(w => sees(p, w) && [...cand[w]].every(d => cand[p].has(d)))) return false;
        const both = [...cand[a]].filter(d => cand[b].has(d));
        return both.length === 1 && cells.some(i => cand[i].has(both[0]) && [p, a, b].every(q => q !== i && sees(q, i)));
      })));
    }

    function nearXyzWing(g, cand) {
      const out = [], twos = [];
      for (let i = 0; i < 81; i++) if (!g[i] && cand[i].size === 2) twos.push(i);
      const see3 = (d, ...by) => {
        const got = [];
        for (let i = 0; i < 81; i++) if (!g[i] && cand[i].has(d) && cand[i].size <= 4 && by.every(b => b !== i && sees(b, i))) got.push(i);
        return got;
      };
      for (let p = 0; p < 81; p++) {
        if (g[p] || cand[p].size !== 3) continue;
        for (const a of twos) for (const b of twos) {
          if (a === b || !sees(p, a) || boxOf(a) !== boxOf(p) || boxOf(b) === boxOf(p) || ![...cand[a]].every(d => cand[p].has(d))) continue;
          for (const Z of cand[a]) {
            if (!cand[b].has(Z)) continue;
            const X = [...cand[a]].find(d => d !== Z), W = [...cand[b]].find(d => d !== Z), Y = [...cand[p]].find(d => d !== Z && d !== X);
            if (W === X) continue;
            const say = [...cand[p]].sort().join('/');
            const add = (would, bad, miss, lines) => { if (would.length && !holdsXyz([p, a, b].concat(would.slice(0, 2)), cand)) out.push({ cells: [p, a, b], pivot: p, roof: [a, b], digits: [Z], elims: [], would: would.slice(0, 2), bad, miss, lines }); };
            const both = [[p, a, 'lead'], [p, b, 'lead']], all = see3(Z, p, a, b);
            if (W === Y && sees(p, b) && !all.length) {
              const near = see3(Z, a, b).filter(i => i !== p && !sees(i, p));
              if (near.length) add(near, near[0], cellName(near[0]) + ' sees both wings but not the hinge, ' + cellName(p) + '. The hinge could be the ' + Z +
                ' itself, so only a square that sees all three can lose it, and none here has one', both);
            } else if (W === Y && !sees(p, b)) {
              add(all, b, cellName(b) + ' has the right two marks, but the hinge, ' + cellName(p) + ', doesn’t see it. If the hinge is the ' + Y + ', nothing makes ' +
                cellName(b) + ' the ' + Z, [[p, a, 'lead']]);
            } else if (W !== Y && sees(p, b)) {
              add(all, b, 'the hinge, ' + cellName(p) + ', is ' + say + ', and ' + cellName(b) + ' has the ' + W + ', which isn’t one of those. If the hinge is the ' + Y +
                ', neither wing has to be the ' + Z, both);
            }
          }
        }
      }
      /* The three mistakes in turn, or the commonest would be all there is. */
      return out;
    }

    function nearJellyfish(g, cand) {
      const out = [];
      for (let d = 1; d <= 9; d++) fourLines(g, cand, d, 5).forEach(f => {
        if (!f.whole || f.xs.some(x => x.sp.length < 2 || x.sp.length > 4)) return;
        const cells = f.xs.flatMap(x => x.sp), lone = f.over.filter(k => cells.filter(i => f.at(i) === k).length === 1);
        if (lone.length !== 1) return;
        const bad = cells.find(i => f.at(i) === lone[0]), other = f.kind === 'row' ? 'columns' : 'rows', n = f.xs.map(x => x.li + 1);
        out.push({ cells, digits: [d], elims: [], bad, soloDigit: d,
          miss: f.kind + 's ' + n.slice(0, 3).join(', ') + ' and ' + n[3] + ' have their ' + d + 's in five ' + other + ', not four. The one too many is ' + cellName(bad) +
                ', and with it there are more ' + other + ' than ' + f.kind + 's to fill them' });
      });
      return out;
    }

    const NEAR = {
      naked_quad: nearNakedQuad, hidden_quad: nearHiddenQuad, xyz_wing: nearXyzWing, jellyfish: nearJellyfish,
      unique_rect: nearUniqueRect, finned: nearFinned, kite: nearKite,
      empty_rect: nearEmptyRect, colouring: nearColouring, w_wing: nearWWing,
      xy_chain: nearXyChain, aic: nearAic
    };
    /* BUG+1 has no near miss worth drawing and no figure worth drawing either:
       both are claims about every unsolved square at once. It is
       taught on the lesson page and detected in the trainer, and the gallery
       says so rather than faking an exercise. */
    const IDS = ['naked_quad', 'hidden_quad', 'xyz_wing', 'jellyfish', 'unique_rect', 'bug', 'finned', 'kite', 'empty_rect', 'colouring',
                 'w_wing', 'xy_chain', 'aic'];

    /* ---- is the figure worth looking at, and can it be read at 24px? ---- */
    const SOLO = { jellyfish: 1, finned: 1, kite: 1, empty_rect: 1, colouring: 1 };
    const NEW = { naked_quad: 1, hidden_quad: 1, xyz_wing: 1, jellyfish: 1 };
    function usable(id, mv, g, cand) {
      if (SOLO[id]) {
        let n = 0;
        for (let i = 0; i < 81; i++) if (!g[i] && cand[i].has(mv.digits[0])) n++;
        /* Four lines of eight or nine: a jellyfish is on a digit with nearly everything
           still to come, or there is a smaller fish the other way that does the same. */
        if (id === 'jellyfish') return n >= 14 && n <= 28 && g.filter(v => v === mv.digits[0]).length < 2 &&
          (!mv.elims.length || fourLines(g, cand, mv.digits[0], 4).some(f => f.whole && sameCells(f.xs.flatMap(x => x.sp), mv.cells)));
        return n >= 5 && n <= 20;
      }
      /* Every square of the unit is in the figure. A square with more marks than fit is a
         dot, which can't be in a naked quad and might be anything in a hidden one. */
      if (id === 'naked_quad' || id === 'hidden_quad') {
        const free = openIn(g, mv.unit), naked = id === 'naked_quad';
        if (free.length < 8 || !naked && free.some(i => cand[i].size > 6) || naked && free.filter(i => cand[i].size > 4).length > 3) return false;
        const smaller = naked ? n => some(mv.cells, n).some(cs => union(cs, cand).size <= n) : n => some(mv.digits, n).some(ds => homes(g, cand, mv.unit, ds).length <= n);
        return !smaller(1) && !smaller(2) && !smaller(3);
      }
      if (id === 'bug') return true;
      /* `e.cell || e[0]` would read r1c1 as a falsy zero. */
      const cells = mv.cells.concat((mv.elims || []).map(e => (e.cell === undefined ? e[0] : e.cell)));
      return cells.every(i => g[i] || cand[i].size <= 4) && mv.cells.length <= 8;
    }

    function verify(id, mv, sol, g, cand) {
      for (let i = 0; i < 81; i++) {
        if (!g[i] && !cand[i].has(sol[i])) return 'candidates lost the answer at ' + cellName(i);
        if (g[i] && g[i] !== sol[i]) return 'placed digit disagrees at ' + cellName(i);
      }
      if (mv.placement && sol[mv.placement.cell] !== mv.placement.digit)
        return id + ' places the wrong digit in ' + cellName(mv.placement.cell);
      for (const e of (mv.elims || [])) {
        if (sol[e.cell] === e.digit) return id + ' would kill the answer at ' + cellName(e.cell);
      }
      return null;
    }

    function snap(id, mv, g, cand, sol, ok) {
      return {
        id, ok,
        g: g.join(''),
        s: sol.join(''),
        c: Array.from({ length: 81 }, (_, i) => g[i] ? '' : [...cand[i]].sort().join('')),
        cells: (mv.cells || []).slice(),
        elims: (mv.elims || []).map(e => [e.cell, e.digit]),
        placement: mv.placement ? [mv.placement.cell, mv.placement.digit] : null,
        digits: (mv.digits || []).slice(),
        fins: (mv.fins || []).slice(),
        roof: (mv.roof || mv.chainEnds || []).slice(),
        pivot: mv.pivot === undefined ? null : mv.pivot,
        soloDigit: mv.soloDigit || (SOLO[id] ? mv.digits[0] : null),
        lines: (mv.lines || []).slice(),
        unit: mv.unit,
        units: (mv.units || []).map(u => u.slice(0, 1).concat([u.length])),
        region: mv.region || '',
        why: mv.why || '',
        miss: mv.miss || '',
        bad: mv.bad === undefined ? null : mv.bad,
        would: (mv.would || []).slice(),
        kind: mv.kind || ''
      };
    }
    const sameCells = (a, b) => a.length === b.length && a.every(i => b.includes(i));

    const yes = {}, no = {}, seen = {}, once = {}, onceNo = {};
    IDS.forEach(id => { yes[id] = []; no[id] = []; seen[id] = new Set(); });
    const sig = (id, mv) => id + '|' + (mv.digits || []).join('') + '|' +
      (mv.cells || []).slice().sort((a, b) => a - b).join(',');

    let walked = 0, problems = [];
    /* The bank is made for the first nine and never comes near a jellyfish that is worth
       having, so those come from puzzles that need one: tools/rare.json. */
    const bankIds = opts.rare ? IDS.filter(id => id !== 'jellyfish') : IDS;
    const full = id => yes[id].length >= WANT_YES && (!NEAR[id] || no[id].length >= WANT_NO);
    const turns = [];
    for (let pass = 0; pass < PASSES; pass++) bank.forEach(b => turns.push([b, pass === 0, bankIds]));
    if (opts.rare) for (let pass = 0; pass < PASSES; pass++) opts.rare.forEach(b => turns.push([b, pass === 0, ['jellyfish']]));
    {
      for (const [b, plain, ids] of turns) {
        if (ids.every(full)) continue;
        const [p0, sol] = transform(C.parse(b.p), C.parse(b.s), plain);
        const g = p0.slice();
        let notes = C.baseCandidates(g);
        walked++;
        for (let step = 0; step < 300; step++) {
          const cand = T.effective(g, notes);
          const safe = C.solve(g, 2).length === 1;
          const found = [].concat(
            M.uniqueRect(g, cand, safe), M.bugPlusOne(g, cand, safe), M.finnedFish(g, cand),
            M.kite(g, cand), M.emptyRect(g, cand), M.colouring(g, cand), M.wWing(g, cand),
            M.xyChain(g, cand)
          );
          if (yes.aic.length < WANT_YES) found.push(...M.aic(g, cand, 2));
          /* The walk goes on by the ones above alone, as it did before there were four
             more, so that the figures already on the page stay the ones they were. */
          const more = [].concat(M.nakedQuad(g, cand), M.hiddenQuad(g, cand), M.xyzWing(g, cand), M.jellyfish(g, cand));
          more.forEach(mv => { if (/quad/.test(mv.id)) mv.unit = mv.units[0]; mv.roof = mv.wings; });
          found.concat(more).forEach(mv => {
            const id = mv.id;
            if (!yes[id] || !ids.includes(id) || yes[id].length >= WANT_YES || once[id] === walked) return;
            if (seen[id].has(sig(id, mv)) || !usable(id, mv, g, cand)) return;
            const bad = verify(id, mv, sol, g, cand);
            if (bad) { problems.push(bad); return; }
            seen[id].add(sig(id, mv));
            yes[id].push(snap(id, mv, g, cand, sol, true));
            if (NEW[id]) once[id] = walked;       // eighteen boards, and not one board eighteen times
          });
          IDS.forEach(id => {
            if (!NEAR[id] || !ids.includes(id) || no[id].length >= WANT_NO || onceNo[id] === walked) return;
            /* The sizes there are fewest of first, or every chain would be a short one. */
            const had = n => no[id].filter(x => x.cells.length === n).length;
            const list = SOLO[id] ? NEAR[id](g, cand)
              : NEAR[id](g, cand).map((mv, k) => ({ mv, k, n: had(mv.cells.length) })).sort((a, b) => a.n - b.n || a.k - b.k).map(x => x.mv);
            for (const mv of list) {
              const s = sig(id, mv) + '|no';
              if (seen[id].has(s) || !usable(id, mv, g, cand)) continue;
              /* A "no" figure must not contain a genuine one of its own kind in
                 the part of the board it shows. */
              if (id === 'jellyfish') {
                if (fourLines(g, cand, mv.digits[0], 4).length) continue;
              } else if (id === 'xyz_wing') {
                /* One of each kind of mistake, turn about. */
                const kind = mv.lines.length < 2 ? 0 : mv.bad === mv.cells[2] ? 1 : 2;
                if (kind !== no[id].length % 3) continue;
              } else if (SOLO[id]) {
                const real = { finned: M.finnedFish, kite: M.kite, empty_rect: M.emptyRect,
                               colouring: M.colouring }[id](g, cand);
                if (real.some(r => r.digits[0] === mv.digits[0])) continue;
              } else if (id === 'unique_rect') {
                /* Only the corners in the picture matter: a genuine rectangle
                   elsewhere on the board is not in the figure and cannot make
                   its answer wrong. */
                if (M.uniqueRect(g, cand, true).some(r => r.cells.some(x => mv.cells.indexOf(x) >= 0)))
                  continue;
              }
              const bad = verify(id, mv, sol, g, cand);
              if (bad) { problems.push(bad); continue; }
              seen[id].add(s);
              no[id].push(snap(id, mv, g, cand, sol, false));
              if (NEW[id]) onceNo[id] = walked;
              break;
            }
          });
          const adv = T.findAll(g, notes).findings;
          const all = adv.concat(found).sort((a, b) => a.rank - b.rank);
          if (!all.length) break;
          const f = all[0];
          if (f.placement) {
            g[f.placement.cell] = f.placement.digit;
            notes[f.placement.cell] = new Set();
            C.PEERS[f.placement.cell].forEach(x => notes[x].delete(f.placement.digit));
          } else f.elims.forEach(e => notes[e.cell].delete(e.digit));
          if (g.every(x => x)) break;
        }
      }
    }
    const counts = {};
    IDS.forEach(id => { counts[id] = [yes[id].length, no[id].length]; });
    return { yes, no, meta: { walked, counts, problems: problems.slice(0, 10) } };
  }

  if (typeof module !== 'undefined' && module.exports) {
    const fs = require('fs'), path = require('path');
    const dir = path.join(__dirname, '..');
    global.window = global;
    require(path.join(dir, 'assets/js/core.js'));
    require(path.join(dir, 'assets/js/techniques.js'));
    require(path.join(dir, 'assets/js/master.js'));
    const bank = JSON.parse(fs.readFileSync(path.join(dir, 'tools/bank.json'), 'utf8'));
    const rare = JSON.parse(fs.readFileSync(path.join(dir, 'tools/rare.json'), 'utf8')).jellyfish
      .map(p => ({ p, s: global.SudokuCore.solve(global.SudokuCore.parse(p), 1)[0].join('') }));
    const data = harvest(global.SudokuCore, global.SudokuTech, global.SudokuMaster, bank, { rare });
    /* Nothing draws a BUG+1: the lesson has a board of its own and the gallery
       only says why there is no exercise. */
    delete data.yes.bug;
    process.stderr.write(JSON.stringify(data.meta, null, 1) + '\n');
    process.stdout.write(JSON.stringify({ yes: data.yes, no: data.no }));
  } else {
    root.harvestMaster = harvest;
  }
})(typeof window !== 'undefined' ? window : globalThis);
