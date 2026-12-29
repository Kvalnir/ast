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
 * And one the whole site does: what has a way in has a way out. It goes back the way
 * it came, one duration quicker, and it has already gone by then. What is left on the
 * screen is a picture of it, which nothing can press.
 *
 * Loaded in the head on every page, straight after theme.js, because the
 * page-to-page half has to be there before <body> is.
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
  const after = new Map();      // what is still to do once something has left
  let batch = null;

  function unmark(el) {
    owner.delete(el);
    el.removeAttribute('data-fx');
    el.style.removeProperty('--i');
    const then = after.get(el);
    if (then) { after.delete(el); then(); }
  }

  /* Nothing plays under a crossfade of the whole page (`view`): that is the way there. */
  const moves = () => able && !quiet.matches && html.dataset.still === undefined;

  function play(el, fx, i) {
    if (!el || !moves()) return;
    if (after.has(el)) unmark(el);
    if (!batch) { batch = new Set(); Promise.resolve().then(sweep); }
    el.setAttribute('data-fx', fx);
    /* With none given it keeps to its square's, if that has one. */
    if (i === undefined) el.style.removeProperty('--i'); else el.style.setProperty('--i', Math.round(i * 100) / 100);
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

  /* Jump whatever is playing under an element to its end: with `marked`, only what
     this file started there, and without it the transitions as well. The read of
     offsetWidth makes the browser notice the marks have gone, or putting one
     straight back would carry on with the effect that has just finished. */
  function finish(el, marked) {
    if (!able) return;
    const mine = [...owner.keys()].filter(x => el.contains(x));
    if (marked && !mine.length) return;
    const over = marked ? doc.getAnimations().filter(a => a.effect && mine.includes(a.effect.target)) : el.getAnimations({ subtree: true });
    over.forEach(a => { try { a.finish(); } catch (e) { /* nothing to finish */ } });
    mine.forEach(unmark);
    void html.offsetWidth;
  }

  /* ---------------- coming and going ----------------
     A thing on its way out. Whatever it does is over already; `then` is only for what
     would take the picture of it off the screen, and is done when that has gone. */
  function out(el, then) {
    if (!moves()) { if (then) then(); return; }
    play(el, 'out');
    el.inert = true;
    after.set(el, () => { el.inert = false; if (then) then(); });
  }

  /* The one way something is put up or away: a dialog, a cover over the board, a
     panel. One laid over the page is seen to leave. One in the run of it goes at once,
     because its room goes with it, and everything under it would wait and then jump. */
  function show(el, on) {
    const dialog = el.localName === 'dialog';
    if (!!on === (dialog ? el.open : !el.hidden)) return;
    if (after.has(el)) unmark(el);
    if (dialog) {
      if (on) el.showModal(); else { el.close(); out(el); }
      return;
    }
    /* Asked before it is hidden: asked after, whatever was playing in it starts again. */
    const leaves = !on && moves() && /absolute|fixed/.test(root.getComputedStyle(el).position);
    el.hidden = !on;
    if (on) play(el, 'in'); else if (leaves) out(el);
  }
  /* Escape is the browser closing it, and it would be gone before anyone heard. */
  doc.addEventListener('cancel', e => {
    if (e.target.localName !== 'dialog' || !moves()) return;
    e.preventDefault();
    show(e.target, false);
  }, true);

  /* A fold opening makes room as it goes, and shuts the same way. Both heights are
     measured, as not every browser can count up to one it hasn't been told. It is
     shut in truth only at the end, since there would be nothing in it to see. */
  function open(d, on) {
    const from = d.offsetHeight;
    if (after.has(d)) unmark(d);
    if (d.open === on) return;
    d.open = on;
    if (!moves() || !d.offsetParent) return;
    const to = d.offsetHeight;
    d.style.setProperty('--from', from + 'px');
    d.style.setProperty('--to', to + 'px');
    if (!on) d.open = true;
    play(d, on ? 'open' : 'shut');
    after.set(d, () => {
      d.open = on;
      d.style.removeProperty('--from');
      d.style.removeProperty('--to');
    });
  }
  doc.addEventListener('click', e => {
    const s = e.target.closest && e.target.closest('summary'), d = s && s.parentElement;
    if (!d || d.localName !== 'details' || e.defaultPrevented || !moves()) return;
    e.preventDefault();
    open(d, d.dataset.fx === 'shut' || !d.open);
  });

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

  /* Going somewhere on the page. Each says when it has got there, by the page having
     stopped: nobody has to guess how long a scroll takes. */
  const how = () => (quiet.matches ? 'auto' : 'smooth');
  const stopped = () => new Promise(done => {
    let y = -1, same = 0;
    const look = () => {
      same = root.scrollY === y ? same + 1 : 0;
      y = root.scrollY;
      if (same > 2) done(); else root.requestAnimationFrame(look);
    };
    look();
  });
  function toTop(y) {
    root.scrollTo({ top: y || 0, behavior: how() });
    return stopped();
  }
  /* Bring something into sight, once the fold it is in has finished opening: before
     that it has no height, and there would be nothing to bring. */
  function toSee(el) {
    const fold = el.closest('details'), wait = fold && able ? fold.getAnimations() : [];
    return Promise.allSettled(wait.map(a => a.finished)).then(() => {
      el.scrollIntoView({ block: 'nearest', behavior: how() });
      return stopped();
    });
  }

  /* One change to the whole page at once: the theme, the tier, another lesson. Every
     colour on it may be about to change, and each square and note that knows how to
     change gradually would set about doing so underneath the crossfade, so they are
     told to keep still until it is done.

     `via` is where the new one comes from, a word from the list under *between pages*,
     and with `title` it is the name in `from` that turns into the heading `to()` finds.
     Says whether the browser could do it; the change is made either way. */
  let latest = null;
  function view(fn, via, from, to) {
    const go = () => {
      html.dataset.still = '';
      fn();
      void html.offsetWidth;
      delete html.dataset.still;
      if (from) { unname(); name(to()); }
    };
    if (!doc.startViewTransition || quiet.matches || doc.hidden) { from = null; go(); return false; }
    unname();
    if (from) name(from);
    if (via) html.dataset.via = via; else delete html.dataset.via;
    const mine = latest = doc.startViewTransition(go);
    over(mine, () => { if (latest === mine) { unname(); delete html.dataset.via; } });
    return true;
  }
  /* One that is cut short by the next is no error, and would be reported as one. */
  function over(v, done) {
    v.ready.catch(() => {});
    v.finished.then(done, done);
  }

  /* ---------------- a pattern, in the order you would read it ----------------
     Which beat each square, line and struck note comes in on, for the steps of
     a hint after `from`, up to `to`: 3 is where to look, 4 its squares and 5 what
     goes, as STEP in play-board.js has them. The trainer and the check board both
     play from this.

       a fish, a skyscraper   its squares, then its pairs, then the dotted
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
    if (from < 3 && to >= 3 && units.length) {
      units.forEach(u => u.forEach((c, k) => {
        if (!cell.has(c) || cell.get(c) > k) cell.set(c, k);
      }));
      t = 9;
    }
    if (from < 4 && to >= 4) {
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
    if (from < 5 && to >= 5) {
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
     The browser does the crossfade. Every page asks for it here and not in site.css,
     because the browser settles whether a page takes part when it reaches <body>, and a
     stylesheet is still on its way then: in there it was heard about one time in eight.

     Which way things go says where you are in the site, and it is the same for a page,
     a lesson, a month and a board:

       next, prev   along: what comes after arrives from the right, and what came before
                    from the left. The pages are in the order they have in the bar, and
                    lessons in the order they have in the contents
       up, down     the tier. Master is the one above, so it arrives from above
       title        a technique's name, pressed on a card, becomes the heading it takes
                    you to, and nothing else on the page goes anywhere

     Each page leaves its name in sessionStorage for the one after it to read, so the
     back button gets its direction the same way as a link. */
  const wanted = doc.createElement('style');
  wanted.textContent = '@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}';
  doc.head.appendChild(wanted);

  const PAGES = ['index', 'cheatsheet', 'gallery', 'trainer', 'check'];
  function place(path) {
    const file = path.split('/').pop().replace(/\.html$/, '');
    return { at: PAGES.indexOf(file.replace(/^master-?/, '') || 'index'), up: /^master/.test(file) };
  }
  function way(from, to) {
    const a = place(from), b = place(to);
    if (a.at < 0 || b.at < 0) return '';
    if (a.at !== b.at) return b.at > a.at ? 'next' : 'prev';
    return a.up === b.up ? '' : b.up ? 'up' : 'down';
  }

  const HERE = 'ast:here', VIA = 'ast:via';
  const keep = (key, v) => { try { root.sessionStorage.setItem(key, v); } catch (e) { /* no storage; a plain crossfade */ } };
  const take = key => { try { const v = root.sessionStorage.getItem(key); root.sessionStorage.removeItem(key); return v; } catch (e) { return null; } };
  function came() {
    const from = take(HERE), said = take(VIA);
    keep(HERE, root.location.pathname);
    return said || (from ? way(from, root.location.pathname) : '');
  }

  let named = null;
  const name = el => { if (el) { el.style.viewTransitionName = 'title'; named = el; } };
  const unname = () => { if (named) { named.style.viewTransitionName = ''; named = null; } };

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
  let via = came();
  if (via === 'title') expect(root.location.hash.slice(1));

  /* Once for a page being loaded, and again each time the browser brings it back as
     it was, when none of the above runs again. */
  root.addEventListener('pagereveal', e => {
    unname();
    if (via === null) via = came();
    const from = via;
    via = null;
    if (!e.viewTransition) return;
    if (from) html.dataset.via = from;
    if (from === 'title') name(headingOf(root.location.hash.slice(1)));
    over(e.viewTransition, () => { unname(); delete html.dataset.via; });
  });
  root.addEventListener('pageswap', e => { if (e.viewTransition) over(e.viewTransition, () => {}); });

  doc.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('h2 a[href], h3 a[href]');
    if (!a || a.target || a.origin !== root.location.origin || !a.hash ||
        a.pathname === root.location.pathname) return;
    unname();
    name(a.closest('h2, h3'));
    keep(VIA, 'title');
  });

  /* Safari only honours :active, which is how a key dips under a thumb, on a
     page that listens for touches. */
  doc.addEventListener('touchstart', () => {}, { passive: true });

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', figures);
  else figures();

  root.SudokuMotion = { play, out, show, open, finish, write, toTop, toSee, view, score, headingOf, moves, quiet: () => quiet.matches };
})(window);
