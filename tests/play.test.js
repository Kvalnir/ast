/* A game, from the first digit to the record. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { start, visit, site, PHONE, PUZZLE, ANSWER, digits, stored, write, solve } = require('./helper');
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
  await page.keyboard.press('Control+y');
  assert.equal((await digits(page))[2], '4', 'Redo');
});

/* The left pad is what the squares have and the right one is what the board has left. Until v119 a digit the squares
   hadn't got faded on both, dots and all, so with squares selected there was no telling how many were still to go. */
test('what is selected changes the left pad and never the right one, and they don’t look alike', async t => {
  const page = await visit(t, GAME);
  await page.click('#sq2');
  const look = q => page.$$eval(q, all => all.map(e => { const c = getComputedStyle(e); return { fill: c.backgroundColor, size: parseFloat(c.fontSize), out: e.classList.contains('out') }; }));
  const none = 'rgba(0, 0, 0, 0)', left = await look('#padMark .key'), right = await look('#padPen .key'), pads = await look('.pad');
  assert.ok(left.some(k => k.out) && left.some(k => !k.out) && !right.some(k => k.out));
  assert.ok(pads[0].fill !== none && pads[1].fill === none, 'the left pad is one tile and the right one isn’t');
  assert.ok(left.every(k => (k.fill === none) === k.out), 'on the left only a note the square has comes up');
  assert.ok(right.every(k => k.fill !== none), 'on the right every key keeps its shape');
  assert.ok(right.every(k => k.size > left[0].size * 1.4), 'a digit is bigger than a note');
  /* Every digit and its dots, the same with nothing selected, one square, three, and a filled one. */
  const pen = () => page.$$eval('#padPen .key', all => all.map(e => {
    const c = getComputedStyle(e), dots = e.querySelector('.left'), s = getComputedStyle(dots);
    return [e.firstChild.data, c.color, c.backgroundColor, s.visibility, s.getPropertyValue('--n').trim()].join(' ');
  }));
  const one = await pen(), left9 = d => 9 - [...PUZZLE].filter(x => +x === d).length;
  one.forEach((k, i) => assert.ok(k.endsWith('visible ' + left9(i + 1)), k));
  await page.click('#bMulti');
  await page.click('#sq3'); await page.click('#sq5');
  assert.deepEqual(await pen(), one, 'three squares');
  await page.click('#bMulti');
  await page.keyboard.press('Escape');
  await page.click('#sq0');
  assert.deepEqual(await pen(), one, 'a square with a digit in it');
  await page.click('#bDrop');
  assert.equal((await pen()).filter((k, i) => k !== one[i]).length, 0, 'nothing selected');
  /* Erase is about what can be taken back: that digit is red, and the rest go back and keep their dots. */
  await write(page, 2, 4);
  await page.click('#bErase');
  await page.click('#sq2');
  const rub = await pen(), odd = rub.filter(k => k.split(' ').slice(1, -1).join() !== rub[0].split(' ').slice(1, -1).join());
  assert.deepEqual(odd.map(k => k[0]), ['4'], 'only the one you wrote');
  assert.ok(rub.every(k => / visible \d$/.test(k)));
});

test('with several squares selected a number on the pen lets go of them and lights up, on both boards', async t => {
  for (const [at, one] of [[GAME, 2], ['check.html', 40]]) {
    const page = await visit(t, at, PHONE);
    const now = () => page.evaluate(() => ({
      picked: document.querySelectorAll('.sq.sel').length, lit: [...document.querySelectorAll('#padPen .focused')].map(k => k.firstChild.data).join(),
      undo: !document.getElementById('bUndo').disabled, bar: !document.getElementById('bDrop').hidden
    }));
    const several = async () => { for (const i of [one, one + 1, one + 9]) await page.click('#sq' + i, { modifiers: ['Shift'] }); };
    const key = d => page.tap(`#padPen .key:nth-child(${d})`), before = await digits(page);
    const lit = d => ({ picked: 0, lit: String(d), undo: false, bar: false });
    await several();
    assert.equal((await now()).picked, 3);
    await key(5);
    assert.deepEqual(await now(), lit(5), at);
    await several();
    await key(5);
    assert.deepEqual(await now(), lit(5), at + ': one that was lit already stays lit');
    await several();
    await page.keyboard.press('7');
    assert.deepEqual(await now(), lit(7), at + ': from the keyboard');
    assert.equal(await digits(page), before, 'nothing is written');
    await page.click('#sq' + one);
    await key(4);
    assert.equal((await digits(page))[one], '4', at + ': one square is still written in');
  }
});

/* Looking for 7s, you see a 6 on the way and write it. You haven't finished with the 7s. Until v126 the 6s lit up. */
test('the number you lit stays lit while you write others, and is let go of when it is done with', async t => {
  const page = await visit(t, GAME, PHONE), cdp = await page.context().newCDPSession(page);
  const touch = async q => {
    const b = await page.locator(q).boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(60);
  };
  const key = d => touch(`#padPen .key:nth-child(${d})`), put = async (i, d) => { await touch('#sq' + i); await key(d); };
  const is = async (d, what) => assert.equal(await page.$$eval('.sq.hit .val', all => [...new Set(all.map(v => v.textContent))].join()), d, what);
  const next = async d => { const now = await digits(page); return [...ANSWER].findIndex((v, i) => +v === d && now[i] === '0'); };
  const fill = async d => { const i = await next(d); await put(i, d); return i; };
  /* So that only what is written here is written. */
  if (await page.getAttribute('#bAutoclear', 'aria-pressed') === 'true') await page.tap('#bAutoclear');

  await key(7); await is('7', 'asked for');
  await fill(6); await is('7', 'a 6 written while the 7s are lit');
  assert.equal(await page.textContent('#padPen .focused'), '7', 'and the key says so');
  await fill(7); await is('7', 'and a 7');
  await page.tap('#bUndo'); await is('7', 'and Undo');
  const wrong = await next(4);
  await put(wrong, 7); await is('7', 'and a 7 in the wrong place');
  await put(wrong, 7); await is('7', 'and that one taken out again');
  assert.equal((await digits(page))[wrong], '0');

  /* A digit on the board lights its own, and that is asking for it too. */
  await touch('#sq' + PUZZLE.indexOf('8')); await is('8', 'a tap on an 8 lights the 8s');
  await fill(6); await is('8', 'and they stay lit too');
  await key(8); await is('', 'until they are put out');

  /* With nothing lit it goes along with what you write, as it always did. */
  await fill(6); await is('6', 'nothing was lit');
  const two = await fill(2); await is('2', 'nobody asked for the 6s');
  /* A slip put right: the light came from that square, and goes with what is in it. */
  await put(two, 3); await is('3', 'written over');

  /* And when all nine are in there is nothing left to look for. */
  await key(3); await key(7); await is('7', 'asked for again');
  while (await next(7) >= 0) { await fill(7); await is('7', 'still at it'); }
  await fill(5); await is('5', 'all nine 7s are in');
});

