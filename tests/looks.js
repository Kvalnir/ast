/* Every page as it was and as it is, side by side: what a change did to the look of the
   site, and above all what it did where nobody was looking.

     node looks.js                 what is here against what is published (origin/main)
     node looks.js HEAD~3          against any other commit
     node looks.js HEAD board      only the scenes with "board" in the name
     BROWSER=webkit node looks.js  in Safari's engine, where there is one

   Both versions are drawn now, by the same browser, so there are no pictures to keep, to
   go out of date or to differ because another machine drew them. What differs is listed
   here and put in looks/index.html, before and after with the differences marked. A list
   with only what you meant to change on it is what you are after: it says 1 at the end if
   anything differs, and 0 if nothing does. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const { ROOT, PHONE, PUZZLE, ANSWER, serve, engine } = require('./helper');

const REF = process.argv[2] || 'origin/main', ONLY = process.argv[3] || '';
const OUT = path.join(__dirname, 'looks');
const SIZES = {
  desk: { viewport: { width: 1280, height: 900 } },
  phone: { ...PHONE, viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 },
  side: { ...PHONE, viewport: { width: 750, height: 381 }, deviceScaleFactor: 2 }
};
/* A puzzle with something of everything on it, and one with a chain in it. */
const GAME = 'trainer.html#p=' + PUZZLE, HARD = 'trainer.html#p=100007090030020008009600500005300900010080002600004000300000010040000007007000300';

const click = sel => p => p.click(sel);
const keys = (...all) => async p => { for (const k of all) await p.keyboard.press(k); };
const then = (...all) => async p => { for (const f of all) await f(p); };
const hint = n => async p => { for (let k = 0; k < n; k++) await p.click('#bMore'); };
const solved = async p => {
  const at = await p.$$eval('#board .sq', all => all.map(q => { const r = q.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  for (let i = 0; i < 81; i++) {
    /* Autoclear may have filled it, and the same digit again would take it out. */
    if (await p.evaluate(n => document.getElementById('sq' + n).querySelector('.val').textContent, i)) continue;
    await p.mouse.click(...at[i]);
    await keys(ANSWER[i], 'Escape')(p);
  }
  await p.waitForSelector('#finish:not([hidden])');
  await p.evaluate(() => window.scrollTo(0, 0));
};

/* A name, an address, the sizes, and what to do before the picture is taken. The whole
   page is in it, unless `one` says only what is on the screen. */
const views = file => [...fs.readFileSync(path.join(ROOT, file), 'utf8').matchAll(/<section class="view[^"]*" id="([^"]+)"/g)].map(m => m[1]);
const SCENES = [];
const scene = (name, url, sizes, go, one) => SCENES.push({ name, url, sizes: sizes.split(' '), go, one });
for (const file of ['index', 'master', 'gallery', 'master-gallery', 'cheatsheet', 'master-cheatsheet']) {
  views(file + '.html').forEach((id, k) => scene(file + ' ' + id, file + '.html#' + id, k < 2 ? 'desk phone' : k % 2 ? 'desk' : 'phone'));
}
scene('board as dealt', GAME, 'desk phone side');
scene('board, a square selected', GAME, 'desk phone', click('#sq40'), true);
scene('board, a digit lit', GAME, 'desk phone', keys('5'), true);
scene('board, a pair highlighted and a slip', GAME, 'desk phone', then(click('#sq2'), keys('1', 'Escape'), click('#bHi'), click('#sq10'), click('#padMark button:nth-child(2)')), true);
scene('board, a hint', HARD, 'desk phone', hint(5));
scene('board solved', GAME, 'desk phone side', solved);
scene('board solved, the digits', GAME, 'phone', then(solved, click('#bDigits')), true);
scene('board, looking back', GAME, 'desk phone', then(solved, click('#bLookBack')), true);
scene('new game', GAME, 'desk phone', click('#bNew'), true);
scene('day by day', GAME, 'desk phone side', then(solved, p => p.evaluate(() => window.SudokuDays.open())), true);
scene('settings and record', GAME, 'desk phone', then(solved, p => p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }))));
scene('check', 'check.html', 'desk phone');
scene('check, a pattern', 'check.html', 'desk phone', then(click('#sq0'), keys('1', '2', 'Escape'), click('#sq1'), keys('1', '2', 'Escape')));
scene('practise, answered', 'gallery.html#x-wing', 'desk phone', click('.view:not([hidden]) [data-say=yes]'), true);

/* The same puzzle, the same figures and the same day, every time. */
const still = () => {
  let s = 7;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
};
async function shoot(browser, base, s, size, theme, used) {
  const context = await browser.newContext(Object.assign({ serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: theme, locale: 'en-GB', timezoneId: 'UTC' }, SIZES[size]));
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    await page.clock.setFixedTime(new Date('2026-12-17T14:00:00Z'));
    await page.addInitScript(still);
    if (used) page.on('request', r => used.add(decodeURIComponent(new URL(r.url()).pathname)));
    await page.goto(base + s.url);
    await page.evaluate(() => document.fonts.ready);
    if (s.go) await s.go(page);
    await page.mouse.move(0, 0);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    return await page.screenshot({ fullPage: !s.one, animations: 'disabled', caret: 'hide' });
  } catch (e) {
    return 'couldn’t be drawn: ' + e.message.split('\n')[0];
  } finally { await context.close(); }
}

