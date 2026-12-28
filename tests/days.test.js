/* Day by day: every daily puzzle on a calendar, the missed ones there to be played, and
   the days in a row counted from the ones done on their day. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { visit, stored, site, DESK, PHONE, start } = require('./helper');
start();

/* A day of the page's own, so that what is late and what isn't doesn't hang on when this
   is run. Thursday the 17th of December 2026, at two in the afternoon. */
const NOW = new Date(2026, 11, 17, 14);
async function at(t, opts, now) {
  const page = await visit(t, undefined, opts);
  await page.clock.install({ time: now || NOW });
  await page.goto(site.base + 'trainer.html');
  return page;
}

/* Puts in what is left of the puzzle on the board. */
async function finish(page) {
  const last = await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('ast:position')).puzzle, C = SudokuCore;
    return { s: p.s, open: [...p.p].map((c, i) => (+c ? -1 : i)).filter(i => i >= 0), daily: p.daily, late: !!p.late, p: p.p };
  });
  for (const i of last.open) {
    if (await page.evaluate(n => !!document.querySelectorAll('#board .sq')[n].querySelector('.val').textContent, i)) continue;
    await page.click('#sq' + i);
    await page.keyboard.press(last.s[i]);
    await page.keyboard.press('Escape');
  }
  return last;
}

test('a day you missed can be gone back to, and fills its place on the calendar', async t => {
  const page = await at(t, DESK);
  await page.click('#bNew');
  await page.click('[data-key="days"]');
  assert.equal(await page.isVisible('#sheet'), false, 'one list at a time');
  assert.equal(await page.textContent('#dMonth'), 'December 2026');
  assert.equal(await page.textContent('#dCount'), '0 of 17 done');
  assert.equal(await page.$$eval('.day:not(.none)', a => a.length), 31);
  assert.equal(await page.$$eval('.day:not(.none):disabled', a => a.length), 14, 'the ones to come can’t be pressed');
  /* The 14th was a Monday, so it is an Easy one. */
  await page.click('.day[data-key="2026-12-14"]');
  assert.match(await page.textContent('#dCard'), /Easy.*Not done/);
  await page.click('#dCard .tbtn');
  await page.waitForFunction(() => !document.getElementById('days').open);
  const was = await finish(page);
  assert.equal(was.daily, '2026-12-14');
  assert.equal(was.late, true);
  assert.equal(await page.isVisible('#finish'), true);
  assert.match(await page.textContent('#fSay'), /That fills in/);
  const r = await stored(page, 'ast:record');
  assert.deepEqual(r.days, [], 'it isn’t a day done on its day');
  assert.match(r.prints['2026-12-14'].s, /^[A-Za-z01]{81}$/);
  /* Its print has the puzzle in it, and is the one on the finished card. */
  const same = await page.evaluate(([s, p]) => {
    const Pr = SudokuPrints, kept = Pr.unpack(s), g = JSON.parse(localStorage.getItem('ast:record')).recent[0];
    return [Pr.puzzleOf(kept) === p.replace(/\./g, '0'), Pr.picture('easy', kept) === Pr.picture('easy', Pr.read(p, g.log)), Pr.pack(kept) === s];
  }, [r.prints['2026-12-14'].s, was.p]);
  assert.deepEqual(same, [true, true, true]);
  /* And the way on is another of them. */
  assert.equal(await page.textContent('#bAnother'), 'Another day');
  await page.click('#bAnother');
  assert.equal(await page.textContent('#dCount'), '1 of 17 done');
  assert.match(await page.getAttribute('.day[data-key="2026-12-14"]', 'aria-label'), /solved in/);
  /* Played again it is the same puzzle, and counts for nothing twice. */
  await page.click('#dCard .tbtn:has-text("Play it again")');
  assert.equal((await stored(page, 'ast:position')).puzzle.p.replace(/\./g, '0'), was.p.replace(/\./g, '0'));
});

test('a day begun on its day and finished past midnight is still in the row, and one later isn’t', async t => {
  const page = await at(t, DESK);
  const got = await page.evaluate(() => {
    const Ga = SudokuGame, P = '5' + '.'.repeat(80), out = {};
    const add = (daily, more) => Ga.add(Object.assign({ p: P.slice(0, 1) + daily.slice(-2) + '.'.repeat(78), level: 'normal', ms: 1000, hints: 0, checks: 0, applied: 0, slips: 0, print: 'A'.repeat(81), daily }, more));
    out.late = add('2026-12-15', { late: true }).prompt;
    out.before = add('2026-12-16').prompt;
    out.gone = add('2026-12-14').prompt;
    out.today = add('2026-12-17').prompt;
    out.again = add('2026-12-17').prompt;
    const r = Ga.record();
    return Object.assign(out, { days: r.days, prints: Object.keys(r.prints).length, run: Ga.run(r) });
  });
  assert.deepEqual(got, { late: false, before: true, gone: false, today: true, again: false,
    days: ['2026-12-16', '2026-12-17'], prints: 4, run: { now: 2, best: 2 } });
});

