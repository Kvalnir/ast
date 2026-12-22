/* The coach's reasoning and the way records are put together, with no page at all. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
globalThis.window = globalThis;
['core', 'techniques', 'master', 'bank', 'import', 'gen', 'game', 'replay', 'keep'].forEach(f => require(path.join(ROOT, 'assets/js', f + '.js')));
const C = SudokuCore, T = SudokuTech, Ke = SudokuKeep, BANK = SUDOKU_BANK;

test('every puzzle in the bank is solved by the coach, and nothing it says is wrong', () => {
  let solved = 0, checked = 0;
  for (const b of BANK) {
    const grid = C.parse(b.p), answer = C.parse(b.s), notes = C.baseCandidates(grid);
    for (let step = 0; step < 400; step++) {
      const [f] = T.findAll(grid, notes).findings;
      if (!f) break;
      f.elims.forEach(e => { checked++; assert.notEqual(answer[e.cell], e.digit, b.p); });
      if (f.placement) {
        const { cell, digit } = f.placement;
        checked++;
        assert.equal(answer[cell], digit, b.p);
        grid[cell] = digit;
        notes[cell] = new Set();
        C.PEERS[cell].forEach(p => notes[p].delete(digit));
      } else f.elims.forEach(e => notes[e.cell].delete(e.digit));
      if (grid.every(Boolean)) { solved++; break; }
    }
  }
  assert.equal(solved, BANK.length);
  assert.ok(checked >= 2047, 'only ' + checked + ' things checked');
});

test('the lessons’ boards are what the lessons say', () => {
  execFileSync('node', [path.join(ROOT, 'tools/check-lessons.js')], { stdio: 'pipe' });
});

test('two copies put together are the same whichever way round, and however often', () => {
  let seed = 5;
  /* From the top bits: the bottom ones of a sum like this go round in fours. */
  const any = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * n); };
  const some = (n, f) => Array.from({ length: any(n) }, f);
  const part = () => ({
    levels: { easy: { n: any(9), clean: any(3), timed: any(4), ms: any(9999), best: any(3) * 100 } },
    help: { xwing: { asked: any(4), missed: any(2), alone: any(3) } }
  });
  const game = () => {
    const puzzle = BANK[any(16)], grid = C.parse(puzzle.p), at = grid.indexOf(0);
    grid[at] = Number(puzzle.s[at]);
    return { puzzle, grid, notes: grid.map(() => [1 + any(9)]), off: grid.map(() => []), ms: any(3), at: any(4) };
  };
  const parcel = () => Ke.tidy({
    app: 'ast', v: 1, at: any(99), read: {},
    record: {
      v: 2, since: any(2), parts: Object.fromEntries(some(4, () => ['abc'[any(3)].repeat(10), part()])),
      days: ['2026-12-0' + (any(9) + 1)], recent: some(5, () => ({ p: BANK[any(8)].p, level: 'easy', ms: any(9), at: any(5) }))
    },
    games: some(16, game), imports: some(11, () => Object.assign({}, BANK[any(16)], { imported: any(4) })),
    gone: Object.fromEntries(some(4, () => ['gi'[any(2)] + ':' + BANK[any(16)].p, 1 + any(4)]))
  });
  /* All of it but when it was packed and which lesson is open. */
  const says = ({ record, games, imports, gone }) => JSON.parse(JSON.stringify({ record, games, imports, gone }));
  for (let i = 0; i < 200; i++) {
    const a = parcel(), b = parcel(), both = Ke.merge(a, b);
    assert.deepEqual(says(Ke.merge(b, a)), says(both), 'the other way round');
    assert.deepEqual(says(Ke.merge(both, b)), says(both), 'twice');
    assert.deepEqual(says(Ke.merge(a, both)), says(both), 'and back');
    assert.deepEqual(says(Ke.tidy(JSON.parse(JSON.stringify(both)))), says(both), 'packed and unpacked');
  }
});

test('a puzzle that is done with stays gone, until it is played again', () => {
  const at = n => {
    const puzzle = BANK[0], grid = C.parse(puzzle.p), first = grid.indexOf(0);
    grid[first] = Number(puzzle.s[first]);
    return { puzzle, grid, notes: grid.map(() => []), off: grid.map(() => []), ms: 5, at: n };
  };
  const parcel = (games, gone) => Ke.tidy({ app: 'ast', v: 1, at: 1, record: { v: 2 }, games, imports: [], gone, read: {} });
  const finished = parcel([], { ['g:' + BANK[0].p]: 100 });
  assert.equal(Ke.merge(parcel([at(90)], {}), finished).games.length, 0);
  assert.equal(Ke.merge(finished, parcel([at(110)], {})).games.length, 1);
});
