/* The mistakes a static site with no build makes, found without opening a browser. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync, execFile } = require('child_process');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const git = (...args) => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const PAGES = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
const listed = text => [...text.split('PRECACHE = [')[1].split('];')[0].matchAll(/^\s*'\.\/(.+?)'/gm)].map(m => m[1]);
const version = text => /const VERSION = '(v\d+)'/.exec(text)[1];

test('VERSION goes up when a file that is kept offline changes', t => {
  const base = process.env.BASE || 'origin/main';
  let was;
  try { was = git('show', base + ':sw.js'); } catch (e) { t.skip('nothing to compare with at ' + base); return; }
  const now = read('sw.js'), kept = new Set(listed(now));
  const changed = git('diff', '--name-only', base).split('\n').filter(f => kept.has(f));
  if (!changed.length && listed(was).join() === listed(now).join()) return;
  assert.ok(Number(version(now).slice(1)) > Number(version(was).slice(1)),
    `sw.js still says ${version(now)}, so nobody who has been here before will see the change to ${changed.join(', ') || 'the list'}`);
});

test('everything the pages use is kept offline, and everything kept exists', () => {
  const kept = listed(read('sw.js'));
  assert.equal(new Set(kept).size, kept.length, 'a file is listed twice');
  kept.forEach(f => assert.ok(fs.existsSync(path.join(ROOT, f)), f + ' is listed but isn’t there'));
  const want = new Set(PAGES);
  fs.readdirSync(path.join(ROOT, 'assets/js')).forEach(f => want.add('assets/js/' + f));
  PAGES.forEach(p => [...read(p).matchAll(/(?:src|href)="((?:assets\/|manifest)[^"#?]+)"/g)].forEach(m => want.add(m[1])));
  [...read('assets/css/fonts.css').matchAll(/url\(\.\.\/(.+?)\)/g)].forEach(m => want.add('assets/' + m[1]));
  assert.deepEqual([...want].filter(f => !kept.includes(f)), []);
});

test('every page has the same policy but for the one address the Play page may ask, and nothing in it that the policy blocks', () => {
  const policy = p => /Content-Security-Policy" content="([^"]+)"/.exec(read(p))[1];
  const usual = policy('index.html');
  assert.match(usual, /default-src 'none'; script-src 'self';/);
  /* The Play page keeps your record in a repository of yours, if you ask it to. That is the one
     address off the site that anything here may ask, and that page is the only one that may. */
  const github = usual.replace("connect-src 'self';", "connect-src 'self' https://api.github.com;");
  assert.notEqual(github, usual);
  PAGES.forEach(p => {
    assert.equal(policy(p), p === 'trainer.html' ? github : usual, p);
    assert.doesNotMatch(read(p), /<script(?![^>]*\ssrc=)[^>]*>/, p + ' has a script in the page');
    assert.doesNotMatch(read(p), /<[^>]+\son[a-z]+=/i, p + ' has a handler in a tag');
  });
});

test('a link to any page has a title, a line and a picture to show', () => {
  const png = fs.readFileSync(path.join(ROOT, 'assets/icons/card.png'));
  const size = [png.readUInt32BE(16), png.readUInt32BE(20)].join('x'), titles = new Set();
  PAGES.forEach(p => {
    const says = name => (new RegExp('<meta (?:property|name)="' + name + '" content="([^"]+)">').exec(read(p)) || [])[1];
    assert.equal(says('og:image'), 'https://kvalnir.github.io/ast/assets/icons/card.png', p);
    assert.equal(says('og:image:width') + 'x' + says('og:image:height'), size, p);
    assert.equal(says('twitter:card'), 'summary_large_image', p);
    assert.equal(says('og:description'), says('description'), p);
    titles.add(says('og:title'));
  });
  assert.equal(titles.size, PAGES.length, 'two pages have one title');
});

test('no two functions in a script have one name', () => {
  fs.readdirSync(path.join(ROOT, 'assets/js')).forEach(f => {
    const names = [...read('assets/js/' + f).matchAll(/^  (?:async )?(?:function|const|let) (\w+)/gm)].map(m => m[1]);
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], f);
  });
});

const PARTS = fs.readdirSync(path.join(ROOT, 'assets/js')).filter(f => /^play-/.test(f)).map(f => f.slice(0, -3));

/* Two functions with one name in one script isn't an error: the second quietly wins, and
   it was how Undo came to have nothing to go back to. Between the parts of the Play page
   the page itself says so; this is within one. */
