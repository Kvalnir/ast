/* play-sync.js — The Play page, part 10 of 11: the same record on every device. When to go and
   look, what to say about it, and what becomes of the board when it has been played on since,
   somewhere else. Where it all goes is sync.js, and nothing happens here until it has a key. */
(function () {
  'use strict';
  const P = window.SudokuPlay;
  const I = window.SudokuImport, Mo = window.SudokuMotion, Ga = window.SudokuGame, Sy = window.SudokuSync, Ke = window.SudokuKeep;
  const { $, S, plural, savePosition, standing, started, setAside, showShelf, makeWay, resume, listed, waitingFor, fillSoon, settle,
        renderRecord, renderPlay, onSheet, dayName, flash, importPanel, renderSaved, putOn } = P.before;
  const { open } = P.later;

  /* What went wrong, by the word sync.js has for it. */
  const SAYS = {
    offline: 'GitHub couldn’t be reached.',
    busy: 'GitHub is busy.',
    key: 'GitHub doesn’t know that key. It may have run out or been deleted, so make a new one.',
    missing: 'That key can’t find that repository. Check the name, and that the key was made for it.',
    write: 'That key can’t write to that repository. It needs Contents set to read and write.',
    public: 'That repository is public, so anybody could read it. Use a private one.',
    foreign: 'There’s a progress.json in that repository that this page can’t read, so it’s been left alone.',
    big: 'The progress.json in that repository has grown too large to fetch.',
    repo: 'The repository goes in as its owner and its name: you/ast-progress.',
    typed: 'That isn’t a whole key. They start with github_pat_.',
    all: 'That kind of key opens everything you have on GitHub. Make a fine-grained one, for that repository alone.',
    room: 'This browser won’t keep anything, so there’s nowhere to put the key.'
  };
  const { passes } = Sy;

  /* ---------------- what it says ---------------- */
  const KEEP = $('rKeep').textContent;
  let trouble = '', word = '', working = false;
  /* Just now, 12 minutes ago, at 21:14, on Thursday at 21:14. */
  function when(at) {
    const min = Math.round((Date.now() - at) / 60000), d = new Date(at), time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    if (min < 1) return 'just now';
    if (min < 60) return plural(min, 'minute') + ' ago';
    return (Ga.keyOf(d) === Ga.keyOf(new Date()) ? 'at ' : 'on ' + dayName(Ga.keyOf(d)) + ' at ') + time;
  }
  function renderSync() {
    const c = Sy.mine(), wrong = trouble || (c && c.bad) || '', on = !!c && (!wrong || passes(wrong)), say = $('ySay');
    Mo.show($('yHow'), !c);
    Mo.show($('yForm'), !on);
    Mo.show($('yOn'), !!c);
    if (c && !on && !$('yRepo').value) $('yRepo').value = c.repo;
    $('bJoin').disabled = $('bSync').disabled = working;
    $('bJoin').textContent = working && !on ? 'Connecting…' : 'Connect';
    $('bSync').textContent = working && on ? 'Syncing…' : 'Sync now';
    const text = wrong && !on ? SAYS[wrong] || 'Something went wrong, and nothing was changed.'
      : wrong ? SAYS[wrong] + (c.at ? ' Last synced ' + when(c.at) + '. It’ll catch up by itself.' : ' Try again in a minute.')
      : c ? word + 'Synced ' + when(c.at) + ' with ' + c.repo + '.' + (c.from ? ' The last change from somewhere else was from ' + c.from.by + ', ' + when(c.from.at) + '.' : '')
      : word;
    if (say.textContent !== text) say.textContent = text;
    say.className = 'note' + (wrong && !on ? ' warn' : '');
    say.hidden = !text;
    /* The block above it says nothing leaves this browser. */
    const keep = $('rKeep'), too = KEEP.replace('in this browser and nowhere else', 'in this browser and in your own repository');
    if (keep.textContent === KEEP || keep.textContent === too) keep.textContent = on ? too : KEEP;
  }

  /* ---------------- what came of it ---------------- */
  const page = {
    ready() { settle(); savePosition(); },
    took(got, how) {
      putOn(got.likes);
      if (got.news) { showShelf(); renderSaved(); renderRecord(); renderPlay(); }
      /* The board is lent out, so it has to wait until it is given back. */
      const lent = S.capture || S.replay, was = S.puzzle && S.puzzle.p;
      if (got.here) {
        if (lent) return false;
        if (S.quiz) { setAside(got.here); showShelf(); return true; }
        resume(got.here);
        flash('Caught up with where you got to on your other device.');
      } else if (got.over) {
        if (lent || S.quiz) return false;
        const done = got.all.record.recent.some(g => g.p === was);
        if (!bring(got.next, null)) { clear(); open(); fillSoon(); }
        flash(done ? 'You finished that one on your other device.' : 'You ended that one on your other device.');
      } else if (got.next && !how.asked && !lent && !S.quiz && !S.drill && !S.solved && !S.puzzle.imported &&
          !started(standing()) && !waitingFor() && !onSheet()) bring(got.next);
      /* The same board, looked at for longer over there. */
      else if (got.ms > S.ms && !lent && !S.quiz) S.ms = got.ms;
      if (S.paused) $('cTime').textContent = S.clock ? Ga.clock(S.ms) : '';
      savePosition();
      return true;
    }
  };
  const clear = () => { importPanel('start'); I.clearHash(); };
  /* One off the shelf and on to the board, if nothing there would be missed. */
  function bring(p, here) {
    const { back } = p ? makeWay(p, here) : {};
    if (!back) return false;
    clear();
    resume(back);
    return true;
  }

  /* ---------------- when ----------------
     All the way round on opening the page and on coming back to it, and when a puzzle is
     finished or thrown away. In between, what is new goes every twenty seconds, and on the
     way out. As you play and not only at the end, because a browser that is closed for good
     may not wait for it. */
  const able = () => { const c = Sy.mine(); return !!c && !c.bad; };
  async function run(work) {
    working = true; word = ''; tried = Date.now();
    renderSync();
    try { return await work(); }
    catch (e) {
      if (!e.code) throw e;
      trouble = e.code;
      return null;
    } finally {
      working = false;
      renderSync();
      /* Put away while that was going on, and there may have been a digit since. */
      if (document.hidden) Sy.dash(page);
    }
  }
  const go = how => run(async () => { const got = await Sy.sync(page, how); trouble = ''; return got; });
  let soon = null, tried = 0;
  function syncSoon() { clearTimeout(soon); soon = setTimeout(() => { if (able()) go({ why: 'done' }); }, 1200); }
  function syncNow() { trouble = ''; go({ why: 'press' }); }
  function connect() {
    if (working) return;
    trouble = '';
    run(async () => {
      const got = await Sy.join(page, $('yRepo').value, $('yKey').value);
      trouble = '';
      Ke.hold();
      const bits = [got.solved ? plural(got.solved, 'finished game') : '', got.games ? plural(got.games, 'unfinished puzzle') : ''].filter(Boolean);
      word = bits.length ? 'Connected, and ' + listed(bits) + ' came with it. ' : 'Connected. ';
    }).then(() => {
      if (trouble) { $(/^(repo|missing|public|foreign)$/.test(trouble) ? 'yRepo' : 'yKey').focus({ preventScroll: true }); return; }
      $('yKey').value = '';
      $('bSync').focus({ preventScroll: true });
    });
  }
  function disconnect() {
    Sy.leave();
    trouble = '';
    word = 'Disconnected, and the key has gone from this browser. Your record is still here, and in the repository.';
    renderSync();
    $('yRepo').focus({ preventScroll: true });
  }
  /* `asked` is a puzzle somebody came for, by a link or from the app's own shortcuts. */
  function startSync(asked) {
    const arrive = why => {
      if (!able() && why !== 'open') return;
      const v = standing();
      return go({ why, anew: true, asked, early: v && { p: v.puzzle.p, at: v.at, t: Date.now() } });
    };
    renderSync();
    $('record').addEventListener('toggle', renderSync);
    document.addEventListener('visibilitychange', () => { if (document.hidden) Sy.dash(page); else arrive('show'); });
    window.addEventListener('pageshow', e => { if (e.persisted) arrive('show'); });
    window.addEventListener('pagehide', () => Sy.dash(page));
    window.addEventListener('online', () => { if (able()) go({ why: 'online' }); });
    /* Two browsers side by side are both in front of you, and neither is ever hidden. */
    window.addEventListener('focus', () => { const c = Sy.mine(); if (able() && Date.now() - c.at > 30000) arrive('show'); });
    setInterval(() => {
      if (document.hidden || working || !able()) return;
      if (!Sy.owing()) Sy.dash(page); else if (Date.now() - tried > 55000) go({ why: 'again' });
    }, 20000);
    if (Sy.mine()) {
      arrive('open').then(() => {
        if (trouble && !passes(trouble)) flash('Your record has stopped syncing. ' + (SAYS[trouble] || '') + ' It’s under Your record.', 'warn');
      });
    }
  }

  P.give({ startSync, syncSoon, syncNow, connect, disconnect });
})();
