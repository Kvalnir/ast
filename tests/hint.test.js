/* A hint: its steps, the way back over them, your own board under the coach's drawing, and where the words are. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { start, visit, PHONE, PUZZLE, stored } = require('./helper');
start();
const DRILL = 'trainer.html#drill=skyscraper';
const names = ['Name', 'Pattern', 'Where', 'Squares', 'Goes', 'Why'];
const tally = page => page.$eval('#cTally', e => +(e.textContent.match(/(\d+) hint/) || [0, 0])[1]);
const text = (page, q) => page.$eval(q, e => e.innerText.replace(/\s+/g, ' ').trim());
/* The drill is dealt at random and its board can hold something simpler: ask for the skyscraper by its chip. */
async function ready(t, options) {
  const page = await visit(t, DRILL, options);
  await page.waitForSelector('#chips [data-id="skyscraper"]', { state: 'attached' });
  return page;
}
const chip = (page, id) => page.evaluate(i => document.querySelector(`#chips [data-id="${i}"] button`).click(), id);
/* Every square as it is drawn: what it wears, its notes, and how strong each of them is. */
const drawn = page => page.$$eval('#board .sq', all => all.map(e => e.className + '|' + [...e.querySelectorAll('.nt')].map(n => n.className + getComputedStyle(n).opacity + getComputedStyle(n).backgroundColor).join()));

test('a hint goes a step at a time, and back over any of them for nothing', async t => {
  const page = await ready(t), at = () => page.$eval('#steps [aria-current]', b => b.textContent);
  assert.equal(await page.isVisible('#steps'), false, 'nothing to step through before the first');
  await chip(page, 'skyscraper');
  for (let k = 0; k < 6; k++) {
    if (k) await page.click('#bMore');
    assert.equal(await at(), names[k]);
    assert.equal(await tally(page), k + 1);
    assert.deepEqual(await page.$$eval('#steps button', all => all.map(b => b.disabled)), names.map((n, i) => i > k), 'only what has been opened can be pressed');
    /* What the pattern is can be read at every step: in full with the name, and behind its question after that. */
    const said = await page.$eval('#whatSay', e => e.textContent);
    if (!k) assert.ok((await text(page, '#ladder')).includes(said));
    else {
      assert.equal(await text(page, '#whatIs summary'), 'What’s a Skyscraper?');
      if (k === 1) await page.click('#whatIs summary');
      assert.ok(await page.isVisible('#whatSay'), 'opened once, it stays open: ' + names[k]);
      assert.match(await text(page, '#ladder'), /^Skyscraper on \d /);
    }
  }
  await page.click('#bMore');
  assert.deepEqual([await at(), await tally(page)], ['Why', 6], 'there is nothing after the last');
  for (const [n, says] of [[1, 'lined up'], [3, 'The squares doing the work are'], [0, 'No clues about where yet'], [5, 'They can’t both have']]) {
    await page.click(`#steps button:nth-child(${n + 1})`);
    assert.equal(await at(), names[n]);
    assert.match(await text(page, '#ladder'), new RegExp(says));
    assert.equal(await page.locator('#board .pat').count(), n >= 3 ? 4 : 0, 'and the board goes back with it');
  }
  /* Nor for clearing it and coming back, now or after a reload. */
  await page.click('#bClearHint');
  assert.equal(await page.isVisible('#steps'), false);
  await chip(page, 'skyscraper');
  await page.click('#bMore');
  assert.deepEqual([await at(), await tally(page)], ['Pattern', 6]);
  assert.equal(await page.$$eval('#steps button', all => all.filter(b => b.disabled).length), 0);
});

