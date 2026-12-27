/* Whether the coach can be believed: that every move is right, has the right name, and is all of them. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { patterns, chains, sees } = require('./patterns');
const ROOT = path.join(__dirname, '..');
globalThis.window = globalThis;
['core', 'techniques', 'master', 'gen'].forEach(f => require(path.join(ROOT, 'assets/js', f + '.js')));
const C = SudokuCore, T = SudokuTech, M = SudokuMaster, G = SudokuGen;
const LESSONS = require(path.join(ROOT, 'tools/master-lessons.json')), RARE = require(path.join(ROOT, 'tools/rare.json'));
const names = list => list.map(C.cellName).join(' ');

/* The board in the picture that asked "is this actually an XY-Wing?". */
const ASKED = C.parse('010740060437086001600010740974321685853694127126857934041569870060478010700132406');
const askedNotes = () => {
  const notes = C.baseCandidates(ASKED);
  [[0, '25'], [5, '35'], [6, '23']].forEach(([i, d]) => { notes[i] = new Set([...d].map(Number)); });
  return notes;
};

const both = (grid, notes) => { const easy = T.findAll(grid, notes).findings; return easy.concat(M.findAll(grid, notes, { base: easy }).findings); };
const play = (grid, notes, f) => {
  if (!f.placement) { f.elims.forEach(e => notes[e.cell].delete(e.digit)); return; }
  const { cell, digit } = f.placement;
  grid[cell] = digit; notes[cell] = new Set();
  C.PEERS[cell].forEach(p => notes[p].delete(digit));
};
const right = (f, answer) => f.elims.every(e => answer[e.cell] !== e.digit) && (!f.placement || answer[f.placement.cell] === f.placement.digit);

/* Half the boards are played as the coach would play them. The rest are what people make of them:
   anything true crossed off, in any order. */
test('every move the coach has is right, is what it is called, and is all of them', () => {
  const rand = G.dice('coach'), any = n => Math.floor(rand() * n), met = {};
  const line = f => [f.id, [...f.cells].sort((a, b) => a - b), [...f.digits].sort((a, b) => a - b),
    f.elims.map(e => e.cell + ':' + e.digit).sort(), f.placement ? f.placement.cell + ':' + f.placement.digit : ''].join(' ');
  const starts = Array.from({ length: 24 }, () => G.makePuzzle(rand)).concat(Object.values(RARE).map(list => C.parse(list[0])));
  starts.forEach((grid, n) => {
    const [answer] = C.solve(grid, 1), notes = C.baseCandidates(grid);
    for (let step = 0; step < 90 && !grid.every(Boolean); step++) {
      /* The coach looks for an AIC only when there is nothing else, which here is too seldom. */
      const found = both(grid, notes).concat(step % 9 ? [] : M.aic(grid, T.effective(grid, notes))), at = grid.join('') + ' ' + notes.map(s => [...s].join('')).join();
      found.forEach(f => { met[f.id] = (met[f.id] || 0) + 1; assert.ok(right(f, answer), 'wrong: ' + f.why + ' ' + at); });
      if (step % 3 === 0) {
        const mine = found.filter(f => !/chain|aic/.test(f.id)).map(line), real = patterns(grid, notes, true).map(p => [p.id, p.cells, p.digits, p.elims, p.place].join(' '));
        const not = mine.filter(x => !real.includes(x)), missed = real.filter(x => !mine.includes(x));
        assert.deepEqual([not, missed], [[], []], 'not one, and missed: ' + at);
      }
      if (n % 2 && any(3) === 0) {
        const wrong = notes.flatMap((s, i) => [...s].filter(d => d !== answer[i]).map(d => [i, d]));
        for (let k = 0; k < 4 && wrong.length; k++) { const [i, d] = wrong[any(wrong.length)]; notes[i].delete(d); }
      } else if (found.length) play(grid, notes, n % 2 ? found[any(found.length)] : found[0]);
      else break;
    }
  });
  /* One square of three among nothing but twos is too rare to wait for. */
  const { g, c, s } = LESSONS.bug, notes = c.map(x => new Set([...x].map(Number))), [bug] = M.bugPlusOne(C.parse(g), notes, true);
  assert.ok(right(bug, C.parse(s)), bug.why);
  assert.equal(line(bug), patterns(C.parse(g), notes, true).filter(p => p.id === 'bug').map(p => [p.id, p.cells, p.digits, p.elims, p.place].join(' ')).join());
  const never = Object.keys({ ...T.NAME, ...M.NAME }).filter(id => id !== 'bug' && !met[id]);
  assert.deepEqual(never, [], 'none of these came up');
});

