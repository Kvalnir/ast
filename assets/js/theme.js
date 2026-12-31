/* theme.js — System, Light or Dark.
 *
 * Loaded in the head, ahead of the stylesheet, so a page is never painted in one
 * theme and then repainted in the other. It resolves the choice to a plain
 * data-theme="light|dark" on <html>, which is all site.css looks at: "system"
 * is a way of choosing, not a third set of colours.
 *
 * With JS off the site is light.
 */
(function (root) {
  'use strict';

  const KEY = 'ast:theme';
  const CHOICES = ['system', 'light', 'dark'];
  /* The browser's own chrome follows the top of the page, which is the bar. */
  const BAR = { light: '#F7F5F0', dark: '#14161B' };
  /* An installed iPhone app colours its status bar from this instead, and only
     knows two useful values: white with dark text, or black with light. Set
     while the head is still being parsed, which is when iOS reads it, so the
     dark theme does not open under a white strip. */
  const STATUS = { light: 'default', dark: 'black' };
  const ICONS = { system: 'system', light: 'day', dark: 'night' };   // marks.css
  const doc = root.document;
  const dark = root.matchMedia ? root.matchMedia('(prefers-color-scheme: dark)') : null;

  function stored() {
    try {
      const v = root.localStorage.getItem(KEY);
      return CHOICES.indexOf(v) >= 0 ? v : 'system';
    } catch (e) { return 'system'; }
  }

  let choice = stored();
  let pick = null, icon = null;

  function apply() {
    const theme = choice === 'system' ? (dark && dark.matches ? 'dark' : 'light') : choice;
    doc.documentElement.setAttribute('data-theme', theme);
    const meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', BAR[theme]);
    const ios = doc.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (ios) ios.setAttribute('content', STATUS[theme]);
    if (pick) {
      pick.value = choice;
      icon.className = 'ic ic-' + ICONS[choice];
    }
  }

  /* A native select under a drawn icon: three named choices, the phone's own
     picker, and no menu of ours to get wrong. */
  function build() {
    const bar = doc.querySelector('.sitebar');
    if (!bar || pick) return;
    const wrap = doc.createElement('span');
    wrap.className = 'themepick';
    wrap.title = 'Appearance';
    wrap.innerHTML = '<i class="ic" aria-hidden="true"></i>' +
      '<select aria-label="Appearance">' +
      '<option value="system">System</option>' +
      '<option value="light">Light</option>' +
      '<option value="dark">Dark</option></select>';
    icon = wrap.querySelector('.ic');
    pick = wrap.querySelector('select');
    pick.addEventListener('change', () => {
      choice = pick.value;
      try { root.localStorage.setItem(KEY, choice); } catch (e) { /* private mode; holds for this page */ }
      change();
    });
    bar.appendChild(wrap);
    apply();
  }

  /* Under somebody's eyes, by their hand or because the evening has come, so it
     crossfades. The other times nobody is looking. */
  const change = () => { if (root.SudokuMotion) root.SudokuMotion.view(apply); else apply(); };
  apply();
  if (dark && dark.addEventListener) dark.addEventListener('change', change);
  /* Another tab changed it, or this page came back out of the history cache. */
  root.addEventListener('storage', e => { if (e.key === KEY) { choice = stored(); apply(); } });
  /* Paper is white, whatever the screen is. */
  root.addEventListener('beforeprint', () => doc.documentElement.setAttribute('data-theme', 'light'));
  root.addEventListener('afterprint', apply);
  root.addEventListener('pageshow', e => { if (e.persisted) { choice = stored(); apply(); } });
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build);
  else build();
  /* tier.js calls this as soon as the bar is in the page, so the button is
     there for the first paint; DOMContentLoaded is for a page without it. */
  /* And keep.js says when one has come from another of your devices. */
  root.SudokuTheme = { mount: build, again: () => { choice = stored(); change(); } };
})(window);
