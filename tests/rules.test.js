/* The board against a second reading of its rules, on a few hundred random presses.

   The reading below was written from what the README says each press does and not
   from the Play page’s scripts, so a rule that says one thing and does another shows up as the
   two boards parting. After every press all eighty-one squares are compared, and
   before it the left pad: a key is lit exactly when a tap on it would do something,
   amber when its number is highlighted in any of the squares, struck through when it is
   crossed off in all that have it, and at half when that isn't so of every square. Undo and Redo are
   among the presses, and so is closing the page and coming back.

   The presses are the same every time. SEED=9 npm test tries others, and PRESSES
   sets how many. If this fails after a change to a rule that was meant, change the
   reading here as well, in its own words. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { start, visit, site, PUZZLE, ANSWER, stored } = require('./helper');
start();
const PRESSES = +process.env.PRESSES || 70;

const ALL = [...Array(81).keys()], NINE = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const row = i => Math.floor(i / 9), col = i => i % 9, box = i => Math.floor(i / 27) * 3 + Math.floor(col(i) / 3);
const sees = (a, b) => a !== b && (row(a) === row(b) || col(a) === col(b) || box(a) === box(b));
const inLine = list => list.every(i => row(i) === row(list[0])) || list.every(i => col(i) === col(list[0]));
const given = [...PUZZLE].map(Number), answer = [...ANSWER].map(Number);

/* ---------------- the reading ----------------
   A square has a digit or nothing, and notes, each of which can be crossed off and
   can be highlighted. A note doesn't show while a digit rules it out, its own
   square's or one that can see it, and shows again as it was when that digit goes. */
const holds = (b, i, d) => ALL.some(j => sees(i, j) && b.grid[j] === d);
const has = (b, i, d) => !b.grid[i] && !!b.notes[i][d] && !holds(b, i, d);
const live = (b, i) => NINE.filter(d => has(b, i, d) && !b.notes[i][d].off);
const lighted = (b, i, d) => has(b, i, d) && b.notes[i][d].hi && !b.notes[i][d].off;

function deal() {
  const b = { grid: given.slice(), notes: ALL.map(() => ({})) };
  ALL.forEach(i => NINE.forEach(d => { if (!given[i] && !holds(b, i, d)) b.notes[i][d] = { off: false, hi: false }; }));
  return b;
}
/* A square down to one note is filled, in the boxes just worked in and no others,
   and nothing follows from a digit that is wrong. */
function autoclear(b, squares) {
  const at = ALL.filter(i => squares.some(j => box(i) === box(j)));
  at.sort((x, y) => squares.findIndex(j => box(j) === box(x)) - squares.findIndex(j => box(j) === box(y)) || x - y);
  for (let moved = true; moved;) {
    moved = false;
    for (const i of at) {
      const left = b.grid[i] ? [] : live(b, i);
      if (left.length !== 1) continue;
      b.grid[i] = left[0];
      moved = true;
      if (left[0] !== answer[i]) return;
    }
  }
}
/* Which number is lit once one has been written or taken out in a square. One you asked for stays, until all nine
   are in. The light goes along with the square only when nobody asked: nothing was lit, or pressing this very square
   is what lit it. */
