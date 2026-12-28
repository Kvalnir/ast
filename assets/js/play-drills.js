/* play-drills.js — The Play page, part 4 of 10: a real puzzle wound on to the move you asked to
   practise, and Name it, which is ten of those without the name. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const C = window.SudokuCore, T = window.SudokuTech, BANK = window.SUDOKU_BANK,
        I = window.SudokuImport, M = window.SudokuMaster, TIER = window.SudokuTier,
        Mo = window.SudokuMotion, Ga = window.SudokuGame;
  const { onMaster, S, STEP, NAMES, MASTER, DRILLS, noTally, LESSON, lessonHref, blank, bury, allFindings,
        recompute, article, flash } = P.before;
  const { standing, setAside, stopLooking, stopReplay, renderRecord, render, importPanel, cancelCapture } = P.later;

  /* ---------------- drills ---------------- */
  /* Fast-forward a real puzzle to a position where `id` is the move to find.
     Pass 1 wants it to be the cheapest thing available. Pass 2 settles for a
     position with no singles left, which is still a fair hunt.

     Several positions per technique, not the first one: a drill you can run
     twice and see the same board is a drill you memorise, and Name it deals
     ten in a row. The walk stops once it has WANT pass-1 positions from
     different puzzles, and the list is cached per technique and tier, so the
     cost is paid once. WANT is ten because that is what the bank can give the
     rarest Advanced pattern — ten of the thirty-two carry an XY-Wing — and four
     positions of the one technique you are drilling on purpose is a set you
     know by heart in an afternoon. The common techniques stop early anyway;
     the rare ones walked the whole bank before and still do.

     A master technique walks with both tiers' detectors, but only consults the
     master ones where no single is available — an Advanced move always
     outranks a master one, so that is the only place a master target could be
     the cheapest thing on the board. */
  /* The bank is tagged with the generator's names; map them to the detector ids. */
  const BANK_TAG = {
    naked_pair: 'naked_2', hidden_pair: 'hidden_2',
    naked_triple: 'naked_3', hidden_triple: 'hidden_3'
  };
  /* Every technique a puzzle needs that has a lesson, by the names used here. */
  const FROM_TAG = {};
  Object.keys(BANK_TAG).forEach(id => { FROM_TAG[BANK_TAG[id]] = id; });
  const techs = p => [...new Set((p.t || []).concat(p.adv || [], p.mst || []))]
    .map(t => FROM_TAG[t] || t).filter(id => lessonHref(id));
  /* The bank is chosen for the first nine, and nothing in it ever comes down to
     any of these, so they bring puzzles of their own. Made with gen.js, each with
     one solution and finished by the two tiers between them; the walk below checks
     the position as it does any other. The list is tools/rare.json, which the figures
     for a jellyfish are drawn from as well. */
  const RARE = {
    naked_quad: [
      '005800900090000210210000000001003560400005020050000000000300040007050600320470000',
      '000070064004500000000000820067005900050040003009700081080003096090480010000600000',
      '200300051900000002750000900100000705009000000403006010000250468000600000000004500',
      '040005700900020000700008102000400018005000000013000004000960200000800009000002065',
      '300050000019006000006080500000017006000400000020000070090300008061000004030105097',
      '370908004960000000000000080000000000701000420430006070000090000000052000050600138'
    ],
    hidden_quad: [
      '000720008030890460000000003000006000040000007890300640000000000705400302028000700',
      '700000890000000650000000003900007400610804000000031005028100000090053080060002500',
      '000000409000260005006130000000790030901003080600400000102000700700000590050000000',
      '710540060000300800040600000000400050006830709900000100020100000000000406000000027',
      '080020530020906000000800091010500000098000010236000000070409000400207800000000000',
      '601005700000810003000900000008002040710034000000000102009000070000000006275000408'
    ],
    xyz_wing: [
      '000056000000000080400730000340009000000260407700003000530800040001000009000607005',
      '000942000002007840000000000010000290380000007709800001030010902600098030000000005',
      '360402000000010020500000009007000000000060100000000540092100006700008010050000007',
      '001060007060000840000090205730016000000029100906000400003082009008000000090070000',
      '000900005800000302000085407729504000010000000060792000040000031900306700000000000',
      '004005000000000900200030400006013000120004380403008060040290000078500030000000000'
    ],
    jellyfish: [
      '040018000271300000005000000800900610000000403020067005000000360000702004000000052',
      '002000500410000000050006108089001042000000800005008030000050090100600000060700000',
      '100070040084000005500090007000700031008059000000000020005008006010020090300000000',
      '100040020007000100060000407800270500940000000002500000000005001020680700030000860',
      '217600000000000670090003000009000760000020018800000000000980002003270100000100400',
      '000915400000030000054000020017020000305000007000004180030080000070000014002007008'
    ],
    unique_rect: [
      '030500000000000760008107052000809400070000020050400008000000004200000310060002000',
      '104000000020040070000000500030005000708004001000230050890000100000620000006000008',
      '040000005000400020170000040000053200000000908009010060830020670056008003000000500',
      '000000001250000800001000064006027040004003005000060000500900007090308000300006080',
      '300000000040000518000289000450000830000005100076000000503040026000006000020308000',
      '000500008010000000300180000080000009007625000020900040290000530600003090000060010'
    ],
    aic: [
      '000503000000680040200000600000000003007230050010070098009000000603002010045007000',
      '000090000000500060852407003700008000000900010091005307008200000200000005000030070',
      '040000000000008002600010987003000020000401000000700009050090003006000800834000500',
      '000403000584000010009010600000004030000057900800090000710506000000900500006030200',
      '060090050007000030580000000001000400004709080000005000895070300000008004070050002',
      '602001000085004721000500003254000900060005307300010000003000004000403109040002000'
    ]
  };
  /* A puzzle from nothing but its digits, or null if they are not one. */
  function known(p, master) {
    const g = C.parse(p), sol = C.solve(g, 1)[0];
    return sol ? I.describe(p, sol.join(''), I.walk(g, null, 0, master), master) : null;
  }
  const rare = id => (RARE[id] || []).map(p => known(p, M));
  const WANT = 10;
  const drillCache = new Map();
  function drillsFor(id) {
    const key = id + (MASTER.includes(id) ? ':master' : '');
    if (drillCache.has(key)) return drillCache.get(key);
    const master = MASTER.includes(id);
    const found = [], relaxed = [];
    const tag = BANK_TAG[id] || id;
    /* tagged puzzles first, but never filter them out entirely — a technique can
       show up in a puzzle that doesn't strictly require it */
    const own = rare(id);
    const order = own.length ? own
      : BANK.filter(p => p.t.includes(tag)).concat(BANK.filter(p => !p.t.includes(tag)));
    for (const p of order) {
      if (found.length >= WANT) break;
      const grid = C.parse(p.p), sol = C.parse(p.s);
      let notes = C.baseCandidates(grid);
      let took = false;
      for (let step = 0; step < 400 && !took; step++) {
        let findings = T.findAll(grid, notes).findings;
        if (master && !findings.some(f => f.placement)) findings = allFindings(grid, notes, true);
        if (!findings.length) break;
        const target = findings.find(f => f.id === id);
        if (target) {
          const cheaper = findings.filter(f => f.rank < target.rank);
          const others = [...new Set(findings.filter(f => f.id !== id).map(f => f.id))];
          const snap = {
            puzzle: p, grid: grid.slice(), sol,
            notes: notes.map(s => new Set(s)), others
          };
          if (!cheaper.length) { found.push(snap); took = true; }
          else if (!cheaper.some(f => f.placement) && relaxed.length < WANT &&
                   !relaxed.some(r => r.puzzle === p)) relaxed.push(snap);
        }
        const f = findings[0];
        if (f.placement) {
          grid[f.placement.cell] = f.placement.digit;
          notes[f.placement.cell] = new Set();
          C.PEERS[f.placement.cell].forEach(x => notes[x].delete(f.placement.digit));
        } else f.elims.forEach(e => notes[e.cell].delete(e.digit));
      }
    }
    const list = found.length ? found : relaxed;
    drillCache.set(key, list);
    return list;
  }
  function buildDrill(id, avoid) {
    const list = drillsFor(id);
    if (!list.length) return null;
    /* Not the one just shown, where there is a choice. */
    const pool = list.length > 1 && avoid ? list.filter(d => d !== avoid) : list;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /* Put a drill position on the board. Shared by the drills and Name it, which
     differ only in whether the technique is announced. */
  function placeDrill(d) {
    stopLooking();
    S.puzzle = d.puzzle;
    S.given = C.parse(d.puzzle.p).map(v => v > 0);
    S.grid = d.grid.slice();
    S.sol = d.sol.slice();
    S.notes = d.notes.map(s => new Set(s));
    S.off = blank(); S.hi = blank(); S.under = bury();
    S.wrong = new Array(81).fill(false);
    S.history = []; S.future = []; S.sel = []; S.focus = null; S.hint = S.pick = null; S.level = 0; S.card = false;
    S.solved = false; S.noteCheck = null; S.mark = []; S.report = null;
    S.tally = noTally(); S.checkedAt = null;
    S.from = { grid: d.grid.slice(), notes: d.notes.map(s => [...s]) };
    S.drill = true; S.own = false; S.result = null; S.ms = 0;
    S.replay = null; S.log = S.seen = null; S.moved = 0; S.helped = [];
    recompute();
  }

  const KEPT = 'The puzzle you were on is kept: press Back to my puzzle, or find it under New game.';
  let lastDrill = null;
  function startDrill(id) {
    if (S.capture) cancelCapture();
    stopReplay();
    if (S.quiz) stopQuiz();
    const aside = setAside(standing());
    importPanel('start');
    I.clearHash();
    const d = buildDrill(id, lastDrill);
    if (!d) { flash('No position with ' + article(NAMES[id]) + NAMES[id] + ' in the current bank.', 'warn'); return; }
    lastDrill = d;
    placeDrill(d);
    const also = (d.others || []).filter(x => x !== id);
    flash('No singles left on this board. ' + article(NAMES[id]).replace(/^./, c => c.toUpperCase()) +
      NAMES[id] + ' is there to be found' +
      (also.length ? ', alongside ' + also.map(x => NAMES[x]).join(', ') : '') +
      '. Look for it before you ask for hints.' +
      (aside ? ' ' + KEPT : ''));
    Mo.toTop();
  }

  /* A lesson links to its own drill: trainer.html#drill=x-wing, by the name the
     lesson has in its own address. A master technique brings its tier with it. */
  const DRILL_FOR = {};
  DRILLS.forEach(id => { if (LESSON[id]) DRILL_FOR[LESSON[id]] = id; });
  if (M) MASTER.forEach(id => { if (M.LESSON[id]) DRILL_FOR[M.LESSON[id]] = id; });
  function readDrill() {
    const m = /[#&]drill=([\w-]+)/.exec(window.location.hash);
    return m && Object.prototype.hasOwnProperty.call(DRILL_FOR, m[1]) ? DRILL_FOR[m[1]] : null;
  }
  function drillFromLink(id) {
    if (MASTER.includes(id) && !onMaster() && TIER) TIER.set('master');
    startDrill(id);
  }

  /* ---------------- name it ----------------
     The gallery made live: ten drill positions in a row, the technique
     withheld, and the coach's chip row turned into the answers. A round is
     right if the pattern you named is on the board at all — a drill position
     often holds two, and naming the other one is not a mistake. The target is
     drawn after you answer, right or wrong, because a wrong answer with the
     right one shown is the lesson. */
  const ROUNDS = 10;
  function quizPool() { return DRILLS.concat(onMaster() ? MASTER : []); }
  function startQuiz() {
    stopReplay();
    importPanel('start');
    I.clearHash();
    setAside(standing());
    S.quiz = { n: 0, score: 0, target: null, answered: null, ok: false, misses: [], last: null };
    S.inspect = false; S.report = null;
    quizRound();
  }
  function quizRound() {
    const q = S.quiz, pool = quizPool();
    let d = null, id = null;
    for (let tries = 0; !d && tries < 12; tries++) {
      id = pool[Math.floor(Math.random() * pool.length)];
      d = buildDrill(id, q.last);
    }
    if (!d) { S.quiz = null; flash('Couldn’t find a drill position in the puzzle bank.', 'warn'); render(); return; }
    q.n++; q.target = id; q.answered = null; q.ok = false; q.last = d;
    placeDrill(d);
    /* What is there to be named, before anything is done to the board. Crossing
       off what the pattern removes leaves nothing for the coach to find, and the
       right answer used to be marked wrong. */
    q.found = S.findings;
    flash('');
    Mo.toTop();
  }
  function quizAnswer(id) {
    const q = S.quiz;
    if (!q || q.answered) return;
    const present = new Set(q.found.filter(f => f.rank > 2).map(f => f.id));
    q.answered = id;
    q.ok = present.has(id);
    if (q.ok) q.score++; else q.misses.push(q.target);
    Ga.helped(q.ok ? 'alone' : 'missed', [q.ok ? id : q.target]);
    renderRecord();
    /* Draw what was there — the one you named if it was, otherwise the target. */
    S.pick = q.found.find(f => f.id === (q.ok ? id : q.target)) || null;
    S.level = S.pick ? STEP.SQUARES : 0;
    S.mine = S.took = false;
    render();
  }
  function quizNext() {
    const q = S.quiz;
    if (!q) return;
    if (q.n >= ROUNDS) { q.done = true; S.pick = null; S.level = 0; render(); return; }
    quizRound();
  }
  function stopQuiz() {
    S.quiz = null; S.pick = null; S.level = 0;
    flash('');
    render();
  }

  P.give({ BANK_TAG, techs, RARE, known, placeDrill, KEPT, startDrill, readDrill, drillFromLink,
        ROUNDS, quizPool, startQuiz, quizAnswer, quizNext, stopQuiz });
})();
