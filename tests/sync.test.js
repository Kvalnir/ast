/* The same record on every device. A test has no key, so GitHub here is thirty lines
   that answer as its own documentation says it does: a file taken only from somebody who has
   seen the last one, and a word for each way of saying no. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { start, visit, site, digits, stored, write, solve, PUZZLE, ANSWER } = require('./helper');
start();

const REPO = 'somebody/ast-progress', KEY = 'github' + '_pat_' + 'TESTONLY'.repeat(5);
function github(t) {
  const hub = { file: null, versions: [], board: null, boards: 0, asked: [], isPrivate: true, says: null, key: KEY, before: null, headers: [] };
  hub.read = () => JSON.parse(Buffer.from(hub.file.content, 'base64').toString('utf8'));
  hub.put = v => { hub.file = { sha: 'v' + (hub.versions.length + 1), content: Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64') }; hub.versions.push(hub.file); };
  hub.serve = page => page.context().route('https://api.github.com/**', async route => {
    const q = route.request(), path = new URL(q.url()).pathname, method = q.method();
    const answer = (status, body, headers) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body),
      headers: Object.assign({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Retry-After, X-RateLimit-Remaining' }, headers) });
    if (method === 'OPTIONS') { await route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, PUT' } }); return; }
    hub.asked.push(method + ' ' + path);
    hub.headers.push(q.headers());
    if (hub.before) await hub.before(method, path);
    if (hub.says === 'down') { await route.abort('internetdisconnected'); return; }
    if (q.headers().authorization !== 'Bearer ' + hub.key) { await answer(401, { message: 'Bad credentials' }); return; }
    if (hub.says) { await answer(hub.says[0], { message: '' }, hub.says[1]); return; }
    if (path === '/repos/' + REPO) { await answer(200, { full_name: REPO, private: hub.isPrivate }); return; }
    const small = path === '/repos/' + REPO + '/contents/latest.json', file = small ? hub.board : hub.file;
    if (!small && path !== '/repos/' + REPO + '/contents/progress.json') { await answer(404, { message: 'Not Found' }); return; }
    if (method === 'GET') {
      if (!file) { await answer(404, { message: 'Not Found' }); return; }
      /* In lines of sixty, as it sends them. */
      await answer(200, { type: 'file', encoding: 'base64', size: file.content.length, sha: file.sha, content: file.content.replace(/(.{60})/g, '$1\n') });
      return;
    }
    const body = q.postDataJSON();
    if (file && !body.sha) { await answer(422, { message: 'Invalid request. "sha" wasn\'t supplied.' }); return; }
    if ((file ? file.sha : undefined) !== body.sha) { await answer(409, { message: 'progress.json does not match ' + body.sha }); return; }
    if (small) { hub.board = { sha: 'b' + ++hub.boards, content: body.content }; await answer(200, { content: { sha: hub.board.sha } }); return; }
    hub.put(Buffer.from(body.content, 'base64').toString('utf8'));
    hub.message = body.message;
    await answer(200, { content: { sha: hub.file.sha } });
  });
  return hub;
}
const GAME = 'trainer.html#p=' + PUZZLE;
const idle = page => page.waitForFunction(() => !document.getElementById('bSync').disabled);
/* A browser with nothing in it. */
async function device(t, hub, where = 'trainer.html', options) {
  const page = await visit(t, undefined, options);
  await hub.serve(page);
  await page.goto(site.base + where);
  return page;
}
async function connect(page, { repo = REPO, key = KEY } = {}) {
  await page.evaluate(() => { document.getElementById('record').open = true; });
  await page.fill('#yRepo', repo);
  await page.fill('#yKey', key);
  await page.click('#bJoin');
  await idle(page);
  return page.textContent('#ySay');
}
const syncNow = async page => {
  await page.evaluate(() => { document.getElementById('record').open = true; });
  await page.click('#bSync');
  await idle(page);
};
/* What a phone does when the app is put away and brought back. */
const away = page => page.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new Event('visibilitychange'));
});
const back = page => page.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  document.dispatchEvent(new Event('visibilitychange'));
});
const add = (page, first, more) => page.evaluate(([f, x]) => {
  SudokuGame.add(Object.assign({ p: f.padEnd(81, '0'), level: 'easy', ms: 60000, hints: 0, applied: 0, slips: 0, log: null }, x));
}, [first, more]);
const solved = page => page.evaluate(() => SudokuGame.record().levels.easy.n);
const note = page => page.textContent('#cNote');
const until = async so => { for (let i = 0; i < 80 && !so(); i++) await new Promise(go => setTimeout(go, 100)); assert.ok(so()); };

