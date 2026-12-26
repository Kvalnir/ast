/* census-master.js — how often is each Master technique really needed?
 *
 *   node tools/census-master.js 1 4000              counts, from 4,000 fresh puzzles
 *   node tools/census-master.js 1 4000 boards.txt   and every board where one was the next move
 *
 * Puzzles from gen.js, solved simplest move first in the coach's own order. A
 * technique is needed by a puzzle if the walk came to a board where nothing
 * before it had anything. The lessons' "about 1 in 7" is the share of the
 * puzzles the first nine can't finish, and what the tips say about where each
 * of the four is found is the rest of what this prints.
 *
 * Seeded, and prints the same every time. 4,000 is about a minute; for more,
 * run a few seeds side by side and add them up.
 */
'use strict';
const fs = require('fs'), path = require('path');
global.window = global;
['core', 'techniques', 'master', 'import', 'gen'].forEach(f => require(path.join(__dirname, '../assets/js', f + '.js')));
const C = global.SudokuCore, T = global.SudokuTech, M = global.SudokuMaster, G = global.SudokuGen;
const [seed, count, out] = [Number(process.argv[2]) || 1, Number(process.argv[3]) || 4000, process.argv[4]];
const rand = G.dice(seed), need = {}, facts = {}, boards = [];
let hard = 0, stuck = 0;
const note = (id, what) => { const f = facts[id] = facts[id] || {}; f[what] = (f[what] || 0) + 1; };

/* What there is to say about where one was. */
function where(f, g, cand) {
  const open = u => u.filter(i => !g[i]).length, kind = u => (C.BOXES.includes(u) ? 'box' : 'line');
  if (/quad/.test(f.id)) { note(f.id, 'in a ' + kind(f.units[0])); note(f.id, open(f.units[0]) + ' open squares'); }
  if (f.id === 'naked_quad') note(f.id, f.cells.map(i => cand[i].size).sort().join('') + ' marks');
  if (f.id === 'jellyfish') { note(f.id, 'by ' + f.region.split(' ')[0]); note(f.id, g.filter(v => v === f.digits[0]).length + ' of the digit placed'); }
  if (f.id === 'xyz_wing') { note(f.id, f.elims.length + ' go'); note(f.id, f.wings.filter(w => C.boxOf(w) === C.boxOf(f.pivot)).length + ' wings in the hinge’s box'); }
}

for (let n = 0; n < count; n++) {
  const puzzle = G.makePuzzle(rand), g = puzzle.slice(), notes = C.baseCandidates(g), used = new Set();
  let past = false;
  while (g.some(v => !v)) {
    let f = T.cheapest(g, notes);
    if (!f) {
      past = true;
      const all = M.findAll(g, notes, { base: [] }).findings;
      f = all[0];
      if (!f) { stuck++; break; }
      const cand = T.effective(g, notes);
      if (!used.has(f.id)) where(f, g, cand);
      used.add(f.id);
      if (out) boards.push(JSON.stringify({ id: f.id, p: puzzle.join(''), g: g.join(''), c: cand.map((s, i) => (g[i] ? '' : [...s].sort().join(''))),
        cells: f.cells, elims: f.elims.map(e => [e.cell, e.digit]), region: f.region, also: [...new Set(all.slice(1).map(x => x.id))] }));
    }
    if (f.placement) {
      g[f.placement.cell] = f.placement.digit; notes[f.placement.cell] = new Set();
      C.PEERS[f.placement.cell].forEach(x => notes[x].delete(f.placement.digit));
    } else f.elims.forEach(e => notes[e.cell].delete(e.digit));
  }
  if (past) hard++;
  used.forEach(id => { need[id] = (need[id] || 0) + 1; });
}
if (out) fs.writeFileSync(out, boards.join('\n') + '\n');
console.log(JSON.stringify({ seed, count, hard, stuck, need, facts }, null, 1));
