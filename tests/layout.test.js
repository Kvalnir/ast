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
  assert.equal(await page.$eval('.tplay', e => Math.round(e.getBoundingClientRect().top)), 62);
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
