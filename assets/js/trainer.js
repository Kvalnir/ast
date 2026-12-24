/* trainer.js — the game: a News+-shaped board, its clock, and a coach that names
   the techniques in your position. What there is to play and how you have done
   are game.js. */
(function () {
  'use strict';
  const Sg = window.SudokuSigns, Pr = window.SudokuPrints, Da = window.SudokuDays;
  const C = window.SudokuCore, T = window.SudokuTech, BANK = window.SUDOKU_BANK,
        I = window.SudokuImport, M = window.SudokuMaster, TIER = window.SudokuTier,
        Mo = window.SudokuMotion, Ga = window.SudokuGame, Re = window.SudokuReplay, Ke = window.SudokuKeep,
        Sc = window.SudokuScan;
  /* The tier decides which detectors the coach is allowed to run, and nothing
     else: the board, the pads, the ladder and the inspector are the same
     surface either way. See assets/js/tier.js. */
  const onMaster = () => !!(M && TIER && TIER.is('master'));
  const $ = id => document.getElementById(id);
  /* A caret that takes text: the paste box, or a text field. Checkboxes and
     the coach's selects keep focus after a click, so they stay out of it —
     the pad must still answer while one of them is the focused element. */
  const isTyping = el => !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' ||
        (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range)$/i.test(el.type)));
  const boardEl = $('board'), geoEl = $('geo');

  /* ---------------- state ---------------- */
  const S = {
    puzzle: null, given: [], grid: [], sol: [],
    /* Three layers over one square. `notes` is what is drawn, `off` is the
       subset of it you have crossed out and `hi` the subset you have marked.
       Crossing off is a real elimination — the coach reads notes minus off —
       but it is drawn rather than deleted, so it can be taken back by crossing
       it again instead of by unwinding history. See live(). A note that was marked
       when you crossed it off is still marked when you put it back. `under` is
       what the digits have covered, which is what comes back if one is taken
       out: cover() in core.js. */
    notes: [], off: [], hi: [], under: [], wrong: [], sel: [], at: null, pencil: 'off', wasPencil: 'off', multi: false, focus: null,
    /* The other seek: every square down to two live notes, which is what an
       XY-Wing is made of. Not reset with the puzzle, unlike focus — you switch
       it on for a hunt, and a drill is several of those in a row. */
    twos: false,
    /* What Undo goes back to, and what Redo goes forward to again. */
    history: [], future: [], findings: [], pick: null, level: 0,
    autocheck: true, autoRemove: true, peers: true, pairs: true, coach: 'full', autoclear: true,
    tier: 'challenging',
    solved: false, noteCheck: null,
    /* import: `capture` hands the board over to transcription, `mark` is the
       set of squares the validator wants looked at again, `before` is the
       position capture interrupted so Cancel can put it back. */
    capture: false, mark: [], before: null,
    /* The squares this move filled, in the order they were forced, for the
       redraw to play them in. Emptied by the redraw. */
    trail: [],
    /* inspect: the board read the other way round. `insp` is the squares you
       have pointed at, `report` is what SudokuTech.verify made of them. */
    inspect: false, insp: [], report: null,
    /* How this puzzle has gone: rungs of the ladder revealed, moves the coach
       played for you, and wrong digits written. Reset with the puzzle, saved
       with the position, and read out when the board is solved. */
    tally: { hints: 0, checks: 0, applied: 0, slips: 0, lost: [] }, checkedAt: null,
    /* The time spent on it, and whether the clock is stopped with the board
       covered. See the clock section. */
    ms: 0, paused: false, clock: true, awake: true,
    /* Whether a new puzzle comes with its notes filled in, and whether this one
       didn't: then the notes are the ones you write, and the coach reads the
       digits alone until you press Autofill. */
    fill: true, own: false,
    /* What game.js made of the finish, and whether you have asked what the
       puzzle needs. */
    result: null, told: false,
    /* The game as it is being played, for looking back at: the moves so far, the
       board as of the last of them, and whether the coach made the one about to
       be written down. See replay.js. null when there is no whole game to keep.
       `moved` is when you last changed anything, which is how two copies of one
       puzzle are told apart, and `helped` is what the coach has named for you in
       this one. */
    log: null, seen: null, by: 0, moved: 0, helped: [],
    /* Looking back at a finished one. See the replay section. */
    replay: null,
    /* Name it: ten drill positions in a row, the technique withheld and the
       coach's chips replaced by the answers. null when not playing. */
    quiz: null,
    drill: false,      // the board is a drill's, not a puzzle of yours
    from: null         // and where that drill started, for Restart
  };

  /* The detectors' own names, so the coach cannot call a technique something
     the lesson does not. The master tier adds its nine below. */
  const NAMES = Object.assign({}, T.NAME);
  const ADVANCED = ['xwing', 'skyscraper', 'swordfish', 'xy_wing'];
  const MASTER = M ? M.IDS.slice() : [];
  const DRILLS = ['pointing', 'claiming', 'naked_pair', 'hidden_pair', 'naked_triple',
                  'xwing', 'skyscraper', 'swordfish', 'xy_wing'];

  /* The difficulties are named for what a puzzle asks of you rather than for how
     it feels: Ga.LEVELS. The rule is shared with the maker's worker, and mirrors
     tier_of() in tools/bank.py. */
  const tierOf = I.tierOf;
  /* What the finish says of how it was done. `lost` is the squares counted already. */
  const noTally = () => ({ hints: 0, checks: 0, applied: 0, slips: 0, lost: [] });
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

  /* What each technique *is*, independent of the position on the board. The
     coach's `why` explains this instance; this explains the idea. Kept to one
     or two sentences on purpose — it is a reminder for someone mid-puzzle, not
     the lesson. The full write-up is a click away on index.html. */
  const EXPLAIN = {
    naked_single: 'A square with only one candidate left. Nothing else fits, so it must be that digit.',
    hidden_single: 'A digit with only one place left in its row, column or box, even though that square still shows other candidates.',
    pointing: 'In one box, every place a digit can go is on the same line. The box’s digit has to be on that line, so the rest of the line, outside the box, loses it.',
    claiming: 'On one line, every place a digit can go is inside the same box. The line’s digit has to be in that box, so the rest of the box loses it.',
    naked_pair: 'Two squares in a unit holding the same two candidates. Between them they use up both digits, so every other square in the unit loses them.',
    naked_triple: 'Three squares in a unit holding only three candidates between them, though no square needs all three. Those three digits are used up, so the rest of the unit loses them.',
    hidden_pair: 'Two digits in a unit that can only go in the same two squares. Those squares must hold the pair, so every other candidate in them goes.',
    hidden_triple: 'Three digits in a unit that can only go in the same three squares, though no square needs all three. Those squares must hold the three digits, so their other candidates go. If the unit has six empty squares, the other three are a naked triple that removes the same marks.',
    xwing: 'One digit making a rectangle: two rows where it fits only in the same two columns (or two columns where it fits only in the same two rows). It must sit on one diagonal pair of corners, so the rest of those columns (or rows) lose it.',
    skyscraper: 'Two rows (or two columns) where a digit has just two spots, lined up at one end but not the other. The two lined-up spots can’t both be the digit, so one of the far ends is, and any square that sees both far ends loses it.',
    swordfish: 'An X-Wing with three lines: three rows where a digit fits only in the same three columns, two or three spots each (or the same with rows and columns swapped). The rows use up all three, so the rest of those columns lose the digit.',
    xy_wing: 'A hinge square of X/Y that sees one wing of X/Z and another of Y/Z. Whichever digit the hinge turns out to be, one wing must be Z, so any square that sees both wings loses Z.'
  };
  const LESSON = {
    pointing: 'pointing', claiming: 'claiming', naked_pair: 'naked-pair',
    naked_triple: 'naked-triple', hidden_pair: 'hidden-pair', hidden_triple: 'hidden-triple', xwing: 'x-wing',
    swordfish: 'swordfish', skyscraper: 'skyscraper', xy_wing: 'xy-wing'
  };
  /* The master tier brings its own names, one-line definitions and lesson
     anchors with it, so there is one place each of those is written. */
  if (M) { Object.assign(NAMES, M.NAME); Object.assign(EXPLAIN, M.EXPLAIN); }
  const lessonHref = id =>
    M && M.LESSON[id] ? 'master.html#' + M.LESSON[id]
      : LESSON[id] ? 'index.html#' + LESSON[id] : null;

  /* ---------------- build DOM once ---------------- */
  /* The hairlines between squares, drawn once into the overlay that sits on the
     board. The viewBox is 9x9, one unit per square, so a rule is simply at x=k.
     None between boxes: that is the gap, which the stylesheet paints. The squares
     carry no borders: see .grid2 there for what borders did at 125% scaling and
     why this is drawn rather than laid out. */
  const gridEl = $('gridlines');
  let rules = '';
  for (const k of [1, 2, 4, 5, 7, 8]) {
    rules += '<line x1="' + k + '" y1="0" x2="' + k + '" y2="9"/><line x1="0" y1="' + k + '" x2="9" y2="' + k + '"/>';
  }
  gridEl.innerHTML = rules;

  const cells = [], rowEls = C.rowsIn(boardEl);
  for (let i = 0; i < 81; i++) {
    const d = document.createElement('div');
    d.className = 'sq';
    d.id = 'sq' + i;
    d.setAttribute('role', 'gridcell');
    d.dataset.i = i;
    const val = document.createElement('span'); val.className = 'val';
    const nts = document.createElement('div'); nts.className = 'notes';
    for (let n = 1; n <= 9; n++) {
      const s = document.createElement('span'); s.className = 'nt'; s.textContent = n;
      nts.appendChild(s);
    }
    val.setAttribute('aria-hidden', 'true'); nts.setAttribute('aria-hidden', 'true');
    d.appendChild(val); d.appendChild(nts);
    rowEls[C.rowOf(i)].appendChild(d);
    cells.push({ el: d, val, pencil: nts, notes: [...nts.children] });
  }
  /* How a press becomes a selection is core.js, for both boards. What is said
     here is what a selection does to the lit digit: pressing a filled square
     lights its digit, and dragging over a row of them does not light each one
     in turn. */
  C.picking(boardEl, {
    now: () => S.sel,
    adding: () => S.multi,
    full: i => !!S.grid[i],
    tap: select,
    drag: (list, held) => { S.sel = list; S.focus = held.focus; computeReport(); render(); },
    hold: () => ({ sel: S.sel.slice(), focus: S.focus }),
    back: held => { S.sel = held.sel; S.focus = held.focus; computeReport(); render(); },
    /* With nothing selected, the lit digit is what is left to let go of. */
    letGo: () => {
      if (S.sel.length) deselect();
      else if (S.focus) { S.focus = null; render(); }
    }
  });

  /* ---------------- row, column and box ----------------
     The twenty squares a square can see, tinted for the one you have selected
     or, with nothing selected, the one a mouse is over. A finger has no over:
     it scrolls or it taps, and a tap selects. */
  let over = -1;
  function lookingAt() {
    if (!S.peers) return -1;
    /* Only for a single square. Peers of four squares is most of the board. */
    if (S.sel.length) return S.sel.length === 1 ? S.sel[0] : -1;
    /* The coach's picture is the thing to look at while it is up, and a tint
       that follows the mouse across it would be a second one. */
    return S.solved || (S.pick && S.level >= 2) ? -1 : over;
  }
  function tintHouses() {
    const at = lookingAt(), sees = at < 0 ? null : C.PEERS[at];
    cells.forEach((c, i) => {
      c.el.classList.toggle('peer', !!sees && sees.has(i));
      c.el.classList.toggle('over', i === at && !S.sel.length);
    });
  }
  const moveOver = i => { if (i !== over) { over = i; tintHouses(); } };
  boardEl.addEventListener('pointerover', e => {
    const sq = e.pointerType === 'mouse' && e.target.closest('.sq');
    if (sq) moveOver(+sq.dataset.i);
  });
  boardEl.addEventListener('pointerleave', () => moveOver(-1));

  const padPen = $('padPen'), padMark = $('padMark');
  for (let d = 1; d <= 9; d++) {
    const pen = document.createElement('button');
    pen.className = 'key'; pen.type = 'button';
    pen.innerHTML = d + '<span class="left"></span>';
    pen.addEventListener('click', () => pressing(pen, () => press(d)));
    padPen.appendChild(pen);

    const mk = document.createElement('button');
    mk.className = 'key'; mk.type = 'button';
    mk.innerHTML = '<span class="slot">' + d + '</span>';
    mk.style.setProperty('--c', (d - 1) % 3 + 1);
    mk.style.setProperty('--r', Math.floor((d - 1) / 3) + 1);
    mk.setAttribute('aria-label', 'Note ' + d);
    tapOrHold(mk, () => pressing(mk, () => mark(d)), () => pressing(mk, () => mark(d, true)));
    padMark.appendChild(mk);
  }

  /* A tap does one thing and a hold another, and the hold does its thing while
     you are still holding, so you see it land. A finger that moves is scrolling
     the page. The click that ends a hold is not a tap, but not every phone
     sends one, so it is only looked for just after letting go. A press from the
     keyboard is a click with no pointer, which is a tap. */
  function tapOrHold(b, tap, hold) {
    const HOLD = 400, SLIP = 10;
    let timer = 0, x = 0, y = 0, spent = 0;
    const stop = () => { clearTimeout(timer); timer = 0; if (spent) spent = performance.now() + HOLD; };
    b.addEventListener('pointerdown', e => {
      clearTimeout(timer);
      timer = spent = 0;
      if (!e.isPrimary || e.button || S.pencil === 'erase') return;
      x = e.clientX; y = e.clientY;
      timer = setTimeout(() => { timer = 0; spent = Infinity; hold(); }, HOLD);
    });
    b.addEventListener('pointermove', e => {
      if (timer && Math.hypot(e.clientX - x, e.clientY - y) > SLIP) stop();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => b.addEventListener(t, stop));
    /* What Android would otherwise put up over a long press. */
    b.addEventListener('contextmenu', e => { if (timer || spent > performance.now()) e.preventDefault(); });
    b.addEventListener('click', () => {
      const over = spent > performance.now();
      spent = 0;
      if (!over) tap();
    });
  }

  /* With a square selected a digit goes into it; with nothing selected it
     lights that digit across the board. Only the pen pad does the second job —
     the marking pad has nothing to say about a board with no selection.

     With several selected it can't be meant for them, as one digit in two of
     them is never a legal position. So it lets go of them and lights the digit,
     and never puts it out: the press asked to see it.

     In Erase the pen pad takes a digit back rather than writing one, and which
     key you press does not matter: there is one digit in the square and the
     pad's job in this mode is to remove it. */
  /* Which key a refusal belongs to: flash() shakes it. */
  let key = null;
  function pressing(b, fn) { key = b; try { fn(); } finally { key = null; } }

  /* `keep` is for the keyboard, which moves with the arrows and so has no next
     tap to save: the square it wrote in stays selected, and a slip can be typed
     over. */
  function press(d, keep) {
    if (!S.sel.length) { S.focus = S.focus === d ? null : d; render(); return; }
    if (!S.capture && S.pencil === 'erase') { erase(); return; }
    if (S.sel.length > 1) {
      S.at = lastSel();
      S.sel = [];
      S.focus = d;
      computeReport();
      render();
      return;
    }
    enter(d, keep);
  }

  /* The numbers the selected squares show, which are the ones the pads keep lit:
     their notes or, where every one of them is filled, their digits. Null where
     there is nothing to go by: no notes there yet, or a wrong digit, which is
     there to be written over. `notes` is what counts as a note, since one you
     have crossed off is still on the board to be put back but not to be written. */
  function showing(notes) {
    if (S.capture || !S.sel.length) return null;
    const open = S.sel.filter(i => !S.grid[i]), out = new Set();
    if (open.length) open.forEach(i => notes(i).forEach(d => out.add(d)));
    else if (!S.sel.some(i => S.wrong[i])) S.sel.forEach(i => out.add(S.grid[i]));
    return out.size ? out : null;
  }

  /* What the coach sees. A crossed-off note is still on the board — that is the
     whole point of crossing rather than deleting — but it is not a candidate,
     so every reader of the position goes through here. */
  function live(i) {
    const c = new Set(S.notes[i]);
    S.off[i].forEach(d => c.delete(d));
    return c;
  }
  function liveAll() {
    const out = [];
    for (let i = 0; i < 81; i++) out.push(S.grid[i] ? new Set() : live(i));
    return out;
  }
  /* The notes the coach reasons from, or null for "work them out from the
     digits". Notes you are writing yourself are never all of them, and a coach
     that took the gaps for eliminations would talk nonsense. */
  const reading = () => (!S.own && S.notes.some(s => s.size) ? liveAll() : null);
  const lastSel = () => (S.sel.length ? S.sel[S.sel.length - 1] : null);
  /* Autocheck's verdict on one square, and on the lot: switching it on says so
     about everything already written, not just what comes next. */
  const isWrong = i => S.autocheck && !!S.grid[i] && S.grid[i] !== S.sol[i];
  function judge() { S.wrong = S.grid.map((v, i) => isWrong(i)); }
  const blank = () => { const a = []; for (let i = 0; i < 81; i++) a.push(new Set()); return a; };

  /* ---------------- history ---------------- */
  const layers = () => ({
    grid: S.grid.slice(), wrong: S.wrong.slice(),
    /* `given` never moves during play, but it is what capture mode is
       editing, so undo has to carry it. */
    given: S.given.slice(), own: S.own, log: S.log, seen: S.seen,
    notes: S.notes.map(s => [...s]),
    off: S.off.map(s => [...s]),
    hi: S.hi.map(s => [...s]),
    under: S.under.map(s => [...s])
  });
  /* Before every move. A new one is a new way forward, so whatever Redo was
     holding goes. */
  function snapshot() {
    S.history.push(layers());
    if (S.history.length > 200) S.history.shift();
    S.future = [];
    S.moved = Date.now();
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
    if (l !== null && S.grid[l]) S.focus = S.grid[l];
    computeReport();
    render();
  }

  function moveTo(i) {
    S.sel = [i];
    if (S.grid[i]) S.focus = S.grid[i];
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

  /* The pen writes into one square, the one selected: see press(). */
  function enter(d, keep) {
    if (S.capture) { captureEnter(d); return; }
    if (S.solved) return;
    const i = S.sel[0];
    if (S.given[i]) { Mo.play(cells[i].val, 'refuse'); return; }
    snapshot();
    S.trail = [i];
    if (S.grid[i] === d) takeOut([i]);
    else {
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
    S.focus = S.grid[i] || null;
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
     is on, so a hold always means the one thing. */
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
    if (how === 'erase') {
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
      at.forEach(i => { S.off[i].delete(d); if (allOn) S.hi[i].delete(d); else S.hi[i].add(d); });
      if (!allOn && S.pairs) ruled = ruleOut(lit, d, at);
    } else {
      const allOn = back.length > 0 || cells.every(i => S.off[i].has(d));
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

  /* ---------------- coach ---------------- */
  /* What can be played here, from one tier or both. Master findings are
     appended and the whole list re-sorted by rank, so a naked single still
     comes before a chain. The base list goes in so the AIC search knows
     whether anything cheaper already exists — see the note above aic() in
     master.js. The drill builder walks with this too, which is what lets a
     drill land on a master position. */
  function allFindings(grid, notes, master) {
    let findings = T.findAll(grid, notes).findings;
    if (master) {
      const m = M.findAll(grid, notes, { base: findings });
      findings = findings.concat(m.findings).sort(
        (a, b) => a.rank - b.rank || b.elims.length - a.elims.length);
    }
    return findings;
  }

  /* What has changed since the last time, onto the end of the log. */
  function writeDown() {
    if (!S.seen) return;
    settle();
    const now = Re.look(S.grid, S.notes, S.off), m = Re.move(S.seen, now, S.ms / 1000, S.by, S.trail);
    S.by = 0;
    if (!m) return;
    S.seen = now;
    if (S.log) S.log = S.log.length > Re.LONGEST ? null : S.log.concat([m]);
  }

  /* What the coach has to offer here. Nothing while a digit is struck out as
     wrong: every move it found would be built on that one. */
  function lookAgain() {
    S.findings = S.wrong.some(Boolean) ? [] : allFindings(S.grid, reading(), onMaster());
    if (!S.pick) return;
    const still = S.findings.find(f => f.id === S.pick.id &&
      f.cells.join() === S.pick.cells.join() && f.digits.join() === S.pick.digits.join());
    if (still) S.pick = still; else { S.pick = null; S.level = 0; }
  }

  function recompute() {
    if (S.capture) { captureRefresh(); return; }
    if (S.replay) { showMove(S.replay.at); return; }
    writeDown();
    /* A move after round ten is somebody playing the board on. */
    if (S.quiz && S.quiz.done) S.quiz = null;
    if (S.paused) pause(false);
    flash('');
    lookAgain();
    const done = S.grid.every((v, i) => v && v === S.sol[i]);
    if (done && !S.solved) finish();
    S.solved = done;
    computeReport();
    render();
    savePosition();
  }

  function groups() {
    const m = new Map();
    S.findings.forEach(f => {
      if (!m.has(f.id)) m.set(f.id, []);
      m.get(f.id).push(f);
    });
    return m;
  }

  /* The move you should actually play is the cheapest one. Advanced patterns that
     also happen to be present are surfaced separately, not recommended. */
  function chooseDefault() { return S.findings[0] || null; }
  /* No U: "a Unique rectangle". X stays, for "an X-Wing". */
  function article(name) {
    if (/^(Claiming|Simple colouring)$/.test(name)) return '';
    return /^[AEIOX]/.test(name) ? 'an ' : 'a ';
  }

  /* One chip, plus the hover/focus definition that goes with it. Shared by the
     coach row and the drill row so the two cannot drift apart.

     The definition is aria-describedby rather than markup inside the button:
     text inside the button joins its accessible name, which would make every
     chip announce as a full paragraph before you could tell what it was. */
  let tipSeq = 0;
  function makeChip(id) {
    const wrap = document.createElement('span');
    wrap.className = 'chipwrap';
    wrap.dataset.id = id;
    const b = document.createElement('button');
    b.className = 'chip' + (MASTER.includes(id) ? ' mst' : ADVANCED.includes(id) ? ' adv' : '');
    b.type = 'button';
    b.addEventListener('click', () => { if (wrap.go) wrap.go(); });
    wrap.appendChild(b);
    if (EXPLAIN[id]) {
      const tip = document.createElement('span');
      tip.className = 'tip';
      tip.id = 'tip' + (++tipSeq);
      tip.setAttribute('role', 'tooltip');
      tip.innerHTML = '<b>' + NAMES[id] + '</b> — ' + EXPLAIN[id];
      b.setAttribute('aria-describedby', tip.id);
      wrap.appendChild(tip);
    }
    return wrap;
  }

  /* Make a row hold these chips, in this order, keeping every one that is
     already there. The rows used to be emptied and rebuilt on each redraw,
     which took the keyboard's place away the moment a chip was pressed and
     would have brought all of them in again on every tap. */
  function setChips(el, list) {
    const had = new Map([...el.children].map(w => [w.dataset.id, w]));
    const grown = had.size > 0;
    list.forEach(it => { it.wrap = had.get(it.id); had.delete(it.id); });
    had.forEach(w => w.remove());
    list.forEach((it, k) => {
      const w = it.wrap || makeChip(it.id), b = w.firstChild;
      const label = Sg.sign(it.id) + NAMES[it.id] + (it.count ? '<span class="n">' + it.count + '</span>' : '');
      if (b.dataset.label !== label) { b.dataset.label = label; b.innerHTML = label; }
      if (it.pressed === undefined) b.removeAttribute('aria-pressed');
      else b.setAttribute('aria-pressed', !!it.pressed);
      b.title = it.title || '';
      w.go = it.onClick || null;
      if (el.children[k] !== w) el.insertBefore(w, el.children[k] || null);
      if (!it.wrap && grown) Mo.play(b, 'in');
    });
  }

  /* The same text as the tooltip, inlined into the hint ladder. Hover is not
     available on a touch screen and is not discoverable anywhere, so the
     explanation has to exist in the prose too. */
  function defLine(id) {
    return EXPLAIN[id] ? '<span class="def">' + EXPLAIN[id] + '</span>' : '';
  }

  /* The coach has just named one for you. Once a puzzle, however many rungs you
     climb, and not in Name it, which keeps its own score. */
  function coached(f) {
    if (!f || S.quiz || S.replay || !lessonHref(f.id) || S.helped.includes(f.id)) return;
    S.helped = S.helped.concat(f.id);
    Ga.helped('asked', [f.id]);
    renderRecord();
  }

  function more() {
    if (!S.findings.length || (S.quiz && !S.quiz.answered)) return;
    /* After round ten the board is an ordinary one again, and the coach's. */
    if (S.quiz && S.quiz.done) S.quiz = null;
    const was = S.level;
    if (!S.pick) { S.pick = chooseDefault(); S.level = 1; }
    else S.level = Math.min(5, S.level + 1);
    if (S.level !== was && !S.replay) S.tally.hints++;
    coached(S.pick);
    if (S.pick && S.level >= 3 && S.pick.soloDigit) S.focus = S.pick.soloDigit;
    render();
    savePosition();
  }

  function applyPick() {
    const f = S.pick; if (!f || S.replay) return;
    let amiss = '';
    snapshot();
    if (f.placement) {
      const { cell, digit } = f.placement;
      S.trail = [cell];
      if (digit !== S.sol[cell] && !wrongDigits().length) S.tally.slips++;
      C.cover(S, cell, digit, S.autoRemove);
      /* The coach reads your notes, so a mistake in them can force a wrong
         digit. It is marked like one you wrote yourself, and explained, because
         a move the coach played is the last place you would look. */
      S.wrong[cell] = isWrong(cell);
      if (S.wrong[cell]) amiss = 'That ' + digit + ' is wrong. The coach reasons from the notes on the board, and one ' +
        'of them has lost its true digit. Press Undo, then Check my notes to find it.';
    } else {
      if (S.own || !S.notes.some(s => s.size)) {
        const base = C.baseCandidates(S.grid);
        for (let i = 0; i < 81; i++) S.notes[i] = S.grid[i] ? new Set() : base[i];
        if (S.own) amiss = 'The notes are filled in now, in place of your own, because that move crosses some off.';
        S.own = false;
        S.off = blank(); S.hi = blank(); S.under = bury();
      }
      /* Crossed off, not deleted — the same mark you would have made yourself,
         so Apply it leaves a board you can read back rather than one that has
         quietly lost candidates. */
      f.elims.forEach(e => { S.notes[e.cell].add(e.digit); S.off[e.cell].add(e.digit); });
    }
    if (clears() && !(f.placement && S.wrong[f.placement.cell])) {
      autoclear(houseOf(f.placement ? [f.placement.cell] : f.elims.map(e => e.cell)));
    }
    S.pick = null; S.level = 0; S.noteCheck = null;
    S.tally.applied++;
    S.by = 1;
    recompute();
    if (amiss) flash(amiss, f.placement ? 'warn' : '');
  }

  /* The finish says how often you looked and what you had lost. A square is counted
     once, however often it is looked at, and not where a wrong digit is all that took
     its note (10 on what is under it is one you crossed off): that digit has been counted. Looking again at the same board is one look. */
  const covered = i => [...S.under[i]].some(n => n % 10 === S.sol[i] && Math.floor(n / 10) % 2 === 0);
  function counted(lost) {
    const mine = lost.filter(i => !covered(i)), t = S.tally;
    if (S.checkedAt !== S.moved) t.checks++;
    S.checkedAt = S.moved;
    t.slips += mine.filter(i => !t.lost.includes(i)).length;
    t.lost = mine;
  }

  function checkNotes() {
    const bad = wrongDigits();
    if (!bad.length && !S.notes.some(s => s.size)) { flash(S.own ? 'You haven’t written any notes yet.' : 'No notes to check yet — press Autofill first.', 'warn'); return; }
    const missing = S.grid.map((v, i) => i).filter(astray), many = missing.length > 1;
    /* An empty list is one too: the notes are right and a digit isn't. */
    S.noteCheck = missing.length || bad.length ? missing : null;
    counted(missing);
    savePosition();
    render();
    if (!missing.length) {
      if (bad.length) flash('No note is wrong, but ' + plural(bad.length, 'digit') + ' on the board ' + (bad.length > 1 ? 'are' : 'is') + '. Fix the board takes ' + (bad.length > 1 ? 'them' : 'it') + ' out.', 'warn');
      else flash('Every note still contains its true digit. Nothing you eliminated was wrong.', 'good');
      return;
    }
    /* A wrong digit takes the true one off the squares round it, and gives it
       back when it goes. */
    const taken = missing.every(covered);
    flash(missing.length + ' square' + (many ? 's have' : ' has') + ' lost ' + (many ? 'their true digits' : 'its true digit') +
      ', marked in red. ' + (taken
        ? 'A wrong digit on the board took ' + (many ? 'them' : 'it') + ' off. Take that out and ' + (many ? 'they come' : 'it comes') + ' back.'
        : 'Select ' + (many ? 'one' : 'it') + ' and press the red digit on the left pad to put it back.') +
      /* The coach is saying so already while a digit is struck through. */
      (S.wrong.some(Boolean) ? '' : ' Fix the board does it for you.'), 'warn');
  }

  /* All of it at once: the wrong digits out, which gives back what they covered, and
     then the true digit into the notes of any square still without it. Your other
     marks stay. It says what it did, square by square, since the board may be off
     the top of the screen. */
  const needsFix = () => !S.capture && !S.solved && !S.replay && (!!S.noteCheck || S.wrong.some(Boolean));
  function fixBoard() {
    if (!needsFix()) return;
    const bad = wrongDigits(), was = i => 'the ' + S.grid[i] + ' at ' + C.cellName(i), few = a => a.length < 5;
    const out = few(bad) ? listed(bad.map(was)) : plural(bad.length, 'wrong digit');
    snapshot();
    takeOut(bad);
    const lost = S.grid.map((v, i) => i).filter(astray);
    if (lost.length && !S.noteCheck) counted(lost);
    S.tally.lost = [];
    lost.forEach(i => { S.off[i].delete(S.sol[i]); S.notes[i].add(S.sol[i]); });
    const back = few(lost) ? listed(lost.map(i => 'the ' + S.sol[i] + ' at ' + C.cellName(i))) : plural(lost.length, 'note');
    S.noteCheck = null;
    S.by = 1;
    recompute();
    flash('Fixed. ' + [bad.length ? 'Took out ' + out : '', lost.length ? (bad.length ? 'put' : 'Put') + ' back ' + back : ''].filter(Boolean).join(', and ') + '.', 'good');
  }

  function flash(msg, kind) {
    const n = $('cNote'), fresh = msg && msg !== n.textContent;
    n.textContent = msg;
    n.className = 'note' + (kind ? ' ' + kind : '');
    if (kind === 'warn') { Mo.play(n, 'refuse'); Mo.play(key, 'refuse'); }
    else if (fresh) Mo.play(n, 'in');
  }

  /* ---------------- inspect ----------------
     The coach hands its answer down a ladder, a rung per press. This asks the
     opposite way round: you point at squares and it says what they are —
     including a pattern that is correctly read and kills nothing, which is the
     one the coach can never mention, because there is no move in it and every
     detector past the singles drops it. See SudokuTech.verify.

     It is a mode rather than a gesture, and deliberately so. The board is an
     input surface the rest of the time and the pad writes into whatever is
     selected, so a second meaning for a tap has to displace the first. It is
     also the anti-thesis of a trainer — point, and be told — which is fine as
     something you switch on and corrosive as something the board just does. */
  /* No selection of its own any more. The board took multi-select for the
     marking pads, and two independent multi-selects on one grid — one to write
     to, one to ask about — would be two identical-looking rings meaning
     different things. So this reads whatever is selected, and the only thing
     the mode changes is whether the panel answers. */
  function setInspect(on) {
    if (S.capture) return;
    S.inspect = on;
    computeReport();
    flash('');
    render();
  }

  /* Recomputed on every position change as well as every tap, so a report does
     not go on describing a board you have since played a move into. */
  function computeReport() {
    S.report = S.inspect && S.sel.length
      ? T.verify(S.grid, reading(), S.sel, S.findings)
      : null;
  }

  /* ---------------- clear the basics ----------------
     Play out everything below the advanced patterns and stop at the wall.
     import.js already has the walker and I.ADV_RANK already is the boundary —
     ranks 1-6 are the singles, pointing, claiming and the subsets; 7 and up are
     the fish and the wings. Unlike Catch me up, which restarts from the printed
     givens because an import has no position yet, this one walks from wherever
     you are.

     It refuses rather than guesses. The walker reasons from YOUR notes, so a
     single wrong elimination lets it prove a false single and then build on it
     — the one error this trainer otherwise exists to catch. */
  /* How many moves a walk played, for the tally: they were not yours. */
  const moves = w => w.played.reduce((n, x) => n + x[1], 0);
  function clearBasics() {
    if (S.capture || S.solved) return;
    /* Against the answer rather than against S.wrong, which is empty while
       Autocheck is off: the moves would build on it all the same. */
    if (S.grid.some((v, i) => v && v !== S.sol[i])) {
      S.noteCheck = S.grid.map((v, i) => i).filter(astray);
      counted(S.noteCheck);
      savePosition();
      render();
      flash('There’s a wrong digit on the board, and every basic move would build on it. Fix the board takes it out, and then press this again.', 'warn');
      return;
    }
    const anyNotes = !S.own && S.notes.some(s => s.size);
    if (anyNotes) {
      const missing = S.grid.map((v, i) => i).filter(astray);
      if (missing.length) {
        S.noteCheck = missing;
        counted(missing);
        savePosition();
        render();
        flash(missing.length + ' square' + (missing.length > 1 ? 's have' : ' has') +
          ' lost ' + (missing.length > 1 ? 'their' : 'its') + ' true digit' + (missing.length > 1 ? 's' : '') +
          ' \u2014 marked in red. The basics would build on that mistake, so press Fix the board, or put them back yourself, and then press this again.', 'warn');
        return;
      }
    }
    /* Walk first, snapshot second. The walker builds its own copies, so nothing
       has moved yet at this point — and a press that turns out to have nothing
       to play must not cost an undo step, or pressing it twice silently eats
       the position the first press earned you. */
    const w = I.walk(S.grid, anyNotes ? liveAll() : null, I.ADV_RANK);
    if (!w.played.length) {
      flash(w.stopped
        ? 'Nothing basic left to clear: the simplest move on the board is already ' +
          article(NAMES[w.stopped.id]) + NAMES[w.stopped.id] + '.'
        : 'No technique works from here at all.', w.stopped ? '' : 'warn');
      return;
    }
    snapshot();
    /* The walker hands back a plain candidate grid. The digits it placed cover
       notes as any digit does, and what it ruled out besides is folded in as
       cross-offs, so the marks you made by hand survive and its reasoning can be
       read back as the same kind of mark. */
    if (anyNotes) {
      w.grid.forEach((v, i) => { if (v && !S.grid[i]) C.cover(S, i, v, true); });
      S.notes.forEach((s, i) => s.forEach(d => { if (!w.notes[i].has(d)) S.off[i].add(d); }));
    } else {
      S.grid = w.grid; S.notes = w.notes;
      S.off = blank(); S.hi = blank(); S.under = bury(); S.own = false;
    }
    S.wrong = new Array(81).fill(false);
    S.sel = []; S.pick = null; S.level = 0; S.noteCheck = null;
    S.report = null;
    S.tally.applied += moves(w);
    S.by = 1;
    recompute();
    const played = w.played.map(x => x[1] + ' \u00d7 ' + NAMES[x[0]]).join(', ');
    const filled = ' ' + w.filled + ' of 81 squares filled.';
    /* Walking from an empty grid of notes fills them from the placed digits,
       which is an Autofill you did not ask for. Say so. */
    const noted = anyNotes ? '' : ' Notes were filled in to do it, the same as pressing Autofill.';
    if (w.stopped) {
      flash('Played ' + played + '. What’s left starts with ' + article(NAMES[w.stopped.id]) +
        NAMES[w.stopped.id] + ' \u2014' + filled + noted);
    } else if (w.filled === 81) {
      flash('That solved it outright \u2014 ' + played + '. Nothing advanced was needed.' + noted, 'good');
    } else {
      flash('Played ' + played + ', and then nothing else works.' + filled +
        ' This one needs something beyond the nine patterns the site teaches.' + noted, 'warn');
    }
  }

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
     either of these two, so they bring puzzles of their own. Made with gen.js,
     each with one solution and finished by the two tiers between them; the
     walk below checks the position as it does any other. */
  const RARE = {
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
      '000703045030002000520000070280400906069000400040100000008090050000800100000000083'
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
    S.puzzle = d.puzzle;
    S.given = C.parse(d.puzzle.p).map(v => v > 0);
    S.grid = d.grid.slice();
    S.sol = d.sol.slice();
    S.notes = d.notes.map(s => new Set(s));
    S.off = blank(); S.hi = blank(); S.under = bury();
    S.wrong = new Array(81).fill(false);
    S.history = []; S.future = []; S.sel = []; S.focus = null; S.pick = null; S.level = 0;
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
    S.level = S.pick ? 3 : 0;
    if (S.pick && S.pick.soloDigit) S.focus = S.pick.soloDigit;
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

  /* ---------------- settings ----------------
     How you like the board, as opposed to what is on it: kept under a key of
     its own and put back on every visit. Anything unreadable is left at its
     default, one setting at a time. */
  const SET_KEY = 'ast:settings';
  const SETTINGS = {
    autocheck: v => typeof v === 'boolean', autoRemove: v => typeof v === 'boolean', pairs: v => typeof v === 'boolean',
    peers: v => typeof v === 'boolean', autoclear: v => typeof v === 'boolean',
    clock: v => typeof v === 'boolean', fill: v => typeof v === 'boolean', awake: v => typeof v === 'boolean',
    coach: v => [...$('sCoach').options].some(o => o.value === v),
    tier: v => !!Ga.nameOf(v)
  };
  function saveSettings() {
    const out = {};
    Object.keys(SETTINGS).forEach(k => { out[k] = S[k]; });
    try { window.localStorage.setItem(SET_KEY, JSON.stringify(out)); }
    catch (e) { /* no memory available; they last as long as the tab */ }
  }
  function loadSettings() {
    let v = null;
    try { v = JSON.parse(window.localStorage.getItem(SET_KEY) || 'null'); } catch (e) { /* defaults */ }
    if (v) Object.keys(SETTINGS).forEach(k => { if (SETTINGS[k](v[k])) S[k] = v[k]; });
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
      helped: S.helped, log: S.log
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
  /* Back on the board as it was left, if it is one of them. */
  function bring(p) {
    const v = shelf().find(x => x.puzzle.p === p);
    if (!v) return false;
    shelve(others(p));
    resume(v);
    return true;
  }
  function takeBack(p) {
    stopReplay();
    if (S.quiz) stopQuiz();
    if (S.capture) cancelCapture();
    const v = p ? shelf().find(x => x.puzzle.p === p) : shelf()[0];
    if (!v) { showShelf(); return; }
    /* The two change places if the one on the board is a puzzle as well. */
    setAside(standing());
    importPanel('start');
    I.clearHash();
    bring(v.puzzle.p);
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
    painted = null;   // where you left it, not something that just happened
    recompute();
    if (v.puzzle.imported) { I.setHash(v.puzzle.p); importPanel('after'); }
    flash('Back where you left off.');
  }

  /* ---------------- puzzles ---------------- */
  function load(p) {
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
    S.history = []; S.future = []; S.sel = []; S.focus = null; S.pick = null; S.level = 0;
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
    const aside = setAside(standing());
    importPanel('start');
    I.clearHash();
    /* On the Advanced tier the coach would run out of moves on one of these. */
    if (tierOf(p) === 'master' && !onMaster() && TIER) TIER.set('master');
    if (!bring(p.p)) { load(p); if (aside) flash(KEPT); }
    wake();
    Mo.toTop();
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
     its nine. Flipping the switch to Advanced drops any master pattern that was
     pressed rather than keeping it as an invisible demand.

     The hidden triple is the one pattern below the four that can be asked for.
     The bank never needs one, so it has no drill; this is where the gallery's
     twelve boards send you when they run out. */
  const WANT_IDS = () => ['hidden_triple'].concat(ADVANCED, onMaster() ? MASTER : []);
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

  /* ---------------- the clock ----------------
     It runs while you could be playing: the page in front of you, a puzzle of
     yours on the board, no list open over it. It waits for the first touch
     after the page opens, because opening the page is not yet playing, and it
     stops by itself after five minutes without one, because leaving is not
     playing either. Neither covers the board. Pressing pause does.

     The time is added up a second at a time and never more than two at once, so
     a laptop that slept in between is not charged for the night. */
  const IDLE = 5 * 60000;
  const CK = { at: Date.now(), touched: 0, still: true, woke: 0, saved: 0 };
  const onClock = () => !!S.puzzle && !S.drill && !S.quiz && !S.capture && !S.replay;
  const going = () => onClock() && !S.solved && !S.paused && !CK.still && !document.hidden && !onSheet();
  /* Bring the count up to now. Called before anything that starts or stops it. */
  function settle() {
    const now = Date.now();
    if (going()) {
      S.ms += Math.max(0, Math.min(now - CK.at, 2000));
      if (now - CK.touched > IDLE) CK.still = true;
    }
    CK.at = now;
  }
  function wake() {
    settle();
    CK.touched = CK.at;
    CK.still = false;
    paintClock();
  }
  function paintClock() {
    const t = Ga.clock(S.ms), b = $('bPause'), runs = !S.paused && !CK.still;
    b.hidden = !S.clock || !onClock() || S.solved;
    $('mClock').textContent = t;
    C.relabel(b, t + '. ' + (runs ? 'Pause' : S.paused ? 'Carry on' : 'Start'));
    $('mClockIcon').className = 'ic ic-' + (runs ? 'pause' : 'play');
  }
  /* ---------------- the screen ----------------
     A phone dims after thirty seconds without a touch, which is about how long
     it takes to look for an X-Wing. So the screen is kept on while there is a
     board to look at, by the same rule as the clock: until you pause, solve it,
     put the page away, or go five minutes without touching anything, after which
     the phone is left to go to sleep as it normally would. The lock is the
     browser's own; it drops it whenever the page is hidden. */
  let lock = null, locking = false;
  function stayAwake() {
    const want = S.awake && !!navigator.wakeLock && !document.hidden && !S.paused && !S.solved &&
      CK.touched > 0 && Date.now() - CK.touched < IDLE;
    if (!want) { if (lock) { lock.release().catch(() => {}); lock = null; } return; }
    if (lock || locking) return;
    locking = true;
    navigator.wakeLock.request('screen').then(l => {
      lock = l;
      l.addEventListener('release', () => { if (lock === l) lock = null; });
    }, () => { /* low battery, or not allowed here: the screen dims as it always did */ })
      .then(() => { locking = false; });
  }

  function beat() {
    settle();
    paintClock();
    stayAwake();
    if (going() && S.ms - CK.saved > 10000) { CK.saved = S.ms; savePosition(); }
    setTimeout(beat, going() ? 1000 - S.ms % 1000 : 1000);
  }
  function pause(on) {
    if (on === S.paused || (on && (!onClock() || S.solved))) return;
    settle();
    S.paused = on;
    $('cover').hidden = !on;
    $('cTime').textContent = S.clock ? Ga.clock(S.ms) : '';
    ['board', 'deck', 'coach', 'puzzle', 'bring'].forEach(id => { $(id).inert = on; });
    if (on) { savePosition(); $('bResume').focus({ preventScroll: true }); }
    else { wake(); boardEl.focus({ preventScroll: true }); }
    paintClock();
  }

  /* ---------------- solved ---------------- */
  /* The last digit has just gone in. A puzzle of yours goes on the record; a
     drill does not. There is nothing left to undo. */
  function finish() {
    settle();
    S.history = []; S.future = []; S.sel = []; S.focus = null; S.told = true;
    S.result = onClock() ? Ga.add({
      p: S.puzzle.p, level: tierOf(S.puzzle), ms: Math.round(S.ms), daily: S.puzzle.daily, late: S.puzzle.late, print: Pr.pack(drawn()),
      hints: S.tally.hints, checks: S.tally.checks, applied: S.tally.applied, slips: S.tally.slips, begun: S.tally.begun, log: S.log
    }) : null;
    if (S.result) {
      Ke.drop('g', S.puzzle.p);
      /* Installed, it is worth asking the browser to hold on to all this. In a
         tab the question can come up as a prompt, so there it waits until you
         save a copy yourself. */
      if (window.matchMedia('(display-mode: standalone)').matches) Ke.hold();
      if (!S.result.again && !S.tally.applied) Ga.helped('alone', techs(S.puzzle).filter(id => !S.helped.includes(id)));
    }
    /* An import keeps its address while it is being played. Kept past the end,
       a reload would start it over. */
    I.clearHash();
    renderRecord();
  }
  function took() {
    const t = S.tally;
    return [t.hints ? plural(t.hints, 'hint') : t.checks ? '' : 'no hints',
            t.checks ? 'notes checked ' + (t.checks === 1 ? 'once' : t.checks === 2 ? 'twice' : t.checks + ' times') : '',
            t.applied ? plural(t.applied, 'move') + ' played by the coach' : '',
            t.slips ? plural(t.slips, 'mistake') : 'no mistakes'].filter(Boolean).join(', ');
  }
  function renderFinish() {
    const on = S.solved && !S.capture && !S.replay, r = S.result;
    $('deck').classList.toggle('done', on || !!S.replay);
    if ($('finish').hidden !== on) return;     // drawn once, when it comes in
    $('finish').hidden = !on;
    $('bDigits').hidden = !on;
    if (!on) { $('turned').hidden = true; return; }
    const level = Ga.nameOf(tierOf(S.puzzle));
    $('fTime').textContent = r ? Ga.clock(r.game.ms) : '';
    const d = drawn(), n = Pr.tally(d);
    $('fKey').innerHTML = [[Pr.PRINTED, n.printed + ' printed'], [0, n.yours + ' yours'], [Pr.COACH, n.coach && n.coach + ' the coach’s']]
      .filter(x => x[1]).map(x => '<li>' + Pr.key(x[0]) + x[1] + '</li>').join('');
    $('fHow').textContent = (r ? (S.puzzle.daily ? dayName(S.puzzle.daily) + ', ' : '') + level : 'A drill, played to the end') + ': ' + took() + '.';
    let say = '';
    if (r) {
      const l = r.level, avg = Ga.clock(l.ms / l.timed);
      say = r.again ? 'You’ve finished this one before, so the time doesn’t count.'
        : r.game.begun ? 'It was part done when you brought it in, so the time doesn’t count.'
        : !r.fair ? 'The coach played some of it, so the time doesn’t count.'
        : l.timed === 1 ? 'That’s your first ' + level + ' time to beat.'
        : r.best ? 'Your best ' + level + ' yet. It was ' + Ga.clock(r.before.best) + '.'
        : 'Your best is ' + Ga.clock(l.best) + ' and your average ' + avg + '.';
      if (r.prompt && r.run.now > 1) say += ' That’s ' + r.run.now + ' days in a row.';
      if (S.puzzle.daily && !r.again && !r.prompt) say += ' That fills in ' + shortDay(Ga.dateOf(S.puzzle.daily)) + '.';
    }
    $('fSay').textContent = say;
    /* The hardest three, where there were more: the rest are under This puzzle. */
    const all = needs(S.puzzle, true), more = all.length > 4 ? all.length - 3 : 0;
    $('fNeeds').innerHTML = 'It needed ' +
      (more ? listed(all.slice(-3).reverse().concat(more + ' more')) : needsLine(S.puzzle, true)) + '.';
    $('fNeeds').hidden = !r;
    $('bLookBack').hidden = !r || !r.game.log;
    renderPlay();
    flash('');
    Mo.play($('finish'), 'in');
    $('turned').innerHTML = Pr.over(tierOf(S.puzzle), d);
    turnOver(true, d);
    /* The coach can play the last move, and on a phone it is a scroll away. */
    const at = $('finish').getBoundingClientRect();
    if (at.top < 48 || at.top > window.innerHeight - 80) Mo.toTop();
  }

  /* ---------------- the print ----------------
     The board as a picture: prints.js draws it, and this says what from. */
  function drawn() {
    const r = S.replay;
    return Pr.read(S.puzzle.p, r ? r.log.slice(0, r.at + 1) : S.log, S.grid);
  }
  /* The solved board turned over, to the print or back to the digits. `bare` is with
     the digits showing. The first time it goes a square at a time: what was printed all
     but at once, and then yours in the order you filled them in, which is the picture
     being made the way you made it. The last digit lands before any of that. */
  let bare = false;
  function turnOver(on, d) {
    bare = !on;
    $('turned').hidden = !on;
    $('bDigits').setAttribute('aria-pressed', String(bare));
    if (!on) return;
    const [under, shapes] = $('turned').querySelectorAll('g'), whole = $('turned').querySelector('.whole');
    if (!d) { Mo.play($('turned'), 'dim'); return; }
    let beat = 12;
    d.order.forEach((i, k) => {
      beat += d.how[i] === Pr.PRINTED ? 0.3 : 0.7;
      Mo.play(under.children[k], 'dim', beat);
      Mo.play(shapes.children[k], 'ink', beat);
    });
    Mo.play(whole, 'dim', beat + 8);
  }
  const ink = () => (document.documentElement.dataset.theme === 'dark' ? 'night' : 'day');
  function savePicture(made, name) {
    made.then(blob => giveFile(new File([blob], name, { type: 'image/png' }), () => flash('Saved as ' + name + '.', 'good')),
      () => flash('The picture couldn’t be made here.', 'warn'));
  }
  function sharePrint() { savePicture(Pr.png(tierOf(S.puzzle), drawn(), 1200, ink()), 'sudoku-' + Ga.today().key + '.png'); }
  /* As large as this screen really is, which on a phone is three times what a page is
     told. A phone's is upright however it is being held. */
  function saveWall() {
    const by = window.devicePixelRatio || 1, size = [window.screen.width, window.screen.height].map(v => Math.round(v * by));
    if (window.matchMedia('(pointer: coarse)').matches) size.sort((a, b) => a - b);
    savePicture(Pr.wallpaper(tierOf(S.puzzle), drawn(), ...size, ink()), 'sudoku-wallpaper-' + Ga.today().key + '.png');
  }
  let printed = '';
  function renderPrint() {
    const off = S.capture || !S.puzzle, level = off ? 'challenging' : tierOf(S.puzzle);
    $('mat').dataset.mat = level;
    $('sofar').hidden = off || !!S.quiz;
    /* Drawn again only when a digit has gone in or come out. */
    const now = level + (off ? '' : S.puzzle.p) + S.grid.join('') + (S.replay ? S.replay.at : '');
    if (now === printed) return;
    printed = now;
    /* A puzzle being typed in has nothing printed yet: it is all what you typed. */
    const d = off ? Pr.read('0'.repeat(81), null, S.grid) : drawn();
    $('mBar').innerHTML = Pr.bar(level, d);
    if (off) return;
    $('pPrint').innerHTML = Pr.picture(level, d);
    $('pKey').innerHTML = Pr.legend(level);
    $('sofar').querySelector('h2').textContent = S.solved ? 'The print' : 'Your print so far';
    $('pAside').textContent = S.drill || S.replay ? '' : S.solved ? 'Kept in your record' : 'Finish it and it’s kept';
  }

  /* ---------------- looking back ----------------
     A game you have finished, one move at a time, with the coach reading each
     board as it was. It borrows the board the way typing a puzzle in does, and
     gives it back the same way, so a puzzle you were part of the way through is
     still there afterwards. Nothing on it can be changed: the pads are covered,
     and the keyboard steps through the moves.

     The places worth looking at are where you stopped longest, so those are
     picked out, with what was there to be found at the time. */
  const STOPS = 3, STOP = 20;               // how many, and how long counts, in seconds
  function lookBack(g) {
    const log = Re.tidy(g.log), p = known(g.p, g.level === 'master' ? M : null);
    if (!log || !p || S.capture) return;
    stopReplay();
    settle();
    pause(false);
    stopLooking();
    savePosition();
    const before = {};
    POSITION.forEach(k => { before[k] = S[k]; });
    const r = S.replay = { game: g, log, boards: Re.boards(g.p, log), at: 0, stop: null, stops: [], timer: null, before };
    S.puzzle = p;
    if (g.daily) p.daily = g.daily;
    S.given = C.parse(p.p).map(v => v > 0);
    S.sol = C.parse(p.s);
    S.quiz = null; S.drill = false; S.result = null; S.told = true;
    S.history = []; S.future = []; S.focus = null; S.sel = []; S.mark = [];
    S.tally = Object.assign(noTally(), { hints: g.hints, checks: g.checks, applied: g.applied, slips: g.slips });
    S.log = S.seen = null;
    S.inspect = false; S.report = null;
    r.stops = longest(r);
    const el = $('replay');
    el.hidden = false;
    $('rMove').max = log.length - 1;
    $('rTicks').innerHTML = r.stops.map(x => '<i style="left:' + (x.at / Math.max(1, log.length - 1) * 100).toFixed(1) + '%"></i>').join('');
    $('rStopsBox').hidden = !r.stops.length;
    $('rStops').replaceChildren(...r.stops.map(x => pick(x.name, x.about, Ga.clock(x.secs * 1000), () => { play(false); showMove(x.at, x); })));
    flash('');
    painted = null;
    showMove(0);
    Mo.play(el, 'in');
    Mo.toTop();
    $('rMove').focus({ preventScroll: true });
  }
  function stopReplay() {
    const r = S.replay;
    if (!r) return;
    clearTimeout(r.timer);
    S.replay = null;
    $('replay').hidden = true;
    POSITION.forEach(k => { S[k] = r.before[k]; });
    judge();   // Autocheck may have been switched since
    S.sel = [];
    painted = null;   // put back, not played
    recompute();
  }

  /* The board as the coach would have read it, `k` moves in. Notes you wrote
     yourself it left alone, so it does here too, until Autofill took them over. */
  function boardAt(r, k) {
    const b = r.boards[k], sets = a => a.map((m, i) => new Set(b.grid[i] ? [] : Re.digits(m)));
    const own = r.log[0][0] === 1 && b.grid.some((v, i) => !v && !b.notes[i]);
    return { grid: b.grid, notes: sets(b.notes), off: sets(b.off), own };
  }
  function longest(r) {
    const took = r.log.slice(1).map((m, k) => ({ at: k, secs: m[0] - (k ? r.log[k][0] : 0) })).filter(x => x.secs >= STOP);
    return took.sort((a, b) => b.secs - a.secs).slice(0, STOPS).sort((a, b) => a.at - b.at).map(x => {
      const b = boardAt(r, x.at), when = 'At ' + Ga.clock((x.at ? r.log[x.at][0] : 0) * 1000);
      const live = b.notes.map((s, i) => new Set([...s].filter(d => !b.off[i].has(d))));
      const wrong = b.grid.findIndex((v, i) => v && v !== S.sol[i]);
      if (wrong >= 0) return Object.assign(x, { name: 'A wrong digit', about: when + ', ' + b.grid[wrong] + ' was in ' + C.cellName(wrong), say: 'There was a wrong digit on the board: ' + b.grid[wrong] + ' in ' + C.cellName(wrong) + '.' });
      const lost = b.own ? -1 : b.grid.findIndex((v, i) => !v && live[i].size && !live[i].has(S.sol[i]));
      if (lost >= 0) return Object.assign(x, { name: 'A lost note', about: when + ', in ' + C.cellName(lost), say: 'The true digit had been taken off ' + C.cellName(lost) + '.' });
      const f = allFindings(b.grid, b.own ? null : live, onMaster() || r.game.level === 'master')[0];
      return Object.assign(x, f
        ? { find: f, name: NAMES[f.id], about: when + ', in ' + f.region, say: 'There was ' + article(NAMES[f.id]) + NAMES[f.id] + ' to find, in ' + f.region + '.' }
        : { name: 'Nothing simple', about: when, say: 'The coach had nothing for this board either.' });
    });
  }

  function showMove(k, stop) {
    const r = S.replay, b = boardAt(r, k);
    r.at = k; r.stop = stop || null;
    S.grid = b.grid.slice(); S.notes = b.notes; S.off = b.off; S.hi = blank(); S.own = b.own;
    S.wrong = S.grid.map((v, i) => v > 0 && v !== S.sol[i]);
    S.noteCheck = null; S.focus = null;
    S.trail = k ? r.log[k].slice(2).map(Re.read).filter(x => x.kind === Re.WRITE).map(x => x.i) : [];
    S.solved = S.grid.every((v, i) => v && v === S.sol[i]);
    S.findings = allFindings(S.grid, reading(), onMaster() || r.game.level === 'master');
    const f = stop && stop.find;
    S.pick = f ? S.findings.find(x => x.id === f.id && x.cells.join() === f.cells.join() && x.digits.join() === f.digits.join()) || null : null;
    S.level = S.pick ? 4 : 0;
    if (S.pick && S.pick.soloDigit) S.focus = S.pick.soloDigit;
    computeReport();
    render();
    renderReplay();
  }
  function renderReplay() {
    const r = S.replay, end = r.log.length - 1, say = r.stop ? 'You stopped here for ' + Ga.clock(r.stop.secs * 1000) + '. ' + r.stop.say : whatMoved(r);
    $('rTime').textContent = Ga.clock((r.at ? r.log[r.at][0] : 0) * 1000);
    $('rWhich').textContent = r.at ? 'Move ' + r.at + ' of ' + end : 'The start';
    $('rWhat').textContent = say;
    const bar = $('rMove');
    bar.value = r.at;
    bar.style.setProperty('--at', (end ? r.at / end * 100 : 0).toFixed(1) + '%');
    bar.setAttribute('aria-valuetext', $('rWhich').textContent + '. ' + say);
    /* Not disabled under the finger that got it there: that loses the focus. */
    $('bPrev').setAttribute('aria-disabled', r.at === 0);
    $('bNext').setAttribute('aria-disabled', r.at === end);
    $('bPlay').textContent = r.timer ? 'Stop' : 'Play';
    [...$('rStops').children].forEach((b, k) => { if (r.stops[k] === r.stop) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }

  /* What a move was, in a sentence. A digit going in takes notes and sometimes
     other squares with it, and those are not worth a sentence each. */
  function whatMoved(r) {
    if (!r.at) return 'The puzzle as it was dealt.';
    const m = r.log[r.at], did = m.slice(2).map(Re.read), of = k => did.filter(x => x.kind === k);
    const who = m[1] ? 'The coach' : 'You';
    const spots = (a, many) => {
      const same = a.every(x => x.d === a[0].d);
      return a.length > 4 || !same ? null : many(a[0].d, listed(a.map(x => C.cellName(x.i))));
    };
    const wrote = of(Re.WRITE), cross = of(Re.CROSS), back = of(Re.UNCROSS), rub = of(Re.RUB), note = of(Re.NOTE), drop = of(Re.DROP);
    if (m[1] === 2) return 'As it was in your screenshot.';
    if (wrote.length > 1 && m[1]) return who + ' filled ' + wrote.length + ' squares.';
    if (wrote.length) {
      const x = wrote[0], n = wrote.length - 1;
      return who + ' wrote ' + x.d + ' in ' + C.cellName(x.i) + (x.d !== S.sol[x.i] ? ', and it was wrong' : '') +
        (n ? ', which filled ' + n + ' more.' : '.');
    }
    if (rub.length) return spots(rub, (d, at) => who + ' took ' + d + ' back out of ' + at + '.') || who + ' took ' + rub.length + ' digits back out.';
    if (cross.length) return spots(cross, (d, at) => who + ' crossed ' + d + ' off ' + at + '.') || who + ' crossed off ' + cross.length + ' notes.';
    if (back.length) return spots(back, (d, at) => who + ' put ' + d + ' back in ' + at + '.') || who + ' put ' + back.length + ' notes back.';
    if (note.length) return spots(note, (d, at) => who + ' noted ' + d + ' in ' + at + '.') || 'The notes were filled in.';
    return spots(drop, (d, at) => who + ' rubbed ' + d + ' out of ' + at + '.') || who + ' rubbed out ' + drop.length + ' notes.';
  }
  const go = by => {
    const r = S.replay, to = r.at + by;
    if (to >= 0 && to < r.log.length) showMove(to);
  };
  function play(on) {
    const r = S.replay;
    clearTimeout(r.timer); r.timer = null;
    if (on) {
      const next = () => {
        if (S.replay !== r) return;
        if (r.at >= r.log.length - 1) { r.timer = null; renderReplay(); return; }
        r.timer = setTimeout(next, 650);
        showMove(r.at + 1);
      };
      if (r.at >= r.log.length - 1) showMove(0);
      r.timer = setTimeout(next, 300);
    }
    renderReplay();
  }
  function replayKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key], bar = e.target === $('rMove');
    if (e.key === 'Escape') { stopReplay(); e.preventDefault(); }
    else if (e.key === 'h' || e.key === 'H') more();
    else if (by && !bar) { play(false); go(by); e.preventDefault(); }
  }

  /* ---------------- a copy of it all ----------------
     Everything this browser keeps, as a file. On a phone it goes to the share
     sheet, where Files and AirDrop are; anywhere else it is a download. */
  function saveCopy() {
    settle();
    savePosition();
    Ke.hold();
    const name = 'sudoku-' + Ga.today().key + '.json', type = 'application/json';
    const file = new File([Ke.toFile()], name, { type });
    giveFile(file, () => keepSay('Saved as ' + name + '.', 'good'), () => keepSay('Saved.', 'good'));
  }
  /* A file of yours, handed over: the share sheet on a phone, a download elsewhere. */
  function giveFile(file, saved, shared) {
    const down = () => {
      const a = document.createElement('a'), url = URL.createObjectURL(file);
      a.href = url; a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      saved();
    };
    if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).then(shared || (() => {}), e => { if (e.name !== 'AbortError') down(); });
    } else down();
  }
  function restoreCopy(file) {
    file.text().then(text => {
      settle();
      savePosition();
      const got = Ke.fromFile(text);
      if (!got) { keepSay('That isn’t a copy saved from here.', 'warn'); return; }
      const bits = [got.solved ? plural(got.solved, 'finished game') : '',
        got.games ? plural(got.games, 'unfinished puzzle') : ''].filter(Boolean);
      tookIn(got);
      keepSay(bits.length ? 'Added ' + listed(bits) + '.' : 'Everything in that copy was here already.', 'good');
    }, () => keepSay('That file couldn’t be read.', 'warn'));
  }
  /* Whatever has just been laid out from somewhere else, shown. */
  function tookIn(got) {
    loadSettings();
    showShelf();
    renderSaved();
    renderRecord();
    renderPlay();
    if (got.here && !S.capture && !S.replay && !S.quiz) resume(got.here);
  }
  function keepSay(msg, kind) {
    const el = $('rKeep');
    el.textContent = msg;
    el.className = 'note' + (kind ? ' ' + kind : '');
  }

  /* ---------------- the record ---------------- */
  /* Thursday, or 17 December once that could be a different Thursday. */
  const dayName = key => {
    const d = Ga.dateOf(key), week = Date.now() - d < 6.5 * 864e5;
    return d.toLocaleDateString(undefined, week ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
  };
  const shortDay = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  /* A row of a list you can press: what it is, what it says about itself, and
     what is at the end of it. */
  function pick(name, about, end, go, opts) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'game';
    const part = (tag, text) => { const e = document.createElement(tag); e.textContent = text; b.appendChild(e); };
    if (opts && opts.level) { part('i', ''); b.firstChild.className = 'dab'; b.firstChild.dataset.mat = opts.level; }
    part('b', name); part('span', about); part('em', end);
    b.disabled = !!(opts && opts.off);
    if (opts && opts.on) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', go);
    return b;
  }
  /* What the coach has named for you most, each with its lesson and a way to
     practise it: a puzzle made to need it, or where that can't be asked for, a
     drill. */
  function renderHelp(r) {
    const list = Ga.weak(r).filter(x => lessonHref(x.id) && (onMaster() || !MASTER.includes(x.id))).slice(0, 5);
    $('rHelpBox').hidden = !list.length;
    $('rHelp').replaceChildren(...list.map(x => {
      const row = document.createElement('div'), a = document.createElement('a'), b = document.createElement('button');
      row.className = 'gamerow';
      a.className = 'game';
      a.href = lessonHref(x.id);
      a.innerHTML = '<b>' + NAMES[x.id] + '</b><span>' + [x.help || x.alone ? plural(x.help, 'time') + ' with help, ' + (x.alone || 'none') + ' without' : '',
        x.n ? x.right + ' of ' + x.n + ' in Practise' : ''].filter(Boolean).join('; ') + '</span><em>Lesson</em>';
      const made = WANT_IDS().includes(x.id);
      b.type = 'button';
      b.className = 'rowdo';
      b.textContent = made ? 'Play one' : 'Drill';
      b.setAttribute('aria-label', (made ? 'Play a puzzle that needs ' : 'Drill ') + article(NAMES[x.id]) + NAMES[x.id]);
      b.disabled = S.capture;
      b.addEventListener('click', () => { if (made) makeFor(x.id); else startDrill(x.id); });
      row.append(a, b);
      return row;
    }));
  }
  function makeFor(id) {
    if (S.capture) return;
    want.clear();
    want.add(id);
    openSheet();
    $('maker').open = true;
    makeOne();
    $('kResult').scrollIntoView({ block: 'nearest' });
  }

  function renderRecord() {
    const r = Ga.record(), n = Ga.LEVELS.reduce((t, l) => t + r.levels[l.id].n, 0);
    renderHelp(r);
    $('bClearRecord').hidden = !n && !Ga.weak(r).length;
    $('rCount').hidden = $('rSome').hidden = !n;
    $('rNone').hidden = !!n;
    if (!n) return;
    $('rCount').textContent = n + ' solved';
    $('rRows').innerHTML = Ga.LEVELS.map(l => {
      const x = r.levels[l.id], time = v => (v ? Ga.clock(v) : '\u2013');
      return '<tr><th scope="row">' + l.name + '</th><td>' + x.n + '</td><td>' + x.clean + '</td><td>' +
        time(x.timed && x.ms / x.timed) + '</td><td>' + time(x.best) + '</td></tr>';
    }).join('');
    const run = Ga.run(r), days = new Set(r.days.concat(Object.keys(r.prints))).size;
    $('rDaily').textContent = days
      ? plural(days, 'day') + ' done' + (run.best ? ', ' + (run.now || 'none') + ' in a row now, ' + run.best + ' at best.' : '.')
      : 'None of these yet. There is one for every day of the year, and the ones you missed are still there.';
    $('rRecent').previousElementSibling.hidden = !r.recent.length;
    $('rRecent').replaceChildren(...r.recent.slice(0, 8).map(shelfPrint));
  }
  /* One finished game, as its print. The picture opens it to look back over, where
     the moves were kept, and under it is the way to play it again. */
  function shelfPrint(g) {
    const li = document.createElement('li'), look = document.createElement('button'), more = document.createElement('button');
    const name = Ga.nameOf(g.level), time = Ga.clock(g.ms);
    const how = [shortDay(g.at), g.hints ? plural(g.hints, 'hint') : '', g.checks ? plural(g.checks, 'check') : '', g.applied ? g.applied + ' played for you' : ''].filter(Boolean).join(', ');
    const full = g.log ? null : C.solve(C.parse(g.p), 1)[0];
    look.type = more.type = 'button';
    look.className = 'rowdo look1';
    look.innerHTML = Pr.picture(g.level, Pr.read(g.p, g.log, full)) +
      '<span class="pname"><b>' + name + '</b><span>' + time + '</span></span><span class="pwhen">' + how + '</span>';
    look.setAttribute('aria-label', 'Look back at this ' + name + ' game, ' + shortDay(g.at) + ', ' + time);
    look.disabled = S.capture || !g.log;
    if (g.log) look.addEventListener('click', () => lookBack(g)); else look.dataset.none = '';
    more.className = 'rowdo again';
    more.textContent = 'Play it again';
    more.disabled = S.capture;
    more.addEventListener('click', () => {
      const p = known(g.p, g.level === 'master' ? M : null);
      if (!p) return;
      if (g.daily) p.daily = g.daily;
      begin(p);
    });
    li.append(look, more);
    return li;
  }
  /* Twice, because there is no getting it back. */
  let sure = null;
  function clearRecord() {
    const b = $('bClearRecord');
    if (!sure) {
      b.textContent = 'Press again to clear it';
      sure = setTimeout(() => { sure = null; b.textContent = 'Clear the record'; }, 4000);
      return;
    }
    clearTimeout(sure); sure = null;
    b.textContent = 'Clear the record';
    Ga.clear();
    renderRecord();
  }

  /* ---------------- the New game list ---------------- */
  /* A day gone back to: when it is done, another of those is likelier to be wanted. */
  const goneBack = () => !!S.puzzle && !!S.puzzle.late;
  function openSheet() {
    if (S.capture || onSheet()) return;
    settle();
    $('sheet').showModal();
    renderPlay();
    paintClock();
    const now = $('pLevels').querySelector('[aria-current]');
    if (now) now.focus({ preventScroll: true });
    $('sheet').scrollTop = 0;
  }
  function closeSheet() { if ($('sheet').open) $('sheet').close(); Da.close(); }
  const onSheet = () => $('sheet').open || $('days').open;
  function openDays(key) {
    if (S.capture) return;
    settle();
    closeSheet();
    Da.open(key);
    paintClock();
  }
  /* Everything a search in progress shows in: the list, and the button in the
     finish. */
  function renderPlay() {
    const busy = k => !!wait && wait.key === k;
    const another = $('bAnother');
    another.textContent = wait && !onSheet() ? 'Making it\u2026' : S.solved && goneBack() ? 'Another day' : 'New ' + Ga.nameOf(S.tier) + ' game';
    another.disabled = !!wait;
    Da.draw();
    if (!$('sheet').open) return;
    const r = Ga.record(), day = Ga.today(), run = Ga.run(r);
    const had = document.activeElement && document.activeElement.dataset.key;
    const row = (key, b) => { b.dataset.key = key; return b; };

    const done = Ga.done(r, day.key), last = r.prints[day.key] || r.recent.find(g => g.daily === day.key);
    const aside = day.puzzle && shelf().some(v => v.puzzle.p === day.puzzle.p);
    const month = new Set(Object.keys(r.prints).concat(r.days).filter(k => k.slice(0, 7) === day.key.slice(0, 7)));
    $('pToday').replaceChildren(row('today', pick('Today’s puzzle',
      Ga.nameOf(day.level) + ' \u00b7 ' + day.date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) +
        (run.now > 1 ? ' \u00b7 ' + run.now + ' days in a row' : ''),
      busy('day' + day.key) ? 'Making it\u2026' : upNow(day.puzzle) || aside ? 'Carry on'
        : done ? 'Solved' + (last ? ' ' + Ga.clock(last.ms) : '') : 'Play',
      playToday, { off: !!wait })), row('days', pick('Day by day',
      month.size + ' of ' + day.date.getDate() + ' done in ' + day.date.toLocaleDateString(undefined, { month: 'long' }),
      'Open', () => openDays(), { off: !!wait })));
    $('pToday').firstChild.dataset.mat = day.level;
    $('pLevels').replaceChildren(...Ga.LEVELS.map(l => row(l.id, pick(l.name, l.asks,
      busy(l.id) ? 'Making it\u2026' : r.levels[l.id].best ? 'Best ' + Ga.clock(r.levels[l.id].best) : '',
      () => deal(l.id), { off: !!wait, on: l.id === S.tier, level: l.id }))));

    const list = shelf();
    $('pShelfBox').hidden = !list.length;
    $('pShelf').replaceChildren(...list.map(v => {
      const wrap = document.createElement('div');
      wrap.className = 'gamerow';
      const name = v.puzzle.daily ? dayName(v.puzzle.daily) + '’s puzzle' : Ga.nameOf(tierOf(v.puzzle));
      const at = v.grid.filter(x => x).length + ' of 81 squares' + (v.ms ? ', ' + Ga.clock(v.ms) : '');
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'sheetx'; x.textContent = '×';
      x.setAttribute('aria-label', 'Throw away ' + name + ', ' + at);
      x.addEventListener('click', () => { Ke.drop('g', v.puzzle.p); shelve(others(v.puzzle.p)); renderPlay(); $('bSheetX').focus(); });
      wrap.append(row('s' + v.puzzle.p, pick(name, at, 'Carry on', () => { closeSheet(); takeBack(v.puzzle.p); }, { off: !!wait, level: tierOf(v.puzzle) })), x);
      return wrap;
    }));
    fillNeeds();
    /* Drawn again under the keyboard: put it back where it was. */
    const back = had && [...$('sheet').querySelectorAll('.game')].find(b => b.dataset.key === had);
    if (back && !back.disabled) back.focus({ preventScroll: true });
  }

  /* What the puzzle on the board is, under its own heading. */
  function renderFacts() {
    const p = S.puzzle, off = S.capture || !p;
    $('pFacts').parentElement.hidden = off;
    if (off) return;
    const play = !S.drill && !S.quiz;
    $('pFacts').innerHTML = (!play ? 'A position from a real puzzle.'
      : p.daily ? dayName(p.daily) + '’s puzzle, ' + Ga.nameOf(tierOf(p)) + '.'
      : p.imported ? 'One you brought in.'
      : p.generated ? 'A new one, made for you.' : 'One of the thirty-two that come with the site.') +
      (play ? ' It starts with ' + p.givens + ' digits.' : '') +
      (play && S.told ? ' It needs ' + needsLine(p, true) + '.' : '');
    $('bNeeds').hidden = !play || S.told;
  }

  /* ---------------- what just changed ----------------
     Nothing that makes a move plays an animation. The redraw compares the
     board with the one it drew last and works out what happened from that, so
     a digit lands the same way whether you wrote it, Autoclear forced it or
     the coach played it, and Undo needs no code of its own. motion.js plays
     the result; the effects themselves are in site.css.

     Two things a comparison cannot tell, and is told: the order Autoclear
     forced its squares in (S.trail), and that a restored position is not a
     move at all (painted = null). */
  let painted = null;
  function picture() {
    const f = S.pick, struck = new Set();
    if (f && S.level >= 4) f.elims.forEach(e => struck.add(e.cell + ':' + e.digit));
    return {
      grid: S.grid.slice(), given: S.given.join(), solved: S.solved, miss: S.noteCheck,
      notes: S.notes.map((x, i) => new Set(S.grid[i] ? [] : x)), off: S.off.map(x => new Set(x)),
      pick: f ? f.id + ':' + f.cells.join() + ':' + f.digits.join() : '', level: f ? S.level : 0, struck
    };
  }
  const apart = (a, b) => Math.max(Math.abs(C.rowOf(a) - C.rowOf(b)), Math.abs(C.colOf(a) - C.colOf(b)));
  /* Corner to corner, for a change with no one square it came from. */
  const sweep = i => (C.rowOf(i) + C.colOf(i)) * 0.6;

  function changes() {
    const was = painted, now = picture(), trail = S.trail, list = [];
    painted = now;
    S.trail = [];
    if (!was || Mo.quiet()) return { list, beats: null };
    const put = (el, fx, i) => list.push([el, fx, i]);
    const note = (i, d) => cells[i].notes[d - 1];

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
        /* The notes it had stay until it lands. */
        if (at.get(i)) put(cells[i].pencil, 'wash', at.get(i));
      });
      const crossed = [], back = [], gone = [];
      for (let i = 0; i < 81; i++) {
        if (now.grid[i]) continue;
        now.notes[i].forEach(d => { if (!was.notes[i].has(d)) back.push(note(i, d)); });
        was.notes[i].forEach(d => {
          if (now.notes[i].has(d)) return;
          const by = filled.find(c => now.grid[c] === d && C.PEERS[c].has(i));
          if (by !== undefined) gone.push([note(i, d), at.get(by) + apart(by, i)]);
        });
        /* One the coach had already struck in red only changes colour. */
        now.off[i].forEach(d => {
          if (!was.off[i].has(d) && now.notes[i].has(d) && !was.struck.has(i + ':' + d)) crossed.push(note(i, d));
        });
      }
      /* Past a couple of dozen it is no longer something you watch happen, it
         is a different board, and drawing each one is work for a phone. */
      if (gone.length <= 40) gone.forEach(([el, i]) => put(el, 'wash', i));
      if (back.length <= 40) back.forEach(el => put(el, 'wash', 0));
      if (crossed.length <= 24) crossed.forEach((el, k) => put(el, 'strike', k * Math.min(2, 18 / crossed.length)));
    }
    if (now.miss && now.miss !== was.miss) {
      now.miss.forEach((i, k) => put(note(i, S.sol[i]), 'place', k * Math.min(3, 18 / now.miss.length)));
    }

    /* The ladder: only the rungs climbed since the last redraw, so tapping
       about on the board with a hint up does not play the hint again. */
    let beats = null;
    const from = now.pick === was.pick ? was.level : 0;
    if (now.pick && now.level > from) {
      const f = S.pick;
      const sc = Mo.score({ id: f.id, cells: f.cells, lines: f.lines, units: f.units, kills: f.elims }, from, now.level);
      sc.cell.forEach((i, c) => put(cells[c].el, 'wash', i));
      sc.kill.forEach((i, k) => { const [c, d] = k.split(':'); put(note(+c, +d), 'strike', i); });
      beats = sc.line;
    }
    return { list, beats };
  }

  /* The hint again from the top: back to a bare board, with nothing left
     half way, and up to the rung you were on. On a phone the board is above
     the coach and may be off the screen, so it is brought back first. */
  function again() {
    if (!S.pick || S.level < 2) return;
    const run = () => {
      const lv = S.level;
      if (!S.pick || lv < 2) return;
      S.level = 1; render(true);
      Mo.finish($('boardwrap'));
      S.level = lv; render(true);
    };
    if ($('boardwrap').getBoundingClientRect().bottom < window.innerHeight * 0.4) { Mo.toTop(); setTimeout(run, 450); }
    else run();
  }

  /* ---------------- render ---------------- */
  function render(boardOnly) {
    const change = changes();
    /* A new move finishes the last one rather than playing over it. A tap that
       only moves the selection changes nothing, and lets it run. */
    if (change.list.length) Mo.finish();
    const f = S.pick, lvl = S.level;
    const showUnits = f && lvl >= 2, showCells = f && lvl >= 3, showElims = f && lvl >= 4;

    const unitSet = new Set(), patSet = new Set(), tgtSet = new Set();
    if (showUnits && f.units) f.units.forEach(u => u.forEach(i => unitSet.add(i)));
    if (showCells) f.cells.forEach(i => patSet.add(i));
    const elimMap = new Map();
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

    boardEl.classList.toggle('solo', !!(S.focus && f && lvl >= 3 && f.soloDigit === S.focus));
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
      el.className = 'sq' +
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
        (last === i ? ' last' : '');
      el.setAttribute('aria-selected', String(selSet.has(i)));
      C.relabel(el, C.squareLabel(i, v, [...live(i)].sort((a, b) => a - b), [
        S.given[i] && !S.capture ? 'given' : '',
        S.wrong[i] ? (S.capture ? 'repeated' : 'wrong') : '',
        patSet.has(i) ? 'in the pattern' : '',
        elimMap.has(i) ? 'loses ' + [...elimMap.get(i)].sort((a, b) => a - b).join(' and ') : '',
        S.mark.indexOf(i) >= 0 ? 'check this one' : '',
        noteBad.has(i) ? 'its true digit has been removed' : ''
      ].filter(Boolean).join(', ')));

      c.val.textContent = v || '';
      c.val.style.display = v ? '' : 'none';
      const showNotes = !v;
      c.notes.forEach((sp, k) => {
        const d = k + 1;
        const on = showNotes && S.notes[i].has(d);
        const flagged = showNotes && noteBad.has(i) && d === S.sol[i];
        const crossed = on && S.off[i].has(d);
        sp.className = 'nt' + (on || flagged ? ' on' : '') +
          (crossed ? ' xoff' : '') +
          (on && !crossed && S.hi[i].has(d) ? ' hi' : '') +
          (on && !crossed && S.focus === d ? ' lit solo' : '') +
          (on && showCells && patSet.has(i) && f.digits.includes(d) ? ' patd' : '') +
          (on && elimMap.has(i) && elimMap.get(i).has(d) ? ' dead' : '') +
          (flagged ? ' miss' : '');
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

    /* keypad. In Notes mode the pad doubles as a readout of the selected
       square's pencil marks, so a digit key shows whether pressing it will add
       or remove a note. Only for an empty square: a filled one has no notes to
       report, and lighting keys there would be a lie.

       `focused` is painted only while the pad is in focus mode. The focus digit
       survives selecting a square — the board keeps it lit — but the pad shows
       what the next tap will do, and while a square is selected the next tap is
       an entry, not a focus. */
    const focusing = !S.sel.length;
    /* In Erase the pen pad has one job and it needs a digit to do it to, so it
       dims when the selection holds none — the same readback the left pad
       gives, rather than nine live keys that all answer with a refusal. */
    const erasing = S.pencil === 'erase' && !focusing && !S.capture;
    const mine = erasing ? S.sel.filter(i => !S.given[i]).map(i => S.grid[i]).filter(Boolean) : [];
    /* With squares selected, the numbers that aren't in them go out, on both
       pads. On this one they still work: a digit you rubbed out by mistake has
       to be one you can write. */
    const inSel = erasing ? new Set(mine) : showing(live);
    padPen.classList.toggle('focusmode', focusing);
    [...padPen.children].forEach((b, k) => {
      const d = k + 1;
      const placed = S.grid.filter(v => v === d).length;
      b.classList.toggle('done', focusing && placed >= 9);
      b.classList.toggle('out', !focusing && (placed >= 9 || (!!inSel && !inSel.has(d))));
      b.classList.toggle('focused', focusing && S.focus === d);
      /* How many are left, as that many dots: see .left in the stylesheet. */
      b.querySelector('.left').style.setProperty('--n', Math.max(0, 9 - placed));
      b.setAttribute('aria-label', d + (placed >= 9 ? ', all placed' : ', ' + (9 - placed) + ' left'));
    });
    /* The marking pad reads back the selection: a key wears a mark when every
       selected square that has that note already carries it, which is also
       exactly when pressing it would take the mark off. It wears both kinds
       whichever button is on, because a tap and a hold are both to hand. Out
       when no selected square has the note at all, because the press would do
       nothing. */
    const jots = S.own && !S.capture, open = S.sel.filter(i => !S.grid[i]);
    padMark.classList.toggle('jotmode', jots);
    padMark.classList.toggle('rubmode', S.pencil === 'erase');
    padPen.classList.toggle('rubmode', S.pencil === 'erase');
    [...padMark.children].forEach((b, k) => {
      const d = k + 1;
      const writes = jots && S.pencil === 'off';
      const cells = open.filter(i => writes || S.notes[i].has(d) || (S.pencil !== 'erase' && missed(i, d)));
      /* Nothing to light in Rub: the press takes the note away rather than
         toggling a mark, so there is no state to read back. */
      const among = jots ? open : cells;
      b.classList.toggle('noted', S.pencil !== 'erase' &&
        among.length > 0 && among.every(i => (jots ? S.notes : S.off)[i].has(d)));
      b.classList.toggle('hi', S.pencil !== 'erase' && lighted(cells, d));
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
    $('bDrop').hidden = !S.sel.length;
    $('dropSay').textContent = S.sel.length > 1 ? 'Deselect all' : 'Deselect';
    /* Kept short enough to hold one line down to the 320px board floor. The
       height of this line is part of the constant .tplay sizes the board
       against, so a second line here silently costs the board 17px. That is 44
       characters. */
    $('padHint').textContent = S.capture
      ? (S.sel.length !== 1 ? 'Importing: tap a square, then its number'
                  : 'Tap the number printed in this square')
      : focusing
        ? (S.multi ? 'Multi is on: tap squares to add them'
                   : 'Tap or drag squares, or a number to light it')
        : S.pencil === 'erase'
          ? 'Left pad removes a note, right pad a digit'
          : S.sel.length === 1
            ? S.pencil === 'hi' ? 'Left pad highlights a note, right a digit'
              : 'Left pad: tap ' + (jots ? 'writes a note' : 'crosses off') + ', hold highlights'
            : 'Left pad ' + (jots ? 'notes' : 'marks') + (S.sel.length > 2 ? ' all ' + S.sel.length : ' both') + ', right lights a number';

    $('bAutoclear').setAttribute('aria-pressed', S.autoclear);
    $('bHi').setAttribute('aria-pressed', S.pencil === 'hi');
    $('bOff').setAttribute('aria-pressed', S.pencil === 'off');
    $('bErase').setAttribute('aria-pressed', S.pencil === 'erase');
    $('bMulti').setAttribute('aria-pressed', S.multi);
    $('bTwos').setAttribute('aria-pressed', S.twos);
    $('bUndo').disabled = !S.history.length;
    $('bApply').disabled = !S.pick || !!S.replay;
    /* Capture mode borrows the board, so everything that acts on a position
       rather than builds one steps out of the way for the duration. Undo,
       Erase and the pen pad stay: those are the transcription controls. The
       marking pad goes with the rest — there are no notes to mark yet. */
    ['bAutofill', 'bAutoclear', 'bHi', 'bOff', 'bErase', 'bMore', 'bCheckNotes', 'bNew',
     'bRestart', 'bCatchUp', 'bLink', 'bClearBase', 'bQuiz', 'bTypeIn', 'bShot', 'bClearRecord', 'bSaveCopy', 'bRestoreCopy']
      .forEach(id => { $(id).disabled = S.capture; });
    /* Nothing left for these to work on. */
    if (!S.capture) $('bAutofill').disabled = !canFill();
    $('fixRow').hidden = !needsFix();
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
    const killLine = (k, put) => put
      ? 'Puts <b>' + put.digit + ' in ' + C.cellName(put.cell) + '</b>.'
      : k.length
      ? 'Removes ' + k.length + ' candidate' + (k.length === 1 ? '' : 's') + ': <b>' +
        k.map(x => x.digit + ' from ' + C.cellName(x.cell)).join(', ') + '</b>.'
      : '<b>Removes nothing.</b> The pattern is real, but every square it would clear has already lost those digits, which is why the coach never lists it.';

    if (r.filled.length) p.push('<p class="dim">' + names(r.filled) + ' already ' +
      (r.filled.length === 1 ? 'holds a digit' : 'hold digits') + ', so ' +
      (r.filled.length === 1 ? 'it’s' : 'they’re') + ' left out.</p>');

    r.shapes.forEach(sh => p.push('<p class="found"><b>' + sh.name + '</b> on ' +
      sh.digits.join(', ') + ' \u2014 ' + sh.region + '. ' + killLine(sh.kills, sh.placement) +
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
    const el = $('cHead'), now = words + (id || '');
    if (el.dataset.now === now) return;
    el.dataset.now = now;
    el.innerHTML = !id ? '<span>' + words + '</span>'
      : '<span class="signtile" data-mat="' + (MASTER.includes(id) ? 'master' : 'advanced') + '">' + Sg.sign(id) + '</span>' +
        '<span><small>' + words + ' ' + article(NAMES[id]).trim() + '</small> <b>' + NAMES[id] + '</b></span>';
  }
  function renderCoach() {
    const g = groups(), chipsEl = $('chips');
    const f = S.pick, on = !S.capture && !S.quiz && !S.solved && S.findings.length > 0 && !(!S.replay && S.wrong.some(Boolean));
    if (on && f && S.level > 0) coachHead(f.id, S.replay ? 'There was' : 'The coach sees');
    else if (on && S.coach !== 'off') coachHead(chooseDefault().id, S.replay ? 'The simplest move was' : 'The simplest move is');
    else if (S.quiz && S.quiz.answered && !S.quiz.done) coachHead(S.quiz.ok ? S.quiz.answered : S.quiz.target, S.quiz.ok ? 'Yes, there’s' : 'What’s here is');
    else coachHead(null, S.capture ? 'Typing it in' : S.quiz ? (S.quiz.done ? 'Ten named' : 'Which pattern?')
      : S.solved ? 'Solved' : !S.replay && S.wrong.some(Boolean) ? 'A wrong digit' : 'Coach');
    /* Nothing there to hint at, so nothing to press for one. */
    $('hintRow').hidden = S.capture || S.solved || !!(S.quiz && (S.quiz.done || !S.quiz.answered));
    /* The way on is the button in ink: more of the hint, and then the move. */
    const last = !!f && S.level >= 4;
    $('bMore').classList.toggle('go', !last);
    $('bApply').classList.toggle('go', last);
    /* `part` is what is new in it, when some of it was already there. */
    const ladder = (markup, part) => Mo.write($('ladder'), markup, part);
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
    const amiss = !S.replay && S.wrong.some(Boolean);
    $('bMore').disabled = S.solved || !total || !!(q && !q.answered);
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
          pressed: !!(S.pick && S.pick.id === id),
          title: arr.length > 1 ? 'Click again for the next of the ' + arr.length : '',
          onClick: () => {
            /* Clicking the chip you are already on walks to the next instance.
               Three X-Wings on the board is three different rectangles, and the
               count printed beside the name is a promise you can reach them. */
            const cur = S.pick && S.pick.id === id ? arr.indexOf(S.pick) : -1;
            S.pick = arr[(cur + 1) % arr.length];
            /* While inspecting, a chip draws. That hands out three rungs of the
               ladder in one click, which is what the mode is for and exactly
               why it is not what a chip does the rest of the time. */
            S.level = S.inspect ? Math.max(3, S.level) : Math.max(1, S.level);
            if (S.level >= 3 && S.pick.soloDigit) S.focus = S.pick.soloDigit;
            /* Naming a technique is a hint, whichever way the chip was reached. */
            if (!S.replay) S.tally.hints++;
            coached(S.pick);
            render();
            savePosition();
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
    if (!total) {
      const above = !onMaster() && tierOf(S.puzzle) === 'master';
      ladder('<span class="step">Nothing found</span>' +
        (above ? 'None of the nine works from here. This puzzle needs a pattern from the tier above: switch to <b>Master</b> at the top, and the coach will look for those too.'
          : S.own ? 'No technique works from the digits alone. Press <b>Autofill</b> to have the notes filled in, and the coach can use those.'
          : S.notes.some(s => s.size)
          ? 'No technique works on your current notes. Either an elimination was wrong (press <b>Check my notes</b>) or a placed digit is wrong.'
          : 'Press <b>Autofill</b> to fill in the notes, and the coach can start reading your position.'));
      return;
    }
    if (!f || S.level === 0) {
      const hardest = chooseDefault();
      const harder = ADVANCED.concat(MASTER);
      const adv = [...new Set(S.findings.filter(x => harder.includes(x.id) && x.id !== hardest.id)
                                        .map(x => x.id))];
      ladder('<span class="step">Level 0 — what exists</span>' +
        (S.coach === 'off'
          ? 'Coach is off. Turn it on in Settings, or press <b>Show me more</b> for one nudge.'
          : '<span class="sr-only">Simplest move on the board: ' + article(NAMES[hardest.id]) + '<em>' + NAMES[hardest.id] + '</em>. </span>' +
            (adv.length
              ? 'Also there, if you want a harder search: <em>' + adv.map(x => NAMES[x]).join('</em>, <em>') + '</em>.'
              : '') +
            ' Find it yourself first, then press <b>Show me more</b>.' +
            (S.own && !hardest.placement ? ' The coach works from the digits, not from notes you write. To have it follow what you rule out, press <b>Autofill</b>.' : '') +
            defLine(hardest.id)));
      return;
    }
    const steps = [
      () => '<span class="step">Level 1 — which technique</span>There’s ' + article(NAMES[f.id]) + '<em>' + NAMES[f.id] +
            '</em> on the board' + (f.digits.length === 1 ? ', on the digit <b>' + f.digits[0] + '</b>' : '') +
            '. No clues about where yet.' + defLine(f.id),
      () => '<span class="step">Level 2 — where to look</span>Look at <b>' + f.region +
            '</b>.' + (f.units && f.units.length ? ' The unit' + (f.units.length > 1 ? 's to look at are' : ' to look at is') +
            ' tinted on the board.' : ''),
      () => '<span class="step">Level 3 — the pattern</span>' +
            (f.cells.length === 1
              ? 'The square doing the work is <b>' + C.cellName(f.cells[0]) + '</b>. It’s in amber.'
              : 'The squares doing the work are <b>' + f.cells.map(C.cellName).join(', ') + '</b>' +
                (f.pivot !== undefined ? ', hinged on <b>' + C.cellName(f.pivot) + '</b>' : '') +
                '. They’re in amber' + (f.lines && f.lines.length ? ', with lines drawn between them' : '') + '.'),
      () => '<span class="step">Level 4 — ' + (f.placement ? 'what goes in' : 'what it removes') + '</span>' +
            (f.placement
              ? '<b>' + C.cellName(f.placement.cell) + '</b> must be <b>' + f.placement.digit + '</b>.'
              : f.elims.length + (f.elims.length === 1 ? ' candidate goes: <b>' : ' candidates go: <b>') +
                f.elims.map(e => e.digit + ' from ' + C.cellName(e.cell)).join(', ') + '</b>.'),
      () => '<span class="step">Level 5 — why</span>' + f.why +
            (lessonHref(f.id) ? ' <a href="' + lessonHref(f.id) +
             '" style="color:var(--accent-text)">Read the full technique &rarr;</a>' : '')
    ];
    /* What each rung already told you, one line each, so the answer to level 1
       is still on screen at level 4. The current rung keeps its full text below. */
    const shorts = [
      () => NAMES[f.id] + (f.digits.length === 1 ? ' on ' + f.digits[0] : ''),
      () => f.region,
      () => f.cells.map(C.cellName).join(' · '),
      () => f.placement
        ? C.cellName(f.placement.cell) + ' is ' + f.placement.digit
        : f.elims.map(e => e.digit + ' from ' + C.cellName(e.cell)).join(', ')
    ];
    const lv = Math.min(S.level, 5);
    let climbed = '';
    if (lv > 1) {
      climbed = '<ol class="rungs">';
      for (let k = 1; k < lv; k++) {
        climbed += '<li><span class="rn">' + k + '</span><span>' + shorts[k - 1]() + '</span></li>';
      }
      climbed += '</ol>';
    }
    ladder(climbed + '<div class="now">' + steps[lv - 1]() + '</div>' + (lv >= 3 ? AGAIN : ''),
           '.now, .rungs li:last-child');
  }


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
    el.hidden = !on;
    $('tmeta').hidden = on;
  }

  /* Four states, one at a time: offering, transcribing, pasting, imported. */
  function importPanel(state) {
    /* Anything past 'start' means the panel is being used, so it opens itself —
       a collapsed panel silently swallowing the board into capture mode would
       look like the board had broken. */
    if (state !== 'start' && state !== 'paste') $('importer').open = true;
    $('iStart').hidden = state !== 'start';
    $('iPasteBox').hidden = state !== 'paste';
    $('bTypeIn').parentElement.hidden = $('pStuck').hidden = state === 'paste';
    $('iAfter').hidden = state !== 'after';
    $('iCount').hidden = state !== 'capture';
    $('iNote').hidden = state !== 'start';
  }

  function captureRefresh() {
    S.findings = []; S.pick = null; S.level = 0;
    S.wrong = new Array(81).fill(false);
    I.conflicts(S.grid).forEach(i => { S.wrong[i] = true; });
    $('iCount').textContent = S.grid.filter(v => v).length + ' entered';
    render();
  }

  /* Everything that is on the board, so Cancel puts back the position and not
     just the puzzle. By reference: capture replaces every one of these rather
     than writing into it. */
  const POSITION = ['puzzle', 'given', 'grid', 'sol', 'notes', 'off', 'hi', 'under', 'wrong', 'history', 'future',
                    'solved', 'noteCheck', 'tally', 'drill', 'from', 'quiz', 'pick', 'level', 'focus',
                    'ms', 'own', 'result', 'told', 'log', 'seen', 'moved', 'helped'];

  function startCapture(seed) {
    stopReplay();
    if (!S.capture) {
      settle();
      pause(false);
      /* A puzzle still being looked for would land on top of the typing. */
      stopLooking();
      /* Put to one side now, while it is still what is on the board. Cancel
         takes it back off the shelf. */
      setAside(standing());
      S.before = {};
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
    S.history = []; S.future = []; S.sel = []; S.focus = null; S.pick = null; S.level = 0;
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
      painted = null;   // put back, not played
      shelve(others(back.puzzle.p));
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

  function acceptImport(res) {
    stopReplay();
    const p = res.puzzle;
    $('iText').value = '';
    held = 0;
    endCapture();
    setAside(standing());
    /* One you have already made a start on comes back as you left it. */
    const had = bring(p.p);
    if (!had) load(p);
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
  function shotSay(msg, kind) {
    const el = $('pStuck');
    el.textContent = msg;
    el.className = 'note' + (kind ? ' ' + kind : '');
  }
  function readShot(file) {
    if (!file || scanning) return;
    scanning = true;
    shotSay('Reading it\u2026');
    iSay('Reading it\u2026');
    const done = (msg, kind) => { scanning = false; shotSay(msg || 'Stuck on one in another app?', kind); iSay(msg || '', kind); };
    Sc.pixels(file).then(img => new Promise(go => setTimeout(() => go(Sc.board(img)), 30))).then(r => {
      if (!r) { done('There’s no Sudoku grid to be found in that. It has to be a screenshot with the whole grid showing, not a photo of one.', 'warn'); return; }
      const q = r.puzzle, res = q.ok ? I.analyze(q.p.join(''), NAMES, onMaster() ? M : null) : null;
      done('');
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
    setAside(standing());
    shelve(others(p.p));                    // this is where you have got to with it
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
    painted = null;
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
    $('iPasteBox').scrollIntoView({ block: 'nearest' });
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
    S.sel = []; S.focus = null; S.pick = null; S.level = 0;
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
  $('bClearHint').addEventListener('click', () => { S.pick = null; S.level = 0; flash(''); render(); });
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
  ['bShelf', 'bShelf2'].forEach(id => $(id).addEventListener('click', () => takeBack()));
  /* The press that starts a clock that was waiting has started it already. */
  $('bPause').addEventListener('click', () => { if (Date.now() - CK.woke > 700) pause(!S.paused); });
  $('bResume').addEventListener('click', () => pause(false));
  $('bNeeds').addEventListener('click', () => { S.told = true; renderFacts(); });
  $('bLink').addEventListener('click', copyLink);
  $('bShare').addEventListener('click', sharePrint);
  $('bWall').addEventListener('click', saveWall);
  $('bDigits').addEventListener('click', () => turnOver(bare));
  $('turned').addEventListener('click', () => turnOver(false));
  $('bSettings').addEventListener('click', () => {
    $('settings').open = true;
    $('settings').scrollIntoView({ block: 'nearest' });
    $('sCoach').focus({ preventScroll: true });
  });
  $('bClearRecord').addEventListener('click', clearRecord);
  /* The sheet closes on its button, on Escape, and on a press outside it, which
     lands on the dialog itself. Whatever it was still looking for is dropped. */
  $('bSheetX').addEventListener('click', closeSheet);
  $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
  ['sheet', 'days'].forEach(id => $(id).addEventListener('close', () => { stopLooking(); wake(); }));
  Da.start({
    part: partOf, play: playDay, waiting: () => (wait && /^day/.test(wait.key) ? wait.key.slice(3) : ''),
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
    S.pick = null; S.level = 0;
    if (S.before) S.before.quiz = S.before.pick = null;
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
    /* Not over a button: Enter there presses it, and one of them is Cancel. */
    if (S.capture && e.key === 'Enter' && !(e.target.closest && e.target.closest('button, a, summary'))) {
      finishCapture(); e.preventDefault(); return; }
    /* Escape backs out one layer at a time: the squares you picked first, then
       the lit digit, then the reading mode. Leaving them all at once loses a
       selection you may have spent a minute assembling. */
    if (e.key === 'Escape') {
      if (S.sel.length) deselect();
      else if (S.focus) { S.focus = null; render(); }
      else if (S.inspect) setInspect(false);
      return;
    }
    /* An arrow moves the selection rather than adding to it — otherwise
       crossing the board would select every square on the way. With nothing
       selected it carries on from the last square that was. */
    const to = C.step(S.sel.length ? lastSel() : S.at, e.key);
    if (to === null) return;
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
  if (first && first.ok && !(kept && kept.puzzle.p === first.puzzle.p)) { setAside(kept); acceptImport(first); }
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
  /* The same link opened in a tab that already has the trainer in it does not
     load the page again, it only changes the address. */
  window.addEventListener('hashchange', () => {
    const drill = readDrill();
    if (drill) { drillFromLink(drill); return; }
    if (shortcut()) { takeShortcut(shortcut()); return; }
    const res = readLink();
    if (!res || (res.ok && S.puzzle && S.puzzle.p === res.puzzle.p)) return;
    if (res.ok) { stopReplay(); if (S.quiz) stopQuiz(); setAside(standing()); acceptImport(res); return; }
    if (S.puzzle && S.puzzle.imported) I.setHash(S.puzzle.p); else I.clearHash();
    badLink(res, 'The board is as you left it.');
  });
})();
