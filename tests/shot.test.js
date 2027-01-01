/* Boards out of pictures. The pictures are drawn here: other apps' screenshots
   don't go in this repo. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { start, visit, site, PHONE, PUZZLE, ANSWER, stored, write } = require('./helper');
start();

/* A few ways other apps draw one: with heavy lines, in the dark, and with no
   lines between the squares at all, only a tint. */
const STYLES = {
  lines: { page: '#f2f1f6', open: '#fff', given: '#e9e8ee', line: '#c8c8cc', box: '#3a3a3c', ink: '#000', mine: '#000', note: '#111', font: 'Instrument Sans' },
  dark: { page: '#0d1417', open: '#16202a', given: '#16202a', line: '#2b3a46', box: '#6b7f90', ink: '#e6edf3', mine: '#5aa9ff', note: '#8fa3b5', font: 'Bricolage Grotesque' },
  tint: { page: '#ddd', open: '#fbe5d6', given: '#eed3c3', line: '', box: '#bbb', ink: '#333740', mine: '#333740', note: '#777', font: 'DM Mono' }
};
/* The puzzle with a few more digits in, and every note that is still possible. */
const GRID = [...PUZZLE].map((v, i) => Number(v) || (i % 7 === 2 ? Number(ANSWER[i]) : 0));
const sees = (a, b) => a % 9 === b % 9 || Math.floor(a / 9) === Math.floor(b / 9) ||
  (Math.floor(a / 27) === Math.floor(b / 27) && Math.floor(a % 9 / 3) === Math.floor(b % 9 / 3));
const NOTES = GRID.map((v, i) => (v ? [] : [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => !GRID.some((x, j) => x === d && sees(i, j)))));

/* Some of the notes, for a style that draws those another way: crossed off, and plain
   where the rest are highlighted. */
const gone = (i, d) => i % 4 === 1 && d === NOTES[i][0], quiet = (i, d) => (i + d) % 4 === 0;

function draw(s) {
  const size = 378, c = size / 9, box = (x, y, w, h, more, inside = '') =>
    `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${more}">${inside}</div>`;
  let html = '';
  GRID.forEach((v, i) => {
    const given = PUZZLE[i] !== '0';
    html += box(i % 9 * c, Math.floor(i / 9) * c, c, c,
      `background:${given ? s.given : s.open};color:${given ? s.ink : s.mine};font-size:${c * 0.6}px;line-height:${c}px;text-align:center`,
      v || NOTES[i].map(d => box((d - 1) % 3 * c / 3, Math.floor((d - 1) / 3) * c / 3, c / 3, c / 3,
        `font-size:${c * 0.25}px;line-height:${c / 3}px;color:${s.note};${s.each ? s.each(i, d) : ''}`,
        d + (s.stroke && gone(i, d) ? box(c * 0.03, c / 6 - c * 0.016, c * 0.27, c * 0.032, `background:${s.stroke};transform:rotate(-45deg)`) : ''))).join(''));
  });
  for (let q = 0; q <= 9; q++) {
    const heavy = q % 3 === 0, w = heavy ? 3 : 1, colour = heavy ? s.box : s.line;
    if (!colour || (!s.line && (q === 0 || q === 9))) continue;
    html += box(q * c - w / 2, 0, w, size, 'background:' + colour) + box(0, q * c - w / 2, size, w, 'background:' + colour);
  }
  const face = (name, file) => `@font-face{font-family:"${name}";src:url(tests/fonts/${file}.woff2)}`;
  return `<!DOCTYPE html><style>${face('Instrument Sans', 'instrument-sans') + face('Bricolage Grotesque', 'bricolage-grotesque') + face('DM Mono', 'dm-mono-400')}body{margin:0;background:${s.page};color:${s.ink};font-family:"${s.font}"}</style>
    <p style="padding:30px 12px">Puzzle 144 &nbsp; 12:41</p>
    <div style="position:relative;width:${size}px;height:${size}px;margin:0 auto;overflow:hidden">${html}</div>
    <p style="text-align:center;font-size:30px;letter-spacing:14px">123456789</p>`;
}
async function bringIn(page, buffer) {
  await page.setInputFiles('#fShot', { name: 'shot.png', mimeType: 'image/png', buffer });
  await page.waitForFunction(() => /^Read /.test(document.getElementById('cNote').textContent) ||
    !/Reading|another app/.test(document.getElementById('pStuck').textContent));
}

