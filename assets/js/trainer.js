/* trainer.js — The Play page, the last of eleven parts (play-board.js lists them): which button and
   which key does what, and what is on the board when the page opens. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const Da = window.SudokuDays, C = window.SudokuCore, I = window.SudokuImport,
        M = window.SudokuMaster, TIER = window.SudokuTier, Mo = window.SudokuMotion,
        Ga = window.SudokuGame;
  const { onMaster, $, isTyping, S, NAMES, MASTER, DRILLS, padPen, padMark, pressing, press, lastSel,
        judge, snapshot, undo, redo, moveTo, deselect, mark, erase, autoclear, anyForced, autofill,
        lookAgain, recompute, setChips, showStep, cardUp, openCard, closeCard, clearHint, drawnOn, showMine, more, applyPick, checkNotes, fixBoard, flash, setInspect,
        computeReport, clearBasics, startDrill, readDrill, drillFromLink, startQuiz, quizNext,
        stopQuiz, saveSettings, loadSettings, standing, savePosition, savedPosition, setAside,
        showShelf, takeBack, resume, load, restart, fromBank, waitingFor, stopLooking, deal, playToday,
        playDay, partOf, fillSoon, want, fillNeeds, makeOne, CK, wake, paintClock, stayAwake, beat,
        pause, turnOver, sharePrint, saveWall, lookBack, readRests, stopReplay, showMove, go, play, replayKey,
        saveCopy, restoreCopy, renderRecord, clearRecord, goneBack, openSheet, closeSheet, onSheet,
        openDays, renderPlay, renderFacts, again, render, iSay, importPanel, startCapture,
        cancelCapture, acceptImport, readShot, pictureIn, finishCapture, relayout, openPaste,
        loadPasted, catchUp, renderSaved, copyLink, startSync, syncNow, connect, disconnect } = P.before;

  /* ---------------- wiring ---------------- */
  $('bUndo').addEventListener('click', undo);
  const setPencil = p => { if (p !== 'erase') S.wasPencil = p; S.pencil = p; render(); };
  $('bHi').addEventListener('click', () => setPencil('hi'));
  $('bOff').addEventListener('click', () => setPencil('off'));
  /* Erase is not one of the pair any more, so it is a toggle: pressing it again
     puts back whichever of Highlight and Cross off you were in, rather than
     making you re-pick one every time you finish rubbing something out. */
  $('bErase').addEventListener('click', () =>
    setPencil(S.pencil === 'erase' ? S.wasPencil : 'erase'));
  /* Turning it off drops the selection. The squares you gathered were gathered
     for a reason, and the next tap in single mode would replace the lot of them
     anyway — leaving them selected only makes the first tap after the switch
     behave differently from every tap after that. */
  $('bDrop').addEventListener('click', deselect);
  $('bMulti').addEventListener('click', () => {
    S.multi = !S.multi;
    if (!S.multi) { S.sel = []; computeReport(); }
    render();
  });
  $('bTwos').addEventListener('click', () => { S.twos = !S.twos; render(); });
  $('bAutofill').addEventListener('click', autofill);
  $('bMore').addEventListener('click', more);
  $('ladder').addEventListener('click', e => { if (e.target.closest('.again')) again(); });
  $('bApply').addEventListener('click', applyPick);
  $('bClearHint').addEventListener('click', clearHint);
  /* The steps of the hint so far, to go back over. */
  $('steps').addEventListener('click', e => { const b = e.target.closest('button'); if (b && S.pick) showStep(S.pick, +b.dataset.step); });
  /* Where there is room for one of the two it is the one you aren't usually on, so that one goes both ways. */
  $('bCoachView').addEventListener('click', () => showMine(!!(S.hint && S.hint.end) && !S.mine));
  $('bMyView').addEventListener('click', () => showMine(!S.mine));
  /* What was pressed goes away, so the focus goes on to what took its place. */
  $('bHint').addEventListener('click', () => { openCard(); $('bMore').focus({ preventScroll: true }); });
  $('bPads').addEventListener('click', () => { closeCard(); $('bHint').focus({ preventScroll: true }); });
  $('bNew').addEventListener('click', openSheet);
  $('bAnother').addEventListener('click', () => (goneBack() ? openDays(S.puzzle.daily) : deal(S.tier)));
  $('bDays').addEventListener('click', () => openDays());
  $('bLookBack').addEventListener('click', () => { if (S.result) lookBack(S.result.game); });
  /* Read before play(), which draws the bar where it was. */
  $('rMove').addEventListener('input', e => { const to = +e.target.value; play(false); showMove(to); });
  $('bPrev').addEventListener('click', () => { play(false); go(-1); });
  $('bNext').addEventListener('click', () => { play(false); go(1); });
  $('bPlay').addEventListener('click', () => play(!S.replay.timer));
  $('bReplayDone').addEventListener('click', stopReplay);
  $('bSaveCopy').addEventListener('click', saveCopy);
  $('bRestoreCopy').addEventListener('click', () => $('fCopy').click());
  $('fCopy').addEventListener('change', e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) restoreCopy(f);
  });
  $('yForm').addEventListener('submit', e => { e.preventDefault(); connect(); });
  $('bSync').addEventListener('click', syncNow);
  $('bLeave').addEventListener('click', disconnect);
  ['bShelf', 'bShelf2'].forEach(id => $(id).addEventListener('click', () => takeBack()));
  /* The press that starts a clock that was waiting has started it already. */
  $('bPause').addEventListener('click', () => { if (Date.now() - CK.woke > 700) pause(!S.paused); });
  $('bResume').addEventListener('click', () => pause(false));
  $('bNeeds').addEventListener('click', () => { S.told = true; renderFacts(); });
  $('bLink').addEventListener('click', copyLink);
  $('bShare').addEventListener('click', sharePrint);
  $('bWall').addEventListener('click', saveWall);
  $('bDigits').addEventListener('click', () => turnOver());
  $('turned').addEventListener('click', () => turnOver(false));
  $('bSettings').addEventListener('click', () => {
    Mo.open($('settings'), true);
    Mo.toSee($('settings'));
    $('sCoach').focus({ preventScroll: true });
  });
  $('bClearRecord').addEventListener('click', clearRecord);
  /* The sheet closes on its button, on Escape, and on a press outside it, which
     lands on the dialog itself. Whatever it was still looking for is dropped. */
  $('bSheetX').addEventListener('click', closeSheet);
  $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
  ['sheet', 'days'].forEach(id => $(id).addEventListener('close', () => { stopLooking(); wake(); }));
  Da.start({
    part: partOf, play: playDay, waiting: () => { const w = waitingFor(); return w && /^day/.test(w.key) ? w.key.slice(3) : ''; },
    back: g => { closeSheet(); lookBack(g); }
  });
  $('bQuiz').addEventListener('click', () => { if (S.quiz && !S.quiz.done) stopQuiz(); else startQuiz(); });
  $('bQuizNext').addEventListener('click', quizNext);
  $('bRestart').addEventListener('click', restart);
  /* Switching it on resolves what is already forced, because a toggle that
     waits for your next entry to show what it does looks broken. This is the
     one pass that reads the whole board: you pressed it deliberately, and there
     is no box it could call yours. Only takes an undo step if it actually
     placed something. */
  $('bAutoclear').addEventListener('click', () => {
    S.autoclear = !S.autoclear;
    saveSettings();
    if (S.autoclear && anyForced()) { snapshot(); autoclear(); recompute(); }
    else render();
  });
  $('bCheckNotes').addEventListener('click', checkNotes);
  $('bFix').addEventListener('click', fixBoard);
  $('bClearBase').addEventListener('click', clearBasics);
  $('bInspect').addEventListener('click', () => setInspect(!S.inspect));
  $('bInspClear').addEventListener('click', deselect);
  $('sAutocheck').addEventListener('change', e => {
    S.autocheck = e.target.checked;
    saveSettings();
    if (S.capture || S.replay) return;
    judge();
    lookAgain();
    computeReport();
    render();
  });
  $('sAutoRemove').addEventListener('change', e => { S.autoRemove = e.target.checked; saveSettings(); });
  $('sHighlightPeers').addEventListener('change', e => { S.peers = e.target.checked; saveSettings(); render(); });
  $('sPairs').addEventListener('change', e => { S.pairs = e.target.checked; saveSettings(); });
  $('sCoach').addEventListener('change', e => { S.coach = e.target.value; saveSettings(); render(); });
  $('sClock').addEventListener('change', e => { S.clock = e.target.checked; saveSettings(); paintClock(); });
  $('sFill').addEventListener('change', e => { S.fill = e.target.checked; saveSettings(); });
  $('sAwake').addEventListener('change', e => { S.awake = e.target.checked; saveSettings(); stayAwake(); });

  $('bCapture').addEventListener('click', () => { startCapture(null); iSay(''); });
  $('bTypeIn').addEventListener('click', openPaste);
  ['bShot', 'bShot2'].forEach(id => $(id).addEventListener('click', () => $('fShot').click()));
  $('fShot').addEventListener('change', e => {
    const f = e.target.files[0];
    e.target.value = '';
    readShot(f);
  });
  /* Pasted, or dropped anywhere on the page. */
  document.addEventListener('paste', e => {
    const f = e.clipboardData && pictureIn(e.clipboardData.files);
    if (f) { e.preventDefault(); readShot(f); }
  });
  const files = e => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  document.addEventListener('dragover', e => { if (files(e)) e.preventDefault(); });
  document.addEventListener('drop', e => {
    if (!files(e)) return;
    e.preventDefault();
    readShot(pictureIn(e.dataTransfer.files));
  });
  $('bPaste').addEventListener('click', openPaste);
  $('bOnBoard').addEventListener('click', () => $('bCapture').click());
  $('iText').addEventListener('input', relayout);
  $('iText').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); loadPasted(); }
    else if (e.key === 'Escape') $('bPasteCancel').click();
  });
  $('bPasteLoad').addEventListener('click', loadPasted);
  $('bPasteCancel').addEventListener('click', () => {
    importPanel(S.puzzle && S.puzzle.imported ? 'after' : 'start');
    iSay('');
  });
  $('bCapDone').addEventListener('click', finishCapture);
  $('bCapClear').addEventListener('click', () => { startCapture(null); iSay(''); });
  $('bCapCancel').addEventListener('click', cancelCapture);
  $('bCatchUp').addEventListener('click', catchUp);
  $('bMake').addEventListener('click', makeOne);
  fillNeeds();

  const drillEl = $('drills');
  function fillDrills() {
    setChips(drillEl, DRILLS.concat(onMaster() ? MASTER : [])
      .map(id => ({ id, onClick: () => startDrill(id) })));
  }
  fillDrills();

  /* Flipping the switch does not reload this page — it is the same board with
     a different set of detectors reading it — so everything the tier decides
     has to be rebuilt here. */
  if (TIER) TIER.onChange(() => {
    fillDrills();
    if (!onMaster()) MASTER.forEach(id => want.delete(id));
    fillNeeds();
    S.quiz = null;
    S.hint = S.pick = null; S.level = 0;
    if (S.before) S.before.quiz = S.before.hint = S.before.pick = null;
    recompute();
    renderPlay();
    flash(onMaster()
      ? 'Master tier: the coach now looks for unique rectangles, finned X-Wings, kites, colouring, wings and chains too.'
      : 'Advanced tier: back to the nine.', '');
  });

  document.addEventListener('keydown', e => {
    /* The paste box wants the same digits the pad does. While the caret is in a
       field, every key belongs to that field — otherwise typing 81 characters
       lands 1-9 on the grid and leaves only the 0s behind. */
    if (isTyping(e.target) || onSheet()) return;
    if ((e.key === 'p' || e.key === 'P') && !e.metaKey && !e.ctrlKey && !e.altKey && !S.capture) { pause(!S.paused); return; }
    if (S.paused) return;
    if (S.replay) { replayKey(e); return; }
    if (e.metaKey || e.ctrlKey) {
      /* Lower-cased: with Caps Lock on it arrives as 'Z'. */
      const k = String(e.key).toLowerCase();
      if (k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (k === 'y') { e.preventDefault(); redo(); }
      return;
    }
    if (e.altKey) return;   /* the browser's: Alt and an arrow goes back a page */
    /* e.code, not e.key: shift+5 arrives as '%'. Shift is the marking pad, so
       the two hands on screen are the two hands on the keyboard. The numpad
       counts only while it is typing digits: with NumLock off those same keys
       are the arrows, which move the selection below. */
    const dig = /^Digit([1-9])$/.exec(e.code || '') ||
      (/^[1-9]$/.test(e.key) && /^Numpad([1-9])$/.exec(e.code || ''));
    if (dig) {
      /* A key held down repeats, and would put a mark on and off again. */
      if (e.repeat) { e.preventDefault(); return; }
      const b = (e.shiftKey ? padMark : padPen).children[+dig[1] - 1];
      pressing(b, () => { if (e.shiftKey) mark(+dig[1]); else press(+dig[1], true); });
      if (!b.dataset.fx) Mo.play(b, 'press');
      e.preventDefault();
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') { erase(); e.preventDefault(); return; }
    /* A menu with the focus needs the arrows, the letters and Escape for
       itself. The digits it has no use for, so those stay the pad's. */
    if (e.target && e.target.tagName === 'SELECT') return;
    /* Notes mean nothing while transcribing — capture writes givens whatever
       the mode says — and the pad would dress itself as a note toggle and lie. */
    if (e.key === 'n' || e.key === 'N') {
      if (!S.capture) {
        const next = S.pencil === 'off' ? 'hi' : S.pencil === 'hi' ? 'erase' : 'off';
        if (next !== 'erase') S.wasPencil = next;
        S.pencil = next;
        render();
      }
      return;
    }
    if (e.key === 'm' || e.key === 'M') {
      if (!S.capture) {
        S.multi = !S.multi;
        if (!S.multi) { S.sel = []; computeReport(); }
        render();
      }
      return;
    }
    if (e.key === 't' || e.key === 'T') { S.twos = !S.twos; render(); return; }
    if (e.key === 'h' || e.key === 'H') { more(); return; }
    if (e.key === 'c' || e.key === 'C') { if (drawnOn()) showMine(!S.mine); return; }
    /* Not over a button: Enter there presses it, and one of them is Cancel. */
    if (S.capture && e.key === 'Enter' && !(e.target.closest && e.target.closest('button, a, summary'))) {
      finishCapture(); e.preventDefault(); return; }
    /* Escape backs out one layer at a time: the squares you picked first, then
       the lit digit, then the reading mode. Leaving them all at once loses a
       selection you may have spent a minute assembling. */
    if (e.key === 'Escape') {
      if (cardUp()) closeCard();
      else if (S.sel.length) deselect();
      else if (S.focus) { S.focus = null; render(); }
      else if (S.inspect) setInspect(false);
      return;
    }
    /* An arrow moves the selection rather than adding to it — otherwise
       crossing the board would select every square on the way. With nothing
       selected it carries on from the last square that was. */
    const to = C.step(S.sel.length ? lastSel() : S.at, e.key);
    if (to === null) return;
    S.card = false;
    moveTo(to);
    e.preventDefault();
  });

  loadSettings();
  renderSaved();
  renderRecord();
  importPanel('start');
  /* A link that carries a puzzle is someone arriving at THAT one, so it beats
     the bank's opening draw — unless it is the puzzle whose position is saved,
     in which case the position is what they came back for. A link that
     carries a broken one says so, beside the board, and steps aside rather
     than leaving the trainer empty. With no link, the saved position, and only
     then a fresh deal. */
  const readLink = () => {
    const p = I.fromHash();
    return p === null ? null : I.analyze(p, NAMES, onMaster() ? M : null);
  };
  const badLink = (res, instead) => flash('The puzzle in that link couldn’t be opened. ' +
    (res.code === 'empty' || res.code === 'length'
      ? 'The link is damaged or was cut short, so ask for it again. '
      : res.message + ' ') + instead, 'warn');
  /* With nothing kept and nothing asked for, a puzzle at the difficulty you
     last chose: the one in hand if there is one, since it can be up before the
     page is. Not a Master one if you have since switched the tier back. */
  function open() {
    const level = S.tier === 'master' && !onMaster() ? 'extra' : S.tier;
    load(Ga.take(level) || fromBank(level));
  }
  /* The app's own shortcuts: trainer.html#daily and trainer.html#new. */
  const shortcut = () => (/^#(daily|new)$/.exec(window.location.hash) || [])[1];
  function takeShortcut(what) {
    I.clearHash();
    if (S.capture) cancelCapture();
    if (what === 'new') openSheet();
    else { flash('Making today’s puzzle…'); playToday(); }
  }
  const quick = shortcut();
  const first = readLink(), kept = savedPosition(), asked = readDrill();
  showShelf();
  if (first && first.ok && !(kept && kept.puzzle.p === first.puzzle.p)) acceptImport(first, kept);
  else {
    if (first && !first.ok) I.clearHash();
    if (kept) resume(kept); else open();
    if (first && !first.ok) badLink(first, kept ? 'This is the board you left.' : 'Here’s a new one instead.');
    /* After your own puzzle is back on the board, so that it is there to be
       put to one side. */
    if (asked) drillFromLink(asked);
    else if (quick) takeShortcut(quick);
  }
  /* First touch, or the first in a while, starts the clock. */
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => {
    if (CK.still) { wake(); CK.woke = Date.now(); } else CK.touched = Date.now();
  }, true));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) savePosition(); else CK.at = Date.now();
  });
  window.addEventListener('pagehide', savePosition);
  beat();
  fillSoon();
  readRests(4000);
  startSync(!!(first || asked || quick));
  /* The same link opened in a tab that already has the trainer in it does not
     load the page again, it only changes the address. */
  window.addEventListener('hashchange', () => {
    const drill = readDrill();
    if (drill) { drillFromLink(drill); return; }
    if (shortcut()) { takeShortcut(shortcut()); return; }
    const res = readLink();
    if (!res || (res.ok && S.puzzle && S.puzzle.p === res.puzzle.p)) return;
    if (res.ok) { stopReplay(); if (S.quiz) stopQuiz(); acceptImport(res); return; }
    if (S.puzzle && S.puzzle.imported) I.setHash(S.puzzle.p); else I.clearHash();
    badLink(res, 'The board is as you left it.');
  });

  P.give({ open });
})();
