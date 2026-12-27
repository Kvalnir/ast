/* The coach's reasoning and the way records are put together, with no page at all. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
globalThis.window = globalThis;
['core', 'techniques', 'master', 'bank', 'import', 'gen', 'game', 'replay', 'keep'].forEach(f => require(path.join(ROOT, 'assets/js', f + '.js')));
const C = SudokuCore, T = SudokuTech, M = SudokuMaster, Ke = SudokuKeep, BANK = SUDOKU_BANK;
/* Puzzles the first nine can't finish, by what each needs. */
const NEEDY = require(path.join(ROOT, 'tools/rare.json'));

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

test('the puzzles kept for a drill need what they are kept for', () => {
  const page = require('fs').readFileSync(path.join(ROOT, 'assets/js/play-drills.js'), 'utf8').match(/const RARE = (\{[\s\S]*?\n {2}\});/)[1];
  assert.deepEqual(new Function('return ' + page)(), NEEDY);
  for (const id in NEEDY) for (const p of NEEDY[id]) {
    const start = C.parse(p);
    assert.equal(C.solve(start, 2).length, 1, p);
    const walk = SudokuImport.walk(start, null, 0, M);
    assert.equal(walk.filled, 81, id + ' ' + p);
    assert.ok(walk.played.some(x => x[0] === id), id + ' isn’t needed in ' + p);
  }
});

test('the lessons’ boards are what the lessons say', () => {
  execFileSync('node', [path.join(ROOT, 'tools/check-lessons.js')], { stdio: 'pipe' });
});

/* The check board's end of it, both ways about: a pattern the coach finds is never
   refused, and a yes never strikes a digit that is right. Puzzles with nothing left
   to take out are where the harder patterns are, so these are made on the spot. The
   quads and the jellyfish are rarer than that, so each brings one that needs it. */
