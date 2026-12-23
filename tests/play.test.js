/* A game, from the first digit to the record. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { start, visit, PHONE, PUZZLE, ANSWER, digits, stored, write, solve } = require('./helper');
start();
const GAME = 'trainer.html#p=' + PUZZLE;
const label = (page, i) => page.getAttribute('#sq' + i, 'aria-label');

test('write a digit, take it back, and put it in again', async t => {
  const page = await visit(t, GAME);
  assert.equal(await digits(page), PUZZLE);
  await write(page, 2, 4);
  assert.equal((await digits(page))[2], '4');
  await page.click('#bUndo');
  assert.equal(await digits(page), PUZZLE, 'Undo');
  await page.click('#bRedo');
  assert.equal((await digits(page))[2], '4', 'Redo');
});

test('cross a note off, and undo it', async t => {
  const page = await visit(t, GAME);
  const before = await label(page, 2);
  await page.click('#sq2');
  await page.click('#padMark .key:nth-child(1)');
  assert.notEqual(await label(page, 2), before);
  assert.deepEqual((await stored(page, 'ast:position')).off[2], [1]);
  await page.click('#bUndo');
  assert.equal(await label(page, 2), before);
});

test('a key is struck through for a note crossed off, never for one written', async t => {
  const struck = (page, key) => page.$eval(key, e => [e, ...e.children].some(x => getComputedStyle(x).textDecorationLine.includes('line-through')));
  const play = await visit(t, GAME), check = await visit(t, 'check.html');
  await play.click('#sq2');
  await play.click('#padMark .key:nth-child(1)');
  assert.equal(await struck(play, '#padMark .key.noted'), true);
  await check.click('#sq2');
  await check.click('#pad .key:nth-child(1)');
  assert.equal(await struck(check, '#pad .key.noted'), false);
});

/* Real touch input: what a phone does with a long press is the whole question. */
test('on the left pad a tap crosses off and a hold highlights, and each takes itself back', async t => {
  const page = await visit(t, GAME, PHONE), cdp = await page.context().newCDPSession(page);
  const press = async (ms, slide = 0) => {
    const b = await page.locator('#padMark .key:nth-child(1)').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
    await touch('touchStart', { x, y });
    if (slide) await touch('touchMove', { x: x + slide, y });
    await page.waitForTimeout(ms);
    const during = await marks();
    await touch('touchEnd');
    await page.waitForTimeout(60);
    return during;
  };
  const marks = async () => {
    const at = await stored(page, 'ast:position');
    return (at && at.off[2].includes(1) ? 'off ' : '') + (at && at.hi[2].includes(1) ? 'hi' : '');
  };
  await page.tap('#sq2');
  await press(60); assert.equal(await marks(), 'off ', 'a tap crosses off');
  await press(60); assert.equal(await marks(), '', 'and puts it back');
  assert.equal(await press(600), 'hi', 'a hold highlights before you let go');
  assert.equal(await marks(), 'hi', 'and letting go adds nothing');
  await press(600); assert.equal(await marks(), '', 'a second hold takes it off');
  await press(60); await press(600); assert.equal(await marks(), 'hi', 'a hold brings a crossed-off note back');
  await press(600, 30); assert.equal(await marks(), 'hi', 'a finger that moves does neither');
  await page.tap('#bHi');
  await press(60); assert.equal(await marks(), '', 'the button makes a tap highlight');
  await press(600); assert.equal(await marks(), 'hi', 'and a hold still does');
});

test('two of a digit highlighted cross off the rest of them there, in one Undo', async t => {
  const page = await visit(t, GAME);
  await page.evaluate(() => { document.getElementById('settings').open = true; });
  await page.click('#bAutoclear');
  await page.click('#sq2');
  await page.keyboard.press('n');
  await page.keyboard.press('Shift+2');
  const one = await stored(page, 'ast:position');
  assert.deepEqual(one.off.flat(), [], 'one on its own crosses nothing off');
  /* r1c3 and r2c3 share box 1 and column 3. */
  const rest = [...Array(81).keys()].filter(i => i !== 2 && i !== 11 && one.notes[i].includes(2) &&
    (i % 9 === 2 || (i % 9 < 3 && i < 27)));
  assert.ok(rest.length > 0);
  const second = async () => {
    await page.keyboard.press('Escape');
    await page.click('#sq11');
    await page.keyboard.press('Shift+2');
    const now = await stored(page, 'ast:position');
    return { hi: now.hi[11], off: now.off.map((v, i) => (v.length ? i : -1)).filter(i => i >= 0) };
  };
  assert.deepEqual(await second(), { hi: [2], off: rest });
  assert.match(await page.textContent('#cNote'), /The highlighted 2s have box 1 and column 3 covered/);
  await page.click('#bUndo');
  const back = await stored(page, 'ast:position');
  assert.deepEqual([back.off.flat(), back.hi], [[], one.hi]);
  await page.uncheck('#sPairs');
  assert.deepEqual(await second(), { hi: [2], off: [] }, 'switched off');
});

