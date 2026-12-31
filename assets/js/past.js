/* past.js — what your games say once there are enough of them to say anything.

   game.js keeps a line for every game you finish. This reads them: how your times are going at each
   level, what was there to find when a game stopped you, and the whole list. It only reads, and what it
   draws it hands back: play-record.js says where it goes.

   A level is compared with itself, your last few games with as many before them, and nothing is said until
   there are enough to go by. A time is in it on the same terms as in the table: the first go at a puzzle,
   from the start, with every move yours. */
(function (root) {
  'use strict';
  const doc = root.document, Ga = root.SudokuGame;
  const ENOUGH = 6, MOST = 10, SHOWN = 20;  // games at a level: before a word is said, on each side, and in the picture
  const READ = 5, BACK = 40, OFTEN = 3, TOP = 4;  // games looked at for where they stopped you: at least, at most; times it has to have happened; how many are named
  const games = r => r.past.map(Ga.readLine);
  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  const mean = (list, of) => list.reduce((t, x) => t + of(x), 0) / list.length;

  /* ---------------- how you're getting on ---------------- */
  const sum = list => ({ ms: mean(list, g => g.ms), clean: list.every(g => g.hints !== null && g.checks !== null) ? list.filter(g => !g.hints && !g.checks).length : null });
  function form(all, level) {
    const own = all.filter(g => g.level === level && g.fair);
    if (own.length < ENOUGH) return null;
    const n = Math.min(MOST, Math.floor(own.length / 2));
    return { level, n, last: sum(own.slice(-n)), was: sum(own.slice(-2 * n, -n)), games: own.slice(-SHOWN) };
  }
  /* Under two in a hundred is no change. */
  function formSays(f) {
    const off = f.was.ms - f.last.ms, same = Math.abs(off) < f.was.ms / 50;
    const c = f.last.clean, w = f.was.clean, before = ' the ' + f.n + ' before.';
    const time = same ? 'about the same as' : Ga.clock(Math.abs(off)) + (off > 0 ? ' quicker' : ' slower') + ' than';
    return 'Over the last ' + f.n + ', ' + time + before + (c === null ? '' : ' ' + (c === f.n ? 'All' : c || 'None') + '\u00a0of them without a hint' +
      (w === null ? '' : c === w ? ', as before' : ', against ' + (w || 'none') + ' before') + '.');
  }

  /* ---------------- where it stops you ---------------- */
  function slow(all) {
    const read = all.filter(g => g.slow).slice(-BACK), by = new Map();
    if (read.length < READ) return null;
    read.forEach(g => g.slow.forEach(x => by.set(x.id, (by.get(x.id) || []).concat(x.secs))));
    const list = [...by].map(([id, secs]) => ({ id, n: secs.length, ms: mean(secs, s => s) * 1000 })).filter(x => x.n >= OFTEN);
    return { games: read.length, list: list.sort((a, b) => b.n * b.ms - a.n * a.ms || (a.id < b.id ? -1 : 1)).slice(0, TOP) };
  }

  /* ---------------- a game in a few words ---------------- */
  /* 24 Dec, or 24 Dec 2026 once it is another year. */
  const day = at => {
    const d = new Date(at);
    return d.toLocaleDateString(undefined, Object.assign({ day: 'numeric', month: 'short' }, d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }));
  };
  const help = g => (g.hints === null ? '' : [g.hints ? plural(g.hints, 'hint') : g.checks ? '' : 'no hints', g.checks ? plural(g.checks, 'check') : ''].filter(Boolean).join(', '));
  const words = g => [day(g.at), Ga.clock(g.ms), help(g)].filter(Boolean).join(', ');

  const el = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  /* The line across it: the roundest number of minutes that is under the tallest. */
  const ROUND = [120, 90, 60, 45, 30, 20, 15, 10, 5, 4, 3, 2, 1, 0.5].map(m => m * 60000);

  /* ---------------- the picture ----------------
     A column for each game, the oldest at the left, as tall as it took: solid with no hints, and open with
     some. One Tab stop, and the arrows go along it. What the one you are on was is said in the line
     underneath, where the first day and the last are otherwise. */
  function chart(f, name) {
    const box = el('div', 'bars'), foot = el('p', 'barsays'), top = Math.max(...f.games.map(g => g.ms)), line = ROUND.find(m => m <= top);
    const [from, said, to] = [el('span', '', day(f.games[0].at)), el('b'), el('span', '', day(f.games[f.games.length - 1].at))];
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Your last ' + f.games.length + ' ' + name + ' times, oldest first');
    if (line) {
      const rule = el('i', 'barline');
      rule.style.setProperty('--h', line / top);
      rule.dataset.is = line < 60000 ? '30 sec' : line / 60000 + ' min';
      rule.setAttribute('aria-hidden', 'true');
      box.append(rule);
    }
    const all = f.games.map(g => {
      const b = el('button', g.hints || g.checks ? 'bar some' : 'bar');
      b.type = 'button';
      b.tabIndex = -1;
      b.style.setProperty('--h', g.ms / top);
      b.setAttribute('aria-label', words(g));
      b.addEventListener('pointerenter', () => say(g, b));
      b.addEventListener('focus', () => say(g, b));
      b.addEventListener('click', () => say(g, b));
      return b;
    });
    all[all.length - 1].tabIndex = 0;
    function say(g, b) {
      said.textContent = g ? words(g) : '';
      foot.classList.toggle('on', !!g);
      all.forEach(x => x.classList.toggle('at', x === b));
    }
    box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') say(null); });
    box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) say(null); });
    box.addEventListener('keydown', e => {
      const i = all.indexOf(e.target), to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: all.length - 1 }[e.key];
      if (i < 0 || to === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      if (!all[to]) return;
      all[i].tabIndex = -1; all[to].tabIndex = 0;
      all[to].focus();
    });
    box.append(...all);
    foot.append(from, said, to);
    foot.setAttribute('aria-hidden', 'true');
    const out = el('div', 'form'), head = el('p', 'formhead');
    head.append(el('b', '', name), el('span', '', Ga.clock(f.last.ms) + ' on average'));
    out.style.setProperty('--n', f.games.length);
    out.append(head, box, foot, el('p', 'note', formSays(f)));
    return out;
  }

  /* ---------------- all of them ----------------
     The newest first, for the rows of a table. */
  const list = (all, from, n) => all.slice().reverse().slice(from, from + n).map(g => {
    const tr = el('tr'), cell = v => tr.append(el('td', '', v)), th = el('th', '', day(g.at)), no = v => (v === null ? '\u2013' : String(v));
    th.scope = 'row';
    tr.append(th);
    cell(Ga.nameOf(g.level));
    cell(Ga.clock(g.ms));
    cell(no(g.hints === null ? null : g.hints + (g.checks || 0)));
    cell(no(g.slips));
    return tr;
  });

  root.SudokuPast = { games, form, formSays, slow, chart, list, ENOUGH, READ };
})(typeof window !== 'undefined' ? window : globalThis);