test('nobody without a key asks GitHub for anything', async t => {
  const hub = github(t), page = await device(t, hub, GAME);
  await write(page, 2, 4);
  await away(page);
  await back(page);
  await page.evaluate(() => { document.getElementById('record').open = true; });
  assert.ok(await page.isVisible('#yForm') && await page.isHidden('#yOn'));
  assert.deepEqual(hub.asked, []);
});

test('a game goes from one device to the other and back, and is finished once', async t => {
  const hub = github(t), phone = await device(t, hub, GAME);
  await write(phone, 2, 4);
  assert.match(await connect(phone), /^Connected\. Synced just now with somebody\/ast-progress\.$/);
  assert.equal(hub.versions.length, 1);
  assert.match(hub.message, /^Sudoku progress, from Chrome$/);
  assert.match(await phone.textContent('#rKeep'), /in this browser and in your own repository/);

  /* The other has nothing on its board worth keeping, so what you were last doing goes on it. */
  const desk = await device(t, hub);
  assert.match(await connect(desk), /^Connected, and 1 unfinished puzzle came with it\./);
  assert.equal((await digits(desk))[2], '4');
  assert.equal((await stored(desk, 'ast:shelf')), null, 'and off the shelf');
  await write(desk, 3, 6);
  await away(desk);
  await idle(desk);
  await phone.waitForTimeout(200);
  assert.equal(hub.boards, 1, 'on the way out only what is new goes');
  assert.ok(hub.board.content.length < 30000);

  await back(phone);
  await idle(phone);
  assert.equal((await digits(phone)).slice(0, 4), '5346');
  assert.match(await note(phone), /Caught up/);
  await solve(phone);
  await phone.waitForFunction(() => SudokuGame.record().recent.length === 1);
  await until(() => Object.keys(hub.read().record.parts).length === 1);

  await back(desk);
  await idle(desk);
  assert.match(await note(desk), /You finished that one on your other device/);
  assert.notEqual((await digits(desk)).slice(0, 4), '5346');
  const n = page => page.evaluate(() => Object.values(SudokuGame.record().levels).reduce((s, l) => s + l.n, 0));
  assert.deepEqual([await n(phone), await n(desk)], [1, 1]);
  await syncNow(phone); await syncNow(desk); await syncNow(phone);
  assert.deepEqual([await n(phone), await n(desk)], [1, 1]);
});

test('a digit put in before the answer comes doesn’t beat an hour played somewhere else', async t => {
  const hub = github(t), phone = await device(t, hub, GAME);
  await write(phone, 2, 4);
  await connect(phone);
  const desk = await device(t, hub);
  await connect(desk);
  await write(desk, 3, 6); await write(desk, 5, 8);
  await syncNow(desk);
  /* The phone is opened again, and the answer takes its time. */
  let let_go; const slow = new Promise(go => { let_go = go; });
  hub.before = () => slow;
  await phone.reload();
  await write(phone, 8, 2);
  hub.before = null; let_go();
  await idle(phone);
  assert.equal((await digits(phone)).slice(0, 9), '534678000');
  await syncNow(phone);
  assert.equal((await digits(phone)).slice(0, 9), '534678000');
});

/* How it is, on the page and off it. */
const likes = page => page.evaluate(() => [document.getElementById('sCoach').value, document.getElementById('sClock').checked, document.getElementById('sAutocheck').checked,
  document.documentElement.dataset.theme, document.body.dataset.tier]);
