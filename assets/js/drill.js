/* drill.js — the Practise pages, asking. A figure, Yes or No, and why; ten to a
   round, and as many rounds as you like, because every figure is a new one
   (fresh.js). What you got right is kept in the record, where the Play page's
   "You've needed help with" reads it.

   The markup is quiz() in tools/shell.py. It is hidden until this has run, so a
   page without scripts is the nine figures and nothing that does nothing. */
(function (root) {
  'use strict';
  const doc = root.document, F = root.SudokuFresh, Ga = root.SudokuGame, Mo = root.SudokuMotion, STOCK = root.SUDOKU_FIGURES;
  const ROUND = 10, KEYS = Object.keys(STOCK), rnd = Math.random;
  const lessons = doc.body.dataset.tier === 'master' ? 'master.html#' : 'index.html#';
  const seenOf = (r, id) => (Ga.own(r.seen, id) ? r.seen[id] : { n: 0, right: 0 });

  /* The stock of a pattern, gone through in no order and to the end before any
     of it comes round again, dressed differently. */
  const packs = {};
  function next(key, ok) {
    const id = key + ok, all = STOCK[key][ok ? 'yes' : 'no'];
    if (!packs[id] || !packs[id].length) packs[id] = F.shuffle(all, rnd);
    return packs[id].pop();
  }
  /* Which pattern a mixed round asks about: any but the last one, and the ones
     you get wrong or have been helped with up to four times as often. */
  function pick(last) {
    const r = Ga.record();
    const at = KEYS.filter(k => k !== last).map(k => {
      const s = seenOf(r, k), h = Ga.own(r.help, k) ? r.help[k] : { asked: 0, missed: 0 };
      return [k, 1 + 6 * (s.n - s.right + 0.5) / (s.n + 4) + Math.min(2, (h.asked + h.missed) / 3)];
    });
    let x = rnd() * at.reduce((t, a) => t + a[1], 0);
    return (at.find(a => (x -= a[1]) < 0) || at[0])[0];
  }

  function start(box) {
    const $ = s => box.querySelector(s), only = box.dataset.drill;
    const ask = $('.qask'), run = $('.qrun'), fig = $('.spot'), said = $('.qsaid'), more = $('.qnext'), says = [...box.querySelectorAll('[data-say]')];
    let q = null, round = [], traps = 0;

    function tiles() {
      run.innerHTML = '';
      for (let k = 0; k < ROUND; k++) {
        const t = doc.createElement('i');
        if (k < round.length) t.className = round[k] ? 'ok' : 'miss';
        else if (k === round.length && !q.done) t.className = 'now';
        run.append(t);
      }
      const words = doc.createElement('span');
      words.className = 'sr-only';
      words.textContent = round.filter(Boolean).length + ' right of ' + round.length + ', ' + ROUND + ' to a round.';
      run.append(words);
    }

    function deal(quietly) {
      if (round.length >= ROUND) { round = []; traps = 0; }
      const key = only === '*' ? pick(q && q.key) : only, ok = rnd() < 0.5;
      q = { key, ok, done: false, fig: F.deal(key, next(key, ok), F.swap(rnd)) };
      ask.textContent = STOCK[key].ask;
      fig.classList.toggle('drawn', !!STOCK[key].drawn);
      fig.dataset.state = 'hidden';
      fig.innerHTML = F.draw(q.fig);
      const s = seenOf(Ga.record(), key), p = doc.createElement('p');
      p.className = 'qcap';
      p.textContent = 'You’re looking at ' + q.fig.cap + '.' + (s.n ? ' So far you’ve got ' + s.right + ' of ' + s.n + ' right' + (only === '*' ? ' with this one' : '') + '.' : '');
      said.replaceChildren(p);
      says.forEach(b => { b.hidden = false; });
      more.hidden = true;
      tiles();
      if (!quietly && Mo) Mo.play(fig, 'next');
    }

    function answer(yes, byKey) {
      if (!q || q.done) return;
      const right = yes === q.ok;
      q.done = true;
      round.push(right);
      if (!right && yes) traps++;
      Ga.spotted(q.key, right);
      fig.dataset.state = 'shown';
      const got = round.filter(Boolean).length, wrong = round.length - got, over = round.length >= ROUND;
      let end = '';
      if (over) {
        end = '<p class="qend"><b>' + got + ' of ' + ROUND + '.</b> ' + (!wrong ? 'Every one.'
          : !traps ? (wrong === 1 ? 'The one you missed was real.' : 'The ones you missed were real.')
          : traps === wrong ? 'You said yes to ' + (traps === 1 ? 'one that wasn’t real.' : traps + ' that weren’t real.')
          : 'You said yes to ' + traps + ' that ' + (traps === 1 ? 'wasn’t' : 'weren’t') + ' real, and no to ' + (wrong - traps) + ' that ' + (wrong - traps === 1 ? 'was.' : 'were.')) + '</p>';
      }
      said.innerHTML = '<p class="qverdict ' + (right ? 'ok' : 'miss') + '">' + (right ? 'Right.' : 'Not this time.') + '</p><p>' + q.fig.warm +
        (right ? '' : ' <a href="' + lessons + STOCK[q.key].id + '">The lesson</a>') + '</p>' + end;
      says.forEach(b => { b.hidden = true; });
      more.hidden = false;
      more.textContent = over ? 'Another ten' : 'Next';
      if (byKey || says.includes(doc.activeElement) || doc.activeElement === doc.body) more.focus({ preventScroll: true });
      tiles();
      tally();
      if (Mo) {
        [...said.children, more].forEach((x, k) => Mo.play(x, 'in', k * 2));
        Mo.play(run.children[round.length - 1], 'place');
      }
    }

    says.forEach(b => b.addEventListener('click', () => answer(b.dataset.say === 'yes')));
    more.addEventListener('click', () => { deal(); says[0].focus({ preventScroll: true }); });
    box.hidden = false;
    deal(true);
    return { box, key: k => { if (k === 'y' || k === 'n') answer(k === 'y', true); } };
  }

  /* On the overview's cards, how each has gone. */
  function tally() {
    const r = Ga.record();
    KEYS.forEach(k => {
      const card = doc.querySelector('.pcard[href="#' + STOCK[k].id + '"]'), s = seenOf(r, k);
      if (!card || !s.n) return;
      const line = card.querySelector('span') || card.appendChild(doc.createElement('span'));
      line.textContent = s.right + ' of ' + s.n + ' right';
    });
  }

  const all = [...doc.querySelectorAll('.quiz')].map(start);
  tally();
  /* Y and N, for whichever is on the screen. */
  doc.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const on = all.find(q => q.box.offsetParent);
    if (on) on.key(e.key.toLowerCase());
  });
})(window);
