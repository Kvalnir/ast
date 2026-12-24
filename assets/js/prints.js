/* prints.js: a puzzle as a picture.

   Every digit is an ink and every square is a shape. A digit that was printed in
   the puzzle is a rounded square. One of yours is a drop, and its point turns as the
   game goes on: top left for the first quarter of the squares you had to fill, then
   top right, bottom right and bottom left. One the coach put in is a dot. So the
   board decides the picture, and so does the way it was solved.

   Nine inks for each level, chosen to be told apart on that level's own colour. A
   print brings its colour with it and is the same by day and by night: it is a thing
   that has been made, not a part of the page.

   It touches nothing on the page. tools/hero.js draws the first page's picture with
   it, and tools/card.js the one a shared link shows. */
(function (root) {
  'use strict';
  const C = root.SudokuCore, Re = root.SudokuReplay;

  const GROUND = { easy: '#0B5F50', normal: '#1747B5', challenging: '#17265E', extra: '#7A1242', master: '#3F1A7D' };
  const INK = {
    easy: ['', '#FBE08A', '#F2B705', '#EE7F2D', '#F6C4B0', '#BFDDC0', '#5FAE7E', '#06332B', '#8CCBEA', '#3F7BDB'],
    normal: ['', '#CFE6F5', '#7FBCE6', '#0D8C7A', '#0B1D57', '#F7B7A3', '#F0593A', '#F4C742', '#4E93EE', '#A9D3B5'],
    challenging: ['', '#F7C6B8', '#F0845A', '#DF3B24', '#A32438', '#F5C63C', '#F3E2B0', '#2F5BDB', '#9CC3EC', '#6E93F0'],
    extra: ['', '#F9CFDD', '#EE7BA6', '#3A0A20', '#F2A23A', '#F8DFA6', '#4636A3', '#A99BE8', '#E8502F', '#D12C68'],
    master: ['', '#E2D8FA', '#AE92EE', '#7A48D8', '#1C0842', '#F2C14A', '#F39A83', '#DB3C63', '#9BD0DA', '#2B8E9C']
  };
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

  /* The picture itself, as the inside of an svg ninety across: one path an ink. */
  function paths(level, r) {
    const by = {};
    let left = '';
    for (let i = 0; i < 81; i++) {
      const x = i % 9 * 10, y = Math.floor(i / 9) * 10;
      if (r.how[i] === null || !r.grid[i]) left += dot(x, y, 1);
      else by[r.grid[i]] = (by[r.grid[i]] || '') + shape(r.how[i], x, y);
    }
    return (left ? '<path fill="#fff" opacity=".28" d="' + left + '"/>' : '') +
      Object.keys(by).map(d => '<path fill="' + INK[level][d] + '" d="' + by[d] + '"/>').join('');
  }

  /* On its ground, with a margin and turned corners. */
  function picture(level, r, name) {
    return '<svg class="print" xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 100 100"' +
      (name ? ' role="img" aria-label="' + name + '"' : ' aria-hidden="true"') + '>' +
      '<rect x="-5" y="-5" width="100" height="100" rx="9" fill="' + GROUND[level] + '"/>' + paths(level, r) + '</svg>';
  }

  /* The puzzle as a row of 81: the digits on the board in the order they went in,
     each in its ink, and what is still to fill. It stands on the level's mat, which
     goes dark at night, and the inks that would be lost there have another in
     site.css: --deep. */
  const DEEP = { easy: 7, normal: 4, extra: 3, master: 4 };
  function bar(level, r) {
    let out = '';
    for (let k = 0; k < 81; k++) {
      const d = k < r.order.length ? r.grid[r.order[k]] : 0;
      out += '<rect x="' + k * 10 + '" width="7" height="14" rx="3.5" ' +
        (!d ? 'class="todo"' : d === DEEP[level] ? 'class="deep" fill="' + INK[level][d] + '"' : 'fill="' + INK[level][d] + '"') + '/>';
    }
    return '<svg viewBox="0 0 807 14" preserveAspectRatio="none" aria-hidden="true">' + out + '</svg>';
  }

  /* One shape on its own, for the words beside a print. */
  const key = how => '<svg viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" d="' + shape(how, 0, 0) + '"/></svg>';

  /* How many squares were filled each way. */
  const tally = r => ({
    printed: r.how.filter(h => h === PRINTED).length,
    coach: r.how.filter(h => h === COACH).length,
    yours: r.how.filter(h => typeof h === 'number').length
  });

  /* As a file to share, `px` across: the print on its ground, square to the edges. */
  function png(level, r, px) {
    const src = picture(level, r).replace(' rx="9"', '').replace('<svg ', '<svg width="' + px + '" height="' + px + '" ');
    return new Promise((yes, no) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = px;
        c.getContext('2d').drawImage(img, 0, 0, px, px);
        c.toBlob(b => (b ? yes(b) : no(new Error('no picture'))), 'image/png');
      };
      img.onerror = () => no(new Error('no picture'));
      img.src = 'data:image/svg+xml,' + encodeURIComponent(src);
    });
  }

  root.SudokuPrints = { GROUND, INK, PRINTED, COACH, read, picture, bar, key, tally, png };
})(typeof window !== 'undefined' ? window : globalThis);