const stays = (was, now, i, asked) => {
  const nine = b => b.grid.filter(v => v === asked).length === 9, own = was.grid[i] && was.grid[i] !== asked;
  return !asked || own || (nine(was) && nine(now)) ? now.grid[i] : asked;
};
const RULES = {
  /* A digit in one square. The same one again takes it out. With several selected
     nothing is written: they are let go of and the digit is lit. */
  write(b, squares, d, set) {
    if (squares.length > 1) return;
    const [i] = squares;
    if (b.grid[i] === d) { RULES.takeOut(b, [i]); return; }
    b.grid[i] = d;
    if (set.autoclear && d === answer[i]) autoclear(b, [i]);
  },
  /* Everything it covered comes back. If that would only force the same digit, the
     square gets every note it could have. */
  takeOut(b, squares) {
    const mine = squares.filter(i => !given[i] && b.grid[i]), was = mine.map(i => b.grid[i]);
    mine.forEach(i => { b.grid[i] = 0; });
    mine.forEach((i, k) => {
      if (live(b, i).some(d => d !== was[k])) return;
      NINE.forEach(d => { if (!holds(b, i, d)) b.notes[i][d] = { off: false, hi: false }; });
    });
  },
  /* Off if any of them is still in, and back if none is. */
  cross(b, squares, d, set) {
    const at = squares.filter(i => has(b, i, d)), back = at.every(i => b.notes[i][d].off);
    at.forEach(i => { b.notes[i][d].off = !back; });
    if (at.length && !back && set.autoclear) autoclear(b, at);
  },
  erase(b, squares, d, set) {
    const at = squares.filter(i => has(b, i, d));
    at.forEach(i => { delete b.notes[i][d]; });
    if (at.length && set.autoclear) autoclear(b, at);
  },
  /* One or two squares were pointed at. Of more, those crossed off are passed over
     unless they all are. Then two of a digit in a box rule out the rest of it there
     and along a line they share: the two held, or the one held and what was amber
     there before. Held along a line and across boxes, they say nothing of any box. */
  highlight(b, squares, d, set) {
    let at = squares.filter(i => has(b, i, d));
    if (squares.length > 2 && at.some(i => !b.notes[i][d].off)) at = at.filter(i => !b.notes[i][d].off);
    if (!at.length) return;
    if (at.every(i => lighted(b, i, d))) { at.forEach(i => { b.notes[i][d].hi = false; }); return; }
    const fresh = at.filter(i => !lighted(b, i, d)), boxes = [...new Set(at.map(box))];
    at.forEach(i => { b.notes[i][d] = { off: false, hi: true }; });
    if (!set.pairs || (boxes.length > 1 && inLine(at))) return;
    const gone = new Set(), pairs = [];
    boxes.filter(k => fresh.some(i => box(i) === k)).forEach(k => {
      let two = at.filter(i => box(i) === k);
      if (two.length < 2) two = ALL.filter(i => box(i) === k && lighted(b, i, d));
      if (two.length < 2) return;
      pairs.push(...two);
      ALL.filter(i => live(b, i).includes(d) && !two.includes(i) && !at.includes(i)).forEach(i => {
        if (box(i) === k || inLine(two.concat(i))) gone.add(i);
      });
    });
    gone.forEach(i => { b.notes[i][d].off = true; });
    if (gone.size && set.autoclear) autoclear(b, pairs);
  }
};

/* ---------------- the two, side by side ---------------- */
/* A digit is written =9, or it reads the same as a square with a 9 noted and nothing else. */
const said = b => ALL.map(i => (b.grid[i] ? '=' + b.grid[i] : '') || NINE.filter(d => has(b, i, d))
  .map(d => d + (b.notes[i][d].off ? 'x' : '') + (b.notes[i][d].hi ? 'v' : '')).join(' ')).join('|');
const seen = v => ALL.map(i => (v.grid[i] ? '=' + v.grid[i] : '') || v.notes[i].slice().sort()
  .map(d => d + (v.off[i].includes(d) ? 'x' : '') + (v.hi[i].includes(d) ? 'v' : '')).join(' ')).join('|');
const name = i => 'r' + (row(i) + 1) + 'c' + (col(i) + 1);
const apart = (page, reading) => page.split('|').map((x, i) => [i, x, reading.split('|')[i]]).filter(([, x, y]) => x !== y)
  .map(([i, x, y]) => name(i) + ' is "' + x + '" and should be "' + y + '"').slice(0, 6).join('; ');
const copy = b => JSON.parse(JSON.stringify(b));