/* It once paired squares down a column too, and cleared the box at the end of it. */
test('a pair in one box and a pair in the next, in the same columns, leave the third box alone', async t => {
  for (const together of [true, false]) {
    const page = await visit(t, GAME);
    await page.click('#bAutoclear');
    await page.keyboard.press('n');
    const twos = async () => {
      const { off } = await stored(page, 'ast:position');
      return off.map((v, i) => (v.includes(2) ? i : -1)).filter(i => i >= 0);
    };
    /* r2c2 and r2c3, then r4c2 and r4c3. */
    for (const pair of [[10, 11], [28, 29]]) {
      await page.keyboard.press('Escape');
      for (const i of pair) {
        if (!together) await page.keyboard.press('Escape');
        await page.click('#sq' + i, { modifiers: ['Shift'] });
        if (!together || i === pair[1]) await page.keyboard.press('Shift+2');
      }
    }
    const { hi, notes, grid } = await stored(page, 'ast:position'), box = i => Math.floor(i / 27) * 3 + Math.floor(i % 9 / 3);
    assert.deepEqual([10, 11, 28, 29].map(i => hi[i]), [[2], [2], [2], [2]]);
    const rest = notes.map((v, i) => i).filter(i => !grid[i] && notes[i].includes(2) && !hi[i].includes(2) &&
      ([1, 3].includes(Math.floor(i / 9)) || [0, 3].includes(box(i))));
    assert.deepEqual(await twos(), rest, together ? 'both at once' : 'one at a time');
    assert.ok([64, 65, 73, 74].every(i => notes[i].includes(2)), 'box 7 has 2s in those columns to lose');
  }
});

test('what a highlighted pair forces is filled in its own box and no other', async t => {
  const page = await visit(t, GAME), box = i => Math.floor(i / 27) * 3 + Math.floor(i % 9 / 3);
  await page.click('#sq6');
  await page.keyboard.press('n');
  await page.click('#sq15', { modifiers: ['Shift'] });
  await page.keyboard.press('Shift+4');
  const { grid, off, hi } = await stored(page, 'ast:position');
  assert.ok(hi[6].includes(4) && hi[15].includes(4) && off.flat().length > 0);
  const filled = grid.map((v, i) => i).filter(i => grid[i] && PUZZLE[i] === '0');
  assert.deepEqual(filled.filter(i => box(i) !== 2), []);
});

test('a new pair crosses off what was highlighted before, further along the line', async t => {
  /* Two 6s in the second box, then two in the first that share a row with one of them. */
  const page = await visit(t, 'trainer.html#p=090000060708030000000508001000410000940000000050006200500000028000004100200001395');
  const hold = async cells => {
    await page.keyboard.press('Escape');
    for (const i of cells) await page.click('#sq' + i, { modifiers: ['Shift'] });
    await page.locator('#padMark .key:nth-child(6)').click({ delay: 520 });
    return stored(page, 'ast:position');
  };
  await page.click('#bAutoclear');
  let v = await hold([12, 22]);
  assert.ok(v.hi[12].includes(6) && v.hi[22].includes(6));
  v = await hold([19, 20]);
  assert.ok(v.off[22].includes(6), 'the older one in the row goes');
  assert.ok(!v.off[12].includes(6) && !v.off[19].includes(6) && !v.off[20].includes(6));
  await page.click('#bUndo');
  await page.waitForFunction(() => !JSON.parse(localStorage['ast:position']).off[22].includes(6));
  v = await hold([19, 20, 22]);
  assert.ok(!v.off[22].includes(6), 'but not one held along with the pair');
});

test('a note put back stays back when something else is highlighted', async t => {
  const page = await visit(t, GAME), pick = async cells => {
    await page.keyboard.press('Escape');
    for (const i of cells) await page.click('#sq' + i, { modifiers: ['Shift'] });
  };
  await page.click('#bAutoclear');
  await pick([10, 11]);
  await page.locator('#padMark .key:nth-child(2)').click({ delay: 520 });
  assert.ok((await stored(page, 'ast:position')).off[2].includes(2));
  await pick([2]);
  await page.click('#padMark .key:nth-child(2)');
  await pick([10, 11, 64]);
  await page.locator('#padMark .key:nth-child(2)').click({ delay: 520 });
  const { off, hi } = await stored(page, 'ast:position');
  assert.ok(hi[64].includes(2));
  assert.ok(!off[2].includes(2));
});

test('a digit taken out gives the notes back, whichever way it is done', async t => {
  const page = await visit(t, GAME);
  await page.click('#sq2');
  await page.keyboard.press('4');
  await page.keyboard.press('4');
  const same = (await stored(page, 'ast:position') || {}).notes;
  await page.keyboard.press('4');
  await page.keyboard.press('Backspace');
  const erased = (await stored(page, 'ast:position') || {}).notes;
  assert.deepEqual(same && same[2], [1, 2, 4]);
  assert.deepEqual(erased[2], same[2]);
});

