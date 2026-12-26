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
      /* On the narrowest phones Check ran under the button beside it, which is no wider than the screen. */
      const room = await page.evaluate(() => {
        const links = [...document.querySelectorAll('.sitebar nav a')], last = links[links.length - 1].getBoundingClientRect();
        const next = [...document.querySelectorAll('.sitebar button')].map(b => b.getBoundingClientRect()).filter(b => b.width && b.left > links[0].getBoundingClientRect().left);
        return Math.min(...next.map(b => b.left)) - last.right;
      });
      assert.ok(room >= -0.5, `${p} at ${width}: ${room} between the last page in the bar and the button after it`);
    }
  }
});

/* A phone gives a page less than its own width on its side, as the clock's end is kept clear: 750 of 874. */
test('on its side a phone has the board and everything beside it on the screen', async t => {
  for (const viewport of [{ width: 667, height: 375 }, { width: 750, height: 381 }, { width: 844, height: 390 }, { width: 932, height: 430 }]) {
    const page = await visit(t, 'trainer.html#p=' + PUZZLE, { ...PHONE, viewport }), at = `${viewport.width} by ${viewport.height}`;
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      const box = e => e.getBoundingClientRect(), all = q => [...document.querySelectorAll(q)].filter(e => box(e).width);
      const spill = b => { const r = document.createRange(); r.selectNodeContents(b); return Math.max(box(b).left - box(r).left, box(r).right - box(b).right); };
      return {
        foot: Math.max(...all('#boardwrap, .pad .key, .tools .tbtn').map(e => box(e).bottom)),
        gap: Math.min(...all('.pads, #tmeta').map(e => box(e).left)) - box(document.getElementById('boardwrap')).right,
        spill: Math.max(...all('.tools .tbtn').map(spill))
      };
    });
    assert.ok(m.foot <= viewport.height, `${at}: the lowest of it is at ${m.foot}`);
    assert.ok(m.gap > 0, `${at}: they are beside the board`);
    assert.ok(m.spill <= 0, `${at}: a name is ${m.spill} wider than its button`);
  }
});

/* A figure's type is sized to its longest label, and four marks across came to under 4px. */
test('the marks in a small figure can be read, and stay in their squares', async t => {
  for (const where of ['cheatsheet.html', 'master-cheatsheet.html', 'gallery.html', 'master-gallery.html']) {
    const least = where.includes('gallery') ? 7.4 : 6.2;
    for (const width of [320, 375, 402]) {
      const page = await visit(t, where, { ...PHONE, viewport: { width, height: 812 } });
      const m = await page.evaluate(() => {
        document.querySelectorAll('.view').forEach(v => { v.hidden = false; });
        let least = 99, over = 0;
        for (const l of document.querySelectorAll('.mini .lab')) {
          const a = l.getBoundingClientRect(), b = l.parentElement.getBoundingClientRect();
          if (!a.width) continue;
          least = Math.min(least, parseFloat(getComputedStyle(l).fontSize));
          over = Math.max(over, a.width - b.width, a.height - b.height);
        }
        return { least, over };
      });
      assert.ok(m.least >= least && m.least < 99, `${where} at ${width}: the smallest is ${m.least}`);
      assert.ok(m.over <= 1, `${where} at ${width}: one is ${m.over} larger than its square`);
    }
  }
});

test('the views of a cheat sheet all start at the same height', async t => {
  for (const where of ['cheatsheet.html', 'master-cheatsheet.html']) {
    const page = await visit(t, where, PHONE), tops = [];
    for (const id of await page.$$eval('.view.cribblock', all => all.map(v => v.id))) {
      await page.goto(site.base + where + '#' + id);
      tops.push(await page.$eval('#' + id + ' h2', e => Math.round(e.getBoundingClientRect().top + window.scrollY)));
    }
    assert.ok(tops.length > 2 && new Set(tops).size === 1, `${where}: ${tops}`);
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

test('each cheat sheet is one side of paper, A4 or Letter, and light', async t => {
  for (const where of ['cheatsheet.html', 'master-cheatsheet.html']) {
    const page = await visit(t, where, { theme: 'dark' });
    await page.evaluate(() => {
      window.addEventListener('beforeprint', () => { window.was = [document.documentElement.dataset.theme]; });
    });
    for (const format of ['A4', 'Letter']) {
      const pdf = (await page.pdf({ format })).toString('latin1');
      assert.equal((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length, 1, `${where} on ${format}`);
    }
    assert.deepEqual(await page.evaluate(() => [window.was[0], document.documentElement.dataset.theme]), ['light', 'dark']);
    /* Nothing on it is cut off or run into: every card is as tall as what it says. */
    await page.setViewportSize({ width: 735, height: 987 });
    await page.emulateMedia({ media: 'print' });
    const m = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#cards .card,#cards .reading')].map(c => c.getBoundingClientRect());
      return { n: cards.length, foot: Math.max(...cards.map(c => c.bottom)), gaps: cards.slice(2).map((c, k) => c.top - cards[k].bottom),
        small: Math.min(...[...document.querySelectorAll('#cards :is(dd,.guard)')].map(e => parseFloat(getComputedStyle(e).fontSize))) };
    });
    assert.equal(m.n, where === 'cheatsheet.html' ? 10 : 14);
    assert.ok(m.foot <= 987, `${where}: it ends at ${m.foot} of 987`);
    assert.ok(Math.min(...m.gaps) > 4, `${where}: the rows are ${Math.min(...m.gaps)} apart`);
    assert.ok(m.small >= 10, `${where}: the smallest words are ${m.small}`);
  }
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
