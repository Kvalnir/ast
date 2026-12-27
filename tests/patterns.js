/* Every pattern the coach knows, written a second time from what it is and sharing nothing with
   the site: not its lists of squares, not its helpers. coach.test.js plays the two against each
   other. Change what a pattern is and this has to change with it, in its own words.

   `grid` is the digits, 0 for none, and `notes` a set for each square. What comes back is
   [{ id, cells, digits, elims: ['cell:digit'], place }], everything in order. An XY-chain is
   asked for separately, and an AIC not at all: there the coach gives a few and not every one. */
'use strict';
const row = i => Math.floor(i / 9), col = i => i % 9, box = i => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3);
const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8], DIGITS = NINE.map(k => k + 1), ALL = NINE.flatMap(r => NINE.map(c => r * 9 + c));
const LINES = [row, col].map(on => NINE.map(k => ALL.filter(i => on(i) === k))), BOXES = NINE.map(k => ALL.filter(i => box(i) === k));
const UNITS = [...LINES[0], ...LINES[1], ...BOXES];
const sees = (a, b) => a !== b && (row(a) === row(b) || col(a) === col(b) || box(a) === box(b));
const some = (list, k) => (k === 0 ? [[]] : list.flatMap((x, i) => some(list.slice(i + 1), k - 1).map(rest => [x, ...rest])));
const together = sets => new Set(sets.flatMap(s => [...s]));
/* All of them are needed: no fewer hold as few things. A triple with a pair inside it is a pair. */
const whole = sets => ![1, 2, 3].some(k => k < sets.length && some(sets, k).some(part => together(part).size <= k));
const numbers = list => [...new Set(list)].sort((a, b) => a - b);

