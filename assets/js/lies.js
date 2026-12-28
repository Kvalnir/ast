/* lies.js — how a pattern lies on the board, and not where: which way round it is, how far apart its
   squares are and in which direction. It is a hint between the name and the place, so nothing here may
   say a row, a column, a box or a digit. Words, and a drawing to scale. It touches nothing on the page. */
(function (root) {
  'use strict';
  const C = root.SudokuCore, { rowOf, colOf, boxOf } = C;
  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const b = s => '<b>' + s + '</b>', sorted = a => [...new Set(a)].sort((x, y) => x - y);
  const many = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
  const apart = n => (n === 1 ? b('next to each other') : b(n + ' apart'));

  /* From one square to another: "2 down and 3 left". */
  function way(from, to) {
    const r = rowOf(to) - rowOf(from), c = colOf(to) - colOf(from);
    return b([r && Math.abs(r) + (r > 0 ? ' down' : ' up'), c && Math.abs(c) + (c > 0 ? ' right' : ' left')].filter(Boolean).join(' and '));
  }
  /* Lines in the order they come, by the gaps between them: "2 apart, then 3". */
  function gaps(at) {
    const g = at.slice(1).map((x, k) => x - at[k]);
    return g.every(x => x === 1) ? b('next to each other') : b(g.map((x, k) => (k ? 'then ' + x : x + ' apart')).join(', '));
  }

  /* Squares with a row, a column or a box in common: a pair, a triple, a quad, a pointing pair. */
  function set(cells) {
    const rs = sorted(cells.map(rowOf)), cs = sorted(cells.map(colOf)), n = cells.length;
    if (rs.length > 1 && cs.length > 1) {
      if (n > 2) return 'All ' + NUM[n] + ' are in one box, not in a line.';
      const [p, q] = cells.slice().sort((x, y) => x - y);
      return 'They’re in one box and not in line: from the upper one, the other is ' + way(p, q) + '.';
    }
    const across = rs.length === 1, at = across ? cs : rs, line = across ? 'row' : 'column';
    if (at[at.length - 1] - at[0] === n - 1) return (n === 2 ? 'They’re ' : 'All ' + NUM[n] + ' are ') + b(across ? 'side by side' : n === 2 ? 'one above the other' : 'one under another') + ', in a ' + line + '.';
    return 'They’re in one ' + line + (n > 2 ? ', from the ' + (across ? 'left' : 'top') + ': ' : ', ') + gaps(at) + '.';
  }

  /* An X-Wing and the ones with more lines. Built on the lines that hold the digit in so few spots. */
  function fish(f, cells) {
    const rows = rowOf(f.units[0][0]) === rowOf(f.units[0][1]);
    const rs = sorted(cells.map(rowOf)), cs = sorted(cells.map(colOf));
    const [own, cross] = rows ? [rs, cs] : [cs, rs], [one, other] = rows ? ['row', 'column'] : ['column', 'row'];
    if (own.length === 2) return 'It’s built on ' + b('two ' + one + 's') + ', ' + apart(own[1] - own[0]) + '. The corners in each are ' + apart(cross[1] - cross[0]) + '.';
    const from = [rows ? 'top' : 'left', rows ? 'left' : 'top'];
    return 'It’s built on ' + b(NUM[own.length] + ' ' + one + 's') + ': from the ' + from[0] + ', ' + gaps(own) + '. The ' + other + 's they share: from the ' + from[1] + ', ' + gaps(cross) + '.';
  }
  function finned(f) {
    const rows = rowOf(f.units[0][0]) === rowOf(f.units[0][1]), corners = f.cells.filter(i => !f.fins.includes(i));
    const [on, at] = rows ? [rowOf, colOf] : [colOf, rowOf], fin = f.fins[0], band = x => Math.floor(x / 3);
    /* The fins share a box with one corner, or with where it would be, and never with both. */
    const near = band(Math.min(...corners.map(at))) === band(at(fin)), first = on(fin) === Math.min(...f.cells.map(on));
    const upper = x => (x ? 'upper' : 'lower'), left = x => (x ? 'left' : 'right');
    return fish(f, corners) + ' ' + (f.fins.length > 1 ? 'The ' + NUM[f.fins.length] + ' fins are' : 'The fin is') + ' beside the ' +
      b((rows ? left : upper)(near) + ' corner') + ' of the ' + b((rows ? upper : left)(first) + ' one') + '.';
  }

  /* Two lines are its towers. Lined up at the foot it stands, and it is as often on its side. */
  function skyscraper(f) {
    const [a1, a2, b1, b2] = f.cells, rows = rowOf(a1) === rowOf(b1), [on, at] = rows ? [rowOf, colOf] : [colOf, rowOf];
    const past = [b1, b2].filter(x => at(x) > at(a1)).length, split = past === 1;
    const lies = split ? '' : rows ? 'It lies on its side: ' : past ? 'It hangs upside down: ' : 'It stands upright: ';
    const end = split ? 'in the ' + b('middle') : 'at the ' + b(rows ? (past ? 'left' : 'right') : past ? 'top' : 'foot');
    return lies + (lies ? 'two ' : 'Two ') + (rows ? 'rows' : 'columns') + ', ' + apart(Math.abs(on(a1) - on(a2))) + ', lined up ' + end + '. The far ends are ' +
      b(many(Math.abs(at(b1) - at(b2)), rows ? 'column' : 'row')) + ' out of line' + (split ? ', one on each side' : '') + '.';
  }

  function wing(f) {
    const [p, a, c] = f.cells;
    const near = i => (rowOf(i) !== rowOf(p) && colOf(i) !== colOf(p) ? ', in the hinge’s box' : '');
    return 'From the hinge, one wing is ' + way(p, a) + near(a) + '. The other is ' + way(p, c) + near(c) + '.';
  }

  function kite(f) {
    const [farR, nearR, nearK, farK] = f.cells;
    return 'A row and a column that meet in one box. From there the row’s far end is ' + way(nearR, farR) + ' and the column’s is ' + way(nearK, farK) + '.';
  }
  function emptyRect(f) {
    const [A, Z] = f.cells.slice(-2), box = f.cells[0], down = colOf(A) === colOf(Z);
    return 'A box, and a pair in a ' + (down ? 'column to the ' + b(colOf(A) > colOf(box) ? 'right' : 'left') + ' of' : 'row ' + b(rowOf(A) > rowOf(box) ? 'below' : 'above')) +
      ' it. From the end in line with the box, the other is ' + way(A, Z) + '.';
  }
  function corners(f) {
    const [rs, cs] = [sorted(f.cells.map(rowOf)), sorted(f.cells.map(colOf))];
    return 'Four corners: the rows are ' + apart(rs[1] - rs[0]) + ' and the columns are ' + apart(cs[1] - cs[0]) + '.';
  }
  function wWing(f) {
    const [P, X, Y, Q] = f.cells, [p, x, y, q] = P < Q ? [P, X, Y, Q] : [Q, Y, X, P];
    return 'Two squares with the same two marks: from the upper one, the other is ' + way(p, q) + '. The link between them runs ' + way(x, y) + '.';
  }
  function joined(f) {
    return b(many(f.cells.length, 'square')) + ' joined up, across ' + b(many(sorted(f.cells.map(rowOf)).length, 'row')) + ' and ' + b(many(sorted(f.cells.map(colOf)).length, 'column')) + '.';
  }
  function chain(f) {
    const [p, q] = f.roof;
    return 'A chain through ' + b(many(f.cells.length, 'square')) + '. ' + (p === q ? 'It comes back to where it starts.' : 'From one end, the other is ' + way(Math.min(p, q), Math.max(p, q)) + '.');
  }

  const plain = f => fish(f, f.cells);
  const OF = { xwing: plain, swordfish: plain, jellyfish: plain, finned, skyscraper, xy_wing: wing, xyz_wing: wing, kite, empty_rect: emptyRect,
               unique_rect: corners, w_wing: wWing, colouring: joined, xy_chain: chain, aic: chain };
  /* One square lies no particular way, so there is nothing to say of it. */
  const words = f => (f.cells.length < 2 ? '' : (OF[f.id] || set)(OF[f.id] ? f : f.cells));

  /* The squares as they lie, cut out of the board. The lines are the ones the board draws. */
  function figure(f) {
    const NS = 'http://www.w3.org/2000/svg', rs = f.cells.map(rowOf), cs = f.cells.map(colOf);
    const top = Math.min(...rs), left = Math.min(...cs), h = Math.max(...rs) - top + 1, w = Math.max(...cs) - left + 1;
    const lines = root.document.createElementNS(NS, 'g');
    C.drawGeo(lines, f.lines.filter(l => f.cells.includes(l[0]) && f.cells.includes(l[1])));
    let squares = '';
    for (let r = top; r < top + h; r++) for (let c = left; c < left + w; c++) {
      const i = r * 9 + c;
      squares += '<rect x="' + (c + 0.05) + '" y="' + (r + 0.05) + '" width=".9" height=".9" rx=".2"' + (f.cells.includes(i) ? ' class="on"' : '') + '/>';
      if (i === f.pivot) squares += '<rect x="' + (c + 0.12) + '" y="' + (r + 0.12) + '" width=".76" height=".76" rx=".14" class="hinge"/>';
    }
    return '<svg class="lie" viewBox="' + [left - 0.3, top - 0.3, w + 0.6, h + 0.6].join(' ') + '" style="--w:' + (w + 0.6) + ';--h:' + (h + 0.6) + '" aria-hidden="true">' +
      squares + '<g class="geo2">' + lines.innerHTML + '</g></svg>';
  }

  root.SudokuLies = { words, figure };
})(typeof window !== 'undefined' ? window : globalThis);
