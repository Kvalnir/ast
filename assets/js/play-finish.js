/* play-finish.js — The Play page, part 6 of 11: the clock, keeping the screen on, and what happens
   when the last digit goes in: the print, and looking back over the game. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const Pr = window.SudokuPrints, C = window.SudokuCore, I = window.SudokuImport,
        M = window.SudokuMaster, Mo = window.SudokuMotion, Ga = window.SudokuGame,
        Re = window.SudokuReplay, Ke = window.SudokuKeep;
  const { onMaster, $, boardEl, S, STEP, NAMES, tierOf, noTally, plural, reading, judge, blank, allFindings, trusted,
        recompute, article, more, flash, computeReport, techs, known, savePosition, POSITION,
        stopLooking, listed, needs, needsLine } = P.before;
  const { syncSoon, giveFile, dayName, shortDay, pick, renderRecord, onSheet, renderPlay, drawStill, render } = P.later;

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
    Mo.show($('cover'), on);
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
      hints: S.tally.hints, checks: S.tally.checks, applied: S.tally.applied, slips: S.tally.slips, begun: S.tally.begun, log: S.log,
      needs: techs(S.puzzle)
    }) : null;
    if (S.result) {
      Ke.drop('g', S.puzzle.p);
      syncSoon();
      /* Installed, it is worth asking the browser to hold on to all this. In a
         tab the question can come up as a prompt, so there it waits until you
         save a copy yourself. */
      if (window.matchMedia('(display-mode: standalone)').matches) Ke.hold();
      if (!S.result.again && !S.tally.applied) Ga.helped('alone', techs(S.puzzle).filter(id => !S.helped.includes(id)));
      readRests(2600);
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
    const deck = $('deck'), had = deck.classList.contains('done');
    if (!deck.classList.toggle('done', on || !!S.replay) && had) Mo.play(deck.querySelector('.pads'), 'in');
    if ($('finish').hidden !== on) return;     // drawn once, when it comes in
    $('finish').hidden = !on;
    $('bDigits').hidden = !on;
    if (!on) { Mo.show($('turned'), false); return; }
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
  function turnOver(on = bare, d) {
    bare = !on;
    $('bDigits').setAttribute('aria-pressed', String(bare));
    if (!on || !d) { Mo.show($('turned'), on); return; }
    $('turned').hidden = false;
    const [under, shapes] = $('turned').querySelectorAll('g'), whole = $('turned').querySelector('.whole');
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
  let printed = '', inked = ['', 0];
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
    /* What has just gone in grows into the row, as its shape will into the print. */
    const [of, had] = inked, n = d.order.length;
    inked = [off ? '' : S.puzzle.p, n];
    if (of === inked[0] && n > had) for (let k = had; k < n; k++) Mo.play($('mBar').firstChild.children[k], 'ink', (k - had) * Math.min(4, 24 / (n - had)));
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
    const r = S.replay = { game: g, log, boards: Re.boards(g.p, log), at: 0, stop: null, stops: [], timer: null, before, sol: C.parse(p.s) };
    S.puzzle = p;
    if (g.daily) p.daily = g.daily;
    S.given = C.parse(p.p).map(v => v > 0);
    S.sol = r.sol;
    S.quiz = null; S.hint = null; S.drill = false; S.result = null; S.told = true;
    S.history = []; S.future = []; S.focus = null; S.sel = []; S.mark = [];
    S.tally = Object.assign(noTally(), { hints: g.hints, checks: g.checks, applied: g.applied, slips: g.slips });
    S.log = S.seen = null;
    S.inspect = false; S.report = null;
    r.stops = longest(r);
    const el = $('replay');
    Mo.show(el, true);
    $('rMove').max = log.length - 1;
    $('rTicks').innerHTML = r.stops.map(x => '<i style="left:' + (x.at / Math.max(1, log.length - 1) * 100).toFixed(1) + '%"></i>').join('');
    $('rStopsBox').hidden = !r.stops.length;
    $('rStops').replaceChildren(...r.stops.map(x => pick(x.name, x.about, Ga.clock(x.secs * 1000), () => { play(false); showMove(x.at, x); })));
    flash('');
    drawStill();
    showMove(0);
    Mo.toTop();
    $('rMove').focus({ preventScroll: true });
  }
  function stopReplay() {
    const r = S.replay;
    if (!r) return;
    clearTimeout(r.timer);
    S.replay = null;
    Mo.show($('replay'), false);
    POSITION.forEach(k => { S[k] = r.before[k]; });
    judge();   // Autocheck may have been switched since
    S.sel = [];
    drawStill();   // put back, not played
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
      const wrong = b.grid.findIndex((v, i) => v && v !== r.sol[i]);
      if (wrong >= 0) return Object.assign(x, { id: 'wrong_digit', name: 'A wrong digit', about: when + ', ' + b.grid[wrong] + ' was in ' + C.cellName(wrong), say: 'There was a wrong digit on the board: ' + b.grid[wrong] + ' in ' + C.cellName(wrong) + '.' });
      const lost = b.own ? -1 : b.grid.findIndex((v, i) => !v && live[i].size && !live[i].has(r.sol[i]));
      if (lost >= 0) return Object.assign(x, { id: 'lost_note', name: 'A lost note', about: when + ', in ' + C.cellName(lost), say: 'The true digit had been taken off ' + C.cellName(lost) + '.' });
      const f = allFindings(b.grid, b.own ? null : live, onMaster() || r.game.level === 'master')[0];
      return Object.assign(x, f
        ? { find: f, id: f.id, name: NAMES[f.id], about: when + ', in ' + f.region, say: 'There was ' + article(NAMES[f.id]) + NAMES[f.id] + ' to find, in ' + f.region + '.' }
        : { id: 'nothing', name: 'Nothing simple', about: when, say: 'The coach had nothing for this board either.' });
    });
  }
  /* The same for the record, which adds them up over all your games: past.js. The coach has to read three
     boards for it, so it is left until the finish has been seen, and then a game at a time. The first time
     round there may be twenty. */
  let resting = null, lastRead = null;
  function readRests(wait) {
    clearTimeout(resting);
    resting = setTimeout(() => {
      const g = Ga.unread();
      /* The same one again is a browser with no room to write it down. */
      if (!g || (lastRead && lastRead.p === g.p && lastRead.at === g.at)) { if (lastRead) renderRecord(); lastRead = null; return; }
      lastRead = g;
      const log = Re.tidy(g.log), sol = log && C.solve(C.parse(g.p), 1)[0];
      Ga.stopped(g, sol ? longest({ game: g, log, boards: Re.boards(g.p, log), sol }) : []);
      readRests(120);
    }, wait);
  }

  function showMove(k, stop) {
    const r = S.replay, b = boardAt(r, k);
    r.at = k; r.stop = stop || null;
    S.grid = b.grid.slice(); S.notes = b.notes; S.off = b.off; S.hi = blank(); S.own = b.own;
    S.wrong = S.grid.map((v, i) => v > 0 && v !== S.sol[i]);
    S.noteCheck = null; S.focus = null; S.mine = S.took = false;
    S.trail = k ? r.log[k].slice(2).map(Re.read).filter(x => x.kind === Re.WRITE).map(x => x.i) : [];
    S.solved = S.grid.every((v, i) => v && v === S.sol[i]);
    S.findings = trusted(S.grid, reading(), onMaster() || r.game.level === 'master').moves;
    const f = stop && stop.find;
    S.pick = f ? S.findings.find(x => x.id === f.id && x.cells.join() === f.cells.join() && x.digits.join() === f.digits.join()) || null : null;
    S.level = S.pick ? STEP.GOES : 0;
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

  P.give({ CK, settle, wake, paintClock, stayAwake, beat, pause, finish, took, renderFinish, turnOver,
        sharePrint, saveWall, renderPrint, lookBack, readRests, stopReplay, showMove, go, play, replayKey });
})();