function patterns(grid, notes, unique) {
  const out = [], empty = ALL.filter(i => !grid[i]), twos = empty.filter(i => notes[i].size === 2);
  const can = (list, d) => list.filter(i => !grid[i] && notes[i].has(d));
  const add = (id, cells, digits, elims, place) => {
    if (elims.length || place) out.push({ id, cells: numbers(cells), digits: numbers(digits), elims: [...new Set(elims)].sort(), place: place || '' });
  };
  const from = (list, d) => list.map(i => i + ':' + d);
  /* Every other square that sees all of these and has the digit. */
  const past = (ends, d, but) => from(can(empty, d).filter(i => !but.includes(i) && ends.every(e => sees(i, e))), d);

  empty.filter(i => notes[i].size === 1).forEach(i => add('naked_single', [i], [...notes[i]], [], i + ':' + [...notes[i]][0]));
  UNITS.forEach(u => DIGITS.filter(d => !u.some(i => grid[i] === d) && can(u, d).length === 1)
    .forEach(d => add('hidden_single', can(u, d), [d], [], can(u, d)[0] + ':' + d)));

  /* A digit's spots in one unit, all in another as well. */
  LINES.flat().forEach(line => BOXES.forEach(b => DIGITS.forEach(d => {
    const inBox = can(b, d), onLine = can(line, d);
    if (inBox.length > 1 && inBox.every(i => line.includes(i))) add('pointing', inBox, [d], from(onLine.filter(i => !b.includes(i)), d));
    if (onLine.length > 1 && onLine.every(i => b.includes(i))) add('claiming', onLine, [d], from(inBox.filter(i => !line.includes(i)), d));
  })));

  UNITS.forEach(u => [[2, 'pair'], [3, 'triple'], [4, 'quad']].forEach(([k, size]) => {
    const open = u.filter(i => !grid[i]);
    some(open.filter(i => notes[i].size <= k), k).forEach(set => {
      const theirs = together(set.map(i => notes[i]));
      if (theirs.size === k && whole(set.map(i => notes[i]))) add('naked_' + size, set, [...theirs], [...theirs].flatMap(d => from(can(open, d).filter(i => !set.includes(i)), d)));
    });
    some(DIGITS.filter(d => can(open, d).length && can(open, d).length <= k), k).forEach(set => {
      const where = [...together(set.map(d => can(open, d)))];
      if (where.length === k && whole(set.map(d => can(open, d)))) add('hidden_' + size, where, set, where.flatMap(i => [...notes[i]].filter(d => !set.includes(d)).map(d => i + ':' + d)));
    });
  }));

  DIGITS.forEach(d => [[0, col], [1, row]].forEach(([way, across]) => {
    const lines = LINES[way].map(u => can(u, d)), over = LINES[1 - way];
    [[2, 'xwing'], [3, 'swordfish'], [4, 'jellyfish']].forEach(([k, id]) => some(lines.filter(l => l.length > 1 && l.length <= k), k).forEach(set => {
      const places = [...together(set.map(l => l.map(across)))], base = set.flat();
      if (places.length === k && whole(set.map(l => l.map(across)))) add(id, base, [d], places.flatMap(x => from(can(over[x], d).filter(i => !base.includes(i)), d)));
    }));
    some(lines.filter(l => l.length === 2), 2).forEach(([a, b]) => {
      const level = a.filter(i => b.some(j => across(i) === across(j)));
      if (level.length !== 1) return;
      const ends = [a.find(i => i !== level[0]), b.find(i => across(i) !== across(level[0]))];
      if (box(ends[0]) !== box(ends[1])) add('skyscraper', [...a, ...b], [d], past(ends, d, [...a, ...b]));
    });
    /* One line of two, and one with fins that has the far corner, and either the near one or a second fin. */
    lines.filter(l => l.length === 2).forEach(clean => lines.filter(l => l !== clean).forEach(finned => {
      const places = clean.map(across), fins = finned.filter(i => !places.includes(across(i))), corners = finned.filter(i => places.includes(across(i)));
      if (!fins.length || new Set(fins.map(box)).size > 1 || !corners.some(i => box(i) !== box(fins[0])) || (corners.length < 2 && fins.length < 2)) return;
      const all = [...clean, ...finned];
      add('finned', all, [d], places.flatMap(x => from(can(over[x], d).filter(i => box(i) === box(fins[0]) && !all.includes(i)), d)));
    }));
  }));

  /* The wings share one digit, don't see each other, and the hinge has their other two. */
  empty.forEach(hinge => some(twos.filter(i => sees(i, hinge)), 2).filter(([a, b]) => !sees(a, b)).forEach(([a, b]) => {
    const shared = [...notes[a]].filter(d => notes[b].has(d)), rest = [...notes[a], ...notes[b]].filter(d => d !== shared[0]);
    if (shared.length !== 1 || !rest.every(d => notes[hinge].has(d))) return;
    const is = [hinge, a, b], has = notes[hinge].has(shared[0]);
    if (notes[hinge].size === 2 && !has) add('xy_wing', is, shared, past([a, b], shared[0], is));
    if (notes[hinge].size === 3 && has) add('xyz_wing', is, shared, past(is, shared[0], is));
  }));

  if (unique) {
    some(NINE, 2).forEach(([r, s]) => some(NINE, 2).forEach(([a, b]) => {
      const four = [r * 9 + a, r * 9 + b, s * 9 + a, s * 9 + b];
      if (four.some(i => grid[i]) || new Set(four.map(box)).size !== 2) return;
      some(DIGITS.filter(d => four.every(i => notes[i].has(d))), 2).forEach(pair => {
        const more = four.filter(i => notes[i].size > 2), extra = more.map(i => [...notes[i]].filter(d => !pair.includes(d)).join());
        if (more.length === 1) add('unique_rect', four, pair, pair.map(d => more[0] + ':' + d));
        if (more.length === 2 && extra[0].length === 1 && extra[0] === extra[1]) add('unique_rect', four, [+extra[0]], past(more, +extra[0], four));
      });
    }));
    const odd = empty.filter(i => notes[i].size !== 2);
    if (odd.length === 1 && notes[odd[0]].size === 3) [...notes[odd[0]]].forEach(d => {
      if (UNITS.every(u => DIGITS.every(x => [0, 2].includes(can(u, x).filter(i => i !== odd[0] || x !== d).length)))) add('bug', odd, [d], [], odd[0] + ':' + d);
    });
  }

  DIGITS.forEach(d => {
    const links = [...new Set(UNITS.map(u => can(u, d)).filter(l => l.length === 2).map(String))].map(l => l.split(',').map(Number));
    const [rows, cols] = LINES.map(way => way.map(u => can(u, d)).filter(l => l.length === 2));
    rows.forEach(r => cols.forEach(c => [0, 1].forEach(x => [0, 1].forEach(y => {
      const near = [r[x], c[y]], far = [r[1 - x], c[1 - y]], four = [...near, ...far];
      if (new Set(four).size === 4 && box(near[0]) === box(near[1]) && far.every(i => box(i) !== box(near[0]))) add('kite', four, [d], past(far, d, four));
    }))));
    BOXES.forEach((b, k) => NINE.forEach(r => NINE.forEach(c => {
      const spots = can(b, d), arms = [spots.filter(i => row(i) === r && col(i) !== c), spots.filter(i => col(i) === c && row(i) !== r)];
      if (!arms.every(a => a.length) || !spots.every(i => row(i) === r || col(i) === c)) return;
      links.filter(l => l.every(i => box(i) !== k)).forEach(l => [l, [l[1], l[0]]].forEach(([near, far]) => {
        const corner = col(near) === col(far) && row(near) === r ? row(far) * 9 + c : row(near) === row(far) && col(near) === c ? r * 9 + col(far) : -1;
        if (corner >= 0 && box(corner) !== k && !l.includes(corner)) add('empty_rect', [...spots, ...l], [d], from(can([corner], d), d));
      }));
    })));
    const done = new Set();
    links.flat().forEach(first => {
      if (done.has(first)) return;
      const colour = new Map([[first, 0]]);
      let clash = false;
      for (const i of colour.keys()) links.filter(l => l.includes(i)).forEach(l => {
        const j = l[0] === i ? l[1] : l[0];
        if (!colour.has(j)) colour.set(j, 1 - colour.get(i)); else if (colour.get(j) === colour.get(i)) clash = true;
      });
      const all = [...colour.keys()], sides = [0, 1].map(c => all.filter(i => colour.get(i) === c));
      all.forEach(i => done.add(i));
      if (clash || all.length < 4) return;
      sides.forEach(s => { if (some(s, 2).some(([a, b]) => sees(a, b))) add('colouring', all, [d], from(s, d)); });
      add('colouring', all, [d], from(can(empty, d).filter(i => !colour.has(i) && sides.every(s => s.some(x => sees(i, x)))), d));
    });
    some(twos.filter(i => notes[i].has(d)), 2).forEach(([a, b]) => {
      const other = [...notes[a]].find(x => x !== d);
      if (sees(a, b) || !notes[b].has(other)) return;
      links.filter(l => !l.includes(a) && !l.includes(b)).forEach(([x, y]) => {
        if ((sees(x, a) && sees(y, b)) || (sees(y, a) && sees(x, b))) add('w_wing', [a, b, x, y], [other], past([a, b], other, [a, b]));
      });
    });
  });
  return out;
}

/* Every way through four to six squares of two notes, each forcing the next, that ends on the digit
   it began with: what each two ends take out between them, as { 'end,end:digit': Set of squares }. */
function chains(grid, notes) {
  const twos = ALL.filter(i => !grid[i] && notes[i].size === 2), out = {};
  const on = (path, digit, need) => {
    const last = path[path.length - 1];
    if (path.length > 3 && need === digit && !UNITS.some(u => path.every(i => u.includes(i)))) ALL.forEach(i => {
      if (grid[i] || path.includes(i) || !notes[i].has(digit) || !sees(i, path[0]) || !sees(i, last)) return;
      const key = numbers([path[0], last]) + ':' + digit;
      (out[key] = out[key] || new Set()).add(i);
    });
    if (path.length < 6) twos.forEach(i => { if (!path.includes(i) && sees(i, last) && notes[i].has(need)) on([...path, i], digit, [...notes[i]].find(d => d !== need)); });
  };
  twos.forEach(i => notes[i].forEach(d => on([i], d, [...notes[i]].find(x => x !== d))));
  return out;
}

module.exports = { patterns, chains, sees };
