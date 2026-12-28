/* days.js: Day by day, a month of daily puzzles at a time.

   Every day has a sheet of its own in the colour of its level. One you have finished
   is that day's print, one you are part way through is as far as you got, and one you
   haven't is blank until you go back and play it: the date is the seed, so there is
   nothing to have kept. The week starts on Monday because that is when the puzzles do,
   and they get harder to the right.

   It draws the dialog in trainer.html and nothing else. What a press does to the board
   is play-games.js's, given to it here as `on`:

     part(key)     the board of that day's puzzle, unfinished, or null
     waiting()     the day being made, or ''
     play(key)     deal it, carry on with it, or play it again
     back(game)    look back over a game in the record */
(function (root) {
  'use strict';
  const Ga = root.SudokuGame, Pr = root.SudokuPrints, C = root.SudokuCore, Mo = root.SudokuMotion;
  const $ = id => root.document.getElementById(id);
  const BLANK = { grid: new Array(81).fill(0), how: new Array(81).fill(null), order: [] };
  const say = (key, how) => Ga.dateOf(key).toLocaleDateString(undefined, how);
  const long = key => say(key, { weekday: 'long', day: 'numeric', month: 'long' });
  /* A month is its first seven letters, 2026-12, and `by` moves it. */
  const monthOf = key => key.slice(0, 7);
  const move = (month, by) => { const d = Ga.dateOf(month + '-01'); d.setMonth(d.getMonth() + by); return monthOf(Ga.keyOf(d)); };
  function daysIn(month) {
    const out = [], d = Ga.dateOf(month + '-01');
    for (; monthOf(Ga.keyOf(d)) === month; d.setDate(d.getDate() + 1)) out.push(Ga.keyOf(d));
    return out;
  }

  /* How a month stands: its days so far, and how many of them are done. */
  function soFar(r, of) {
    const today = Ga.today().key, days = daysIn(of || monthOf(today)).filter(k => k >= Ga.FIRST && k <= today);
    return { days: days.length, done: days.filter(k => Ga.done(r, k)).length };
  }

  let on = null, month = '', at = '', record = null;

  /* What there is to show for a day: how it stands, and its picture. */
  function look(key) {
    const today = Ga.today().key, level = Ga.levelOf(key);
    if (key > today) return { key, level, is: 'ahead', print: null };
    const part = on.part(key);
    if (part) return { key, level, is: 'part', print: Pr.read(part.puzzle.p, part.log, part.grid), ms: part.ms, filled: part.grid.filter(v => v).length };
    const kept = record.prints[key], game = record.recent.find(g => g.daily === key);
    if (kept) return { key, level: kept.level, is: 'done', print: Pr.unpack(kept.s), ms: kept.ms, at: kept.at, game };
    /* Finished before the prints were kept: out of the game itself, if that still is. */
    if (Ga.done(record, key)) {
      const full = game && (game.log ? null : C.solve(C.parse(game.p), 1)[0]);
      return { key, level, is: 'done', print: game ? Pr.read(game.p, game.log, full) : null, ms: game ? game.ms : 0, at: game ? game.at : 0, game };
    }
    return { key, level, is: 'open', print: BLANK };
  }
  /* What that is in words, for the card and for anyone who can't see the sheet. */
  function words(d) {
    if (d.is === 'ahead') return 'Not yet';
    if (d.is === 'part') return d.filled + ' of 81 squares' + (d.ms ? ', ' + Ga.clock(d.ms) : '');
    if (d.is === 'open') return d.key === Ga.today().key ? 'Still to do' : 'Not done';
    return 'Solved' + (d.ms ? ' in ' + Ga.clock(d.ms) : '');
  }

  function sheet(d, edge) {
    const s = root.document.createElement('span');
    s.className = 'dsheet';
    s.dataset.is = d.is;
    s.dataset.mat = d.level;
    if (d.print) s.innerHTML = Pr.picture(d.level, d.print, '', '', edge);
    return s;
  }
  function tile(key) {
    const d = look(key), b = root.document.createElement('button'), n = root.document.createElement('span');
    b.type = 'button';
    b.className = 'day';
    b.dataset.key = key;
    b.disabled = d.is === 'ahead';
    b.setAttribute('aria-pressed', key === at);
    if (key === Ga.today().key) b.setAttribute('aria-current', 'date');
    b.setAttribute('aria-label', long(key) + ', ' + Ga.nameOf(d.level) + ', ' + words(d).toLowerCase());
    n.className = 'dnum';
    n.textContent = +key.slice(8);
    b.append(sheet(d, 12), n);
    b.addEventListener('click', () => { at = key; draw(); [...$('dCard').children].forEach(x => Mo.play(x, 'in')); });
    return b;
  }

  function button(text, go, cls) {
    const b = root.document.createElement('button');
    b.type = 'button';
    b.className = 'tbtn' + (cls || '');
    b.textContent = text;
    b.addEventListener('click', go);
    return b;
  }
  function card() {
    const d = look(at), text = root.document.createElement('div'), row = root.document.createElement('div');
    const waiting = on.waiting(), line = (tag, t) => { const e = root.document.createElement(tag); e.textContent = t; text.append(e); };
    line('b', long(at));
    line('span', Ga.nameOf(d.level));
    line('span', words(d) + (d.is !== 'done' ? '' : record.days.includes(at) ? ', on the day'
      : d.at ? ', on ' + new Date(d.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''));
    row.className = 'coachrow';
    const again = d.is === 'done', main = waiting === at ? 'Making it\u2026' : again ? 'Play it again' : d.is === 'part' ? 'Carry on' : 'Play';
    if (again && d.game && d.game.log) row.append(button('Look back', () => on.back(d.game)));
    row.append(button(main, () => on.play(at), again ? '' : ' go'));
    row.querySelectorAll('button').forEach(b => { b.disabled = !!waiting; });
    text.append(row);
    $('dCard').dataset.mat = d.level;
    $('dCard').replaceChildren(sheet(d), text);
  }

  function draw() {
    if (!$('days').open) return;
    record = Ga.record();
    const today = Ga.today().key, all = daysIn(month), so = soFar(record, month);
    const was = root.document.activeElement, had = was && was.dataset.key, onCard = was && $('dCard').contains(was);
    $('dMonth').textContent = say(all[0], { month: 'long', year: 'numeric' });
    $('dCount').innerHTML = so.done === all.length ? 'Every one' : so.done + ' of ' + so.days + '<i> done</i>';
    $('dPrev').disabled = month <= monthOf(Ga.FIRST);
    $('dNext').disabled = month >= monthOf(today);
    /* Monday is the first column, and the first of the month goes under its own day. */
    const tiles = all.map(tile);
    tiles[0].style.gridColumnStart = (Ga.dateOf(all[0]).getDay() + 6) % 7 + 1;
    /* Six rows whether the month needs them or not, so the arrows stay where they are. */
    const last = tile(all[0]);
    last.className += ' none';
    last.disabled = true;
    last.removeAttribute('data-key');
    $('dGrid').replaceChildren(...tiles, last);
    card();
    const run = Ga.run(record);
    $('dRun').textContent = (run.best ? (run.now ? run.now + ' in a row now' : 'None in a row now') + ', ' + run.best + ' at best. ' : '') +
      'A day you go back to is printed here like the rest, but only one done on its day counts towards days in a row.';
    /* Drawn again under the keyboard: put it back where it was. */
    const back = had ? tiles.find(b => b.dataset.key === had) : onCard ? $('dCard').querySelector('.tbtn:not(:disabled)') : null;
    if (back && !back.disabled) back.focus({ preventScroll: true });
  }

  /* The day it opens on is lit: today's, unless told otherwise. */
  function open(key) {
    const today = Ga.today().key;
    at = key && key >= Ga.FIRST && key <= today ? key : today;
    month = monthOf(at);
    Mo.show($('days'), true);
    draw();
    $('days').scrollTop = 0;
    const lit = $('dGrid').querySelector('[aria-pressed="true"]');
    if (lit) lit.focus({ preventScroll: true });
  }
  const close = () => Mo.show($('days'), false);
  function turn(by) {
    const to = move(month, by), today = Ga.today().key;
    if (to < monthOf(Ga.FIRST) || to > monthOf(today)) return false;
    month = to;
    /* The first one still to do, which is what you are likely to be looking for. */
    record = Ga.record();
    const all = daysIn(month).filter(k => k <= today);
    at = month === monthOf(today) ? today : all.find(k => !Ga.done(record, k)) || all[0];
    draw();
    [$('dGrid'), $('dMonth')].forEach(x => Mo.play(x, by < 0 ? 'prev' : 'next'));
    return true;
  }

  /* The arrows go round the month, and off either end of it into the next. */
  const STEP = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  function keys(e) {
    const by = STEP[e.key], from = e.target.closest && e.target.closest('.day');
    if (!by || !from || e.altKey || e.ctrlKey || e.metaKey) return;
    const d = Ga.dateOf(from.dataset.key);
    d.setDate(d.getDate() + by);
    const to = Ga.keyOf(d);
    e.preventDefault();
    if (to < Ga.FIRST || to > Ga.today().key) return;
    if (monthOf(to) !== month) turn(by < 0 ? -1 : 1);
    at = to;
    draw();
    $('dGrid').querySelector('[data-key="' + to + '"]').focus();
  }

  function start(hooks) {
    on = hooks;
    $('dPrev').addEventListener('click', () => turn(-1));
    $('dNext').addEventListener('click', () => turn(1));
    $('dX').addEventListener('click', close);
    $('dGrid').addEventListener('keydown', keys);
    $('days').addEventListener('click', e => { if (e.target === $('days')) close(); });
    /* Which day each column is, in the reader's own words. The first of June 2026 was a Monday. */
    $('dWeek').innerHTML = [1, 2, 3, 4, 5, 6, 7].map(n => '<span>' + say('2026-06-0' + n, { weekday: 'short' }) + '</span>').join('');
  }

  root.SudokuDays = { start, open, close, draw, soFar };
})(window);