const set = (page, id, v) => page.evaluate(([i, x]) => { const e = document.getElementById(i); if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);

test('a setting changed on one device is changed on them all, and the last one changed wins', async t => {
  const hub = github(t), one = await device(t, hub, GAME), two = await device(t, hub, GAME);
  await connect(one);
  await connect(two);
  assert.deepEqual(await likes(two), ['full', true, true, 'light', 'advanced']);
  await write(two, 2, 5);
  await set(one, 'sCoach', 'names');
  await set(one, 'sClock', false);
  await set(one, 'sAutocheck', false);
  await one.selectOption('.themepick select', 'dark');
  await one.click('.tierswitch button[data-tier=master]');
  const whole = hub.versions.length, was = hub.boards;
  await away(one);
  await until(() => hub.boards > was);
  assert.equal(hub.versions.length, whole, 'by itself, and not with everything else');
  assert.equal(await two.locator('#sq2.bad').count(), 1, 'a wrong digit is shown while Autocheck is on');
  await back(two);
  await two.waitForFunction(() => document.getElementById('sCoach').value === 'names');
  await idle(two);
  assert.deepEqual(await likes(two), ['names', false, false, 'dark', 'master']);
  assert.equal(await two.locator('#sq2.bad').count(), 0, 'and the board goes by it at once');
  assert.equal((await digits(two))[2], '5');
  /* Back the other way, one thing alone. */
  await set(two, 'sCoach', 'off');
  await syncNow(two);
  await syncNow(one);
  assert.deepEqual(await likes(one), ['off', false, false, 'dark', 'master']);
  await one.reload();
  assert.deepEqual(await likes(one), ['off', false, false, 'dark', 'master'], 'and it stays');
});

test('a tab that was left open doesn’t put its old settings back', async t => {
  const one = await visit(t, 'trainer.html'), two = await one.context().newPage();
  await two.goto(site.base + 'trainer.html');
  await set(one, 'sCoach', 'names');
  await set(two, 'sClock', false);
  assert.deepEqual(Object.entries(await stored(one, 'ast:likes')).map(([k, v]) => k + ' ' + v[0]).sort(), ['clock false', 'coach names']);
});

test('opening a page that is in one tier only isn’t a choice, and the other devices don’t follow it', async t => {
  const hub = github(t), one = await device(t, hub), two = await device(t, hub);
  await connect(one);
  await connect(two);
  await one.click('.tierswitch button[data-tier=master]');
  await syncNow(one);
  await syncNow(two);
  assert.equal((await likes(two))[4], 'master');
  await one.goto(site.base + 'index.html');
  await one.goto(site.base + 'trainer.html');
  await idle(one);
  await syncNow(one);
  assert.equal((await likes(one))[4], 'advanced', 'it is where that page left it, here');
  await syncNow(two);
  assert.equal((await likes(two))[4], 'master');
});

test('a browser that joins takes the settings the others have, whatever it had', async t => {
  const hub = github(t), one = await device(t, hub);
  await set(one, 'sCoach', 'names');
  await connect(one);
  const again = await device(t, hub);
  await set(again, 'sCoach', 'off');
  await set(again, 'sClock', false);
  await connect(again);
  assert.deepEqual((await likes(again)).slice(0, 2), ['names', false], 'and keeps what they have said nothing about');
  await syncNow(one);
  assert.deepEqual((await likes(one)).slice(0, 2), ['names', false]);
  /* A saved copy has them too, and one from before they said when still works. */
  const file = await one.evaluate(() => SudokuKeep.toFile()), other = await visit(t, 'trainer.html');
  await other.evaluate(text => SudokuKeep.fromFile(text), file);
  await other.reload();
  assert.deepEqual((await likes(other)).slice(0, 2), ['names', false]);
  const old = Object.assign(JSON.parse(file), { likes: undefined, settings: { coach: 'off', clock: true }, theme: 'dark', tier: 'master' }), last = await visit(t, 'trainer.html');
  await last.evaluate(text => SudokuKeep.fromFile(text), JSON.stringify(old));
  await last.reload();
  assert.deepEqual(await likes(last), ['off', true, true, 'dark', 'master']);
});

test('two devices at once: the one told to look again does, and both games count', async t => {
  const hub = github(t), [one, two] = [await device(t, hub), await device(t, hub)];
  await connect(one); await connect(two);
  await add(one, '1'); await add(two, '2');
  /* The other gets in between the look and the send. */
  let once = true;
  hub.before = async method => {
    if (method !== 'PUT' || !once) return;
    once = false;
    const v = hub.read();
    v.record = await two.evaluate(r => SudokuGame.thin(SudokuGame.mergeRecord(r, SudokuGame.kept())), v.record);
    hub.put(v);
  };
  await syncNow(one);
  assert.equal(await solved(one), 2);
  await syncNow(two);
  assert.equal(await solved(two), 2);
  assert.equal(hub.versions.length, 3, 'the first, the one that got in, and the two together');
});

test('a browser that was cleared gets everything back, and takes nothing with it', async t => {
  const hub = github(t), one = await device(t, hub, GAME);
  await add(one, '1'); await add(one, '2');
  await write(one, 2, 4);
  await connect(one);
  const again = await device(t, hub);
  assert.equal(await solved(again), 0);
  assert.match(await connect(again), /^Connected, and 2 finished games and 1 unfinished puzzle came with it/);
  assert.equal(await solved(again), 2);
  assert.equal((await digits(again))[2], '4');
  assert.equal(hub.versions.length, 1, 'nothing to send');
});

test('clearing the record clears it everywhere, and a new browser’s own games still count', async t => {
  const hub = github(t), [one, two] = [await device(t, hub), await device(t, hub)];
  await add(one, '1');
  await one.reload();
  await connect(one); await connect(two);
  assert.equal(await solved(two), 1);
  await one.click('#bClearRecord');
  assert.match(await one.textContent('#bClearRecord'), /everywhere/);
  await one.click('#bClearRecord');
  await until(() => hub.read().record.since > 0);
  await syncNow(two);
  assert.deepEqual([await solved(one), await solved(two)], [0, 0]);
  const three = await device(t, hub);
  await add(three, '3');
  await connect(three);
  assert.equal(await solved(three), 1);
  await add(three, '4');
  await syncNow(three);
  assert.equal(await solved(three), 2, 'and not only until the next time');
  await syncNow(one);
  assert.equal(await solved(one), 2);
});

test('a key that won’t do is turned down with the reason, and nothing is kept', async t => {
  const hub = github(t), page = await device(t, hub);
  await add(page, '1');
  const refused = async (why, how) => { assert.match(await connect(page, how), why); assert.equal(await stored(page, 'ast:sync'), null); };
  await refused(/its owner and its name/, { repo: 'sudoku' });
  await refused(/its owner and its name/, { repo: 'somebody/..' });
  await refused(/opens everything you have/, { key: 'ghp' + '_' + 'a'.repeat(36) });
  await refused(/isn’t a whole key/, { key: 'github' + '_pat_abc' });
  assert.deepEqual(hub.asked, [], 'none of those needed asking about');
  await refused(/doesn’t know that key/, { key: KEY + 'x' });
  await refused(/can’t find that repository/, { repo: 'somebody/else' });
  hub.isPrivate = false;
  await refused(/public/);
  hub.isPrivate = true;
  hub.put('{"mine":"a shopping list"}');
  await refused(/left alone/);
  hub.put({ app: 'ast', v: 2, record: {} });
  await refused(/left alone/);
  assert.equal(hub.versions.length, 2, 'and it was');
  hub.file = null;
  hub.says = [403];
  await refused(/can’t write/);
  hub.says = 'down';
  await refused(/couldn’t be reached/);
  hub.says = null;
  assert.match(await connect(page, { repo: 'https://github.com/somebody/ast-progress.git' }), /^Connected/);
  assert.equal(await page.inputValue('#yKey'), '');
});

test('a key that stops working says so on opening, and a new one carries on from there', async t => {
  const hub = github(t), page = await device(t, hub);
  await add(page, '1');
  await connect(page);
  hub.key = KEY + 'NEW';
  await page.reload();
  await page.waitForFunction(() => /stopped syncing/.test(document.getElementById('cNote').textContent));
  await add(page, '2');
  await page.evaluate(() => { document.getElementById('record').open = true; });
  assert.ok(await page.isVisible('#yForm'));
  assert.equal(await page.inputValue('#yRepo'), REPO);
  const before = hub.asked.length;
  await away(page); await back(page);
  await page.waitForTimeout(200);
  assert.equal(hub.asked.length, before, 'it doesn’t go on asking');
  assert.match(await connect(page, { key: hub.key }), /^Connected/);
  assert.equal(Object.values(hub.read().record.parts)[0].levels.easy.n, 2);
});

test('with no network it is quiet, and catches up when there is one', async t => {
  const hub = github(t), page = await device(t, hub, GAME);
  await connect(page);
  hub.says = 'down';
  await page.reload();
  await idle(page);
  await write(page, 2, 4);
  assert.doesNotMatch(await note(page), /sync/i);
  await page.evaluate(() => { document.getElementById('record').open = true; });
  assert.match(await page.textContent('#ySay'), /couldn’t be reached\. Last synced .* catch up by itself/);
  assert.ok(await page.isHidden('#yForm'), 'and nothing asks for the key again');
  hub.says = null;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForFunction(() => /^Synced just now/.test(document.getElementById('ySay').textContent));
  assert.equal(hub.read().games[0].grid[2], 4);
});

test('the key goes to GitHub in one header and nowhere else', async t => {
  const hub = github(t), page = await device(t, hub, GAME);
  await write(page, 2, 4);
  await connect(page);
  const held = await page.evaluate(() => Object.keys(localStorage).filter(k => /github_pat_/.test(localStorage[k])));
  assert.deepEqual(held, ['ast:sync']);
  assert.doesNotMatch(await page.evaluate(() => SudokuKeep.toFile()), /github_pat_|ast-progress/);
  assert.doesNotMatch(JSON.stringify(hub.read()), /github_pat_|ast-progress/);
  assert.doesNotMatch(await page.content(), /github_pat_TEST/);
  hub.headers.forEach(h => assert.ok(!h.referer, 'nor is GitHub told the page'));
  await page.click('#bLeave');
  assert.equal(await stored(page, 'ast:sync'), null);
  assert.match(await page.textContent('#ySay'), /key has gone from this browser/);
  assert.equal((await digits(page))[2], '4');
  const n = hub.asked.length;
  await away(page); await back(page);
  assert.equal(hub.asked.length, n);
});

/* The board is lent to other things, and it isn't a sync's to take back. */
test('a newer copy waits while the board is lent out, and is there when it comes back', async t => {
  const hub = github(t), one = await device(t, hub, GAME);
  await add(one, '7', { p: ANSWER.slice(0, 80) + '0', log: [[0], [5, 0, 1]] });
  await one.reload();
  await write(one, 2, 4);
  await connect(one);
  const two = await device(t, hub);
  await connect(two);
  await write(two, 3, 6);
  await syncNow(two);

  await one.evaluate(() => SudokuPlay.before.startCapture(null));
  const typed = await digits(one);
  await one.evaluate(() => window.dispatchEvent(new Event('online')));
  await one.waitForTimeout(300); await idle(one);
  assert.equal(await digits(one), typed, 'typing one in');
  await one.click('#bCapCancel');
  assert.equal((await digits(one)).slice(0, 4), '5340');
  assert.ok(await one.evaluate(() => SudokuSync.owing()), 'it hasn’t forgotten');
  await syncNow(one);
  assert.equal((await digits(one)).slice(0, 4), '5346');

  await write(two, 5, 8);
  await syncNow(two);
  await one.evaluate(() => { SudokuPlay.before.lookBack(SudokuGame.record().recent[0]); });
  assert.ok(await one.evaluate(() => !!SudokuPlay.before.S.replay));
  await one.evaluate(() => window.dispatchEvent(new Event('online')));
  await one.waitForTimeout(300); await idle(one);
  assert.ok(await one.evaluate(() => !!SudokuPlay.before.S.replay), 'looking back');
  await one.click('#bReplayDone');
  await syncNow(one);
  assert.equal((await digits(one)).slice(0, 6), '534678');

  await write(two, 6, 9);
  await syncNow(two);
  await one.evaluate(() => SudokuPlay.before.startQuiz());
  const asked = await digits(one);
  await one.evaluate(() => window.dispatchEvent(new Event('online')));
  await one.waitForTimeout(300); await idle(one);
  assert.equal(await digits(one), asked, 'a round of Name it');
  await one.evaluate(() => SudokuPlay.before.stopQuiz());
  assert.ok((await stored(one, 'ast:shelf')).concat(await stored(one, 'ast:position')).some(v => v && v.puzzle.p.replace(/\./g, '0') === PUZZLE && v.grid[6] === 9));
});

/* A puzzle somebody came for is what they get, whatever they were doing elsewhere. */
test('what you were last doing gives way to a link, and to anything you have started', async t => {
  const hub = github(t), one = await device(t, hub, GAME);
  await write(one, 2, 4);
  await connect(one);
  const two = await device(t, hub);
  await connect(two);
  await write(two, 3, 6);
  await syncNow(two);
  const other = await two.evaluate(p => SUDOKU_BANK.find(x => x.p.replace(/\./g, '0') !== p).p.replace(/\./g, '0'), PUZZLE);
  const kept = await two.evaluate(() => localStorage['ast:sync']);
  const three = await visit(t, undefined);
  await hub.serve(three);
  await three.context().addInitScript(v => { if (!localStorage['ast:sync']) localStorage['ast:sync'] = v; }, kept);
  await three.goto(site.base + 'trainer.html#p=' + other);
  await three.waitForFunction(() => (JSON.parse(localStorage['ast:shelf'] || '[]')).length === 1);
  await idle(three);
  assert.equal(await digits(three), other);
});

/* Five devices, playing, finishing, throwing away, losing the network, being cleared and getting
   in each other's way in whatever order comes up, with the same scripts the page has. */
test('whatever order it happens in, every game finished is counted once and everybody ends up with the same', async () => {
  const code = ['core', 'techniques', 'master', 'bank', 'import', 'gen', 'game', 'replay', 'keep', 'sync'].map(f =>
    new vm.Script(fs.readFileSync(path.join(__dirname, '../assets/js', f + '.js'), 'utf8'), { filename: f + '.js' }));
  const seed = +process.env.SEED || 1;
  for (let round = 0; round < 4; round++) {
    let s = seed * 100 + round, now = 1.8e12, finished = 0;
    /* Every puzzle there is something of, and when it was last touched. */
    const open = new Map(), liked = {}, tries = [];
    const any = n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 65536) % n; };
    const hub = { n: 0, boards: 0, flaky: 0, big: null, small: null };
    const holds = f => JSON.parse(Buffer.from(f.content, 'base64').toString('utf8'));
    const answer = (status, body) => ({ ok: status < 300, status, headers: { get: () => null }, text: async () => JSON.stringify(body) });
    const fetch = async (url, how) => {
      await new Promise(go => setImmediate(go));
      if (any(100) < hub.flaky) throw new TypeError('network');
      let res;
      if (how.method === 'PUT') {
        const v = JSON.parse(how.body), f = /latest/.test(url) ? 'small' : 'big', was = hub[f];
        if ((v.sha || null) !== (was && was.sha)) res = answer(409, {});
        else { hub[f] = { sha: f + (f === 'big' ? ++hub.n : ++hub.boards), content: v.content }; res = answer(200, { content: { sha: hub[f].sha } }); }
      } else if (!/contents/.test(url)) res = answer(200, { private: true });
      else { const f = /latest/.test(url) ? hub.small : hub.big; res = f ? answer(200, { sha: f.sha, size: 1, content: f.content }) : answer(404, {}); }
      await new Promise(go => setImmediate(go));
      /* Sent and taken, and the word of it lost on the way back. */
      if (any(100) < hub.flaky) throw new TypeError('network');
      return res;
    };
    const made = () => {
      const kept = new Map(), w = {
        localStorage: { getItem: k => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: k => { kept.delete(k); } },
        crypto: { getRandomValues: a => a.map(() => any(256)) }, navigator: { userAgent: 'Chrome', maxTouchPoints: 0 }, location: { hash: '' },
        fetch, AbortController, TextEncoder, TextDecoder, btoa, atob, console, setTimeout: (f, ms) => setTimeout(f, ms / 1000), clearTimeout
      };
      w.window = w;
      vm.createContext(w);
      w.tick = () => (now += 1000);
      vm.runInContext('Date.now = () => tick()', w);
      code.forEach(c => c.runInContext(w));
      const { SudokuKeep: K, SudokuGame: G } = w, at = 'ast:position';
      const d = { w, K, G, board: () => K.revive(G.read(at)) };
      const put = v => G.write(at, v);
      const fresh = p => { const g = w.SudokuCore.parse(p.p); return { puzzle: p, grid: [...g], notes: w.SudokuCore.baseCandidates(g).map(x => [...x]), at: 0 }; };
      const aside = v => { if (K.started(v)) G.write(K.SHELF, [v, ...K.shelf().filter(x => x.puzzle.p !== v.puzzle.p)].slice(0, K.ROOM)); };
      d.off = p => { const v = K.shelf().find(x => x.puzzle.p === p); G.write(K.SHELF, K.shelf().filter(x => x.puzzle.p !== p)); return v; };
      d.take = p => { const was = d.board(); if (was && was.puzzle.p === p.p) return; const v = d.off(p.p); aside(was); put(v || fresh(p)); };
      d.move = () => { const v = d.board(), sol = v && w.SudokuCore.parse(v.puzzle.s); if (!v) return; const i = v.grid.findIndex((x, j) => !x && j >= any(60)); if (i >= 0) { v.grid[i] = sol[i]; v.at = w.tick(); v.ms = (v.ms || 0) + 900; put(v); open.set(v.puzzle.p, v.at); } };
      d.finish = () => { const v = d.board(); if (!K.started(v)) return; G.add({ p: v.puzzle.p, level: 'easy', ms: v.ms, hints: 0, checks: 0, applied: 0, slips: 0, log: null, needs: ['xwing'] }); if (any(2)) G.stopped(G.kept().recent[0], [{ id: 'xwing', secs: 40 }]);
        const how = any(3) ? 'alone' : 'asked'; G.helped(how, ['xwing']); tries.push(how === 'alone' ? 1 : 0); K.drop('g', v.puzzle.p); put(null); finished++; open.delete(v.puzzle.p); };
      /* A setting changed, as play-games.js does it, or in the bar. The last one is what they all come to have. */
      d.like = () => {
        const k = ['autocheck', 'clock', 'coach', 'theme', 'master'][any(5)], now = K.likes()[k];
        if (k === 'theme') { const v = now && now[0] === 'dark' ? 'light' : 'dark'; w.localStorage.setItem('ast:theme', v); liked[k] = v; }
        else if (k === 'master') { const v = !(now && now[0]); w.localStorage.setItem('ast:chose', JSON.stringify({ master: v, at: w.tick() })); w.localStorage.setItem('ast-tier', v ? 'master' : 'advanced'); liked[k] = v; }
        else { const v = K.liked(); v[k] = k === 'coach' ? { full: 'off', off: 'names', names: 'full' }[v[k]] : !v[k]; G.write('ast:settings', v); liked[k] = v[k]; }
        K.likes();
      };
      d.end = () => { const v = d.board(); if (K.started(v)) { K.drop('g', v.puzzle.p); put(null); open.delete(v.puzzle.p); } };
      d.page = { ready() {}, took(got) { if (got.here) put(got.here); else if (got.over || (got.next && !K.started(d.board()))) put(got.next ? d.off(got.next) : null); return true; } };
      K.likes();
      return d;
    };
    const join = async d => { const flaky = hub.flaky; hub.flaky = 0; await d.w.SudokuSync.join(d.page, 'a/b', 'github' + '_pat_' + 'x'.repeat(30)); hub.flaky = flaky; };
    const all = [made(), made(), made(), made(), made()], quiet = p => p.catch(e => { if (!e.code) throw e; });
    for (const d of all) await join(d);
    hub.flaky = 12;
    /* As many as a device has room for, one on the board and six off it. */
    const bank = all[0].w.SUDOKU_BANK.slice(0, 7);
    for (let i = 0; i < 160; i++) {
      const d = all[any(5)], what = any(20), going = [];
      if (!any(6)) d.like();
      if (what < 4) d.take(bank[any(7)]);
      else if (what < 10) { d.move(); if (any(2)) d.w.SudokuSync.dash(d.page); }
      else if (what < 12) d.finish();
      else if (what === 12) d.end();
      else if (what === 13) d.w.SudokuSync.dash(d.page);
      else if (what < 18) going.push(quiet(d.w.SudokuSync.sync(d.page, {})));
      else if (what === 18) going.push(...all.map(x => quiet(x.w.SudokuSync.sync(x.page, {}))));
      else {
        /* Cleared, once what it had was away. */
        const flaky = hub.flaky; hub.flaky = 0;
        await quiet(d.w.SudokuSync.sync(d.page, {}));
        await d.w.SudokuSync.sync(d.page, {});
        hub.flaky = flaky;
        const other = all[all.indexOf(d)] = made();
        await join(other);
      }
      if (any(3)) await Promise.all(going);
    }
    hub.flaky = 0;
    for (let i = 0; i < 3; i++) for (const d of all) { await quiet(d.w.SudokuSync.sync(d.page, {})); }
    const sent = hub.n;
    for (const d of all) await d.w.SudokuSync.sync(d.page, {});
    const where = 'SEED=' + seed + ' round ' + round;
    assert.equal(hub.n, sent, where + ': with nothing new, nothing is sent');
    const file = holds(hub.big);
    assert.deepEqual(file.games.map(g => [g.puzzle.p, g.at]), [...open].sort((a, b) => b[1] - a[1]), where + ': every unfinished one is there, as it was last left');
    all.forEach((d, i) => {
      assert.equal(d.G.record().levels.easy.n, finished, where + ': device ' + i + ' counts every one');
      assert.equal(JSON.stringify(d.G.kept().recent), JSON.stringify(all[0].G.kept().recent), where);
      assert.equal(d.G.kept().past.length, finished, where + ': device ' + i + ' has a line for each');
      assert.equal(JSON.stringify(d.G.kept().past), JSON.stringify(all[0].G.kept().past), where);
      assert.equal((d.G.kept().tries.xwing || []).map(n => n % 2).join(), tries.slice(-10).join(), where + ': device ' + i + ' knows how the last ten went');
      const has2 = Object.assign({}, d.K.liked(), { theme: d.w.localStorage.getItem('ast:theme'), master: d.w.localStorage.getItem('ast-tier') === 'master' });
      Object.keys(liked).forEach(k => assert.equal(has2[k], liked[k], where + ': device ' + i + ' has ' + k + ' as it was last set'));
      /* What it has, on the board or off it, is as far as anybody got. */
      const has = [d.board()].filter(d.K.started).concat(d.K.shelf()), far = x => x.grid.filter(Boolean).length;
      file.games.forEach(g => {
        const x = has.find(y => y.puzzle.p === g.puzzle.p);
        assert.ok(x && x.at === g.at && far(x) === far(g), where + ': device ' + i + ' has each unfinished one as it was left');
      });
      assert.ok(has.every(x => file.games.some(g => g.puzzle.p === x.puzzle.p)), where + ': and none that is over');
    });
    /* More than any one of them has room for, and the one that is closed in a hurry doesn't know of them all. */
    const more = all[0].w.SUDOKU_BANK.slice(20, 32), [a, b] = all;
    for (const [d, some] of [[a, more.slice(0, 6)], [b, more.slice(6)]]) {
      for (const p of some) { d.take(p); d.move(); }
      await d.w.SudokuSync.sync(d.page, {});
    }
    b.move();
    const before = hub.n, went = hub.boards;
    b.w.SudokuSync.dash(b.page);
    await new Promise(go => setTimeout(go, 30));
    assert.deepEqual([hub.n, hub.boards], [before, went + 1], where + ': only what is new, on the way out');
    await a.w.SudokuSync.sync(a.page, {});
    const all12 = holds(hub.big).games, now12 = all12.map(g => g.puzzle.p);
    assert.equal(all12[0].at, b.board().at, where + ': and the next to look has it');
    /* Finished, and closed before it could go the long way. */
    b.finish();
    b.w.SudokuSync.dash(b.page);
    await new Promise(go => setTimeout(go, 30));
    await a.w.SudokuSync.sync(a.page, {});
    assert.equal(a.G.record().levels.easy.n, finished, where + ': and one just finished is counted');
    assert.equal(a.G.kept().past.slice(-1)[0], b.G.kept().past.slice(-1)[0], where + ': and its line is whole');
    assert.equal(more.filter(p => !now12.includes(p.p)).length, 0, where + ': and none of the others lost by it');
  }
});