test('two records’ calendars come together the same either way, and take only what is a print', async t => {
  const page = await at(t, DESK);
  const got = await page.evaluate(() => {
    const Ga = SudokuGame, s = c => c.repeat(81), day = (c, at, ms) => ({ s: s(c), level: 'easy', ms: ms || 5, at });
    const a = { v: 2, parts: {}, days: ['2026-12-01'], prints: { '2026-12-01': day('A', 10), '2026-12-02': day('B', 30), '2026-12-03': day('C', 7, 9) } };
    const b = { v: 2, parts: {}, days: ['2026-12-02'], prints: { '2026-12-02': day('D', 20), '2026-12-03': day('E', 7, 8), '2026-12-04': day('F', 1),
      'not a day': day('G', 1), '2026-12-05': { s: '<b>' }, '2026-12-06': day('*', 1), '2026-12-07': { s: s('A'), level: 'hard' } } };
    const x = Ga.mergeRecord(a, b), y = Ga.mergeRecord(b, a);
    return [JSON.stringify(x) === JSON.stringify(y), JSON.stringify(Ga.mergeRecord(x, a)) === JSON.stringify(x),
      Object.keys(x.prints).map(k => k.slice(-1) + x.prints[k].s[0]).join()];
  });
  assert.deepEqual(got, [true, true, '1A,2D,3E,4F']);
});

test('the calendar goes back to the first day and no further, by button and by key', async t => {
  const page = await at(t, PHONE, new Date(2027, 10, 17, 14));
  await page.evaluate(() => { document.getElementById('record').open = true; });
  await page.evaluate(() => SudokuDays.open('2027-01-01'));
  assert.equal(await page.textContent('#dMonth'), 'January 2027');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.textContent('#dMonth'), 'December 2026');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.key), '2026-12-31');
  assert.equal(await page.isDisabled('#dPrev'), true);
  await page.evaluate(() => SudokuDays.open('2026-12-02'));
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.key), '2026-12-01');
  await page.evaluate(() => SudokuDays.open('2026-11-30'));
  assert.equal(await page.textContent('#dMonth'), 'November 2027', 'one from before the first opens on today');
  await page.evaluate(() => SudokuDays.open('2026-12-02'));
  /* Every month has the same height, so the buttons don't move about, and no more of it
     than the phone has. */
  const top = [];
  for (let k = 0; k < 11; k++) {
    top.push(await page.$eval('#dNext', b => Math.round(b.getBoundingClientRect().top)));
    await page.click('#dNext');
  }
  assert.equal(new Set(top).size, 1, 'the arrows were at ' + top.join());
  assert.equal(await page.isDisabled('#dNext'), true);
  assert.equal(await page.$eval('#days', d => d.scrollWidth - d.clientWidth), 0);
});

test('New game says how many of this month’s are left, and nothing about the months before', async t => {
  const page = await at(t, PHONE), row = '#pToday [data-key="days"]';
  const says = async () => [await page.textContent(row + ' span'), await page.textContent(row + ' em'), await page.locator(row + ' .ic-settled').count()];
  const did = (...keys) => page.evaluate(ks => {
    ks.forEach(daily => SudokuGame.add({ p: daily.replace(/\D/g, '').padEnd(81, '.'), level: 'easy', ms: 1000, hints: 0, checks: 0, applied: 0, slips: 0, print: 'A'.repeat(81), daily, late: true }));
    SudokuPlay.before.renderPlay();
  }, keys);
  const dec = n => '2026-12-' + String(n).padStart(2, '0');
  await page.click('#bNew');
  assert.deepEqual(await says(), ['0 of 17 done in December', '17 to play', 0]);
  await did(...[...Array(15)].map((_, i) => dec(i + 1)));
  assert.deepEqual(await says(), ['15 of 17 done in December', '2 to play', 0]);
  /* One from before the calendar starts is in the record, and is neither here nor there. */
  await did('2026-11-30', dec(16));
  assert.deepEqual(await says(), ['16 of 17 done in December', '1 to play', 0], 'today’s is one of them');
  await did(dec(17));
  assert.deepEqual(await says(), ['17 of 17 done in December', 'All done', 1]);
  await page.click(row);
  assert.equal(await page.textContent('#dCount'), '17 of 17 done', 'it still opens the calendar');
  /* The next month starts from nothing, whatever was missed in this one. */
  await page.click('#dX');
  await page.clock.setSystemTime(new Date(2027, 0, 2, 9));
  await page.click('#bNew');
  assert.deepEqual(await says(), ['0 of 2 done in January', '2 to play', 0]);
});
