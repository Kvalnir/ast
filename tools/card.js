/* card.js — the picture a link to the site shows in a message or a post.
 *
 *   node tools/card.js            (after `npm ci` in tests/, for the browser)
 *
 * Writes assets/icons/card.png, 1200 by 630: the mark, the name, and the print the
 * first page opens with, out of tools/heroes.json, in the site's own styles. It is
 * committed, like the icons: run this when the name, the mark or that print change.
 * No page loads it, so it isn't in the precache list and doesn't need a new VERSION.
 */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../tests'), ...module.paths, ...(process.env.NODE_PATH || '').split(':')] }));
const { serve, ROOT } = require('../tests/helper');

const STYLE = `
  body{margin:0;width:1200px;height:630px;overflow:hidden;box-sizing:border-box;padding:16px 16px 16px 56px;
    display:grid;grid-template-columns:1fr 598px;gap:24px;background:#FFFFFF}
  .words{display:flex;flex-direction:column;justify-content:space-between;padding:40px 0}
  .words img{width:84px;height:84px;display:block}
  .words h1{font-size:62px;font-weight:700;line-height:1.06;letter-spacing:-.02em;margin:0;max-width:9ch;color:#14161B}
  .words p{font-size:26px;line-height:1.36;margin:0;max-width:none;color:#14161B}
  svg{width:598px;height:598px;display:block}`;

(async () => {
  const print = JSON.parse(fs.readFileSync(path.join(__dirname, 'heroes.json'), 'utf8')).challenging;
  const site = await serve(ROOT), browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(site.base + 'index.html');
    await page.evaluate(([css, svg]) => {
      document.body.className = '';
      document.body.innerHTML = '<div class="words"><img src="assets/icons/icon.svg" alt=""><h1>Advanced Sudoku Techniques</h1>' +
        '<p>Learn to see the patterns, then play with a coach that names them.</p></div>' + svg;
      document.head.appendChild(document.createElement('style')).textContent = css;
    }, [STYLE, print]);
    await page.evaluate(() => Promise.all([document.fonts.ready, document.querySelector('img').decode()]));
    await page.screenshot({ path: path.join(ROOT, 'assets/icons/card.png') });
  } finally { await browser.close(); site.close(); }
})();
