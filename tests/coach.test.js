/* Whether the coach can be believed: that every move is right, has the right name, and is all of them. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { patterns, chains, sees } = require('./patterns');
const ROOT = path.join(__dirname, '..');
globalThis.window = globalThis;
['core', 'techniques', 'master', 'gen', 'follow'].forEach(f => require(path.join(ROOT, 'assets/js', f + '.js')));
const C = SudokuCore, T = SudokuTech, M = SudokuMaster, G = SudokuGen, F = SudokuFollow;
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

/* A hint in hand, on boards from all over a game. What each cross-off is to it is worked out here from the
   lists alone, and follow.js has to say the same. */
test('a hint says of every cross-off whether it was that one, some of it, another one or nobody\u2019s', () => {
  const rand = G.dice('follow'), any = n => Math.floor(rand() * n), met = {}, met1 = k => { met[k] = (met[k] || 0) + 1; };
  const code = e => e.cell * 9 + e.digit - 1, pair = n => [Math.floor(n / 9), n % 9 + 1];
  const starts = Array.from({ length: 14 }, () => G.makePuzzle(rand)).concat(Object.values(RARE).map(list => C.parse(list[0])));
  starts.forEach(grid => {
    const notes = C.baseCandidates(grid);
    for (let step = 0; step < 70 && !grid.every(Boolean); step++) {
      const found = both(grid, notes);
      if (!found.length) break;
      const f = found[any(found.length)], h = F.begin(f, 1);
      const board = gone => ({ grid, live: notes.map((x, i) => (grid[i] ? new Set() : new Set([...x].filter(d => !gone.includes(i * 9 + d - 1))))) });
      const others = found.filter(o => o !== f);
      if (!f.placement) {
        /* One at a time, in any order, with everything else about it staying as it was. */
        const all = f.elims.map(code).sort(() => rand() - 0.5), gone = [];
        let at = h;
        all.forEach((n, k) => {
          gone.push(n);
          const was = at;
          at = F.judge(at, board(gone), { cross: [pair(n)] }, found);
          assert.equal(at.left.length, all.length - k - 1);
          assert.equal(at.end, k === all.length - 1 ? 'you' : null);
          assert.deepEqual(F.brief(at), at.end ? { tone: 'yes', text: 'Done' } : { tone: 'part', text: (k + 1) + ' of ' + all.length });
          assert.equal(at.f, f, 'and it is still the hint it was');
          assert.deepEqual(was.left.length, all.length - k, 'the one before is not written over');
          /* Undo, with the hint read on in between: the move goes back and the reading doesn\u2019t. */
          const undone = F.judge(F.back(was, Object.assign({}, at, { level: 4 })), board(gone.slice(0, -1)), null, found);
          assert.deepEqual([undone.left.length, undone.end, undone.level], [all.length - k, null, at.end ? 1 : 4]);
        });
        met1(all.length > 1 ? 'some at a time' : 'one');
        assert.equal(F.judge(at, board(gone), {}, found), null, 'once it is over the next move is the end of it');
        assert.deepEqual(F.judge(at, board(gone), null, found), at, 'and a redraw is not a move');
        /* What no pattern takes, what another one does, and one of each. */
        const live = [];
        for (let i = 0; i < 81; i++) if (!grid[i]) notes[i].forEach(d => live.push(i * 9 + d - 1));
        const mine = new Set(all), theirs = new Set(others.filter(o => !o.placement).flatMap(o => o.elims.map(code)));
        const nobody = live.filter(n => !mine.has(n) && !theirs.has(n)), other = live.filter(n => !mine.has(n) && theirs.has(n));
        if (nobody.length) {
          const n = nobody[any(nobody.length)], no = F.judge(h, board([n]), { cross: [pair(n)] }, found);
          assert.deepEqual([no.end, no.said.kind, no.said.miss, F.brief(no).tone], [null, 'not', [n], 'no']); met1('not');
          assert.equal(F.judge(F.judge(h, board([n]), { cross: [pair(n)] }, found), board([]), {}, found).said, null, 'put back, there is nothing to say');
          assert.equal(F.judge(Object.assign({}, h, { quiet: true }), board([n]), { cross: [pair(n)] }, found).said, null, 'cleared, it speaks only of its own');
          const two = F.judge(h, board([n, all[0]]), { cross: [pair(all[0]), pair(n)] }, found);
          if (all.length > 1) { assert.deepEqual([two.said.kind, two.said.hit, two.said.miss], ['mixed', [all[0]], [n]]); met1('mixed'); }
          else { assert.deepEqual([two.end, two.said.miss], ['you', [n]]); met1('done and more'); }
        }
        if (other.length) {
          const n = other[any(other.length)], by = F.judge(h, board([n]), { cross: [pair(n)] }, found);
          assert.equal(by.said.kind, 'other');
          assert.ok(by.said.by.elims.map(code).includes(n) && by.said.by !== f);
          const same = others.some(o => o.id === f.id && !o.placement && o.elims.map(code).includes(n));
          assert.equal(by.said.by.id === f.id, same, 'one of the same name if there is one');
          assert.equal(by.said.more, by.said.by.elims.length - 1);
          met1(same ? F.key(by.said.by) === F.key(f) ? 'the same pair in its other house' : 'another of the same' : 'another');
          assert.ok(!/undefined|null|NaN/.test(F.words(by, x => x, 2)));
        }
        const e = f.elims[0], into = grid.slice(); into[e.cell] = e.digit;
        assert.equal(F.judge(h, { grid: into, live: board([]).live.map((x, i) => (i === e.cell ? new Set() : x)) }, { wrote: [e.cell, e.digit] }, found).end === 'gone', false, 'the digit it rules out, written in, is not it done');
        assert.equal(F.judge(h, board(all), { coach: true }, found).end, 'coach');
        assert.equal(F.judge(h, board(all), {}, found).end, 'gone');
      } else {
        const p = f.placement, put = (i, d) => { const g = grid.slice(); g[i] = d; return { grid: g, live: board([]).live.map((x, k) => (k === i ? new Set() : x)) }; };
        assert.equal(F.judge(h, put(p.cell, p.digit), { wrote: [p.cell, p.digit] }, found).end, 'you'); met1('digit');
        const wrong = [...notes[p.cell]].find(d => d !== p.digit);
        if (wrong) assert.equal(F.judge(h, put(p.cell, wrong), { wrote: [p.cell, wrong] }, found).said.kind, 'not');
        const o = others.find(x => x.placement && (x.placement.cell !== p.cell));
        if (o) { assert.equal(F.judge(h, put(o.placement.cell, o.placement.digit), { wrote: [o.placement.cell, o.placement.digit] }, found).said.kind, 'other'); met1('another digit'); }
      }
      play(grid, notes, rand() < 0.5 ? found[0] : found[any(found.length)]);
    }
  });
  ['one', 'some at a time', 'not', 'mixed', 'done and more', 'another', 'another of the same', 'digit', 'another digit'].forEach(k => assert.ok(met[k] > 20, k + ': only ' + met[k]));
  assert.ok(met['the same pair in its other house'] > 4, 'a pair in a row and a box is two hints');
});