/* In the browser, which can read a PNG and needs nothing installed. A pixel counts as
   different past a step of colour nobody could see, so that it is what a person would
   call a change. The picture that comes back is the new one, faint, with those in red. */
const compare = ([a, b]) => (async () => {
  const load = async src => { const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode(); return i; };
  const A = await load(a), B = await load(b), w = Math.max(A.width, B.width), h = Math.max(A.height, B.height);
  const read = img => { const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0); return c.getImageData(0, 0, w, h); };
  const x = read(A), y = read(B), p = x.data, q = y.data;
  let n = 0, top = h, foot = 0, left = w, right = 0;
  for (let i = 0; i < p.length; i += 4) {
    const off = Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) + Math.abs(p[i + 3] - q[i + 3]);
    if (off > 24) {
      const at = i / 4, r = Math.floor(at / w), c = at % w;
      n++; top = Math.min(top, r); foot = Math.max(foot, r); left = Math.min(left, c); right = Math.max(right, c);
      q[i] = 225; q[i + 1] = 30; q[i + 2] = 30;
    } else { for (let k = 0; k < 3; k++) q[i + k] = 200 + q[i + k] * 0.2; }
    q[i + 3] = 255;
  }
  /* A few pixels are the edge of a curve drawn on another day. */
  if (n < 20 && A.width === B.width && A.height === B.height) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').putImageData(y, 0, 0);
  return { n, box: n ? [left, top, right, foot] : null, was: [A.width, A.height], now: [B.width, B.height], part: n / (w * h), shot: c.toDataURL('image/png').split(',')[1] };
})();

(async () => {
  const old = fs.mkdtempSync(path.join(os.tmpdir(), 'ast-was-'));
  execFileSync('tar', ['-x', '-C', old], { input: execFileSync('git', ['archive', REF], { cwd: ROOT, maxBuffer: 1 << 29 }) });
  const [was, now] = await Promise.all([serve(old), serve(ROOT)]), jobs = [], out = [];
  const read = (root, f) => { try { return fs.readFileSync(path.join(root, f)); } catch (e) { return Buffer.from('none'); } };
  const same = f => read(old, f).equals(read(ROOT, f));
  for (const s of SCENES) for (const size of s.sizes) for (const theme of ['light', 'dark']) {
    const name = `${s.name} (${size}, ${theme})`;
    if (name.includes(ONLY)) jobs.push({ s, size, theme, name });
  }
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, async () => {
    const browser = await engine.launch(), judge = await browser.newPage();
    while (next < jobs.length) {
      const j = jobs[next++], used = new Set(), b = await shoot(browser, now.base, j.s, j.size, j.theme, used);
      if (typeof b === 'string') { out.push({ name: j.name, bad: true, say: b }); continue; }
      /* Nothing it is made of has changed, so nor has it. */
      if ([...used].every(same)) continue;
      const a = await shoot(browser, was.base, j.s, j.size, j.theme);
      if (typeof a === 'string') { out.push({ name: j.name, say: 'new: the other one ' + a, b }); continue; }
      if (a.equals(b)) continue;
      const d = await judge.evaluate(compare, [a.toString('base64'), b.toString('base64')]);
      if (d) {
        const size = d.was.join() === d.now.join() ? '' : `, and it was ${d.was.join(' by ')} and is ${d.now.join(' by ')}`;
        out.push({ name: j.name, say: `${d.n} pixels, ${(d.part * 100).toFixed(1)}% of it${size}`, a, b, d: Buffer.from(d.shot, 'base64') });
      }
    }
    await browser.close();
  }));
  was.close(); now.close();
  fs.rmSync(old, { recursive: true, force: true });
  fs.rmSync(OUT, { recursive: true, force: true });
  out.sort((x, y) => jobs.findIndex(j => j.name === x.name) - jobs.findIndex(j => j.name === y.name));
  out.forEach(o => console.log((o.bad ? 'FAILED  ' : 'differs  ') + o.name + ': ' + o.say));
  if (out.length) {
    fs.mkdirSync(OUT, { recursive: true });
    const put = (o, k, i) => { if (!o[k]) return ''; const f = `${i}-${k}.png`; fs.writeFileSync(path.join(OUT, f), o[k]); return `<a href="${f}"><img src="${f}" loading="lazy"></a>`; };
    fs.writeFileSync(path.join(OUT, 'index.html'), '<!DOCTYPE html><meta charset="utf-8"><title>What changed</title><style>body{font:15px system-ui;margin:20px}div{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;align-items:start}img{width:100%;border:1px solid #ccc}h2{font-size:16px}</style>' +
      `<h1>Against ${REF}: before, after, and what differs</h1>` + out.map((o, i) => `<h2>${o.name}: ${o.say.replace(/</g, '&lt;')}</h2><div>${put(o, 'a', i) || '<span></span>'}${put(o, 'b', i)}${put(o, 'd', i)}</div>`).join(''));
  }
  console.log(`${jobs.length} pictures, ${out.length ? out.length + ' differ from ' + REF + ': looks/index.html' : 'all as they were in ' + REF}`);
  process.exitCode = out.length ? 1 : 0;
})();
