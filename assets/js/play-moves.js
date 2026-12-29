/* play-moves.js — The Play page, part 2 of 10: everything that changes the board. A digit, a mark,
   Undo, and Autoclear. What a digit does to the notes is core.js, for both boards. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const C = window.SudokuCore, Mo = window.SudokuMotion, Fo = window.SudokuFollow;
  const { S, plural, cells, live, lastSel, light, isWrong, judge, blank } = P.before;
  const { recompute, flash, computeReport, listed, render, captureRefresh, captureEnter } = P.later;

  /* ---------------- history ---------------- */
  const layers = () => ({
    grid: S.grid.slice(), wrong: S.wrong.slice(),
    /* `given` never moves during play, but it is what capture mode is
       editing, so undo has to carry it. */
    given: S.given.slice(), own: S.own, log: S.log, seen: S.seen,
    notes: S.notes.map(s => [...s]),
    off: S.off.map(s => [...s]),
    hi: S.hi.map(s => [...s]),
    under: S.under.map(s => [...s]), hint: S.hint
  });
  /* Before every move. A new one is a new way forward, so whatever Redo was
     holding goes. */
  function snapshot() {
    S.history.push(layers());
    if (S.history.length > 200) S.history.shift();
    S.future = [];
    S.moved = Date.now();
    S.did = {};   // and what it was, from whoever is making it: see follow() in play-coach.js
  }
  /* The two are one step in opposite directions: what is on the board goes on
     the far pile, and the top of the near one comes back. */
  function step(from, to) {
    const h = from.pop(); if (!h) return;
    to.push(layers());
    S.grid = h.grid; S.wrong = h.wrong; S.given = h.given; S.own = h.own;
    S.log = h.log; S.seen = h.seen; S.moved = Date.now();
    S.notes = h.notes.map(a => new Set(a));
    S.off = h.off.map(a => new Set(a));
    S.hi = h.hi.map(a => new Set(a));
    S.under = h.under.map(a => new Set(a));
    S.solved = false; S.noteCheck = null;
    S.hint = Fo.back(h.hint, S.hint); S.mine = !!(S.hint && S.hint.end);
    if (S.capture) { captureRefresh(); return; }
    judge();   // Autocheck may have been switched since that step was taken
    recompute();
  }
  const undo = () => step(S.history, S.future), redo = () => step(S.future, S.history);

  /* ---------------- moves ---------------- */
  /* Clicking the selected square again drops the selection. The focus goes with
     it only when this square is what lit it — a focus you set deliberately on
     the focus pad outlives the square you happened to be sitting on. */
  /* A tap moves the selection to that square. Adding to it takes something
     deliberate — the Select multiple toggle, a held shift or ctrl, or a drag —
     because the common case by far is one square at a time, and having to
     clear the last one before choosing the next made every entry cost two taps.

     Tapping the one square already selected still drops it, so there is a way
     back to nothing selected that does not need a second control. */
  function select(i, add) {
    const k = S.sel.indexOf(i);
    if (k >= 0) {
      if (S.focus && S.focus === S.grid[i]) S.focus = null;
      S.sel.splice(k, 1);
    } else if (add) S.sel.push(i);
    else S.sel = [i];
    const l = lastSel();
    if (l !== null && S.grid[l]) light(S.grid[l], l);
    computeReport();
    render();
  }

  function moveTo(i) {
    S.sel = [i];
    if (S.grid[i]) light(S.grid[i], 'along');
    computeReport();
    render();
  }

  function deselect() {
    if (!S.sel.length) return;
    const l = lastSel();
    if (S.focus && S.focus === S.grid[l]) S.focus = null;
    S.at = l;
    S.sel = [];
    computeReport();
    render();
  }

  const placed = d => S.grid.filter(v => v === d).length;

  /* The pen writes into one square, the one selected: see press(). */
  function enter(d, keep) {
    if (S.capture) { captureEnter(d); return; }
    if (S.solved) return;
    const i = S.sel[0];
    if (S.given[i]) { Mo.play(cells[i].val, 'refuse'); return; }
    snapshot();
    const over = placed(S.lit) > 8;
    S.trail = [i];
    if (S.grid[i] === d) takeOut([i]);
    else {
      S.did = { wrote: [i, d] };
      /* News clears notes on entry, before judging whether the entry was right.
         They go rather than being crossed off: this is the board keeping itself,
         not a deduction of yours, and a board wearing three dozen automatic
         cross-offs would bury the handful you made yourself. Whatever the digit
         that was here had covered comes back first. */
      C.cover(S, i, d, S.autoRemove);
      if (d !== S.sol[i]) S.tally.slips++;
      S.wrong[i] = isWrong(i);
      /* The square is done, so the selection lets go of it — which is also what
         keeps ordinary play at one tap per square. The arrow keys carry on
         from here. */
      if (!keep) S.sel = [];
      S.at = i;
      /* Inside the same snapshot as the entry that caused it: one thing you
         did, one press of Undo to take it back. Its box only — see autoclear.
         Nothing follows from a digit that has just been struck out as wrong. */
      if (clears() && !S.wrong[i]) autoclear(houseOf([i]));
    }
    /* The number you lit stays lit: you are looking for 7s, saw a 6 on the way, and haven't finished
       with the 7s. The light goes along with what was written only when it is nobody's: nothing was
       lit, or what was had come along itself, or was the digit this square had, or is all placed. */
    if (S.lit === null || S.litBy === 'along' || S.litBy === i || (over && placed(S.lit) > 8)) light(S.grid[i] || null, 'along');
    S.noteCheck = null;
    recompute();
  }

  /* The left pad. Highlight or cross off digit d in every selected square that
     actually has it as a note.

     One press decides its direction from the whole selection: if every square
     in it already carries the mark the press takes the mark off, otherwise it
     puts it on. That is what makes a second press on a highlighted note clear
     it, and it stops a mixed selection flickering half on and half off.

     The buttons say what a tap does. Holding a key highlights whichever of them
     is on, so a hold always means the one thing. The pen's keys come here for
     theirs too. */
  function mark(d, held) {
    if (S.capture || S.solved) return;
    const how = held ? 'hi' : S.pencil;
    if (S.own && how === 'off') { jot(d); return; }
    const cells = S.sel.filter(i => !S.grid[i] && (S.notes[i].has(d) || (how !== 'erase' && missed(i, d))));
    if (!cells.length) {
      flash(S.sel.length
        ? 'No selected square has ' + (String(d) === '8' ? 'an ' : 'a ') + d + ' to mark.'
        : 'Tap the squares you want to mark first.', 'warn');
      return;
    }
    snapshot();
    let ruled = null;
    /* Erase takes the note away rather than marking it. Same effect on the
       position as a cross-off — the candidate is gone either way — but nothing
       is left on the square to press again, so getting it back is Undo, or Check
       my notes if it was the true one. That is the trade for a board that stays
       readable once you have finished reasoning about a square. */
    /* What a press of yours takes off, for the hint you may be working from. */
    const cross = list => { S.did = { cross: list.filter(i => live(i).has(d)).map(i => [i, d]) }; };
    if (how === 'erase') {
      cross(cells);
      cells.forEach(i => {
        S.notes[i].delete(d); S.off[i].delete(d); S.hi[i].delete(d);
      });
      if (clears()) autoclear(houseOf(cells));
      S.noteCheck = null;
      recompute();
      return;
    }
    /* One that Check my notes has asked for goes back in, whichever way it went. */
    const back = cells.filter(i => !S.notes[i].has(d)), fixed = cells.some(i => missed(i, d));
    back.forEach(i => S.notes[i].add(d));
    if (how === 'hi') {
      const at = meant(cells, d), allOn = lighted(cells, d), lit = at.filter(i => S.off[i].has(d) || !S.hi[i].has(d));
      /* A highlight changes nothing a hint is about, unless it brings a note back. */
      if (!at.some(i => S.off[i].has(d))) S.did = null;
      at.forEach(i => { S.off[i].delete(d); if (allOn) S.hi[i].delete(d); else S.hi[i].add(d); });
      if (!allOn && S.pairs) ruled = ruleOut(lit, d, at);
    } else {
      const allOn = back.length > 0 || cells.every(i => S.off[i].has(d));
      if (!allOn) cross(cells);
      cells.forEach(i => { if (allOn) S.off[i].delete(d); else S.off[i].add(d); });
      /* Crossing off changes the position, so anything it forces should fall out
         the same way it would after an entry. */
      if (!allOn && clears()) autoclear(houseOf(cells));
    }
    putRight(fixed);
    if (ruled) flash(ruled, '');
  }

  /* Which of these squares a highlight is for. A note that is crossed off has to
     come back to be highlighted, so with a lot of squares selected those are
     passed over: a drag down a row is not asking for what you ruled out. One or
     two were pointed at, and get what was asked for, whatever state they are in.
     Without that, a pair you had changed your mind about could not be changed:
     holding the one you were keeping and the one you had crossed off took the
     highlight off the first and did nothing for the second. */
  function meant(cells, d) {
    const still = cells.filter(i => !S.off[i].has(d));
    return S.sel.length > 2 && still.length ? still : cells;
  }

  /* What Check my notes has marked in red: d is the true digit of square i, and
     its notes have lost it. */
  const missed = (i, d) => !!S.noteCheck && S.noteCheck.includes(i) && S.sol[i] === d;
  /* A square whose notes have lost its true digit. None at all counts, except on
     a board of your own notes, where it means you haven't got to it. */
  const astray = i => !S.grid[i] && (!S.own || S.notes[i].size > 0) && !live(i).has(S.sol[i]);
  const wrongDigits = () => S.grid.map((v, i) => i).filter(i => S.grid[i] && S.grid[i] !== S.sol[i]);
  /* The end of a press on the notes. Putting one right leaves the others marked. */
  function putRight(fixed) {
    const left = fixed ? S.noteCheck.filter(astray) : [];
    S.noteCheck = left.length ? left : null;
    recompute();
    if (fixed) flash(left.length ? plural(left.length, 'square') + ' still to put right.' : 'That’s all of them back.', left.length ? 'warn' : 'good');
  }

  /* Two of a digit highlighted in a box say it is one of those two, so the rest
     of them in the box go, and where the two are in one row or column, the rest
     along that. Three or more say the same, and clear a line only if all of
     them are in it. It takes your word for it, as crossing them off by hand
     would, and it is the same press to Undo.

     `at` is what has just been lit. A pair from before that is still selected is
     left alone, so a note you have put back since stays back.

     Two held together are the pair, whatever else is highlighted. One held on its own
     makes a pair with what is highlighted in its box already. Either way the pair just
     made is the later word, and a highlight from before saves nothing: not in the
     box, and not further along the line, where two of a digit are often lit from
     working that box out. Only what is held along with the pair is kept.

     Several held along one line, in more boxes than one, are about the line. The
     digit is in one of them, so no box can be told it has it, and nothing goes.

     Two in a line but in different boxes are not a pair. They used to be, and a
     pair in row 5 above one in row 7 was read as two more down the columns,
     which cleared a box at the top that nobody had looked at.

     Taking a highlight off brings nothing back. Clearing the highlights when you
     have finished with them is the usual reason to, and what they ruled out is
     still ruled out. Returns what to say about it, or nothing if nothing went. */
  function ruleOut(at, d, held) {
    const has = i => !S.grid[i] && S.notes[i].has(d) && !S.off[i].has(d);
    const shows = i => has(i) && S.hi[i].has(d);
    const gone = new Set(), where = new Set(), pairs = [];
    const boxes = C.BOXES.filter(b => b.some(i => held.includes(i)));
    if (boxes.length > 1 && C.ROWS.concat(C.COLS).some(u => held.every(i => u.includes(i)))) return null;
    boxes.filter(b => b.some(i => at.includes(i))).forEach(b => {
      const mine = b.filter(i => held.includes(i)), two = mine.length > 1 ? mine : b.filter(shows);
      if (two.length < 2) return;
      pairs.push(...two);
      [b].concat(C.ROWS, C.COLS).filter(u => two.every(i => u.includes(i))).forEach(u => {
        const rest = u.filter(i => has(i) && !two.includes(i) && !held.includes(i));
        if (rest.length) where.add(C.unitName(u));
        rest.forEach(i => gone.add(i));
      });
    });
    if (!gone.size) return null;
    S.did = { cross: [...gone].map(i => [i, d]) };
    /* On a board of your own notes nothing is crossed off: see jot(). */
    gone.forEach(i => { if (S.own) { S.notes[i].delete(d); S.hi[i].delete(d); } else S.off[i].add(d); });
    /* In the pair's own box, as after an entry. Along the line it reaches into two
       boxes more, and what comes down to one there is yours to find. */
    if (clears()) autoclear(houseOf(pairs));
    return 'The highlighted ' + d + 's have ' + listed([...where]) + ' covered, so the other ' + d + 's there are ' +
      (S.own ? 'rubbed out' : 'crossed off') + '. Undo puts them back.';
  }

  /* Whether d is highlighted already in every one of these squares a highlight
     would be for, which is when the press takes it off. */
  function lighted(cells, d) {
    const at = meant(cells.filter(i => S.notes[i].has(d)), d);
    return at.length > 0 && at.every(i => S.hi[i].has(d) && !S.off[i].has(d));
  }

  /* The left pad on a board that started without notes: write one, or take it
     back. Nothing is crossed off here. A note you no longer believe is one you
     rub out, and the board holds only what you put on it. */
  function jot(d) {
    const cells = S.sel.filter(i => !S.grid[i]);
    if (!cells.length) {
      flash(S.sel.length ? 'Notes go in empty squares.' : 'Tap the squares you want to note first.', 'warn');
      return;
    }
    snapshot();
    const allOn = cells.every(i => S.notes[i].has(d)), fixed = cells.some(i => missed(i, d));
    cells.forEach(i => {
      if (allOn) { S.notes[i].delete(d); S.hi[i].delete(d); } else S.notes[i].add(d);
    });
    putRight(fixed);
  }

  /* Takes back a digit you wrote, and everything it had covered comes back: the
     square's own notes, as you had them, and the digit in the squares round it.
     What you had ruled out yourself stays ruled out, because uncover() in core.js
     knows which was which. The other half of Erase, the half the pen pad does.

     What Autoclear went on to fill because of it stays. That is several digits
     from one press, and Undo is the one press that takes them all back. */
  function erase() {
    if (!S.sel.length || S.solved) return;
    if (S.capture) {
      if (!S.sel.some(i => S.grid[i])) return;
      snapshot();
      S.sel.forEach(i => { S.grid[i] = 0; S.given[i] = false; });
      captureRefresh();
      return;
    }
    const cells = S.sel.filter(i => !S.given[i] && S.grid[i]);
    if (!cells.length) {
      flash(S.sel.some(i => S.given[i])
        ? 'That square is one of the puzzle\u2019s own digits, so it can’t be erased.'
        : 'There’s nothing written there to erase. Use the left pad to remove notes.', 'warn');
      return;
    }
    snapshot();
    takeOut(cells);
    S.noteCheck = null;
    recompute();
  }
  /* The same digit pressed again comes through here too.

     A digit is often there because the notes had come down to it. Give back those
     same notes and Autoclear would write it straight in again, the next time
     anything in the box changed, so then the square gets every note it could
     have: taking the digit out said that what led to it was wrong. */
  function takeOut(cells) {
    const was = cells.map(i => S.grid[i]);
    cells.forEach(i => { C.uncover(S, i); S.wrong[i] = false; });
    if (S.own) return;
    const base = C.baseCandidates(S.grid);
    cells.forEach((i, k) => {
      if ([...live(i)].some(d => d !== was[k])) return;
      S.notes[i] = base[i]; S.off[i] = new Set(); S.hi[i] = new Set();
    });
  }

  /* ---------------- autoclear ----------------
     A square whose notes have come down to one candidate is not a decision any
     more, so it fills itself.

     It fills inside one house only: the box the change landed in. A fill there
     strips the digit from its peers and can bring another square in the same
     box down to one, so it runs until that box stops moving — one entry can
     still finish most of a box. What it will not do any more is carry on out
     of the box: a square forced three boxes away is a square you were never
     looking at, and solving it for you takes the puzzle away rather than
     tidying up behind you. Change several squares at once and each of their
     boxes is in scope, because each one is a house you just worked in.

     The digit still comes off its peers' notes across the whole board. That is
     the board staying honest about what is possible, not a deduction made on
     your behalf, and it is what leaves the next box forced for you to see.

     It stops at a digit that Autocheck has just struck out, and never writes one
     that is in the row, column or box already.

     It reads YOUR notes, not the solution. A candidate you wrongly rubbed out
     can leave a square holding one wrong digit, and this will write it in.
     That is the honest behaviour and the same bargain the rest of the board
     makes: autocheck marks it red where it lands, and a helper that quietly
     knew better would be hiding the mistake instead of showing it.

     Peers are stripped whether or not `Clear notes on entry` is set, because
     the cascade is the note-keeping — without it nothing would ever come down
     to one and the feature would do nothing at all. */
  const houseOf = cells => {
    const s = new Set();
    cells.forEach(i => C.BOXES[C.boxOf(i)].forEach(x => s.add(x)));
    return s;
  };
  /* No scope means the whole board — the toggle's one-off catch-up, which has
     no house to work in because no square was just changed. */
  function autoclear(scope) {
    const cells = scope ? [...scope] : Array.from({ length: 81 }, (_, i) => i);
    let placed = 0, slip = wrongDigits().length > 0;
    for (let pass = 0; pass < cells.length; pass++) {
      let moved = false;
      for (const i of cells) {
        if (S.grid[i]) continue;
        const c = live(i);
        if (c.size !== 1) continue;
        const d = [...c][0];
        if (C.seenAt(S.grid, i, d) >= 0) continue;
        C.cover(S, i, d, true);
        S.wrong[i] = isWrong(i);
        /* A wrong one comes of a note you lost, so it is a mistake like any you
           write. What follows from one on the board already is the same one still. */
        if (d !== S.sol[i] && !slip) { S.tally.slips++; slip = true; }
        S.trail.push(i);
        moved = true; placed++;
        if (S.wrong[i]) return placed;
      }
      if (!moved) break;
    }
    return placed;
  }
  /* A lone note you wrote yourself is a thought, not the last one standing. */
  const clears = () => S.autoclear && !S.own;
  const anyForced = () => S.grid.some((v, i) => !v && live(i).size === 1 && C.seenAt(S.grid, i, [...live(i)][0]) < 0);
  /* What the digits have covered, on a board whose notes have just been worked
     out from them. */
  const bury = () => C.buried(C.parse(S.puzzle.p), S.grid, S.notes);

  /* Whether Autofill would change anything. On a new board every note is in already,
     and a press that did nothing you could see looked like a broken switch. */
  function canFill() {
    if (S.own) return true;
    const base = C.baseCandidates(S.grid);
    return S.grid.some((v, i) => !v && (S.off[i].size || S.hi[i].size || S.notes[i].size !== base[i].size || [...base[i]].some(d => !S.notes[i].has(d))));
  }
  function autofill() {
    if (S.capture || !canFill()) return;
    snapshot();
    const base = C.baseCandidates(S.grid);
    for (let i = 0; i < 81; i++) S.notes[i] = S.grid[i] ? new Set() : base[i];
    S.off = blank(); S.hi = blank(); S.under = bury();
    S.noteCheck = null;
    const own = S.own;
    S.own = false;
    recompute();
    flash(own ? 'Notes filled in from the digits on the board, in place of your own. The coach reads them from here on.'
      : 'Notes filled in from the digits on the board. Every cross-off and highlight has gone, which is what a second Autofill costs you in News+ too.');
  }

  P.give({ snapshot, undo, redo, select, moveTo, deselect, enter, mark, missed, astray, wrongDigits,
        erase, takeOut, houseOf, autoclear, clears, anyForced, bury, canFill, autofill });
})();