test('an XY-chain holds at every step, and none is left out or given twice', () => {
  const rand = G.dice('chains'); let moves = 0;
  for (let n = 0; n < 150; n++) {
    const grid = G.makePuzzle(rand), [answer] = C.solve(grid, 1), notes = C.baseCandidates(grid);
    for (let f; (f = T.cheapest(grid, notes));) play(grid, notes, f);
    if (grid.every(Boolean)) continue;
    const found = M.xyChain(grid, notes), taken = {};
    found.forEach(f => {
      const [digit] = f.digits, ends = [f.cells[0], f.cells[f.cells.length - 1]];
      let need = digit;
      f.cells.forEach((i, k) => {
        assert.ok(notes[i].size === 2 && notes[i].has(need) && (!k || sees(i, f.cells[k - 1])), f.why);
        need = [...notes[i]].find(d => d !== need);
      });
      assert.equal(need, digit, f.why);
      assert.ok(right(f, answer), f.why);
      const key = [...ends].sort((a, b) => a - b) + ':' + digit, had = taken[key] = taken[key] || [];
      assert.ok(!had.some(x => f.elims.every(e => x.includes(e.cell))), 'twice: ' + f.why);
      had.push(f.elims.map(e => e.cell));
      moves++;
    });
    const real = chains(grid, notes);
    assert.deepEqual(Object.keys(taken).sort(), Object.keys(real).sort());
    for (const key in real) assert.deepEqual([...new Set(taken[key].flat())].sort(), [...real[key]].sort(), key);
  }
  assert.ok(moves > 60, 'only ' + moves);
});

test('three squares in one row are a naked triple, whoever is asked', () => {
  const notes = askedNotes(), found = T.findAll(ASKED, notes).findings, three = [0, 5, 6];
  assert.ok(found.some(f => f.id === 'naked_triple' && f.cells.join() === three.join()));
  assert.ok(!found.some(f => f.id === 'xy_wing'), names(three));
  const report = T.verify(ASKED, notes, three, found);
  assert.deepEqual(report.shapes.map(s => s.id), ['naked_triple']);
  const check = T.audit(notes, 'xy_wing', three, ASKED);
  assert.equal(check.verdict, 'no');
  assert.match(check.conditions.map(c => c.text).join(' '), /row 1, so this is a naked triple/);
  assert.equal(T.audit(notes, 'naked_triple', three, ASKED).verdict, 'yes');
});

/* With Clear notes on entry off, the notes round a digit stay where they were. */
test('a note some digit already rules out never fools it', () => {
  const rand = G.dice('left over');
  for (let n = 0; n < 60; n++) {
    const start = G.makePuzzle(rand), [answer] = C.solve(start, 1), grid = start.slice(), notes = C.baseCandidates(start);
    answer.forEach((d, i) => { if (!grid[i] && rand() < .4) { grid[i] = d; notes[i] = new Set(); } });
    const found = both(grid, notes), clean = both(grid, C.baseCandidates(grid));
    found.forEach(f => assert.ok(right(f, answer), f.why));
    assert.deepEqual(found.map(f => f.why), clean.map(f => f.why));
  }
});