for (const name of Object.keys(STYLES)) {
  test('a board drawn with ' + name + ' comes in as it was', async t => {
    const page = await visit(t, undefined, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    await page.route('**/drawn.html', r => r.fulfill({ contentType: 'text/html', body: draw(STYLES[name]) }));
    await page.goto(site.base + 'drawn.html');
    await page.evaluate(() => document.fonts.ready);
    const picture = await page.screenshot();
    const play = await visit(t, 'trainer.html');
    await bringIn(play, picture);
    const got = await stored(play, 'ast:position');
    assert.equal(got.grid.join(''), GRID.join(''), await play.textContent('#pStuck'));
    assert.equal(got.puzzle.p.replace(/\./g, '0'), PUZZLE, 'printed and yours told apart');
    assert.deepEqual(got.notes.map(n => n.sort().join('')), NOTES.map(n => n.join('')));
  });
}

/* Plain notes in grey and highlighted ones in yellow, as Good Sudoku has them: beside that
   much yellow the grey ones were down as faded, and so as crossed off. And one that only
   fades them, where a pale note is the same ink as the rest and is crossed off. */
const night = { page: '#000', open: '#333', given: '#000', line: '#18150b', box: '#2f260d', ink: '#d0d0d0', mine: '#d0d0d0', font: 'Instrument Sans' };
/* Good Sudoku's light board, where the notes are large and so near the corners that a 9 meets two
   sides of what is looked at: it was taken for the bend of a ring and left out. */
const day = { page: '#ddd', open: '#fff', given: '#e0e0e0', line: '', box: '#bbb', ink: '#33373d', mine: '#33373d', note: '#00aeea', stroke: '#ffb0b0' };
const corner = d => `font-size:14px;font-weight:700;text-align:${['left;text-indent:1.5px', 'center', 'right;width:12.5px'][(d - 1) % 3]};line-height:${[13, 14, 15][Math.floor((d - 1) / 3)]}px;`;
for (const [name, type, style] of [
  ['most notes highlighted in yellow and some struck', 'png', { note: '#ffcf3e', stroke: '#3e0001', each: (i, d) => (gone(i, d) ? 'color:#525252' : quiet(i, d) ? 'color:#8c8c8c' : '') }],
  ['the same, saved as a JPEG', 'jpeg', { note: '#ffcf3e', stroke: '#3e0001', each: (i, d) => (gone(i, d) ? 'color:#525252' : quiet(i, d) ? 'color:#8c8c8c' : '') }],
  ['crossed-off notes faded, in grey', 'png', { note: '#ddd', each: (i, d) => (gone(i, d) ? 'opacity:.35' : '') }],
  ['crossed-off notes faded, in blue', 'png', { note: '#5aa9ff', each: (i, d) => (gone(i, d) ? 'opacity:.35' : '') }],
  ['large notes, right in the corners of their squares', 'png', { ...day, each: (i, d) => corner(d) + (gone(i, d) ? 'color:#c4c6c8' : quiet(i, d) ? 'color:#808285' : '') }]
]) {
  test('only what is crossed off comes in crossed off: ' + name, async t => {
    const page = await visit(t, undefined, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    await page.route('**/drawn.html', r => r.fulfill({ contentType: 'text/html', body: draw({ ...night, ...style }) }));
    await page.goto(site.base + 'drawn.html');
    await page.evaluate(() => document.fonts.ready);
    const picture = await page.screenshot(type === 'png' ? { type } : { type, quality: 80 });
    const play = await visit(t, 'trainer.html');
    await bringIn(play, picture);
    const got = await stored(play, 'ast:position');
    assert.equal(got.grid.join(''), GRID.join(''), await play.textContent('#pStuck'));
    assert.deepEqual(got.notes.map(n => n.sort().join('')), NOTES.map(n => n.join('')));
    /* A dark stroke can be lost in a JPEG, which leaves a note in. One never goes that shouldn't. */
    if (type === 'jpeg') assert.deepEqual(got.off.map((n, i) => n.filter(d => !gone(i, d))).flat(), []);
    else assert.deepEqual(got.off.map(n => n.sort().join('')), NOTES.map((n, i) => n.filter(d => gone(i, d)).join('')));
  });
}

/* The way in from the top of the page, and again with the same picture further on. */
test('a screenshot from New game, and the same one again after playing on or ending it', async t => {
  const page = await visit(t, undefined, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  await page.route('**/drawn.html', r => r.fulfill({ contentType: 'text/html', body: draw(STYLES.lines) }));
  await page.goto(site.base + 'drawn.html');
  await page.evaluate(() => document.fonts.ready);
  const buffer = await page.screenshot(), none = await (await visit(t, 'cheatsheet.html')).screenshot();
  const play = await visit(t, 'trainer.html', PHONE);
  const bring = async buffer => {
    if (!await play.isVisible('#sheet')) await play.tap('#bNew');
    const asked = play.waitForEvent('filechooser');
    await play.tap('#pToday [data-key="shot"]');
    await (await asked).setFiles({ name: 'shot.png', mimeType: 'image/png', buffer });
  };
  const there = async () => {
    await play.waitForFunction(() => !document.getElementById('sheet').open);
    assert.equal((await stored(play, 'ast:position')).grid.join(''), GRID.join(''));
    assert.equal(await stored(play, 'ast:shelf'), null, 'nothing of it is left under Unfinished');
  };
  await bring(none);
  await play.waitForFunction(() => /no Sudoku grid/.test(document.getElementById('pShotSay').textContent));
  assert.equal(await play.isVisible('#pShotSay'), true, 'it says so where you are looking');
  await bring(buffer);
  await there();
  const i = GRID.indexOf(0);
  await write(play, i, +ANSWER[i]);
  assert.notEqual((await stored(play, 'ast:position')).grid.join(''), GRID.join(''));
  await bring(buffer);
  await there();
  await play.tap('#bNew');
  await play.tap('#pNow .rowdo');
  await play.tap('#pNow .rowdo');
  await bring(buffer);
  await there();
});

test('this site’s own board, with a note crossed off and a digit wrong', async t => {
  for (const theme of ['light', 'dark']) {
    const page = await visit(t, 'trainer.html#p=' + PUZZLE, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, theme });
    await page.click('#sq2');
    await page.click('#padMark .key:nth-child(1)');
    await write(page, 5, 2);
    await write(page, 6, 9);
    const play = await visit(t, 'trainer.html');
    await page.evaluate(() => window.scrollTo(0, 0));
    await bringIn(play, await page.screenshot());
    const [was, got] = [await stored(page, 'ast:position'), await stored(play, 'ast:position')];
    assert.equal(got.grid.join(''), was.grid.join(''), theme);
    assert.deepEqual(got.off, was.off);
    assert.match(await play.textContent('#cNote'), /is wrong, and struck through/);
  }
});

/* A chip with a ring round it was read as another digit, and every note in the
   selected square as crossed off. The smaller pictures are what a screenshot is
   once it has been sent somewhere. */
test('this site’s own board, with notes highlighted, a digit lit and squares selected', async t => {
  /* The last is a desktop's, where the ring round a chip touches the note under it. */
  for (const [width, theme, scale] of [[440, 'dark', 2.69], [390, 'light', 3], [390, 'dark', 2], [1280, 'dark', 1]]) {
    const page = await visit(t, 'trainer.html#p=' + PUZZLE, { viewport: { width, height: 900 }, deviceScaleFactor: scale, theme });
    await page.evaluate(() => { document.getElementById('settings').open = true; });
    await page.uncheck('#sPairs');
    await page.click('#bAutoclear');
    await write(page, 9 * 7 + 1, 8);                /* one of yours, lit along with the printed ones */
    const mark = async (cells, d, times) => {
      await page.keyboard.press('Escape');
      for (const i of cells) await page.click('#sq' + i, { modifiers: ['Shift'] });
      for (let k = 0; k < times; k++) await page.keyboard.press('n');
      await page.keyboard.press('Shift+' + d);
      for (let k = 0; k < (3 - times) % 3; k++) await page.keyboard.press('n');
    };
    await mark([2, 10, 11, 28, 29], 2, 1);
    await mark([37, 38], 2, 0);
    await mark([5, 14, 23], 4, 0);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.keyboard.press('2');
    await page.click('#sq10');
    await page.click('#sq11', { modifiers: ['Shift'] });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.move(2, 2);
    const was = await stored(page, 'ast:position'), play = await visit(t, 'trainer.html');
    assert.ok(was.hi.flat().length >= 5 && was.off.flat().length >= 4, 'there is something to misread');
    await bringIn(play, await page.screenshot());
    const got = await stored(play, 'ast:position'), sorted = a => a.map(x => [...x].sort().join(''));
    assert.equal(got.grid.join(''), was.grid.join(''), theme + width);
    assert.deepEqual(sorted(got.notes), sorted(was.notes), theme + width);
    assert.deepEqual(sorted(got.off), sorted(was.off), theme + width);
  }
});

/* Two chips that meet, side by side, one over the other or at a corner, are one shape in
   a picture. Cut wrongly, a 5 and a 7 came in as the digit 2. A phone's own screenshot is
   a PNG, but one that has been sent to somebody is often a JPEG. */
test('this site’s own board, with two highlighted in a square however they meet', async t => {
  const list = [['dark', 402, 3], ['light', 402, 3], ['dark', 1280, 1], ['light', 1280, 1]];
  await Promise.all(list.map(async ([theme, width, scale]) => {
    const page = await visit(t, 'trainer.html#p=' + PUZZLE, { viewport: { width, height: 900 }, deviceScaleFactor: scale, theme });
    await page.evaluate(() => { document.getElementById('settings').open = true; });
    await page.uncheck('#sPairs');
    if (await page.getAttribute('#bAutoclear', 'aria-pressed') === 'true') await page.click('#bAutoclear');
    await page.click('#bHi');
    const used = {}, plan = [];
    (await stored(page, 'ast:position')).notes.forEach((n, i) => {
      const pairs = n.flatMap(a => n.filter(b => b > a).map(b => [a, b])).sort((p, q) => (used[p] || 0) - (used[q] || 0));
      if (!pairs.length || plan.length === 24) return;
      used[pairs[0]] = (used[pairs[0]] || 0) + 1;
      plan.push([i, pairs[0]]);
    });
    for (const [i, pair] of plan) {
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await page.click('#sq' + i);
      for (const d of pair) await page.keyboard.press('Shift+' + d);
    }
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.move(2, 2);
    const was = await stored(page, 'ast:position'), sorted = a => a.map(x => [...x].sort().join(''));
    assert.ok(was.hi.filter(x => x.length === 2).length >= 20 && Object.keys(used).length >= 12, 'pairs of every kind');
    for (const as of scale > 1 ? [{ type: 'png' }, { type: 'jpeg', quality: 90 }] : [{ type: 'png' }]) {
      const play = await visit(t, 'trainer.html');
      await bringIn(play, await page.screenshot(as));
      const got = await stored(play, 'ast:position'), which = [theme, width, as.type].join(' ');
      assert.equal(got.grid.join(''), was.grid.join(''), which);
      assert.deepEqual(sorted(got.notes), sorted(was.notes), which);
      assert.deepEqual(sorted(got.off), sorted(was.off), which);
    }
  }));
});

/* Windows sets small text by thirds of a pixel, so its left edges come out orange,
   and every note in a picture from there was read as having a red stroke. */
test('this site’s own board as Windows draws it, with coloured edges to the text', async t => {
  for (const [theme, scale] of [['dark', 1], ['light', 1.25]]) {
    const page = await visit(t, 'trainer.html#p=' + PUZZLE, { viewport: { width: 1280, height: 900 }, deviceScaleFactor: scale * 3, theme });
    await page.click('#sq5');
    await page.keyboard.press('Shift+4');
    await page.keyboard.press('Escape');
    await page.click('#sq40');
    const was = await stored(page, 'ast:position'), play = await visit(t, 'trainer.html');
    assert.ok(was.off[5].includes(4));
    const picture = await play.evaluate(async b64 => {
      const m = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]));
      const canvas = Object.assign(document.createElement('canvas'), { width: m.width, height: m.height }), g = canvas.getContext('2d');
      g.drawImage(m, 0, 0);
      const from = g.getImageData(0, 0, m.width, m.height).data, w = Math.floor(m.width / 3), h = Math.floor(m.height / 3), to = new ImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) {
        let sum = 0, n = 0;
        for (let v = 0; v < 3; v++) [1, 2, 3, 2, 1].forEach((f, j) => {
          const at = Math.min(m.width - 1, Math.max(0, x * 3 + (k < 3 ? k : 1) + j - 2));
          sum += from[((y * 3 + v) * m.width + at) * 4 + k] * f; n += f;
        });
        to.data[(y * w + x) * 4 + k] = sum / n;
      }
      canvas.width = w; canvas.height = h;
      g.putImageData(to, 0, 0);
      return canvas.toDataURL().split(',')[1];
    }, (await page.screenshot()).toString('base64'));
    await bringIn(play, Buffer.from(picture, 'base64'));
    const got = await stored(play, 'ast:position'), sorted = a => a.map(x => [...x].sort().join(''));
    assert.equal(got.grid.join(''), was.grid.join(''), theme);
    assert.deepEqual(sorted(got.notes), sorted(was.notes), theme);
    assert.deepEqual(sorted(got.off), sorted(was.off), theme);
  }
});

