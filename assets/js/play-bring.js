/* play-bring.js — The Play page, part 9 of 10: a puzzle of your own. Typed onto the board, pasted,
   or read from a screenshot. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const C = window.SudokuCore, I = window.SudokuImport, M = window.SudokuMaster,
        Mo = window.SudokuMotion, Re = window.SudokuReplay, Ke = window.SudokuKeep,
        Sc = window.SudokuScan;
  const { onMaster, $, S, NAMES, plural, judge, blank, snapshot, astray, bury, recompute, flash, moves,
        stopQuiz, standing, savePosition, POSITION, started, makeWay, resume, load, begin,
        stopLooking, listed, settle, wake, pause, stopReplay, drawStill, closeSheet, render } = P.before;
  const { open } = P.later;

  /* ---------------- import ----------------
     The trainer's own end of assets/js/import.js: that module decides whether a
     grid is a puzzle, this one collects the digits and says what happened.

     Capture mode is the board itself rather than a form. The puzzle you are
     stuck on is on a phone screen next to you and cannot be copied as text, so
     the entry surface has to be the thing already sized for a thumb — the same
     board, the same keypad, one tap per printed digit. */

  function iSay(msg, kind) {
    const el = $('iResult');
    el.innerHTML = msg || '';
    el.className = 'note' + (kind ? ' ' + kind : '');
    capSay(msg, kind);
    /* And beside the digit box while that is what is open, for the same reason. */
    if (!$('iPasteBox').hidden && msg) pasteSay(msg, kind);
  }

  function pasteSay(msg, kind) {
    const el = $('iPasteMsg');
    el.innerHTML = msg;
    el.className = 'note' + (kind ? ' ' + kind : '');
  }

  /* The same line above the board while typing, in place of the status line:
     the panel it also goes to is out of sight from there. */
  function capSay(msg, kind) {
    const el = $('capMsg'), on = S.capture && !!msg;
    el.innerHTML = on ? msg : '';
    el.className = 'note capmsg' + (kind ? ' ' + kind : '');
    Mo.show(el, on);
    $('tmeta').hidden = on;
  }

  /* Four states, one at a time: offering, transcribing, pasting, imported. */
  function importPanel(state) {
    /* Anything past 'start' means the panel is being used, so it opens itself —
       a collapsed panel silently swallowing the board into capture mode would
       look like the board had broken. */
    if (state !== 'start' && state !== 'paste') Mo.open($('importer'), true);
    Mo.show($('iStart'), state === 'start');
    Mo.show($('iPasteBox'), state === 'paste');
    $('bTypeIn').parentElement.hidden = $('pStuck').hidden = state === 'paste';
    Mo.show($('iAfter'), state === 'after');
    Mo.show($('iCount'), state === 'capture');
    $('iNote').hidden = state !== 'start';
  }

  function captureRefresh() {
    S.findings = []; S.hint = S.pick = null; S.level = 0; S.card = false;
    S.wrong = new Array(81).fill(false);
    I.conflicts(S.grid).forEach(i => { S.wrong[i] = true; });
    $('iCount').textContent = S.grid.filter(v => v).length + ' entered';
    render();
  }

  function startCapture(seed) {
    stopReplay();
    if (!S.capture) {
      settle();
      pause(false);
      /* A puzzle still being looked for would land on top of the typing. */
      stopLooking();
      savePosition();
      /* As it would be put to one side, while it is still what is on the board. It
         only goes there if another puzzle comes of this: see acceptImport(). */
      S.before = { here: standing() };
      POSITION.forEach(k => { S.before[k] = S[k]; });
    }
    S.quiz = null; S.own = false; S.result = null;
    S.log = S.seen = null; S.helped = []; S.moved = 0;
    S.capture = true;
    S.puzzle = null;
    S.grid = seed ? C.parse(seed) : new Array(81).fill(0);
    S.given = S.grid.map(v => v > 0);
    S.sol = new Array(81).fill(0);
    S.notes = blank(); S.off = blank(); S.hi = blank(); S.under = blank();
    S.history = []; S.future = []; S.sel = []; S.focus = null; S.hint = S.pick = null; S.level = 0; S.card = false;
    S.solved = false; S.noteCheck = null; S.mark = [];
    /* Capture wants the board as a typing surface and the inspector wants it as
       a question. Only one of them can have it. */
    S.inspect = false; S.report = null;
    $('boardwrap').classList.add('capturing');
    flash('');
    importPanel('capture');
    captureRefresh();
    Mo.toTop();
  }

  /* Same digit twice clears the square, which is the fastest correction for the
     commonest slip — you tapped 6 where the puzzle prints 8. */
  function captureEnter(d) {
    const i = S.sel[0];
    snapshot();
    if (S.grid[i] === d) { S.grid[i] = 0; S.given[i] = false; }
    else { S.grid[i] = d; S.given[i] = true; }
    S.mark = [];
    capSay('');
    captureRefresh();
  }

  function endCapture() {
    S.capture = false;
    S.before = null;
    $('boardwrap').classList.remove('capturing');
    capSay('');
  }

  function cancelCapture() {
    const back = S.before;
    endCapture();
    S.mark = [];
    if (back && back.puzzle) {
      POSITION.forEach(k => { S[k] = back[k]; });
      judge();
      S.sel = [];
      drawStill();   // put back, not played
      recompute();
      importPanel(back.puzzle.imported ? 'after' : 'start');
    } else open();
    iSay('');
  }

  /* A refusal is not a dead end: the grid stays on the board with the squares
     the validator wants re-read tinted, so the fix is one tap away. */
  function refuse(res, seed) {
    if (!S.capture) startCapture(seed);
    S.mark = res.cells || [];
    captureRefresh();
    iSay(res.message, 'warn');
    /* Under the sticky bar or above the window: bring the reason into view. */
    if ($('capMsg').getBoundingClientRect().top < 48) Mo.toTop();
  }

  /* `kept` is a puzzle to put to one side that isn't on the board yet. */
  function acceptImport(res, kept) {
    stopReplay();
    const p = res.puzzle;
    $('iText').value = '';
    held = 0;
    const here = kept || (S.capture ? S.before.here : standing());
    endCapture();
    /* One you have already made a start on comes back as you left it. */
    const had = makeWay(p.p, here).back;
    if (had) resume(had); else load(p);
    I.save(p);
    I.setHash(p.p);
    importPanel('after');
    renderSaved();
    iSay(res.message, res.walk.filled === 81 ? 'good' : '');
    Mo.toTop();
    if (had) flash('You’ve played some of this one already, so here it is as you left it.');
    else flash('Your puzzle is on the board: play it as you would any other. If you’re already ' +
          'well into it, press Catch me up to skip the moves you’ve made.');
  }

  /* ---------------- a screenshot ----------------
     The board as it stands in another app: what was printed, what you have put
     in, your notes, and the ones you have crossed off. scan.js reads it. */
  let scanning = false;
  const ASK = 'Stuck on one in another app?';
  /* Under the buttons, and in the New game list, which has one as well. */
  function shotSay(msg, kind) {
    [['pStuck', msg || ASK], ['pShotSay', msg]].forEach(([id, says]) => {
      $(id).textContent = says;
      $(id).className = 'note' + (kind ? ' ' + kind : '');
    });
  }
  function readShot(file) {
    if (!file || scanning) return;
    scanning = true;
    shotSay('Reading it\u2026');
    iSay('Reading it\u2026');
    const done = (msg, kind) => { scanning = false; shotSay(msg || '', kind); iSay(msg || '', kind); };
    Sc.pixels(file).then(img => new Promise(go => setTimeout(() => go(Sc.board(img)), 30))).then(r => {
      if (!r) { done('There’s no Sudoku grid to be found in that. It has to be a screenshot with the whole grid showing, not a photo of one.', 'warn'); return; }
      const q = r.puzzle, res = q.ok ? I.analyze(q.p.join(''), NAMES, onMaster() ? M : null) : null;
      done('');
      closeSheet();
      if (res && res.ok) { acceptShot(r, res); return; }
      /* What could be read, on the board, to be put right by hand. */
      const seed = q.grid.map((v, i) => (r.given[i] === false ? 0 : v)).join('');
      stopReplay();
      if (S.capture) cancelCapture();
      refuse({ cells: q.doubt, message: 'Those are the ' + plural(seed.replace(/0/g, '').length, 'digit') + ' that could be read, and they don’t make a Sudoku with one answer. ' +
        (r.lines ? 'There’s a hint drawn over the board in that picture. Put it away and take another, or check' : 'Check') +
        ' them against your screenshot' + (q.doubt.length ? ', the red squares first.' : '.') }, seed);
    }).catch(() => done('That isn’t a picture this browser can open.', 'warn'));
  }
  function acceptShot(r, res) {
    const p = res.puzzle, q = r.puzzle;
    stopReplay();
    if (S.capture) cancelCapture();
    if (S.quiz) stopQuiz();
    makeWay(p.p);                           // the picture is where you have got to with it
    load(p);
    /* With a hint drawn on it the notes are part faded and part covered, and a
       note misread is a mistake nobody would think to look for. */
    if (r.lines) q.notes = q.notes.map(() => 0);
    const empty = q.grid.filter(v => !v).length, noted = q.notes.filter((m, i) => m && !q.grid[i]).length;
    const all = noted >= empty * 0.6, base = C.baseCandidates(q.grid);
    S.grid = q.grid.slice();
    S.own = !S.fill && !all;
    S.notes = S.grid.map((v, i) => (v ? new Set() : (all || S.own) && (q.notes[i] || S.own) ? new Set(Re.digits(q.notes[i])) : base[i]));
    S.off = S.grid.map((v, i) => new Set(v || !all ? [] : Re.digits(q.off[i])));
    S.under = S.own ? blank() : bury();
    S.tally.begun = S.grid.filter((v, i) => v && !S.given[i]).length;
    S.log = [[S.own ? 1 : 0]];
    S.seen = Re.start(p.p, S.own);
    S.by = 2;
    S.moved = Date.now();
    judge();
    drawStill();
    recompute();
    I.save(p);
    I.setHash(p.p);
    renderSaved();
    importPanel('after');
    wake();
    Mo.toTop();
    const wrong = S.grid.filter((v, i) => v && v !== S.sol[i]).length;
    const lost = S.own ? 0 : S.grid.filter((v, i) => astray(i)).length;
    const hard = q.fixed.map(i => C.cellName(i) + ' as ' + S.grid[i]);
    flash('Read ' + plural(r.count, 'digit') + (r.lines ? '. There’s a hint drawn over the board in that picture, so its notes were left out and a digit under it may be missing. For all of it, put the hint away and take another.' : all ? ' and your notes.' : noted && !S.own ? '. Only some squares had notes, so they’ve all been filled in.' : '.') +
      (hard.length ? ' ' + listed(hard) + (hard.length > 1 ? ' were' : ' was') + ' hard to read, so check ' + (hard.length > 1 ? 'those.' : 'that one.') : '') +
      (wrong ? S.autocheck ? ' ' + (wrong > 1 ? wrong + ' of the digits you put in are wrong, and struck' : 'One of the digits you put in is wrong, and struck') + ' through.'
        : ' One of the digits you put in is wrong: turn on Autocheck, in Settings, to see which.' : '') +
      (lost ? ' A note has gone that shouldn’t have. Press Check my notes to see where.' : '') +
      (!wrong && !lost ? ' The coach is ready when you are.' : ''), wrong || lost ? 'warn' : 'good');
  }
  const pictureIn = list => [...(list || [])].find(f => /^image\//.test(f.type));

  /* Checking is up to a few hundred solver runs when the grid turns out to be
     wrong — under a second, but it blocks, so the panel says what it is doing
     and the work waits one frame for that to land on screen. */
  function check(text, seed) {
    iSay('Checking the grid… if something’s wrong, finding where takes a second or two.');
    setTimeout(() => {
      const res = I.analyze(text, NAMES, onMaster() ? M : null);
      if (res.ok) acceptImport(res);
      else if (res.code === 'length' || res.code === 'empty') iSay(res.message, 'warn');
      else refuse(res, seed);
    }, 30);
  }

  function finishCapture() { check(S.grid.join(''), null); }

  /* A string of the right length that is not a puzzle is worth putting on the
     board — capture mode opens on it with the bad squares marked, so the fix is
     a tap. One of the wrong length has nothing to show yet. */
  /* The box lays itself out as you type: nine to a line, grouped in threes.
     Everything is rebuilt from the grid characters alone, so the separators are
     never something you have to type, delete, or get wrong — which is the point,
     since a run of eighty-one characters cannot be read against a printed grid
     and nine rows of nine can.

     The caret is carried by COUNT rather than by position — how many grid
     characters were in front of it — because the positions either side of a
     relayout mean different things. */
  let held = 0;

  function relayout(e) {
    const el = $('iText');
    /* A pasted grid may come in a frame of dashes. Blanked where it stands, so
       the count up to the caret still works. */
    const raw = I.unframe(el.value);
    const upto = el.selectionStart === null ? raw.length : el.selectionStart;
    const chars = [];
    let n = 0;
    for (let k = 0; k < raw.length; k++) {
      if (!I.gridChar(raw[k])) continue;
      if (k < upto) n++;
      chars.push(raw[k]);
    }
    /* Backspace onto a space or a line break deleted furniture, not anything
       you typed, so the relayout puts it straight back and the key appears to
       have done nothing. Take the digit in front of it instead — that is what
       was meant, and a key that does nothing feels broken. */
    if (e && /backward/i.test(e.inputType || '') && chars.length === held && n > 0) {
      chars.splice(n - 1, 1);
      n--;
    }
    const text = I.gridify(chars.join(''));
    held = chars.length;
    pasteSay(held + ' of 81');
    if (text === el.value) return;
    el.value = text;
    const pos = I.gridCaret(n, text.length);
    try { el.setSelectionRange(pos, pos); } catch (err) { /* not focused */ }
  }

  /* The digit box lives in the Puzzle panel, under the coach: that is where
     someone stuck is looking. */
  function openPaste() {
    importPanel('paste');
    relayout(null);
    $('iText').focus({ preventScroll: true });
    Mo.toSee($('iPasteBox'));
  }

  function loadPasted() {
    const raw = $('iText').value;
    check(raw, I.normalise(raw));
  }

  /* Play every forced move from the printed digits and stop at the first
     advanced pattern — the wall, which is where someone who is stuck already
     is. Run from the givens rather than from the board in front of you: this
     way it is sound even when the position you typed has a wrong digit in it,
     and Restart is right there if you would rather play it yourself. */
  function catchUp() {
    if (!S.puzzle) return;
    const given = C.parse(S.puzzle.p);
    const w = I.walk(given, null, I.ADV_RANK);
    const played = w.played.map(x => x[1] + ' × ' + NAMES[x[0]]).join(', ') || 'nothing';
    /* Nothing to catch up to. Playing it out would finish the puzzle for you, and
       the board it would wipe is the one with the mistake in it. */
    if (w.filled === 81) {
      iSay('This one needs nothing advanced: ' + played + ' and it’s done. So if you’re stuck, you aren’t missing a pattern. ' +
        'It’s a single you haven’t seen yet, or something on the board is wrong: <b>Autocheck</b>, in Settings, strikes out a wrong ' +
        'digit, and <b>Check my notes</b> finds a note that shouldn’t have gone. Your board is as you left it.', 'good');
      return;
    }
    const undoes = started(standing()) ? ' <b>Undo</b> puts your own board back.' : '';
    if (S.solved) { S.history = []; S.future = []; } else snapshot();
    S.grid = w.grid;
    S.notes = w.notes;
    S.off = blank(); S.hi = blank(); S.under = bury();
    S.given = given.map(v => v > 0);
    S.wrong = new Array(81).fill(false);
    S.sel = []; S.focus = null; S.hint = S.pick = null; S.level = 0; S.card = false;
    S.solved = false; S.noteCheck = null; S.mark = [];
    S.own = false; S.result = null; S.tally.applied += moves(w);
    S.by = 1; S.moved = Date.now();
    recompute();
    if (w.stopped) {
      iSay('Played ' + played + ', and stopped at the first <b>' + NAMES[w.stopped.id] +
        '</b>, with ' + w.filled + ' of 81 squares filled and notes in. That’s where you’re stuck, and the ' +
        'coach is ready: look for it yourself before you press <b>Show me more</b>.' + undoes);
    } else {
      iSay('Played ' + played + ', and then nothing else works, with ' + w.filled + ' of 81 ' +
        'squares filled. This one needs something beyond the nine patterns this site teaches.' + undoes, 'warn');
    }
    Mo.toTop();
  }

  /* Saved imports are the puzzle, not the position: 81 characters that survive
     anything. Restart already exists for getting back to the start of one. */
  function savedLabel(p) {
    const d = p.imported ? new Date(p.imported) : null;
    const when = d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' · ' : '';
    return when + p.givens + ' givens';
  }

  function renderSaved() {
    const el = $('iSaved');
    el.innerHTML = '';
    I.saved().forEach(p => {
      const label = savedLabel(p);
      const wrap = document.createElement('span');
      wrap.className = 'saved';
      const b = document.createElement('button');
      b.className = 'chip' + (p.adv && p.adv.length ? ' adv' : '');
      b.type = 'button';
      b.textContent = label;
      const hard = (p.adv || []).concat(p.mst || []);
      b.title = 'Load this imported puzzle' +
        (hard.length ? ' — needs ' + hard.map(x => NAMES[x] || x).join(' + ') : '');
      b.addEventListener('click', () => {
        if (S.capture) cancelCapture();
        begin(p);
        I.setHash(p.p);
        importPanel('after');
        iSay('Back on your imported puzzle: ' + label + '.');
      });
      const x = document.createElement('button');
      x.className = 'chip x';
      x.type = 'button';
      x.textContent = '×';
      x.title = 'Forget this one';
      x.setAttribute('aria-label', 'Forget the import from ' + label);
      x.addEventListener('click', () => { Ke.drop('i', p.p); I.forget(p.p); renderSaved(); });
      wrap.appendChild(b); wrap.appendChild(x);
      el.appendChild(wrap);
    });
  }

  /* The puzzle, not how far you have got with it. */
  function copyLink() {
    if (!S.puzzle) return;
    const url = window.location.href.replace(/[?#].*$/, '') + '#p=' + S.puzzle.p;
    const ok = () => flash('Link copied. The puzzle is stored in the link itself, so it opens on any device.', 'good');
    const no = () => flash('Couldn’t copy it here. This is the link: ' + url);
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, no);
      else no();
    } catch (e) { no(); }
  }

  P.give({ iSay, importPanel, captureRefresh, startCapture, captureEnter, cancelCapture, acceptImport,
        readShot, pictureIn, finishCapture, relayout, openPaste, loadPasted, catchUp, renderSaved,
        copyLink });
})();
