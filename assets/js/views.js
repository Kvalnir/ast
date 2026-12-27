/* views.js — one lesson at a time.
 *
 * A lesson, a cheat sheet and a gallery are each one file holding a list of
 * views, and the address says which is on screen: master.html#kite is the kite,
 * and master.html is the first view, marked data-home. So every link to a
 * technique lands on that technique, the back button goes back through what
 * you read, and with no script at all the views are one after another.
 *
 * An address can also name something inside a view, such as a card on the cheat
 * sheet or a board in the gallery. Then the view that holds it is shown, and
 * the page goes to it.
 *
 * Loaded in the head, because which view to show has to be settled before the
 * first paint. reveal.js calls start() at the foot, once they are all there.
 */
(function (root) {
  'use strict';

  const doc = root.document, html = doc.documentElement;
  const asked = () => { try { return decodeURIComponent(root.location.hash.slice(1)); } catch (e) { return ''; } };

  /* Until the views have been read, a rule in their place: only the one that is
     the address, or has it inside. The marked class is what the stylesheet
     hangs the rest on, so none of it applies without this file. */
  html.classList.add('paged');
  const first = doc.createElement('style'), id0 = asked();
  first.textContent = id0
    ? '.view:not(#' + root.CSS.escape(id0) + '):not(:has(#' + root.CSS.escape(id0) + ')){display:none!important}'
    : '.view:not([data-home]){display:none!important}';
  doc.head.appendChild(first);
  /* The first view is laid out without the contents beside it: see .at-home. */
  html.classList.toggle('at-home', !id0);

  const Mo = root.SudokuMotion;
  let views = [], home = null, now = null, rail = null, opener = null;
  const site = 'Advanced Sudoku Techniques';

  /* Where an address leads: the view, and the thing inside it if it names one. */
  function resolve(id) {
    const el = id && doc.getElementById(id), view = el && el.closest('.view');
    return view ? { view, at: el === view ? null : el } : { view: home, at: null };
  }

  /* The other views are out of sight but still in the page, so a search for a
     word finds it in any of them, where the browser can do that. */
  const HIDE = 'onbeforematch' in html ? 'until-found' : '';

  /* The full boards come a dozen to a view, and those one at a time as well.
     Says whether the address was one of them: the row of numbers is above the
     board, so going from one to the next leaves the page where it is. */
  function deal(view, at) {
    let dealt = false;
    view.querySelectorAll('.deal').forEach(d => {
      const all = [...d.children];
      if (all.indexOf(at) >= 0) dealt = true;
      const on = dealt ? at : all.find(b => !b.hidden) || all[0];
      all.forEach(b => { b.hidden = b !== on; });
      view.querySelectorAll('[data-picks] a').forEach(a => {
        if (a.hash === '#' + on.id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
    return dealt;
  }

  /* `y` is where the page was when you left this view, and undefined for one
     you have just asked for. */
  function show(to, y, how) {
    const { view, at } = to, fresh = view !== now, before = at && [...doc.querySelectorAll('.deal > :not([hidden])')];
    if (fresh) {
      views.forEach(v => { if (v === view) v.removeAttribute('hidden'); else v.setAttribute('hidden', HIDE); });
      if (first.isConnected) first.remove();
      now = view;
      html.classList.toggle('at-home', view === home);
      if (view !== home) doc.title = view.dataset.title + ' — ' + site;
      else doc.title = home.dataset.title;
      mark(view);
      remember(view);
    }
    openPanel(false);
    if (deal(view, at)) {
      if (fresh) root.scrollTo(0, y || 0);
      /* "Next board" went with the board it was on. */
      else if (doc.activeElement === doc.body || doc.activeElement.closest('[hidden]')) {
        at.tabIndex = -1;
        at.focus({ preventScroll: true });
      }
      const from = !fresh && Mo && before.find(b => b !== at && b.parentNode === at.parentNode);
      if (from) Mo.play(at, from.compareDocumentPosition(at) & 4 ? 'next' : 'prev');
      return;
    }
    if (how === 'found') return;
    if (y !== undefined) root.scrollTo(0, y);
    else if (at) {
      const fold = at.closest('details');
      if (fold) fold.open = true;
      at.scrollIntoView();
    } else if (how !== 'load' || root.scrollY) root.scrollTo(0, 0);
    if (how === 'link' && fresh) {
      /* The link you pressed has gone with the view it was in, so the place on
         the page moves to the new heading: the next Tab is the first thing
         under it, and a screen reader says where you are. */
      const h = view.querySelector('h2');
      if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    }
  }

  /* The same, seen to happen: a lesson further down the contents arrives from the right
     and one further up from the left, as the pages in the bar do. From a card, the name
     on it becomes the heading. A browser that can't turn a page plays the new one in. */
  function turn(to, change, card) {
    if (!Mo || to.view === now) { change(); return; }
    const way = views.indexOf(to.view) > views.indexOf(now) ? 'next' : 'prev';
    if (!Mo.view(change, card ? 'title' : way, card, () => Mo.headingOf(to.view.id))) Mo.play(to.view, way);
  }

  /* The contents, and the strip that stands in for them on a narrow screen. */
  function mark(view) {
    doc.querySelectorAll('[data-views] a').forEach(a => {
      if (a.hash === '#' + view.id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (!rail) return;
    rail.querySelector('.railat').textContent = view === home ? 'Contents' : view.dataset.title;
    rail.querySelectorAll('.railstep').forEach(s => {
      const from = view.querySelector('.steps2 .' + s.dataset.step);
      s.hidden = !from;
      if (from) { s.href = from.getAttribute('href'); s.title = from.textContent; }
    });
    const on = rail.querySelector('.toc a[aria-current]'), box = rail.querySelector('.railpanel');
    if (on && box.scrollHeight > box.clientHeight) {
      box.scrollTop = on.offsetTop - box.clientHeight / 2;
    }
  }

  function openPanel(on) {
    if (!opener || on === rail.hasAttribute('data-open')) return;
    const box = rail.querySelector('.railpanel');
    opener.setAttribute('aria-expanded', String(on));
    rail.toggleAttribute('data-open', on);
    if (Mo) { if (on) Mo.play(box, 'in'); else Mo.out(box); }
  }

  /* The last lesson you had open, one for each tier, for the way back in at the
     top of the first view. */
  const KEY = 'ast:read';
  const read = () => { try { return Object.assign({}, JSON.parse(root.localStorage.getItem(KEY))); } catch (e) { return {}; } };
  function remember(view) {
    if (doc.body.dataset.page !== 'patterns') return;
    const tier = doc.body.dataset.tier, was = read();
    if (view !== home) {
      was[tier] = view.id;
      try { root.localStorage.setItem(KEY, JSON.stringify(was)); } catch (e) { /* not kept; the contents still work */ }
      return;
    }
    const back = doc.querySelector('.carryon'), last = views.find(v => v.id === was[tier]);
    if (!back || !last) return;
    back.hidden = false;
    back.href = '#' + last.id;
    back.querySelector('b').textContent = last.dataset.title;
  }

  /* Each entry in the browser's history keeps how far down it was, because the
     browser puts the page back before the view it belongs to is up. */
  let due = 0;
  function noteScroll() {
    due = 0;
    try { root.history.replaceState(Object.assign({}, root.history.state, { y: root.scrollY }), ''); } catch (e) { /* no matter */ }
  }
  const stateY = s => (s && typeof s.y === 'number' ? s.y : undefined);

  function start() {
    views = [...doc.querySelectorAll('.view')];
    home = doc.querySelector('.view[data-home]') || views[0];
    if (!home) return;
    rail = doc.getElementById('rail');
    opener = rail && rail.querySelector('.railbtn');

    if ('scrollRestoration' in root.history) root.history.scrollRestoration = 'manual';
    const to = resolve(asked());
    /* Switching tier keeps the address, and most lessons are only on one. */
    if (asked() && !doc.getElementById(asked())) {
      try { root.history.replaceState(root.history.state, '', root.location.pathname + root.location.search); }
      catch (e) { /* the first view is up either way */ }
    }
    show(to, stateY(root.history.state), 'load');

    /* `seen` is the browser having shown the way back itself, as a swipe on an iPhone
       does, and `went` an address that a press below has dealt with already. */
    let back, seen = false, went = null;
    root.addEventListener('popstate', e => { back = stateY(e.state); seen = !!e.hasUAVisualTransition; });
    root.addEventListener('hashchange', () => {
      const y = back, to = resolve(asked()), mine = went === root.location.hash;
      back = undefined;
      went = null;
      if (mine) return;
      if (due) { root.clearTimeout(due); due = 0; }
      if (y === undefined || seen) show(to, y, y === undefined ? 'link' : 'back');
      else turn(to, () => show(to, y, 'back'));
    });
    root.addEventListener('scroll', () => {
      if (due) root.clearTimeout(due);
      due = root.setTimeout(noteScroll, 250);
    }, { passive: true });
    /* On the way out by a link, before the address changes and this entry can
       no longer be written to. A link to where you already are changes nothing
       in the address, so it is taken here. */
    doc.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      noteScroll();
      if (!a.hash || a.target || a.pathname !== root.location.pathname) return;
      if (a.hash === root.location.hash) {
        e.preventDefault();
        show(resolve(asked()), undefined, 'link');
        return;
      }
      /* Another lesson. The browser would change the address, and with it what is on
         the screen, before there was a picture of this one to turn from, so the address
         is changed here, halfway. */
      const to = resolve(decodeURIComponent(a.hash.slice(1)));
      if (!Mo || !Mo.moves() || to.view === now) return;
      e.preventDefault();
      turn(to, () => {
        went = a.hash;
        root.location.hash = a.hash;
        show(to, undefined, 'link');
      }, a.matches('.pcard') && a.querySelector('b'));
    }, true);

    /* A search that finds its word in another view. When it was the address
       that opened it, the address already says so. */
    views.forEach(v => v.addEventListener('beforematch', () => {
      if (resolve(asked()).view === v) return;
      root.history.pushState(null, '', '#' + v.id);
      show({ view: v, at: null }, undefined, 'found');
    }));

    if (!opener) return;
    opener.addEventListener('click', () => openPanel(!rail.hasAttribute('data-open')));
    doc.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !rail.hasAttribute('data-open')) return;
      openPanel(false);
      opener.focus();
    });
    doc.addEventListener('pointerdown', e => {
      if (rail.hasAttribute('data-open') && !rail.contains(e.target)) openPanel(false);
    });
  }

  root.SudokuViews = { start };
})(window);
