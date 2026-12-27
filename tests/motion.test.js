/* What moves. Every other file here opens its pages with motion turned off, which is how
   the pages went months without turning into one another and nothing said so. These have
   it on. README, *Motion*. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { ROOT, DESK, PHONE, PUZZLE, start, visit, site } = require('./helper');
start();

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const scripts = fs.readdirSync(path.join(ROOT, 'assets/js')).filter(f => f.endsWith('.js')).map(f => 'assets/js/' + f);
const moving = (t, where, size) => visit(t, where, Object.assign({}, size, { reducedMotion: 'no-preference' }));
const settle = page => page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running') && !document.querySelector('[data-fx]:not([data-fx="hold"],[data-fx="draw"])'));

/* What is playing just after a press, by the name of its keyframes and what it is on. */
async function plays(page, press) {
  await settle(page);
  await page.evaluate(press);
  await page.evaluate(() => new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))));
  return page.evaluate(() => [...new Set(document.getAnimations().map(a => {
    const e = a.effect, el = e.target;
    return (a.animationName || 'wash') + (e.getTiming().direction === 'reverse' ? ' back' : '') + ' ' +
      (el.id ? '#' + el.id : '.' + String(el.className.baseVal === undefined ? el.className : el.localName).split(' ')[0]);
  }))]);
}

test('one place says how things move', () => {
  const css = read('assets/css/site.css').replace(/\/\*[\s\S]*?\*\//g, ''), at = css.indexOf('--t1:');
  const before = css.slice(0, at).replace(/transition:none|animation:none/g, '');
  assert.deepEqual(before.match(/@keyframes|\btransition[\w-]*:|\banimation[\w-]*:|\d\d+ms/g), null, 'motion outside the Motion section');
  assert.equal((css.match(/--t1:90ms/g) || []).length, 1);
  assert.deepEqual(css.slice(at).replace(/^[\s\S]*?--ease:[^}]*\}/, '').match(/\b[1-9]\d*m?s\b/g), null, 'a duration that isn’t one of the four');
  for (const f of scripts) assert.doesNotMatch(read(f), /\.animate\(|\.style\.(transition|animation)/, f);
  /* An effect the scripts name is one the stylesheet knows, and the other way about. */
  const said = scripts.map(read).join('\n'), drawn = new Set([...css.matchAll(/data-fx="(\w+)"/g)].map(m => m[1]));
  for (const [, x] of said.matchAll(/(?:play|put)\([^;\n]*, '([a-z]+)'/g)) assert.ok(drawn.has(x), x + ' is played and looks like nothing');
  drawn.forEach(x => assert.ok(said.includes("'" + x + "'"), x + ' is drawn and never played'));
});

test('a page turns into the next, from the side it is on, and back again', async t => {
  const page = await moving(t, 'index.html');
  if (!await page.evaluate(() => 'PageRevealEvent' in window)) return t.skip('this browser only changes page');
  await page.context().addInitScript(() => addEventListener('pagereveal', e => {
    window.turned = e.viewTransition ? e.viewTransition.ready.then(() => document.documentElement.dataset.via || 'plain') : 'not at all';
  }));
  const goes = async (press, way, at) => {
    await Promise.all([page.waitForURL('**/' + at + '*'), press()]);
    await page.waitForFunction(() => window.turned);
    assert.equal(await page.evaluate(() => window.turned), way, 'to ' + at);
    await page.waitForFunction(() => !document.documentElement.dataset.via);
    await page.evaluate(() => { window.turned = null; });
  };
  const nav = to => () => page.click('nav a[data-page="' + to + '"]', { noWaitAfter: true });
  await goes(nav('gallery'), 'next', 'gallery.html');
  await goes(nav('check'), 'next', 'check.html');
  await goes(nav('trainer'), 'prev', 'trainer.html');
  await goes(() => page.goBack(), 'next', 'check.html');
  await goes(nav('patterns'), 'prev', 'index.html');
  await goes(() => page.click('.tierswitch [data-tier="master"]', { noWaitAfter: true }), 'up', 'master.html');
  await goes(() => page.goBack(), 'down', 'index.html');
});

test('a lesson turns into the next, and lands as it does with nothing moving', async t => {
  for (const without of [false, true]) {
    const page = await moving(t);
    if (without) await page.addInitScript(() => { delete Document.prototype.startViewTransition; });
    await page.goto(site.base + 'index.html');
    const now = () => page.evaluate(() => ({
      at: location.hash, shown: [...document.querySelectorAll('.view:not([hidden])')].map(v => v.id).join(), marked: (document.querySelector('.toc a[aria-current]') || {}).hash,
      focus: document.activeElement.localName, top: scrollY, left: [document.documentElement.dataset.via, document.documentElement.dataset.still].filter(x => x !== undefined).join()
    }));
    const on = (id, focus = 'h2') => ({ at: '#' + id, shown: id, marked: '#' + id, focus, top: 0, left: '' });
    await settle(page);
    await page.click('.pcard[href="#claiming"]');
    await page.waitForFunction(() => location.hash === '#claiming');
    await settle(page);
    assert.deepEqual(await now(), on('claiming'));
    const next = await plays(page, () => document.querySelector('.view:not([hidden]) .step.next').click());
    assert.ok(next.some(x => x.startsWith('fx-in ')), 'the next one comes in');
    await settle(page);
    assert.deepEqual(await now(), on('naked-pair'));
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('#claiming:not([hidden])'));
    await settle(page);
    assert.equal((await now()).shown, 'claiming');
    /* Faster than any of them can finish: the last one pressed is the one that is there. */
    await page.evaluate(async () => {
      const all = [...document.querySelectorAll('.toc a[href^="#"]')];
      for (const id of ['swordfish', 'naked-pair', 'x-wing', 'x-wing', 'hidden-pair']) { all.find(a => a.hash === '#' + id).click(); await new Promise(r => setTimeout(r, 20)); }
    });
    await page.waitForFunction(() => location.hash === '#hidden-pair');
    await settle(page);
    assert.deepEqual(await now(), on('hidden-pair'));
  }
});