/* As you play, a few KB at a time. */
test('what is new goes every twenty seconds as you play, by itself, and not when nothing is', async t => {
  const hub = github(t), page = await visit(t, undefined);
  await hub.serve(page);
  await page.clock.install();
  await page.goto(site.base + GAME);
  await connect(page);
  const asked = hub.asked.length;
  await page.clock.runFor(65000);
  assert.equal(hub.asked.length, asked, 'nothing new');
  await write(page, 2, 4);
  await page.clock.runFor(21000);
  await until(() => hub.boards === 1);
  assert.deepEqual(hub.asked.slice(asked), ['PUT /repos/' + REPO + '/contents/latest.json']);
  await page.clock.runFor(65000);
  assert.equal(hub.boards, 1, 'the clock going round isn’t news');
  /* Turned down, it goes the long way, and says so to nobody. */
  await write(page, 3, 6);
  hub.board = { sha: 'other', content: hub.board.content };
  await page.clock.runFor(21000);
  await until(() => hub.versions.length === 2);
  assert.equal(hub.read().games[0].grid[3], 6);
  /* No network, and then there is. */
  await write(page, 5, 8);
  hub.says = 'down';
  await page.clock.runFor(21000);
  hub.says = null;
  await page.clock.runFor(21000);
  await until(() => hub.boards === 2);
});

