/* play-record.js — The Play page, part 7 of 11: the file with everything in it, the record beside the
   board, and the list New game opens. What is kept and how is game.js and keep.js. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const Pr = window.SudokuPrints, Da = window.SudokuDays, Pa = window.SudokuPast, C = window.SudokuCore,
        M = window.SudokuMaster, Mo = window.SudokuMotion, Ga = window.SudokuGame, Ke = window.SudokuKeep,
        Sy = window.SudokuSync;
  const { onMaster, $, S, NAMES, MASTER, tierOf, plural, lessonHref, article, known, startDrill,
        putOn, savePosition, shelf, shelve, others, setAside, showShelf, takeBack, resume, begin,
        standing, started, endGame, waitingFor, stopLooking, deal, upNow, playToday, WANT_IDS, want, listed,
        fillNeeds, makeOne, needsLine, settle, paintClock, lookBack, stopReplay } = P.before;
  const { renderSaved, syncSoon } = P.later;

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
    putOn(got.likes);
    showShelf();
    renderSaved();
    renderRecord();
    renderPlay();
    if (!got.here) return;
    if (S.quiz) { setAside(got.here); showShelf(); return; }
    stopReplay();
    resume(got.here);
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
     what is at the end of it, with a tick if there is nothing left to do there. */
  function pick(name, about, end, go, opts) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'game';
    const part = (tag, text) => { const e = document.createElement(tag); e.textContent = text; b.appendChild(e); };
    if (opts && opts.level) { part('i', ''); b.firstChild.className = 'dab'; b.firstChild.dataset.mat = opts.level; }
    part('b', name); part('span', about); part('em', end);
    if (opts && opts.tick) b.lastChild.insertAdjacentHTML('afterbegin', '<i class="ic ic-settled" aria-hidden="true"></i>');
    b.disabled = !!(opts && opts.off);
    if (opts && opts.on) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', go);
    return b;
  }
  /* A pattern, with its lesson and a way to practise it: a puzzle made to need it, or where that can't
     be asked for, a drill. What has no lesson is a line that does nothing. */
  function patternRow(id, name, about) {
    const row = document.createElement('div'), to = lessonHref(id), a = document.createElement(to ? 'a' : 'div');
    row.className = 'gamerow';
    a.className = 'game';
    a.innerHTML = '<b>' + name + '</b><span>' + about + '</span>' + (to ? '<em>Lesson</em>' : '');
    row.append(a);
    if (!to) { row.classList.add('plain'); return row; }
    a.href = to;
    const made = WANT_IDS().includes(id), b = document.createElement('button');
    b.type = 'button';
    b.className = 'rowdo';
    b.textContent = made ? 'Play one' : 'Drill';
    b.setAttribute('aria-label', (made ? 'Play a puzzle that needs ' : 'Drill ') + article(name) + name);
    b.disabled = S.capture;
    b.addEventListener('click', () => { if (made) makeFor(id); else startDrill(id); });
    row.append(b);
    return row;
  }
  const inTier = id => onMaster() || !MASTER.includes(id);
  /* What you have needed help with lately, the most first, and what you did once and don't now. */
  function renderHelp(r) {
    const list = Ga.weak(r).filter(x => lessonHref(x.id) && inTier(x.id)).slice(0, 5);
    $('rHelpBox').hidden = !list.length;
    $('rHelp').replaceChildren(...list.map(x => patternRow(x.id, NAMES[x.id], [
      !x.of ? '' : x.of === 1 ? 'With help, the last time' : x.help ? 'With help ' + x.help + ' of the last ' + x.of + ' times' : 'Without help the last ' + x.of + ' times',
      x.n ? x.right + ' of the last ' + x.n + ' right in Practise' : ''].filter(Boolean).join('; '))));
    const has = Ga.got(r).map(x => x.id), got = Object.keys(NAMES).filter(id => has.includes(id) && lessonHref(id) && inTier(id));
    $('rGotBox').hidden = !got.length;
    $('rGot').innerHTML = listed(got.map(id => '<a href="' + lessonHref(id) + '">' + NAMES[id] + '</a>')) +
      (got.length === 1 ? ': found' : ': each found') + ' without help the last ' + Ga.GOT + ' times or more.';
  }

  /* ---------------- what the games say together ----------------
     past.js reads them, and says nothing until there are enough. */
  const STOPPED = { wrong_digit: 'A wrong digit', lost_note: 'A note crossed off by mistake', nothing: 'Nothing the coach could see' };
  let every = [], rows = 0, drawn = '';
  const PAGE = 30;
  function renderPast(r) {
    every = Pa.games(r);
    const forms = Ga.LEVELS.map(l => Pa.form(every, l.id)).filter(Boolean), slow = Pa.slow(every);
    /* Only when it has changed, or whoever is going along the columns loses their place. */
    const now = JSON.stringify(forms);
    if (now !== drawn) { drawn = now; $('rForm').replaceChildren(...forms.map(f => Pa.chart(f, Ga.nameOf(f.level)))); }
    $('rForm').hidden = !forms.length;
    $('rFormSay').textContent = forms.length ? 'A column is a game: solid with no hints, open with some.'
      : 'Once you\u2019ve finished ' + Pa.ENOUGH + ' at one level, this shows how your times are going.';
    $('rSlowBox').hidden = !(slow && slow.list.length);
    if (slow) {
      $('rSlow').replaceChildren(...slow.list.map(x => patternRow(x.id, STOPPED[x.id] || NAMES[x.id] || x.id, plural(x.n, 'stop') + ', ' + Ga.clock(x.ms) + ' each')));
      $('rSlowSay').textContent = 'What there was to find when you stopped for longest, in your last ' + slow.games + ' games.';
    }
    if ($('rEvery').open) renderEvery(Math.max(rows, PAGE)); else { $('rAll').replaceChildren(); rows = 0; }
  }
  /* Drawn when it is opened, thirty at a time. */
  function renderEvery(n) {
    $('rAll').replaceChildren(...Pa.list(every, 0, n));
    rows = Math.min(n, every.length);
    $('rAllMore').hidden = rows >= every.length;
  }
  function makeFor(id) {
    if (S.capture) return;
    /* The button under it stops a search as well as starting one. */
    stopLooking();
    want.clear();
    want.add(id);
    openSheet();
    Mo.open($('maker'), true);
    makeOne();
    Mo.toSee($('kResult'));
  }

  function renderRecord() {
    const r = Ga.record(), n = Ga.LEVELS.reduce((t, l) => t + r.levels[l.id].n, 0);
    renderHelp(r);
    $('bClearRecord').hidden = !n && !Object.keys(r.help).length && !Object.keys(r.seen).length;
    $('rCount').hidden = $('rSome').hidden = $('rMore').hidden = !n;
    $('rNone').hidden = !!n;
    if (!n) return;
    $('rCount').textContent = n + ' solved';
    $('rRows').innerHTML = Ga.LEVELS.map(l => {
      const x = r.levels[l.id], time = v => (v ? Ga.clock(v) : '\u2013');
      return '<tr><th scope="row">' + l.name + '</th><td>' + x.n + '</td><td>' + x.clean + '</td><td>' +
        time(x.timed && x.ms / x.timed) + '</td><td>' + time(x.best) + '</td></tr>';
    }).join('');
    /* Solved, and dashes where the times go: that looked like a fault. What counts is `fair` in game.js. */
    const none = Ga.LEVELS.filter(l => r.levels[l.id].n && !r.levels[l.id].timed).map(l => l.name);
    $('rNoTime').hidden = !none.length;
    $('rNoTime').textContent = none.length ? 'No time yet for ' + listed(none) + '. A time counts when you start a puzzle from the beginning, ' +
      'haven\u2019t finished it before, and play every move yourself. Hints are fine.' : '';
    const run = Ga.run(r), days = new Set(r.days.concat(Object.keys(r.prints))).size;
    $('rDaily').textContent = days
      ? plural(days, 'day') + ' done' + (run.best ? ', ' + (run.now || 'none') + ' in a row now, ' + run.best + ' at best.' : '.')
      : 'None of these yet. There is a new one every day, and any you miss are still there to go back to.';
    renderPast(r);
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
  let sure = null, ending = null;
  function clearRecord() {
    const b = $('bClearRecord');
    if (!sure) {
      /* The newest clearing wins, so it goes from all of them. */
      b.textContent = 'Press again to clear it' + (Sy.mine() ? ' everywhere' : '');
      sure = setTimeout(() => { sure = null; b.textContent = 'Clear the record'; }, 4000);
      return;
    }
    clearTimeout(sure); sure = null;
    b.textContent = 'Clear the record';
    Ga.clear();
    syncSoon();
    renderRecord();
  }

  /* ---------------- the New game list ---------------- */
  function askEnd() {
    clearTimeout(ending);
    if (ending) { ending = null; endGame(); }
    else ending = setTimeout(() => { ending = null; renderPlay(); }, 4000);
    renderPlay();
    /* It has gone, and so has the focus that was on it. */
    if (!ending) $('pToday').firstChild.focus({ preventScroll: true });
  }
  const howFar = v => v.grid.filter(x => x).length + ' of 81 squares' + (v.ms ? ', ' + Ga.clock(v.ms) : '');
  /* A day gone back to: when it is done, another of those is likelier to be wanted. */
  const goneBack = () => !!S.puzzle && !!S.puzzle.late;
  function openSheet() {
    if (S.capture || onSheet()) return;
    settle();
    clearTimeout(ending); ending = null;
    $('pShotSay').textContent = '';
    Mo.show($('sheet'), true);
    renderPlay();
    paintClock();
    const now = $('pLevels').querySelector('[aria-current]');
    if (now) now.focus({ preventScroll: true });
    $('sheet').scrollTop = 0;
  }
  function closeSheet() { Mo.show($('sheet'), false); Da.close(); }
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
    const busy = k => !!waitingFor() && waitingFor().key === k;
    const another = $('bAnother');
    another.textContent = waitingFor() && !onSheet() ? 'Making it\u2026' : S.solved && goneBack() ? 'Another day' : 'New ' + Ga.nameOf(S.tier) + ' game';
    another.disabled = !!waitingFor();
    Da.draw();
    if (!$('sheet').open) return;
    const r = Ga.record(), day = Ga.today(), run = Ga.run(r);
    const had = document.activeElement && document.activeElement.dataset.key;
    const row = (key, b) => { b.dataset.key = key; return b; };

    const here = standing(), end = document.createElement('button');
    $('pNow').hidden = !started(here);
    end.type = 'button'; end.className = 'rowdo';
    end.textContent = ending ? 'Press again' : 'End game';
    end.title = 'Take it off the board for good. It isn\u2019t kept under Unfinished.';
    end.addEventListener('click', askEnd);
    $('pNow').replaceChildren(...(started(here) ? [row('now', pick('On the board', howFar(here), '', closeSheet)), row('end', end)] : []));

    const done = Ga.done(r, day.key), last = r.prints[day.key] || r.recent.find(g => g.daily === day.key);
    const aside = day.puzzle && shelf().some(v => v.puzzle.p === day.puzzle.p);
    /* What is at the end of a row reads as how it stands, so this one says how many are left, today's with them.
       It is this month's alone: an older one you missed is there if you go looking, and never asked after. */
    const month = Da.soFar(r), left = month.days - month.done;
    $('pToday').replaceChildren(row('today', pick('Today’s puzzle',
      Ga.nameOf(day.level) + ' \u00b7 ' + day.date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) +
        (run.now > 1 ? ' \u00b7 ' + run.now + ' days in a row' : ''),
      busy('day' + day.key) ? 'Making it\u2026' : upNow(day.puzzle) || aside ? 'Carry on'
        : done ? 'Solved' + (last ? ' ' + Ga.clock(last.ms) : '') : 'Play',
      playToday, { off: !!waitingFor() })), row('days', pick('Day by day',
      month.done + ' of ' + month.days + ' done in ' + day.date.toLocaleDateString(undefined, { month: 'long' }),
      left ? left + ' to play' : 'All done', () => openDays(), { off: !!waitingFor(), tick: !left })), row('shot', pick('From a screenshot',
      'A puzzle in another app, notes and all', 'Choose', () => $('fShot').click(), { off: !!waitingFor() })));
    $('pToday').firstChild.dataset.mat = day.level;
    $('pLevels').replaceChildren(...Ga.LEVELS.map(l => row(l.id, pick(l.name, l.asks,
      busy(l.id) ? 'Making it\u2026' : r.levels[l.id].best ? 'Best ' + Ga.clock(r.levels[l.id].best) : '',
      () => deal(l.id), { off: !!waitingFor(), on: l.id === S.tier, level: l.id }))));

    const list = shelf();
    $('pShelfBox').hidden = !list.length;
    $('pShelf').replaceChildren(...list.map(v => {
      const wrap = document.createElement('div');
      wrap.className = 'gamerow';
      const name = v.puzzle.daily ? dayName(v.puzzle.daily) + '’s puzzle' : Ga.nameOf(tierOf(v.puzzle));
      const at = howFar(v);
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'sheetx'; x.textContent = '×';
      x.setAttribute('aria-label', 'Throw away ' + name + ', ' + at);
      x.addEventListener('click', () => { Ke.drop('g', v.puzzle.p); syncSoon(); shelve(others(v.puzzle.p)); renderPlay(); $('bSheetX').focus(); });
      wrap.append(row('s' + v.puzzle.p, pick(name, at, 'Carry on', () => { closeSheet(); takeBack(v.puzzle.p); }, { off: !!waitingFor(), level: tierOf(v.puzzle) })), x);
      return wrap;
    }));
    fillNeeds();
    /* Drawn again under the keyboard: put it back where it was. */
    const back = had && [...$('sheet').querySelectorAll('[data-key]')].find(b => b.dataset.key === had);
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

  $('rEvery').addEventListener('toggle', () => { if ($('rEvery').open && !rows) renderEvery(PAGE); });
  $('bAllMore').addEventListener('click', () => renderEvery(rows + PAGE));

  P.give({ saveCopy, giveFile, restoreCopy, dayName, shortDay, pick, renderRecord, clearRecord,
        goneBack, openSheet, closeSheet, onSheet, openDays, renderPlay, renderFacts });
})();
