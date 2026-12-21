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
  const BAR = { light: '#FFFFFF', dark: '#0A1014' };
  /* An installed iPhone app colours its status bar from this instead, and only
     knows two useful values: white with dark text, or black with light. Set
     while the head is still being parsed, which is when iOS reads it, so the
     dark theme does not open under a white strip. */
  const STATUS = { light: 'default', dark: 'black' };
  const ICONS = {
    system: '<rect x="2" y="3" width="12" height="8" rx="1.5"/><path d="M5.5 13.5h5M8 11v2.5"/>',
    light: '<circle cx="8" cy="8" r="2.8"/><path d="M8 1.5v1.8M8 12.7v1.8M1.5 8h1.8M12.7 8h1.8M3.4 3.4l1.3 1.3M11.3 11.3l1.3 1.3M3.4 12.6l1.3-1.3M11.3 4.7l1.3-1.3"/>',
    dark: '<path d="M13 9.6A5.4 5.4 0 0 1 6.4 3a5.4 5.4 0 1 0 6.6 6.6z"/>'
  };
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
      icon.innerHTML = ICONS[choice];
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
    wrap.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"></svg>' +
      '<select aria-label="Appearance">' +
      '<option value="system">System</option>' +
      '<option value="light">Light</option>' +
      '<option value="dark">Dark</option></select>';
    icon = wrap.querySelector('svg');
    pick = wrap.querySelector('select');
    pick.addEventListener('change', () => {
      choice = pick.value;
      try { root.localStorage.setItem(KEY, choice); } catch (e) { /* private mode; holds for this page */ }
      /* The one place a theme changes under somebody's eyes, so the one place
         it crossfades. */
      if (root.SudokuMotion) root.SudokuMotion.view(apply); else apply();
    });
    bar.appendChild(wrap);
    apply();
  }

  apply();
  if (dark && dark.addEventListener) dark.addEventListener('change', apply);
  /* Another tab changed it, or this page came back out of the history cache. */
  root.addEventListener('storage', e => { if (e.key === KEY) { choice = stored(); apply(); } });
  root.addEventListener('pageshow', e => { if (e.persisted) { choice = stored(); apply(); } });
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build);
  else build();
  /* tier.js calls this as soon as the bar is in the page, so the button is
     there for the first paint; DOMContentLoaded is for a page without it. */
  root.SudokuTheme = { mount: build };
})(window);
