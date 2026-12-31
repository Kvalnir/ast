/* play-games.js — The Play page, part 5 of 11: how you like the board, the position kept between
   visits, and getting a puzzle: the day's, a new one, or one with patterns you pick.
   The puzzles themselves come from game.js. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const Pr = window.SudokuPrints, C = window.SudokuCore, BANK = window.SUDOKU_BANK,
        I = window.SudokuImport, M = window.SudokuMaster, TIER = window.SudokuTier,
        Mo = window.SudokuMotion, Ga = window.SudokuGame, Re = window.SudokuReplay,
        Ke = window.SudokuKeep, Fo = window.SudokuFollow;
  const { onMaster, $, S, NAMES, ADVANCED, MASTER, tierOf, noTally, lessonHref, judge, blank, snapshot,
        bury, recompute, lookAgain, computeReport, article, setChips, flash, BANK_TAG, RARE, known, placeDrill, KEPT, stopQuiz, takeUp } = P.before;
  const { wake, paintClock, stayAwake, stopReplay, dayName, closeSheet, renderPlay, renderFacts, drawStill, render,
        importPanel, cancelCapture, open, syncSoon } = P.later;

  /* ---------------- settings ----------------
     How you like the board, as opposed to what is on it: kept under a key of
     its own and put back on every visit. What each may be, and when it was changed, is keep.js. */
  /* Only what was changed here is written. Another tab may have changed the rest since, and what this
     one still has of it would go to every device. */
  let had = {};
  function saveSettings() {
    const v = Ke.liked();
    Object.keys(v).forEach(k => { if (S[k] !== had[k]) had[k] = v[k] = S[k]; });
    Ga.write('ast:settings', v);
    Ke.likes();
  }
  function loadSettings() {
    had = Ke.liked();
    Object.assign(S, had);
    Ke.likes();
    /* Said out loud either way: a browser that restores a form after a reload
       would otherwise show a box ticked that the board thinks is not. */
    $('sAutocheck').checked = S.autocheck;
    $('sAutoRemove').checked = S.autoRemove;
    $('sHighlightPeers').checked = S.peers;
    $('sPairs').checked = S.pairs;
    $('sCoach').value = S.coach;
    $('sClock').checked = S.clock;
    $('sFill').checked = S.fill;
    $('sAwake').checked = S.awake;
    $('sAwake').parentElement.hidden = !navigator.wakeLock;
  }
  /* Changed on another of your devices, or out of a saved copy, and in storage already. `which` is
     the names of them. */
  function putOn(which) {
    if (!which.length) return;
    const has = k => which.includes(k);
    loadSettings();
    if (has('theme') && window.SudokuTheme) window.SudokuTheme.again();
    if (has('master') && TIER) TIER.again();
    paintClock();
    stayAwake();
    /* As under the switch itself, in trainer.js: a board that is lent out is judged when it comes back. */
    if (S.capture || S.replay || !S.puzzle) return;
    if (has('autocheck')) { judge(); lookAgain(); computeReport(); }
    render();
  }

  /* ---------------- resume ----------------
     The position, not just the puzzle. Imports were already kept as 81
     characters; a half-played board was not, so closing the app on a train
     meant starting the puzzle again. Everything the board is made of is saved
     after every change — grid, notes, cross-offs, highlights, flags, tally —
     under one key, and put back on the next visit. Only one position: the
     one you were on. A solved board is not kept, so the next visit deals
     fresh rather than opening on a finished grid. A link that carries a
     puzzle still wins over this, unless it is the same puzzle, in which case
     the saved position is what the link should open on.

     localStorage throws in some privacy modes, and a position you cannot
     keep is not a reason to take the board down — same handling as pwa.js
     and import.js, and the same prefix. */
  const POS_KEY = 'ast:position';
  /* What is on the board, as it is kept, or nothing when it is not a puzzle
     you are part of the way through. Not snapshot(), which is Undo's: under one
     name the later of the two won, and Undo had nothing to go back to. */
  function standing() {
    if (S.capture || !S.puzzle || S.quiz || S.solved || S.replay) return null;
    return {
      puzzle: S.puzzle, grid: S.grid.slice(),
      notes: S.notes.map(x => [...x]), off: S.off.map(x => [...x]), hi: S.hi.map(x => [...x]),
      under: S.under.map(x => [...x]), from: S.from,
      tally: S.tally, drill: !!S.drill, ms: Math.round(S.ms), own: S.own, at: S.moved,
      helped: S.helped, log: S.log, hint: Fo.pack(S.hint)
    };
  }
  function savePosition() {
    if (S.capture || !S.puzzle || S.quiz || S.replay) return;
    try {
      const v = standing();
      if (v) window.localStorage.setItem(POS_KEY, JSON.stringify(v));
      else window.localStorage.removeItem(POS_KEY);
    } catch (e) { /* no memory available; the position lasts as long as the tab */ }
  }
  const savedPosition = () => Ke.revive(Ga.read(POS_KEY));
  /* Everything that is on the board, for typing a puzzle in and looking back,
     which both borrow it: so Cancel puts back the position and not just the
     puzzle. By reference: they replace every one of these rather than writing
     into it. */
  const POSITION = ['puzzle', 'given', 'grid', 'sol', 'notes', 'off', 'hi', 'under', 'wrong', 'history', 'future',
                    'solved', 'noteCheck', 'tally', 'drill', 'from', 'quiz', 'hint', 'pick', 'level', 'mine', 'lit', 'took',
                    'ms', 'own', 'result', 'told', 'log', 'seen', 'moved', 'helped'];

  /* The puzzles put to one side, newest first, under a key of its own. A new
     game, a drill or a link takes the board, and a lesson has a drill at the
     foot of it, so the puzzle you had spent twenty minutes on was one press from
     gone. Only one you had done something to is worth keeping. keep.js decides
     that, and what one looks like coming back out of storage. */
  const { started, shelf } = Ke;
  function shelve(list) {
    const ok = Ga.write(Ke.SHELF, list.length ? list.slice(0, Ke.ROOM) : null);
    showShelf();
    return ok;
  }
  const others = p => shelf().filter(v => v.puzzle.p !== p);
  function setAside(v) { return started(v) && shelve([v].concat(others(v.puzzle.p))); }
  function showShelf() { $('bShelf').hidden = $('bShelf2').hidden = !shelf().length; }
  /* The board makes way for the puzzle `p`: what is on it goes to one side, and `p`
     comes off there as it was left, if it is one of them. It comes off first. There is
     only so much room, and the one going on used to push the oldest off the end before
     anybody looked, which was the very one asked for. `here` is what is on the board. */
  function makeWay(p, here = standing()) {
    const same = started(here) && here.puzzle.p === p, back = same ? here : shelf().find(v => v.puzzle.p === p) || null;
    if (back) shelve(others(p));
    return { back, kept: !same && setAside(here) };
  }
  function takeBack(p) {
    stopReplay();
    if (S.quiz) stopQuiz();
    if (S.capture) cancelCapture();
    const v = p ? shelf().find(x => x.puzzle.p === p) : shelf()[0];
    if (!v) { showShelf(); return; }
    /* The two change places if the one on the board is a puzzle as well. */
    const { back } = makeWay(v.puzzle.p);
    importPanel('start');
    I.clearHash();
    resume(back);
    wake();
    Mo.toTop();
  }
  function resume(v) {
    load(v.puzzle);
    S.grid = v.grid;
    judge();
    S.notes = v.notes.map(a => new Set(a));
    S.off = v.off.map(a => new Set(a));
    S.hi = v.hi.map(a => new Set(a));
    S.tally = v.tally; S.ms = v.ms; S.own = v.own; S.from = v.from;
    /* One kept before what is under a digit was. */
    S.under = v.under ? v.under.map(a => new Set(a)) : S.own ? blank() : bury();
    S.helped = v.helped; S.moved = v.at;
    /* One from before games were written down has no start to look back to. */
    S.log = v.log || (started(v) ? null : [[v.own ? 1 : 0]]);
    S.seen = Re.look(S.grid, S.notes, S.off);
    S.drill = v.drill;
    drawStill();   // where you left it, not something that just happened
    recompute();
    takeUp(v.hint);
    if (v.puzzle.imported) { I.setHash(v.puzzle.p); importPanel('after'); }
    flash('Back where you left off.');
  }

  /* ---------------- puzzles ---------------- */
  function load(p) {
    /* One still being looked for would land on top of this. */
    stopLooking();
    S.quiz = null; S.drill = false; S.from = null;
    S.puzzle = p;
    const g = C.parse(p.p);
    S.given = g.map(v => v > 0);
    S.grid = g.slice();
    S.sol = C.parse(p.s);
    /* Notes in from the start, unless you would rather write them. News+ makes
       you press Autofill and so does the button, but the coach cannot read a
       position without notes, so for most people an empty board only means the
       first thing they do on every puzzle is press the same key. */
    const base = C.baseCandidates(g);
    S.own = !S.fill;
    S.notes = []; for (let i = 0; i < 81; i++) S.notes.push(g[i] || S.own ? new Set() : base[i]);
    S.off = blank(); S.hi = blank(); S.under = blank();
    S.wrong = new Array(81).fill(false);
    S.history = []; S.future = []; S.sel = []; S.focus = null; S.hint = S.pick = null; S.level = 0; S.card = false;
    S.solved = false; S.noteCheck = null; S.mark = []; S.report = null;
    S.tally = noTally(); S.checkedAt = null;
    S.ms = 0; S.result = null; S.told = !!p.imported;
    S.replay = null; S.helped = []; S.moved = 0;
    S.log = [[S.own ? 1 : 0]]; S.seen = Re.start(p.p, S.own);
    recompute();
    flash('');
  }

  /* Back to the digits it started with. The same go at the same puzzle, so the
     clock and the tally carry on, and Undo puts the board back; once it is
     solved it is a new go. A drill goes back to where the drill started, which
     is part of the way through its puzzle. */
  function restart() {
    if (S.drill && S.from) {
      const d = { puzzle: S.puzzle, sol: S.sol, grid: S.from.grid, notes: S.from.notes };
      const as = a => JSON.stringify(a.map(x => [...x].sort()));
      if (S.grid.join() === d.grid.join() && as(S.notes) === as(d.notes) && !S.off.concat(S.hi).some(x => x.size)) { flash('This is how it started.'); return; }
      const over = S.solved;
      if (!over) snapshot();
      const history = S.history;
      placeDrill(d);
      if (!over) { S.history = history; render(); flash('Back to where the drill started. Undo puts your board back.'); }
      return;
    }
    if (S.solved || S.drill) { load(S.puzzle); wake(); return; }
    if (!started(standing())) { flash('This is how it started.'); return; }
    snapshot();
    const keep = { history: S.history, tally: S.tally, ms: S.ms, told: S.told, helped: S.helped, moved: S.moved };
    load(S.puzzle);
    Object.assign(S, keep);
    recompute();
    flash('Back to the digits it started with. The clock carries on, and Undo puts your board back.');
  }

  /* ---------------- a new game ----------------
     Whatever was on the board is put to one side first, so pressing New game
     never costs you a puzzle. */
  function begin(p) {
    closeSheet();
    stopReplay();
    if (S.capture) cancelCapture();
    if (S.quiz) stopQuiz();
    const { back, kept } = makeWay(p.p);
    importPanel('start');
    I.clearHash();
    /* On the Advanced tier the coach would run out of moves on one of these. */
    if (tierOf(p) === 'master' && !onMaster() && TIER) TIER.set('master');
    if (back) resume(back); else { load(p); if (kept) flash(KEPT); }
    wake();
    Mo.toTop();
    fillSoon();
  }

  /* The one on the board, given up for good: not put to one side, and not counted. A new
     one takes its place, as on a first visit, because there is always something on the
     board; with nothing done to it, it goes as soon as anything else is chosen. */
  function endGame() {
    const v = standing();
    if (!started(v)) return;
    Ke.drop('g', v.puzzle.p);
    syncSoon();
    importPanel('start');
    I.clearHash();
    open();
    flash('That game is over, and this is a new one.');
    fillSoon();
  }

  /* The bank, for when there is nothing in hand and no time to make one: the
     very first visit, and a search that came back empty. Master puzzles are not
     in it, so those come from the drills' own. */
  function fromBank(level) {
    if (level === 'master') {
      const own = [].concat(...Object.values(RARE));
      return known(own[Math.floor(Math.random() * own.length)], M);
    }
    const pool = BANK.filter(p => tierOf(p) === level && !(S.puzzle && p.p === S.puzzle.p));
    return pool[Math.floor(Math.random() * pool.length)] || BANK[0];
  }

  /* A search somebody is waiting for: which button they pressed, how far it has
     got, and how to stop it. One at a time. `go` starts it, `land` gets the
     puzzle, and `miss` hears how many were tried if there wasn't one. */
  let wait = null;
  const waitingFor = () => wait;
  function look(key, go, land, miss) {
    stopLooking();
    Ga.hold();
    const w = wait = { key, tries: 0, stop: null };
    const over = fn => (...a) => {
      if (wait !== w) return;
      wait = null;
      fn(...a);
      renderPlay();
      fillSoon();
    };
    w.stop = go({ tick: n => { w.tries = n; renderPlay(); }, done: over(land), fail: over(miss) });
    renderPlay();
  }
  function stopLooking() {
    if (!wait) return;
    const w = wait;
    wait = null;
    if (w.stop) w.stop();
    renderPlay();
  }

  function deal(level) {
    S.tier = level;
    saveSettings();
    const p = Ga.take(level);
    if (p) { stopLooking(); begin(p); return; }
    look(level, on => Ga.make({ tier: level }, on), begin, () => begin(fromBank(level)));
  }
  const upNow = p => !!p && !!S.puzzle && S.puzzle.p === p.p && !S.solved && !S.replay && !S.drill && !S.quiz && !S.capture;
  const playToday = () => playDay(Ga.today().key);
  /* Any day's: the one on the board or put to one side if it is under way, the one
     its print was made from if it is finished, and otherwise made from the date. */
  function playDay(key) {
    const here = S.puzzle && S.puzzle.daily === key && upNow(S.puzzle), aside = shelf().find(v => v.puzzle.daily === key);
    if (here) { closeSheet(); wake(); return; }
    if (aside) { closeSheet(); takeBack(aside.puzzle.p); return; }
    const kept = Ga.record().prints[key], was = kept && known(Pr.puzzleOf(Pr.unpack(kept.s)), kept.level === 'master' ? M : null);
    if (was) { was.daily = key; begin(was); return; }
    const today = key === Ga.today().key;
    look('day' + key, on => (today ? Ga.makeToday(on) : Ga.makeDay(key, on)), begin,
      () => { closeSheet(); flash((today ? 'Today’s' : dayName(key) + '’s') + ' puzzle couldn’t be made. Try a new one instead.', 'warn'); });
  }
  /* One you are part way through, on the board or off it. */
  function partOf(key) {
    const v = standing();
    return v && v.puzzle.daily === key && started(v) ? v : shelf().find(x => x.puzzle.daily === key) || null;
  }
  /* The next ones are made once this one is up and the page has settled. */
  let soon = null;
  function fillSoon() { clearTimeout(soon); soon = setTimeout(() => { if (!wait) Ga.fill(S.tier); }, 1500); }

  /* ---------------- a puzzle with patterns you pick ----------------
     It will need every one of them, and whatever else the walk to the answer
     turns up. The chips are the four advanced patterns and, on the Master tier,
     its own, but for two that a search would hardly ever find: one puzzle in 2,800
     needs a jellyfish and one in 10,000 a hidden quad. Their drills have some. Flipping the switch to Advanced drops any master pattern that was
     pressed rather than keeping it as an invisible demand.

     The hidden triple is the one pattern below the four that can be asked for.
     The bank never needs one, so it has no drill; this is where the gallery's
     twelve boards send you when they run out. */
  const TOO_RARE = ['hidden_quad', 'jellyfish'];
  const WANT_IDS = () => ['hidden_triple'].concat(ADVANCED, onMaster() ? MASTER.filter(id => !TOO_RARE.includes(id)) : []);
  const want = new Set();
  const makeSay = (msg, kind) => {
    const el = $('kResult');
    el.textContent = msg;
    el.className = 'note' + (kind ? ' ' + kind : '');
  };
  const listed = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  function fillNeeds() {
    setChips($('needs'), WANT_IDS().map(id => ({
      id, pressed: want.has(id),
      onClick: () => {
        if (want.has(id)) want.delete(id); else want.add(id);
        makeSay('');
        fillNeeds();
      }
    })));
    const n = want.size, busy = !!wait && wait.key === 'needs', b = $('bMake');
    b.textContent = busy ? 'Stop' : n > 1 ? 'Make one that needs all ' + n : n ? 'Make one that needs it' : 'Make one';
    b.disabled = !busy && !n;
    if (busy) makeSay('Looking\u2026' + (wait.tries ? ' ' + wait.tries.toLocaleString() + ' tried.' : ''));
  }
  function makeOne() {
    if (wait && wait.key === 'needs') {
      const n = wait.tries;
      stopLooking();
      makeSay('Stopped after ' + n.toLocaleString() + ' tried.');
      return;
    }
    const ids = WANT_IDS().filter(id => want.has(id));
    /* The walk tags in the bank's vocabulary, where a hidden triple is hidden_3. */
    look('needs', on => Ga.make({ want: ids.map(id => BANK_TAG[id] || id) }, on), p => {
      makeSay('');
      begin(p);
      S.told = true;
      renderFacts();
      flash('A new puzzle, made to order: you’ll need ' + listed(needs(p)) +
        ' somewhere along the way. Look before you ask for hints.');
    }, n => makeSay('No luck in ' + n.toLocaleString() + ' tries. Those patterns rarely turn up together, ' +
      'so ask for fewer at once, or try again.', 'warn'));
  }

  /* What a puzzle needs past the basics, as "an X-Wing", with links if they
     are wanted. */
  function needs(p, linked) {
    return ((p.t || []).includes('hidden_3') ? ['hidden_triple'] : []).concat(p.adv || [], p.mst || []).map(id => {
      const n = NAMES[id] || id;
      return article(n) + (linked && lessonHref(id) ? '<a href="' + lessonHref(id) + '">' + n + '</a>' : n);
    });
  }
  const NOTHING_HARDER = { easy: 'nothing but singles', normal: 'nothing harder than pairs, triples and pointing pairs' };
  const needsLine = (p, linked) => listed(needs(p, linked)) || NOTHING_HARDER[tierOf(p)] || 'no pattern the site teaches';

  P.give({ saveSettings, loadSettings, putOn, standing, savePosition, savedPosition, POSITION, started, shelf,
        shelve, others, setAside, showShelf, makeWay, takeBack, resume, load, restart, begin, endGame,
        fromBank, waitingFor, stopLooking, deal, upNow, playToday, playDay, partOf, fillSoon, WANT_IDS, want,
        listed, fillNeeds, makeOne, needs, needsLine });
})();
