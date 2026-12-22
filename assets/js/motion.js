/* motion.js — when things move. What each movement looks like, and how long it
 * takes, is the Motion section at the foot of site.css; nothing here holds a
 * duration or a keyframe, and nothing outside these two files animates.
 *
 * An effect is an attribute: data-fx="place" on an element plays the `place`
 * effect once, and --i says how many beats it waits first. An attribute and
 * not a class, because the two boards rewrite className on every square every
 * time they draw, which would take a class straight back off.
 *
 * Three rules the boards rely on:
 *
 *   - The page is already in its final state when an effect starts. An effect
 *     only plays the way there, so nothing ever waits for one, and one cut
 *     short leaves nothing half done.
 *   - A square's own box (.sq) never moves and never fades. transform and
 *     opacity would each make it a stacking context, and its notes, which are
 *     lifted over the connector lines by z-index, would drop behind them. The
 *     digit, a note and the square's background colour are what can animate.
 *   - Reduced motion is one block in the stylesheet that sets every duration
 *     to nothing, and `quiet` here, which stops marks being made at all.
 *
 * Loaded in the head on every page, straight after theme.js, because the
 * page-to-page half has to be listening before the first paint.
 */
(function (root) {
  'use strict';

  const doc = root.document, html = doc.documentElement;
  const quiet = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const able = typeof doc.getAnimations === 'function';

  /* ---------------- playing an effect ---------------- */
  /* Everything marked in one go is a batch. The batch is swept in a microtask,
     which runs once the code that made it has finished and before the browser
     paints: by then every square has its new class and its mark, so the
     browser starts the lot together. */
  const owner = new Map();
  let batch = null;

  function unmark(el) {
    owner.delete(el);
    el.removeAttribute('data-fx');
    el.style.removeProperty('--i');
  }

  function play(el, fx, i) {
    if (!el || quiet.matches || !able) return;
    if (!batch) { batch = new Set(); Promise.resolve().then(sweep); }
    el.setAttribute('data-fx', fx);
    el.style.setProperty('--i', Math.round((i || 0) * 100) / 100);
    batch.add(el);
    owner.set(el, batch);
  }

  /* `wash` is a delay on a CSS transition, and a transition keeps the delay it
     started with, so those marks go at once: left on, the next tap would
     wait too. The rest are keyframes and keep theirs until they finish. */
  function sweep() {
    const mine = batch;
    batch = null;
    const live = doc.getAnimations().filter(a => a.effect && mine.has(a.effect.target));
    const drop = el => { if (owner.get(el) === mine) unmark(el); };
    mine.forEach(el => { if (el.getAttribute('data-fx') === 'wash') drop(el); });
    Promise.allSettled(live.map(a => a.finished)).then(() => mine.forEach(drop));
  }

  /* Jump whatever is playing to its end. With an element, everything under it,
     transitions included; with none, everything this file started. The read of
     offsetWidth makes the browser notice the marks have gone, or putting one
     straight back would carry on with the effect that has just finished. */
  function finish(el) {
    if (!able || (!el && !owner.size)) return;
    const over = el ? el.getAnimations({ subtree: true })
      : doc.getAnimations().filter(a => a.effect && owner.has(a.effect.target));
    over.forEach(a => { try { a.finish(); } catch (e) { /* nothing to finish */ } });
    [...owner.keys()].forEach(x => { if (!el || el.contains(x)) unmark(x); });
    void html.offsetWidth;
  }

  /* Put markup in an element only if it is different markup, and bring it in.
     The coach redraws on every tap, and text that arrives again each time you
     touch a square is a flicker. `part` narrows what comes in to what is new.
     The first thing an element is given just appears: that is the page
     loading. */
  const written = new WeakMap();
  function write(el, markup, part) {
    const had = written.get(el);
    if (had === markup) return false;
    written.set(el, markup);
    el.innerHTML = markup;
    if (had !== undefined && markup) {
      (part ? el.querySelectorAll(part) : [el]).forEach(x => play(x, 'in'));
    }
    return true;
  }

  function toTop() {
    root.scrollTo({ top: 0, behavior: quiet.matches ? 'auto' : 'smooth' });
  }

  /* One change to the whole page at once — the theme. Every colour on it is
     about to change, and each square and note that knows how to change
     gradually would set about doing so underneath the crossfade, so they are
     told to keep still until it is done. */
  function view(fn) {
    const go = () => {
      html.dataset.still = '';
      fn();
      void html.offsetWidth;
      delete html.dataset.still;
    };
    if (!doc.startViewTransition || quiet.matches || doc.hidden) { go(); return; }
    delete html.dataset.via;
    doc.startViewTransition(go);
  }

  /* ---------------- a pattern, in the order you would read it ----------------
     Which beat each square, line and struck note comes in on, for the rungs of
     the ladder from `from` up to `to`: 2 is where to look, 3 the pattern, 4
     what goes. The trainer and the check board both play from this.

       a fish, a skyscraper   its squares, then its pairs, then the dashed
                              lines across them: the order `lines` is already in
       an XY-Wing             the hinge, then out to each wing
       a chain                one link at a time, each square lighting as the
                              line gets to it
       simple colouring       outward from the first square. Its links are
                              listed by unit, not by walk, so the walk is read
                              off `cells`, which is in that order

     The counts are capped, so a nine-link chain takes no longer to draw than a
     patient reader would give it. */
  const CHAINS = ['xy_chain', 'aic', 'w_wing'];
  function score(p, from, to) {
    const cell = new Map(), line = [], kill = new Map();
    const cells = p.cells || [], lines = p.lines || [], units = p.units || [], kills = p.kills || [];
    let t = 0;
    if (from < 2 && to >= 2 && units.length) {
      units.forEach(u => u.forEach((c, k) => {
        if (!cell.has(c) || cell.get(c) > k) cell.set(c, k);
      }));
      t = 9;
    }
    if (from < 3 && to >= 3) {
      if (CHAINS.indexOf(p.id) >= 0 && lines.length) {
        const per = Math.min(6, 36 / lines.length);
        cell.set(lines[0][0], t);
        lines.forEach((l, k) => {
          line.push({ i: t + k * per });
          if (cells.indexOf(l[1]) >= 0 && !(cell.get(l[1]) >= t)) cell.set(l[1], t + (k + 1) * per);
        });
        cells.forEach(c => { if (!(cell.get(c) >= t)) cell.set(c, t); });
        t += lines.length * per + 6;
      } else if (p.id === 'colouring' && lines.length) {
        const per = Math.min(4, 32 / cells.length);
        cells.forEach((c, k) => cell.set(c, t + k * per));
        lines.forEach(l => {
          const a = cells.indexOf(l[0]), b = cells.indexOf(l[1]);
          line.push({ i: t + Math.max(0, Math.max(a, b) - 1) * per, back: b < a });
        });
        t += cells.length * per + 6;
      } else {
        const per = Math.min(3, 12 / Math.max(1, cells.length));
        cells.forEach((c, k) => cell.set(c, t + k * per));
        t += cells.length * per;
        const lper = Math.min(5, 24 / Math.max(1, lines.length));
        lines.forEach((l, k) => line.push({ i: t + k * lper }));
        if (lines.length) t += lines.length * lper + 6;
      }
    }
    if (from < 4 && to >= 4) {
      const per = Math.min(3, 18 / Math.max(1, kills.length));
      kills.forEach((e, k) => {
        kill.set(e.cell + ':' + e.digit, t + k * per);
        if (!cell.has(e.cell)) cell.set(e.cell, t + k * per);
      });
      if (kills.length) t += kills.length * per + 3;
      /* The check board's own: squares that would lose the digit, blank here,
         for you to look at on the real grid. They follow from the pattern, so
         they come after it. */
      (p.zone || []).forEach((c, k, all) => {
        if (!cell.has(c)) cell.set(c, t + k * Math.min(1, 12 / all.length));
      });
    }
    return { cell, line, kill };
  }

  /* ---------------- figures on the lesson pages ----------------
     Their lines are in the page already, so with scripts off they are simply
     there. Here, one below the fold is held back until you scroll to it and
     then drawn, once. */
  function figures() {
    if (quiet.matches || !able || !root.IntersectionObserver) return;
    const seen = new root.IntersectionObserver(list => list.forEach(e => {
      if (!e.isIntersecting) return;
      seen.unobserve(e.target);
      e.target.setAttribute('data-fx', 'draw');
    }), { threshold: 0.45 });
    doc.querySelectorAll('.fig .geo, .tfig .geo3, .minicase .geo3').forEach(svg => {
      svg.setAttribute('data-fx', 'hold');
      seen.observe(svg);
    });
  }

  /* ---------------- between pages ----------------
     The browser does the crossfade: site.css opts every page in with
     @view-transition, and names the parts of the bar so they stay put. What is
     left is the two kinds of move that mean something.

       up, down   the tier switch. Master is the tier above, so it arrives from
                  above. Called by tier.js
       title      a technique's name, pressed on a cheat sheet card or in the
                  gallery, becomes the heading it takes you to

     The page you leave writes a word in sessionStorage and the page you reach
     reads it before its first paint. */
  const VIA = 'ast:via';
  let named = null;
  const name = el => { if (el) { el.style.viewTransitionName = 'title'; named = el; } };
  const unname = () => { if (named) { named.style.viewTransitionName = ''; named = null; } };
  function leave(how) {
    try { root.sessionStorage.setItem(VIA, how); } catch (e) { /* no storage; a plain crossfade */ }
  }

  let via = null;
  try { via = root.sessionStorage.getItem(VIA); root.sessionStorage.removeItem(VIA); } catch (e) { /* as above */ }
  if (via) html.dataset.via = via;

  /* Hold the first paint until an element is in the page. Only where the page
     is being served from this site's own cache: over a network it would be a
     blank screen instead of a board filling in. */
  function expect(id) {
    if (!id || !root.navigator.serviceWorker || !root.navigator.serviceWorker.controller) return;
    const l = doc.createElement('link');
    l.rel = 'expect'; l.href = '#' + id;
    l.setAttribute('blocking', 'render');
    doc.head.appendChild(l);
  }
  expect(doc.currentScript && doc.currentScript.dataset.wait);
  const headingOf = id => {
    const t = id && doc.getElementById(id);
    return t && (/^H[23]$/.test(t.tagName) ? t : t.querySelector('h2, h3'));
  };
  if (via === 'title') expect(root.location.hash.slice(1));

  root.addEventListener('pagereveal', e => {
    unname();
    if (!e.viewTransition) { delete html.dataset.via; return; }
    if (via === 'title') name(headingOf(root.location.hash.slice(1)));
    via = null;
    const done = () => { unname(); delete html.dataset.via; };
    e.viewTransition.finished.then(done, done);
  });

  doc.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('h2 a[href], h3 a[href]');
    if (!a || a.target || a.origin !== root.location.origin || !a.hash ||
        a.pathname === root.location.pathname) return;
    unname();
    name(a.closest('h2, h3'));
    leave('title');
  });

  /* Safari only honours :active, which is how a key dips under a thumb, on a
     page that listens for touches. */
  doc.addEventListener('touchstart', () => {}, { passive: true });

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', figures);
  else figures();

  root.SudokuMotion = { play, finish, write, toTop, view, score, leave, quiet: () => quiet.matches };
})(window);
