/* Two browsers and the real server from sync/. Requests to https://sync.test are
   handed to it by the test, which stands in for the reverse proxy. */
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const { ROOT, start, visit, site, PUZZLE, ANSWER, digits, write } = require('./helper');

let server, dir, at, seen = [];
start(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ast-sync-'));
  const port = 20000 + Math.floor(Math.random() * 9000);
  at = 'http://127.0.0.1:' + port;
  server = spawn('python3', [path.join(ROOT, 'sync/server.py')], {
    env: Object.assign({}, process.env, { DATA: dir, PORT: port, ORIGINS: site.base.slice(0, -1), BOXES: '3', LIMIT: '500000' }), stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise(ready => server.stdout.once('data', ready));
});
after(() => {
  if (server) server.kill();
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

async function device(t, where = 'trainer.html') {
  const page = await visit(t);
  await page.route('https://sync.test/**', async r => {
    const q = r.request(), url = new URL(q.url());
    const answer = await fetch(at + url.pathname + url.search, { method: q.method(), headers: { Origin: site.base.slice(0, -1) }, body: q.postDataBuffer() || undefined });
    seen.push({ method: q.method(), status: answer.status, body: q.postDataBuffer() });
    await r.fulfill({ status: answer.status, headers: Object.fromEntries(answer.headers), body: Buffer.from(await answer.arrayBuffer()) });
  });
  await page.goto(site.base + where);
  await page.evaluate(() => { document.getElementById('record').open = true; });
  return page;
}
async function connect(page, to) {
  await page.fill('#yAt', to);
  await page.click('#bSync');
  await page.waitForFunction(() => { const s = SudokuSync.status(); return s && s.joined; });
}
const match = page => page.evaluate(() => SudokuSync.now());
const link = page => page.evaluate(() => SudokuSync.status().link);

test('a puzzle left on one device is carried on with on another', async t => {
  const desk = await device(t, 'trainer.html#p=' + PUZZLE);
  await write(desk, 2, ANSWER[2]);
  await connect(desk, 'sync.test');
  const sent = seen.find(x => x.method === 'PUT').body;
  assert.ok(!sent.includes('record') && !sent.includes(PUZZLE.slice(0, 9)), 'what is sent can’t be read');

  const phone = await device(t, 'trainer.html' + new URL(await link(desk)).hash);
  assert.equal(await phone.evaluate(() => localStorage.getItem('ast:sync')), null, 'a link alone joins nothing');
  assert.equal(new URL(phone.url()).hash, '', 'and doesn’t stay in the address');
  await phone.click('#bSync');
  await phone.click('.pwabar .tbtn');
  assert.equal((await digits(phone))[2], ANSWER[2]);

  await write(phone, 3, ANSWER[3]);
  await match(phone);
  await match(desk);
  assert.equal((await digits(desk))[3], '0', 'the board in front of you is not swapped');
  await desk.click('.pwabar .tbtn');
  assert.equal((await digits(desk))[3], ANSWER[3], 'until you say so');

  /* The clock is part of the game, so while it runs there is always something new. */
  await desk.waitForTimeout(800);            // a press that has only just started the clock doesn't stop it
  for (const page of [desk, phone]) {
    await page.click('#bPause');
    assert.match(await page.getAttribute('#bPause', 'aria-label'), /Carry on$/);
  }
  await match(desk); await match(phone); await match(desk); await match(phone);
  const from = seen.length;
  await match(desk); await match(phone);
  assert.deepEqual(seen.slice(from).map(x => x.method + x.status), ['GET204', 'GET204'], 'and then it goes quiet');
});

test('two records become one, both ways, and at the same moment', async t => {
  const add = (page, first, n) => page.evaluate(([f, k]) => {
    for (let i = 0; i < k; i++) SudokuGame.add({ p: (f + (i + 1)).padEnd(81, '0'), level: 'easy', ms: 60000, hints: 0, applied: 0, slips: 0, log: null });
  }, [first, n]);
  const count = page => page.evaluate(() => Object.values(SudokuGame.record().levels).reduce((n, l) => n + l.n, 0));
  const a = await device(t), b = await device(t);
  await add(a, '1', 3);
  await b.evaluate(() => SudokuGame.clear());
  await add(b, '2', 2);
  await connect(a, 'sync.test');
  await connect(b, await link(a));
  await match(a);
  assert.deepEqual([await count(a), await count(b)], [5, 5], 'an old clearing on one doesn’t empty the other');
  await add(a, '3', 1); await add(b, '4', 1);
  await Promise.all([match(a), match(b)]);
  await match(a); await match(b);
  assert.deepEqual([await count(a), await count(b)], [7, 7]);
  await a.evaluate(() => SudokuGame.clear());
  await match(a); await match(b);
  assert.deepEqual([await count(a), await count(b)], [0, 0], 'clearing one clears both');
});

test('what the server takes, and from whom', async () => {
  const box = at + '/v1/' + 'f'.repeat(64), Origin = site.base.slice(0, -1);
  const put = (url, body, headers = { Origin }) => fetch(url, { method: 'PUT', body, headers });
  assert.equal((await fetch(box)).status, 404);
  assert.equal((await put(box, 'x', { Origin: 'https://example.com' })).status, 403);
  const first = await put(box, 'one'), version = first.headers.get('sync-version');
  assert.equal(first.status, 200);
  assert.equal((await put(box, 'two')).status, 409, 'from someone who hasn’t seen the last');
  assert.equal((await fetch(box + '?have=' + version)).status, 204);
  assert.equal((await put(box + '?after=' + version, 'two')).status, 200);
  assert.equal(await (await fetch(box)).text(), 'two');
  assert.equal((await put(box, Buffer.alloc(500001))).status, 413);
  assert.equal((await put(at + '/v1/nope', 'x')).status, 404);
  const ask = await fetch(box, { method: 'OPTIONS', headers: { Origin, 'Access-Control-Request-Private-Network': 'true' } });
  assert.equal(ask.headers.get('access-control-allow-origin'), Origin);
  assert.equal(ask.headers.get('access-control-allow-private-network'), 'true');
});