/* A way on, a way off, and the position is the new one before either has played. */
test('whatever goes on a board comes off it the same way', async t => {
  const page = await moving(t, 'trainer.html#p=' + PUZZLE);
  await settle(page);
  await page.click('#sq2');
  const key = 'document.querySelector("#padMark .key").click();', note = '[...document.querySelectorAll("#sq2 .nt")][0]';
  const go = async (js, want, fx) => {
    const got = await plays(page, 'window.is = (() => { ' + js + ' })()');
    assert.deepEqual(await page.evaluate(() => window.is), want, js);
    fx.forEach(x => assert.ok(got.includes(x), js + ' played ' + got.join(', ') + ', not ' + x));
  };
  const cls = 'return ' + note + '.className;';
  await go(key + cls, 'nt on xoff', ['fx-strike .nt']);
  await go(key + cls, 'nt on', ['fx-strike back .nt']);
  await page.click('#bHi');
  await go(key + cls, 'nt on hi', ['fx-light .nt']);
  await go(key + cls, 'nt on', ['wash .nt']);
  await page.click('#bErase');
  await go(key + cls, 'nt', ['wash .nt']);
  await go('document.getElementById("bUndo").click();' + cls, 'nt on', ['wash .nt']);
  await page.click('#bOff');
  const val = 'return document.querySelector("#sq2 .val").textContent;';
  await go('document.querySelector("#padPen .key:nth-child(4)").click();' + val, '4', ['fx-place .val', 'fx-ink .rect']);
  await go('document.getElementById("bUndo").click();' + val, '', ['fx-place back .val']);
  await settle(page);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[style*="--i"],[inert]')].length), 0);
});

test('and on the check board', async t => {
  const page = await moving(t, 'check.html');
  await page.click('#sq0');
  const key = () => document.querySelector('#pad .key').click();
  assert.ok((await plays(page, key)).includes('wash .nt'));
  assert.ok((await plays(page, key)).includes('wash .nt'));
  const pen = () => document.querySelector('#padPen .key').click();
  assert.ok((await plays(page, pen)).includes('fx-place .val'));
  assert.ok((await plays(page, () => document.getElementById('bUndo').click())).includes('fx-place back .val'));
  /* A pattern, then the board wiped: its lines go out with it. */
  await page.click('#bDemo');
  await page.waitForFunction(() => document.querySelectorAll('#geo line').length);
  assert.ok((await plays(page, () => document.getElementById('bWipe').click())).includes('fx-out #geo'));
  await settle(page);
  assert.equal(await page.locator('#geo *').count(), 0);
});