test('how far a hint has been is kept with the puzzle', async t => {
  const page = await visit(t, 'trainer.html#p=' + PUZZLE);
  await page.click('#bMore'); await page.click('#bMore');
  /* The simplest move here is one square, which lies no particular way. */
  assert.deepEqual(await page.$$eval('#steps button', all => all.filter(b => !b.hidden).map(b => b.textContent)), names.filter(n => n !== 'Pattern'));
  assert.equal(await page.$eval('#steps [aria-current]', b => b.textContent), 'Where');
  assert.deepEqual(Object.values((await stored(page, 'ast:position')).tally.opened), [3]);
  await page.reload();
  assert.equal(await tally(page), 2);
  await page.click('#bMore'); await page.click('#bMore');
  assert.equal(await tally(page), 2, 'both were opened before');
  await page.click('#bMore');
  assert.equal(await tally(page), 3);
});

/* From the squares on, the coach lit its own digit over the one you had lit and never gave it back, and your crossed-off
   notes faded to nothing. */
test('your own marks and the digit you lit are still there under a hint, and one press shows them', async t => {
  const page = await ready(t);
  await chip(page, 'skyscraper');
  for (let k = 0; k < 4; k++) await page.click('#bMore');
  const its = await page.$eval('.nt.patd', n => +n.textContent), pattern = await page.$$eval('#board .sq', all => all.map((e, i) => (e.matches('.pat,.tgt') ? i : -1)).filter(i => i >= 0));
  await page.click('#bClearHint');
  /* One note highlighted and one crossed off, neither of them the coach's digit or in its squares. */
  const [hi, off] = await page.evaluate(([d, taken]) => {
    const { S, recompute } = SudokuPlay.before, open = S.notes.map((n, i) => [i, [...n].find(x => x !== d && x !== S.sol[i])]).filter(([i, x]) => x && !taken.includes(i) && S.notes[i].size > 1);
    const [a, b] = [open[0], open[open.length - 1]];
    S.hi[a[0]].add(a[1]); S.off[b[0]].add(b[1]);
    recompute();
    return [a, b];
  }, [its, pattern]);
  const mine = its === 1 ? 2 : 1, lit = () => page.$$eval('#padPen .focused', all => all.map(e => parseInt(e.textContent, 10)));
  await page.click(`#padPen .key:nth-child(${mine})`);
  const before = await drawn(page), note = (i, d, c) => page.$eval(`#sq${i}`, (e, x) => { const n = [...e.querySelectorAll('.nt')][x.d - 1]; return n.classList.contains(x.c) && +getComputedStyle(n).opacity; }, { d, c });
  await chip(page, 'skyscraper');
  for (let k = 1; k <= 6; k++) {
    if (k > 1) await page.click('#bMore');
    assert.deepEqual(await lit(), [k < 4 ? mine : its], names[k - 1]);
    assert.equal(await note(...hi, 'hi'), 1, 'highlighted: ' + names[k - 1]);
    assert.equal(await note(...off, 'xoff'), 1, 'crossed off: ' + names[k - 1]);
    assert.equal(await page.isVisible('#view2'), k > 2, 'the switch is there while there is something to switch: ' + names[k - 1]);
    if (k < 3) continue;
    const words = await text(page, '#ladder'), its2 = await drawn(page);
    await page.click('#bMyView');
    assert.deepEqual(await drawn(page), before, 'exactly your board: ' + names[k - 1]);
    assert.deepEqual(await lit(), [mine]);
    assert.equal(await text(page, '#ladder'), words, 'and the words stay');
    if (k === 5) await page.keyboard.press('c'); else await page.click('#bCoachView');
    assert.deepEqual(await drawn(page), its2, 'and back again: ' + names[k - 1]);
  }
  /* Playing it again and the next step are both something to look at, so they show it. */
  await page.click('#bMyView');
  await page.click('#ladder .again');
  assert.equal(await page.locator('#board .pat').count(), 4);
  assert.equal(await page.getAttribute('#bMyView', 'aria-pressed'), 'false');
  await page.click('#bMyView');
  await page.click('#steps button:nth-child(4)');
  assert.equal(await page.locator('#board .pat').count(), 4);
  assert.equal(await page.getAttribute('#bCoachView', 'aria-pressed'), 'true');
  /* The light is yours the moment you touch it, and Clear leaves it as you had it. */
  await page.click(`#padPen .key:nth-child(${its})`);
  assert.deepEqual(await lit(), []);
  await page.click(`#padPen .key:nth-child(${mine})`);
  await page.click('#bClearHint');
  assert.deepEqual(await drawn(page), before);
});

