/* What the browser tests share: the site on a local port, a browser, and a way to
   open a page that fails the test if the page throws or its policy blocks something. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { before, after } = require('node:test');
const assert = require('node:assert/strict');
const playwright = require('playwright');

/* Chromium, unless BROWSER says webkit, which is the engine every browser on an iPhone is. */
const engine = playwright[process.env.BROWSER || 'chromium'];

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

function serve(root) {
  return new Promise(ready => {
    const server = http.createServer((req, res) => {
      const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
      fs.readFile(file, (err, body) => {
        if (err) { res.writeHead(404); res.end('Not found'); return; }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain', 'Cache-Control': 'no-cache' });
        res.end(body);
      });
    }).listen(0, () => ready({
      base: 'http://localhost:' + server.address().port + '/',
      close: () => { server.close(); server.closeAllConnections(); }
    }));
  });
}

const site = {};
let browser;
/* Call once at the top of a file that needs a browser. `more` is anything else
   to have ready, once the site has an address. */
function start(more) {
  before(async () => {
    Object.assign(site, await serve(ROOT));
    browser = await engine.launch();
    if (more) await more();
  });
  after(async () => {
    if (browser) await browser.close();
    if (site.close) site.close();
  });
}

const DESK = { viewport: { width: 1280, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };

/* A page in a browser of its own, closed when the test ends. */
async function visit(t, where, options) {
  const { theme, ...rest } = Object.assign({}, DESK, options);
  const context = await browser.newContext(Object.assign({ serviceWorkers: 'block', reducedMotion: 'reduce', acceptDownloads: true }, rest));
  if (theme) await context.addInitScript(v => { try { localStorage['ast:theme'] = v; } catch (e) { /* not this page */ } }, theme);
  const page = await context.newPage(), wrong = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => wrong.push(e.message));
  page.on('console', m => { if (/Content Security Policy|Refused to/.test(m.text())) wrong.push(m.text()); });
  t.after(async () => {
    await context.close();
    assert.deepEqual(wrong, [], 'the page threw, or its policy blocked something');
  });
  if (where !== undefined) await page.goto(site.base + where);
  return page;
}

/* One known puzzle, and its answer. */
const PUZZLE = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
const ANSWER = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';

const digits = page => page.$$eval('#board .sq', all => all.map(q => q.querySelector('.val').textContent || '0').join(''));
const stored = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
async function write(page, square, digit) {
  await page.keyboard.press('Escape');
  await page.click('#sq' + square);
  await page.keyboard.press(String(digit));
  await page.keyboard.press('Escape');
}
/* Every empty square but `leave` of them, filled in right. */
async function solve(page, leave = 0) {
  const open = [...await digits(page)].map((v, i) => (v === ANSWER[i] ? -1 : i)).filter(i => i >= 0);
  for (const i of open.slice(0, open.length - leave)) {
    if ((await digits(page))[i] !== ANSWER[i]) await write(page, i, ANSWER[i]);
  }
}

module.exports = { engine, ROOT, DESK, PHONE, PUZZLE, ANSWER, serve, start, visit, site, digits, stored, write, solve, browser: () => browser };
