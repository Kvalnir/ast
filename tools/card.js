/* card.js — the picture a link to the site shows in a message or a post.
 *
 *   node tools/card.js            (after `npm ci` in tests/, for the browser)
 *
 * Writes assets/icons/card.png, 1200 by 630. The board is the X-Wing lesson's own,
 * lifted off the page with the site's own styles on it, so it is redrawn from
 * whatever that lesson shows. It is committed, like the icons: run this when the
 * lesson, the name or the colours change. No page loads it, so it isn't in the
 * precache list and doesn't need a new VERSION.
 */
'use strict';
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../tests'), ...module.paths, ...(process.env.NODE_PATH || '').split(':')] }));
const { serve, ROOT } = require('../tests/helper');

const STYLE = `
  body{margin:0;width:1200px;height:630px;overflow:hidden;box-sizing:border-box;padding:0 34px 0 64px;
    display:grid;grid-template-columns:1fr 562px;align-items:center;gap:44px;background:var(--bg)}
  .words h1{font-size:73px;line-height:1.02;letter-spacing:-.02em;margin:0;max-width:none;color:var(--head)}
  .words h1 em{font-style:normal;color:var(--accent-text)}
  .words p{font-size:29px;line-height:1.38;margin:28px 0 0;max-width:none;color:var(--text)}
  .board{width:562px;height:562px;position:relative;margin:0}
  .board section,.board figure{display:block;margin:0;padding:0;border:0;background:none;max-width:none;width:auto}
  .board .gridwrap{width:462px;max-width:none;transform:scale(${562 / 462});transform-origin:0 0}`;

(async () => {
  const site = await serve(ROOT), browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    await context.addInitScript(() => { localStorage['ast:theme'] = 'dark'; });
    const page = await context.newPage();
    await page.goto(site.base + 'index.html#x-wing');
    await page.evaluate(css => {
      const board = document.querySelector('#x-wing .gridwrap').cloneNode(true);
      document.body.className = '';
      document.body.innerHTML = '<div class="words"><h1>Advanced Sudoku <em>Techniques</em></h1>' +
        '<p>Learn to see the patterns, then play with a coach that names them.</p></div>' +
        /* The figure is what says the pattern is showing, and colours its squares. */
        '<div class="board"><section class="view case" data-here><figure class="fig" data-state="shown"></figure></section></div>';
      document.querySelector('.fig').append(board);
      document.head.appendChild(document.createElement('style')).textContent = css;
    }, STYLE);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(ROOT, 'assets/icons/card.png') });
  } finally { await browser.close(); site.close(); }
})();
