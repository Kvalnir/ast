# Redesign plan: four destinations, a quieter trainer header, a visible coach ladder

A plan for one working session. It implements the structural half of the redesign mockup
(private canvas: <https://claude.ai/artifact/HYsw3SLqB2tRP7t3qArgvG>). You do not need the
canvas: everything to build is written out here, down to the markup.

**Read `CLAUDE.md` first and follow it exactly.** The rules there (bump `VERSION`, run the PII
hook by hand, `git add` named paths only, push to `main`, never run `tools/bank.py`, regenerate
the six generated pages rather than hand-editing them) apply to every phase below and are not
repeated in full.

## How to work through this

- Four phases. **Each phase is one commit and one push to `main`.** Each leaves the site working,
  so stopping after any pushed phase is safe.
- If you are running out of room, stop after a pushed phase and add a line at the top of this
  file saying which phase is next. Do not start a phase you cannot finish and push.
- Do the phases in order. Phase 2 re-measures a layout constant that phase 1 must not disturb.
- Match the repo's commit style: a sentence describing what changed for the reader of the site,
  e.g. *"The site bar has four destinations, and Learn holds the lesson and the cheat sheet"*.
  End with the attribution lines your session's instructions give you.
- Per phase, `VERSION` in `sw.js` goes up by one (it is `v47` as this is written) with a
  one-line comment saying what changed.

## Before you start: tools you will need

**The browser harness.** `dev/scripts/dev-browser.sh` is gitignored, so git will not show it,
but it exists. Facts that will otherwise cost you a round each:

- It must run **outside the Bash sandbox** (it starts a browser and a local server).
- `dev/scripts/dev-browser.sh setup` once (~190 MB download), then
  `dev/scripts/dev-browser.sh site` serves the repo at `http://localhost:8123/`.
- `shot URL OUT.png --width W --height H` takes a viewport screenshot (defaults 1440×900).
  `eval URL 'expr'` returns the value of a JS expression after the page settles. `console URL`
  lists console errors.
- **The service worker serves the previous build first.** After any edit, run one throwaway
  `eval URL '1'` before trusting a shot or an eval, or take everything twice and trust the
  second.
- `eval` times out at about 60 s. Keep each one small.
- Shots written to `/tmp` cannot be opened by the Read tool. Write them to `dev/shots/` instead.
- When finished: `dev/scripts/dev-browser.sh unsite`.

**Checking a generated page against its generator.** The generators write to `../<page>.html`
relative to the current directory, so run them from inside a `tools/` folder. To check without
touching the real pages, make a scratch folder holding a copy of `tools/`, made with `cp` of the
plain files (`cp tools/*.py tools/*.json tools/*.html tools/*.js "$S/tools/"`; `cp -r tools/`
fails on sandbox device files). Run the generators in `$S/tools`, then
`diff "$S/index.html" index.html` and so on for each page. **Never run `bank.py`**, in a scratch
copy or anywhere else.

Do that once now, before any edit: all six pages should come out identical. If one does not,
stop and tell the user. Someone hand-edited it, and a regenerate would silently revert that.

The six generators, all run from `tools/`:
`python3 build.py && python3 cheatsheet.py && python3 gallery.py && python3 master_build.py && python3 master_cheatsheet.py && python3 master_gallery.py`

---

## Phase 1: four destinations in the site bar

**What changes for the reader.** The bar goes from five links (Patterns, Trainer, Cheat sheet,
Gallery, Check) to four: **Train, Learn, Practise, Check**. Learn is the lesson and the cheat
sheet together. Both of those pages get a two-way **Lesson | Cheat sheet** switch at the top. No
page is removed and no URL changes. Practise is the gallery under a new label.

### 1a. The nav markup, in eight places

The site bar's `<nav>` is written out separately in each of these. Edit every one:

| File | Its page |
|------|----------|
| `tools/template.html` | `index.html` |
| `tools/cheatsheet.py` | `cheatsheet.html` |
| `tools/gallery.py` | `gallery.html` |
| `tools/master_build.py` | `master.html` |
| `tools/master_cheatsheet.py` | `master-cheatsheet.html` |
| `tools/master_gallery.py` | `master-gallery.html` |
| `trainer.html` | itself (hand-written) |
| `check.html` | itself (hand-written) |

Replace the five `<a>` lines with four, in this order:

```html
      <a data-page="trainer" href="trainer.html">Train</a>
      <a data-page="patterns" href="index.html">Learn</a>
      <a data-page="gallery" href="gallery.html">Practise</a>
      <a data-page="check" href="check.html">Check</a>
```

- On the three **master** sources, keep their master hrefs: `master.html` for `patterns` and
  `master-gallery.html` for `gallery`.
- Put `aria-current="page"` on the link for the page being built. On both cheat sheet pages that
  is the **Learn** link (`data-page="patterns"`), because the cheat sheet now lives under Learn.
- Do not change the `.mark` span or anything else in `.sitebar`.

### 1b. The Lesson | Cheat sheet switch, in four generator sources

Insert this as the **first child** of the page header: `<header class="hero">` in
`tools/template.html` and `tools/master_build.py`, and `<header class="cribhead">` in
`tools/cheatsheet.py` and `tools/master_cheatsheet.py`. It goes before the `<p class="kicker">`.

```html
  <div class="viewswitch" role="group" aria-label="Learn: the lesson or the cheat sheet">
    <a data-page="patterns" href="index.html" aria-current="page">Lesson</a>
    <a data-page="cheatsheet" href="cheatsheet.html">Cheat sheet</a>
  </div>
```

- On the master sources the hrefs are `master.html` and `master-cheatsheet.html`.
- `aria-current="page"` goes on the link for the page being built: Lesson on the lesson pages,
  Cheat sheet on the cheat sheet pages.
- Use a `<div>`, **not a `<nav>`.** `site.css` has a bare `nav{position:sticky;…}` rule that
  would make any new `<nav>` sticky and restyle it.

### 1c. `assets/js/tier.js`: Learn stays lit on the cheat sheet; the switch follows the tier

In `paint()`, the loop over `document.querySelectorAll('nav a[data-page]')` sets each link's href
for the current tier and marks the current page. Change it so that:

1. It also covers the new switch: the selector becomes `'nav a[data-page], .viewswitch a[data-page]'`.
2. In the **nav**, the cheat sheet counts as Learn. Add near `PAGES`:
   ```js
   /* The bar has four destinations and the site has five page kinds: the cheat
      sheet lives under Learn, beside the lesson, and lights Learn's link. */
   const NAV_GROUP = { cheatsheet: 'patterns' };
   ```
   For each link, compute
   `const target = a.closest('.viewswitch') ? here : (NAV_GROUP[here] || here);`
   and set `aria-current="page"` when `a.getAttribute('data-page') === target`. Remove it
   otherwise. Inside `.viewswitch` the current link is the page itself; in the nav it is the
   group.

Nothing else in `tier.js` changes. `go()` already carries you to the same page in the other tier,
and the `PAGES` table is unchanged.

### 1d. `assets/css/site.css`: style the switch

Add this after the tier switch block (after the `.chip.mst[aria-pressed="true"]` rule, before the
next `/* ====` banner). It reuses the tier switch's shape:

```css
/* Lesson | Cheat sheet — the two views of Learn. Links rather than buttons:
   each is a page, and with JS off each href is already right for its tier. */
.viewswitch{
  display:inline-flex;border:1px solid #2A3D45;border-radius:999px;padding:2px;margin:0 0 18px;
}
.viewswitch a{
  display:inline-flex;align-items:center;min-height:36px;padding:0 14px;border-radius:999px;
  font-family:var(--mono);font-size:11px;letter-spacing:.1em;text-transform:uppercase;
  color:var(--mist);text-decoration:none;white-space:nowrap;
}
.viewswitch a:hover{color:var(--text)}
.viewswitch a:focus-visible{outline:2px solid var(--amber);outline-offset:2px}
.viewswitch a[aria-current="page"]{background:var(--amber);color:#1A1205;font-weight:500}
body[data-tier="master"] .viewswitch a[aria-current="page"]{background:#C6A9F0;color:#241243}
```

### 1e. Regenerate, check, update the docs, ship

1. Run the six generators from `tools/`. Run `git diff --stat`: only the six generated pages,
   the six sources, `trainer.html`, `check.html`, `tier.js`, `site.css` and later `sw.js` and
   the docs should appear. Read `git diff index.html`: only the nav lines and the new
   `.viewswitch` block should differ.
2. Harness checks:
   - **One-line bar:** on `trainer.html`, `index.html` and `cheatsheet.html` at widths 320,
     390, 768, 1024 and 1440,
     `eval URL 'document.querySelector(".sitebar").getBoundingClientRect().height'` should be
     about 48 everywhere. That is `--bar` in `site.css`, which other rules rely on. If the bar
     got shorter or taller, update `--bar` to the measured value.
   - **All four links reachable at 390 and 320:** the ≤520px bar scrolls sideways with a
     right-edge fade. A faint fade on "Check" when nothing overflows is a known nit; leave it.
   - **Learn stays lit on the cheat sheet:** on `cheatsheet.html`,
     `document.querySelector('.sitebar nav a[aria-current]').textContent` is `Learn`.
   - **The switch follows the tier:** on `cheatsheet.html` with the Master tier set
     (`--pre 'localStorage.setItem("ast-tier","master")'`, then load `index.html`), the
     switch's Cheat sheet href is `master-cheatsheet.html`.
   - **No console errors:** `console URL` is clean for all eight pages.
3. Docs, in the same commit:
   - **`docs/README.md`, "## The cheat sheet", first paragraph.** It says the cheat sheet has
     its own link in the site bar. Rewrite it: it now lives under **Learn**, one press from the
     lesson by the Lesson | Cheat sheet switch at the top of both. Keep the reason it is a page
     of its own: it is the thing you keep open beside the puzzle.
   - **`docs/README.md`, "How the switch works".** Add one or two sentences: the bar's links are
     grouped by `NAV_GROUP` in `tier.js` (the cheat sheet lights Learn), and the `.viewswitch`
     links are retargeted per tier exactly as the nav's are.
   - **`docs/README.md`, "## Words".** Add a bullet saying the site bar names *areas* (Train,
     Learn, Practise, Check) while the pages keep their nouns in prose (the trainer, the lesson
     or reference, the cheat sheet, the gallery, the pattern check). Neither replaces the other.
4. Bump `VERSION`. Stage named paths. Run `bash .githooks/pre-commit`, commit, push.

---

## Phase 2: the trainer's header becomes a status line

**What changes.** The visible "Pattern trainer" heading and its one-sentence standfirst go. The
badge row stays and gains a progress bar ("57 / 81"). The board grows by the height that frees
up. This follows the rule already in `CLAUDE.md`: every line of prose above the board is a line
taken from the grid. **The check page is not touched in this phase.**

### 2a. `trainer.html`

Replace the whole `<header class="thead">…</header>` with:

```html
  <header class="thead">
    <h1 class="sr-only">Pattern trainer</h1>
    <div class="tmeta">
      <span class="badge lvl" id="mLevel">—</span>
      <span class="badge" id="mGivens">—</span>
      <span class="badge" id="mNeeds">—</span>
      <span class="tprog" title="Squares filled"><span class="tprog-bar"><span id="mProgBar"></span></span><span class="tprog-n" id="mProg">— / 81</span></span>
    </div>
  </header>
```

The `<meta name="description">` in `<head>` keeps the sentence for search and link previews.
Leave it.

### 2b. `assets/js/trainer.js`

In `render()`, find the `/* meta */` block (it sets `mLevel`, `mGivens` and `mNeeds` in an
`if (S.capture) … else if (S.puzzle)` chain). Directly **after** that chain, add:

```js
    const filled = S.grid.filter(v => v).length;
    $('mProg').textContent = filled + ' / 81';
    $('mProgBar').style.width = (filled / 81 * 100).toFixed(1) + '%';
```

### 2c. `assets/css/site.css`

Add these near the `.tmeta` rule in the Trainer section:

```css
/* The heading stays for screen readers and the outline; on screen the badge
   row is the whole header, because every line above the board is a line
   taken from it. */
.sr-only{
  position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;
  clip:rect(0 0 0 0);white-space:nowrap;border:0;
}
.tprog{display:inline-flex;align-items:center;gap:8px;flex:1 1 120px;min-width:120px}
.tprog-bar{flex:1 1 auto;height:4px;border-radius:2px;background:#22343C;overflow:hidden}
.tprog-bar > span{display:block;height:100%;width:0;background:var(--amber);transition:width .2s ease}
.tprog-n{font-family:var(--mono);font-size:11px;letter-spacing:.08em;color:var(--mist);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.tprog-bar > span{transition:none}}
```

### 2d. Re-measure `.tplay` (required, not optional)

In the `@media (min-width:1040px)` block, `.tplay`'s width is
`min(100%,620px,max(320px,calc(100vh - 410px)))`. The `410px` was measured with the old header.
It is now too large: the board will come out smaller than it could be.

1. Serve the site. Warm up the service worker, then run at `--width 1440 --height 900`:
   `eval http://localhost:8123/trainer.html '(() => { const r = document.querySelector(".tplay").getBoundingClientRect(); return Math.round(r.bottom) + " of " + innerHeight; })()'`
2. The target is `bottom = innerHeight - 14` (14px of air, matching `top:14px` on the sticky
   column).
3. Work out the slack `s = (innerHeight - 14) - bottom`. The block under the board grows about
   0.4px for each pixel the board grows, so lower the constant by about `s / 1.4`. Re-measure.
   Repeat until `|s| ≤ 2`.
4. Update the long comment above `.tplay`. It names the old figures ("410px", "196px above the
   column", "a one-line standfirst"); replace them with what you measured and say the
   standfirst is gone.
5. Sanity checks:
   - At 1440×1100 the board should hit its 620px cap.
   - At 390×844, no constant applies (it is the min-width:1040px block). The board and both pads
     should still be above the fold. Take a shot and look.

### 2e. Docs, then ship

- **`docs/README.md`, "## The trainer", first paragraph.** "The standfirst on the trainer and
  the check board is one sentence" is no longer true of the trainer. The trainer has a status
  line only (level, givens, what it needs, progress); the check board keeps its one sentence.
  Update the constant's description to the new number.
- **`CLAUDE.md`, the paragraph beginning "The entry text on the trainer and the check board is
  one sentence on purpose".** Same correction: the trainer has no entry text, just the status
  line; the check board keeps one sentence. Keep the reason.
- Bump `VERSION`, run the hook, commit, push.

---

## Phase 3: the coach ladder shows the rungs you have climbed

**What changes.** Today each press of **Show me more** replaces the ladder text, so at level 4
you can no longer see the level 1–3 answers. After this phase, the rungs already revealed stay
listed above the current one, one short line each. The current rung keeps its full text exactly
as now. The tally, the chips and the button row are unchanged, and the button row stays
**above** the ladder (`trainer.html` explains why).

### 3a. `trainer.html`

Change `<p class="ladder" id="ladder">` to `<div class="ladder" id="ladder">`, and its closing
`</p>` to `</div>`. A list cannot sit inside a `<p>`. The ladder is only on this page (`check.html`
and `check.js` do not use it), and its CSS is `.ladder`, not `p.ladder`.

### 3b. `assets/js/trainer.js`, the end of `renderCoach()`

`renderCoach()` ends with a `steps` array of five functions and
`lad.innerHTML = steps[Math.min(S.level, 5) - 1]();`. Keep `steps` exactly as it is. Add a
parallel array of one-line summaries, then build the list:

```js
    /* What each rung already told you, one line each, so the answer to level 1
       is still on screen at level 4. The current rung keeps its full text below. */
    const shorts = [
      () => NAMES[f.id] + (f.digits.length === 1 ? ' on ' + f.digits[0] : ''),
      () => f.region,
      () => f.cells.map(C.cellName).join(' · '),
      () => f.placement
        ? C.cellName(f.placement.cell) + ' is ' + f.placement.digit
        : f.elims.map(e => e.digit + ' from ' + C.cellName(e.cell)).join(', ')
    ];
    const lv = Math.min(S.level, 5);
    let climbed = '';
    if (lv > 1) {
      climbed = '<ol class="rungs">';
      for (let k = 1; k < lv; k++) {
        climbed += '<li><span class="rn">' + k + '</span><span>' + shorts[k - 1]() + '</span></li>';
      }
      climbed += '</ol>';
    }
    lad.innerHTML = climbed + steps[lv - 1]();
```

This replaces only the final `lad.innerHTML = steps[…]()` line. The early returns above it
(capture, Name it, solved, nothing found, level 0) stay as they are.

### 3c. `assets/css/site.css`

Add after the `.ladder .def` rule:

```css
/* The rungs already climbed: set back, one line each, numbered as the ladder
   numbers them, so the current rung under them is still the thing to read. */
.rungs{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:4px}
.rungs li{display:flex;align-items:baseline;gap:8px;font-size:13px;line-height:1.4;color:var(--mist)}
.rungs .rn{
  flex:none;width:18px;height:18px;border-radius:50%;border:1px solid #2A3D45;
  display:inline-grid;place-items:center;font-family:var(--mono);font-size:10px;color:var(--mist);
}
```

### 3d. Check, docs, ship

- **Harness check:** on `trainer.html`, press **Show me more** four times and count the listed
  rungs. Expect 3:
  `eval URL '(() => { for (let i = 0; i < 4; i++) document.getElementById("bMore").click(); return document.querySelectorAll("#ladder .rungs li").length; })()'`
  Also take a shot to see it.
- **Reset:** press **Clear** (`#bClearHint`) and check the ladder goes back to level 0 with no
  list.
- **`docs/README.md`.** Under the coach ladder table ("The coach is a ladder, not an answer"),
  add one sentence: the rungs already revealed stay listed above the current one, one line each.
- Bump `VERSION`, run the hook, commit, push.

---

## Phase 4: "type in the one you are stuck on" up front, and note keys that show their slot

### 4a. The Puzzle panel moves up and carries the import button

The README calls importing "the point of the whole thing", and today it sits inside a collapsed
panel, fourth in the column.

- **`trainer.html`:** move the whole `<section class="coach">` whose heading is **Puzzle** (it
  holds `#bNew`, `#bRestart`, `#bCheckNotes`, `#bClearBase` and `#sTier`) so that it comes
  directly after `<section class="coach" id="coach">…</section>` and before
  `<details class="coach" id="inspector">`. Inside it, directly after its first
  `<div class="coachrow">…</div>`, add:
  ```html
    <button class="tbtn cta" id="bTypeIn" type="button" title="Opens Import and turns the board into the entry surface">Type in the puzzle you are stuck on</button>
  ```
- **`assets/js/trainer.js`:** next to the existing
  `$('bCapture').addEventListener('click', …)` line, add:
  ```js
  /* The same capture, from where a stuck reader looks first. Import opens too,
     because its panel holds the Check it / Cancel buttons capture needs. */
  $('bTypeIn').addEventListener('click', () => { $('importer').open = true; $('bCapture').click(); });
  ```
  Add `'bTypeIn'` to the array of ids disabled during capture (the list beginning
  `['bAutofill', 'bAutoclear', 'bHi', …]`).
- **`assets/css/site.css`:** after `.tbtn:disabled`:
  ```css
  .tbtn.cta{display:block;width:100%;margin-top:10px;padding:12px;border-style:dashed;border-color:var(--amber-ink);color:var(--amber)}
  .tbtn.cta:hover{border-color:var(--amber)}
  ```
- **Check:** press it in the harness (`--pre 'document.getElementById("bTypeIn").click()'`) and
  take a shot. The board should show the capture border, and the Import panel should be open
  with **Check it / Clear grid / Cancel** showing.

### 4b. The notes pad draws each digit in its own slot

The README's reason for the 3×3 pads is that "the 7 is bottom-left" is one fact about the pad
and the square both. This makes the notes pad say so literally: each key's digit sits where that
note sits inside a square.

- **`assets/js/trainer.js`, the pad-building loop** (`for (let d = 1; d <= 9; d++)`, where
  `mk.textContent = d;` is set): replace that line with
  ```js
    mk.innerHTML = '<span class="slot">' + d + '</span>';
    mk.style.setProperty('--c', (d - 1) % 3 + 1);
    mk.style.setProperty('--r', Math.floor((d - 1) / 3) + 1);
    mk.setAttribute('aria-label', 'Note ' + d);
  ```
- **`assets/css/site.css`, after the `.padmark .key{border-style:dashed}` rule:**
  ```css
  /* The digit sits where that note sits in a square: the pad and the square
     share one 3x3, and now the key shows it rather than the README saying it. */
  .padmark .key{grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);font-size:13px;padding:4px}
  .padmark .key .slot{grid-column:var(--c);grid-row:var(--r);line-height:1}
  .padmark .key.noted .slot{text-decoration:line-through}
  .padmark.himode .key.noted .slot{text-decoration:none}
  /* The corner dot would sit on top of the 3's slot. The filled key already
     carries the state, and its fill differs from the bare key in lightness,
     not only in hue. */
  .padmark .key.noted::before{display:none}
  ```
  The `@media (min-width:1040px)` rule `.pad .key{aspect-ratio:1.25;font-size:19px}` would
  override the font size on desktop. Add `.padmark .key{font-size:13px}` inside that same media
  block, after it.
- **Check:**
  - Shots at 390 and 1440: the 1 sits top-left, 5 in the centre and 9 bottom-right of their
    keys.
  - With a square selected and Cross off on, press a note key: it should fill and strike as
    before.
  - Switch to Highlight: the key should fill violet, unstruck.
- **The pads' height must not change.** The keys keep their aspect ratio, so it should not, but
  check `.tplay`'s bottom against the phase 2 measurement and re-measure if it moved.

### 4c. Docs, wrap-up, ship

- **`docs/README.md`:**
  - In "Importing the puzzle you are stuck on", say the button is also in the Puzzle panel, which
    now sits directly under the coach.
  - In the controls section, add a sentence saying the notes pad draws each digit in its own
    slot.
- **Engine check, once:** run the README's engine snippet in the harness against `trainer.html`.
  Drop the `require` lines and read the bank from `SUDOKU_BANK`. Expect
  `solved 32/32 assertions 2047 fails 0`. No phase touches the engine, so a different answer
  means something is badly wrong. Stop and report it.
- **Retire this plan:** `git mv docs/redesign-plan.md docs/archived/redesign-plan.md`. Retired
  documents go to `docs/archived/` in this repo. Include the move in this phase's commit.
- Bump `VERSION`, run the hook, commit, push. Run `dev/scripts/dev-browser.sh unsite`.

---

## Deliberately not in this session

These are in the mockup but left out, each for a reason. Do not do them on the way past.

- **The light theme.** It is most of the mockup's visual change and a session of its own, not a
  stretch goal here:
  - `site.css` uses `color:var(--amber)` for text 44 times, and amber text fails contrast on a
    light ground. Every one needs an ink colour instead.
  - Around 60 literal dark colours need mapping, chiefly `#2A3D45` ×20, `#F4F8F5` ×15 used as
    heading white, `#1D2B33` ×11, `#22343C` ×5, and the `rgba(10,16,20,.9)` bars.
  - `theme-color` is set in eight page heads plus `manifest.webmanifest`, and the
    `apple-mobile-web-app-status-bar-style` is `black`.
  - The board's paper and rule colours were tuned against the dark chrome (see the `--rule`
    comment).
  - The safe route is two commits: semantic tokens with no visual change first, then the flip.
- **A bottom tab bar on phones.** With four short labels the existing bar should fit one line at
  390px, which is the problem a tab bar would solve. A fixed bottom bar also takes ~64px from the
  "board and both pads above the fold" guarantee. Note also that `.sitebar` has
  `container-type` and `backdrop-filter`, either of which traps a `position:fixed` child inside
  the bar.
- **New fonts.** The mockup used Inter and Space Grotesk as stand-ins. Different metrics would
  invalidate both measured `.tplay` constants and the `.minitog` centring measurement.
- **The mockup's board colours.** It tinted the unit amber. The site's blue unit tint, green
  selection, amber pattern and red kill are reasoned out in `site.css`; keep them.
- **A segmented control for difficulty, and a copy-link button in the status line.** Small wins,
  but they rewire existing listeners. Leave them for a later pass.
- **The check page header.** It keeps its h1 and one sentence. If it is changed later, its
  `.check .tplay` constant must be re-measured the same way as phase 2.
