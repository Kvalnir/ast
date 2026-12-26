/* fresh.js — a practice figure nobody has seen before.

   figures.js holds positions that were found on real boards and checked: some
   have the pattern in them, some only look as if they do. deal() makes a new one
   of any of them. It swaps the digits for each other, the rows within a band, the
   bands, and the same for the columns, which is everything a sudoku will let you
   swap without changing what is true on it. So a yes is still a yes and a no is
   still a no, and there are millions of millions of ways to do it.

   Nothing here touches the page: draw() gives back the markup tools/mini.py
   would have, and tests/engine.test.js holds the two to that. Rows are never
   turned into columns, because the stock has both and the sentence that goes
   with a figure says which it is. */
(function (root) {
  'use strict';
  const C = root.SudokuCore;
  const { rowOf, colOf, cellName } = C;

  function shuffle(list, rnd) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* Where each row, column, box and digit goes. */
  const SAME = { row: [0, 1, 2, 3, 4, 5, 6, 7, 8], col: [0, 1, 2, 3, 4, 5, 6, 7, 8], digit: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] };
  function swap(rnd) {
    const three = [0, 1, 2], lines = () => shuffle(three, rnd).flatMap(b => shuffle(three, rnd).map(x => b * 3 + x));
    return { row: lines(), col: lines(), digit: [0].concat(shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd)) };
  }
  const square = (m, i) => m.row[rowOf(i)] * 9 + m.col[colOf(i)];
  const box = (m, b) => Math.floor(m.row[Math.floor(b / 3) * 3] / 3) * 3 + Math.floor(m.col[(b % 3) * 3] / 3);

  /* The sentence, with every square, row, column, box and digit in it moved too.
     Lists are put back in order, as the generator had them. The numbers that count
     something are left alone: "and 2 more", "4 squares". */
  const TOKENS = /r\dc\d(?:(?:, | and | or )r\dc\d)*|\b(rows?|columns?|box(?:es)?) (\d(?:(?:, | and | or )\d)*)|and \d+ more|\d+ squares|\d(?:(?:\/\d)+|(?:, \d)* (?:and|or) (?:the )?\d)?/gi;
  const relist = (text, one, move) => {
    const got = text.match(one).map(move).sort((a, b) => a - b);
    return { got, back: say => text.replace(one, () => say(got.shift())) };
  };
  function said(text, m) {
    return text.replace(TOKENS, (all, unit, nums) => {
      if (unit) {
        const k = unit[0].toLowerCase(), by = k === 'r' ? n => m.row[n - 1] : k === 'c' ? n => m.col[n - 1] : n => box(m, n - 1);
        return unit + ' ' + relist(nums, /\d/g, by).back(n => n + 1);
      }
      if (/more|squares/.test(all)) return all;
      if (/^r/i.test(all)) return relist(all, /r\dc\d/g, s => square(m, (s[1] - 1) * 9 + (s[3] - 1))).back(cellName);
      return relist(all, /\d/g, d => m.digit[d]).back(String);
    });
  }

  /* "2-4-8" to [[2, false], [4, true], [8, true]], moved, and in order again. A
     hidden pair's or quad's answer has what stays first and what goes after it. */
  const marks = (lab, m, keepFirst) => [...lab.matchAll(/(-?)(\d)/g)].map(x => [m.digit[x[2]], !!x[1]])
    .sort((a, b) => (keepFirst && a[1] - b[1]) || a[0] - b[0]);

  const FISH = ['xwing', 'swordfish', 'jellyfish', 'finned'];
  /* key: which pattern. item: one line of figures.js. m: a swap(), or nothing for
     the position as it was found. */
  function deal(key, item, m) {
    m = m || SAME;
    const [cap, warm, tint, squares, lines] = item;
    const was = squares.split(',').map(s => ({ i: +s.slice(0, 2), cls: s[2], faces: s.slice(3).split('|') }));
    const cells = new Map(was.map(({ i, cls, faces }) => [square(m, i), {
      cls: cls === 'k' ? 'xk' : cls,
      faces: faces.map((f, n) => (f === '.' ? '·' : marks(f, m, /^hidden/.test(key) && n === 1)))
    }]));
    /* A fish's line runs from its first spot to its last, and after a swap those
       may be two others. */
    const on = was.filter(c => 'brf'.includes(c.cls)).map(c => c.i);
    const ends = (a, b) => {
      const along = rowOf(a) === rowOf(b) ? rowOf : colOf, across = along === rowOf ? colOf : rowOf;
      const lo = Math.min(across(a), across(b)), hi = Math.max(across(a), across(b));
      const all = on.filter(i => along(i) === along(a) && across(i) >= lo && across(i) <= hi).concat(a, b)
        .map(i => square(m, i)).sort((x, y) => x - y);
      return [all[0], all[all.length - 1]];
    };
    return {
      key, cells, cap: said(cap, m), warm: said(warm, m),
      tint: !tint ? null : tint[0] === 'box' ? ['box', box(m, tint[1])] : [tint[0], m[tint[0]][tint[1] - 1] + 1],
      geo: lines.map(([a, b, style]) => (FISH.includes(key) ? ends(a, b) : [square(m, a), square(m, b)]).concat(style))
    };
  }

  /* ---- drawing one: tools/mini.py, line for line ---- */
  const PER = n => Math.min(5, 30 / Math.max(1, n));
  const tenth = n => String(Math.round(n * 10) / 10);
  function overlay(fig) {
    const { geo, key } = fig, mid = i => [colOf(i) + 0.5, rowOf(i) + 0.5];
    const frame = C.rectangle(geo);
    if (frame) {
      const [x1, y1] = mid(frame[0]), [x2, y2] = mid(frame[1]);
      return '<rect class="frame" pathLength="1" x="' + (x1 - 0.535).toFixed(3) + '" y="' + (y1 - 0.535).toFixed(3) + '" width="' +
        (x2 - x1 + 1.07).toFixed(2) + '" height="' + (y2 - y1 + 1.07).toFixed(2) + '" rx=".3"/>';
    }
    const inks = C.lineColours(geo), per = PER(geo.length);
    return geo.map(([a, b, style], k) => {
      let [x1, y1] = mid(a), [x2, y2] = mid(b);
      /* Up to the marks and not through them: three squares, and the marks are the argument. */
      if (key === 'xy_wing') {
        const n = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / n * 0.36, dy = (y2 - y1) / n * 0.36;
        x1 += dx; y1 += dy; x2 -= dx; y2 -= dy;
      }
      const line = (ink, ax, ay, bx, by) => '<line class="' + style + ' c' + ink + '" style="--i:' + tenth(k * per) + '"' +
        (style === 'cross' ? '' : ' pathLength="1"') + ' x1="' + ax.toFixed(2) + '" y1="' + ay.toFixed(2) + '" x2="' + bx.toFixed(2) + '" y2="' + by.toFixed(2) + '"/>';
      const [ca, cb] = inks[k], mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      return ca === cb ? line(ca, x1, y1, x2, y2) : line(ca, x1, y1, mx, my) + line(cb, x2, y2, mx, my);
    }).join('');
  }

  function draw(fig) {
    const { cells, geo, tint } = fig;
    const faces = [];
    cells.forEach(c => c.faces.forEach(f => faces.push({ f, ring: c.cls === 'r' || c.cls === 'f', n: f === '·' ? 1 : f.length, gone: f === '·' ? 0 : f.filter(x => x[1]).length })));
    const most = Math.max(0, ...faces.map(x => x.n));
    const tight = faces.some(x => x.n === 3 && (x.gone || x.ring));
    const across = most > 4 ? 3 : most === 4 || tight ? 2 : most;
    let size = 1, tall = 1;
    faces.forEach(x => {
      size = Math.max(size, Math.min(x.n, across) * (x.ring ? 1.3 : 1) + 0.17 * Math.min(across, x.gone));
      if (x.n > across) tall = 2;
    });
    const face = f => (f === '·' ? f : f.map(([d, gone], k) => (k && k % across === 0 ? '<br>' : '') + (gone ? '<s>' + d + '</s>' : d)).join(''));
    const lab = c => {
      const [a, b] = c.faces.map(face);
      const s = b === undefined ? a : '<span class="cold">' + a + '</span><span class="warm">' + b + '</span>';
      return s ? '<span class="lab">' + s + '</span>' : '';
    };
    const struck = [...cells.keys()].filter(i => cells.get(i).cls[0] === 'x' || cells.get(i).faces.some(f => f !== '·' && f.some(x => x[1]))).sort((a, b) => a - b);
    const start = geo.length ? 6 + geo.length * PER(geo.length) + 4 : 6, gap = Math.min(3, 18 / Math.max(1, struck.length));
    const tinted = i => tint && (tint[0] === 'row' ? rowOf(i) === tint[1] - 1 : tint[0] === 'col' ? colOf(i) === tint[1] - 1 : C.boxOf(i) === tint[1]);
    let out = '<div class="miniwrap"><div class="mini" style="--n:' + Number(size.toPrecision(3)) + (tall > 1 ? ';--l:' + tall : '') + '" role="img" aria-label="' + fig.cap + '">';
    for (let i = 0; i < 81; i++) {
      const c = cells.get(i), cls = (tinted(i) ? ['tint'] : []).concat(c ? c.cls : []), k = struck.indexOf(i);
      out += '<i' + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + (k < 0 ? '' : ' style="--i:' + tenth(start + k * gap) + '"') + '>' + (c ? lab(c) : '') + '</i>';
    }
    return out + '</div>' + (geo.length ? '<svg class="geo3" viewBox="0 0 9 9" preserveAspectRatio="none" aria-hidden="true">' + overlay(fig) + '</svg>' : '') + '</div>';
  }

  root.SudokuFresh = { SAME, shuffle, swap, deal, draw, said };
})(typeof window !== 'undefined' ? window : globalThis);