const MODES = ['cross', 'highlight', 'erase'];
async function play(t, set, seed) {
  const random = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
  const one = list => list[random(list.length)];
  const page = await visit(t, undefined);
  await page.addInitScript(s => { try { if (!localStorage['ast:settings']) localStorage['ast:settings'] = s; } catch (e) { /* not this page */ } }, JSON.stringify(set));
  await page.goto(site.base + 'trainer.html#p=' + PUZZLE);
  const same = async what => {
    const now = await stored(page, 'ast:position');
    if (now) assert.equal(apart(seen(now), said(b)), '', what);
  };
  let b = deal(), mode = 0, changed = 0;
  const past = [], done = [];
  for (let n = 0; n < PRESSES; n++) {
    const r = random(100), open = ALL.filter(i => !b.grid[i]), mine = ALL.filter(i => b.grid[i] && !given[i]);
    if (past.length && (r < 12 || open.length < 10)) {
      const back = Math.min(past.length, open.length < 10 ? 12 : 1 + random(3)), top = copy(b), ahead = [];
      for (let k = 0; k < back; k++) { await page.keyboard.press('Control+z'); ahead.push(b); b = past.pop(); }
      await same('Undo, ' + back + ' times');
      for (let k = 0; k < back; k++) await page.keyboard.press('Control+y');
      assert.equal(apart(seen(await stored(page, 'ast:position')), said(top)), '', 'Redo, ' + back + ' times');
      for (let k = 0; k < back; k++) await page.keyboard.press('Control+z');
      continue;
    }
    const d = 1 + random(9), noted = open.filter(i => has(b, i, d)), first = one(noted.length ? noted : open);
    let what = r < 50 ? 'highlight' : r < 64 ? 'cross' : r < 70 ? 'erase' : r < 90 || !mine.length ? 'write' : 'takeOut';
    let squares = [first], digit = d;
    if (what === 'takeOut') squares = [one(mine)];
    else if (what === 'write') { squares = [mine.length && !random(4) ? one(mine) : one(open)]; if (random(3)) digit = answer[squares[0]]; if (!random(5)) squares = [...new Set([...squares, one(ALL), one(ALL)])]; }
    else {
      const near = [noted, noted.filter(i => box(i) === box(first)), noted.filter(i => row(i) === row(first) || col(i) === col(first)), [first]][random(4)];
      for (let k = random(4); k > 0 && near.length; k--) squares.push(one(near));
      if (!random(8)) squares.push(one(open));
      squares = [...new Set(squares)];
      for (; MODES[mode] !== what; mode = (mode + 1) % 3) await page.keyboard.press('n');
    }
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    const asked = random(3) ? 1 + random(9) : 0;
    if (asked) await page.keyboard.press(String(asked));
    for (const i of squares) await page.click('#sq' + i, { modifiers: ['Shift'] });
    const press = what + ' ' + digit + ' at ' + squares.map(name).join(', ') + ', after ' + (done.slice(-3).join(', then ') || 'nothing');

    const alone = Object.assign({}, set, { autoclear: false, pairs: false });
    const would = (rule, x) => { const c = copy(b); RULES[rule](c, squares, x, alone); return c; };
    const keys = cls => page.$$eval('#padMark .key', (all, c) => all.map((k, i) => (k.classList.contains(c) ? i + 1 : 0)).filter(Boolean).join(), cls);
    assert.equal(await keys('out'), NINE.filter(x => said(would(MODES[mode], x)) === said(b)).join(), 'left pad keys that are out, before ' + press);
    const empty = squares.filter(i => !b.grid[i]), rubbing = MODES[mode] === 'erase';
    const number = x => {
      const all = empty.filter(i => has(b, i, x)), lit = all.filter(i => lighted(b, i, x)), left = all.filter(i => live(b, i).includes(x));
      const [wears, n] = rubbing ? ['', all.length] : lit.length ? ['hi', lit.length] : left.length ? ['', left.length] : [all.length ? 'noted' : '', all.length];
      return { wears, some: n > 0 && n < empty.length };
    };
    assert.equal(await keys('hi'), NINE.filter(x => number(x).wears === 'hi').join(), 'left pad keys that are amber, before ' + press);
    assert.equal(await keys('noted'), NINE.filter(x => number(x).wears === 'noted').join(), 'left pad keys that are struck through, before ' + press);
    assert.equal(await keys('some'), NINE.filter(x => number(x).some).join(), 'left pad keys at half, before ' + press);

    const was = copy(b);
    if (what === 'write') await page.keyboard.press(String(digit));
    else if (what === 'takeOut') await page.keyboard.press('Backspace');
    else await page.keyboard.press('Shift+' + digit);
    /* In Erase the right pad takes a digit out, whichever key it is. */
    RULES[what === 'write' && MODES[mode] === 'erase' ? 'takeOut' : what](b, squares, digit, set);
    await same(press);
    if (what === 'write' && MODES[mode] !== 'erase' && squares.length > 1) {
      const now = await page.evaluate(() => [document.querySelectorAll('.sq.sel').length, ...[...document.querySelectorAll('#padPen .focused')].map(k => k.firstChild.data)].join());
      assert.equal(now, '0,' + digit, 'squares selected and the number lit, after ' + press);
    } else if (what === 'write' && MODES[mode] !== 'erase') {
      const now = await page.$$eval('.sq.hit .val', all => [...new Set(all.map(v => v.textContent))].join()), d = stays(was, b, squares[0], asked);
      assert.equal(now, d && b.grid.includes(d) ? String(d) : '', 'the number lit, ' + (asked || 'none') + ' asked for, after ' + press);
    }
    if (said(b) !== said(was)) { past.push(was); changed++; }
    done.push(what + ' ' + digit + ' at ' + squares.map(name).join(', '));
    if (n % 30 === 29) { await page.reload(); mode = 0; past.length = 0; await same('closing the page and coming back'); }
  }
  assert.ok(changed > PRESSES / 3, changed + ' of ' + PRESSES + ' presses changed anything');
}

test('every press does what the rules say, and nothing else', async t => {
  const all = { autocheck: true, autoRemove: true, autoclear: true, pairs: true, fill: true, peers: true, coach: 'full' };
  await Promise.all([{}, { autoclear: false }, { pairs: false }].map((off, k) =>
    play(t, Object.assign({}, all, off), (+process.env.SEED || 7) * 100 + k)));
});