test('with a hint drawn over the board the notes are left out, and it says so', async t => {
  /* Between open squares, then along a row where the line gives way to the digits it
     meets, as it does here, and then with it going through them, as it does elsewhere. */
  const long = [[1.5, 4.5, 7.5, 4.5], [3.5, 4.5, 3.5, 7.5]], fine = /^Read 30 digits\. There’s a hint drawn over the board/;
  for (const [lines, over, where, says] of [
    [[[2.5, .5, 2.5, 1.5]], 4, '#cNote', fine],
    [long, 4, '#cNote', fine],
    [long, 9, '#capMsg', /There’s a hint drawn over the board/]
  ]) {
    const page = await visit(t, 'trainer.html#p=' + PUZZLE, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    await page.click('#sq2');
    await page.keyboard.press('Shift+1');
    await page.keyboard.press('Escape');
    await page.evaluate(([all, over]) => {
      document.getElementById('board').classList.add('lined');
      document.getElementById('geo').style.zIndex = over;
      document.getElementById('geo').innerHTML = all.map(([a, b, c, d]) =>
        `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#8a5a00" stroke-width=".05"/>`).join('');
      window.scrollTo(0, 0);
    }, [lines, over]);
    const play = await visit(t, 'trainer.html'), picture = await page.screenshot();
    await play.setInputFiles('#fShot', { name: 'shot.png', mimeType: 'image/png', buffer: picture });
    await play.waitForFunction(([at, text]) => document.querySelector(at).textContent.includes(text), [where, 'a hint drawn']);
    assert.match(await play.textContent(where), says);
    const got = await stored(play, 'ast:position');
    if (where === '#cNote') assert.deepEqual([got.grid.join(''), got.off.flat()], [PUZZLE, []]);
  }
});

/* Yours are told from the printed ones by the colour of the ink, and each level has its own. */
test('this site’s own board in every level’s colours, with some of yours on it and a digit lit', async t => {
  for (const [theme, view] of [['light', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }], ['dark', { viewport: { width: 1280, height: 900 } }]]) {
    const page = await visit(t, 'trainer.html#p=' + PUZZLE, Object.assign({ theme }, view));
    for (const i of [2, 11, 30, 50, 60, 72]) await write(page, i, +ANSWER[i]);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.move(2, 2);
    const was = await stored(page, 'ast:position');
    for (const [level, lit] of ['easy', 'normal', 'challenging', 'extra', 'master'].flatMap(l => [[l, 0], [l, +ANSWER[2]]])) {
      await page.evaluate(l => { document.getElementById('mat').dataset.mat = l; }, level);
      if (!!lit !== !!(await page.locator('.key.focused').count())) await page.keyboard.press(ANSWER[2]);
      const got = await page.evaluate(async b64 => {
        const r = SudokuScan.board(await SudokuScan.pixels(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])));
        return r && { grid: r.grid.join(''), printed: r.puzzle.ok && [...r.puzzle.p].join('').replace(/\./g, '0') };
      }, (await page.screenshot()).toString('base64'));
      assert.ok(got, 'found it: ' + level + ' ' + theme);
      const which = level + ' ' + theme + (lit ? ', ' + lit + ' lit' : '');
      assert.equal(got.grid, was.grid.join(''), which);
      assert.equal(got.printed, PUZZLE, 'printed and yours told apart: ' + which);
    }
  }
});

test('a picture with no board in it leaves yours alone', async t => {
  const page = await visit(t, 'cheatsheet.html'), play = await visit(t, 'trainer.html#p=' + PUZZLE);
  await bringIn(play, await page.screenshot());
  assert.match(await play.textContent('#pStuck'), /no Sudoku grid/);
  assert.equal((await stored(play, 'ast:position')).grid.join(''), PUZZLE);
});
