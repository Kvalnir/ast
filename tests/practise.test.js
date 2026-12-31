/* The Practise pages: a figure, yes or no, ten to a round, and what is kept of it. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { start, visit, PHONE, stored } = require('./helper');
start();
const quiz = page => page.locator('.view:not([hidden]) .quiz');
const tiles = page => page.$$eval('.view:not([hidden]) .qrun i', all => all.map(i => i.className));

test('ten figures, a score, and ten more', async t => {
  const page = await visit(t, 'gallery.html#x-wing'), q = quiz(page), figures = new Set();
  let right = 0;
  for (let k = 0; k < 10; k++) {
    assert.equal(await q.locator('.qask').textContent(), 'Is there an X-Wing?');
    assert.equal(await q.locator('.spot').getAttribute('data-state'), 'hidden');
    figures.add(await q.locator('.mini').innerHTML());
    const yes = k % 2 === 0;
    await q.locator('[data-say=' + (yes ? 'yes' : 'no') + ']').click();
    assert.equal(await q.locator('.spot').getAttribute('data-state'), 'shown');
    const said = await q.locator('.qsaid').textContent(), real = /Yes\./.test(said);
    assert.equal(/^Right\./.test(said), real === yes, said);
    if (real === yes) right++;
    assert.equal((await tiles(page))[k], real === yes ? 'ok' : 'miss');
    if (k < 9) await q.locator('.qnext').click();
  }
  assert.equal(figures.size, 10, 'ten different ones');
  assert.match(await q.locator('.qend').textContent(), new RegExp('^' + right + ' of 10\\.'));
  const record = await stored(page, 'ast:record');
  assert.deepEqual(Object.values(record.parts)[0].seen, { xwing: { n: 10, right } });
  assert.equal(await q.locator('.qnext').textContent(), 'Another ten');
  await q.locator('.qnext').click();
  assert.deepEqual((await tiles(page)).filter(Boolean), ['now']);
  await page.goto(page.url().replace('#x-wing', ''));
  assert.equal(await page.locator('.pcard[href="#x-wing"] span').textContent(), right + ' of 10 right');
});

test('the mixed round changes the question, and the keys answer it', async t => {
  for (const at of ['gallery', 'master-gallery']) {
    const page = await visit(t, at + '.html#mixed'), q = quiz(page), asked = [];
    for (let k = 0; k < 10; k++) {
      asked.push(await q.locator('.qask').textContent());
      await page.keyboard.press(k % 2 ? 'y' : 'n');
      assert.equal(await page.evaluate(() => document.activeElement.className), 'reveal qnext');
      await page.keyboard.press('Enter');
    }
    asked.slice(1).forEach((a, k) => assert.notEqual(a, asked[k], 'the same one twice running'));
    assert.ok(new Set(asked).size > 2);
  }
});

/* Everything the answer tells you is in the page before it is given, so it must
   not show: one ink, one ground, no tile, no line, and the marks in order. */
test('a figure gives nothing away before the answer', async t => {
  for (const at of ['gallery', 'master-gallery']) for (const theme of ['light', 'dark']) {
    const page = await visit(t, at + '.html#mixed', Object.assign({ theme }, PHONE)), q = quiz(page);
    for (let k = 0; k < 24; k++) {
      const shown = await q.evaluate(box => {
        const looks = new Set(), odd = [];
        const see = el => { const c = getComputedStyle(el); return [c.color, c.backgroundColor, c.fontWeight, c.boxShadow, c.textDecorationLine].join(' '); };
        box.querySelectorAll('.mini i:not(.p)').forEach(i => {
          if (!i.textContent) return;
          const c = getComputedStyle(i), b = getComputedStyle(i, '::before');
          looks.add([c.color, c.backgroundColor, c.fontWeight, b.backgroundColor, b.boxShadow].join(' '));
          i.querySelectorAll('s').forEach(s => { if (s.offsetParent) looks.add('s ' + (getComputedStyle(s).color === c.color && getComputedStyle(s).backgroundColor === 'rgba(0, 0, 0, 0)')); });
          const lab = i.querySelector('.lab'), marks = lab.innerText.replace(/\D/g, '');
          if (marks !== [...marks].sort().join('')) odd.push(marks);
        });
        const svg = box.querySelector('svg'), drawn = box.querySelector('.spot').classList.contains('drawn');
        return { looks: [...looks].filter(x => x !== 's true'), odd, lines: !!svg && svg.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !drawn };
      });
      assert.ok(shown.looks.length <= 1, shown.looks.join('\n'));
      assert.deepEqual(shown.odd, []);
      assert.equal(shown.lines, false);
      await q.locator('[data-say=no]').click();
      await q.locator('.qnext').click();
    }
  }
});

test('what you keep missing shows on the Play page, and two copies of it merge', async t => {
  const seen = { v: 2, since: 0, parts: { abcdefghij: { levels: {}, help: {}, seen: { swordfish: { n: 12, right: 6 }, xwing: { n: 12, right: 12 } } } }, days: [], recent: [] };
  const page = await visit(t);
  await page.addInitScript(v => { if (!localStorage['ast:record']) localStorage['ast:record'] = v; }, JSON.stringify(seen));
  await page.goto((await visit(t, '')).url() + 'trainer.html');
  const rows = await page.$$eval('#rHelp .gamerow', all => all.map(r => r.querySelector('b').textContent + ': ' + r.querySelector('span').textContent));
  assert.deepEqual(rows, ['Swordfish: 6 of the last 12 right in Practise']);
  const merged = await page.evaluate(v => {
    const a = JSON.parse(v), b = JSON.parse(v);
    a.parts.abcdefghij.seen.swordfish = { n: 14, right: 7 };
    b.parts.klmnopqrst = { seen: { swordfish: { n: 2, right: 2 } } };
    const m = SudokuGame.mergeRecord(b, a);
    return [m.parts.abcdefghij.seen.swordfish, m.parts.klmnopqrst.seen.swordfish, SudokuGame.mergeRecord(m, a).parts.abcdefghij.seen.swordfish];
  }, JSON.stringify(seen));
  assert.deepEqual(merged, [{ n: 14, right: 7 }, { n: 2, right: 2 }, { n: 14, right: 7 }]);
});

test('with no scripts there are nine to a pattern, answers and all, and no dead buttons', async t => {
  const page = await visit(t, 'gallery.html', { javaScriptEnabled: false });
  assert.equal(await page.locator('.quiz:visible').count(), 0);
  assert.equal(await page.locator('#x-wing .spot .warm:visible').count(), 9);
  assert.equal(await page.locator('#mixed noscript').count(), 1);
});
