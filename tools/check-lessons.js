/* check-lessons.js — are the lessons' boards what the lessons say they are?
 *
 *   node tools/check-lessons.js
 *
 * Every lesson, on both tiers, is written round one real position:
 * examples.json and triple-examples.json for the first nine and the hidden
 * triple, master-lessons.json for the nine above. This checks each with the
 * trainer's own engine, and says so if any of these stops being true:
 *
 *   - the puzzle has exactly one solution, and the digits on the board and the
 *     marks left on it agree with that solution;
 *   - nothing simpler is on the board. A lesson on a skyscraper that still has a
 *     naked single to fill in is a lesson about not looking for singles;
 *   - the technique is there, on the squares the lesson names, and removes
 *     exactly what the lesson says;
 *   - on the master tier, nothing that comes before it would have removed the
 *     same mark, so the technique is needed and not just possible.
 *
 * The positions came from puzzles made by gen.js and by engine.py, walked to the
 * point where the technique was the next move, and were picked by hand for how
 * few marks are left and whether the move opens something up.
 */
'use strict';
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..');
global.window = global;
['core', 'techniques', 'master'].forEach(f => require(path.join(dir, 'assets/js', f + '.js')));
const C = global.SudokuCore, T = global.SudokuTech, M = global.SudokuMaster;
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));

/* The Python side's names for the first nine, and the engine's. */
const ID = { naked_2: 'naked_pair', naked_3: 'naked_triple', hidden_2: 'hidden_pair', hidden_3: 'hidden_triple' };
let bad = 0;
const fail = (who, what) => { bad++; console.log('BAD  ' + who + ': ' + what); };
const sorted = a => a.slice().sort((x, y) => x - y).join(' ');

function sound(who, puzzle, g, notes) {
  const sols = C.solve(puzzle, 2);
  if (sols.length !== 1) return fail(who, sols.length + ' solutions') || null;
  const s = sols[0];
  for (let i = 0; i < 81; i++) {
    if (puzzle[i] && puzzle[i] !== g[i]) fail(who, 'given lost at ' + C.cellName(i));
    if (g[i] ? g[i] !== s[i] : !notes[i].has(s[i])) fail(who, 'board disagrees with the answer at ' + C.cellName(i));
  }
  return s;
}

function advanced(key, e) {
  const g = e.state.g, notes = e.state.c.map(x => new Set(x)), m = e.move;
  /* Two of them were saved without their givens. The digits on the board settle
     the answer just as well. */
  const s = sound(key, e.puzzle || g, g, notes);
  if (!s) return;
  const all = T.findAll(g, notes).findings;
  /* The engine may call it by either name; ask what is there, not what it is called. */
  const mine = all.filter(f => sorted(f.cells) === sorted(m.base) &&
    sorted([...new Set(f.elims.map(x => x.cell))]) === sorted(m.elim));
  if (!mine.length) return fail(key, 'the engine does not find it on these squares');
  const f = mine[0];
  const first = T.cheapest(g, notes);
  if (first.rank < f.rank) fail(key, 'a simpler move is on the board: ' + first.id);
  f.elims.forEach(x => { if (s[x.cell] === x.digit) fail(key, 'removes the answer at ' + C.cellName(x.cell)); });
  console.log('ok   ' + key.padEnd(12) + f.id.padEnd(14) + f.elims.length + ' marks go');
}

function master(key, e) {
  const g = [...e.g].map(Number), notes = e.c.map(x => new Set([...x].map(Number)));
  const s = sound(key, C.parse(e.p), g, notes);
  if (!s) return;
  const first = T.cheapest(g, notes);
  if (first) return fail(key, 'the first nine still have a move: ' + first.id);
  const cand = T.effective(g, notes);
  const pool = M.findAll(g, notes, { base: [] }).findings;
  if (!pool.some(f => f.id === 'aic')) pool.push(...M.aic(g, cand));
  const want = e.elims.map(x => x.join(':')).sort().join(' ');
  const f = pool.find(x => x.id === key && sorted(x.cells) === sorted(e.cells) &&
    (x.elims || []).map(y => y.cell + ':' + y.digit).sort().join(' ') === want);
  if (!f) return fail(key, 'the engine does not find it on these squares');
  pool.filter(x => x.rank < f.rank).forEach(x => {
    if ((x.elims || []).some(y => want.split(' ').includes(y.cell + ':' + y.digit))) fail(key, x.id + ' removes the same mark');
  });
  if (e.placement && s[e.placement[0]] !== e.placement[1]) fail(key, 'places the wrong digit');
  e.elims.forEach(x => { if (s[x[0]] === x[1]) fail(key, 'removes the answer at ' + C.cellName(x[0])); });
  console.log('ok   ' + key.padEnd(12) + (e.placement ? 'places ' + e.placement[1] : e.elims.length + ' marks go'));
}

const adv = read('examples.json');
Object.keys(adv).forEach(k => advanced(k, adv[k]));
const t = read('triple-examples.json')[0];
advanced('hidden_3', {
  state: { g: [...t.g].map(Number), c: t.c.map(x => [...x].map(Number)) },
  move: { base: t.cells, elim: Object.keys(t.struck).map(Number) }
});
const mas = read('master-lessons.json');
Object.keys(mas).forEach(k => master(k, mas[k]));
console.log(bad ? bad + ' problems' : 'every lesson board checks out');
process.exit(bad ? 1 : 0);