test('in Erase the pen takes the digits back from every square selected', async t => {
  const page = await visit(t, GAME);
  await write(page, 2, 4);
  await write(page, 3, 6);
  assert.equal((await digits(page)).slice(2, 4), '46');
  await page.click('#bErase');
  for (const i of [2, 3]) await page.click('#sq' + i, { modifiers: ['Shift'] });
  await page.click('#padPen .key:nth-child(9)');
  assert.equal(await digits(page), PUZZLE);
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
  /* The stroke is a line of its own, which every key has and most have at no length. */
  const struck = (page, key) => page.$eval(key, e => { const line = getComputedStyle(e.querySelector('.slot'), '::after'); return line.content !== 'none' && parseFloat(line.scale) === 1; });
  const play = await visit(t, GAME), check = await visit(t, 'check.html');
  await play.click('#sq2');
  await play.click('#padMark .key:nth-child(1)');
  assert.equal(await struck(play, '#padMark .key.noted'), true);
  assert.equal(await struck(play, '#padMark .key:nth-child(2)'), false);
  await check.click('#sq2');
  await check.click('#pad .key:nth-child(1)');
  assert.equal(await struck(check, '#pad .key.noted'), false);
});

/* Its key used to be the most solid one on the pad, over the notes still to be used. */
test('a key for a note crossed off stands back from one still in, by day and by night', async t => {
  /* How far the key and its digit each are from the pad they are on. */
  const stands = (page, d) => page.$eval('#padMark .key:nth-child(' + d + ')', k => {
    const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const over = (...all) => { all.forEach(c => { g.fillStyle = c; g.fillRect(0, 0, 1, 1); }); return [...g.getImageData(0, 0, 1, 1).data]; };
    const css = e => getComputedStyle(e), under = [css(document.querySelector('.mat')).backgroundColor, css(k.parentNode).backgroundColor];
    const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), pad = over(...under), key = over(...under, css(k).backgroundColor);
    return { key: far(key, pad), digit: far(over(...under, css(k).backgroundColor, css(k).color), key) };
  });
  for (const theme of ['light', 'dark']) {
    const page = await visit(t, GAME, { theme });
    await page.click('#sq2');                       /* r1c3 has 1 2 4 */
    await page.click('#padMark .key:nth-child(1)');
    await page.mouse.move(2, 2);
    const off = await stands(page, 1), still = await stands(page, 2), none = await stands(page, 3);
    assert.ok(off.key > 0 && off.key < still.key * .6, theme + ': its key is there, and less so, ' + off.key + ' of ' + still.key);
    assert.ok(off.digit < still.digit * .85 && off.digit > none.digit * 1.15, theme + ': its digit is between the two, ' + [none.digit, off.digit, still.digit]);
  }
});

