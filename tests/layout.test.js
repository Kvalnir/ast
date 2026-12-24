/* The sizes that were measured, and nothing wider than the screen. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { ROOT, start, visit, site, serve, browser, PHONE, PUZZLE, solve } = require('./helper');
start();
const PAGES = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));

test('the board fits beside the pads, and stays put to the end of the page', async t => {
  for (const [where, least] of [['trainer.html', 550], ['check.html', 450]]) {
    const page = await visit(t, where);
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => ({
      foot: document.querySelector('.tplay').getBoundingClientRect().bottom,
      board: document.querySelector('.boardwrap').getBoundingClientRect().width
    }));
    assert.ok(m.foot <= 900 && m.foot > 870, `${where}: the column ends at ${m.foot}, in a window of 900`);
    assert.ok(m.board >= least, `${where}: the board is ${m.board} wide`);
  }
  const page = await visit(t, 'trainer.html');
  await page.evaluate(() => window.scrollTo(0, 1e6));
  await page.waitForTimeout(100);
  assert.equal(await page.$eval('.tplay', e => Math.round(e.getBoundingClientRect().top)), 58);
});

/* A 6.3 inch iPhone with the site on its home screen: 874 tall less the clock's 62, and the home
   bar draws over the last 13. The keys were 46 tall here once and felt it. */
test('on a phone the keys have room, and all of it is on the screen', async t => {
  const page = await visit(t, 'trainer.html#p=' + PUZZLE, { ...PHONE, viewport: { width: 402, height: 812 } });
  await page.evaluate(() => document.fonts.ready);
  const box = q => page.$eval(q, e => { const b = e.getBoundingClientRect(); return { w: b.width, h: b.height, foot: b.bottom, top: b.top }; });
  for (const q of ['#padMark', '#padPen']) {
    const k = await box(q + ' .key');
    assert.ok(k.h >= 53 && k.w >= 53, `${q}: a key is ${k.w} by ${k.h}`);
  }
  const [left, right] = [await box('#padMark'), await box('#padPen')];
  assert.ok(Math.abs(left.top - right.top) < 1 && Math.abs(left.foot - right.foot) < 1, 'the two pads line up');
  assert.ok((await box('#padHint')).foot <= 802, 'the last line clears the home bar');
});

/* The gaps were the mat's own colour, which at night was between 1 and 1.2 to 1 against a square where the
   thin lines were 1.4, so what divided the boxes was fainter than what divided the squares. */
test('the gaps between the boxes are plainer than the lines inside one, at every level', async t => {
  const page = await visit(t, 'trainer.html', PHONE);
  for (const theme of ['light', 'dark']) {
    await page.evaluate(k => { document.documentElement.dataset.theme = k; }, theme);
    for (const level of ['easy', 'normal', 'challenging', 'extra', 'master']) {
      const m = await page.evaluate(l => {
        document.getElementById('mat').dataset.mat = l;
        const c = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
        const lum = v => {
          c.fillStyle = v; c.fillRect(0, 0, 1, 1);
          const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map(k => (k /= 255) <= 0.03928 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4);
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const to = (a, z) => (Math.max(lum(a), lum(z)) + 0.05) / (Math.min(lum(a), lum(z)) + 0.05);
        const board = document.querySelector('.board'), paper = getComputedStyle(board.querySelector('.sq:not(.peer):not(.cold)')).backgroundColor;
        const gap = getComputedStyle(board, '::after').backgroundColor, line = getComputedStyle(document.querySelector('.grid2 line')).stroke;
        return { gap: to(gap, paper), line: to(line, paper), edge: getComputedStyle(board).boxShadow.includes(gap) };
      }, level);
      assert.ok(m.gap > 2 && m.gap > m.line * 1.4, `${theme}, ${level}: the gap is ${m.gap.toFixed(2)} to 1 and a line ${m.line.toFixed(2)}`);
      assert.ok(m.edge, `${theme}, ${level}: the edge is the colour of the gaps`);
    }
  }
});

test('nothing is wider than the screen, on any page', async t => {
  for (const width of [320, 390, 768, 1280]) {
    const page = await visit(t, undefined, { viewport: { width, height: 844 } });
    for (const p of PAGES) {
      await page.goto(site.base + p);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, `${p} at ${width}`);
    }
  }
});

test('the page doesn’t jump when a puzzle is finished', async t => {
  const page = await visit(t, 'trainer.html#p=' + PUZZLE, PHONE);
  const tall = () => page.$eval('#deck', e => Math.round(e.getBoundingClientRect().height));
  const before = await tall();
  await solve(page);
  await page.waitForSelector('#finish:not([hidden])');
  assert.ok(Math.abs(await tall() - before) <= 2, `${before} before and ${await tall()} after`);
});

test('after one visit every page opens with no network', async t => {
  const own = await serve(ROOT), context = await browser().newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(own.base);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  own.close();
  await context.setOffline(true);
  for (const p of ['', ...PAGES]) {
    await page.goto(own.base + p);
    assert.match(await page.title(), /Sudoku/, p);
  }
  await page.goto(own.base + 'trainer.html');
  assert.equal(await page.locator('#board .sq').count(), 81);
});
