/* hero.js: the two finished puzzles the first pages open with, as pictures.
 *
 *   node tools/hero.js
 *
 * Writes tools/heroes.json, which build.py and master_build.py put into their pages.
 * They are drawn by the code that draws yours, assets/js/prints.js, from two of the
 * puzzles in the bank, filled in the order the coach would find the digits. Run it
 * when prints.js changes, or to choose other puzzles.
 */
'use strict';
const fs = require('fs'), path = require('path');
global.window = global;
['core', 'techniques', 'master', 'bank', 'replay', 'prints'].forEach(f => require(path.join(__dirname, '../assets/js', f + '.js')));
const C = global.SudokuCore, T = global.SudokuTech, M = global.SudokuMaster, Re = global.SudokuReplay, Pr = global.SudokuPrints;

/* A log of the puzzle solved simplest move first, one digit to a move. */
function solve(p) {
  const g = C.parse(p), notes = C.baseCandidates(g), log = [[0]];
  for (;;) {
    const base = T.findAll(g, notes).findings, f = base[0] || M.findAll(g, notes, { base }).findings[0];
    if (!f) return log;
    if (f.placement) {
      const { cell, digit } = f.placement;
      g[cell] = digit;
      notes[cell] = new Set();
      C.PEERS[cell].forEach(q => notes[q].delete(digit));
      log.push([log.length, 0, Re.WRITE * 729 + cell * 9 + digit - 1]);
    } else f.elims.forEach(e => notes[e.cell].delete(e.digit));
  }
}

function hero(at, level, name) {
  const r = Pr.read(global.SUDOKU_BANK[at].p, solve(global.SUDOKU_BANK[at].p));
  if (r.how.includes(null)) throw new Error('puzzle ' + at + ' is not finished');
  return Pr.picture(level, r, name);
}

fs.writeFileSync(path.join(__dirname, 'heroes.json'), JSON.stringify({
  challenging: hero(16, 'challenging', 'The print of a finished puzzle: nine rows of nine shapes, one colour to each digit'),
  master: hero(24, 'master', 'The print of a finished puzzle, in the Master colours: nine rows of nine shapes, one colour to each digit')
}, null, 1) + '\n');
