/* reveal.js — what the generated pages do once they are all there: put up the
   view the address asks for (views.js), then wire the buttons that show an
   answer. A page has whichever of these it has, and the rest find nothing.

   Each only changes an attribute; what that shows, and how it arrives, is the
   stylesheet's. With JS off the galleries show every answer from the start. */
(function () {
  'use strict';
  if (window.SudokuViews) window.SudokuViews.start();
  const all = (sel, root) => [...(root || document).querySelectorAll(sel)];
  const shown = el => el.getAttribute('data-state') === 'shown';
  const show = (el, on) => el.setAttribute('data-state', on ? 'shown' : 'hidden');

  /* The lesson's figures: what goes, after you have had a look for it. */
  all('.fig .reveal').forEach(btn => {
    const fig = btn.closest('.fig'), label = btn.textContent;
    btn.addEventListener('click', () => {
      show(fig, !shown(fig));
      btn.textContent = shown(fig) ? label.replace('Show', 'Hide') : label;
    });
  });

  /* The galleries: one figure at a time, or the nine of a section together. The
     section's button says what it will do next, however the figures got to the
     state they are in. */
  all('.galsec').forEach(sec => {
    const spots = all('.spot', sec), both = sec.querySelector('button.galall');
    const flip = (sp, on) => {
      show(sp, on);
      sp.querySelector('.spotbtn').setAttribute('aria-expanded', String(on));
    };
    const name = () => {
      if (both) both.textContent = spots.every(shown) ? 'Hide the answers' : 'Show all nine';
    };
    spots.forEach(sp => sp.querySelector('.spotbtn').addEventListener('click', () => {
      sp.style.removeProperty('--at');
      flip(sp, !shown(sp));
      name();
    }));
    if (both) both.addEventListener('click', () => {
      const on = !spots.every(shown);
      spots.forEach((sp, k) => { sp.style.setProperty('--at', k * 4); flip(sp, on); });
      name();
    });
  });

  /* The full boards, which answer a step at a time and then start again. */
  all('.fullboard').forEach(fig => {
    const btn = fig.querySelector('.reveal'), next = fig.getAttribute('data-next').split('|');
    let step = 0;
    btn.addEventListener('click', () => {
      step = (step + 1) % next.length;
      fig.setAttribute('data-step', step);
      btn.textContent = next[step];
    });
  });
})();