test('Check agrees with the coach about every pattern it finds', () => {
  let seed = 11;
  const any = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * n); };
  const mixed = list => { for (let i = list.length - 1; i > 0; i--) { const j = any(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const met = {};
  const made = () => {
    const start = new Array(81).fill(0);
    [0, 4, 8].forEach(b => { const v = mixed([1, 2, 3, 4, 5, 6, 7, 8, 9]); C.BOXES[b].forEach((i, k) => { start[i] = v[k]; }); });
    const grid = C.solve(start, 1)[0].slice();
    mixed([...grid.keys()]).forEach(i => { const d = grid[i]; grid[i] = 0; if (C.solve(grid, 2).length > 1) grid[i] = d; });
    return grid;
  };
  for (let n = 0; n < 43; n++) {
    const grid = n < 40 ? made() : C.parse(NEEDY[['naked_quad', 'hidden_quad', 'jellyfish'][n - 40]][0]);
    const [answer] = C.solve(grid, 1), notes = C.baseCandidates(grid);
    for (let step = 0; step < 200; step++) {
      const easy = T.findAll(grid, notes).findings, hard = M.findAll(grid, notes, { base: easy }).findings;
      const [f] = easy.concat(hard);
      if (!f) break;
      if (!f.placement) easy.concat(hard).forEach(x => {
        if (x.id === 'bug' || x.id === 'hidden_triple') return;   /* not on the page */
        met[x.id] = (met[x.id] || 0) + 1;
        const ask = marks => (M.NAME[x.id] ? M : T).audit(marks, x.id, x.cells, grid), full = ask(notes);
        const alone = ask(notes.map((s, i) => (x.cells.includes(i) ? s : new Set())));
        const which = x.id + ' at ' + x.cells.map(C.cellName).join(', ') + ' in ' + grid.join('');
        assert.equal(full.verdict, x.id === 'unique_rect' ? 'maybe' : 'yes', which);
        assert.notEqual(alone.verdict, 'no', which + ', on its own');
        full.kills.forEach(k => assert.notEqual(answer[k.cell], k.digit, which));
      });
      if (f.placement) {
        const { cell, digit } = f.placement;
        grid[cell] = digit; notes[cell] = new Set();
        C.PEERS[cell].forEach(p => notes[p].delete(digit));
      } else f.elims.forEach(e => notes[e.cell].delete(e.digit));
    }
  }
  const missing = Object.keys(T.NAME).concat(Object.keys(M.NAME)).filter(id => !/single|bug|hidden_triple/.test(id) && !met[id]);
  assert.deepEqual(missing, [], 'none of these came up');
});

test('Check tries every reading before it says no, and counts a pattern’s own squares', () => {
  const ask = (id, typed, picked) => {
    const at = name => (name[0] - 1) * 9 + (name[1] - 1), notes = Array.from({ length: 81 }, () => new Set());
    Object.entries(typed).forEach(([k, v]) => [...v].forEach(d => notes[at(k)].add(Number(d))));
    return (M.NAME[id] ? M : T).audit(notes, id, (picked || Object.keys(typed)).map(at), new Array(81).fill(0));
  };
  /* A 2 elsewhere in the box says nothing about the 5s. */
  const five = ask('pointing', { 11: '25', 12: '25', 33: '2' }, ['11', '12']);
  assert.deepEqual([five.verdict, five.digits], ['maybe', [5]]);
  assert.equal(ask('pointing', { 11: '25', 12: '25', 33: '25' }, ['11', '12']).verdict, 'no');
  /* Hidden in the row, whatever else is in the box, and not in either. */
  assert.equal(ask('hidden_pair', { 11: '123', 12: '124', 21: '19' }, ['11', '12']).verdict, 'maybe');
  assert.equal(ask('hidden_pair', { 11: '123', 12: '124', 21: '19', 19: '2' }, ['11', '12']).verdict, 'no');
  /* Three of a digit in the line, and one of the three is another square of the pattern. */
  assert.equal(ask('kite', { 11: '3', 15: '3', 16: '3', 25: '3' }).verdict, 'no');
  assert.equal(ask('w_wing', { 22: '59', 84: '59', 82: '5', 81: '5', 93: '5' }, ['22', '84', '82', '81']).verdict, 'no');
  /* Five in the box and the two ends of the link. */
  assert.equal(ask('empty_rect', { 14: '8', 15: '8', 16: '8', 25: '8', 35: '8', 13: '8', 93: '8' }).verdict, 'maybe');
  /* A two-mark square on the weak side of a chain, and a ring that can't all be links. */
  assert.equal(ask('aic', { 11: '123', 15: '13', 55: '35', 51: '356' }).verdict, 'maybe');
  const ring = ask('colouring', { 11: '3', 15: '3', 55: '3', 52: '3', 32: '3' });
  assert.deepEqual([ring.verdict, ring.kills], ['maybe', []]);
  /* A smaller one inside is what it is, and it says which: three in one row, a pair among three, two rows of three that
     are an X-Wing, a line of a kite all in the box, one fin with no corner. */
  const no = (id, typed, why, picked) => { const r = ask(id, typed, picked); assert.equal(r.verdict, 'no', id); assert.match(r.conditions.filter(c => c.state === 'bad').map(c => c.text).join(' '), why); };
  no('xy_wing', { 11: '12', 12: '23', 13: '13' }, /in row 1, so this is a naked triple/);
  no('xyz_wing', { 11: '123', 12: '23', 13: '13' }, /in row 1, so this is a naked triple/);
  no('xy_chain', { 11: '12', 12: '23', 13: '13' }, /in row 1, and they hold only 1\/2\/3, so this is a naked triple/);
  no('xy_chain', { 11: '12', 13: '23', 15: '34', 18: '14' }, /in row 1, .*so this is a naked quad/);
  assert.equal(ask('xy_chain', { 11: '12', 14: '23', 44: '34', 41: '14' }).verdict, 'yes', 'its ends may see each other');
  no('naked_triple', { 11: '12', 12: '12', 13: '123' }, /r1c1 and r1c2 hold only 1\/2, so they’re a naked pair/);
  no('naked_quad', { 11: '12', 12: '23', 13: '13', 14: '1234' }, /a naked triple without the rest/);
  no('hidden_quad', { 11: '126', 12: '127', 13: '348', 14: '349' }, /The 1 and 2 only fit r1c1 and r1c2, so they’re a hidden pair/);
  no('swordfish', { 11: '5', 14: '5', 31: '5', 34: '5', 74: '5', 77: '5' }, /Rows? 1 and row 3 have all their 5s in the same two columns, so they’re an X-Wing/i);
  no('kite', { 11: '3', 12: '3', 23: '3', 73: '3' }, /both its spots in box 1, so that’s claiming/);
  no('finned', { 11: '4', 17: '4', 51: '4', 58: '4' }, /a skyscraper/);
  assert.equal(ask('finned', { 21: '4', 27: '4', 51: '4', 58: '4', 59: '4' }).verdict, 'maybe', 'two fins and no corner');
  /* Four squares: five digits between them, and then four with the row's others known and not. */
  assert.equal(ask('naked_quad', { 11: '12', 12: '23', 13: '34', 14: '45' }).verdict, 'no');
  const quad = ask('naked_quad', { 11: '12', 12: '23', 13: '34', 14: '14', 15: '29' }, ['11', '12', '13', '14']);
  assert.deepEqual([quad.verdict, quad.kills.map(k => k.digit)], ['yes', [2]]);
  const row = Object.fromEntries([15, 16, 17, 18, 19].map(k => [k, '56789'])), four = { 11: '127', 12: '23', 13: '349', 14: '14' };
  const deep = ask('hidden_quad', { ...row, ...four }, ['11', '12', '13', '14']);
  assert.deepEqual([deep.verdict, deep.kills.map(k => k.digit)], ['yes', [7, 9]]);
  assert.equal(ask('hidden_quad', { ...row, ...four, 19: '49' }, ['11', '12', '13', '14']).verdict, 'no');
  /* What sees both wings keeps the digit unless it sees the hinge as well. */
  const bent = ask('xyz_wing', { 15: '123', 24: '13', 19: '23', 14: '37', 16: '39', 27: '35' }, ['15', '24', '19']);
  assert.deepEqual([bent.verdict, bent.kills.map(k => k.cell)], ['yes', [3, 5]]);
  assert.equal(ask('xyz_wing', { 15: '123', 24: '13', 19: '25' }).verdict, 'no');
  /* One mark in it is a digit to write in, not half of a pair. */
  assert.equal(ask('naked_pair', { 11: '1', 12: '12' }).verdict, 'no');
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

/* ---- the Practise pages' stock of positions ---- */
const fs = require('fs');
const FIGURES = Object.assign({}, ...['figures', 'figures-master'].map(f => {
  require(path.join(ROOT, 'assets/js', f + '.js'));
  return window.SUDOKU_FIGURES;
}));
require(path.join(ROOT, 'assets/js/fresh.js'));
const F = SudokuFresh;
const unescape = s => s.replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

test('a fresh figure is drawn as the ones on the page are', () => {
  let seen = 0;
  for (const page of ['gallery', 'master-gallery']) {
    const html = fs.readFileSync(path.join(ROOT, page + '.html'), 'utf8');
    for (const key in FIGURES) {
      const { id, yes, no } = FIGURES[key], sec = html.split('<section class="view galsec" id="' + id + '"')[1];
      if (!sec) continue;
      const all = yes.map(x => [x, true]).concat(no.map(x => [x, false]))
        .map(([x, ok]) => ({ ok, fig: F.deal(key, x) })).map(({ ok, fig }) => [F.draw(fig), fig.cap, ok ? 'yes' : 'no', fig.warm].join('\n'));
      const shown = [...sec.split('</section>')[0].matchAll(/<figure class="spot(?: drawn)?".*?<\/span>(<div class="miniwrap">.*?)<\/button><figcaption class="figcap"><span class="cold">(.*?)<\/span><span class="warm (yes|no)">(.*?)<\/span><\/figcaption>/g)];
      assert.equal(shown.length, 9, id);
      shown.forEach(m => { assert.ok(all.includes([m[1], unescape(m[2]), m[3], F.said(unescape(m[4]), F.SAME)].join('\n')), id + ': ' + m[4]); seen++; });
    }
  }
  assert.equal(seen, 21 * 9);
});

/* The coach's own detectors, on what fresh.js makes. A figure of one digit shows
   everywhere it can go, so there is enough in it to ask them. */
test('a fresh figure is still what it says it is', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const one = f => f.elims.map(e => e.cell + ':' + e.digit).sort().join();
  const FIND = {
    jellyfish: M.jellyfish, finned: M.finnedFish, kite: M.kite, empty_rect: M.emptyRect, colouring: M.colouring
  };
  const sets = (fig, i) => fig.cells.get(i).faces[0].map(x => x[0]);
  let asked = 0;
  for (const key in FIGURES) for (const ok of [true, false]) for (const item of FIGURES[key][ok ? 'yes' : 'no']) for (let k = 0; k < 4; k++) {
    const fig = F.deal(key, item, F.swap(rnd)), say = key + ': ' + fig.warm;
    /* Nothing pointed at by name is missing from the picture. */
    for (const m of fig.warm.matchAll(/r(\d)c(\d)/g)) assert.ok(fig.cells.has((m[1] - 1) * 9 + (m[2] - 1)), say);
    const shown = [...fig.cells.entries()], gone = shown.flatMap(([i, c]) => c.faces[c.faces.length - 1] === '·' ? [] : c.faces[c.faces.length - 1].filter(x => x[1] || c.cls === 'x').map(x => i + ':' + x[0])).sort().join();
    assert.equal(!!gone, ok, say);
    if (/^the \ds$/.test(fig.cap)) {
      const d = +fig.cap[4], grid = new Array(81).fill(0), notes = grid.map(() => new Set([d % 9 + 1]));
      shown.forEach(([i, c]) => { if (c.cls === 'p') { grid[i] = d; notes[i] = new Set(); } else notes[i].add(d); });
      const found = FIND[key] ? FIND[key](grid, notes) : T.findAll(grid, notes).findings.filter(f => f.id === key);
      assert.equal(ok ? found.some(f => one(f) === gone) : found.length === 0, true, say);
      asked++;
    } else if (key === 'xy_wing' || key === 'naked_pair') {
      const two = shown.filter(([, c]) => c.cls !== 'p' && c.faces[0].length === 2).map(([i]) => i), S = i => sets(fig, i);
      const wings = two.flatMap(p => two.flatMap(a => two.filter(b => a < b && C.PEERS[p].has(a) && C.PEERS[p].has(b)).map(b => [p, a, b])))
        .filter(([p, a, b]) => new Set([].concat(S(p), S(a), S(b))).size === 3 && new Set([S(p), S(a), S(b)].map(String)).size === 3);
      const pairs = two.flatMap(a => two.filter(b => a < b && String(S(a)) === String(S(b))));
      assert.equal((key === 'xy_wing' ? wings : pairs).length > 0, ok, say);
      asked++;
    } else if (/quad/.test(key)) {
      /* The whole of the row, column or box is there, so the same can be asked of it. A square of
         too many marks to print is a dot in a naked quad's, and never part of one. */
      const open = shown.filter(([, c]) => c.cls !== 'p').map(([i]) => i), full = i => fig.cells.get(i).faces[0] === '·';
      const fours = list => list.flatMap((a, w) => list.slice(w + 1).flatMap((b, x) => list.slice(w + x + 2).flatMap((c, y) => list.slice(w + x + y + 3).map(d => [a, b, c, d]))));
      const some = key === 'naked_quad'
        ? fours(open.filter(i => !full(i))).some(q => new Set(q.flatMap(i => sets(fig, i))).size === 4)
        : fours([1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => open.some(i => sets(fig, i).includes(d)))).some(q => open.filter(i => sets(fig, i).some(d => q.includes(d))).length === 4);
      assert.equal(shown.length, 9, say);
      assert.equal(some, ok, say);
      asked++;
    } else if (key === 'xyz_wing') {
      const S = i => sets(fig, i), of = n => shown.filter(([, c]) => c.cls !== 'p' && c.faces[0].length === n).map(([i]) => i);
      const wings = of(3).flatMap(h => of(2).flatMap(a => of(2).filter(b => a < b && [a, b].every(w => C.PEERS[h].has(w) && S(w).every(d => S(h).includes(d))) && String(S(a)) !== String(S(b))).map(b => [h, a, b])))
        .filter(([h, a, b]) => { const z = S(a).find(d => S(b).includes(d)); return shown.some(([i]) => i !== h && i !== a && i !== b && [h, a, b].every(w => C.PEERS[i].has(w)) && S(i).includes(z)); });
      assert.equal(wings.length > 0, ok, say);
      asked++;
    }
  }
  assert.ok(asked > 1300, 'only ' + asked + ' asked');
});
