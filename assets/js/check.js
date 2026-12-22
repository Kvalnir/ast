/* check.js — the scratch board. Copy in a handful of squares, name the
   technique you think you are looking at, and be told whether it holds.

   Deliberately NOT a puzzle. There are no givens, no solution, no coach and no
   solver here: the board is a piece of paper for copying part of a grid onto,
   and every answer comes from SudokuTech.audit(), which reasons about nothing
   but the marks and digits you have typed. See the long note above audit() in
   techniques.js for why that is a different question from the trainer's, and
   why the honest answer to it is sometimes "the shape is right, and here is
   the count you still owe". */
(function () {
  'use strict';
  const C = window.SudokuCore, T = window.SudokuTech,
        M = window.SudokuMaster, TIER = window.SudokuTier, Mo = window.SudokuMotion;
  const onMaster = () => !!(M && TIER && TIER.is('master'));
  const $ = id => document.getElementById(id);
  const boardEl = $('board'), geoEl = $('geo');

  const S = {
    notes: [], grid: new Array(81).fill(0), sel: [], at: null, multi: false, erase: false,
    id: null, report: null, focus: null, history: []
  };
  const blank = () => { const a = []; for (let i = 0; i < 81; i++) a.push(new Set()); return a; };
  S.notes = blank();

  /* ---------------- history ---------------- */
  /* Marks and digits, because that is all there is here — no givens, no
     solution. Two hundred steps, as the trainer keeps, and for a sharper
     reason: Clear all is one press away from the pads, and nothing else on
     this page could put those squares back. */
  function snapshot() {
    S.history.push({ notes: S.notes.map(n => [...n]), grid: S.grid.slice() });
    if (S.history.length > 200) S.history.shift();
  }
  function undo() {
    const h = S.history.pop(); if (!h) return;
    S.notes = h.notes.map(a => new Set(a));
    S.grid = h.grid;
    /* The report described the board that has just gone. Same rule as
       stale(): a verdict about a board that no longer exists is the one thing
       this page cannot leave on the screen. */
    S.report = null; S.id = null;
    say('Undone.', '');
    render();
  }

  /* The nine, in the site's order. Names come from the detectors' own table;
     `need` is what to select, and it is here rather than in the audit because
     it is advice for before you press, not a verdict after. */
  const TECHS = [
    ['pointing', 'the two or three spots inside the box'],
    ['claiming', 'the two or three spots on the line'],
    ['naked_pair', 'the two squares'],
    ['naked_triple', 'the three squares'],
    ['hidden_pair', 'the two squares, with all their marks'],
    ['xwing', 'the four corners'],
    ['swordfish', 'every spot in the three lines'],
    ['skyscraper', 'the two spots in each of the two lines'],
    ['xy_wing', 'the hinge and both wings']
  ].map(([id, need]) => [id, T.NAME[id], need]);
  /* What to mark before you press, for the tier above. Longer, because most of
     these are two things joined — a pattern and the link that arms it. */
  const MASTER_TECHS = [
    ['unique_rect', 'all four corners of the rectangle'],
    ['bug', 'nothing — this one needs the whole board'],
    ['finned', 'the four corners and every fin'],
    ['kite', 'the two spots in the row and the two in the column'],
    ['empty_rect', 'the box’s spots, plus both ends of the link'],
    ['colouring', 'every square in the chain'],
    ['w_wing', 'the two matching squares and both ends of the link'],
    ['xy_chain', 'every two-mark square in the chain'],
    ['aic', 'every square the chain runs through']
  ].map(([id, need]) => [id, M ? M.NAME[id] : id, need]);
  const isMasterId = id => MASTER_TECHS.some(t => t[0] === id);

  /* An XY-Wing off the cheat sheet, so the first thing the panel ever says is
     a worked example rather than an empty state. Verified there, and audited
     here by the same code as anything you type. */
  const DEMO = {
    id: 'xy_wing',
    marks: { 42: [1, 5], 60: [1, 9], 52: [5, 9] },
    say: 'An XY-Wing from the cheat sheet, filled in for you. Press the other names to see what a ' +
         '“no” looks like.'
  };
  /* The master demo is a four-square XY-chain, which is the one technique up
     there a fragment can settle outright — so the first thing the panel says
     on this tier is a real yes rather than a list of counts you owe. */
  const DEMO_MASTER = {
    id: 'xy_chain',
    marks: { 0: [1, 2], 4: [2, 3], 40: [3, 4], 44: [4, 1] },
    say: 'An XY-chain through four squares. Press the other names to see them say no, and notice how much at ' +
         'this level comes back as a count only your own grid can settle.'
  };

  /* ---------------- board ---------------- */
  let rules = '';
  for (let k = 1; k < 9; k++) {
    const box = k % 3 === 0 ? ' class="box"' : '';
    rules += '<line' + box + ' x1="' + k + '" y1="0" x2="' + k + '" y2="9"/>' +
             '<line' + box + ' x1="0" y1="' + k + '" x2="9" y2="' + k + '"/>';
  }
  $('gridlines').innerHTML = rules;

  const cells = [], rowEls = C.rowsIn(boardEl);
  for (let i = 0; i < 81; i++) {
    const d = document.createElement('div');
    d.className = 'sq';
    d.id = 'sq' + i;
    d.setAttribute('role', 'gridcell');
    d.dataset.i = i;
    const val = document.createElement('div');
    val.className = 'val';
    val.setAttribute('aria-hidden', 'true');
    d.appendChild(val);
    const nts = document.createElement('div');
    nts.className = 'notes';
    nts.setAttribute('aria-hidden', 'true');
    for (let n = 1; n <= 9; n++) {
      const s = document.createElement('span');
      s.className = 'nt';
      s.textContent = n;
      nts.appendChild(s);
    }
    d.appendChild(nts);
    rowEls[C.rowOf(i)].appendChild(d);
    cells.push({ el: d, val, pencil: nts, notes: [...nts.children] });
  }

  /* `from` is the square the press started on, until the pointer leaves it. A
     mouse moves a pixel or two during a click, and the click has already said
     what happens to that square: picking it up again here would undo a tap that
     was letting go of it. */
  let dragging = false, dragged = false, from = null;
  const canDrag = e => e.pointerType !== 'touch' || S.multi;
  boardEl.addEventListener('pointerdown', e => {
    const sq = e.target.closest('.sq'); if (!sq) return;
    select(+sq.dataset.i, e.shiftKey || e.ctrlKey || e.metaKey);
    if (!canDrag(e)) return;
    dragging = true; dragged = false; from = +sq.dataset.i;
    boardEl.style.touchAction = 'none';
  });
  boardEl.addEventListener('pointermove', e => {
    if (!dragging) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const sq = el && el.closest && el.closest('.sq');
    if (!sq || !boardEl.contains(sq)) return;
    const i = +sq.dataset.i;
    if (i === from) return;
    from = null;
    if (S.sel.indexOf(i) >= 0) return;
    dragged = true;
    S.sel.push(i);
    render();
  });
  const endDrag = () => { dragging = false; boardEl.style.touchAction = ''; };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  boardEl.addEventListener('click', e => {
    if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; }
  }, true);

  function select(i, add) {
    const at = S.sel.indexOf(i);
    if (add || S.multi) {
      if (at >= 0) S.sel.splice(at, 1); else S.sel.push(i);
    } else {
      S.sel = (S.sel.length === 1 && at === 0) ? [] : [i];
    }
    render();
  }

  /* ---------------- writing ---------------- */
  const pad = $('pad'), padPen = $('padPen');
  /* Which key a refusal belongs to: say() shakes it. */
  let key = null;
  function pressing(b, fn) { key = b; try { fn(); } finally { key = null; } }
  for (let d = 1; d <= 9; d++) {
    const add = (into, label, press) => {
      const b = document.createElement('button');
      b.className = 'key'; b.type = 'button'; b.textContent = d;
      b.setAttribute('aria-label', label + ' ' + d);
      b.addEventListener('click', () => pressing(b, () => press(d)));
      into.appendChild(b);
    };
    add(pad, 'Mark', mark);
    add(padPen, 'Digit', pen);
  }

  const seenAt = (i, d) => C.seenAt(S.grid, i, d);
  const openSel = () => S.sel.filter(i => !S.grid[i]);

  /* Nothing selected, so either pad lights the digit rather than writing it —
     the trainer's focus mode, on a board where it answers a slightly
     different question: not "where can a 6 go" but "did I type the 6s I
     meant to". Pressing it again puts it out. */
  function light(d) { S.focus = S.focus === d ? null : d; render(); }

  /* The left pad. Squares with a digit in them are passed over, and so is any
     square that sees the digit already placed: the two together, with pen()
     below, keep a mark on this board from ever arguing with a digit, which is
     what lets the audit trust both. */
  function mark(d) {
    if (!S.sel.length) { light(d); return; }
    const open = openSel();
    if (!open.length) {
      say('There’s already a digit there. Take it out to mark the square.', 'warn');
      return;
    }
    const free = open.filter(i => seenAt(i, d) < 0);
    if (!S.erase && !free.length) {
      say(cannot(open[0], d), 'warn');
      return;
    }
    if (S.erase && !open.some(i => S.notes[i].has(d))) {
      say('No selected square has ' + (String(d) === '8' ? 'an ' : 'a ') + d + ' to erase.', 'warn');
      return;
    }
    snapshot();
    if (S.erase) { open.forEach(i => S.notes[i].delete(d)); }
    else {
      /* One rule for a multi-square press: if every selected square already
         has the digit, the press takes it away; otherwise it puts it in
         everywhere. Toggling each square independently makes a drag across
         four squares produce four different answers. */
      const all = free.every(i => S.notes[i].has(d));
      free.forEach(i => (all ? S.notes[i].delete(d) : S.notes[i].add(d)));
    }
    stale();
    const out = open.find(i => seenAt(i, d) >= 0);
    if (!S.erase && out !== undefined) say(cannot(out, d), 'warn');
    render();
  }

  const cannot = (i, d) => C.cellName(i) + ' sees the ' + d + ' at ' + C.cellName(seenAt(i, d)) +
    ', so it can’t be ' + (String(d) === '8' ? 'an ' : 'a ') + d + '.';

  /* The right pad, and the trainer's pen: one square at a time, the same digit
     again takes it back out, and the marks it rules out go with it. A digit
     that repeats one already in its row, column or box is refused rather than
     drawn, because an audit of an impossible grid answers nothing.

     `keep` is for the keyboard, which moves with the arrows and has no next tap
     to save: the square stays selected, so a slip can be typed over. */
  function pen(d, keep) {
    if (!S.sel.length) { light(d); return; }
    if (S.erase) { takeBack(); return; }
    if (S.sel.length !== 1) {
      say('The pen writes in one square at a time, and ' + S.sel.length + ' are selected. Use the ' +
        'left pad to mark several at once.', 'warn');
      return;
    }
    const i = S.sel[0];
    if (S.grid[i] !== d && seenAt(i, d) >= 0) { say(cannot(i, d), 'warn'); return; }
    snapshot();
    const off = [];
    if (S.grid[i] === d) S.grid[i] = 0;
    else {
      S.grid[i] = d;
      S.notes[i].clear();
      C.PEERS[i].forEach(p => { if (S.notes[p].delete(d)) off.push(p); });
      /* The square is done, so the selection lets go of it. Arrows carry on
         from here. */
      if (!keep) S.sel = [];
      S.at = i;
    }
    stale();
    if (off.length) say('The ' + d + ' came off ' + (off.length === 1 ? C.cellName(off[0]) :
      off.length + ' squares') + ' that can no longer take it.', '');
    render();
  }

  function takeBack() {
    const full = S.sel.filter(i => S.grid[i]);
    if (!full.length) { say('No selected square has a digit to take back.', 'warn'); return; }
    snapshot();
    full.forEach(i => { S.grid[i] = 0; });
    stale();
    render();
  }

  function clearCells() {
    if (!S.sel.length) { say('Nothing selected.', 'warn'); return; }
    if (!S.sel.some(i => S.grid[i] || S.notes[i].size)) { say('Nothing there to clear.', 'warn'); return; }
    snapshot();
    S.sel.forEach(i => { S.notes[i].clear(); S.grid[i] = 0; });
    stale();
    render();
  }

  function clearBoard(demo) {
    /* An empty board has no undo step to spend on being emptied, unless the
       worked example is about to go on it. */
    if (demo === true || S.grid.some(v => v) || S.notes.some(x => x.size)) snapshot();
    S.notes = blank(); S.grid = new Array(81).fill(0); S.sel = []; S.report = null; S.id = null;
    say('');
    render();
  }

  /* A report describes a board. Change the board and it is describing one that
     no longer exists, so it goes — rather than sitting there being quietly
     wrong, which is the one thing this page cannot afford. Anything else on
     the flash line was about an earlier press, and goes too. */
  function stale() {
    say(S.report ? 'Board changed — ask again.' : '');
    S.report = null;
  }

  /* ---------------- asking ---------------- */
  const chips = $('chips');
  function fillChips() {
    chips.innerHTML = '';
    (onMaster() ? MASTER_TECHS : TECHS).forEach(([id, name, need]) => {
      const b = document.createElement('button');
      b.className = 'chip' + (onMaster() ? ' mst' : ''); b.type = 'button'; b.dataset.id = id;
      b.setAttribute('aria-pressed', 'false');
      b.textContent = name;
      b.title = 'Mark ' + need + ', then press this.';
      b.addEventListener('click', () => ask(id));
      chips.appendChild(b);
    });
  }
  fillChips();
  if (TIER) TIER.onChange(() => {
    /* The question changes, so the answer to the old one goes. The marks stay:
       the squares you copied in are the same squares either way. */
    S.report = null; S.id = null;
    fillChips();
    say(onMaster()
      ? 'Master tier. The same board, checked for uniqueness, fins, colouring, wings and chains.'
      : 'Advanced tier. Back to the nine.', '');
    render();
  });

  function ask(id) {
    S.id = id;
    /* A digit is never part of a pattern, so a square holding one drops out of
       what you pointed at rather than failing the whole reading. */
    const of = isMasterId(id) ? M : T;
    S.report = of.audit(S.notes, id, openSel(), S.grid);
    say('');
    render();
  }

  function say(msg, kind) {
    const el = $('flash');
    const fresh = msg && msg !== el.textContent;
    el.textContent = msg || '';
    el.className = 'note flash' + (kind ? ' ' + kind : '');
    if (kind === 'warn') { Mo.play(el, 'refuse'); Mo.play(key, 'refuse'); }
    else if (fresh) Mo.play(el, 'in');
  }

  /* Lets the selection go, and leaves the arrow keys where it was. */
  function drop() {
    if (!S.sel.length) return;
    S.at = S.sel[S.sel.length - 1];
    S.sel = [];
    render();
  }

  /* A press on the page at large lets the selection go — the trainer's rule,
     and the same line: everything that reads or acts on selected squares lives
     in one of the two columns, so a press inside either keeps what you
     gathered. Anywhere else — the masthead, the standfirst, the margins either
     side, the space below — there is nothing a selection could be for.
     pointerdown rather than click, so the squares let go the moment you touch
     down, the same event that picks a square in the first place. */
  document.addEventListener('pointerdown', e => {
    const t = e.target;
    if (t && t.closest && t.closest('.tplay, .tside')) return;
    drop();
  });

  /* ---------------- keyboard ---------------- */
  const isTyping = el => !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' ||
    (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range)$/i.test(el.type)));
  window.addEventListener('keydown', e => {
    if (isTyping(document.activeElement)) return;
    if (e.metaKey || e.ctrlKey) {
      /* Lower-cased: with Caps Lock on it arrives as 'Z'. */
      if (String(e.key).toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      return;
    }
    if (e.altKey) return;
    /* The trainer's keys: a digit is the pen, shift is the marking pad. e.code,
       because shift+5 arrives as '%', and the numpad only while it types. */
    const dig = /^Digit([1-9])$/.exec(e.code || '') || /^([1-9])$/.exec(e.key);
    if (dig) {
      const b = (e.shiftKey ? pad : padPen).children[+dig[1] - 1];
      pressing(b, () => { if (e.shiftKey) mark(+dig[1]); else pen(+dig[1], true); });
      if (!b.dataset.fx) Mo.play(b, 'press');
      e.preventDefault();
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') { clearCells(); e.preventDefault(); return; }
    /* The appearance menu needs the arrows and Escape for itself. */
    if (e.target && e.target.tagName === 'SELECT') return;
    /* One layer per press, the trainer's rule: the squares you picked first,
       then the lit digit, then the mode. Dropping all three at once throws
       away a selection that took a minute to assemble. */
    if (e.key === 'Escape') {
      if (S.sel.length) { drop(); e.preventDefault(); return; }
      if (S.focus !== null) S.focus = null;
      else S.erase = false;
      render(); e.preventDefault(); return;
    }
    const next = C.step(S.sel.length ? S.sel[S.sel.length - 1] : S.at, e.key);
    if (next === null) return;
    e.preventDefault();
    S.sel = [next];
    render();
  });

  /* ---------------- what just changed ----------------
     The trainer's way of doing it, on a smaller board: the redraw compares
     itself with the last one and motion.js plays the difference. A report is a
     whole new reading each time, so one that has just arrived is always read
     out from the start: the pattern and its lines, what goes, then the squares
     that are left for you to check. */
  /* Whether there is a pattern to draw: a yes, or a yes with a count owing. */
  const stands = r => r.verdict === 'yes' || r.verdict === 'maybe';
  let painted = null;
  function changes() {
    const was = painted, list = [];
    painted = { grid: S.grid.slice(), notes: S.notes.map(x => new Set(x)), report: S.report };
    if (!was || Mo.quiet()) return { list, beats: null };
    const put = (el, fx, i) => list.push([el, fx, i]);
    for (let i = 0; i < 81; i++) {
      const d = S.grid[i];
      if (!d || d === was.grid[i]) continue;
      put(cells[i].val, 'place', 0);
      C.PEERS[i].forEach(p => {
        if (was.notes[p].has(d) && !S.notes[p].has(d)) put(cells[p].notes[d - 1], 'wash',
          Math.max(Math.abs(C.rowOf(i) - C.rowOf(p)), Math.abs(C.colOf(i) - C.colOf(p))));
      });
    }
    const r = S.report;
    if (!r || r === was.report) return { list, beats: null };
    const up = stands(r);
    const sc = Mo.score({ id: S.id, cells: r.cells, lines: up ? r.lines : [], kills: r.kills, zone: r.zone }, 0, 4);
    sc.cell.forEach((i, c) => put(cells[c].el, 'wash', i));
    sc.kill.forEach((i, k) => { const [c, d] = k.split(':'); put(cells[+c].notes[d - 1], 'strike', i); });
    return { list, beats: sc.line };
  }

  /* ---------------- render ---------------- */
  function render() {
    const change = changes();
    if (change.list.length) Mo.finish();
    const r = S.report;
    const pat = new Set(r ? r.cells : []);
    const zone = new Set(r ? r.zone : []);
    const killMap = new Map();
    if (r) r.kills.forEach(k => {
      if (!killMap.has(k.cell)) killMap.set(k.cell, new Set());
      killMap.get(k.cell).add(k.digit);
    });
    const rings = new Set(r ? (r.roof || []).concat(r.wings || []) : []);
    const sel = new Set(S.sel);

    /* Same seek mode the trainer has: with a focus digit set, a square that
       cannot hold it steps back, so the digit is found by scanning squares
       rather than by reading every note in them. */
    boardEl.classList.toggle('seek', !!S.focus);

    for (let i = 0; i < 81; i++) {
      const c = cells[i], v = S.grid[i];
      c.el.className = 'sq' +
        (v ? ' user' : '') +
        (S.focus && v === S.focus ? ' hit' : '') +
        (S.focus && v !== S.focus && !S.notes[i].has(S.focus) ? ' cold' : '') +
        (pat.has(i) ? ' pat' : '') +
        (killMap.has(i) ? ' tgt' : '') +
        (zone.has(i) ? ' unit' : '') +
        (rings.has(i) || (r && r.pivot === i) ? ' pivot' : '') +
        (sel.has(i) ? ' sel' : '') +
        (S.sel.length && S.sel[S.sel.length - 1] === i ? ' last' : '');
      c.el.setAttribute('aria-selected', String(sel.has(i)));
      C.relabel(c.el, C.squareLabel(i, v, [...S.notes[i]].sort((a, b) => a - b), [
        pat.has(i) && r && stands(r) ? 'in the pattern' : '',
        killMap.has(i) ? 'loses ' + [...killMap.get(i)].sort((a, b) => a - b).join(' and ') : ''
      ].filter(Boolean).join(', ')));
      c.val.textContent = v || '';
      c.val.style.display = v ? '' : 'none';
      c.notes.forEach((sp, k) => {
        const d = k + 1;
        const on = S.notes[i].has(d);
        sp.className = 'nt' + (on ? ' on' : '') +
          (on && S.focus === d ? ' lit' : '') +
          (on && r && pat.has(i) && r.digits.indexOf(d) >= 0 ? ' patd' : '') +
          (on && killMap.has(i) && killMap.get(i).has(d) ? ' dead' : '');
      });
    }

    /* Which square a screen reader is on while the board has the focus. */
    const cur = S.sel.length ? S.sel[S.sel.length - 1] : S.at;
    if (cur === null) boardEl.removeAttribute('aria-activedescendant');
    else boardEl.setAttribute('aria-activedescendant', 'sq' + cur);

    /* geometry overlay — drawn by core.js, which the trainer shares */
    C.drawGeo(geoEl, r && stands(r) ? r.lines : null, change.beats);
    change.list.forEach(([el, fx, i]) => Mo.play(el, fx, i));

    /* pads: a marking key reports whether the selection already carries it —
       and with nothing selected both pads sink a shade, because a press then
       lights a digit rather than writing one. In Erase the pen pad dims when
       there is no digit for it to take back. All three are the trainer's. */
    const one = S.sel.length === 1 ? S.sel[0] : null;
    const focusing = !S.sel.length;
    const open = openSel();
    const noDigit = S.erase && !focusing && open.length === S.sel.length;
    [...pad.children].forEach((b, k) => {
      b.classList.toggle('noted', open.length > 0 && open.every(i => S.notes[i].has(k + 1)));
    });
    [...padPen.children].forEach(b => b.classList.toggle('done', noDigit));
    [pad, padPen].forEach(p => {
      p.classList.toggle('focusmode', focusing);
      p.classList.toggle('rubmode', S.erase);
      [...p.children].forEach((b, k) => b.classList.toggle('focused', focusing && S.focus === k + 1));
    });
    /* The captions say what each pad is doing, not what it usually does. */
    $('capMark').textContent = S.erase ? 'Erase' : 'Marks';
    $('capPen').textContent = S.erase ? 'Erase' : 'Pen';
    $('bErase').setAttribute('aria-pressed', String(S.erase));
    $('bMulti').setAttribute('aria-pressed', String(S.multi));
    $('bClear').disabled = !S.sel.length;
    $('bUndo').disabled = !S.history.length;

    const n = countMarked(), g = S.grid.filter(v => v).length;
    $('mCount').textContent = [
      n ? n + ' square' + (n === 1 ? '' : 's') + ' marked' : '',
      g ? g + ' digit' + (g === 1 ? '' : 's') : ''
    ].filter(Boolean).join(' · ') || 'empty board';
    $('mSel').textContent = open.length
      ? 'checking the ' + open.length + ' selected'
      : 'checking every marked square';
    $('padHint').textContent = focusing
      ? (S.multi ? 'Select multiple is on — tap squares to add them'
                 : 'Tap a square, or a number to light it')
      : S.erase
        ? 'Left pad removes a mark, right pad a digit'
        : one !== null
          ? 'Left pad marks, right pad writes the digit'
          : S.sel.length + ' squares — the left pad marks all of them at once';

    [...chips.children].forEach(b => {
      b.setAttribute('aria-pressed', String(S.id === b.dataset.id));
    });
    renderReport();
  }

  function countMarked() {
    let n = 0;
    for (let i = 0; i < 81; i++) if (S.notes[i].size) n++;
    return n;
  }

  const ICON = { ok: '✓', bad: '✗', assume: '?' };

  function renderReport() {
    const out = $('report'), r = S.report;
    if (!r) {
      Mo.write(out, '<p class="none">Nothing named yet. Press a technique above, or ' +
        '<b>Show me one</b> under the board for a worked example.</p>');
      return;
    }
    const p = [];
    /* Mid-sentence, so the name loses its capital, unless it is spelled with
       one wherever it appears (X-Wing, BUG+1, W-Wing, AIC, 2-string kite). The
       article goes by sound: an X-Wing, an AIC, but a unique rectangle, a
       W-Wing; and claiming and colouring take none. */
    const name = /^[A-Z0-9][^a-z]/.test(r.name) ? r.name : r.name.charAt(0).toLowerCase() + r.name.slice(1);
    const article = /^(claiming|simple colouring)$/.test(name) ? '' : /^[aeiox]/i.test(name) ? 'an ' : 'a ';
    let head;
    if (r.verdict === 'none') {
      Mo.write(out, '<p class="verdict">' + r.head + '</p><p class="rnote">' +
        r.conditions.map(c => c.text).concat(r.note || []).join(' ') + '</p>', '.verdict');
      return;
    }
    if (r.verdict === 'yes') head = 'Yes, that’s ' + article + name + '.';
    else if (r.verdict === 'no') head = 'No, that’s not ' + article + name + '.';
    else head = 'Everything your marks can show checks out. What’s left is a count only your own grid can settle.';
    p.push('<p class="verdict ' + r.verdict + '">' + head + '</p>');

    /* Two children exactly, glyph then sentence: the list is a two-column grid,
       so a bare text node would become a third item and wrap under the tick. */
    p.push('<ul class="conds">' + r.conditions.map(c =>
      '<li class="' + c.state + '"><span aria-hidden="true">' + ICON[c.state] + '</span>' +
      '<span><span class="sr">' + (c.state === 'ok' ? 'checks out' : c.state === 'bad' ? 'fails' :
        'not settled here') + ': </span>' + c.text + '</span></li>').join('') + '</ul>');

    if (stands(r)) {
      const bits = [];
      if (r.zoneText) bits.push(r.zoneText);
      if (r.kills.length) bits.push('Of the squares you’ve marked, <b>' +
        r.kills.map(k => k.digit + ' goes from ' + C.cellName(k.cell)).join(', ') + '</b>.');
      if (r.zone.length) bits.push((r.kills.length ? 'The other <b>' : 'All <b>') + r.zone.length +
        ' square' + (r.zone.length === 1 ? '' : 's') + '</b> in that area ' +
        (r.zone.length === 1 ? 'is' : 'are') + ' blank here. ' + (r.zone.length === 1 ? 'It’s' : 'They’re') +
        ' lit on the board: check ' + (r.zone.length === 1 ? 'it' : 'them') + ' on the real grid.');
      else if (!r.kills.length) bits.push('Nothing you’ve marked loses anything. That doesn’t ' +
        'make the pattern wrong, but it means it’s no use in this position, which is worth ' +
        'knowing before you spend another minute on it.');
      p.push('<p class="lands">' + bits.join(' ') + '</p>');
    }
    if (r.note) p.push('<p class="rnote">' + r.note + '</p>');
    /* The conditions tick in one at a time, the way you would go down the
       list yourself. */
    if (Mo.write(out, p.join(''), '.verdict')) {
      out.querySelectorAll('.conds li, .lands, .rnote').forEach((x, k) => Mo.play(x, 'in', 3 + k * 3));
    }
  }

  /* ---------------- buttons ---------------- */
  $('bUndo').addEventListener('click', undo);
  $('bErase').addEventListener('click', () => { S.erase = !S.erase; render(); });
  /* Turning multi off drops the selection, as on the trainer. The squares you
     gathered were gathered for a reason, and the next tap in single mode would
     replace the lot of them anyway — leaving them selected only makes the
     first tap after the switch behave differently from every tap after that. */
  $('bMulti').addEventListener('click', () => {
    S.multi = !S.multi;
    if (!S.multi) S.sel = [];
    render();
  });
  $('bClear').addEventListener('click', clearCells);
  $('bWipe').addEventListener('click', clearBoard);
  $('bDemo').addEventListener('click', () => {
    const demo = onMaster() ? DEMO_MASTER : DEMO;
    clearBoard(true);
    Object.keys(demo.marks).forEach(k => demo.marks[k].forEach(d => S.notes[+k].add(d)));
    ask(demo.id);
    say(demo.say, '');
  });

  render();
})();