/* One 7 highlighted in two squares and one in each of them used to be the same amber key. */
test('with several selected a left key is at half when only some of them have it', async t => {
  const strength = (page, q) => page.$$eval(q, all => all.map(k => {
    const [r, g, b, a = 1] = getComputedStyle(k).backgroundColor.match(/[\d.]+/g).map(Number);
    return k.classList.contains('out') ? 0 : a;
  }));
  const calm = { reducedMotion: 'reduce' };
  const play = await visit(t, GAME, calm), left = '#padMark .key';
  const pick = async (page, list) => { await page.keyboard.press('Escape'); for (const i of list) await page.click('#sq' + i, { modifiers: ['Shift'] }); };
  /* r1c3 has 1 2 4, and r1c4 has 2 6. */
  await pick(play, [2]); await play.locator(left).nth(1).click({ delay: 520 });
  const [, alone] = await strength(play, left);
  await pick(play, [2, 3]);
  let now = await strength(play, left);
  assert.ok(now[1] > 0 && now[1] < alone * .7, 'highlighted in one of the two: half as bright, ' + now[1] + ' of ' + alone);
  assert.ok(now[0] > 0 && now[2] === 0, 'a note only one has is dimmer, and one neither has is out');
  await play.locator(left).nth(1).click({ delay: 520 });
  now = await strength(play, left);
  assert.equal(now[1], alone, 'highlighted in both: as bright as it goes');
  const check = await visit(t, 'check.html', calm);
  await pick(check, [2]); await check.click('#pad .key:nth-child(5)');
  const [, , , , one] = await strength(check, '#pad .key');
  await pick(check, [2, 3]);
  const some = (await strength(check, '#pad .key'))[4];
  assert.ok(some > .2 && some < one * .7, 'and the same on the check board, ' + some + ' of ' + one);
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

test('on the pen a tap writes and a hold highlights', async t => {
  const page = await visit(t, GAME, PHONE), cdp = await page.context().newCDPSession(page);
  const press = async (d, ms) => {
    const b = await page.locator('#padPen .key').nth(d - 1).boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
    await page.waitForTimeout(ms);
    const during = await look();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(60);
    return during;
  };
  const look = async () => {
    const at = await stored(page, 'ast:position');
    return [at && at.grid[2] ? '=' + at.grid[2] : '', at && at.hi[2].includes(1) ? 'hi' : '', at && at.hi[3].includes(6) ? 'hi6' : ''].join('') +
      '|' + await page.$$eval('.sq.sel', all => all.map(x => x.id).join());
  };
  const lit = () => page.$$eval('#padPen .focused', all => all.map(k => k.firstChild.data).join());

  await press(4, 600); assert.equal(await lit(), '4', 'with nothing selected a hold lights the number');
  await press(4, 60); assert.equal(await lit(), '', 'and a tap puts it out');
  await page.tap('#sq2');
  assert.equal(await press(1, 600), 'hi|sq2', 'a hold highlights before you let go');
  assert.equal(await look(), 'hi|sq2', 'and letting go writes nothing');
  await press(1, 600); assert.equal(await look(), '|sq2', 'a second hold takes it off');
  await page.tap('#bMulti'); await page.tap('#sq3');
  await press(6, 600); assert.equal(await look(), 'hi6|sq2,sq3', 'with several selected it highlights and they stay selected');
  await page.tap('#bUndo'); await page.tap('#sq3');
  await press(4, 60); assert.equal((await look())[1], '4', 'a tap still writes');
  await page.tap('#sq2'); await page.tap('#bErase');
  await press(4, 600); assert.equal((await look()).split('|')[0], '', 'in Erase a long press takes the digit back, as a tap does');
  await page.evaluate(() => document.getElementById('bCapture').click());
  await page.tap('#sq0');
  await press(7, 600); assert.equal(await page.textContent('#sq0 .val'), '7', 'typing a puzzle in, a long press is a tap');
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

/* Picks squares with the mouse, whatever is selected, and works one key of the left pad. */
const pick = async (page, squares) => {
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  for (const i of squares) await page.click('#sq' + i, { modifiers: ['Shift'] });
};
const key = d => '#padMark .key:nth-child(' + d + ')';
const hold = async (page, squares, d) => { await pick(page, squares); await page.locator(key(d)).click({ delay: 520 }); };
const tap = async (page, squares, d) => { await pick(page, squares); await page.click(key(d)); };
const board = async page => {
  const { grid, notes, off, hi } = await stored(page, 'ast:position'), tidy = a => a.map(x => x.slice().sort());
  return { grid, notes: tidy(notes), off: tidy(off), hi: tidy(hi) };
};
const having = (layer, d) => layer.map((v, i) => (v.includes(d) ? i : -1)).filter(i => i >= 0);

test('a slip put right leaves the board as if it had never been made', async t => {
  const page = await visit(t, GAME);
  await tap(page, [3], 6);
  await hold(page, [15], 3);
  for (const [i, wrong] of [[2, 1], [2, 2], [8, 4], [30, 9], [57, 3], [66, 2]]) {
    if ((await digits(page))[i] !== '0') continue;
    await write(page, i, wrong);
    await write(page, i, ANSWER[i]);
    const after = await board(page);
    await page.click('#bUndo');
    await page.click('#bUndo');
    await write(page, i, ANSWER[i]);
    assert.deepEqual(after, await board(page), wrong + ' and then ' + ANSWER[i] + ' in square ' + i);
    await page.click('#bUndo');
  }
});

test('a digit taken out puts back what it covered, crossed off and highlighted as it was', async t => {
  const page = await visit(t, GAME);
  await page.click('#bAutoclear');
  await tap(page, [2], 2);
  await hold(page, [3], 6);
  await hold(page, [7], 1);
  const before = await board(page);
  await write(page, 2, 1);
  assert.deepEqual((await board(page)).notes[7].includes(1), false, 'the 1 came off along the row');
  await page.click('#sq2');
  await page.keyboard.press('Backspace');
  assert.deepEqual(await board(page), before);
});

test('a pair held together is the pair, whatever else is highlighted in its box', async t => {
  /* A 6 in r2c2 from before, then the two in r3c2 and r3c3. */
  const page = await visit(t, 'trainer.html#p=090000060708030000000508001000410000940000000050006200500000028000004100200001395');
  await page.click('#bAutoclear');
  await hold(page, [10], 6);
  await hold(page, [19, 20], 6);
  const { off } = await board(page);
  assert.ok(off[10].includes(6), 'the older one in the box goes');
  assert.ok(off[18].includes(6) && off[22].includes(6), 'and so do the rest of row 3');
});

test('changing your mind about a pair: hold the one you keep and the one crossed off', async t => {
  const page = await visit(t, GAME);
  await page.click('#bAutoclear');
  await hold(page, [10, 11], 2);
  assert.ok((await board(page)).off[2].includes(2));
  await hold(page, [11, 2], 2);
  const { hi, off } = await board(page);
  assert.ok(hi[2].includes(2) && !off[2].includes(2) && hi[11].includes(2) && !off[11].includes(2), 'both are highlighted');
  assert.ok(off[10].includes(2), 'and the other half of the first pair is crossed off');
});

test('a run of highlights along a line, across boxes, crosses nothing off', async t => {
  const page = await visit(t, GAME);
  await page.click('#bAutoclear');
  await pick(page, [2]);
  await page.keyboard.press('Shift+1');
  await page.keyboard.press('Shift+1');
  const { grid, notes } = await board(page);
  const along = [...Array(9).keys()].flatMap(r => [...Array(9).keys()].map(k => k + 1).map(d => ({ d, at: having(notes, d).filter(i => !grid[i] && Math.floor(i / 9) === r) })))
    .find(x => x.at.filter(i => i % 9 < 3).length > 1 && x.at.some(i => i % 9 > 2));
  assert.ok(along);
  await hold(page, along.at, along.d);
  const now = await board(page);
  assert.deepEqual([having(now.hi, along.d), now.off.flat()], [along.at, []]);
});

test('nothing is built on a digit that is struck out', async t => {
  const page = await visit(t, GAME);
  const moves = await page.textContent('#cCount');
  for (const [i, wrong] of [[2, 1], [2, 2], [20, 8], [6, 4]]) {
    await write(page, i, wrong);
    const now = await digits(page);
    if (wrong === +ANSWER[i]) continue;
    assert.deepEqual([...now].filter((v, k) => v !== PUZZLE[k]).length, 1, 'Autoclear leaves it there');
    assert.match(await page.textContent('#ladder'), /Put this right first/);
    assert.ok(await page.isDisabled('#bMore'));
    await page.click('#bUndo');
  }
  assert.equal(await page.textContent('#cCount'), moves, 'and the coach is back once it has gone');
});

test('a note that Check my notes finds can be put back from the pad', async t => {
  const page = await visit(t, GAME), red = () => page.$$eval('.sq', all => all.filter(q => q.querySelector('.miss')).map(q => Number(q.dataset.i)));
  await page.click('#bAutoclear');
  await tap(page, [3], ANSWER[3]);
  await page.click('#bErase');
  await tap(page, [2], ANSWER[2]);
  await page.click('#bErase');
  await page.click('#bCheckNotes');
  assert.deepEqual(await red(), [2, 3]);
  await tap(page, [2], ANSWER[2]);
  assert.deepEqual(await red(), [3], 'one is back and the other still marked');
  await tap(page, [3], ANSWER[3]);
  assert.deepEqual(await red(), []);
  await page.click('#bCheckNotes');
  assert.match(await page.textContent('#cNote'), /Every note still contains its true digit/);
  await page.click('#bErase');
  for (const d of [1, 2, 4]) await tap(page, [2], d);
  await page.click('#bCheckNotes');
  assert.deepEqual(await red(), [2], 'a square with no notes left has lost its true one too');
});

/* Lit was the last word on a digit's colour, and at night that was navy on dark red. */
test('a digit that is wrong still reads as wrong when it is lit', async t => {
  const page = await visit(t, GAME);
  await write(page, 40, 1);
  for (const theme of ['light', 'dark']) {
    await page.evaluate(k => { document.documentElement.dataset.theme = k; }, theme);
    const ink = () => page.$eval('#sq40 .val', e => getComputedStyle(e).color);
    const plain = await ink();
    await page.click('#padPen .key:nth-child(1)');
    assert.ok(await page.$eval('#sq40', q => q.matches('.hit.bad')), 'lit, and wrong');
    assert.equal(await ink(), plain, theme);
    await page.click('#padPen .key:nth-child(1)');
  }
});

test('with your own notes the tools are two and two, and the one that writes says so', async t => {
  const page = await visit(t, 'trainer.html', PHONE);
  await page.click('#bNew');
  await page.click('text=Start with the notes filled in');
  await page.click('.game:has-text("Easy")');
  await page.waitForFunction(() => document.getElementById('bOff').textContent.trim() === 'Write');
  const m = await page.evaluate(() => ['bOff', 'bAutofill'].map(id => { const b = document.getElementById(id).getBoundingClientRect(); return [Math.round(b.top), Math.round(b.width)]; }));
  assert.deepEqual(m[0], m[1], 'side by side, and the same size');
  assert.ok(await page.isVisible('#bOff .ic-write'));
});

test('Fix the board takes the wrong digits out and puts the true notes back, in one Undo', async t => {
  const page = await visit(t, GAME), fix = page.locator('#bFix'), said = () => page.textContent('#cNote');
  const board = () => page.evaluate(() => { const p = JSON.parse(localStorage['ast:position']); return { grid: p.grid.join(''), notes: p.notes.map(n => n.slice().sort()), off: p.off, hi: p.hi }; });
  const pick = async (key, d) => page.click(`${key} .key:nth-child(${d})`);
  await page.click('#bAutoclear');
  assert.equal(await fix.isVisible(), false, 'nothing to fix, no button');
  /* A highlight and a cross-off that are right stay as they are: the 1 is out of r1c3 for good. */
  await page.click('#sq2'); await pick('#padMark', 1);
  await page.click('#bHi'); await page.click('#sq11'); await pick('#padMark', 2); await page.click('#bOff');
  const right = await board();
  /* The true 4 crossed off, the true 6 rubbed out, and a wrong 1 in the middle. */
  await page.click('#sq2'); await pick('#padMark', 4);
  await page.click('#bErase'); await page.click('#sq3'); await pick('#padMark', 6); await page.click('#bOff');
  assert.equal(await fix.isVisible(), false, 'it doesn’t say so until it is asked');
  await page.click('#bCheckNotes');
  assert.equal(await fix.isVisible(), true);
  await write(page, 40, 1);
  assert.equal(await fix.isVisible(), true, 'a digit struck through brings it up as well');
  const wrong = await board();
  await fix.click();
  assert.deepEqual(await board(), right);
  assert.match(await said(), /Took out the 1 at r5c5, and put back the 4 at r1c3 and the 6 at r1c4/);
  assert.equal(await fix.isVisible(), false);
  await page.click('#bUndo');
  assert.deepEqual(await board(), wrong, 'one Undo');
  /* With Autocheck off nothing is struck through, and Check my notes is what finds it. */
  await page.click('#bUndo');
  await page.evaluate(() => document.getElementById('sAutocheck').click());
  await write(page, 40, 1);
  assert.equal(await fix.isVisible(), false);
  await page.click('#bCheckNotes');
  await fix.click();
  assert.deepEqual(await board(), right);
});

/* The notes of r1c3 lose their 4, which is right, and come down to a 2, which isn't. The coach used to say so. */
test('the coach never builds on a mistake, and says there is one when it is asked for a hint', async t => {
  const page = await visit(t, GAME), says = () => page.textContent('#ladder'), hint = () => page.click('#bMore');
  await page.click('#bAutoclear');
  await page.click('#sq2');
  await page.click('#padMark .key:nth-child(4)'); await page.click('#padMark .key:nth-child(1)');
  assert.doesNotMatch(await says(), /wrong/, 'it is yours to find until you ask');
  await hint();
  assert.match(await says(), /Something on the board is wrong, a digit or a note\. The coach is leaving out \d+ moves? built on it.*Check my notes/);
  /* And what it does offer is right, all the way down: it gets there in spite of the note. */
  await page.evaluate(() => {
    const more = document.getElementById('bMore'), apply = document.getElementById('bApply');
    for (let n = 0; n < 200 && !more.disabled; n++) { while (apply.disabled) more.click(); apply.click(); }
  });
  assert.equal(await digits(page), ANSWER);
  /* With every square's true digit gone there is nothing left to be sure of, and then it says so unasked. */
  const lost = await visit(t, 'trainer.html#p=100007090030020008009600500005300900010080002600004000300000010040000007007000300');
  await lost.evaluate(() => { const { S, recompute } = SudokuPlay.before; S.sol.forEach((d, i) => { if (!S.grid[i]) S.off[i].add(d); }); recompute(); });
  assert.match(await lost.textContent('#ladder'), /there’s no move the coach would trust until it’s put right\. Press Check my notes/);
  await lost.click('#bCheckNotes');
  await lost.click('#bFix');
  await lost.click('#bMore');
  assert.doesNotMatch(await lost.textContent('#ladder'), /is wrong/);
  /* The same for a wrong digit with Autocheck off, and for what Read the board says of it. */
  const other = await visit(t, GAME);
  await other.evaluate(() => { document.getElementById('sAutocheck').click(); });
  await other.click('#bAutoclear');
  await write(other, 2, 2);
  await other.click('#bMore');
  assert.match(await other.textContent('#ladder'), /Something on the board is wrong/);
  /* Read the board is asked about the square itself, so it answers, and says what the answer is worth. */
  const read = await visit(t, GAME);
  await read.click('#bAutoclear');
  await read.click('#sq2');
  await read.click('#padMark .key:nth-child(4)'); await read.click('#padMark .key:nth-child(1)');
  await read.evaluate(() => document.getElementById('bInspect').click());
  assert.match(await read.textContent('#nReport'), /Naked single on 2.*it’s built on a digit or a note that’s wrong, so don’t play it/);
});

test('Autofill is grey when there is nothing for it to do, and never costs an Undo', async t => {
  const page = await visit(t, GAME), grey = () => page.$eval('#bAutofill', b => b.disabled);
  assert.equal(await grey(), true, 'every note is in when a puzzle is dealt');
  await page.click('#sq2');
  await page.click('#padMark .key:nth-child(1)');
  assert.equal(await grey(), false, 'a note crossed off can come back');
  await page.click('#bAutofill');
  assert.deepEqual((await stored(page, 'ast:position')).off[2], []);
  assert.equal(await grey(), true);
  await write(page, 2, 4);
  assert.equal(await grey(), true, 'a digit takes its notes with it');
  await page.click('#bUndo'); await page.click('#bUndo');
  assert.equal(await grey(), false);
  const own = await visit(t, undefined);
  await own.addInitScript(() => { localStorage['ast:settings'] = JSON.stringify({ fill: false }); });
  await own.goto(site.base + GAME);
  assert.equal(await own.$eval('#bAutofill', b => b.disabled), false, 'a board without notes');
  await own.click('#bAutofill');
  assert.equal(await own.$eval('#bAutofill', b => b.disabled), true);
});

test('Catch me up can be undone, and leaves a puzzle that needs nothing advanced alone', async t => {
  const hard = await visit(t, 'trainer.html#p=100007090030020008009600500005300900010080002600004000300000010040000007007000300');
  await write(hard, 1, 6);
  const yours = await digits(hard);
  await hard.click('#bCatchUp');
  if (await digits(hard) !== yours) await hard.click('#bUndo');
  assert.equal(await digits(hard), yours);
  const easy = await visit(t, GAME);
  await write(easy, 2, 4);
  const before = await digits(easy);
  await easy.click('#bCatchUp');
  assert.equal(await digits(easy), before);
  assert.match(await easy.textContent('#iResult'), /needs nothing advanced/);
});

test('Restart in a drill goes back to where the drill started', async t => {
  const page = await visit(t, 'trainer.html#drill=x-wing'), start = await board(page);
  const i = start.grid.indexOf(0);
  await write(page, i, start.notes[i][0]);
  await page.reload();
  await page.click('#bRestart');
  assert.deepEqual(await board(page), start);
  assert.equal(await page.textContent('#mLevel'), 'Drill');
  await page.click('#bUndo');
  assert.equal((await board(page)).grid[i], start.notes[i][0]);
});

test('on the check board too, a digit gives back the marks it took', async t => {
  const page = await visit(t, 'check.html'), marks = i => page.$eval('#sq' + i, q => [...q.querySelectorAll('.nt.on')].map(x => x.textContent).join(''));
  await page.click('#sq0'); await page.keyboard.press('Shift+1'); await page.keyboard.press('Shift+3');
  await page.click('#sq1'); await page.keyboard.press('Shift+3');
  await page.click('#sq0'); await page.keyboard.press('3');
  assert.equal(await marks(1), '');
  await page.keyboard.press('5');
  assert.equal(await marks(1), '3', 'written over');
  await page.keyboard.press('5');
  assert.equal(await marks(0), '13', 'taken out');
});

test('Alt and an arrow is the browser’s, and a key held down counts once, on both boards', async t => {
  for (const where of [GAME, 'check.html']) {
    const page = await visit(t, where), picked = () => page.$$eval('.sq.sel', all => all.map(q => Number(q.dataset.i)));
    await page.click('#sq2');
    const left = await page.evaluate(() => {
      const e = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true });
      return document.body.dispatchEvent(e);
    });
    assert.deepEqual([left, await picked()], [true, [2]], where);
    await page.keyboard.down('Shift');
    for (let k = 0; k < 4; k++) await page.keyboard.down('1');
    await page.keyboard.up('1');
    await page.keyboard.up('Shift');
    const marked = await page.$eval('#sq2', q => !!q.querySelector('.nt.on:not(.xoff)') && q.querySelector('.nt').className);
    assert.match(marked, where === GAME ? /xoff/ : /\bon\b/, where);
  }
});

test('nothing on the record takes the board while a puzzle is being typed in', async t => {
  const page = await visit(t, GAME);
  await page.evaluate(() => { for (let k = 0; k < 3; k++) SudokuGame.helped('asked', ['naked_pair']); });
  await page.reload();
  await page.evaluate(() => { document.getElementById('record').open = true; });
  const all = page.locator('#record .rowdo');
  assert.ok(await all.count() > 0, 'there is one to press');
  assert.notEqual(await all.first().evaluate(b => getComputedStyle(b).borderTopStyle), 'outset', 'and it isn’t the browser’s own button');
  assert.ok(await page.isHidden('#record h3:has(+ #rRecent)') , 'no heading over prints there are none of');
  assert.equal(await all.first().isDisabled(), false);
  await page.evaluate(() => document.getElementById('bCapture').click());
  assert.equal(await all.first().isDisabled(), true);
  await page.click('#bCapCancel');
  assert.equal(await all.first().isDisabled(), false);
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
  assert.match(await page.textContent('#fHow'), /: no hints, no mistakes\.$/);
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

/* A game that went wrong and said "no hints, no mistakes": the notes of r9c9 had lost its digit, Autoclear
   wrote what was left, and Check my notes was what found the rest. */
/* Two Master puzzles solved and dashes for the times: it looked broken, and nothing said why. */
test('a level solved with no time that counts says so under the record, and stops once there is one', async t => {
  const page = await visit(t, GAME, PHONE);
  const add = (level, n, more) => page.evaluate(([level, n, more]) => {
    SudokuGame.add(Object.assign({ p: '1'.repeat(80) + n, level, ms: 600000, hints: 0, checks: 0, applied: 0, slips: 0, log: null }, more));
    SudokuPlay.before.renderRecord();
  }, [level, n, more]);
  const says = () => page.$eval('#rNoTime', e => (e.hidden ? '' : e.textContent.split('.')[0]));
  assert.equal(await says(), '', 'nothing solved');
  await add('normal', 1, {}); assert.equal(await says(), '', 'one that counts');
  await add('master', 2, { applied: 1 }); assert.equal(await says(), 'No time yet for Master', 'the coach played a move');
  await add('easy', 3, { begun: 4 }); assert.equal(await says(), 'No time yet for Easy and Master', 'part done when it came');
  await add('easy', 3, {}); assert.equal(await says(), 'No time yet for Easy and Master', 'finished before');
  await add('master', 4, { hints: 3 }); assert.equal(await says(), 'No time yet for Easy', 'hints are fine');
  assert.match(await page.textContent('#rRows tr:last-child'), /10:00/);
  await add('easy', 5, {}); assert.equal(await says(), '');
});

test('the finish owns up to lost notes, what was filled in from them, and having them checked', async t => {
  const page = await visit(t, GAME), tally = async () => (await stored(page, 'ast:position')).tally;
  /* r1c3 is 1, 2 or 4, and is 4. */
  await page.click('#sq2');
  await page.click('#padMark .key:nth-child(4)');
  assert.deepEqual([(await tally()).slips, (await tally()).checks], [0, 0], 'it says nothing until something comes of it');
  await page.click('#padMark .key:nth-child(1)');
  assert.equal((await digits(page))[2], '2', 'Autoclear writes what is left');
  assert.equal((await tally()).slips, 1, 'and it is a mistake');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  await page.click('#bAutoclear');
  await tap(page, [2], 4);
  await tap(page, [3], 6);
  await page.click('#bCheckNotes');
  await page.click('#bCheckNotes');
  assert.deepEqual([(await tally()).slips, (await tally()).checks], [3, 1], 'two more, and looking twice at one board is one look');
  assert.match(await page.textContent('#cTally'), /1 check/);
  await page.click('#bFix');
  await page.click('#bCheckNotes');
  assert.deepEqual([(await tally()).slips, (await tally()).checks], [3, 2]);
  /* What a wrong digit takes off the squares round it isn't a mistake of its own. */
  await write(page, 40, 1);
  await page.click('#bCheckNotes');
  assert.deepEqual([(await tally()).slips, (await tally()).checks], [4, 3]);
  await page.reload();
  assert.deepEqual([(await tally()).slips, (await tally()).checks], [4, 3], 'closing the page keeps it');
  await page.click('#bFix');
  await solve(page);
  await page.waitForSelector('#finish:not([hidden])');
  assert.match(await page.textContent('#fHow'), /: notes checked 3 times, 4 mistakes\.$/);
  const r = await page.evaluate(() => SudokuGame.record());
  assert.deepEqual([r.recent[0].checks, r.recent[0].slips, Object.values(r.levels).reduce((n, l) => n + l.clean, 0)], [3, 4, 0], 'and it isn’t one done without a hint');
});

test('the key under a print says what its colours are, by day and by night', async t => {
  for (const colorScheme of ['light', 'dark']) {
    const page = await visit(t, GAME, { ...PHONE, colorScheme });
    await solve(page);
    /* The nines of a finished board are the ink of whatever shape is in a square with a 9 in it. */
    const said = await page.$$eval('#pKey .inks li', all => all.map(li => [li.textContent, getComputedStyle(li.querySelector('path')).fill]));
    const drawn = await page.evaluate(answer => [...'123456789'].map(d => {
      const svg = document.querySelector('#pPrint svg'), i = answer.indexOf(d);
      const at = new DOMPoint(i % 9 * 10 + 5, Math.floor(i / 9) * 10 + 5);
      return [d, getComputedStyle([...svg.querySelectorAll('path')].find(p => p.isPointInFill(at))).fill];
    }), ANSWER);
    assert.deepEqual(said, drawn, colorScheme);
    assert.equal(new Set(said.map(x => x[1])).size, 9);
    const wide = await page.$eval('#pKey', e => e.scrollWidth - e.clientWidth);
    assert.ok(wide <= 0, 'and it fits');
  }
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

/* A lit digit is there to be found, and a highlighted one was once a different colour from the rest. */
test('every note of the lit digit is one colour, highlighted or not, and no highlight on another is as strong', async t => {
  for (const theme of ['light', 'dark']) {
    const page = await visit(t, GAME, { theme });
    const hold = async (cells, d) => {
      await page.keyboard.press('Escape');
      for (const i of cells) await page.click('#sq' + i, { modifiers: ['Shift'] });
      const k = await page.locator('#padMark .key:nth-child(' + d + ')').boundingBox();
      await page.mouse.move(k.x + 9, k.y + 9);
      await page.mouse.down();
      await page.waitForTimeout(700);
      await page.mouse.up();
      await page.keyboard.press('Escape');
    };
    const fills = which => page.$$eval(which, all => [...new Set(all.map(n => getComputedStyle(n).backgroundColor))]);
    await hold([10], 2);
    await hold([5], 4);
    const [amber] = await fills('.nt.hi');
    assert.equal((await fills('.nt.hi')).length, 1);
    await page.click('#padPen .key:nth-child(2)');
    assert.ok(await page.locator('.nt.lit.hi').count() && await page.locator('.nt.lit:not(.hi)').count() && await page.locator('.nt.hi:not(.lit)').count(), 'some of each');
    const lit = await fills('.nt.lit');
    assert.deepEqual(lit, await fills('.sq.hit'), theme + ': one colour, and the squares’ too');
    assert.notEqual(lit[0], amber);
    assert.ok(!(await fills('.nt.hi')).includes(amber), theme + ': the others go quiet');
    /* At night the squares it can go in were a shade off the ones it can't, and nobody could see which was which. */
    const [open, cold] = [await fills('.sq:not(.cold):not(.hit)'), await fills('.sq.cold')].map(f => {
      assert.equal(f.length, 1, theme);
      const [r, g, b] = f[0].match(/\d+/g).map(v => (v / 255) ** 2.2);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    });
    assert.ok((open + 0.05) / (cold + 0.05) > (theme === 'dark' ? 2 : 1.25), theme + ': where it can go stands out');
    await page.click('#padPen .key:nth-child(2)');
    assert.deepEqual(await fills('.nt.hi'), [amber], theme + ': and come back');
  }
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
    /* A digit in the way: printed on the one board, written on the other. */
    if (where !== GAME) for (const i of [20, 31, 34, 35]) await write(page, i, i === 20 ? 8 : i - 28);
    const full = [...await digits(page)].map(Number), empty = list => list.filter(i => !full[i]);
    assert.ok(full[31] && full[20]);
    await drag(29, 33);
    assert.deepEqual(await picked(), [29, 30, 32, 33], where + ': a square with a digit is passed over');
    await drag(30);
    assert.deepEqual(await picked(), [29, 32, 33], 'a tap takes one off');
    await drag(31);
    assert.deepEqual(await picked(), [31], 'and still selects a digit');
    await drag(31, 33);
    assert.deepEqual(await picked(), [32, 33], 'a drag from that square leaves it out');
    await drag({ x: 200, y: 60 });
    await drag(31, 29);
    assert.deepEqual(await picked(), [29, 30], 'and from one that wasn’t selected');
    assert.equal(await page.locator('.key.focused').count(), 0, 'without lighting it');
    const [a, b] = where === GAME ? [0, 1] : [34, 35];
    await drag(a, b);
    assert.deepEqual([full[a] && full[b] && 1, await picked()], [1, []], 'nothing but digits is nothing');
    await drag({ x: 200, y: 60 });
    assert.deepEqual(await picked(), [], 'a tap anywhere else clears');
    await drag(11, 56);
    assert.deepEqual(await picked(), empty([11, 20, 29, 38, 47, 56]), 'down a column');
    assert.equal(await page.evaluate(() => window.scrollY), 0, 'the page stayed put');
  }
});

/* On a phone the board and the pads are nearly the whole screen, so there is a place for it. */
test('the bar under the board lets go of what is selected, and of nothing else', async t => {
  for (const where of [GAME, 'check.html']) {
    const page = await visit(t, where, PHONE), bar = page.locator('#bDrop');
    const picked = () => page.$$eval('.sq.sel', all => all.length);
    assert.equal(await bar.isVisible(), false, where + ': nothing selected, no bar');
    await page.tap('#padPen .key:nth-child(3)');
    const lit = await page.locator('.key.focused').count();
    const top = () => page.$eval('#board', b => Math.round(b.getBoundingClientRect().top + window.scrollY)), board = await top();
    for (const cells of [[2], [2, 10, 11]]) {
      if (cells.length > 1) await page.tap('#bMulti');
      for (const i of cells) await page.tap('#sq' + i);
      assert.equal(await picked(), cells.length, where);
      const b = await bar.boundingBox();
      assert.ok(b.width >= 140 && b.height >= 36, `${where}: ${b.width} by ${b.height} is too small to hit`);
      assert.equal(await top(), board, 'and nothing moves for it');
      await page.touchscreen.tap(b.x + b.width - 3, b.y + b.height / 2);
      assert.equal(await picked(), 0, where + ': all of them');
      assert.equal(await bar.isVisible(), false);
      assert.equal(await page.locator('.key.focused').count(), lit, 'the lit digit stays');
    }
  }
});

test('the solved board is its print, a shape on each square, and turns back to the digits', async t => {
  const page = await visit(t, GAME, PHONE);
  assert.equal(await page.isVisible('#bDigits'), false, 'not while there is a puzzle to do');
  await solve(page);
  assert.equal(await page.isVisible('#turned'), true);
  const m = await page.evaluate(() => {
    const b = document.getElementById('board').getBoundingClientRect(), svg = document.querySelector('#turned svg').getBoundingClientRect();
    const shapes = [...document.querySelectorAll('#turned path')].map(p => p.getBoundingClientRect());
    /* Every square has one shape inside it. */
    const inside = [...document.querySelectorAll('#board .sq')].map(q => q.getBoundingClientRect())
      .map(q => shapes.filter(r => r.left > q.left - 1 && r.right < q.right + 1 && r.top > q.top - 1 && r.bottom < q.bottom + 1).length);
    return { off: Math.max(...['left', 'top', 'right', 'bottom'].map(k => Math.abs(b[k] - svg[k]))), one: inside.every(n => n === 1) };
  });
  assert.ok(m.off < 1, `it is ${m.off} away from the board`);
  assert.equal(m.one, true);
  await page.click('#bDigits');
  assert.equal(await page.isVisible('#turned'), false);
  assert.equal(await page.getAttribute('#bDigits', 'aria-pressed'), 'true');
  assert.equal(await digits(page), ANSWER);
  await page.click('#bDigits');
  assert.equal(await page.isVisible('#turned'), true);
  /* And it is gone the moment there is something else on the board. */
  await page.click('#bLookBack');
  assert.equal(await page.isVisible('#turned'), false);
  assert.equal(await page.isVisible('#bDigits'), false);
});

test('the wallpaper is the size of the screen, upright on a phone', async t => {
  for (const [screen, touch, want] of [[{ width: 402, height: 874 }, true, [1206, 2622]], [{ width: 874, height: 402 }, true, [1206, 2622]], [{ width: 640, height: 400 }, false, [1920, 1200]]]) {
    const page = await visit(t, GAME, { ...PHONE, viewport: screen, screen, hasTouch: touch, isMobile: touch, deviceScaleFactor: 3 });
    await solve(page);
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#bWall')]);
    assert.match(file.suggestedFilename(), /^sudoku-wallpaper-.*\.png$/);
    const png = require('fs').readFileSync(await file.path());
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], want);
  }
});

/* Six puzzles put to one side, which is all there is room for, the last of them the oldest. */
const crowd = page => page.evaluate(() => {
  const C = SudokuCore, all = SUDOKU_BANK.slice(0, 6).map((p, k) => {
    const grid = C.parse(p.p), base = C.baseCandidates(grid), i = grid.indexOf(0);
    grid[i] = C.parse(p.s)[i];
    return { puzzle: p, grid, notes: base.map((s, j) => (grid[j] ? [] : [...s])), off: grid.map(() => []), hi: grid.map(() => []), ms: 1000, at: 1000 - k };
  });
  localStorage['ast:shelf'] = JSON.stringify(all);
  return all.map(v => v.puzzle.p);
});
const aside = async page => (await stored(page, 'ast:shelf')).map(v => v.puzzle.p);

test('with no room left, the puzzle gone back to is not the one that is lost', async t => {
  const page = await visit(t, GAME);
  const six = await crowd(page);
  await page.reload();
  await write(page, 2, 4);
  await page.click('#bNew');
  await page.click('#pShelf .gamerow:last-child .game');
  const now = await digits(page), last = six[5].replace(/\./g, '0');
  assert.ok([...last].every((d, i) => d === '0' || now[i] === d), 'the oldest of them is on the board');
  assert.deepEqual(await aside(page), [PUZZLE].concat(six.slice(0, 5)), 'and the others are all there, with the one it changed places with');
});

test('End game takes it off the board for good, on the second press', async t => {
  const page = await visit(t, GAME);
  const six = await crowd(page);
  await page.reload();
  await page.click('#bNew');
  assert.equal(await page.isVisible('#pNow'), false, 'nothing done to it yet, so nothing to end');
  await page.click('#bSheetX');
  await write(page, 2, 4);
  await page.click('#bNew');
  assert.match(await page.textContent('#pNow'), /31 of 81 squares/);
  await page.click('#pNow .rowdo');
  assert.equal(await page.textContent('#pNow .rowdo'), 'Press again');
  assert.equal((await stored(page, 'ast:position')).puzzle.p, PUZZLE, 'still there');
  await page.click('#bSheetX');
  await page.click('#bNew');
  assert.equal(await page.textContent('#pNow .rowdo'), 'End game', 'thought better of');
  await page.click('#pNow .rowdo');
  await page.click('#pNow .rowdo');
  assert.equal(await page.isVisible('#pNow'), false);
  assert.equal(await page.isVisible('#sheet'), true, 'with everything there is to play next');
  assert.notEqual((await stored(page, 'ast:position')).puzzle.p, PUZZLE);
  assert.deepEqual(await aside(page), six, 'and the ones put to one side are as they were');
  await page.click('#bSheetX');
  await page.reload();
  assert.notEqual((await stored(page, 'ast:position')).puzzle.p, PUZZLE, 'nor does its link bring it back');
});

test('typing a puzzle in and thinking better of it costs nothing put to one side', async t => {
  const page = await visit(t, GAME);
  const six = await crowd(page);
  await page.reload();
  await write(page, 2, 4);
  await page.evaluate(() => document.getElementById('bCapture').click());
  await page.click('#bCapCancel');
  assert.equal((await digits(page))[2], '4');
  assert.deepEqual(await aside(page), six);
});

test('a link to one put to one side brings it back as it was, with no room left', async t => {
  const page = await visit(t, GAME);
  const six = await crowd(page), last = six[5].replace(/\\./g, '0');
  await page.reload();
  await write(page, 2, 4);
  const there = async () => {
    const now = await digits(page);
    assert.equal([...now].filter(d => d !== '0').length, [...last].filter(d => d !== '0').length + 1, 'with the digit that was in it');
    assert.deepEqual(await aside(page), [PUZZLE].concat(six.slice(0, 5)));
  };
  await page.evaluate(p => { location.hash = 'p=' + p; }, last);
  await page.waitForFunction(() => document.getElementById('iResult').textContent);
  await there();
  /* The same, on the way in: the one kept is not on the board yet. */
  await page.evaluate(({ last, six }) => {
    const all = JSON.parse(localStorage['ast:shelf']), now = localStorage['ast:position'];
    localStorage['ast:position'] = JSON.stringify(all[0]);
    localStorage['ast:shelf'] = JSON.stringify(all.slice(1).concat(JSON.parse(now)));
  }, { last, six });
  const again = await page.context().newPage();
  await again.goto(site.base + 'trainer.html#p=' + last);
  const now = await digits(again);
  assert.equal([...now].filter(d => d !== '0').length, [...last].filter(d => d !== '0').length + 1);
  assert.deepEqual(await aside(again), [PUZZLE].concat(six.slice(0, 5)));
});

test('a damaged record or a damaged puzzle put to one side doesn’t stop the page', async t => {
  const page = await visit(t, GAME);
  await crowd(page);
  await page.reload();
  await solve(page);
  await page.waitForSelector('#finish:not([hidden])');
  await page.evaluate(() => {
    const all = JSON.parse(localStorage['ast:shelf']), r = JSON.parse(localStorage['ast:record']);
    all[0].puzzle.daily = 7;
    (r.recent || Object.values(r.parts)[0].recent)[0].log[3] = { not: 'a move' };
    localStorage['ast:shelf'] = JSON.stringify(all);
    localStorage['ast:record'] = JSON.stringify(r);
    localStorage['ast:read'] = '5';
  });
  await page.reload();
  await page.click('#bNew');
  assert.equal(await page.locator('#pShelf .gamerow').count(), 6);
  await page.goto(site.base + 'index.html#xy-wing');
  assert.equal(await page.isVisible('#xy-wing'), true);
});

test('a puzzle still being looked for doesn’t land on top of what was chosen instead', async t => {
  const page = await visit(t, GAME);
  await page.evaluate(() => {
    /* A search that answers when it is told to. */
    window.Worker = function () { window.found = p => this.onmessage({ data: { type: 'done', puzzle: p, tries: 1, ms: 1 } }); this.postMessage = () => {}; this.terminate = () => { this.onmessage = () => {}; }; };
    localStorage.removeItem('ast:next');
  });
  await solve(page);
  await page.click('#bAnother');
  assert.match(await page.textContent('#bAnother'), /Making/);
  await page.evaluate(() => document.querySelector('#rRecent .again').click());
  await write(page, 2, 4);
  await page.evaluate(() => window.found(SUDOKU_BANK[3]));
  assert.equal((await digits(page))[2], '4', 'it is still the one being played');
});

test('with nowhere to keep anything, it doesn’t make puzzles for ever', async t => {
  const page = await visit(t, undefined);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
    window.made = 0;
    window.Worker = function () { window.made++; this.terminate = () => {}; this.postMessage = () => setTimeout(() => this.onmessage && this.onmessage({ data: { type: 'done', puzzle: Object.assign({}, SUDOKU_BANK[window.made % 30]), tries: 1, ms: 1 } }), 5); };
  });
  await page.goto(site.base + GAME);
  await page.waitForTimeout(2600);
  const n = await page.evaluate(() => window.made);
  assert.ok(n > 0 && n <= 7, n + ' in a second');
});

test('Play one starts looking again when it is already looking for something else', async t => {
  const page = await visit(t, GAME);
  await page.evaluate(() => {
    window.Worker = function () { this.postMessage = () => {}; this.terminate = () => {}; };
    for (let k = 0; k < 3; k++) SudokuGame.helped('asked', ['hidden_triple', 'xwing']);
  });
  await page.reload();
  await page.evaluate(() => { window.Worker = function () { this.postMessage = () => {}; this.terminate = () => {}; }; });
  const one = page.locator('#record .rowdo[aria-label^="Play a puzzle"]').first();
  const press = () => one.evaluate(b => b.click());
  await press();
  assert.equal(await page.textContent('#bMake'), 'Stop');
  await press();
  assert.equal(await page.textContent('#bMake'), 'Stop');
});