test('what opens over the page is seen to leave, and has left already', async t => {
  const page = await moving(t, 'trainer.html#p=' + PUZZLE);
  const clean = () => page.evaluate(() => [...document.querySelectorAll('[inert],[data-fx],details[style*="--"]')].map(e => e.id));
  for (const [open, shut, id] of [['#bNew', '#bSheetX', 'sheet'], ['#bPause', '#bResume', 'cover']]) {
    await settle(page);
    assert.ok((await plays(page, 'document.querySelector("' + open + '").click()')).some(x => x.endsWith('#' + id)), open);
    const got = await plays(page, 'document.querySelector("' + shut + '").click(); window.is = document.getElementById("' + id + '").matches("dialog:not([open]),[hidden]")');
    assert.ok(got.includes('fx-out #' + id), shut + ' played ' + got);
    assert.equal(await page.evaluate(() => window.is), true, id + ' is gone at once');
    /* Straight away, on the board underneath. */
    await page.click('#sq2', { timeout: 1000 });
    assert.equal(await page.getAttribute('#sq2', 'aria-selected'), 'true');
    await page.keyboard.press('Escape');
    await settle(page);
    assert.deepEqual(await clean(), []);
  }
  /* Escape is the browser's own way of closing one. */
  await page.click('#bNew');
  await settle(page);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.getElementById('sheet').open), false);
  await settle(page);
  /* A fold, opened, shut, and changed your mind about halfway. */
  const fold = () => document.querySelector('#settings summary').click();
  assert.ok((await plays(page, fold)).includes('fx-room #settings'));
  assert.ok((await plays(page, fold)).includes('fx-room #settings'));
  await page.evaluate(() => { document.querySelector('#settings summary').click(); });
  await settle(page);
  assert.equal(await page.evaluate(() => document.getElementById('settings').open), true);
  assert.deepEqual(await clean(), []);
  /* From its button it is brought into sight whole, once it is open. */
  await page.click('#settings summary');
  await settle(page);
  await page.click('#bSettings');
  await settle(page);
  await page.waitForFunction(() => { const r = document.getElementById('settings').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; });
});

test('the contents on a phone unroll and roll up again', async t => {
  const page = await moving(t, 'index.html#claiming', PHONE);
  const press = () => document.querySelector('.railbtn').click();
  assert.ok((await plays(page, press)).includes('fx-unroll #railpanel'));
  assert.ok((await plays(page, press)).includes('fx-unroll back #railpanel'));
  await settle(page);
  assert.equal(await page.locator('#railpanel').isVisible(), false);
});

/* The one before had its answer up, and the next must not be seen in those colours for a moment. */
test('a new figure to answer never shows its answer on the way in', async t => {
  const page = await moving(t, 'gallery.html#x-wing');
  for (let k = 0; k < 12; k++) {
    await page.evaluate(() => document.querySelector('#x-wing [data-say="yes"]').click());
    await settle(page);
    const told = await page.evaluate(() => new Promise(done => {
      const fig = document.querySelector('#x-wing .quiz .spot'), out = [];
      let n = 0;
      document.querySelector('#x-wing .qnext').click();
      const look = () => {
        const svg = fig.querySelector('svg'), inks = new Set([...fig.querySelectorAll('.mini i:not(.p)')].filter(i => i.textContent).map(i => getComputedStyle(i).color + getComputedStyle(i, '::before').backgroundColor));
        if (svg && !fig.classList.contains('drawn') && getComputedStyle(svg).visibility !== 'hidden') out.push('lines');
        if (inks.size > 1) out.push([...inks].join(' and '));
        if (++n < 8) requestAnimationFrame(look); else done(out);
      };
      look();
    }));
    assert.deepEqual(told, []);
  }
});

test('nothing on its way in makes a page wider', async t => {
  const wider = page => page.evaluate(() => new Promise(done => {
    let most = 0, n = 0;
    const look = () => {
      const box = document.querySelector('dialog[open]') || document.documentElement;
      most = Math.max(most, box.scrollWidth - box.clientWidth);
      if (++n < 12) requestAnimationFrame(look); else done(most);
    };
    look();
  }));
  for (const size of [PHONE, DESK]) {
    const page = await moving(t, 'gallery.html#naked-pair', size);
    await page.click('#naked-pair [data-say="yes"]');
    await settle(page);
    await page.evaluate(() => document.querySelector('#naked-pair .qnext').click());
    assert.equal(await wider(page), 0, 'the next figure');
    const play = await moving(t, 'trainer.html#p=' + PUZZLE, size);
    await play.evaluate(() => document.getElementById('bDays').click());
    await settle(play);
    await play.evaluate(() => document.getElementById('dPrev').click());
    assert.equal(await wider(play), 0, 'the month before');
    const old = await moving(t, undefined, size);
    await old.addInitScript(() => { delete Document.prototype.startViewTransition; });
    await old.goto(site.base + 'index.html#claiming');
    await old.evaluate(() => document.querySelector('#claiming .step.next').click());
    assert.equal(await wider(old), 0, 'a lesson, without the browser’s help');
  }
});

test('with motion turned off there is none', async t => {
  const page = await visit(t, 'trainer.html#p=' + PUZZLE);
  await page.evaluate(() => { window.saw = 0; const look = () => { window.saw += document.getAnimations().filter(a => a.effect.getComputedTiming().endTime > 0).length; requestAnimationFrame(look); }; look(); });
  for (const sel of ['#sq2', '#padMark .key', '#padPen .key:nth-child(4)', '#bUndo', '#bMore', '#bMore', '#bMore', '#bClearHint', '#settings summary', '#settings summary', '#bNew', '#bSheetX', '.tierswitch [data-tier="master"]']) await page.click(sel);
  assert.equal(await page.evaluate(() => window.saw), 0);
  assert.equal(await page.locator('[data-fx]').count(), 0);
});
