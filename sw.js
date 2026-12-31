/* Service worker — offline support for the pattern site.
 *
 * Scope is the directory this file is served from (the repo root, i.e.
 * /ast/ on Pages), which is why every path below is relative: the same file
 * works at a domain root, at /ast/, and on a local dev server without edits.
 *
 * BUMP `VERSION` whenever a precached file changes. The precache is keyed on
 * it and everything is served from the precache, so without a bump nobody who
 * has been here before sees the change at all, pages included. There is no
 * build step to do this automatically — changing it is part of editing the site.
 */
const VERSION = 'v130';  // v130: a line for every game, what they say together, and the same settings on every device

// Every cache name is prefixed, and the sweep below only ever touches names
// carrying this prefix. That is not tidiness, it is the difference between
// correct and destructive: this site is served from kvalnir.github.io/ast/,
// and Cache Storage is scoped to the ORIGIN, not to the service worker's
// path. Every other project published under the same github.io account shares
// that storage, so an unprefixed "delete every cache that is not mine" sweep
// deletes their offline data too, from a worker they never installed.
const PREFIX = 'ast-';
const SHELL = `${PREFIX}shell-${VERSION}`;  // our files, replaced on bump

// Everything the eight pages need to run with the network off, on both tiers.
// `./` is left out on purpose: it is byte-for-byte index.html, and shipped()
// below reads it as that.
const PRECACHE = [
  './index.html',
  './trainer.html',
  './cheatsheet.html',
  './gallery.html',
  './check.html',
  './master.html',
  './master-cheatsheet.html',
  './master-gallery.html',
  './manifest.webmanifest',
  './assets/css/fonts.css',
  './assets/css/site.css',
  './assets/css/marks.css',
  './assets/fonts/rubik.woff2',
  './assets/js/theme.js',
  './assets/js/motion.js',
  './assets/js/core.js',
  './assets/js/techniques.js',
  './assets/js/master.js',
  './assets/js/tier.js',
  './assets/js/signs.js',
  './assets/js/views.js',
  './assets/js/bank.js',
  './assets/js/import.js',
  './assets/js/gen.js',
  './assets/js/game.js',
  './assets/js/replay.js',
  './assets/js/prints.js',
  './assets/js/days.js',
  './assets/js/past.js',
  './assets/js/lies.js',
  './assets/js/follow.js',
  './assets/js/digits.js',
  './assets/js/scan.js',
  './assets/js/keep.js',
  './assets/js/sync.js',
  './assets/js/play-board.js',
  './assets/js/play-moves.js',
  './assets/js/play-coach.js',
  './assets/js/play-drills.js',
  './assets/js/play-games.js',
  './assets/js/play-finish.js',
  './assets/js/play-record.js',
  './assets/js/play-draw.js',
  './assets/js/play-bring.js',
  './assets/js/play-sync.js',
  './assets/js/trainer.js',
  './assets/js/check.js',
  './assets/js/figures.js',
  './assets/js/figures-master.js',
  './assets/js/fresh.js',
  './assets/js/drill.js',
  './assets/js/reveal.js',
  './assets/js/pwa.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-192.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/favicon-32.png',
  './assets/icons/icon.svg',
  './assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    // `cache: 'reload'` bypasses the browser's HTTP cache. Pages serves assets
    // with a non-zero max-age, so a plain request could fill a freshly bumped
    // VERSION with the very bytes the bump was meant to replace.
    // addAll is atomic on purpose — a half-populated shell is worse than none
    // — so a bad path here disables offline support entirely, loudly.
    try {
      await cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })));
    } catch (err) {
      console.error('[sw] precache failed; offline support is off:', err);
      throw err;
    }
  })());
  // No skipWaiting: a new worker sits in waiting until the page asks for it,
  // so an update never swaps the JS out from under a puzzle in progress.
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k.startsWith(PREFIX) && k !== SHELL)
          .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

// The page sends this when the visitor accepts the update banner.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

/* Everything shipped comes from this version's cache, pages included.

   Pages used to go to the network first and everything else to the cache, which
   made the first visit after a deploy the new page running the old script and
   the old styles: a set nobody had tested, and no worker can tell which of the
   two halves it is about to break. So a visit is one version from end to end,
   the one whose worker is in charge. The next one downloads behind it and is
   offered by the bar in pwa.js; decline that, and it takes over once every tab
   of the site has been closed.

   What that costs is that nothing reaches a returning visitor until VERSION
   changes. Not a page either. */
const ROOT = new URL('./', self.location.href).pathname;
const SHIPPED = new Set(PRECACHE.map((u) => new URL(u, self.location.href).pathname));

// The cached file a URL means, if it means one. A query string is ignored, and
// Pages serves the directory as index.html and /trainer as trainer.html.
function shipped(url) {
  const path = url.pathname === ROOT ? `${ROOT}index.html` : url.pathname;
  return [path, `${path}.html`].find((p) => SHIPPED.has(p));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(ROOT)) return;

  event.respondWith((async () => {
    const cache = await caches.open(SHELL);
    const file = shipped(url);
    const hit = file && await cache.match(file);
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch (err) {
      // An address that is not a page of this site, with the network off:
      // the lesson is a better answer than the browser's error page.
      return (req.mode === 'navigate' && await cache.match(`${ROOT}index.html`)) || Response.error();
    }
  })());
});
