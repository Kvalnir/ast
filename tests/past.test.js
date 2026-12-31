/* A line for every game, what they say when they are put side by side, and a list of what you need
   help with that lets go. What is kept is game.js, what is made of it is past.js. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { start, visit, site, solve, PUZZLE, ANSWER, PHONE } = require('./helper');
start();

/* The part of the site that needs no page, in a browser that isn't one. */
function made(now = Date.now()) {
  const kept = new Map(), w = {
    localStorage: { getItem: k => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: k => { kept.delete(k); } },
    crypto: { getRandomValues: a => a.map((_, i) => i * 7 % 36) }, navigator: {}, location: { hash: '' }, console, now
  };
  w.window = w;
  vm.createContext(w);
  vm.runInContext('Date.now = () => (now += 1000)', w);
  ['core', 'techniques', 'master', 'bank', 'import', 'gen', 'game', 'replay', 'keep', 'prints', 'past'].forEach(f =>
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js', f + '.js'), 'utf8'), w, { filename: f + '.js' }));
  return w;
}
const plain = v => JSON.parse(JSON.stringify(v));
const game = (n, more) => Object.assign({ p: String(n).padStart(81, '0'), level: 'easy', ms: 60000, hints: 0, checks: 0, applied: 0, slips: 0, log: null, needs: [] }, more);

test('every game is a line, for good, and it says what the game was', () => {
  const { SudokuGame: G } = made();
  for (let i = 0; i < 45; i++) G.add(game(i, { ms: 60000 + i * 1000, hints: i % 3, checks: i % 2, slips: i % 4, level: i % 2 ? 'easy' : 'extra', needs: ['xwing', 'hidden_pair'] }));
  const all = plain(G.record().past.map(G.readLine));
  assert.equal(all.length, 45);
  assert.equal(G.kept().recent.length, 20, 'and only so many of them move by move');
  assert.deepEqual(Object.assign({}, all[44], { at: 0 }), { at: 0, level: 'extra', ms: 104000, fair: true, hints: 2, checks: 0, slips: 0, needs: ['xwing', 'hidden_pair'], slow: null });
  assert.ok(all.every((g, i) => !i || g.at > all[i - 1].at), 'the oldest first');
  G.add(game(44));
  assert.equal(G.readLine(G.record().past[45]).fair, false, 'one you have done before is there, and its time isn’t counted');
  G.clear();
  assert.equal(G.record().past.length, 0);
});

test('games from before there were lines get one, the same one on every device', () => {
  const at = 1.79e12, w = made(), G = w.SudokuGame;
  const mine = G.read('ast:record');
  assert.equal(mine, null);
  /* The two copies of a day's puzzle used to be written a moment apart, and here a second begins between them. */
  const print = i => 'BC'[i] + 'A'.repeat(80);
  const old = { v: 2, since: 0, parts: { abcdefghij: { levels: { easy: { n: 4 } } } }, days: ['2026-12-20'],
    prints: { '2026-12-20': { s: print(1), level: 'easy', ms: 90000, at: at + 999 }, '2026-12-02': { s: print(0), level: 'extra', ms: 900000, at: at - 9e8 } },
    recent: [Object.assign(game(1), { at: at + 1001, daily: '2026-12-20', hints: 2, slips: 1 }), Object.assign(game(2), { at: at - 1e8, log: [[0], [0, 2, 5], [9, 0, 7]] }), Object.assign(game(3), { at: at - 2e8, applied: 1 })] };
  const a = plain(G.tidyRecord(old).past.map(G.readLine));
  assert.deepEqual(a.map(g => [g.at, g.level, g.fair, g.hints]), [
    [at - 9e8, 'extra', false, null],      // from its print alone, which has a square of the coach's in it
    [at - 2e8, 'easy', false, 0], [at - 1e8, 'easy', false, 0], [at, 'easy', true, 2]]);
  /* Another that has only the print left says less of it, and what is known is kept. */
  const other = Object.assign({}, old, { recent: [] }), both = [G.mergeRecord(old, other), G.mergeRecord(other, old)];
  both.forEach(m => assert.deepEqual(plain(m.past.map(G.readLine)), a));
  /* The letters are prints.js's own. */
  const how = ['p', 'c', 0, 1, 2, 3];
  for (let d = 1; d <= 9; d++) how.forEach(h => {
    const s = w.SudokuPrints.pack({ grid: Array(81).fill(d), how: Array(81).fill(h) });
    const [g] = G.tidyRecord({ prints: { '2026-12-03': { s, level: 'easy', ms: 1000, at } } }).past.map(G.readLine);
    assert.equal(g.fair, h !== 'c', d + ' ' + h);
  });
});

test('a line that isn’t one is left out, and there is an end to them', () => {
  const { SudokuGame: G } = made();
  const good = i => (1700000000 + i) + ' easy 212 y 2 0 1 pointing+naked_pair hidden_pair:72';
  const bad = ['', 7, null, 'x', good(0) + ' more', good(0).replace('easy', 'silly'), good(0).replace('hidden_pair', '<img>'), good(0).slice(1)];
  assert.deepEqual(plain(G.tidyRecord({ past: bad.concat(good(5)) }).past), [good(5)]);
  const lots = Array.from({ length: 3100 }, (_, i) => good(i));
  const kept = G.tidyRecord({ past: lots }).past;
  assert.equal(kept.length, 3000);
  assert.equal(kept[2999], good(3099), 'the newest of them');
  assert.ok(JSON.stringify(kept).length < 330000);
});

test('what you’ve needed help with lets go: five in a row without, and you’ve got it', () => {
  const { SudokuGame: G } = made(), is = () => [G.weak().map(x => x.id).join(), G.got().map(x => x.id).join()];
  G.helped('asked', ['xwing']);
  assert.deepEqual(is(), ['xwing', '']);
  for (let i = 0; i < 4; i++) G.helped('alone', ['xwing']);
  assert.deepEqual(is(), ['xwing', '']);
  G.helped('alone', ['xwing']);
  assert.deepEqual(is(), ['', 'xwing']);
  G.helped('missed', ['xwing']);
  assert.deepEqual(is(), ['xwing', ''], 'and it comes back');
  /* Practise, by the last twelve figures and not by every one there has been. */
  for (let i = 0; i < 30; i++) G.spotted('swordfish', false);
  assert.equal(is()[0], 'xwing,swordfish');
  for (let i = 0; i < 8; i++) G.spotted('swordfish', true);
  assert.equal(is()[0], 'xwing,swordfish');
  G.spotted('swordfish', true);
  assert.equal(is()[0], 'xwing');
});

test('counts from before that are taken for what they were', () => {
  const { SudokuGame: G } = made(), from = (asked, missed, alone) => {
    const r = G.tidyRecord({ parts: { abcdefghij: { help: { xwing: { asked, missed, alone } } } } });
    return G.weak(r).length ? 'weak' : G.got(r).length ? 'got' : '';
  };
  assert.deepEqual([from(1, 0, 0), from(3, 1, 4), from(5, 0, 5), from(1, 0, 200), from(0, 0, 9), from(0, 0, 3)], ['weak', 'weak', 'weak', 'got', 'got', '']);
  /* And they give way to what happens next, whichever device it is on. */
  const old = { parts: { abcdefghij: { help: { xwing: { asked: 9, missed: 0, alone: 0 } } } } };
  G.write('ast:record', old);
  for (let i = 0; i < 5; i++) G.helped('alone', ['xwing']);
  assert.equal(G.got(G.mergeRecord(old, G.kept())).length, 1);
});

test('a level is compared with itself, and not before there is enough to go by', () => {
  const { SudokuGame: G, SudokuPast: Pa } = made();
  const put = (secs, more) => G.add(game(put.n = (put.n || 0) + 1, Object.assign({ ms: secs * 1000 }, more)));
  const says = () => { const f = Pa.form(Pa.games(G.record()), 'easy'); return f && Pa.formSays(f).replace(/\u00a0/g, ' '); };
  for (let i = 0; i < 5; i++) put(300);
  put(20, { applied: 3 }); put(20, { level: 'extra' });
  assert.equal(says(), null, 'one the coach played some of doesn’t count, nor another level');
  put(300);
  assert.equal(says(), 'Over the last 3, about the same as the 3 before. All of them without a hint, as before.');
  for (let i = 0; i < 6; i++) put(240, { hints: i % 2 });
  assert.equal(says(), 'Over the last 6, 1:00 quicker than the 6 before. 3 of them without a hint, against 6 before.');
  for (let i = 0; i < 10; i++) put(300, { checks: 1 });
  assert.equal(says(), 'Over the last 10, 0:36 slower than the 10 before. None of them without a hint, against 7 before.');
  const f = Pa.form(Pa.games(G.record()), 'easy');
  assert.equal(f.games.length, 20);
  /* From a print alone there is no telling. */
  f.was.clean = null;
  assert.match(Pa.formSays(f), /None\sof them without a hint\.$/);
});

test('where it stops you is added up over the last forty, the most time first', () => {
  const { SudokuPast: Pa } = made(), g = (...slow) => ({ slow: slow.map(([id, secs]) => ({ id, secs })) });
  assert.equal(Pa.slow(Array(4).fill(g(['xwing', 90]))), null, 'not from four');
  const all = [...Array(9).fill(g(['kite', 400])), { slow: null }, ...Array(37).fill(g()), g(['xwing', 90], ['hidden_pair', 50]), g(['xwing', 30], ['hidden_pair', 50]), g(['xwing', 60], ['claiming', 700])];
  const got = Pa.slow(all);
  assert.deepEqual(plain(got), { games: 40, list: [{ id: 'xwing', n: 3, ms: 60000 }] }, 'nothing from before that, and nothing that happened twice');
});

/* Two long stops, at the sixth move and the twentieth. */
const LOG = (() => {
  let secs = 0;
  const open = [...PUZZLE].map((v, i) => (v === '0' ? i : -1)).filter(i => i >= 0);
  return [[0]].concat(open.map((i, k) => [secs += k === 5 ? 95 : k === 19 ? 41 : 3, 0, i * 9 + +ANSWER[i] - 1]));
})();

/* The same puzzle with one more digit printed, for another that ends the same. */
const also = k => { const i = [...PUZZLE].map((v, j) => (v === '0' ? j : -1)).filter(j => j >= 0)[30 + k]; return k ? PUZZLE.slice(0, i) + ANSWER[i] + PUZZLE.slice(i + 1) : PUZZLE; };

test('a game with its moves kept is read for where it stopped you, once, and by itself', async t => {
  const page = await visit(t);
  const rec = { v: 2, since: 0, parts: { abcdefghij: { levels: { easy: { n: 6, timed: 6, ms: 2e6, best: 3e5 } } } }, days: [], prints: {},
    recent: [0, 1, 2, 3, 4, 5].map(k => ({ p: also(k), level: 'easy', ms: 300000 - k * 9000, hints: 0, checks: 0, applied: 0, slips: 0, at: Date.now() - (k + 1) * 1e7, daily: '', log: LOG })) };
  await page.addInitScript(v => { if (!localStorage['ast:record']) localStorage['ast:record'] = v; }, JSON.stringify(rec));
  await page.goto(site.base + 'trainer.html');
  await page.waitForFunction(() => !SudokuGame.unread(), null, { timeout: 15000 });
  const [line, want] = await page.evaluate(([p, log]) => {
    const b = SudokuReplay.boards(p, log), sets = a => a.map(m => new Set(SudokuReplay.digits(m)));
    return [SudokuGame.readLine(SudokuGame.record().past.slice(-1)[0]), [5, 19].map(k => SudokuTech.findAll(b[k].grid, sets(b[k].notes)).findings[0].id)];
  }, [PUZZLE, LOG]);
  assert.deepEqual(line.slow, [{ id: want[0], secs: 95 }, { id: want[1], secs: 41 }]);
  await page.waitForFunction(() => !document.getElementById('rSlowBox').hidden || SudokuPast.slow(SudokuPast.games(SudokuGame.record())).list.length === 0);
  const slow = await page.evaluate(() => SudokuPast.slow(SudokuPast.games(SudokuGame.record())));
  assert.equal(slow.games, 6);
  assert.equal(await page.locator('#rSlow .gamerow').count(), slow.list.length);
});

test('finishing one writes its line, and the record shows how it is going', async t => {
  const page = await visit(t, 'trainer.html#p=' + PUZZLE, PHONE);
  /* A minute apart, up to now. */
  const add = (n, from, more) => page.evaluate(([n, from, more]) => {
    const real = Date.now, now = real();
    for (let i = 0; i < n; i++) {
      Date.now = () => now - (n - i) * 60000;
      SudokuGame.add(Object.assign({ p: '1'.padStart(from + i, '0').padEnd(81, '0'), level: 'easy', ms: 200000 + i * 1000, hints: i % 2, applied: 0, slips: 0, log: null, needs: [] }, more));
    }
    Date.now = real;
  }, [n, from, more]);
  await add(7, 1);
  await solve(page);
  const line = await page.evaluate(() => SudokuGame.readLine(SudokuGame.record().past.slice(-1)[0]));
  assert.ok(Array.isArray(line.needs));
  assert.equal(line.fair, true);
  await page.waitForFunction(() => !SudokuGame.unread());
  await page.evaluate(() => { document.getElementById('record').open = true; });
  assert.equal(await page.locator('#rForm .form').count(), 1);
  assert.equal(await page.locator('#rForm .bar').count(), 8);
  assert.equal(await page.locator('#rForm .bar.some').count(), 3);
  /* One stop for Tab, and the arrows from there; a tap does the same. */
  const said = () => page.textContent('.barsays b');
  assert.equal(await page.locator('.bar[tabindex="0"]').count(), 1);
  await page.mouse.move(0, 0);
  await page.locator('.bar').last().focus();
  await page.keyboard.press('ArrowLeft');
  assert.match(await said(), /, 3:26, no hints$/);
  await page.locator('.bar').nth(1).tap();
  assert.match(await said(), /, 3:21, 1 hint$/);
  /* And the whole list, which isn't drawn until it is asked for. */
  assert.equal(await page.locator('#rAll tr').count(), 0);
  await page.click('#rEvery summary');
  await page.waitForFunction(() => document.querySelectorAll('#rAll tr').length === 8);
  assert.equal(await page.locator('#bAllMore').isVisible(), false);
  assert.deepEqual((await page.$$eval('#rAll tr:nth-child(2) td', all => all.map(x => x.textContent))), ['Easy', '3:26', '0', '0']);
  await add(40, 10, { ms: 200000 });
  await page.reload();
  await page.evaluate(() => { document.getElementById('record').open = true; });
  await page.click('#rEvery summary');
  await page.waitForFunction(() => document.querySelectorAll('#rAll tr').length === 30);
  await page.click('#bAllMore');
  assert.equal(await page.locator('#rAll tr').count(), 48);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'and nothing is wider than a phone');
});

test('every setting there is has a value keep.js knows, and one it was to begin with', async t => {
  const page = await visit(t, 'trainer.html');
  const got = await page.evaluate(() => {
    const K = SudokuKeep, all = [...document.getElementById('sCoach').options].map(o => o.value), was = localStorage['ast:settings'];
    const kept = all.filter(v => { localStorage['ast:settings'] = JSON.stringify({ coach: v }); return K.liked().coach === v; });
    if (was) localStorage['ast:settings'] = was; else localStorage.removeItem('ast:settings');
    return { all, kept, nothing: K.likes() };
  });
  assert.deepEqual(got.kept, got.all);
  assert.deepEqual(got.nothing, {}, 'and nobody has said anything about any of them');
});
