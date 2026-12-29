/* play-draw.js — The Play page, part 8 of 10: the board, the pads and the words beside them, drawn
   from the position. It changes none of it. What moves is worked out here too. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const Sg = window.SudokuSigns, C = window.SudokuCore, Mo = window.SudokuMotion, Ga = window.SudokuGame,
        Li = window.SudokuLies, Fo = window.SudokuFollow;
  const { onMaster, $, boardEl, geoEl, S, STEP, NAMES, ADVANCED, MASTER, tierOf, plural, EXPLAIN, lessonHref, cells,
        tintHouses, padPen, padMark, live, lastSel, missed, canFill, groups,
        chooseDefault, article, setChips, defLine, stepsOf, opened, showStep, cardFits, cardUp, openCard, drawnOn, needsFix, ROUNDS, quizPool, quizAnswer,
        savePosition, paintClock, took, renderFinish, renderPrint, renderFacts } = P.before;

  /* ---------------- what just changed ----------------
     Nothing that makes a move plays an animation. The redraw compares the
     board with the one it drew last and works out what happened from that, so
     a digit lands the same way whether you wrote it, Autoclear forced it or
     the coach played it, and Undo needs no code of its own. motion.js plays
     the result; the effects themselves are in site.css.

     What it did to the notes and the digits is worked out in core.js, for the check
     board as well. Two things a comparison cannot tell, and is told: the order Autoclear
     forced its squares in (S.trail), and that a restored position is not a
     move at all (drawStill()). */
  let painted = null;
  const drawStill = () => { painted = null; };
  /* A page just opened is only there: nothing on it has come from anywhere. */
  let begun = false;
  const show = (el, on) => { if (begun) Mo.show(el, on); else el.hidden = !on; };
  function picture() {
    const f = S.mine ? null : S.pick, back = f && S.hint && S.hint.end && S.level >= STEP.GOES ? f.elims : [];
    /* As it is drawn: looked back at, what the hint took is red again and not crossed off. */
    const off = S.off.map(x => new Set(x));
    back.forEach(e => off[e.cell].delete(e.digit));
    return {
      grid: S.grid.slice(), given: S.given.join(), solved: S.solved, miss: S.noteCheck,
      notes: S.notes.map((x, i) => new Set(S.grid[i] ? [] : x)), off,
      hi: S.hi.map(x => new Set(x)), wrong: S.wrong.slice(),
      pick: f ? f.id + ':' + f.cells.join() + ':' + f.digits.join() : '', level: f ? S.level : 0,
      focus: S.focus, twos: S.twos, solo: !!(f && S.focus && S.level >= STEP.SQUARES && f.soloDigit === S.focus),
      shown: f ? [...(S.level >= STEP.SQUARES ? f.cells : []), ...(S.level >= STEP.GOES ? f.elims.map(e => e.cell) : [])] : [],
      mine: S.mine && !!S.pick
    };
  }
  /* Corner to corner, for a change with no one square it came from. */
  const sweep = i => (C.rowOf(i) + C.colOf(i)) * 0.6;

  function changes() {
    const was = painted, now = picture(), trail = S.trail, list = [];
    painted = now;
    S.trail = [];
    if (!was || Mo.quiet()) return { list, beats: null };
    const put = (el, fx, i) => list.push([el, fx, i]);
    const note = (i, d) => cells[i].notes[d - 1];
    /* A hint going, or giving way to another: what it had coloured goes back with it. */
    if (now.pick !== was.pick || now.level < was.level) new Set(was.shown).forEach(c => put(cells[c].el, 'wash', 0));

    if (now.given !== was.given && !S.capture) {
      /* A different puzzle: the digits go down corner to corner, and the notes
         come up under them a square at a time. */
      for (let i = 0; i < 81; i++) {
        if (now.grid[i]) put(cells[i].val, 'place', sweep(i));
        else put(cells[i].pencil, 'in', 7 + sweep(i) * 0.4);
      }
    } else {
      const filled = [], at = new Map();
      for (let i = 0; i < 81; i++) if (now.grid[i] && now.grid[i] !== was.grid[i]) filled.push(i);
      const forced = trail.filter(i => filled.indexOf(i) >= 0);
      const per = Math.min(4, 24 / Math.max(1, forced.length));
      filled.forEach(i => {
        const k = forced.indexOf(i);
        at.set(i, k >= 0 ? k * per : filled.length > 1 ? sweep(i) : 0);
        put(cells[i].val, S.wrong[i] ? 'wrong' : 'place', at.get(i));
        /* The notes it had stay until it lands, and go under it. */
        put(cells[i].pencil, 'wash', at.get(i));
      });
      C.changed(was, now, cells, at, put);
    }
    if (was.miss && now.miss !== was.miss) was.miss.forEach(i => put(note(i, S.sol[i]), 'wash', 0));
    if (now.miss && now.miss !== was.miss) {
      now.miss.forEach((i, k) => put(note(i, S.sol[i]), 'place', k * Math.min(3, 18 / now.miss.length)));
    }

    /* The ladder: only the steps taken since the last redraw, so tapping
       about on the board with a hint up does not play the hint again. */
    let beats = null;
    const from = now.pick === was.pick ? was.level : 0;
    if (was.mine && now.pick) {
      /* Back from your own board: it was all there a moment ago, so it comes back as one. */
      now.shown.forEach(c => put(cells[c].el, 'wash', 0));
      put(geoEl, 'in', 0);
    } else if (now.pick && now.level > from) {
      const f = S.pick;
      const sc = Mo.score({ id: f.id, cells: f.cells, lines: f.lines, units: f.units, kills: f.elims }, from, now.level);
      sc.cell.forEach((i, c) => put(cells[c].el, 'wash', i));
      /* One whose stroke is being taken back is only turning red. */
      const bare = new Set(list.filter(x => x[1] === 'unstrike').map(x => x[0]));
      sc.kill.forEach((i, k) => { const [c, d] = k.split(':'), el = note(+c, +d); if (!bare.has(el)) put(el, 'strike', i); });
      beats = sc.line;
    }
    return { list, beats };
  }

  /* The hint again from the top: back to a bare board, with nothing left
     half way, and up to the step you were on. On a phone the board is above
     the coach and may be off the screen, so it is brought back first. */
  function again() {
    if (!S.pick || S.level < STEP.WHERE) return;
    if (S.mine || S.took) { S.mine = S.took = false; render(); }
    const run = () => {
      const lv = S.level;
      if (!S.pick || lv < STEP.WHERE) return;
      S.level = STEP.NAME; render(true);
      Mo.finish($('boardwrap'));
      S.level = lv; render(true);
    };
    if ($('boardwrap').getBoundingClientRect().bottom < window.innerHeight * 0.4) Mo.toTop().then(run);
    else run();
  }

  /* ---------------- render ---------------- */
  function render(boardOnly) {
    const change = changes();
    /* A new move finishes the last one rather than playing over it. A tap that
       only moves the selection changes nothing, and lets it run. */
    if (change.list.length) Mo.finish($('boardwrap'), true);
    const f = S.mine ? null : S.pick, lvl = S.level;
    const showUnits = f && lvl >= STEP.WHERE, showCells = f && lvl >= STEP.SQUARES, showElims = f && lvl >= STEP.GOES;

    const unitSet = new Set(), patSet = new Set(), tgtSet = new Set();
    if (showUnits && f.units) f.units.forEach(u => u.forEach(i => unitSet.add(i)));
    if (showCells) f.cells.forEach(i => patSet.add(i));
    const elimMap = new Map(), over = !!S.hint && !!S.hint.end;
    if (showElims) f.elims.forEach(e => {
      tgtSet.add(e.cell);
      if (!elimMap.has(e.cell)) elimMap.set(e.cell, new Set());
      elimMap.get(e.cell).add(e.digit);
    });
    /* The validator's marks ride the same red tint an elimination target wears.
       They have to be a background rather than the struck-through digit .bad
       gives you: half of what a failed import wants to point at is an EMPTY
       square — the given you skipped — and a slash through nothing is nothing. */
    S.mark.forEach(i => tgtSet.add(i));

    const selSet = new Set(S.sel);
    const last = lastSel();
    const noteBad = new Set(S.noteCheck || []);

    boardEl.classList.toggle('solo', painted.solo);
    /* Seek mode, which is simply "a focus digit is set" — the coach's own solo
       above is a special case of it, not a different thing. Not `hunt`: that
       class already belongs to a text block on the patterns page, and `.hunt
       span` would repaint every digit on this board amber. */
    /* Two-mark is the same mode asked a different question — "where are the
       squares down to two notes" instead of "where are the 7s" — so it wears
       the same dim rather than a second one. Both at once is the first step of
       the XY-Wing hunt: the two-mark squares still holding the digit are the
       only squares a wing can be. Off while transcribing, where there are no
       notes yet and it would dim the board you are typing into. */
    const twos = S.twos && !S.capture;
    boardEl.classList.toggle('seek', !!S.focus || twos);
    /* A digit lit is something to find, so nothing else on the board may be as strong. */
    boardEl.classList.toggle('finding', !!S.focus);

    for (let i = 0; i < 81; i++) {
      const c = cells[i], el = c.el, v = S.grid[i];
      C.wear(el, 'sq' +
        (S.given[i] ? ' given' : (v ? ' user' : '')) +
        (unitSet.has(i) ? ' unit' : '') +
        (patSet.has(i) ? ' pat' : '') +
        (tgtSet.has(i) ? ' tgt' : '') +
        (f && showCells && f.pivot === i ? ' pivot' : '') +
        (S.wrong[i] ? ' bad' : '') +
        (S.focus && v === S.focus ? ' hit' : '') +
        /* Cold: this square cannot hold the focus digit, so it steps back. The
           test is the same one the note wears .lit for — a filled square counts
           only if it IS the digit, an empty one only if the digit is still a
           live note in it. A digit you crossed off yourself is a decision, and
           the square goes cold on it exactly like the coach's board would. */
        ((S.focus && !(v === S.focus
          || (!v && S.notes[i].has(S.focus) && !S.off[i].has(S.focus))))
         || (twos && (v || live(i).size !== 2)) ? ' cold' : '') +
        (selSet.has(i) ? ' sel' : '') +
        (last === i ? ' last' : ''));
      el.setAttribute('aria-selected', String(selSet.has(i)));
      C.relabel(el, C.squareLabel(i, v, [...live(i)].sort((a, b) => a - b), [
        S.given[i] && !S.capture ? 'given' : '',
        S.wrong[i] ? (S.capture ? 'repeated' : 'wrong') : '',
        patSet.has(i) ? 'in the pattern' : '',
        elimMap.has(i) ? 'loses ' + [...elimMap.get(i)].sort((a, b) => a - b).join(' and ') : '',
        S.mark.indexOf(i) >= 0 ? 'check this one' : '',
        noteBad.has(i) ? 'its true digit has been removed' : ''
      ].filter(Boolean).join(', ')));

      C.write(c.val, v);
      const showNotes = !v;
      c.notes.forEach((sp, k) => {
        const d = k + 1;
        const on = showNotes && S.notes[i].has(d);
        const flagged = showNotes && noteBad.has(i) && d === S.sol[i];
        /* Looking back at a move that is made, what went is drawn as it was before it: a red tile, and no line through it. */
        const crossed = on && S.off[i].has(d) && !(over && elimMap.has(i) && elimMap.get(i).has(d));
        C.wear(sp, 'nt' + (on || flagged ? ' on' : '') +
          (crossed ? ' xoff' : '') +
          (on && !crossed && S.hi[i].has(d) ? ' hi' : '') +
          (on && !crossed && S.focus === d ? ' lit solo' : '') +
          (on && showCells && patSet.has(i) && f.digits.includes(d) ? ' patd' : '') +
          (on && elimMap.has(i) && elimMap.get(i).has(d) ? ' dead' : '') +
          (flagged ? ' miss' : ''));
      });
    }

    tintHouses();

    /* Which square a screen reader is on while the board has the focus. */
    const cur = last !== null ? last : S.at;
    if (cur === null) boardEl.removeAttribute('aria-activedescendant');
    else boardEl.setAttribute('aria-activedescendant', 'sq' + cur);

    /* geometry overlay — drawn by core.js, which the check board shares */
    C.drawGeo(geoEl, showCells ? f.lines : null, change.beats);
    change.list.forEach(([el, fx, i]) => Mo.play(el, fx, i));
    if (boardOnly === true) return;
    renderCard();

    /* The two pads say different things. The pen's is about the board: which digits are
       still to place, and how many of each. The marking one is about the selected
       squares: what is noted in them. So the pen's keys stay as they are whatever is
       selected, and a digit goes back only when all nine of it are down.

       `focused` is painted only while the pad is in focus mode. The focus digit
       survives selecting a square — the board keeps it lit — but the pad shows
       what the next tap will do, and while a square is selected the next tap is
       an entry, not a focus. */
    const focusing = !S.sel.length;
    /* The exception is Erase with squares selected. There the pen takes back what you
       wrote in them, so the digits it would take are red and the others go back, with
       their dots, rather than nine live keys that all answer with a refusal. */
    const erasing = S.pencil === 'erase' && !focusing && !S.capture;
    const mine = erasing ? S.sel.filter(i => !S.given[i]).map(i => S.grid[i]).filter(Boolean) : [];
    [...padPen.children].forEach((b, k) => {
      const d = k + 1;
      const placed = S.grid.filter(v => v === d).length;
      b.classList.toggle('done', erasing ? !mine.includes(d) : placed >= 9);
      b.classList.toggle('focused', focusing && S.focus === d);
      /* How many are left, as that many dots: see .left in the stylesheet. */
      b.querySelector('.left').style.setProperty('--n', Math.max(0, 9 - placed));
      b.setAttribute('aria-label', d + (placed >= 9 ? ', all placed' : ', ' + (9 - placed) + ' left'));
    });
    /* The marking pad reads back the selection. A key wears the strongest thing its
       number is in any of the squares: highlighted, or else still in, or else crossed
       off (or, where you write your own, written). That is at full strength when it is
       so in every one of them, which is also when the press would take the mark off,
       and at half when it is so in only some. It wears them whichever button is on,
       because a tap and a hold are both to hand. Out when no selected square has the
       note at all, because the press would do nothing. */
    const jots = S.own && !S.capture, open = S.sel.filter(i => !S.grid[i]);
    padMark.classList.toggle('jotmode', jots);
    padMark.classList.toggle('rubmode', S.pencil === 'erase');
    padPen.classList.toggle('rubmode', S.pencil === 'erase');
    [...padMark.children].forEach((b, k) => {
      const d = k + 1;
      const writes = jots && S.pencil === 'off';
      const cells = open.filter(i => writes || S.notes[i].has(d) || (S.pencil !== 'erase' && missed(i, d)));
      /* No mark to show in Erase: the press takes the note away rather than
         toggling one, so all there is to say is how many of them have it. */
      const rub = S.pencil === 'erase', had = jots ? open.filter(i => S.notes[i].has(d)) : writes ? [] : cells;
      const off = rub ? 0 : had.filter(i => S.off[i].has(d)).length;
      const hi = rub ? 0 : had.filter(i => S.hi[i].has(d) && !S.off[i].has(d)).length;
      const worn = hi || had.length - off || off;
      b.classList.toggle('hi', hi > 0);
      b.classList.toggle('noted', !rub && !hi && had.length > 0 && (jots || off === had.length));
      b.classList.toggle('some', worn > 0 && worn < open.length);
      b.classList.toggle('done', focusing);
      b.classList.toggle('out', !focusing && !cells.length);
      b.setAttribute('aria-disabled', !focusing && !cells.length);
    });
    /* On a board that started without notes the third mode writes them instead,
       Autofill takes the room Autoclear leaves, and Autoclear has nothing to
       go on. */
    $('bOff').lastElementChild.textContent = jots ? 'Write' : 'Cross off';
    $('bOff').title = jots ? 'Write — a tap on the left pad puts a note in a square, or takes it out again. Hold a key to highlight.'
      : 'Cross off — a tap on the left pad is a real elimination, drawn rather than deleted. Tap again to put it back. Hold a key to highlight.';
    $('bOff').firstElementChild.className = 'ic ic-' + (jots ? 'write' : 'crossoff');
    $('bAutofill').classList.toggle('stretch', jots);
    $('bAutoclear').hidden = S.capture || jots;
    $('capMark').textContent =
      S.pencil === 'hi' ? 'Highlight' : S.pencil === 'erase' ? 'Erase' : jots ? 'Notes' : 'Cross off';
    $('capPen').textContent = S.pencil === 'erase' ? 'Erase' : 'Pen';
    Mo.show($('bDrop'), !!S.sel.length);
    $('dropSay').textContent = S.sel.length > 1 ? 'Deselect all' : 'Deselect';
    /* Kept short enough to hold one line down to the 320px board floor. The
       height of this line is part of the constant .tplay sizes the board
       against, so a second line here silently costs the board 17px. That is 44
       characters. */
    Mo.write($('padHint'), S.capture
      ? (S.sel.length !== 1 ? 'Importing: tap a square, then its number'
                  : 'Tap the number printed in this square')
      : focusing
        ? (S.multi ? 'Multi is on: tap squares to add them'
                   : 'Tap or drag squares, or a number to light it')
        : S.pencil === 'erase'
          ? 'Left pad removes a note, right pad a digit'
          : S.sel.length === 1
            ? S.pencil === 'hi' ? 'Left pad highlights, right writes a digit'
              : 'Left pad: tap ' + (jots ? 'writes a note' : 'crosses off') + ', hold highlights'
            : 'Left pad ' + (jots ? 'notes' : 'marks') + (S.sel.length > 2 ? ' all ' + S.sel.length : ' both') + ', right lights a number');

    $('bAutoclear').setAttribute('aria-pressed', S.autoclear);
    $('bHi').setAttribute('aria-pressed', S.pencil === 'hi');
    $('bOff').setAttribute('aria-pressed', S.pencil === 'off');
    $('bErase').setAttribute('aria-pressed', S.pencil === 'erase');
    $('bMulti').setAttribute('aria-pressed', S.multi);
    $('bTwos').setAttribute('aria-pressed', S.twos);
    $('bUndo').disabled = !S.history.length;
    /* Capture mode borrows the board, so everything that acts on a position
       rather than builds one steps out of the way for the duration. Undo,
       Erase and the pen pad stay: those are the transcription controls. The
       marking pad goes with the rest — there are no notes to mark yet. */
    ['bAutofill', 'bAutoclear', 'bHi', 'bOff', 'bErase', 'bMore', 'bCheckNotes', 'bNew',
     'bRestart', 'bCatchUp', 'bLink', 'bClearBase', 'bQuiz', 'bTypeIn', 'bShot', 'bClearRecord', 'bSaveCopy', 'bRestoreCopy']
      .forEach(id => { $(id).disabled = S.capture; });
    /* Nothing left for these to work on. */
    if (!S.capture) $('bAutofill').disabled = !canFill();
    Mo.show($('fixRow'), needsFix());
    if (S.solved) ['bMore', 'bCheckNotes', 'bClearBase'].forEach(id => { $(id).disabled = true; });
    if (S.replay) ['bRestart', 'bCheckNotes', 'bClearBase', 'bCatchUp'].forEach(id => { $(id).disabled = true; });
    /* The tool column swaps over for capture; Undo is the one both share. */
    ['bErase', 'bHi', 'bOff', 'bAutofill'].forEach(id => { $(id).hidden = S.capture; });
    ['bCapDone', 'bCapClear', 'bCapCancel'].forEach(id => { $(id).hidden = !S.capture; });
    /* While typing, the "entered" tag already counts the squares filled. */
    $('mProg').hidden = S.capture;
    $('bQuiz').textContent = S.quiz && !S.quiz.done ? 'Stop naming' : 'Name it — ten in a row';
    $('bQuiz').setAttribute('aria-pressed', !!(S.quiz && !S.quiz.done));
    [...padMark.children].forEach(b => { b.disabled = S.capture; });
    [...$('drills').querySelectorAll('.chip'), ...$('record').querySelectorAll('.rowdo')].forEach(b => { b.disabled = S.capture || 'none' in b.dataset; });

    /* meta */
    const q = S.quiz, tag = S.capture ? S.grid.filter(v => v).length + ' entered'
      : q ? (q.done ? q.score + ' of ' + ROUNDS : q.n + ' of ' + ROUNDS) : '';
    $('mLevel').textContent = S.capture ? 'Importing' : S.replay ? 'Looking back' : q ? 'Name it' : S.drill ? 'Drill'
      : Ga.nameOf(tierOf(S.puzzle));
    $('mNote').textContent = tag;
    $('mNote').hidden = !tag;
    $('bNew').hidden = S.capture;
    $('mProg').textContent = S.grid.filter(v => v).length + ' of 81';
    $('boardwrap').classList.toggle('inspecting', S.inspect);
    renderCoach();
    renderInspector();
    renderFacts();
    renderPrint();
    renderFinish();
    paintClock();
    begun = true;
  }

  /* Where the coach's words are, and what is between the board and the pads: a way to the
     coach on a screen that has no room for it, and with something drawn, whose board to look
     at. One set of words in one of two places, so there is never a second to keep in step. */
  function renderCard() {
    const up = cardUp(), pads = $('deck').querySelector('.pads'), el = $('hint'), home = up ? pads : $('coach');
    if (el.parentNode !== home) {
      const held = el.contains(document.activeElement) ? document.activeElement : null;
      home.append(el);
      if (held) held.focus({ preventScroll: true });
      Mo.play(up ? el : pads.querySelector('.padrow'), 'in');
    }
    pads.classList.toggle('coached', up);
    /* What became of the hint goes on the button that opens it, and there is room for that beside
       squares you have selected, where a plain Hint has to wait. */
    const b = $('bHint'), told = Fo.brief(S.hint), over = !!S.hint && !!S.hint.end;
    show($('bPads'), up);
    show(b, !up && cardFits() && (!S.sel.length || !!told));
    b.innerHTML = told ? sayIcon(told) + told.text : 'Hint';
    if (told) { b.dataset.tone = told.tone; b.setAttribute('aria-label', told.text + ': the hint'); }
    else { delete b.dataset.tone; b.removeAttribute('aria-label'); }
    show($('view2'), drawnOn() && (up || !cardFits() || !(over || (S.hint && S.hint.said))));
    $('view2').classList.toggle('over', over);
    $('bCoachView').setAttribute('aria-pressed', !S.mine);
    $('bMyView').setAttribute('aria-pressed', S.mine);
  }

  /* The report. Everything it says comes out of SudokuTech.verify — this only
     decides the order to say it in: what you have got, what you nearly had,
     and, when neither, why nothing fits. */
  function renderInspector() {
    const btn = $('bInspect'), out = $('nReport'), count = $('nCount');
    btn.setAttribute('aria-pressed', S.inspect);
    btn.textContent = S.inspect ? 'Stop inspecting' : 'Inspect the board';
    btn.disabled = S.capture;
    $('bInspClear').disabled = !S.sel.length;
    $('nNote').hidden = S.inspect;
    count.hidden = !S.inspect;
    count.textContent = S.sel.length
      ? S.sel.length + ' square' + (S.sel.length === 1 ? '' : 's') + ' selected'
      : 'tap the squares you’re looking at';

    if (!S.report) {
      Mo.write(out, S.inspect
        ? '<p class="none">Tap the squares you think make a pattern. Tap one again to drop it.</p>' : '');
      out.hidden = !S.inspect;
      return;
    }

    const r = S.report, p = [];
    const names = a => a.map(C.cellName).join(', ');
    /* `kills: []` is a result, not a failure — it is the whole reason this
       exists, so it gets the longer sentence rather than an apology. */
    const killLine = (k, put, shaky) => shaky
      ? 'But it’s built on a digit or a note that’s wrong, so don’t play it. <b>Check my notes</b> finds which.'
      : put
      ? 'Puts <b>' + put.digit + ' in ' + C.cellName(put.cell) + '</b>.'
      : k.length
      ? 'Removes ' + k.length + ' candidate' + (k.length === 1 ? '' : 's') + ': <b>' +
        k.map(x => x.digit + ' from ' + C.cellName(x.cell)).join(', ') + '</b>.'
      : '<b>Removes nothing.</b> The pattern is real, but every square it would clear has already lost those digits, which is why the coach never lists it.';

    if (r.filled.length) p.push('<p class="dim">' + names(r.filled) + ' already ' +
      (r.filled.length === 1 ? 'holds a digit' : 'hold digits') + ', so ' +
      (r.filled.length === 1 ? 'it’s' : 'they’re') + ' left out.</p>');

    r.shapes.forEach(sh => p.push('<p class="found"><b>' + sh.name + '</b> on ' +
      sh.digits.join(', ') + ' \u2014 ' + sh.region + '. ' + killLine(sh.kills, sh.placement, sh.shaky) +
      '<span class="why">' + sh.why + '</span></p>'));

    r.near.forEach(nr => {
      const bits = [];
      if (nr.missing.length) bits.push('it also needs <b>' + names(nr.missing) + '</b>');
      if (nr.extra.length) bits.push('<b>' + names(nr.extra) + '</b> ' +
        (nr.extra.length === 1 ? 'is not' : 'are not') + ' part of it');
      p.push('<p class="miss">Close: there’s ' + article(nr.name) + '<b>' + nr.name +
        '</b> on ' + nr.digits.join(', ') + ' here, but ' + bits.join(', and ') + '.</p>');
    });

    /* Only when there is nothing else to say. A near miss has already explained
       what is going on, and "no subset can live across these" printed under
       "there is a Skyscraper here" reads as the panel contradicting itself —
       true of subsets, irrelevant to the pattern it just named. */
    if (!r.shapes.length && !r.near.length) {
      let why;
      if (!r.cells.length) why = 'Every square you picked already holds a digit.';
      else if (r.cells.length === 1) why = C.cellName(r.cells[0]) + ' can still be ' +
        [...r.cand[r.cells[0]]].sort((a, b) => a - b).join(', ') + ', and nothing forces it yet.';
      else if (!r.shared.length) why = 'These squares don’t share a row, column or box, so they can’t form a pair, a triple or locked candidates, and they don’t make a single-digit pattern either.';
      else why = onMaster()
        ? 'None of the nine patterns fits these ' + r.cells.length + ' squares, and nothing on the Master tier removes a mark from here with exactly these.'
        : 'No pattern the site teaches fits these ' + r.cells.length + ' squares.';
      p.push('<p class="none">' + why + '</p>');
    }
    Mo.write(out, p.join(''));
    out.hidden = false;
  }

  const AGAIN = '<button class="again" type="button">Show it again</button>';
  /* The head of the coach's column: the pattern it has in hand, by its sign, or the
     simplest there is, or with neither what is going on. What it says there it has
     already said in the ladder under it. */
  function coachHead(id, words) {
    Mo.write($('cHead'), !id ? '<span>' + words + '</span>'
      : '<span class="signtile" data-mat="' + (MASTER.includes(id) ? 'master' : 'advanced') + '">' + Sg.sign(id) + '</span>' +
        '<span><small>' + words + ' ' + article(NAMES[id]).trim() + '</small> <b>' + NAMES[id] + '</b></span>');
  }
  function renderCoach() {
    const g = groups(), chipsEl = $('chips');
    const amiss = !S.replay && S.wrong.some(Boolean), told = S.quiz || S.replay || S.capture || S.solved ? null : S.hint, h = amiss ? null : told, over = !!h && !!h.end;
    const f = S.pick, on = !S.capture && !S.quiz && !S.solved && (S.findings.length > 0 || (over && !!f)) && !amiss;
    if (on && f && S.level > 0) coachHead(f.id, S.replay ? 'There was' : over ? 'That was' : 'The coach sees');
    else if (on && S.coach !== 'off') coachHead(chooseDefault().id, S.replay ? 'The simplest move was' : 'The simplest move is');
    else if (S.quiz && S.quiz.answered && !S.quiz.done) coachHead(S.quiz.ok ? S.quiz.answered : S.quiz.target, S.quiz.ok ? 'Yes, there’s' : 'What’s here is');
    else coachHead(null, S.capture ? 'Typing it in' : S.quiz ? (S.quiz.done ? 'Ten named' : 'Which pattern?')
      : S.solved ? 'Solved' : !S.replay && S.wrong.some(Boolean) ? 'A wrong digit' : 'Coach');
    /* Nothing there to hint at, so nothing to press for one. */
    $('hintRow').hidden = S.capture || S.solved || !!(S.quiz && (S.quiz.done || !S.quiz.answered));
    /* The way on is the button in ink: more of the hint, and then the move. */
    const last = !!f && !over && S.level >= STEP.GOES;
    $('bMore').textContent = over ? 'Next hint' : 'Show me more';
    $('bApply').disabled = !f || over || !!S.replay;
    renderSaid(told);
    $('bMore').classList.toggle('go', !last);
    $('bApply').classList.toggle('go', last);
    /* `part` is what is new in it, when some of it was already there. */
    const ladder = (markup, part) => Mo.write($('ladder'), markup, part);
    renderSteps(on ? f : null);
    if (S.capture) {
      $('cCount').textContent = S.grid.filter(v => v).length + ' of 81';
      setChips(chipsEl, []);
      ladder('<span class="step">Importing — reading the grid</span>' +
        'Tap a square, then the number printed in it; tap the same number again to take it ' +
        'back out. Leave the blanks blank. A digit repeated in a row, column or box is ' +
        'struck through as you go. When the grid matches, press <b>Check it</b>.');
      return;
    }
    const total = S.findings.length;
    const t = S.tally;
    const tal = $('cTally');
    tal.textContent = [t.hints ? plural(t.hints, 'hint') : '', t.checks ? plural(t.checks, 'check') : '',
      t.applied ? t.applied + ' applied' : ''].filter(Boolean).join(' · ');
    tal.hidden = !tal.textContent;

    /* Name it. The chips are the answers until one is pressed; after that they
       read back which was pressed and the ladder says what was there. */
    const q = S.quiz;
    $('bQuizNext').hidden = !q || !q.answered || q.done;
    $('bQuizNext').textContent = q && q.n >= ROUNDS ? 'Finish' : 'Next round';
    $('bMore').disabled = S.solved || (!total && !over) || !!(q && !q.answered);
    $('cCount').textContent = q ? 'Name it · round ' + Math.min(q.n, ROUNDS) + ' of ' + ROUNDS
      : S.solved ? 'All 81 squares' : S.coach === 'off' ? 'Hidden'
      : total ? total + ' move' + (total === 1 ? '' : 's') + ' available' : amiss ? 'Struck through on the board' : 'No moves available';

    if (q && q.done) {
      setChips(chipsEl, []);
      const missed = [...new Set(q.misses)];
      ladder('<span class="step">Name it — finished</span><b>' + q.score + ' of ' + ROUNDS +
        '</b>' + (q.score === ROUNDS ? '. Every one.' :
          missed.length ? '. Missed: <em>' + missed.map(x => NAMES[x]).join('</em>, <em>') +
          '</em>. The gallery has practice for exactly those.' : '.') +
        ' Press <b>Name it</b> again for another ten, or <b>New game</b> to play on.');
      return;
    }
    if (q && !q.answered) {
      setChips(chipsEl, quizPool().map(id => ({ id, onClick: () => quizAnswer(id) })));
      ladder('<span class="step">Round ' + q.n + ' of ' + ROUNDS + ' — which pattern is here?</span>' +
        'There are no singles left on this board. Look it over, then press the pattern you can see. ' +
        'A board can have more than one, and any pattern that’s really there counts.');
      return;
    }
    if (q) {
      setChips(chipsEl, quizPool().map(id => ({ id, pressed: id === q.answered })));
      const target = NAMES[q.target];
      ladder('<span class="step">Round ' + q.n + ' of ' + ROUNDS + ' — ' + (q.ok ? 'yes' : 'no') + '</span>' +
        (q.ok
          ? 'There’s ' + article(NAMES[q.answered]) + '<em>' + NAMES[q.answered] + '</em> here, on the squares in amber.' +
            (q.answered !== q.target ? ' This board was picked for its ' + '<em>' + target + '</em>, which is also there.' : '')
          : 'No ' + NAMES[q.answered] + ' here. What’s on the board is ' + article(target) + '<em>' + target +
            '</em>: the squares in amber.') +
        ' Score so far: <b>' + q.score + ' of ' + q.n + '</b>.' + defLine(q.ok ? q.answered : q.target) +
        (S.pick ? AGAIN : ''));
      return;
    }
    setChips(chipsEl, S.coach === 'off' ? [] :
      [...g.entries()].sort((a, b) => a[1][0].rank - b[1][0].rank).map(([id, arr]) => ({
          id,
          count: S.coach === 'full' ? arr.length : 0,
          pressed: !!(S.pick && S.pick.id === id && !over),
          title: arr.length > 1 ? 'Click again for the next of the ' + arr.length : '',
          onClick: () => {
            /* Clicking the chip you are already on walks to the next instance.
               Three X-Wings on the board is three different rectangles, and the
               count printed beside the name is a promise you can reach them. */
            const cur = S.pick && S.pick.id === id ? arr.indexOf(S.pick) : -1;
            const next = arr[(cur + 1) % arr.length], all = stepsOf(next);
            openCard();
            /* While reading the board, a chip draws. That hands out several steps of the
               hint in one click, which is what the mode is for and exactly
               why it is not what a chip does the rest of the time. The next one along starts
               where the last had got to. */
            const to = Math.max(S.inspect ? STEP.SQUARES : STEP.NAME, S.pick && !over ? S.level : 0);
            showStep(next, all.includes(to) ? to : STEP.NAME);
          }
      })));

    if (S.solved) {
      ladder('<span class="step">Solved</span>Every square correct' +
        (S.result ? ', in ' + Ga.clock(S.result.game.ms) : '') + ': ' + took() +
        '. Try a drill for the technique you leaned on most, or <b>Name it</b> for ten in a row.');
      return;
    }
    if (S.grid.every(v => v)) {
      ladder('<span class="step">Not quite</span>Every square is filled, but something in it is wrong. ' +
        (S.autocheck ? 'The wrong digits are struck through.'
          : 'Look for a digit twice in one row, column or box, or turn on <b>Autocheck</b> in Settings to be shown.'));
      return;
    }
    if (amiss) {
      ladder('<span class="step">Put this right first</span>There’s a wrong digit on the board, struck through in red. ' +
        'Anything the coach found would be built on it. Take it out, or write the right one over it, and the notes it took off come back. <b>Fix the board</b> does it for you.');
      return;
    }
    if (!total && !(over && f)) {
      const above = !onMaster() && tierOf(S.puzzle) === 'master';
      ladder('<span class="step">Nothing found</span>' +
        (S.slip ? 'Something on the board is wrong, a digit or a note, and there’s no move the coach would trust until it’s put right. Press <b>Check my notes</b> to find it.'
          : above ? 'None of the nine works from here. This puzzle needs a pattern from the tier above: switch to <b>Master</b> at the top, and the coach will look for those too.'
          : S.own ? 'No technique works from the digits alone. Press <b>Autofill</b> to have the notes filled in, and the coach can use those.'
          : !S.notes.some(s => s.size) ? 'Press <b>Autofill</b> to fill in the notes, and the coach can start reading your position.'
          : onMaster() ? 'None of the patterns the site teaches works from here. It isn’t anything you did: nothing on the board is wrong, and the puzzle needs something harder.'
          : 'None of the nine works from here, though nothing on the board is wrong. Switch to <b>Master</b> at the top, and the coach will look for those patterns too.'));
      return;
    }
    if (!f || S.level === 0) {
      const hardest = chooseDefault();
      const harder = ADVANCED.concat(MASTER);
      const adv = [...new Set(S.findings.filter(x => harder.includes(x.id) && x.id !== hardest.id)
                                        .map(x => x.id))];
      ladder('<span class="step">Before any hint</span>' +
        (S.coach === 'off'
          ? 'Coach is off. Turn it on in Settings, or press <b>Show me more</b> for one nudge.'
          : (cardUp() ? '<span>' : '<span class="sr-only">') + 'Simplest move on the board: ' + article(NAMES[hardest.id]) + '<em>' + NAMES[hardest.id] + '</em>. </span>' +
            (adv.length
              ? 'Also there, if you want a harder search: <em>' + adv.map(x => NAMES[x]).join('</em>, <em>') + '</em>.'
              : '') +
            ' Find it yourself first, then press <b>Show me more</b>.' +
            (S.own && !hardest.placement ? ' The coach works from the digits, not from notes you write. To have it follow what you rule out, press <b>Autofill</b>.' : '') +
            defLine(hardest.id)));
      return;
    }
    /* A hint has been asked for, so if the coach is leaving something out it says so. */
    const held = S.held && !S.replay && !over ? '<span class="def">Something on the board is wrong, a digit or a note. The coach is leaving out ' +
      plural(S.held, 'move') + ' built on it, so you may see one it doesn’t mention. <b>Check my notes</b> finds what’s wrong.</span>' : '';
    /* A note some digit already rules out doesn't count, and with Clear notes on entry off it is still there to be seen. */
    const about = new Set(f.cells.concat(...(f.units || [])));
    const stale = S.own ? undefined : [...about].flatMap(i => S.grid[i] ? [] : [...live(i)].filter(d => C.seenAt(S.grid, i, d) >= 0).map(d => [d, i]))[0];
    const old = stale ? ' Notes that a digit on the board already rules out don’t count, like the <b>' + stale[0] + '</b> in <b>' + C.cellName(stale[1]) + '</b>.' : '';
    /* The name stays at the head of every step after the first, which is the name. */
    /* So does which of them it is, once it has said where: there can be three of a kind on the board. */
    const head = '<span class="step">' + NAMES[f.id] + (f.digits.length === 1 && !f.placement ? ' on ' + f.digits[0] : '') +
      (S.level > STEP.WHERE || over ? ' · ' + f.region : '') + '</span>';
    const went = h && !over && !f.placement ? h.f.elims.filter(e => !h.left.includes(e)) : [], from = list => list.map(e => e.digit + ' from ' + C.cellName(e.cell)).join(', ');
    const say = {
      [STEP.NAME]: () => 'There’s ' + article(NAMES[f.id]) + '<em>' + NAMES[f.id] +
            '</em> on the board' + (f.digits.length === 1 ? ', on the digit <b>' + f.digits[0] + '</b>' : '') +
            '. No clues about where yet.' + defLine(f.id),
      [STEP.PATTERN]: () => '<span class="lies">' + Li.figure(f) + '<span>' + head + Li.words(f) +
            ' <span class="aside">Where that is on the board is the next step.</span></span></span>',
      [STEP.WHERE]: () => head + 'Look at <b>' + f.region +
            '</b>.' + (f.units && f.units.length ? ' The unit' + (f.units.length > 1 ? 's to look at are' : ' to look at is') +
            ' tinted on the board.' : ''),
      [STEP.SQUARES]: () => head +
            (f.cells.length === 1
              ? 'The square doing the work is <b>' + C.cellName(f.cells[0]) + '</b>. It’s in amber.'
              : 'The squares doing the work are <b>' + f.cells.map(C.cellName).join(', ') + '</b>' +
                (f.pivot !== undefined ? ', hinged on <b>' + C.cellName(f.pivot) + '</b>' : '') +
                '. They’re in amber' + (f.lines && f.lines.length ? ', with lines drawn between them' : '') + '.') + old,
      [STEP.GOES]: () => head +
            (f.placement
              ? '<b>' + C.cellName(f.placement.cell) + '</b> ' + (over ? 'is' : 'must be') + ' <b>' + f.placement.digit + '</b>.'
              : f.elims.length + (went.length ? ' more' : '') + ' candidate' + (f.elims.length === 1 ? '' : 's') + (over ? ' went' : f.elims.length === 1 ? ' goes' : ' go') +
                ': <b>' + from(f.elims) + '</b>.' + (went.length ? ' <span class="aside">Crossed off already: ' + from(went) + '.</span>' : '')),
      [STEP.WHY]: () => head + f.why +
            (lessonHref(f.id) ? ' <a href="' + lessonHref(f.id) +
             '" style="color:var(--accent-text)">Read the full technique &rarr;</a>' : '')
    };
    ladder('<div class="now">' + say[S.level]() + '</div>' + held + (S.level >= STEP.SQUARES ? AGAIN : ''), '.now');
  }

  /* What became of the hint, over the words of the step it is open at. */
  const sayIcon = told => (told.tone === 'part' ? '' : '<i class="ic ic-' + (told.tone === 'yes' ? 'settled' : 'fails') + '" aria-hidden="true"></i>');
  function renderSaid(h) {
    const told = Fo.brief(h), el = $('said'), show = !!told || (!!h && h.end === 'moved');
    if (show) {
      const like = S.coach === 'full' ? S.findings.filter(x => x.id === h.f.id).length : 0;
      const markup = (told ? sayIcon(told) : '') + '<span>' + Fo.words(h, (id, one) => (one ? article(NAMES[id]) : '') + NAMES[id], like) + '</span>';
      if (el.dataset.now !== markup) { el.dataset.now = markup; el.innerHTML = markup; if (!el.hidden) Mo.play(el, 'in'); }
    } else delete el.dataset.now;
    Mo.show(el, show);
  }

  /* The steps of the hint, and what the pattern is. Both are there whatever step it is on, so
     neither is something you have to catch on the way past. The name step says what it is
     in full, so the fold waits for the next. */
  function renderSteps(f) {
    const up = !!f && S.level > 0, all = up ? stepsOf(f) : [];
    /* With the move made there is nothing left to give away. */
    const far = !up ? 0 : S.hint && S.hint.end ? STEP.WHY : Math.max(opened(f), S.level);
    Mo.show($('steps'), up);
    if (up) [...$('steps').children].forEach(b => {
      const n = +b.dataset.step;
      b.hidden = !all.includes(n);
      b.disabled = n > far && !S.replay;
      if (n === S.level) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    Mo.show($('whatIs'), up && S.level > STEP.NAME && !!EXPLAIN[f.id]);
    if (up && EXPLAIN[f.id]) { $('whatName').textContent = article(NAMES[f.id]) + NAMES[f.id]; $('whatSay').textContent = EXPLAIN[f.id]; }
  }

  P.give({ drawStill, again, render });
})();