/* The words were five hundred pixels under the board, so it was read a hint or look at it. */
test('on a phone the hint comes up where the pads are, with the board still in sight', async t => {
  const box = (page, q) => page.$eval(q, e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; });
  for (const [width, height, all] of [[390, 844, true], [402, 812, true], [390, 664, false], [375, 667, false], [844, 390, true], [750, 381, false], [320, 568, false], [768, 1024, true]]) {
    const at = `${width}×${height}`, page = await ready(t, { ...PHONE, viewport: { width, height } });
    await page.tap('#bHint');
    assert.equal(await tally(page), 0, 'opening it is not a hint');
    assert.match(await text(page, '#ladder'), /Simplest move on the board: an? /);
    assert.equal(await page.isVisible('#padPen'), false);
    await chip(page, 'skyscraper');
    for (let k = 0; k < 6; k++) {
      if (k) await page.tap('#bMore');
      const board = await box(page, '#board'), more = await box(page, '#bMore'), words = await box(page, '#ladder .now'), bar = await box(page, '.sitebar'), steps = await box(page, '#steps');
      assert.ok(board.top >= bar.bottom - 1 && board.bottom <= height + 1, `${at} ${names[k]}: all of the board, ${Math.round(board.top)} to ${Math.round(board.bottom)}`);
      assert.ok(more.bottom <= height && steps.bottom <= height, `${at} ${names[k]}: the buttons`);
      if (all) assert.ok(words.bottom <= height, `${at} ${names[k]}: the words end at ${Math.round(words.bottom)}`);
      else assert.ok(words.top + 20 <= height, `${at} ${names[k]}: the words start at ${Math.round(words.top)}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), at + ': wider than the screen');
      /* Nothing in the row over it, or under that, runs into the next. */
      for (const row of ['.padtop button', '#hintRow button', '#steps button']) {
        const boxes = await page.$$eval(row, list => list.filter(e => e.checkVisibility()).map(e => { const r = e.getBoundingClientRect(); const words = document.createRange(); words.selectNodeContents(e); return [r.left, r.right, r.top, words.getBoundingClientRect().width - r.width]; }));
        boxes.sort((a, b) => a[0] - b[0]).forEach(([left, right, top, over], i) => {
          assert.ok(right <= width && over <= 0, `${at} ${row}: ${left} to ${right}, over by ${over}`);
          assert.ok(!i || (left >= boxes[i - 1][1] && Math.abs(top - boxes[i - 1][2]) < 2), `${at} ${row}: two in one place`);
        });
      }
    }
    /* What the pattern is, opened, is under the board it is about and the words give way to it. An iPhone with
       Safari's own bars on is 664 high. */
    if (width >= 375 && width < 1000) {
      const shut = await box(page, '#whatIs');
      await page.tap('#whatIs summary');
      const said = await box(page, '#whatIs');
      assert.equal(Math.round(said.top), Math.round(shut.top), at + ': it opens where it was pressed');
      assert.ok(said.bottom <= height && (await box(page, '#board')).bottom <= height, `${at}: what it is ends at ${Math.round(said.bottom)}`);
      await page.tap('#whatIs summary');
    }
    /* Back to the pads leaves it on the board, and a square brings the pads back too. */
    await page.tap('#bPads');
    assert.ok(await page.isVisible('#padPen'));
    assert.equal(await page.locator('#board .pat').count(), 4, at);
    await page.tap('#bHint');
    assert.equal(await page.isVisible('#padPen'), false);
    const free = await page.$$eval('#board .sq', list => list.findIndex(e => e.querySelector('.nt.on')));
    await page.tap('#sq' + free);
    assert.ok(await page.isVisible('#padPen') && await page.isVisible('#bDrop'), at);
    assert.equal(await page.locator('#board .sel').count(), 1);
    /* Show me more lets go of it, and Apply it and Clear are the end of the hint. */
    await page.evaluate(() => document.getElementById('bMore').click());
    assert.equal(await page.locator('#board .sel').count(), 0);
    assert.equal(await page.isVisible('#padPen'), false);
    await page.tap(width === 390 ? '#bClearHint' : '#bApply');
    assert.ok(await page.isVisible('#padPen') && !(await page.isVisible('#view2')), at);
    assert.equal(await page.locator('#board .pat').count(), 0);
  }
});

test('beside the board there is room for the coach, so it stays there', async t => {
  const page = await ready(t);
  assert.equal(await page.isVisible('#bHint'), false);
  const top = await page.$eval('#bMore', e => e.getBoundingClientRect().top);
  await chip(page, 'skyscraper');
  for (let k = 0; k < 5; k++) await page.click('#bMore');
  assert.ok(await page.isVisible('#padPen') && await page.isVisible('#coach #hint'));
  assert.equal(await page.$eval('#bMore', e => e.getBoundingClientRect().top), top, 'and the button is where it was');
  /* The window narrowed with the coach in the pads' place, and widened again. */
  await page.setViewportSize({ width: 800, height: 900 });
  await page.click('#bHint');
  assert.ok(await page.isVisible('.pads #hint'));
  await page.setViewportSize({ width: 1280, height: 900 });
  assert.ok(await page.isVisible('#coach #hint') && await page.isVisible('#padPen'));
});

/* The words are held to the squares in engine.test.js. This is the drawing, for every pattern there is on a board now and then. */
test('the drawing of how a pattern lies has its squares, and no more', async t => {
  const page = await ready(t);
  const wrong = await page.evaluate(() => {
    const C = SudokuCore, bad = [], seen = new Set();
    for (const b of SUDOKU_BANK.filter((x, i) => i % 4 === 0)) {
      const g = C.parse(b.p), notes = C.baseCandidates(g);
      for (let n = 0; n < 60; n++) {
        const nine = SudokuTech.findAll(g, notes).findings, all = nine.concat(nine[0] && nine[0].rank < 4 ? [] : SudokuMaster.findAll(g, notes, { base: nine }).findings);
        for (const f of all.filter(x => x.cells.length > 1)) {
          seen.add(f.id);
          const box = document.createElement('div');
          box.innerHTML = SudokuLies.figure(f);
          const on = [...box.querySelectorAll('.on')].map(r => Math.floor(r.getAttribute('y')) * 9 + Math.floor(r.getAttribute('x'))).sort((x, y) => x - y);
          const view = box.firstChild.getAttribute('viewBox').split(' ').map(Number), squares = box.querySelectorAll('rect:not(.hinge):not(.frame)').length;
          const rows = f.cells.map(C.rowOf), cols = f.cells.map(C.colOf), span = a => Math.max(...a) - Math.min(...a) + 1;
          if (on.join() !== [...new Set(f.cells)].sort((x, y) => x - y).join() || squares !== span(rows) * span(cols) || Math.abs(view[2] - span(cols) - .6) > 1e-9 || Math.abs(view[3] - span(rows) - .6) > 1e-9 ||
              box.querySelectorAll('.hinge').length !== (f.pivot === undefined ? 0 : 1) || /NaN|undefined/.test(box.innerHTML) || box.textContent.trim()) bad.push(f.id + ' ' + f.cells);
        }
        const f = all[0];
        if (!f) break;
        if (f.placement) { g[f.placement.cell] = f.placement.digit; notes[f.placement.cell] = new Set(); C.PEERS[f.placement.cell].forEach(i => notes[i].delete(f.placement.digit)); } else f.elims.forEach(e => notes[e.cell].delete(e.digit));
      }
    }
    return { bad: bad.slice(0, 5), seen: seen.size };
  });
  assert.deepEqual(wrong.bad, []);
  assert.ok(wrong.seen >= 12, 'only ' + wrong.seen + ' kinds came up');
});