/* The part a browser has was one of sixty, and after that the count stood still. */
test('somebody who clears their browser every day is still counted after a year of it', async t => {
  const page = await visit(t, 'trainer.html');
  const [n, size, again, ms] = await page.evaluate(() => {
    const G = SudokuGame, day = i => { const d = new Date(2026, 11, 1 + i, 12); return G.keyOf(d); };
    let all = G.tidyRecord({});
    for (let i = 0; i < 400; i++) {
      const name = String(i).padStart(10, 'a');
      all = G.mergeRecord(all, { v: 2, since: 0, parts: { [name]: { levels: { easy: { n: 1, clean: 1, timed: 1, ms: 200000, best: 200000 } }, help: { xwing: { asked: 1 } } } },
        days: [day(i)], prints: { [day(i)]: { s: 'A'.repeat(81), level: 'easy', ms: 200000, at: 1e12 + i } } });
    }
    const thin = G.thin(all), t = performance.now();
    localStorage['ast:record'] = JSON.stringify(thin);
    const n = G.record().levels.easy.n;
    return [n, JSON.stringify(thin).length, JSON.stringify(G.tidyRecord(thin)) === JSON.stringify(all), performance.now() - t];
  });
  assert.equal(n, 400);
  assert.ok(again, 'and what is left out of storage comes back');
  assert.ok(size < 150000, size + ' letters');
  assert.ok(ms < 1000, ms + 'ms');
});
