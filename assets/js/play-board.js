/* play-board.js — The Play page is eleven scripts that share one board, and this is the first: what
   there is to know about the position (S), the squares and the two pads, and which
   squares are selected. The rest, in the order the page loads them:

     play-moves.js    a digit, a mark, Undo, Autoclear
     play-coach.js    what the coach can see, the hints, checking your notes
     play-drills.js   drills, and Name it
     play-games.js    settings, the saved position, New game
     play-finish.js   the clock, the solved board, its print, looking back
     play-record.js   the copy of it all, the record, the list of games
     play-draw.js     the drawing of all of it, and what moves
     play-bring.js    a puzzle typed in, pasted, or read from a picture
     play-sync.js     the same record on every device
     trainer.js       which button does what, and the first thing on the board

   A part says at its foot what it gives the others and at its head what it takes:
   from `before`, what an earlier one gave, and from `later`, a function in one that
   isn't loaded yet, which it can only call once the page is up. Everything else in
   it is its own. */
(function () {
  'use strict';
  /* The parts give each other what they have through this. Two of them giving the same
     name, or one asking for what nothing before it gives, stops the page there and then:
     when it was all one script the second of two functions quietly won. */
  const given = {}, missing = k => { throw new Error('No part of the Play page gives ' + String(k)); };
  const P = window.SudokuPlay = {
    give: part => Object.keys(part).forEach(k => {
      if (k in given) throw new Error('Two parts of the Play page give ' + k);
      given[k] = part[k];
    }),
    before: new Proxy(given, { get: (all, k) => (k in all ? all[k] : missing(k)) }),
    later: new Proxy(given, { get: (all, k) => (...args) => (k in all ? all[k](...args) : missing(k)) })
  };
  const C = window.SudokuCore, T = window.SudokuTech, I = window.SudokuImport, M = window.SudokuMaster,
        TIER = window.SudokuTier;
  const { select, deselect, enter, mark, erase, computeReport, render } = P.later;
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
    notes: [], off: [], hi: [], under: [], wrong: [], sel: [], at: null, pencil: 'off', wasPencil: 'off', multi: false,
    /* The other seek: every square down to two live notes, which is what an
       XY-Wing is made of. Not reset with the puzzle, unlike focus — you switch
       it on for a hunt, and a drill is several of those in a row. */
    twos: false,
    /* What Undo goes back to, and what Redo goes forward to again. */
    history: [], future: [], findings: [], pick: null, level: 0,
    /* Looking at the coach: `mine` is your own board with the hint up but not drawn, `card` is the
       coach in the pads' place, which it only takes on a screen with no room beside the board. */
    mine: false, card: false,
    /* The hint in hand, which outlasts the pattern being on the board, and what the last press crossed
       off or wrote, for telling whether it was that: follow.js. */
    hint: null, did: null,
    /* The digit you have lit, and whether you have touched the light since the coach's last step.
       What is lit on the board is S.focus, below. `litBy` is how it came to be: 'you' asked for the
       number, or it came 'along' with a digit written or an arrow passing one, or it is the square
       you tapped. See light(). */
    lit: null, litBy: 'you', took: false,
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
    /* How this puzzle has gone: steps of a hint opened, moves the coach
       played for you, and wrong digits written. `opened` is how far each hint has been, so
       that going back over one costs nothing. Reset with the puzzle, saved with the
       position, and read out when the board is solved. */
    tally: { hints: 0, checks: 0, applied: 0, slips: 0, lost: [], opened: {} }, checkedAt: null,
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

  /* What a hint gives away, a step at a time. */
  const STEP = { NAME: 1, PATTERN: 2, WHERE: 3, SQUARES: 4, GOES: 5, WHY: 6 };
  /* The lit digit is yours, and the coach borrows the light to show a pattern made of one digit.
     It used to write its own over yours, and yours never came back. Whatever you light or put
     out while a hint is up is you taking the light back, until the hint's next step. */
  const lent = () => (S.pick && !S.mine && !S.took && S.level >= STEP.SQUARES && S.pick.soloDigit) || null;
  Object.defineProperty(S, 'focus', { get: () => lent() || S.lit, set: d => { S.lit = d; S.took = true; } });
  /* A number you asked for stays lit while you write others, as you haven't finished with it: see
     enter(). One lit already keeps the better claim, so a tap on a 7 doesn't loosen your 7s. */
  function light(d, by) {
    if (S.lit !== d || by === 'you' || S.litBy === 'along') S.litBy = by;
    S.focus = d;
  }

  /* The detectors' own names, so the coach cannot call a technique something
     the lesson does not. The master tier adds its thirteen below. */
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
  const noTally = () => ({ hints: 0, checks: 0, applied: 0, slips: 0, lost: [], opened: {} });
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
    xy_wing: 'A hinge square of X/Y that sees one wing of X/Z and another of Y/Z, where the wings don’t see each other. Whichever digit the hinge turns out to be, one wing must be Z, so any square that sees both wings loses Z.'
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
  const relight = held => { S.lit = held.lit; S.litBy = held.litBy; S.took = held.took; };
  /* How a press becomes a selection is core.js, for both boards. What is said
     here is what a selection does to the lit digit: pressing a filled square
     lights its digit, and dragging over a row of them does not light each one
     in turn. */
  C.picking(boardEl, {
    now: () => S.sel,
    adding: () => S.multi,
    full: i => !!S.grid[i],
    /* A square is no use without the pads, so choosing one brings them back. */
    tap: (i, add) => { S.card = false; select(i, add); },
    drag: (list, held) => { S.card = false; S.sel = list; relight(held); computeReport(); render(); },
    hold: () => ({ sel: S.sel.slice(), lit: S.lit, litBy: S.litBy, took: S.took }),
    back: held => { S.sel = held.sel; relight(held); computeReport(); render(); },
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
    return S.solved || (S.pick && !S.mine && S.level >= STEP.WHERE) ? -1 : over;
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
    tapOrHold(pen, () => pressing(pen, () => press(d)), () => pressing(pen, () => { if (S.sel.length) mark(d, true); else press(d); }));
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

  /* A hold highlights, on either pad. With nothing selected the pen has nothing to
     highlight in, so there it lights the digit, as a tap does. In Erase, and while a
     puzzle is being typed in, there is no hold and a long press is a tap.

     A tap does one thing and a hold another, and the hold does its thing while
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
      if (!e.isPrimary || e.button || S.capture || S.pencil === 'erase') return;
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
  const pressed = () => key;
  function pressing(b, fn) { key = b; try { fn(); } finally { key = null; } }

  /* `keep` is for the keyboard, which moves with the arrows and so has no next
     tap to save: the square it wrote in stays selected, and a slip can be typed
     over. */
  function press(d, keep) {
    if (!S.sel.length) { light(S.focus === d ? null : d, 'you'); render(); return; }
    if (!S.capture && S.pencil === 'erase') { erase(); return; }
    if (S.sel.length > 1) {
      S.at = lastSel();
      S.sel = [];
      light(d, 'you');
      computeReport();
      render();
      return;
    }
    enter(d, keep);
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

  P.give({ onMaster, $, isTyping, boardEl, geoEl, S, STEP, NAMES, ADVANCED, MASTER, DRILLS, tierOf, noTally,
        plural, EXPLAIN, LESSON, lessonHref, cells, tintHouses, padPen, padMark, pressed, pressing,
        press, light, live, liveAll, reading, lastSel, isWrong, judge, blank });
})();