test('no script has two functions with one name', () => {
  fs.readdirSync(path.join(ROOT, 'assets/js')).forEach(f => {
    const names = [...read('assets/js/' + f).matchAll(/^(?:  )?(?:async )?function\*? (\w+)/gm)].map(m => m[1]);
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], f);
  });
});

test('every element a script asks for is on its page', () => {
  [['trainer', ...PARTS], ['check']].forEach(names => {
    const [name] = names;
    const page = read(name + '.html'), ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    const asked = new Set([...names.map(n => read('assets/js/' + n + '.js')).join('').matchAll(/\$\('(\w+)'\)/g)].map(m => m[1]));
    assert.deepEqual([...asked].filter(id => !ids.has(id) && !/^sq\d*$/.test(id)), [], name);
  });
});

test('every colour is set in both themes', () => {
  const css = read('assets/css/site.css');
  const tokens = at => {
    const body = css.slice(css.indexOf('{', css.indexOf(at)) + 1);
    return new Map([...body.slice(0, body.indexOf('}')).matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)].map(m => [m[1], m[2]]));
  };
  const light = tokens('\n:root{'), dark = tokens('\n:root[data-theme="dark"]{');
  assert.ok(dark.size > 20);
  const colour = v => /^(#|rgba?\(|hsla?\()/.test(v.trim());
  assert.deepEqual([...dark.keys()].filter(k => !light.has(k)), [], 'only in dark');
  /* The board is paper in both, so what is drawn on it is one ink. */
  const drawn = /^--(amber|red|link-\d)$/;
  assert.deepEqual([...light].filter(([k, v]) => colour(v) && !dark.has(k) && !drawn.test(k)).map(x => x[0]), [], 'only in light');
  /* scan.js knows a hint on this site's own board by the colour of its squares. */
  const hinted = [...read('assets/js/scan.js').match(/HINTED = (\[\[.*?\]\]);/)[1].matchAll(/(\d+), (\d+), (\d+)/g)]
    .map(m => '#' + m.slice(1).map(v => (+v).toString(16).padStart(2, '0')).join('').toUpperCase());
  assert.deepEqual(hinted, [light, dark].map(t => t.get('--b-pat').trim().toUpperCase()));
});

/* icons.py has no way to read prints.js, so it repeats the inks and the box it drew. */
test('the app’s icon is a box of a real print, in a print’s own inks', () => {
  global.window = global;
  ['core', 'bank', 'replay', 'prints'].forEach(f => require(path.join(ROOT, 'assets/js', f + '.js')));
  const inks = global.SudokuPrints.INK.night.challenging, C = global.SudokuCore, p = global.SUDOKU_BANK[6].p;
  const [ground, ...shapes] = [...read('assets/icons/icon.svg').matchAll(/fill="(#\w+)"/g)].map(m => m[1]);
  const given = C.parse(p), answer = C.solve(given, 1)[0], box = C.BOXES[4];
  assert.deepEqual(shapes.map(c => inks.indexOf(c)), box.map(i => answer[i]));
  const mark = [...read('tools/icons.py').match(/MARK = \[([\s\S]*?)\]/)[1].matchAll(/\((\d), (\w+)\)/g)];
  assert.deepEqual(mark.map(m => m[2] === 'None'), box.map(i => given[i] > 0), 'a square for each printed digit');
  assert.ok(read('assets/css/site.css').includes('[data-mat="advanced"]){--mat:' + ground), 'on the board’s own navy');
});

test('the six generated pages, the signs, the figures and the icons are what their generators write', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ast-pages-'));
  try {
    fs.cpSync(path.join(ROOT, 'tools'), path.join(dir, 'tools'), { recursive: true });
    ['js', 'css'].forEach(d => fs.mkdirSync(path.join(dir, 'assets', d), { recursive: true }));
    const run = script => new Promise((done, fail) =>
      execFile('python3', [script + '.py'], { cwd: path.join(dir, 'tools') }, (e, out, err) => (e ? fail(new Error(script + ': ' + err)) : done())));
    const same = f => assert.ok(fs.readFileSync(path.join(dir, f), 'utf8') === read(f), f + ' was edited by hand, or its generator was changed and not run');
    const pages = { build: 'index', cheatsheet: 'cheatsheet', gallery: 'gallery', master_build: 'master', master_cheatsheet: 'master-cheatsheet', master_gallery: 'master-gallery' };
    await Promise.all(Object.keys(pages).concat('signs').map(run));
    Object.values(pages).map(p => p + '.html').concat('assets/js/signs.js', 'assets/js/figures.js', 'assets/js/figures-master.js', 'assets/css/marks.css').forEach(same);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