test('the coach finds a move, explains it and plays it', async t => {
  const page = await visit(t, GAME);
  assert.ok(await page.locator('#chips .chip').count() > 0);
  while (await page.isEnabled('#bMore') && await page.isDisabled('#bApply')) await page.click('#bMore');
  await page.click('#bApply');
  const now = await digits(page), at = [...now].findIndex((v, i) => v !== PUZZLE[i]);
  if (at >= 0) assert.equal(now[at], ANSWER[at]);
  assert.equal((await stored(page, 'ast:position')).tally.applied, 1);
});

test('closing the page keeps the game', async t => {
  const page = await visit(t, GAME);
  await write(page, 2, 4);
  await page.goto('about:blank');
  await page.goBack();
  assert.equal((await digits(page))[2], '4');
});

test('finishing one counts it, and it can be looked back over', async t => {
  const page = await visit(t, GAME);
  await solve(page);
  await page.waitForSelector('#finish:not([hidden])');
  const record = await page.evaluate(() => SudokuGame.record());
  assert.equal(Object.values(record.levels).reduce((n, l) => n + l.n, 0), 1);
  assert.equal(record.recent[0].p.replace(/\./g, '0'), PUZZLE);
  await page.click('#bLookBack');
  await page.waitForSelector('#replay:not([hidden])');
  assert.equal(await digits(page), PUZZLE, 'it starts from the start');
  await page.keyboard.press('ArrowRight');
  assert.notEqual(await digits(page), PUZZLE);
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#replay'));
});

test('a new game puts the old one aside', async t => {
  const page = await visit(t, GAME);
  await write(page, 2, 4);
  await page.click('#bNew');
  await page.click('#sheet .game[data-key="easy"]');
  await page.waitForFunction(() => !document.getElementById('sheet').open);
  assert.notEqual(await digits(page), PUZZLE);
  const shelf = await stored(page, 'ast:shelf');
  assert.equal(shelf.length, 1);
  assert.equal(shelf[0].puzzle.p.replace(/\./g, '0'), PUZZLE);
});

test('a saved copy comes back in another browser, once', async t => {
  const page = await visit(t, GAME);
  await write(page, 2, 4);
  await page.evaluate(() => { document.getElementById('record').open = true; });
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#bSaveCopy')]);
  const other = await visit(t, 'trainer.html');
  await other.setInputFiles('#fCopy', await file.path());
  await other.waitForFunction(() => /Added/.test(document.getElementById('rKeep').textContent));
  assert.equal((await stored(other, 'ast:shelf')).length, 1);
  await other.setInputFiles('#fCopy', await file.path());
  await other.waitForFunction(() => /here already/.test(document.getElementById('rKeep').textContent));
});

test('a copy from a browser that was cleared once adds to the record here, and doesn’t empty it', async t => {
  const add = (page, first) => page.evaluate(f => {
    SudokuGame.add({ p: f.padEnd(81, '0'), level: 'easy', ms: 60000, hints: 0, applied: 0, slips: 0, log: null });
  }, first);
  const [one, other] = [await visit(t, 'trainer.html'), await visit(t, 'trainer.html')];
  await one.evaluate(() => SudokuGame.clear());
  await add(one, '1');
  await add(other, '2');
  await other.evaluate(text => SudokuKeep.fromFile(text), await one.evaluate(() => SudokuKeep.toFile()));
  assert.equal(await other.evaluate(() => SudokuGame.record().levels.easy.n), 2);
});

/* A mouse has no scrolling to get in the way, so this is real touch input. */
test('drag a finger to pick squares, on both boards', async t => {
  for (const where of [GAME, 'check.html']) {
    const page = await visit(t, where, PHONE), cdp = await page.context().newCDPSession(page);
    const middle = i => page.$eval('#sq' + i, q => { const r = q.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
    const drag = async (from, to) => {
      const a = typeof from === 'number' ? await middle(from) : from, z = to === undefined ? a : await middle(to);
      await touch('touchStart', a);
      for (let k = 1; k <= 8 && to !== undefined; k++) await touch('touchMove', { x: a.x + (z.x - a.x) * k / 8, y: a.y + (z.y - a.y) * k / 8 });
      await touch('touchEnd');
      await page.waitForTimeout(60);
    };
    const picked = () => page.$$eval('.sq.sel', all => all.map(q => Number(q.dataset.i)));
    await drag(29, 33);
    assert.deepEqual(await picked(), [29, 30, 31, 32, 33], where);
    await drag(31);
    assert.deepEqual(await picked(), [29, 30, 32, 33], 'a tap takes one off');
    await drag({ x: 3, y: 300 });
    assert.deepEqual(await picked(), [], 'a tap anywhere else clears');
    await drag(11, 56);
    assert.deepEqual(await picked(), [11, 20, 29, 38, 47, 56], 'down a column');
    assert.equal(await page.evaluate(() => window.scrollY), 0, 'the page stayed put');
  }
});
