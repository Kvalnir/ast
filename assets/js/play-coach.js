/* play-coach.js — The Play page, part 3 of 10: what the coach can see on this board, the hints a
   step at a time, and checking your notes against the answer. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const Sg = window.SudokuSigns, C = window.SudokuCore, T = window.SudokuTech, I = window.SudokuImport,
        M = window.SudokuMaster, Mo = window.SudokuMotion, Ga = window.SudokuGame,
        Re = window.SudokuReplay, Fo = window.SudokuFollow;
  const { onMaster, $, cells, S, STEP, NAMES, ADVANCED, MASTER, plural, EXPLAIN, lessonHref, pressed, liveAll,
        reading, blank, snapshot, astray, wrongDigits, takeOut, houseOf, autoclear, clears,
        bury } = P.before;
  const { savePosition, listed, settle, pause, finish, showMove, renderRecord, render, captureRefresh } = P.later;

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

  /* The board with what is wrong on it put right, or null when nothing is. The wrong
     digits come out, and what each could have taken off the squares round it goes back,
     with the true digit of every square whose notes have lost it. */
  function mended(grid, notes) {
    const bad = grid.map((v, i) => i).filter(i => grid[i] && grid[i] !== S.sol[i]);
    if (!bad.length && !(notes && notes.some((s, i) => !grid[i] && !s.has(S.sol[i])))) return null;
    const g = grid.map((v, i) => (bad.includes(i) ? 0 : v)), base = C.baseCandidates(g);
    return { grid: g, notes: notes && notes.map((s, i) => g[i] || !s.size ? base[i]
      : new Set([...s, S.sol[i], ...bad.filter(j => C.PEERS[i].has(j) && base[i].has(grid[j])).map(j => grid[j])])) };
  }
  const saying = f => [f.id, f.cells, f.digits, (f.elims || f.kills).map(e => e.cell + ':' + e.digit).sort(),
    f.placement ? f.placement.cell + '=' + f.placement.digit : ''].join('|');

  /* What the coach will stand behind. It reads the board as you have it, and a wrong
     digit or a lost note makes patterns that aren't there. So on a board with one it looks
     twice, at yours and at the same one put right, and offers only what is on both. How many
     that leaves out is `held`. That something is wrong it keeps to itself until you ask it
     for a hint, or there is nothing else to say: see renderCoach(). */
  function trusted(grid, notes, master) {
    const all = allFindings(grid, notes, master), right = mended(grid, notes);
    if (!right) return { moves: all, held: 0, slip: false };
    /* A square with everything crossed off is read as if nothing were, so what is found there can be
       something you have done already. */
    const still = e => !notes || notes[e.cell].has(e.digit);
    const sound = new Set(allFindings(right.grid, right.notes, master).map(saying));
    const moves = all.filter(f => sound.has(saying(f)));
    return { moves: moves.filter(f => f.placement || f.elims.some(still)).map(f => (f.elims.every(still) ? f : Object.assign({}, f, { elims: f.elims.filter(still) }))),
      held: all.length - moves.length, slip: true };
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
  function lookAgain(did, before) {
    const seen = S.wrong.some(Boolean) ? { moves: [], held: 0, slip: true } : trusted(S.grid, reading(), onMaster());
    S.findings = seen.moves; S.held = seen.held; S.slip = seen.slip;
    if (S.hint) { follow(did, before); return; }
    if (!S.pick) return;
    const still = S.findings.find(f => f.id === S.pick.id &&
      f.cells.join() === S.pick.cells.join() && f.digits.join() === S.pick.digits.join());
    if (still) S.pick = still; else { S.pick = null; S.level = 0; }
  }

  /* The hint in hand, after a move. It is on the board for as long as it has something to take off, even
     when the coach would no longer find it: half of a unique rectangle isn't one, and crossing off the
     wrong thing can spoil the pattern you were asking about. When it is over the board is yours again and
     the words stay, at why it works, with Coach to look back at what it was. */
  function follow(did, before) {
    const was = S.hint, h = S.hint = Fo.judge(was, { grid: S.grid, live: liveAll(), own: S.own }, did, before || []);
    S.pick = null; S.level = 0;
    if (!h || h.end === 'moved') { S.mine = false; return; }
    if (h.end) {
      if (!was.end) { S.hint = Object.assign({}, h, { level: STEP.WHY, up: true }); S.mine = true; S.card = false; }
      S.pick = h.f; S.level = S.hint.level;
      return;
    }
    if (was.end) S.mine = false;
    if (h.up && !S.wrong.some(Boolean) && (h.f.placement || !h.f.cells.some(i => S.grid[i]))) { S.pick = inHand(h); S.level = h.level; }
  }
  const inHand = h => S.findings.find(f => Fo.same(f, h.f)) || (h.f.placement ? h.f : Object.assign({}, h.f, { elims: h.left }));

  function recompute() {
    const did = S.did;
    S.did = null;
    if (S.capture) { captureRefresh(); return; }
    if (S.replay) { showMove(S.replay.at); return; }
    const before = S.findings;
    writeDown();
    /* A move after round ten is somebody playing the board on. */
    if (S.quiz && S.quiz.done) S.quiz = null;
    if (S.paused) pause(false);
    flash('');
    lookAgain(did, before);
    const done = S.grid.every((v, i) => v && v === S.sol[i]);
    if (done && S.hint) dropHint();
    if (done && !S.solved) finish();
    S.solved = done;
    computeReport();
    render();
    savePosition();
    /* What was crossed off by mistake says so itself, and so does the button under the board. */
    const told = did && Fo.brief(S.hint), no = !!told && told.tone === 'no';
    if (told) Mo.play($('bHint'), no ? 'refuse' : 'place');
    if (no) S.hint.said.miss.map(Fo.uncode).forEach(e => Mo.play(S.grid[e.cell] ? cells[e.cell].val : cells[e.cell].notes[e.digit - 1], 'refuse'));
  }
  const dropHint = () => { S.hint = S.pick = null; S.level = 0; S.mine = false; };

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

  /* The coach has just named one for you. Once a puzzle, however many steps you
     take, and not in Name it, which keeps its own score. */
  function coached(f) {
    if (!f || S.quiz || S.replay || !lessonHref(f.id) || S.helped.includes(f.id)) return;
    S.helped = S.helped.concat(f.id);
    Ga.helped('asked', [f.id]);
    renderRecord();
  }

  /* ---------------- a hint, a step at a time ----------------
     How far each one has been opened is kept with the puzzle, by its squares and digits, so that
     a step is counted once: going back to look again is free, and so is coming back to the hint
     after clearing it. A move of one square lies no particular way, so it has no Pattern step. */
  const stepsOf = f => Object.values(STEP).filter(s => s !== STEP.PATTERN || f.cells.length > 1);
  const opened = f => S.tally.opened[Fo.key(f)] || 0;
  function showStep(f, to) {
    const had = S.hint && Fo.same(S.hint.f, f) ? S.hint : null;
    /* One that is done has nothing left to give away. */
    if (!S.replay && !(had && had.end) && to > opened(f)) {
      S.tally.opened[Fo.key(f)] = to;
      S.tally.hints++;
    }
    if (!S.replay) S.hint = had ? Object.assign({}, had, { level: to, up: true, quiet: false }, had.end ? {} : { said: null }) : Fo.begin(f, to, S.own);
    S.pick = f; S.level = to;
    S.mine = S.took = false;
    coached(f);
    flash('');
    render();
    savePosition();
  }

  /* With no room beside the board the words were a long scroll below it, so you could read a
     hint or look at it. There they come up in the pads' place, and where they would run off
     the foot of the screen the board goes up under the bar first. The pads need a selection
     and the coach doesn't, so it lets go of it. */
  const wide = window.matchMedia('(min-width:1040px)');
  wide.addEventListener('change', () => render());
  const cardFits = () => !wide.matches && !S.capture && !S.solved && !S.replay && !S.quiz && !S.inspect;
  const cardUp = () => S.card && !S.sel.length && cardFits();
  function openCard() {
    if (cardUp() || !cardFits()) return;
    S.card = true;
    if (S.sel.length) { S.at = S.sel[S.sel.length - 1]; S.sel = []; computeReport(); }
    render();
    const y = window.scrollY, bar = $('tmeta').closest('.trainer').querySelector('.sitebar').offsetHeight;
    const top = $('boardwrap').getBoundingClientRect().top + y - bar - 6, room = window.innerHeight - $('deck').getBoundingClientRect().top;
    if (y > top || room < 400) Mo.toTop(Math.max(0, top));
  }
  function closeCard() { S.card = false; render(); }
  function clearHint() {
    /* Cleared, it is off the screen and not off your mind: finish it and it still says so. */
    if (S.hint) S.hint = S.hint.end ? null : Object.assign({}, S.hint, { up: false, quiet: true, said: null });
    S.pick = null; S.level = 0; S.card = false; S.mine = false;
    flash('');
    render();
    savePosition();
  }
  /* The one kept with the puzzle. The pattern has to be there still, and what it had taken off already
     goes back on its list. It comes back in hand and not on the screen. */
  function takeUp(v) {
    const f = v && S.findings.find(x => Fo.key(x) === v.k && (x.placement || x.elims.every(e => v.takes.includes(Fo.code(e)))));
    if (!f) return;
    const has = new Set(f.elims.map(Fo.code)), more = f.placement ? [] : v.takes.filter(n => !has.has(n)).map(Fo.uncode).filter(e => S.sol[e.cell] !== e.digit);
    S.hint = Object.assign(Fo.begin(Object.assign({}, f, { elims: f.elims.concat(more) }), v.level, S.own), { up: false, quiet: v.quiet });
    lookAgain();
    render();
  }
  /* The coach's drawing over your board, and your board without it, to go between while a hint
     is up. There is nothing to choose before the coach has drawn something. */
  const drawnOn = () => !!S.pick && !S.capture && !S.solved && !S.replay &&
    (S.level >= STEP.SQUARES || (S.level === STEP.WHERE && !!S.pick.units && S.pick.units.length > 0));
  function showMine(on) { S.mine = on; S.took = false; render(); }

  function more() {
    if (!(S.findings.length || (S.hint && S.hint.end)) || (S.quiz && !S.quiz.answered)) return;
    /* After round ten the board is an ordinary one again, and the coach's. */
    if (S.quiz && S.quiz.done) S.quiz = null;
    /* On to the next, when this one is done. */
    if (S.hint && S.hint.end) dropHint();
    const h = S.hint, f = S.pick || (h && !h.quiet && inHand(h)) || chooseDefault();
    if (!f) { render(); return; }
    openCard();
    showStep(f, stepsOf(f).find(s => s > (S.pick ? S.level : 0)) || S.level);
  }

  function applyPick() {
    const f = S.pick; if (!f || S.replay || (S.hint && S.hint.end)) return;
    let amiss = '';
    snapshot();
    if (f.placement) {
      const { cell, digit } = f.placement;
      S.trail = [cell];
      C.cover(S, cell, digit, S.autoRemove);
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
    if (clears()) {
      autoclear(houseOf(f.placement ? [f.placement.cell] : f.elims.map(e => e.cell)));
    }
    S.pick = null; S.level = 0; S.noteCheck = null; S.card = false;
    S.tally.applied++;
    S.by = 1;
    S.did = { coach: true };
    recompute();
    if (amiss) flash(amiss);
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
    if (kind === 'warn') { Mo.play(n, 'refuse'); Mo.play(pressed(), 'refuse'); }
    else if (fresh) Mo.play(n, 'in');
  }

  /* ---------------- inspect ----------------
     The coach hands its answer a step at a time, a press each. This asks the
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
    const right = S.report && mended(S.grid, reading());
    if (!right) return;
    /* As with the coach's own: what is only there because of something wrong is not a move. The
       tier above has no tests in verify(), and what it shows of that is what the coach has already. */
    const sound = new Set(T.verify(right.grid, right.notes, S.sel, []).shapes.map(saying));
    S.report.shapes.forEach(sh => { sh.shaky = !!T.NAME[sh.id] && !sound.has(saying(sh)); });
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

  P.give({ allFindings, trusted, lookAgain, recompute, groups, chooseDefault, article, setChips, defLine,
        coached, stepsOf, opened, showStep, cardFits, cardUp, openCard, closeCard, clearHint, dropHint, takeUp, drawnOn, showMine, more, applyPick, checkNotes, needsFix, fixBoard, flash, setInspect, computeReport,
        moves, clearBasics });
})();
