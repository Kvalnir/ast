/* prints.js: a puzzle as a picture.

   Every digit is an ink and every square is a shape. A digit that was printed in
   the puzzle is a rounded square. One of yours is a drop, and its point turns as the
   game goes on: top left for the first quarter of the squares you had to fill, then
   top right, bottom right and bottom left. One the coach put in is a dot. So the
   board decides the picture, and so does the way it was solved.

   Nine inks for each level, chosen to be told apart from each other and from that
   level's own colour, and twice over: pale ground by day and deep by night. Each
   shape carries both, the day's as its fill and the night's beside it as --n, and
   site.css says when it is night.

   It touches nothing on the page. tools/hero.js draws the first page's picture with
   it, and tools/card.js the one a shared link shows. */
(function (root) {
  'use strict';
  const C = root.SudokuCore, Re = root.SudokuReplay;

  const GROUND = {
    day: { easy: '#D8E5D3', normal: '#CEE2E6', challenging: '#D4DFEE', extra: '#CBCFE6', master: '#E0D6EE' },
    night: { easy: '#2F5038', normal: '#1B4E5B', challenging: '#263D73', extra: '#1F2342', master: '#3F2D66' }
  };
  const INK = {
    day: {
      easy: ['', '#D5C27E', '#DA964E', '#C16D4D', '#E5B2A3', '#8CBA92', '#4D7D5E', '#504A7E', '#7FB4D2', '#5676AF'],
      normal: ['', '#D7C480', '#DA964E', '#C16D4D', '#E7B4A4', '#93BF9E', '#427D6E', '#48477C', '#7AABD9', '#4A66A8'],
      challenging: ['', '#94B4C2', '#669DC8', '#4B8072', '#1D2B4C', '#E2AC9C', '#C56C58', '#DCB454', '#4D6FB2', '#94C199'],
      extra: ['', '#E5B4A7', '#CF8966', '#B65F4E', '#4E7E75', '#DCB252', '#C2B487', '#3F5A9A', '#83B2DA', '#7C87CA'],
      master: ['', '#ABA3CE', '#8E76C5', '#5A4693', '#1D1634', '#DBB158', '#E1A493', '#B86D51', '#86BCC7', '#477E86']
    },
    night: {
      easy: ['', '#F3E0A0', '#E3AE3F', '#D8783F', '#ECB9A6', '#A9DBB8', '#69B585', '#9B87D6', '#94C9E8', '#5688DA'],
      normal: ['', '#F3E0A0', '#E3AE3F', '#D8783F', '#ECB9A6', '#A9DBB8', '#5CB388', '#9B87D6', '#94C9E8', '#4F86DC'],
      challenging: ['', '#D9E8F2', '#7FB6DE', '#3C9F8B', '#A48CDD', '#EDB6A4', '#DD6A50', '#EAC05A', '#5890E2', '#ABD6AE'],
      extra: ['', '#EFC3B7', '#E08860', '#CB5540', '#479487', '#EABF58', '#EFE6C8', '#4268CC', '#9BC4EA', '#7F92E6'],
      master: ['', '#E4DEF6', '#AD98E6', '#8463D6', '#5E88DC', '#EAC060', '#E99C88', '#D8704A', '#9FD3DC', '#3C9C9F']
    }
  };
  /* A colour that knows both: `at` picks one out of a set. For a picture that is one or
     the other for good, `only` is 'day' or 'night'. */
  const fill = (at, only) => (only ? 'fill="' + at(only) + '"' : 'fill="' + at('day') + '" style="--n:' + at('night') + '"');
  const PRINTED = 'p', COACH = 'c';           // and 0 to 3 for yours

  /* ---------------- the three shapes, in a square ten across ---------------- */
  const n = v => String(+v.toFixed(2)).replace(/^(-?)0\./, '$1.');
  const round = (x, y, w, [a, b, c, d]) =>
    'M' + n(x + a) + ' ' + n(y) + 'h' + n(w - a - b) + 'a' + b + ' ' + b + ' 0 0 1 ' + b + ' ' + b +
    'v' + n(w - b - c) + 'a' + c + ' ' + c + ' 0 0 1-' + c + ' ' + c + 'h' + n(c + d - w) +
    'a' + d + ' ' + d + ' 0 0 1-' + d + '-' + d + 'v' + n(d + a - w) + 'a' + a + ' ' + a + ' 0 0 1 ' + a + '-' + a + 'z';
  const dot = (x, y, r) => 'M' + n(x + 5 - r) + ' ' + n(y + 5) + 'a' + r + ' ' + r + ' 0 1 0 ' + n(2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0-' + n(2 * r) + ' 0z';
  const shape = (how, x, y) =>
    how === PRINTED ? round(x + 0.4, y + 0.4, 9.2, [3, 3, 3, 3])
    : how === COACH ? dot(x, y, 2.9)
    : round(x + 0.4, y + 0.4, 9.2, [0, 1, 2, 3].map(k => (k === how ? 1.6 : 4.6)));

  /* Who filled each square and when, out of a game's log (replay.js): the shape for
     each of the 81, null for an empty one, and the squares in the order they were
     filled. `grid` is the board as it stands, for a game whose log wasn't kept: what
     is on it that wasn't printed is yours, at no particular time. */
  function read(p, log, grid) {
    const given = C.parse(p), who = new Map();
    const now = grid ? grid.slice() : given.slice();
    if (log) log.slice(1).forEach(m => m.slice(2).map(Re.read).forEach(x => {
      if (x.kind === Re.WRITE) { who.delete(x.i); who.set(x.i, m[1]); if (!grid) now[x.i] = x.d; }
      else if (x.kind === Re.RUB) { who.delete(x.i); if (!grid) now[x.i] = 0; }
    }));
    const order = [], todo = given.filter(v => !v).length;
    given.forEach((v, i) => { if (v) order.push(i); });
    const mine = [...who.keys()].filter(i => !given[i] && now[i]);
    given.forEach((v, i) => { if (!v && now[i] && !who.has(i)) mine.unshift(i); });
    const how = given.map(v => (v ? PRINTED : null));
    mine.forEach((i, k) => {
      how[i] = who.get(i) === 1 ? COACH : who.has(i) ? Math.min(3, Math.floor(k / todo * 4)) : 0;
      order.push(i);
    });
    return { grid: now, how, order };
  }

  /* One small enough to keep hundreds of, for the calendar: a letter a square, which
     says the digit and the shape. What was printed is the puzzle, so that can be had
     back out of it as well. Only a finished one has something in every square. */
  const HOWS = [PRINTED, COACH, 0, 1, 2, 3], CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz01';
  const pack = r => (r.how.every((h, i) => h !== null && r.grid[i]) ? r.how.map((h, i) => CODE[(r.grid[i] - 1) * 6 + HOWS.indexOf(h)]).join('') : '');
  function unpack(s) {
    const at = [...s].map(c => CODE.indexOf(c));
    return { grid: at.map(n => Math.floor(n / 6) + 1), how: at.map(n => HOWS[n % 6]), order: [] };
  }
  const puzzleOf = r => r.how.map((h, i) => (h === PRINTED ? r.grid[i] : 0)).join('');

  /* The picture itself, as the inside of an svg ninety across: one path an ink. */
  function paths(level, r, only) {
    const by = {};
    let left = '';
    for (let i = 0; i < 81; i++) {
      const x = i % 9 * 10, y = Math.floor(i / 9) * 10;
      if (r.how[i] === null || !r.grid[i]) left += dot(x, y, 1);
      else by[r.grid[i]] = (by[r.grid[i]] || '') + shape(r.how[i], x, y);
    }
    return (left ? '<path ' + fill(t => (t === 'day' ? '#22283A' : '#F1EEE6'), only) + ' opacity=".24" d="' + left + '"/>' : '') +
      Object.keys(by).map(d => '<path ' + fill(t => INK[t][level][d], only) + ' d="' + by[d] + '"/>').join('');
  }

  /* On its ground, with a margin and turned corners. The margin is wider round a very
     small one, or the shapes run into whatever is next to it. */
  function picture(level, r, name, only, edge = 5) {
    const w = 90 + 2 * edge, at = '"-' + edge + '" y="-' + edge + '" width="' + w + '" height="' + w + '"';
    return '<svg class="print" xmlns="http://www.w3.org/2000/svg" viewBox="-' + edge + ' -' + edge + ' ' + w + ' ' + w + '"' +
      (name ? ' role="img" aria-label="' + name + '"' : ' aria-hidden="true"') + '>' +
      '<rect x=' + at + ' rx="9" ' + fill(t => GROUND[t][level], only) + '/>' + paths(level, r, only) + '</svg>';
  }

  /* The same picture to lay over the board itself, a shape on each square, so it is
     without a margin and in pieces that can arrive one at a time, in the order the
     squares were filled. Each piece brings the ground of its own square with it, and
     the ground of the whole board goes over those, or the joins show as hairlines. */
  function over(level, r) {
    const at = i => [i % 9 * 10, Math.floor(i / 9) * 10], ground = fill(t => GROUND[t][level]);
    return '<svg class="print" viewBox="0 0 90 90" aria-hidden="true"><g>' +
      r.order.map(i => '<rect x="' + at(i)[0] + '" y="' + at(i)[1] + '" width="10" height="10" ' + ground + '/>').join('') + '</g>' +
      '<rect class="whole" width="90" height="90" ' + ground + '/><g>' +
      r.order.map(i => '<path ' + fill(t => INK[t][level][r.grid[i]]) + ' d="' + shape(r.how[i], ...at(i)) + '"/>').join('') + '</g></svg>';
  }

  /* The puzzle as a row of 81: the digits on the board in the order they went in,
     each in its ink, and what is still to fill. It stands on the level's mat. */
  function bar(level, r) {
    let out = '';
    for (let k = 0; k < 81; k++) {
      const d = k < r.order.length ? r.grid[r.order[k]] : 0;
      out += '<rect x="' + k * 10 + '" width="7" height="14" rx="3.5" ' + (d ? fill(t => INK[t][level][d]) : 'class="todo"') + '/>';
    }
    return '<svg viewBox="0 0 807 14" preserveAspectRatio="none" aria-hidden="true">' + out + '</svg>';
  }

  /* One shape on its own, for the words beside a print. */
  const key = how => '<svg viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" d="' + shape(how, 0, 0) + '"/></svg>';

  /* What to read a print by: the level's nine inks with their digits, and what each
     shape says. */
  function legend(level) {
    const li = (svg, said) => '<li>' + svg + said + '</li>';
    const ink = d => '<svg viewBox="0 0 10 10"><path ' + fill(t => INK[t][level][d]) + ' d="' + shape(PRINTED, 0, 0) + '"/></svg>';
    return '<ul class="inks">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => li(ink(d), d)).join('') + '</ul>' +
      '<ul class="finkey">' + li(key(PRINTED), 'Printed') + li(key(0), 'Yours') + li(key(COACH), 'The coach’s') + '</ul>' +
      '<p>The point on yours says which quarter of the game:</p>' +
      '<ul class="finkey">' + ['first', 'second', 'third', 'last'].map((q, k) => li(key(k), q)).join('') + '</ul>';
  }

  /* How many squares were filled each way. */
  const tally = r => ({
    printed: r.how.filter(h => h === PRINTED).length,
    coach: r.how.filter(h => h === COACH).length,
    yours: r.how.filter(h => typeof h === 'number').length
  });

  /* As a file, by 'day' or by 'night': the print on its ground, square to the edges. */
  const png = (level, r, px, only) => drawn(picture(level, r, '', only).replace(' rx="9"', ''), px, px);
  /* And at the size of a whole screen. On a phone the print is under where the lock
     screen has its clock and clear of the buttons at the foot. On anything wider than
     it is tall it is in the middle. */
  function wallpaper(level, r, w, h, only) {
    const tall = h > w, side = Math.round(tall ? w * 0.8 : h * 0.62), x = Math.round((w - side) / 2), y = Math.round(h * (tall ? 0.6 : 0.5) - side / 2);
    return drawn('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '"><rect width="' + w + '" height="' + h + '" ' + fill(t => GROUND[t][level], only) + '/>' +
      '<g transform="translate(' + x + ' ' + y + ') scale(' + side / 90 + ')">' + paths(level, r, only) + '</g></svg>', w, h);
  }
  function drawn(svg, w, h) {
    const src = svg.replace('<svg ', '<svg width="' + w + '" height="' + h + '" ');
    return new Promise((yes, no) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        c.toBlob(b => (b ? yes(b) : no(new Error('no picture'))), 'image/png');
      };
      img.onerror = () => no(new Error('no picture'));
      img.src = 'data:image/svg+xml,' + encodeURIComponent(src);
    });
  }

  root.SudokuPrints = { GROUND, INK, PRINTED, COACH, read, picture, over, bar, key, legend, tally, pack, unpack, puzzleOf, png, wallpaper };
})(typeof window !== 'undefined' ? window : globalThis);
