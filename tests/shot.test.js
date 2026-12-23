/* Boards out of pictures. The pictures are drawn here: other apps' screenshots
   don't go in this repo. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { start, visit, site, PUZZLE, ANSWER, stored, write } = require('./helper');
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

function draw(s) {
  const size = 378, c = size / 9, box = (x, y, w, h, more, inside = '') =>
    `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${more}">${inside}</div>`;
  let html = '';
  GRID.forEach((v, i) => {
    const given = PUZZLE[i] !== '0';
    html += box(i % 9 * c, Math.floor(i / 9) * c, c, c,
      `background:${given ? s.given : s.open};color:${given ? s.ink : s.mine};font-size:${c * 0.6}px;line-height:${c}px;text-align:center`,
      v || NOTES[i].map(d => box((d - 1) % 3 * c / 3, Math.floor((d - 1) / 3) * c / 3, c / 3, c / 3,
        `font-size:${c * 0.25}px;line-height:${c / 3}px;color:${s.note}`, d)).join(''));
  });
  for (let q = 0; q <= 9; q++) {
    const heavy = q % 3 === 0, w = heavy ? 3 : 1, colour = heavy ? s.box : s.line;
    if (!colour || (!s.line && (q === 0 || q === 9))) continue;
    html += box(q * c - w / 2, 0, w, size, 'background:' + colour) + box(0, q * c - w / 2, size, w, 'background:' + colour);
  }
  return `<!DOCTYPE html><link rel="stylesheet" href="assets/css/fonts.css"><style>body{margin:0;background:${s.page};color:${s.ink};font-family:"${s.font}"}</style>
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
  for (const [width, theme, scale] of [[440, 'dark', 2.69], [390, 'light', 3], [390, 'dark', 2]]) {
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

test('with a hint drawn over the board the notes are left out, and it says so', async t => {
  /* Drawn as the coach draws them: between open squares, and then through digits. */
  for (const [lines, where, says] of [
    [[[2.5, .5, 2.5, 1.5]], '#cNote', /^Read 30 digits\. There’s a hint drawn over the board/],
    [[[1.5, 4.5, 7.5, 4.5], [3.5, 4.5, 3.5, 7.5]], '#capMsg', /There’s a hint drawn over the board/]
  ]) {
    const page = await visit(t, 'trainer.html#p=' + PUZZLE, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    await page.click('#sq2');
    await page.keyboard.press('Shift+1');
    await page.keyboard.press('Escape');
    await page.evaluate(all => {
      document.getElementById('geo').innerHTML = all.map(([a, b, c, d]) =>
        `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#8a5a00" stroke-width=".05"/>`).join('');
      window.scrollTo(0, 0);
    }, lines);
    const play = await visit(t, 'trainer.html'), picture = await page.screenshot();
    await play.setInputFiles('#fShot', { name: 'shot.png', mimeType: 'image/png', buffer: picture });
    await play.waitForFunction(([at, text]) => document.querySelector(at).textContent.includes(text), [where, 'a hint drawn']);
    assert.match(await play.textContent(where), says);
    const got = await stored(play, 'ast:position');
    if (where === '#cNote') assert.deepEqual([got.grid.join(''), got.off.flat()], [PUZZLE, []]);
  }
});

test('a picture with no board in it leaves yours alone', async t => {
  const page = await visit(t, 'cheatsheet.html'), play = await visit(t, 'trainer.html#p=' + PUZZLE);
  await bringIn(play, await page.screenshot());
  assert.match(await play.textContent('#pStuck'), /no Sudoku grid/);
  assert.equal((await stored(play, 'ast:position')).grid.join(''), PUZZLE);
});
