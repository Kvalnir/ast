# Advanced Sudoku Techniques

A static site for getting past the wall in Apple News+ **Challenging** sudoku, and then past the
wall above that. It has **two tiers**, switched from the site bar and remembered between visits:

- **Advanced** — the nine patterns that break the News+ challenging grid. The site's original
  subject, and the tier to read first.
- **Master** — thirteen more for the extreme end of a generator (Good Sudoku's hardest, and the like):
  naked and hidden quads, XYZ-Wings, jellyfish, unique rectangles, BUG+1, finned fish, kites, empty rectangles, colouring, W-Wings, XY-chains,
  and the alternating inference chain that generates most of the others.

It is also a sudoku to play: a new puzzle whenever you want one, at five difficulties, and one a day.

Three pages exist once per tier — the reference, the cheat sheet and the gallery. The trainer and
the pattern check exist once and change what they detect. The switch carries you to the same page
in the other tier where there is one, and re-reads the board where there is not.

The bar reads in the order you would use it: **Learn · Practise · Play · Check**. A lesson, a
drill or a table is **one thing at a time**, with a list of the rest beside it: see *How the
reading pages work*.

- **`index.html`** — the pattern reference. Nine patterns, each taught on one real position with real
  pencil marks: why it works, how to find it step by step, where it goes wrong, tips for spotting
  it, and how to do it in News+. Each ends with the way to practise it. The hidden triple is not one
  of the nine, so it has a lesson and no number. See *How a lesson is written*.
- **`trainer.html`** — **Play**: a full sudoku that never runs out. **New game** makes a puzzle nobody
  has seen at any of five difficulties, with the patterns you name if you name some, and there is
  **one puzzle a day**, the same for everybody. It has a clock, a record of what you have solved, and a
  place for the ones you haven't finished. The board keeps the News+ reflexes, and a **coach** beside
  it names the patterns available in your position, one hint level at a time. You can also
  **import the one you are actually stuck on** — by typing it, or by pasting 81 characters into a box
  that lays them out as a nine-by-nine grid so you can check them against the page.
- **`cheatsheet.html`** — the same nine patterns as a card grid: the trigger that fires each one,
  the deletion it earns, and where it goes wrong. The reference is what you read; this is what you
  keep open beside the puzzle. Each card links back to its full write-up, and its figures are
  miniatures of the same positions.
- **`gallery.html`** — recognition practice. A figure and one question, is the pattern there or
  isn't it, ten to a round and never the same figure twice, one pattern at a time or all of them mixed. Under it nine
  to compare, **six real and three near misses**. Generated: real positions, real detectors, every near miss checked to contain no instance of the technique it is filed under,
  and every real one checked to be a move you would need: nothing cheaper strikes the same marks.
  The XY-Wing, the hardest to spot, has twelve full boards besides, and so does the hidden triple, which
  is not one of the nine and is the easiest pattern on a board to walk past. This is the **Practise** tab.
- **`master.html`**, **`master-cheatsheet.html`**, **`master-gallery.html`** — the same three pages
  for the tier above. The lessons have the same parts in the same order, and end by saying whether
  the technique is worth looking for, since some of them hardly are.
- **`check.html`** — a blank board for the four or five squares you are actually looking at. Copy in
  their pencil marks and digits, name the technique you think it is, and it reads that pattern's
  conditions back one at a time — ticked where what you typed settles them, and named as **yours to check** where
  they cannot be settled from a partial board.

Every position shown, and every elimination claimed, is verified against the puzzle's unique
solution — nothing here is hand-waved.

## Where this stands

Both tiers are finished and in service — nothing here is a sketch or a stub.

- **Advanced.** Nine patterns across five surfaces: the reference, the crib, the gallery, the
  trainer's coach and the check board. `solved 32/32  assertions 2047  fails 0`.
- **Master.** Thirteen more across the same five, switched from the site bar. The first nine of them:
  `puzzles 96  states 5739  assertions 231571  solved 96/96  FAILS 0`, run over the bank and over
  the bank's own transposes and relabellings.
- **Every figure on every page is generated from a verified position**, and every elimination shown
  was checked against that puzzle's own solution before the figure was drawn. The two pages that
  quiz you check something further: a figure captioned *no* is checked to contain no genuine
  instance of the technique it is filed under, and on the gallery a figure captioned *yes* is
  checked to be one you would need, with no cheaper technique on the board striking the same marks.
- **A game.** A year of daily puzzles was made and checked: 365 of 365 found, no two alike, the slowest
  about a second on a laptop. Any other new puzzle is usually ready in well under a second.
- **Offline:** 55 files precached, both tiers, the fonts included, no lazy loading.

What is deliberately absent is a short list, and it is in *Notes on scope*: sets (almost locked
sets, Sue de Coq, death blossom), grouped and finned chains, and search. Each is rarer than the
mistake you would make hunting it.

The only errand that needs more than Python is re-harvesting the master figures, and the JSON is
committed so that redrawing the pages never does. See *Rebuilding the content*.

## Deploying to GitHub Pages

This repo is <https://github.com/Kvalnir/ast>, served at <https://kvalnir.github.io/ast/>.

Working from a fresh clone, do this once — `core.hooksPath` is local config and does **not**
clone, so the PII pre-commit hook is inert until you set it:

```bash
git config core.hooksPath .githooks
```

Setting a new copy up from scratch:

```bash
git init
git add index.html trainer.html cheatsheet.html gallery.html check.html \
        manifest.webmanifest sw.js assets tools \
        .githooks \
        .gitignore .nojekyll docs
git commit -m "Sudoku pattern trainer"
git branch -M main
git remote add origin git@github.com:<you>/<repo>.git
git push -u origin main
```

Name the paths rather than reaching for `git add -A`. On WSL this directory picks up
character-special dotfiles (`.bashrc`, `.gitconfig`, `.mcp.json`, `.claude/` and friends) that
have no business in a public repo; `.gitignore` covers the ones seen so far, but a blanket add is
the wrong habit for a repo whose source is world-readable.

Then **Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)`**.

The site is live a minute or two later. No build step, no dependencies, nothing to install — it is
static files and vanilla JS. `.nojekyll` is present so Pages serves the `assets/` directory
untouched.

## Layout

```
index.html              pattern reference (generated — see tools/)
trainer.html            interactive board, both tiers
cheatsheet.html         one-page crib of the nine (generated — see tools/)
gallery.html            is the pattern there or isn't it: a fresh figure each time, and nine to compare
                        (generated — see tools/)
check.html              scratch board: audit a pattern from a handful of marks, both tiers
master.html             master-tier lessons (generated — see tools/)
master-cheatsheet.html  master-tier crib (generated — see tools/)
master-gallery.html     master-tier drill (generated — see tools/)
manifest.webmanifest    PWA metadata: name, icons, start URL
sw.js                   service worker — precache, offline, update prompt
assets/css/site.css     shared design tokens and all page styles
assets/css/fonts.css    the typeface, and nothing else
assets/css/marks.css    the icons on the buttons, as masks (generated — see tools/signs.py)
assets/fonts/           Rubik, one variable file cut down to the letters the site uses, and its licence
assets/js/core.js       units, peers, candidates, backtracking solver
assets/js/techniques.js the nine detectors, verify() and audit() — see "Three questions" below —
                        and NAME, the display names every page reads
assets/js/bank.js       32 verified puzzles, tagged by technique required
assets/js/import.js     read a puzzle off another screen: validate, derive, tag — and the walk,
                        describe() and tierOf() that a made puzzle is put through as well
assets/js/gen.js        make a puzzle: a worker that deals until the walk needed what was asked, at random
                        or from a seed
assets/js/game.js       what there is to play and how you have done: the five levels, the puzzle in hand
                        for each, today's, and the record
assets/js/replay.js     a game as it was played: writing the moves down, and playing them back
assets/js/prints.js     a puzzle as a picture: who filled each square, and how that is drawn
assets/js/days.js       Day by day: every daily puzzle on a calendar, and the way back to one you missed
assets/js/past.js       what your games say once there are enough: how each level is going, where it stops you, the list
assets/js/lies.js       how a pattern lies, in words and to scale, and never where
assets/js/follow.js     what became of a hint: done, part done, another pattern's, or not what it takes off
assets/js/keep.js       everything this browser remembers, as one parcel: copies of it, and merging two
assets/js/sync.js       the same parcel in a private GitHub repository of yours: fetched, merged, sent back
assets/js/scan.js       a board out of a screenshot: the grid, the digits, the notes
assets/js/digits.js     which digit a small picture is (generated — see tools/digits.py)
assets/js/play-board.js the Play page, first of eleven parts: the position, the squares, the pads, the selection
assets/js/play-moves.js   a digit, a mark, Undo, Autoclear
assets/js/play-coach.js   what the coach sees, a hint's steps, checking your notes
assets/js/play-drills.js  drills, and Name it
assets/js/play-games.js   settings, the saved position, New game
assets/js/play-finish.js  the clock, the solved board and its print, looking back
assets/js/play-record.js  the copy of it all, the record, the list of games
assets/js/play-draw.js    the drawing of it, and what moves
assets/js/play-bring.js   a puzzle typed in, pasted, or read from a picture
assets/js/play-sync.js    when to sync, what to say about it, and what becomes of the board
assets/js/trainer.js      which button and key does what, and the first thing on the board
assets/js/check.js      the scratch board: marks in, conditions out
assets/js/master.js     the master tier's thirteen detectors, plus its audits
assets/js/signs.js      a sign for each pattern (generated — see tools/signs.py)
assets/js/tier.js       the Advanced/Master switch, and which page is which
assets/js/theme.js      System, Light or Dark, set before the first paint
assets/js/motion.js     when things move: pages, moves on the board, hints — see "Motion"
assets/js/views.js      one lesson at a time on the six generated pages, by the address
assets/js/figures.js    checked positions for the Practise page to deal from, and figures-master.js the same
                        for the other tier (generated — see tools/figures.py)
assets/js/fresh.js      a new practice figure out of one of those, and the drawing of it
assets/js/drill.js      the Practise pages asking: yes or no, the score, the mixed round
assets/js/reveal.js     the buttons that show an answer, on the lessons and the galleries
assets/js/pwa.js        service worker registration, update and install prompts
assets/icons/*.png      app icons (generated — see tools/icons.py), and card.png, the picture a shared link
                        shows (tools/card.js, tags in tools/shell.py and by hand in the two other pages)
assets/icons/icon.svg   the same mark as vector, for the tab and the bar (from tools/icons.py too)
tests/                  what to check before a push (Node and a browser; nothing the site needs)
tools/                  Python generators (only needed to rebuild content)
CLAUDE.md               the rules that bite if skipped, for an assistant working in the repo
```

Two things here have two sources of truth, and both are worth knowing about:

- The **difficulty tiers** are decided by `tier_of()` in `tools/bank.py`, which stocks the bank,
  and by `SudokuImport.tierOf()` in `assets/js/import.js`, which tiers an imported or made puzzle
  by the same rule (the trainer and the maker's worker both read it). Derived rather than read off
  the entry, so an import is tiered like a bank puzzle. The JS rule has a fifth answer, *master*,
  for a made puzzle that needs the tier above; the Python engine has no master detectors, so its
  copy of the branch never fires, and is there so the rule reads the same in both places.
- The **technique order**: `rank` in `assets/js/techniques.js`, which the coach and every JS walk
  follow, and `BASIC` and `ADVANCED` in `tools/engine.py`, which tag the bank. They disagreed on
  the swordfish and the XY-Wing until this was written down; see *Rebuilding the content*.

Edit each pair together or they drift.

Technique *names* are deliberately not on that list: `SudokuTech.NAME` and `SudokuMaster.NAME`
are the only places a technique is spelled out, and the trainer, the check board and their chips
all read from them. The Python side has its own titles in `lesson_data.py`, `cheatsheet.py` and
`master_data.py`, which is the one remaining place a rename has to be made twice.

## How the reading pages work

The lesson used to be one column 32,000 pixels long, 35 screens on a laptop and 48 on a phone, with
the first pattern six screens down. Everything a reader wanted was in it, and nothing said where
they were or how to get to the next thing. So the six generated pages are now lists of views with
one on screen.

- **A view is a `<section class="view" id="…">`**, and the address says which one shows:
  `index.html#x-wing` is the X-Wing, and `index.html` is the one marked `data-home`. An address can
  also name something inside a view, like a card on the cheat sheet or the unique rectangle's note.
  Every link made before the pages were split still works, because the anchors are the same ones.
- **`views.js` does it, from the head**, so that a page never paints all of itself first. It also
  keeps the back button honest (each entry in the history remembers how far down it was), moves the
  focus to the new heading, and remembers the last lesson you had open, per tier, for the *Carry
  on* button. With no scripts the views simply follow one another.
- **Hidden views are `hidden="until-found"`** where a browser has it, so searching the page for a
  word still finds it in another lesson and opens that lesson.
- **`shell.py` is the frame**: the head, the site bar, the contents, the foot of a view, the picture
  cards. Contents are given once, as a list in each generator, and the reading order, the previous
  and next links and the strip all come from it. The numbers run 1 to 9 and then 10 to 22.
- **The contents are a column on a wide screen** and, under 1,000px, a strip below the site bar with
  the lesson's name, an arrow each way and the rest behind a press. The strip's height is `--strip`
  in `site.css`. `--bar` and `--strip` are what every landing offset is computed from. The column has
  to fit a laptop without scrolling, at a 900px window.
- **The first view opens with a finished puzzle** as a print, and then the patterns by their signs. Both
  are in *The look* below.
- **A lesson is a board and its argument side by side** (`.pair`), because a paragraph that says r6c2
  is no use with r6c2 off the top of the screen. The way it goes wrong sits under the board, in the
  room the longer column leaves.
- **Every lesson ends in the same place**: *Spot it* (is it one or isn't it), *Find it* (full boards, where
  there are any), *Play it* (a drill on the Play page), then previous and next.

A new view is a section with the class and an id, a line in the generator's `CONTENTS`, and
nothing else. A new lesson is an entry in `lesson_data.py` as well.

## How a lesson is written

All twenty-three are the same page with different words: `lesson.py` lays one out, `lesson_data.py` and
`master_lesson_data.py` hold what they say, and `board.py` draws the board they say it about.

- **One board, and every sentence is about it.** *Why it works* is told on its squares. Each step of
  *How to find it* is a general instruction with a **Here** line under it saying what that step turns
  up on this board, so a reader can follow the method all the way to the answer.
- **The board really is that technique's.** On each, the simpler techniques have run out and this one
  is the next move. `node tools/check-lessons.js` checks that with the trainer's own engine. Among
  boards that pass, take one where the technique does a lot: pointing, claiming, the hidden pair and
  the X-Wing used to remove one or two marks each, which made the point feebly, and now remove four,
  three, eight and five. The master boards are in `master-lessons.json`, apart from the gallery's,
  because on those a pointing pair or a claiming move would often have done the same job.
- **The words are checked against the board.** Before a lesson says that a 6 only fits r4c4 and r4c5,
  it calls `b.spots(...)`, and `b.marks`, `b.empties`, `b.need` and `b.kills` do the same for the other
  things a lesson claims. If the board disagrees the build stops, so changing an example tells you
  which sentences to rewrite.
- **A figure has two faces.** It opens with the pattern up, because the text beside it is about the
  pattern. The button hides it, leaving the board as you'd meet it in a game. Both are one piece of
  markup; `data-state` on the figure says which shows, and the difference is all in `site.css`.
- **Lines only where they mean something**: a link, or two spots in a row. Drawn along a row of full
  squares, a line goes through every digit it passes and looks like crossing out, which is what this
  site uses to mean *removed*. So pairs, triples, pointing and claiming have none, and where there is
  a line each digit cuts it. A segment marked `plain` is grey, for colouring, where the colours are
  the squares'. Four links that are the sides of a rectangle are drawn as one frame round the outside of
  its corners, which crosses nothing.
- **A tip has to help you find it.** Where to look first, what rules a digit out quickly, which squares
  can lose anything at all. The ones with numbers in them are counted, not remembered: from
  `census.py` over 9,600 puzzles, and for the master tier `census-master.js` over 60,000, of which the first
  nine could not finish 17,142. The two quads and the jellyfish are so rare that theirs are over 240,000. The line under each title (*Needed in about 1 puzzle in 7*) is from the same counts.

## Installing it as an app

The site is a PWA, which matters here because a sudoku trainer is something you reach for on a
phone, on a train, without a signal. Open it, then **Add to Home Screen** (iOS Share menu) or take
the **Install** offer the site makes on Chromium browsers. It opens without browser chrome and
starts on the board; everything else is one tap away in the site bar, and all of it works with
the network off. Hold the icon down for **New game** (`trainer.html#new`), **Today's puzzle**
(`trainer.html#daily`) and the cheat sheet.

Two things worth knowing:

- **Everything is precached on the first visit** — all eight pages, the three stylesheets, the
  font, all thirty-five scripts, the manifest and the seven icons: 55 files. Both tiers work
  offline, and so do new puzzles, which are made on the device; there is no lazy loading to go wrong later.
- **A visit is one version from end to end.** Pages come out of that cache like everything else,
  not off the network. They used to be fetched fresh while the scripts and styles came from the
  cache, so the first visit after every deploy was the new page running the old code.

**When you change a precached file, bump `VERSION` in `sw.js`.** The precache is keyed on that
string, and nothing here bumps it for you: without it nobody who has been here before sees the
change, pages included. (The pre-commit hook says so if you forget; it does not stop you.) On the
next visit a returning visitor gets a small "a new version of the site is ready" bar and the new
worker waits until they accept it, or until they have closed every tab of the site — an update
never swaps the code out from under a puzzle in progress.

### What a page may load

This site's own files and nothing else, with one exception on one page. Every page carries a `Content-Security-Policy` in its head
that says so: scripts only from `assets/js`, no request to any other site, no form that posts
anywhere. A puzzle arrives in a link anyone can write, and this
way a mistake in reading one stays a mistake.

The exception is `https://api.github.com`, which `trainer.html` may ask and no other page can: see *The same record on
every device*. It is asked nothing until somebody has put a key in. That key is the one thing here worth stealing, so what
may run on that page matters more than it did. Three consequences when you edit:

- **No inline `<script>` and no `onclick`.** Both are blocked, without a word on the page. A script
  goes in a file, and the file in the precache list. Inline *styles* are allowed, because the
  figures carry their timing in `style` attributes.
- **The font is in `assets/fonts`**, not on Google's servers.
- **The policy is in three heads**: `trainer.html`, `check.html` and `tools/shell.py`, which writes
  the six generated ones. Change one and change them all, but for that one address in `trainer.html`, which
  `files.test.js` holds to being there and nowhere else.

Service workers need a secure context: `https`, or `localhost`. Opening the files with `file://`
gives you the plain site with no offline support, which is a fine way to work on everything else.
To exercise the PWA locally, serve the directory instead:

```bash
python3 -m http.server 8123
```

## The trainer

The page is called **Play** in the site bar and *the trainer* in here and in the code.

**A sudoku that never runs out.** The site used to have thirty-two puzzles and a maker folded away at
the foot of a column. Now **New game**, at the end of the status line, opens one list with everything
there is to play:

- **Today's puzzle.** One a day, the same for everybody, made on your own device from the date: the
  date is the seed (`ast 2026-12-22`), so there is nothing to download and nothing to run out. It
  gets harder through the week: Easy on Monday, Normal on Tuesday and Wednesday, Challenging on
  Thursday and Friday, Extra at the weekend. It changes at midnight where you are.
- **Day by day.** The daily puzzles so far, a month at a time: see below. Its row says how many of this month's are left, today's with
  them (*2 to play*, or *All done* and a tick). It used to say *Open*, which among rows ending in *Solved 3:50* and *Best 4:03* read as a
  puzzle still open.
- **From a screenshot.** The same as the button further down, which on a phone is three screens from the top. The same
  puzzle brought in again takes the place of what is on the board, as the picture is where you have got to with it.
- **A new puzzle**, at five difficulties. Easy needs nothing but singles, Normal adds pairs, triples and
  pointing, Challenging needs one advanced pattern, Extra needs two or more, and Master needs at least
  one pattern from the Master tier. The level you last played is the one that is marked.
- **Unfinished.** Up to six you left part way, newest first: see *Your puzzle is kept*.
- **End game**, at the top, beside the one on the board once you have done something to it. It takes that one off for good,
  neither kept nor counted, and asks for a second press. A new one takes its place under the list, as there is always
  something on the board, and that goes the moment you choose anything else.
- **Pick the patterns it needs**: see *Made to order*.

**Every puzzle is made on the device.** `gen.js` deals random minimal puzzles until one is right. Half
came up within 10ms for Easy, 25ms for Normal, 60ms for Challenging, 35ms for Master and 190ms for
Extra on a laptop, but the slowest took over a second and a phone takes longer, so `game.js` keeps
**one in hand** for each level (`ast:next`), made while nobody is waiting, and a new game is normally on
the board at once. The bank is what a first visit opens on, and where drills come from. **Changing how
`gen.js` deals changes what every seed gives**, so today's puzzle would change under anybody part
way through it, and so would every day on the calendar nobody has done; the one they have open is safe,
because the puzzle itself is saved with the position.

**The clock starts with your first touch** of the board, stops when you leave the tab, and stops after
five minutes with nothing pressed. Press it, or <kbd>P</kbd>, to pause: the board is covered, because a
clock you can stop with the grid in view times nothing. It is off for a drill or a round of Name it,
and *Show the clock* puts it away for good.

**Finishing turns the board into its print**, a square at a time: what was printed, and then yours in the order
you filled them in, so the picture is made the way you made it. It lies over the board exactly, a shape on each
square (`over()` in `prints.js`, `turnOver()` in `play-finish.js`), and **Digits** above it, or a press on it, turns it back.

**Where the pads were is a card**: the time, the hints and mistakes, how
it compares with your best and your average, what the puzzle needed, and another at the same level. It takes the pads'
own room so the page doesn't jump, and can grow past it on a phone when there is a lot to say.

**Every puzzle makes a print.** `prints.js` turns the board into a picture: each digit is an ink, and each
square a shape that says who filled it. A printed digit is a rounded square, one of yours a drop, one the
coach played a dot. The drop's point turns a quarter with each quarter of the game, so two people who
solve the same puzzle in a different order make different pictures. *Your print so far* is beside the board
as you play, the row of 81 above the board is the same inks in the order they went in, and *Share the
print* on the finished card makes a file of it, and *Wallpaper* one the size of the whole screen, with the print
under where a phone's lock screen has its clock. Under the print on the page is what to read it by, `legend()`: that
level's nine inks with their digits, and what each shape says. A print says nothing about the answer that the board doesn't
already show. It is pale by day and deep by night, like the board it came off, and a file you share is
whichever of the two you were looking at.

**Day by day** is the daily puzzles on a calendar (`days.js`), from New game or from your record. Each day has a
sheet in its level's colour: one you finished is that day's print, one you are part way through is as far as you
got, and one you missed is blank until you go back and play it. That needs nothing kept, as the date is the seed,
and the first is 1 December 2026 (`FIRST` in `game.js`). It was 1 January, which was most of a year to catch up on. Anything
finished from before then is still in the record and in *Your prints*. `soFar()` in `days.js` counts a month, for the calendar and for New game. A finished day is kept as 81 letters, one a square, that say
the digit and the shape (`pack()` in `prints.js`), about 150 bytes with its time, for up to 800 days. The puzzle is
in there too, being what was printed, so *Play it again* deals the one you played whatever `gen.js` does since.
Of two copies the first finish is the one that stays. **Days in a row are the ones done on their day**: begun on it and
finished by the end of the next, so going past midnight costs nothing and a day gone back to is printed but not
counted. The grid is six rows whether a month needs them or not, so the arrows stay under your thumb, and on a
phone the day you pressed is held at the foot of the sheet.

**Your record** counts what you solved at each level, how many without a hint or a check of your notes, your average and best, the
days in a row you did today's puzzle, how you're getting on, and the last few you finished, as their prints. It is `ast:record` in this browser.
A time counts only the first time you solve a puzzle and only if the coach played none of it:
a restart is a puzzle you know, and a time with moves played for you isn't yours. Nor does one that was part done when
it was brought in. A level with puzzles solved and none of them timed has dashes, and a line under the table (`#rNoTime`)
says which and why.

**The record is kept so that two of them can be put together.** Each browser has a part of its own, under a
random name (`ast:device`), and only ever adds to that one. Merging takes the larger of two copies of a
part and adds the different parts up, so it comes out the same whichever way round it is done and
however often, and no game is counted twice. `since` is when it was last cleared, and beats anything
older; without it, another copy would bring a cleared record straight back. The same goes for a puzzle
you finished or threw away, which is remembered in `ast:gone`. A browser that is cleared comes back under a new name, so
somebody who does that every day adds a part a day. There was room for sixty, after which the count stood still; now it is a
thousand, kept without their noughts (`thin()`), and none with nothing in it.

**A copy is one file with everything in it**: the record, the unfinished puzzles, the ones you brought in,
which lesson you had open. *Save a copy* sends it to the share sheet on a phone and downloads it anywhere
else, and *Bring one back* merges it with what is there, the settings with it.
Safari clears what a site has stored after a week without a visit, unless the site is on the Home
Screen, which is the reason to have one. `keep.js` does all of it.

**The same record on every device** is that parcel in a private GitHub repository of yours, as `progress.json`: nothing is
asked of GitHub, or of anybody who doesn't want it, until a repository and a key go in under *Keep it safe*. There is still
no server here. `sync.js` does the asking and `play-sync.js` decides when.

- **All the way round**: fetch the file, merge it with what is here, lay the two out here, and send them back if there was
  anything to add. GitHub takes a file only with the `sha` of the one before it, so of two devices at once one is told to look
  again, and does. It does this when the page opens or comes back to the front, when a puzzle is finished or thrown away, and
  when the network comes back.
- **In between, only what is new**: `latest.json`, a few KB, is what the other file hasn't got (`newer()` in `keep.js`), which
  is mostly the puzzle on the board. It goes every twenty seconds while there is something new and on the way out, without
  looking first (`dash()`), and whoever looks next puts it in with the rest. The whole file is too much to send every few
  moves, and a page that is closing may send 64K and no more. Closing a tab gets it there; a browser that is shut down all at
  once may not, which is why it doesn't only go at the end.
- **Each time is a commit**, named after the device, so every version there has been is still there.
- **The board** goes on from where the last device left it. The same puzzle further on elsewhere takes its place, one finished
  or ended elsewhere comes off, and a board with nothing done to it gives way to whatever you were last doing. One you have
  started stays, and the other goes with the unfinished ones. A digit put in while the answer is on its way doesn't make an old
  board the newer one (`early`). While the board is lent to typing a puzzle in, looking back or Name it, it waits.
- **Clearing the record clears it everywhere**, as the newest clearing wins. Not when a browser first joins, or one that had
  been cleared would throw away what the new one brings (`join`).
- **The key** is a fine-grained one for that repository alone, with *Contents* set to read and write. It is in `ast:sync`, goes
  out in one header, and is never in a parcel, a saved copy, a link, the file or a message; a test looks. The older kind of
  key opens everything its owner has, so it is turned down without being tried, and so is a repository that is public.
- **The settings are the same everywhere**, each by itself: the last one to be changed, on any device, is what they all have.
  `ast:likes` keeps when each was changed, beside the value in the place each has always been (`LIKE` in `keep.js` is the list,
  with what each was to begin with and what it may be). One that nobody has touched has no say, and one that was already
  different when this began goes to the others but beats none of them. Light or dark and the Advanced and Master switch are in it. A page
  that is in one tier only turns the switch by being opened, which is nobody's choice, so a press is written down apart
  (`ast:chose`, in `tier.js`) and only that goes. A browser that joins takes what the others have. A save writes only what was
  changed in that tab (`saveSettings()`), and `putOn()` in `play-games.js` is what puts on the page whatever came from somewhere else.
  Anything on `kvalnir.github.io` shares this site's storage, so any page published there could read it.
- **Nothing is written over that this page can't read**: another `progress.json`, or one from a later version of this.
- The file is about 100 KB, most of it the last twenty games move by move, and could reach about 800, a third of it the lines
  for three thousand games. GitHub hands over up to a megabyte this way.

It has been connected to the real GitHub from an iPhone, Chrome and Edge. The tests (`sync.test.js`) have a stand-in for it, as
a key has no business in this repository.

**Look back** plays a finished game again a move at a time, from the finished card or from *Your prints*, with
the coach reading each board as it was. It picks out the three places you stopped longest (twenty seconds
or more) and says what was there to find at the time, or that a wrong digit or a lost note was the
reason. The moves are written down by comparing the board with the last one (`replay.js`), so nothing that
makes a move knows about it, and a whole game is two or three kilobytes. Undo goes back to the shorter
list, so what you see is the way you got there and not the wrong turns, though the time they took still
counts. It borrows the board as typing a puzzle in does and gives it back afterwards.

**Every game is a line** (`past` in the record, `readLine()` in `game.js`): when, the level, how long, whether the time counts,
hints, checks and mistakes, what it needed, and where it stopped you. Only the last twenty are kept move by move, and before
this the rest were nothing but a count. It is about a hundred letters a game and there is room for three thousand. One second is one
game, so two copies of the list go together by that, and of two lines for the same second the one that knows more is kept. A
finished game with no line is given one from what is left of it (`missing()`): that is how the games from before got theirs, and
what they can't say is a `?`.

`past.js` puts them side by side, and says nothing until there are enough:

- **How you're getting on**, from six timed games at a level: the last few against as many before them, ten at the most, and
  a picture of the last twenty. A column is a game, solid with no hints and open with some, and the one you point at, tap or
  go to with the arrows is said underneath. It is one ink and no key but that sentence.
- **Where it stops you**: what *Look back* finds in one game, the three longest stops and what was there, added up over the last
  forty and put in order of the time it came to. The coach has to read three boards for it, so it is done a few
  seconds after the finish (`readRests()` in `play-finish.js`) and written into the line.
- **Every game** is the list, drawn when it is opened and thirty at a time.

**What you've needed help with** goes by the last ten times each technique was there to be found: a puzzle in which the coach
named it, or a round of Name it you got wrong, against the puzzles that needed it and rounds you got right with no help
(`tries` in the record). Five in a row without help and it moves to **You've got these**, and one with brings it back. It used to go by
every time there had ever been, so one hint was on the list for good. Practise is the same with the last twelve figures
(`looks`). Each has its lesson and either a new puzzle made to need it or, for the pairs and pointing, a drill. One
puzzle counts once, however many steps you take.

**What a puzzle needs is not shown until you ask.** It used to sit in the status line, which gave away
the thing you were there to find. **What does it need?** in *This puzzle* says, and the finished card
says anyway.

**The board is on the first screen.** The trainer has no entry text, only a status line (level,
clock, squares filled, New game; on a phone without the count, so it stays one
line) and the row of 81 under it. The check board's heading and its one sentence are at the top of the
column beside it, or above it on a phone. The hint line
under the pads is kept to one line down to the 320px board floor, so that on a phone the whole
board and both pads fit above the fold and on a laptop the board is as large as the window
allows. The explanation of *why* the controls are the way they are lives here and in the
tooltips, not above the board — every line of prose up there is a line taken from the grid on
every visit. The board's size on a wide screen is a measured constant in `site.css` (`--rest` on `.tplay`,
currently 344px, which is right for the check page too); re-measure it if anything in the column changes
height, and the comment there says how. Under a window about 790px tall the column holds at 450px, so
the two pads and the tools stay in one row, and only the board shrinks. The
board's mat sticks 6px under the site bar, not under the window's edge, and the grid keeps 46px
of the page's foot inside it so the board can stay stuck to the last screen of scrolling.

**It keeps the News+ reflexes that matter.** Autofill, per-square Autocheck, notes in fixed 3×3
slots, and — importantly — notes cleared on entry *before* the entry is judged. Enter a wrong digit
and you will watch it get flagged **and** destroy a dozen notes, exactly as the app does. Undo
restores both. Practising on a board with different reflexes would be practising the wrong thing.

**The controls deliberately go further.** News+ has one keypad and a Pen/Notes switch, which is the
thing you are working around rather than a thing worth copying: it makes every press a question you
answer twice. So there are two pads, one job each — **notes on the left, digits on the right** — and
the tools between them. Both are 3×3 because the notes inside a square are laid out on the same 3×3
in the same order, which makes "the 7 is bottom-left" one fact rather than two. The notes pad
is drawn as that square made large, a single tile ruled in nine with each digit where the note sits, and the
other is nine keys with a big digit on each. They were both nine keys once, and with a square selected, when most
of both goes out, what was left was the same grey digits twice.

**On a phone the keys get what the rest can spare.** `--key` in the phone rules comes from the screen's width and is
a hair under square: 54 on a 6.3 inch iPhone, where the redesign had left 46. The board, the pads, the tools and the hint line have to end above
the home bar with the site opened from the home screen, so anything added to that column is taken from the keys.
`layout.test.js` measures it.

**On its side a phone has the board on the left**, as tall as the screen, and everything that goes over and under it on the
right. Before that the board was wider than the screen is tall and the pads were below it, so the two were never seen
together. With under 800px the tools go under the pads, as they do on a phone upright, because a 6.3 inch iPhone gives a page
750 of its 874: the end with the clock in it is kept clear.

With nothing selected, the right pad lights that digit across the board instead. That is the one
place the old rule survives, and it is what the focus square on a note means everywhere else. With several squares
selected it lets go of them and lights the digit too.

**The row, column and box of the square you're on are tinted**: the one you have selected or, with
nothing selected, the one the mouse is over. The mouse's goes quiet while the coach has a picture on
the board and once the puzzle is solved, and two squares selected tint nothing, because between them
they see most of the board. *Highlight row, column and box* in Settings turns it off. The colour is
`--b-peer`, and it has to stay apart from two others: the printed digits' tint and the coach's blue
row. In the dark theme it was once a colour difference of 0.6 from the first, where 1 is about the
least anyone can see, so the highlight was on and nobody knew. It is over 5 from both now.

**Two-mark**, over the right pad, is the same seek asked about a shape rather than a
digit: every square not down to exactly two live notes steps back, the way a square that cannot
hold the lit digit does. It exists for the XY-Wing, the one Advanced pattern the digit highlight
cannot find — its hinge and both wings are two-mark squares, and scanning for those is the first
step of the hunt. Both at once is the second step: with a digit lit as well, only the two-mark
squares still holding it stay white, and those are the only squares a wing can be. It stays on
across puzzles, because you switch it on for a hunt and a drill is several hunts in a row.

**A selection is a set.** Drag across the board, with a finger or a mouse, and every empty square you cross is
in it. One with a digit in it, printed or yours, is passed over, and so is the one you started on: several squares are
for marking, and a digit has no marks. To have one in the selection, tap it. That is how to take several digits back
at once in Erase: **multi** on, and tap them. A tap moves it to one square, a tap on a selected square takes that one off and leaves the
others, and a drag that starts on a selected square carries on from the ones you have. The **multi**
toggle over the left pad, or a held <kbd>Shift</kbd> or <kbd>Ctrl</kbd>, makes a tap or a drag
add instead, for squares that aren't next to each other. One-square play still costs one tap, because
writing a digit with the pads lets go of the selection.

**A bar between the board and the pads lets go of it**: *Deselect*, or *Deselect all*, there only while something
is selected. On a phone it is as tall as a finger and runs from **multi** to **Two-mark**, in the place of the two
captions, so nothing moves when it comes. Tapping anywhere else has always done the same, but on a phone the board
and the pads are the whole screen, and the one place left to tap was a line of small print at the bottom of it.

**Tap anywhere else and it's gone** as well: the hint line under the pads, the status line, the
margins, the words in the panels. What keeps it is anything you can press, the pads and the gaps between
their keys, and the report under *Read the board*. <kbd>Esc</kbd> clears it too. With nothing selected, a
tap away puts out the lit digit. It goes when the finger
lifts and only if it didn't move, so scrolling down to the coach keeps what you gathered.

Both boards share this, and it is `picking()` in `core.js`. Three things in it were learned the hard way:

- **A finger on the board can't also scroll the page**, and the browser decides which as the finger
  lands. That is `touch-action` on `.board`. It used to be set by the script on the way in, which is too
  late: a drag with **multi** on picked up one square on a real phone and nobody could tell from a
  mouse. The pads and everything below still scroll, two fingers still zoom, and on a phone too small to have the
  pads beside the board on its side, a drag up or down scrolls and one along a row selects.
- **Only a square's middle counts in a drag**, or a diagonal picks up the squares whose corners it clips.
- **The path is walked between events**, or a quick flick along a row misses some.

The pen writes into one square. With several selected a number on it can't be meant for them, because the same digit in
two of them is never a legal position, so it lets go of them all and lights that number: you have finished with those
and are looking for the next thing. It lights it even if it was lit already, and writes nothing, so there is nothing to
undo. It used to refuse, with a message, and left you to clear the squares yourself. Erase is the exception, on both
boards: there the right pad takes back the digits you wrote in all of them. The left pad is the one that marks several
at once.

**A number you lit stays lit while you write others.** You are looking for 7s, see a square that can only be a 6, and
write it: you haven't finished with the 7s. Until v126 the light went to whatever was written last. Tapping a digit on
the board is asking for its number just as the pen is. The light still goes along with what you write when nobody asked for
it: nothing was lit, or what was had come along the same way or with an arrow key, or you tapped a digit and wrote over it,
or all nine are in and there is nothing left to look for. That is `light()` in `play-board.js`, with `S.litBy` for
who lit it, and `enter()` in `play-moves.js`. On the check board writing has never touched the light.

**On the left pad a tap crosses off and a hold highlights**, and the same again takes it back. On the pen a tap
writes and a hold highlights, just as on the left: the number is amber in every square selected, they stay
selected, and nothing is written. It is a shortcut, and nothing on the page mentions it: the left pad is the one for
highlighting. With nothing selected it lights the number, as a tap does. There is no hold in
Erase or while a puzzle is being typed in, and a long press is a tap. The hold
(400ms) lands while the finger is still down, so you see it; a finger that moves is scrolling and does
neither. The buttons are there to do it by hand, or for a run of highlights: they choose what a *tap*
does, and the caption above the pad names it. A hold highlights whichever is on, so that it always
means the one thing. A key wears its mark as the squares do, amber or set back under a red stroke. A square can't show a highlight on a note that is crossed off, so highlighting
one brings the note back. One or two squares were pointed at, so both get it, whatever state they are in.
With more selected, as after a drag down a row, those crossed off are passed over unless all of them are.

It is `tapOrHold()` in `play-board.js`. A click is what counts as a tap, so <kbd>Enter</kbd> on a key is one too,
and the click some phones send after a long press is ignored. The pads can't be selected as text, because
iOS answers a long press by selecting whatever words are nearest, and Android's long-press menu is held
back. The tests press with Chromium's touch input, so Safari on a phone is the one to try by hand after
changing any of it.

| Mode | A tap on the left pad | The right pad |
|------|-----------------------|---------------|
| **Cross off** | Strikes a note out. A real elimination — the coach reads notes *minus* crossed-off — but drawn rather than deleted, so crossing it again puts it back | Writes the digit |
| **Highlight** | Marks a note in amber. Two of a digit in one box cross off the rest of them there, and along the line they share | Writes the digit |
| **Erase** | Removes the note outright | Takes back a digit you wrote, and the notes it covered come back, as pressing the same digit twice does |

**Highlight two of a digit in a box and the rest of them there are crossed off.** The two say the digit is
one of them. Where they are in one row or column, the rest along that go too, so it is a pointing pair and
a claiming one at once. Two in a line but in different boxes do nothing. They did for a day, and a pair in
one box above a pair in another was read as two more pairs down the columns, which cleared a third box
nobody had looked at. Three or more do the same, selected together; one at a time, the second would
cross the third off, and a hold on that brings it back. It is `ruleOut()`, and it takes your word for it: nothing
checks that the two you chose were the only two, any more than when you cross notes off by hand. **Check my
notes** will say if a true digit went. **Autoclear** goes on to fill what it forces in the pair's own box and
no other: along the line the rule reaches into two boxes more, and a square that comes down to one there is
left for you to find. Only what a press has just lit counts, so a note you have put back stays back while the
pair is still selected with something else. **The newest pair is the one that is believed.** Two held together are
the pair, and one held alone makes a pair with whatever is amber in its box already. A highlight from before
saves nothing, in the box or further along the line, unless it was selected along with the pair. Until v91 a
highlighted 6 from an older pair was left standing in the next box, and until v92 one in the same box made three of
the two you had just held, so their row wasn't cleared. To change your mind, hold the one you are keeping and the
one that was crossed off. Several held along one line and in more boxes than one are about the line: the digit is
in only one of them, so no box is told anything. The coach's note says which row, column or box was cleared. It is one
Undo, highlight and all. Taking a highlight off later brings nothing back, since you clear highlights when
you've finished with them. On a board of your own notes the rest are rubbed out, as nothing is crossed off
there. Highlighting to follow a chain is the case it doesn't suit, and *Two highlighted cross off the rest*
in Settings turns it off.

**The left pad shows what the selected squares have.** Select one square or several and only the numbers noted
in them stay lit; the rest fade to a trace, in the same places, because
where a number is on the pad is how a thumb finds it. The trace is faint on purpose (between 2 and 3 to 1): at a
contrast that reads easily the pad still looked full. A crossed-off note stays, as it can
be put back. It goes by what is written, never by the answer, so a
note you removed by mistake goes out too. A filled square has no notes, so all nine do. When you are writing your own
notes the pad stays lit, since every number is one you could write.

**The right pad shows what the board has left**, whatever is selected: every digit still to place, with a dot under it for
each one to go. A digit goes back only when all nine are down. Until v119 the pen faded along with the left pad, dots and
all, so it said a second time what was in the squares, and how many 7s were left was something you had to deselect to see.
The one time it follows the selection is in Erase, where the digits you can take back are red and the others step
back, still with their dots.

**With several selected, a key at full strength is true of all of them, and one at half is true of some.** It wears
the strongest thing its number is in any of them (highlighted, or else still in, or else crossed off), and where that
isn't so in every one its colour and its digit are half as strong (`.some`). So a 7 highlighted in one square of
two is a dim amber key. Until v115 it was full amber if the other had no 7, and not amber at all if the other had one that
wasn't highlighted. In Erase it says how many have the note, and the check board's left pad does the same with its marks.
Only the empty squares count.

A key is struck through only for a note that is crossed off, and it is quieter than one still in: a third of the key's
colour, and a digit a step above the ones the squares haven't got. Loudest first, the left pad goes highlighted, still in,
crossed off, not there. Until v117 crossed off was a solid pale key, the brightest thing on the pad at night after amber (5.5 to 1,
where a note still in was 1.6). One you wrote yourself still fills its key grey without the stroke, here and on the check page.

One press decides its direction from the whole selection: if every selected square already carries
the mark it comes off, otherwise it goes on. That is what makes a second press clear a highlight,
and it stops a mixed selection flickering half on and half off.

**Crossing off rather than deleting is the point of the split.** An elimination you can see is an
elimination you can check, argue with, and take back without unwinding history — and **Check my
notes** can tell you that you struck a true digit while it is still one press from being restored.
Automatic removal doesn't leave a mark, because that is the board keeping itself rather than a
deduction of yours, and a grid wearing three dozen automatic cross-offs would bury the handful you made
by hand.

**A digit covers notes, and gives them back.** Writing one hides the notes in its square and that digit in
the squares round it. Take it out again, or write another over it, and exactly those come back, crossed off
or highlighted as they were, so a slip put right leaves the board as if it had never been made. Until v92
they were deleted. Five slips, each put right straight away, left ten squares without their true digit, and
Autoclear would go on to write a wrong one from what was left. That is the fault the News+ page warns about.
It is `cover()` and `uncover()` in `core.js`, for both boards, and what is under each square is kept with the
position. One exception: where the notes that come back would only force the same digit again, the square
gets every note it could have, since taking it out says that what led to it was wrong. What Autoclear went
on to fill because of a digit stays, and Undo is what takes that back.

**A lit digit sorts the squares by colour, not by fading the ink.** Its own squares and its chips among
the notes are one blue, the squares it can't go in turn grey, and the ones it can still go in stay
white. At night, where there is no white to stay, the ones it can go in come up light (`--b-open`) and the rest go
dark, and the notes in the light ones are lighter to match. For the first weeks of the dark board they were a shade
apart, 1.2 to 1, and the same board that could be scanned by day had to be read by night. It is 2.2 now. This
outranks the tint on your row, column and box. The two apps this was compared with each do half of that: News+ has one green and leaves
everything else alone, and Good Sudoku shades the squares that are ruled out. This used to fade the
ruled-out squares' notes to a quarter, and you couldn't read the ones you were looking past, which are
half of any pattern. They only step back a little now, and the squares you have selected not at all.
At night the blue is a light one with dark ink on it (`--b-hit`, `--b-hit-ink`), as a highlight is. It was a darker
blue with light ink, which is what the notes round it are too, and the lit ones could not be picked out. It is the
same blue as by day.

**A blue chip means the lit digit, and every one of the lit digit has it. An amber one is your highlight**: you are
marking a pattern, and amber is the pattern everywhere on the site. The two are not equals, because a lit digit is
a question (*where are the 4s?*) and has to be answered at a glance:

- A note that is both is blue like the rest of its digit, with a ring round the outside, a brighter amber than the
  chips are (`--b-ring`), since a line that thin looks duller than a tile of the same colour. It is .11em wide and can't be much more: at .13em it
  runs into the note beside it, and a screenshot of the board is misread. Inside the chip it touches the digit, which is worse. It was amber with a
  blue edge for a day, and on a board with two dozen highlights the 4s could not be told from the other amber chips:
  a row with three of them looked as if it had one.
- While a digit is lit, your highlights on the others go quiet (`--b-hi-back`), and come back when it is put out. With
  **Two-mark** on, the ones in the squares it rules out do.

Until December 2026 a highlight was violet ink with no chip, so the lit digit had the only filled chips on the board.
A highlight is a chip now because it is easier to find when it is what you are looking for, which is why it has to
give way when it isn't. Where the coach is pointing at a note, the coach's chip stays and the highlight is an amber
ring round it.
A crossed-off note is pale grey under a soft red stroke: out of the way of the ones still in, and not
the coach's hard red on a red square.

**Notes are as large as three to a square can be**: 10.7px on a phone, near enough what News+ prints.
They were 8 until December 2026, and no change of colour made up for it.

**Autoclear**, on by default, fills any square whose notes have come down to one — inside the box
you just changed, and nowhere else. It runs again for whatever that forces in the same box, so one
entry can still finish most of a box, but a square forced three boxes away is left standing: that
is a square you were not looking at, and filling it takes the puzzle away rather than tidying up
behind you. The entered digit still comes off its peers' notes across the whole board, which is
what leaves the next box forced for you to find. It reads *your* notes rather than the solution, so
a candidate you wrongly rubbed out gets written in and Autocheck marks it red where it lands; the
alternative is a helper that quietly knows better than you. The whole cascade sits inside the
snapshot of the entry that caused it, so it is one press of Undo. It stops at a digit that has been struck
out, whoever wrote it, and never writes one that is in the row, column or box already. Switching the toggle on is the
one pass that reads the whole board — a deliberate press, with no box it could call yours.

**Clear the basics** plays out every single, pointing pair, claiming and subset from where you are
and stops at the first advanced pattern. It refuses rather than guesses: a wrong digit on the
board, or a note that has lost its true digit, stops it before it can prove a false single and
build on it. The coach does the same: while a digit is struck out it has nothing to say except to put
that right.

**The coach never offers a move that rests on a mistake.** With Autocheck off, or a true note gone, the board has patterns
on it that aren't there: one note crossed off by mistake and the first hint was wrong 6 times in 100, one wrong digit and
it was 12. So `trusted()` in `play-coach.js` looks twice on such a board, at it as it stands and at the same one put right,
and offers only what is on both. It keeps quiet about why until you ask for a hint, when it says something is wrong
and how many moves it is leaving out. That is the only thing it says that you hadn't asked **Check my notes** for, and it says it
because the alternative is a naked single in plain sight that the coach seems not to see. If nothing at all is left that it would trust
it says so at once. **Read the board** still names what you point at, and adds not to play it. A note that a digit on the board already
rules out, which stays in sight with *Clear notes on entry* off, isn't a note to the coach at all.

**Check my notes** marks the squares whose notes have lost their true digit, and pressing that digit on the
left pad puts it back, whether it was crossed off, rubbed out or never written. The others stay marked until they
are done. A square with no notes left at all has lost its true one too, except on a board of your own notes, where
it is one you haven't got to. If a wrong digit is what took them, it says so.

**Fix the board** does all of that at once: the wrong digits come out, which gives back what they covered, and the
true digit goes back into the notes of any square still without it. Your other cross-offs and highlights stay, it
says square by square what it did, and one Undo takes it back. The button sits under the coach's message and is only
there while something is marked wrong: a digit struck out by Autocheck, or what **Check my notes** found. A note that
is gone without your having asked stays a secret until you do. It is `fixBoard()` in `play-coach.js`.

**The page's script is ten files** that share one board, listed at the top of `play-board.js`. Each takes what it needs
at its head and gives what the others use at its foot, so that is where to look for what depends on what: `P.before` is
what an earlier part gave, and `P.later` a function in one the page hasn't loaded yet. Two parts giving one name, or one
asking for a name nobody gives, stops the page at once. As one script of 3,600 lines the second of two functions with the
same name quietly won, and Undo went out to everybody with nothing to go back to. A variable that changes stays in its own
part, and another part asks for it through a function (`waitingFor()`, `drawStill()`); what is shared and changes is `S`.

**It is fully playable from the keyboard.** The board is one stop on the way through the page with
<kbd>Tab</kbd>, not eighty-one, and a screen reader is told the row, the column, the digit and the
notes of the square you are on.

| Key | Does |
|-----|------|
| <kbd>1</kbd>–<kbd>9</kbd> | Write the digit, or light it if no square is selected (number row or numpad) |
| <kbd>Shift</kbd>+<kbd>1</kbd>–<kbd>9</kbd> | A tap on the left pad instead: cross off, highlight or erase the note, whichever button is on |
| <kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> | Move the selection, stopping at the edges. With nothing selected it starts from a corner |
| <kbd>Esc</kbd> | Put the pads back if the coach is in their place, then drop the selection, then the lit digit, then leave Read the board |
| <kbd>Backspace</kbd> | Take back the digit, and the notes it covered come back |
| <kbd>N</kbd> | Cycle Cross off → Highlight → Erase, which is how to highlight without a hold |
| <kbd>M</kbd> | Select multiple on or off |
| <kbd>T</kbd> | Two-mark on or off — every square not down to two notes steps back |
| <kbd>H</kbd> | Show me more — the next step of the hint |
| <kbd>C</kbd> | With a hint drawn on the board, between the coach’s drawing and your own board |
| <kbd>P</kbd> | Pause the clock, or carry on |
| <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> | Undo, notes and marks included |
| <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>, or <kbd>Ctrl</kbd>+<kbd>Y</kbd> | Redo what Undo took away. A new move drops it. There is no button for it: it took room from the keys and wasn’t needed |

<kbd>Shift</kbd> is read off `event.code` rather than `event.key`, because shift+5 arrives as `%`. A digit
key held down counts once: its repeats would put a mark on and off again.

These belong to the board, and only to the board: while the caret is in a text field — the digit
box, most of all — every key is that field's, so an 81-character string types in whole.

**The coach is a ladder, not an answer.** Findings escalate only as far as you ask:

| Step | What you get |
|-------|--------------|
| none | Cheapest move available, by name. Advanced patterns also present, listed separately. |
| Name | Which technique, and on which digit |
| Pattern | How it lies: which way round it is, how far apart its squares are and in which direction, in words and drawn to scale, but not where on the board |
| Where | Which unit to look in — tinted on the board |
| Squares | The pattern squares, in amber, with the connecting geometry drawn over them |
| Goes | The candidates it kills, struck in red |
| Why | Why it works, linked to the full write-up |

`STEP` in `play-board.js` numbers them, and the six buttons in `trainer.html` and `score()` in `motion.js` follow it. The row of six under the buttons is where
the hint has got to, and any step already opened can be pressed to go back to it. **Going back is free.** How far each
hint has been opened is kept with the puzzle (`tally.opened`), so a step counts once, and so does coming back to a hint
you cleared. What the pattern *is* used to be there at the first step and gone from the second, which is the moment you
want it. It is now behind *What’s a Skyscraper?* at every step, and stays open once you open it. That is over the words and not
under them, so it is always in the same place, and on a phone it opens right under the board it is about.

**Pattern** is for knowing what to look for before you know where. The skyscrapers in the bank lie in fifty-nine
different ways, and a wing can be next to its hinge or eight squares off, and the name helps with none of that.
`lies.js` says it and draws it. The drawing of a skyscraper can be slid to about thirty-five places on a board, and
which of them it is, is still yours to find. With the edges of the boxes on it there would be a handful, so they aren't
drawn, and neither the words nor the drawing says which row, column or box. A move of one square has no Pattern step.
`engine.test.js` reads the words back into squares for everything the coach finds in the bank and wants the same ones.

**Coach / My board**, between the board and the pads, is there while a hint has something drawn. *My board* is your
position as if there were no hint: your marks, your colours and the digit you had lit, with the coach's words still
beside it. The coach used to light its own digit over yours and leave it lit when you cleared the hint, and your
crossed-off notes faded with everything else. It now borrows the light: `S.lit` is yours, `S.focus` is what is lit, and
touching the light while a hint is up takes it back.

**What became of a hint** is `follow.js`. The coach used to look for the pattern again after every move. Cross off the last
digit it takes and it isn't there to find, so it said nothing and went on to the next, and on most boards the next has the same
name: three hints in four have another of their kind on the board with them. So the hint itself is kept (`S.hint`), with
everything it takes off, until it is done or you ask for another, and every press of yours is held against it:

| It says | When |
|---|---|
| **Done** | Everything it takes off is off, or its digit is in. *Done for you* if that was Apply it |
| **1 of 2** | Some of it is, and how much there is to go |
| **Another one** | Right, but a different pattern takes that off: which, and whether there is more of it |
| **Not this one** | The hint doesn't take that off, and neither does anything else the coach can see |

In two words on the button between the board and the pads, which opens the coach, and in full over the words of the
hint. It never says whether a note was the true one, only whether the hint takes it. When it is done the board is
yours again, the words go to why it works, *Coach* shows the finished pattern as it was, and every step is
there to read for nothing. The next thing you do to the board is the end of it, and a highlight isn't one.

- A pair that shares a row and a box is two hints with the same squares and the same name, and different digits to cross
  off. The region tells them apart: `same()`.
- About one pattern in twenty-five can't be found once it is half done: half a unique rectangle isn't one. The hint stays up
  all the same, as what it takes off is no less true.
- A slip can make Autoclear fill one of the hint's squares. Then the slip is the news, not that the pattern has gone, and it
  is said over *Put this right first* too.
- Clear puts the hint away and it speaks only of its own after that. It is kept with the puzzle, in hand and not on the screen.
- Undo has the hint as it was before the press, but not how far you have read it.
- On a board of your own notes it says nothing about crossing off. A note that isn't there may be one you never wrote.

Playing this at random turned up something older. A square with every note crossed off is read as if none were, so the coach could
offer what you had just done there, again and again. `trusted()` now leaves out anything already off, and counts such a square as a
lost note, which *Check my notes* always did.

**On a screen with no room beside the board** (under 1040px) the coach's words were five hundred pixels below it, so you
could read a hint or look at it. **Hint**, between the board and the pads, brings the buttons, the steps and the words up
where the pads are. *Back to the pads* leaves the hint drawn and gives you the keys; so does tapping a square, as a
square is no use without them. It is the same block of the page moved from one place to the other (`#hint`, `renderCard()`), so there is
no second copy to keep in step. It sits over the pads and they keep their room under it, so nothing below jumps.

Set **Coach** to *Off* to hunt unaided, *Names only* to know a technique exists without knowing
where, or *Names + counts* to see how many of each. Knowing an X-Wing is on the board turns an
unbounded search into a bounded one, which is the whole problem; the counts tell you whether the
one you found is the only one. Clicking a technique picks it, and clicking it again walks to its
next instance.

**Notes arrive with the puzzle**, unless you say otherwise. The coach cannot read a position without
notes, and on a drill they are the point. But writing your own is half of playing for its own sake, so
**Start with the notes filled in** in New game can be switched off, and then the board opens empty: the
left pad's first mode is **Write**, a digit you enter still comes off the notes of the squares it sees,
and Autoclear has nothing to go on, so its button is away. Holding a key on either pad highlights a note you have
written, and doesn't write one. The coach still works. While the notes are
yours it reads the ones the digits allow instead, so it never takes a note you haven't written yet for
one you ruled out, and if you ask it to play a note move it fills them in first and says so.
**Autofill** does the same when you have had enough, and from there it is the ordinary board. On that one it puts
every note back and clears every mark, and it is grey, as Undo is, while there is nothing for it to do. It sits
between two switches, and on a new board, where every note is in already, a press on it looked like a third that
was broken.

**Read the board** is the coach asked backwards. Turn it on, select the squares you think make a
pattern, and it says what they are — including a pattern read correctly that kills nothing, which
the coach itself can never mention because every detector past the singles drops a finding with no
eliminations. It also names what you nearly had: "there is an X-Wing on 6 here, but it also needs
r7c2". While it is on, clicking a technique chip draws its geometry rather than naming it — four
steps of a hint in one click, which is what the mode is for and why it is not what a chip does
the rest of the time.

**Drills** fast-forward a real puzzle to the exact position where one technique is the move —
everything cheaper already played. This is the fastest way to train the eye, because you get the
pattern in isolation without solving forty squares first. Each technique has up to ten such
positions, from different puzzles, dealt at random and never the same one twice running; the
walk that finds them is cached per technique, so the first press on a master technique costs
about a second and the rest are free. On the Master tier a drill walks with both tiers'
detectors. Two master techniques never come up on the bank, because every bank puzzle solves with
the nine: a unique rectangle is never the cheapest move there, and the AIC search only runs when
nothing else fires at all. Nor do the two quads, the XYZ-Wing and the jellyfish. Those six bring six puzzles each of
their own, `RARE` in `play-drills.js`, which is `tools/rare.json` over again: `engine.test.js` holds the two together
and checks that each puzzle still needs what it is kept for. After adding a detector, some won't: a cheaper one gets there first.

**A lesson links to its own drill**: `trainer.html#drill=x-wing`, by the lesson's own anchor. A
master one switches the tier. The address is cleared once it has been read, so a reload is a reload.

**Your puzzle is kept.** Anything that takes the board — a new game, a drill, a Name it round, a link —
puts a puzzle you had done something to on one side first, under `ast:shelf`, with its notes, its clock
and its hints. The last six are under **Unfinished** in New game, and after a drill **Back to my puzzle**
is at the top of *This puzzle*. A drill is never kept, nor is a puzzle as dealt, nor a solved one, and
the same puzzle is never there twice. The one going back on the board comes off the shelf before the other goes
on it (`makeWay()` in `play-games.js`): the other way round, with six there, the oldest was pushed off the end,
and it was often the one you had asked for. Typing a puzzle in puts nothing there until there is another puzzle to
play, so Cancel costs nothing either. Restart throws your work away, and Undo
takes it back. End game throws it away for good, which is why it asks twice. In a drill it goes back to where the drill started, not to the start of its puzzle.

**Made to order.** Under *Pick the patterns it needs*, press the patterns the next puzzle must need — the
four advanced ones and the hidden triple, and on the Master tier its own as well, but for the hidden quad and the
jellyfish, which a search would hardly ever find — and a worker deals
until one comes up whose walk to the answer used every pattern you pressed. "Needs" means what it
means in the bank: the technique turned up in the walk, cheapest move first, with the same
order-dependence — a puzzle that needed an XY-Wing may have had a skyscraper route too. It is *at
least* those patterns, not exactly: a puzzle asked to need an X-Wing will often need a second thing
on the way, and a master pattern is only ever consulted where the nine have nothing, so a puzzle
asked to need a kite is one the nine alone cannot finish. Every made puzzle is unique by
construction and solved by the detectors before it is dealt — that is the acceptance test — so the
coach cannot run out of moves on one. The common patterns take a fraction of a second; a swordfish
takes a few seconds and a few hundred tries, and so does a hidden triple, which no bank puzzle
needs and so has no drill: this is where the gallery's twelve boards send you when they run
out. The line under the button counts. The search is capped at four thousand and says so when a
combination did not turn up. Any made puzzle has a link (`#p=…`, like an import) under **Copy link**.
The making is a Web Worker so the board stays live; where a worker cannot be made (`file://`) the
same search runs on the page in slices.

**Name it** is the gallery made live: ten drill positions in a row, the technique withheld, and
the coach's chip row turned into the answers. Press the pattern you can see; the board is read
and you are told yes or no, with what was there drawn in amber either way — a wrong answer with
the right one shown is the lesson. A round counts as right if the pattern you named is on the
board at all, because a drill position often holds two and naming the other one is not a
mistake. Ten rounds, a score, and the techniques you missed listed at the end, which is exactly
the list the gallery drills. Anything that puts a different puzzle on the board — New game, a
drill, an import, the tier switch — ends a round in progress.

**Show it again** appears under the words from the squares on, and after a Name it answer: it
plays the pattern onto the board from where to look. It is not another hint and is not counted.

**The tally.** Every step of a hint you open, once, and every move you let the coach play is
counted, and every time your notes are checked. It is shown beside the coach's heading while it is non-zero, and
read back with your mistakes when the board is solved: *3 hints, notes checked once, 1 move played by the coach, 2
mistakes*. A mistake is a wrong digit you entered, or one that Autoclear or the coach filled in because a note had
gone, or a square that a check found without its true digit. Each is counted once: not again when you look twice, and
not for what follows from a wrong digit already on the board. It used to count only the digits you entered yourself, so
a game with lost notes, a wrong digit filled in from them and a check that found the rest finished as *no hints, no
mistakes*. Naming a technique
with a chip counts as a hint however the chip was reached, the first time. It resets with the puzzle and is
saved with the position.

**Check my notes** compares your candidates against the true solution and flags any square that has
lost its real digit. This is the one error News+ cannot catch: Autocheck validates answers and never
notes, so an elimination you made in error is invisible until the grid dies twenty moves later.

**Importing the puzzle you are stuck on** is the point of the whole thing: everything the
site deals is for playing, and the one beating you is on another screen.

**Bring in a screenshot**, under *This puzzle*, takes the board as it stands: the printed digits, the ones you
have put in, your notes, and the notes you have crossed off. Pick one, paste it, or drop it anywhere on the
page. `scan.js` reads it in the browser, in about a tenth of a second, and the picture goes nowhere.

- **The grid** is found by its edges, where the colour changes in a straight line for a long way, rather
  than by its lines, because some apps draw only the heavy ones and tell squares apart by tint. The
  likeliest place is read first, and the next only if what is there makes no sense as a Sudoku.
- **Digits** are read by a network of 256, 40 and 10 (`digits.js`, 15 KB), trained by `tools/digits.py` on about
  ninety typefaces. **Notes** go by where they sit in the square, unless the app packs them together,
  and then by what they say. A pale one, or one with a red stroke through it, is crossed off. Pale is only ever beside
  others in the same ink: Good Sudoku has plain notes in grey and highlighted ones in yellow, and with most of them
  highlighted every plain one used to come in crossed off. A lit one is
  read off its chip, ring and all, which is looked for before anything is called a big digit: a ring can touch the
  note under it, and the two together read as a 9. What is left when a chip is taken is looked at again, as it can be two
  more that touch, or the bend of the square's round corner. Two highlighted in one square and next to each other, or only
  corner to corner, are one shape of one colour. Chips are all one size, so that is divided evenly, and each share has to
  hold the note that goes there: the two loops of a large 8 divide just as well. Windows gives small text orange and blue edges, so a stroke has to be redder
  than those come to when each pixel is taken with its neighbours.
- **Printed or yours** goes by colour: the squares with no digit show what an open one looks like, so a
  digit on that colour is yours. Where every square is the same it goes by the ink: yours is in colour. How much
  colour that takes is found from the board, by the widest gap between the plain inks and the rest, because this
  site's own are quiet ones. A lit digit is left out of that: some of the colour it stands on is in its ink.
- **Then the rules check it.** The printed digits have to have one answer. If they don't, the least certain
  are tried as their second likeliest reading; if that fails too, what could be read goes on the board to
  be put right by hand, with the doubtful squares marked. A wrong digit of *yours* is left as it is and said,
  because finding that is half of what anyone brings a board here for.
- **With a hint drawn on it**, only the digits come in, and it says so. The lines go through digits, a dash
  looks like a 1, and the notes the hint isn't about are faded, so half of what is there would be a guess. It
  knows by a thin line of one colour crossing from one square into the next, or on this site's own board by
  a square in `--b-pat` among faded notes. A very short line can still be missed, and so can a digit with a
  line close beside it.
- **Rounded boards.** This site's own has turned corners and gaps between its boxes, and so do others. A long
  edge can be broken where a corner turns, the squares beside a gap are placed by the even spacing of the
  lines inside the boxes, and what is left of a corner or a ring is cleared before a digit is looked for. Good Sudoku
  has its notes so near the corners that a 9, or a 7 with a stroke through it, meets two sides of the square as a bend does,
  and they were cleared with it. A bend curves out towards the corner, so it never crosses a straight line between the two
  places where it meets the sides, and a good third of a note does.

It was tried on real screenshots of two apps, both exact, and on some hundreds of boards drawn in six styles
and ninety typefaces, dark, tinted, compressed and small on a desktop page: 98 in 100 or better came in
exactly. This site's own boards come in exactly in either theme and every level's colours, with notes highlighted, a digit lit and
squares selected, on a phone or as Windows draws them. That is for the screenshot itself. One saved as a JPEG on the way,
as a messaging app may do, mostly does from a phone, but a stroke can be lost from a crossed-off note, and a small or rough one can have a
highlighted pair come in as a digit. It wants a screenshot, not a photo of paper. A game that arrives part done is counted when you
finish it, but not timed.

Or press **Type it in**, beside it, and type or paste the grid as one run, 0 for each blank: the box lays it out nine to a line,
counts to 81, and <kbd>Enter</kbd> loads it. The other way in is **Tap them on the board**, where
the board becomes the entry surface — tap a square, tap the printed digit; **Check it**, **Clear
grid** and **Cancel** take the tools' places beside the keypad while you do. A grid that is not a
real puzzle lands on the board either way, with the reason above it. An imported puzzle rides in the
URL (`trainer.html#p=…`), so a link moves it between the phone and the desk.

You enter the givens and nothing else. The solution comes from the solver, the technique tags from
the coach's own detectors, and the level from those — an imported puzzle is a bank entry like any
other by the time it reaches the board, which is why every other feature works on it unchanged.

**The validation is the feature, not the chore.** Transcribing 25 digits off a phone goes wrong,
and a single misread digit yields a coach that talks confident nonsense for twenty moves. So the
grid has to be a real puzzle before it is allowed on the board, and the solver settles it: no
solution means a digit is wrong, more than one means a given is missing, exactly one is the
solution you get to keep. When it fails, every single-cell change is tried and the ones that would
make it a real puzzle are named — often a single square, and never the whole grid. The refusal
leaves the digits on the board with those squares marked, so the fix is one tap.

A note on what that search is *not*: asking which given, taken back out, lets the grid solve looks
equivalent and is worthless. On a contradictory grid it is true of nearly every given, because
dropping any constraint lets the wrong digit find a home — it names two dozen squares and means
nothing.

**Catch me up** plays every forced move from the printed digits and stops at the first advanced
pattern — the wall, which is where someone who is stuck already is. It runs from the givens rather
than from your board, so it is sound even if the position you typed has a wrong digit in it, and Undo puts your
board back. Three outcomes, and the first is the useful one: it stops at a pattern and the coach is on it; it
stalls short of 81 because the puzzle wants something past the nine patterns here; or the puzzle needs
nothing advanced at all. Then it says so and leaves your board alone, because what you are missing is not a
pattern but a single, or something on that board is wrong, and **Check my notes** with Autocheck will find
it. It used to play the puzzle out to the end, which finished it for you and wiped the board with the mistake in it.

Imported puzzles are kept in `localStorage` — the puzzle, which is 81 characters that survive
anything — and, separately, **the position you were on** is kept too: grid, notes, cross-offs,
highlights, wrong-digit flags and the tally, saved after every change and put back on the next
visit, so closing the app on a train and reopening it lands you where you were. One position,
the current one, with the clock; a solved board is not kept, so the next visit deals fresh. A link that carries a
puzzle still wins over the saved position, unless it is the same puzzle, in which case the
position is what the link should open on. Restart still exists for getting back to the start.
**The screen stays on while you play**, by the clock's rule: until you pause, solve it, put the page away
or go five minutes without a touch. A phone dims after about thirty seconds, which is less than it takes
to find an X-Wing. It is the browser's Screen Wake Lock, so where there isn't one the switch isn't shown.
The switches under *Settings* and the level you last played are remembered the same way, under `ast:settings`, and go
to your other devices if they are connected.
Everything read back from storage goes through `tidy()` in `import.js` first, as a link does.

## The cheat sheet

**It is a page of its own, not a section of the lesson.** It is the thing you keep open beside the
puzzle: the lesson is what you read once, this is what you glance at. In the site bar it lives under
**Learn**, one press from the lesson by the **Lesson | Cheat sheet** switch at the top of both (on a
phone the lesson's is in its contents). The lesson links to it from the first view and from the
triage table, and every card title links back to its own write-up.

**It has tabs, not a scroll**: the cards, what you see and what to try, the routine for when you are
stuck, and the words. The nine cards are under two screens on a laptop. On a phone the names are a
row of buttons over them, since the ninth is nearly four screens down.

**The figures are the same positions the lesson works through**, drawn small: the same amber squares,
the same red tiles on what goes, the same connecting lines from the same
coordinates. A card that showed a different position, or an elimination the lesson does not claim,
would quietly break the promise made at the top of this file, so the cards don't have positions of
their own: each draws its lesson's `small` figure, which `board.py` makes from the lesson's board.

**A card says what to look for, what to delete and where it goes wrong**, and nothing else. A line
defining the pattern used to sit above those and said the first of them twice. The master cards keep
theirs, because their names tell you less, and fold away the argument for why each one is true.

**Uniqueness is a footnote, not a card** — see the note in the last lesson, linked from the
glossary. The reasoning is in *Notes on scope* below.

**On paper each is one side**, of A4 or of Letter: **Print it**, or the browser's own way. Nine cards two across,
with how to read them in the tenth place, and only what a card is for: the figure, what to look for, what to cross
off, where it goes wrong. It is as tall as the shorter of the two pages (`height:249mm`, the *On paper* section of
`site.css`) and the rows share out what is left over, so a card that gets longer has about 30px to do it in before
`layout.test.js` says so. The Master sheet has thirteen and the key, in seven rows, so there the words run round a smaller
figure and on beneath it, with no caption, and there is about 5px to spare between the rows. `theme.js` puts the page in its light colours while it prints. Any other view prints as
itself without the buttons and the bar, and the Play page prints the board.

## The gallery

**One position per technique is enough to teach the idea and useless for training the eye.** The
reference draws each of the nine once, on a clean position; the one you meet tomorrow is the same
logic on a different digit, in a different orientation, with a third spot in the line that kills it.
So the gallery draws each technique on nine boards, hides the answer, and asks the only question
that costs you time at the puzzle: *is this one or isn't it?*

**Three of the nine are not.** That is the part that does the work. A wall of correct examples
trains you to say yes, and saying yes is not the failure — the failure is a false positive, so
three near misses per technique are shuffled in among the six and the caption tells you which
you were looking at only after you have decided.

**The nine are the same nine every time, so the page asks about new ones.** After a week you know them by
heart, and then they train nothing. So above them is one large figure, a question, **Yes** and **No**, ten to a
round, for as many rounds as you like (`drill.js`). Half of what it shows is real, by the toss of a coin,
so there is nothing to be had by counting. *All nine, mixed* changes the question with each figure and brings up
more often what you get wrong.

**A fresh figure is an old one in new clothes.** The page carries a stock of positions, eighteen real and
twelve not for each pattern, found and checked by the generators like the nine (`tools/figures.py` packs them).
`fresh.js` swaps the digits for one another, the rows within a band, the bands, and the columns likewise. A sudoku
stays as true as it was under all of those, so a yes is still a yes and a no still a no, in more than a million
million ways each, and there is no second set of detectors on the device to disagree with the first. The
sentence is moved with the picture. `tests/engine.test.js` draws the page's nine through `fresh.js` and wants the
very markup `mini.py` wrote, and puts the coach's own detectors on made figures to see that they agree.

**What you got right goes in the record** (`seen`, in the part each device has, so copies merge like the rest).
It is counted apart from *with help* and *without*, since half of these would be right by guessing. Miss more than one
in four of the last twelve, once there are eight, and the pattern is listed under *You've needed help with* on the Play page.

**Everything on the page is generated and checked** — see `tools/gallery.py` and *Rebuilding the
content* below. The figures use the cheat sheet's convention and `mini.py`'s renderer, so a
technique looks the same wherever the site draws it, and the answer is revealed by a class on an
ancestor rather than by a second copy of the figure.

**A single-digit figure shows one digit's whole map**, which is the view the News+ highlight hands
you and therefore the view these are actually hunted in. Subset figures show one unit's marks;
XY-Wing figures show every two-mark square on the board. A cell with more marks than fit prints as
a dot — which is also the honest read, since a cell with five marks is one you have already ruled
out of a subset.

**A cold figure has to look cold.** Every difference between the squares of the pattern and the
rest has to come off until the answer is asked for, and the ways it can leak are quiet ones: the
grey squares used to be drawn at three quarters and the pattern was not, so the pattern was the
part printed darker; the square an XY-Wing strikes was shown with three marks on a figure of
two-mark squares; and a hidden pair's marks were printed pair first, out of order. Check a new
figure by looking at it before tapping it. The number of squares can tell on it as well: a real chain's figure
had the squares it clears in it and a near miss had none, and a W-Wing that wasn't had only its pair, so a figure of a
near miss now has the squares it would have cleared. An AIC has its links up from the start (`drawn`), since what the
chain proves is the question and marks alone can't say which squares are linked.

**The XY-Wing boards** are a drill of their own, because *is this one?* is not the
question that beats people. *Where is it?* is. Twelve full positions with every mark in, each with
exactly one XY-Wing and nothing simpler left, given up in three steps: the two-mark squares, the
hinge, then all of it. Nine lie in a strip of three boxes and three turn a corner, which is the
proportion they turn up in. The lesson teaches the search that uses that.

**One board is on screen at a time**, large, with its answer beside it and a row of numbers above.
Twelve small ones in a grid was a page of its own to scroll, and the marks were too small to search.

**The hidden triple boards** come after them, twelve more, for the one pattern a scan for sparse squares walks
past: its squares are the crowded ones. It is not one of the nine, though it has a lesson, but the coach names
it, and a reader who only looks at sparse squares never sees it. Each board has exactly one, nothing else to
play, and gives it up as the unit, the three digits, then all of it. What makes the search
teachable is a fact rather than a habit: with *n* open squares in a unit, a hidden triple leaves a
naked subset of *n* − 3 on the other squares, and the two strike the same marks. So with six or
fewer it is also a naked pair or triple, and the hidden triple you have to read by digit lives in a
unit with seven or more — the emptiest units, which a scan for sparse squares gives up on.

## The pattern check

**The trainer answers questions about a position. This answers questions about a fragment.** You
are looking at four squares in another app and you think they are an X-Wing. Nothing on the site
could tell you, short of typing the whole puzzle in — so this is a blank board that takes the four
squares and their marks and audits them.

**Its honesty is the feature.** Half the techniques cannot be confirmed from a fragment: a fish or
a locked candidate is a claim about a whole line or box, and a partial board has nothing to say
about squares you did not type. So the panel reports three states rather than two — settled,
contradicted, and *named as yours to check* — and never turns the third into the first. See *Three
questions* below for what that costs and buys.

**It gets better as you type.** Fill in the rest of a line, marks or digits, and its assumption
resolves into a tick or a refusal. Fill in everything and the answer becomes as definite as the
trainer's.

**A digit settles more than its own square.** The two pads are the trainer's, marks on the left and
digits on the right, and so are the keys: <kbd>1</kbd>–<kbd>9</kbd> writes the digit,
<kbd>Shift</kbd>+<kbd>1</kbd>–<kbd>9</kbd> the mark. No square that sees a 6 can take one, so
a blank square seeing it is not counted as yours to check. Writing a digit takes its marks off every
square that sees it, and a mark or a digit that an earlier digit rules out is refused with the
reason. So nothing on this board ever contradicts a digit, and `audit` can trust both. There is
still no solver here and there are no hints.

**Selecting works as it does on the trainer**, and so does letting go: it is the same code. Drag for
several, tap a selected square to take it off, tap anywhere else or press <kbd>Esc</kbd> to clear.

## The master tier

**Thirteen more techniques, and mostly one idea.** Four are a size up from ones below: a quad is a pair or a triple
with four squares, a jellyfish an X-Wing with four lines, and an XYZ-Wing an XY-Wing whose hinge has the third digit
too. Seven of the other nine are the *strong link* — a unit where a digit has exactly two homes — in different geometry. The skyscraper on the Advanced tier is
already two of them; a kite is two whose near ends share a box, colouring is the whole network at
once, a W-Wing is one link between two identical pairs, and an AIC is the general form that
produces the rest. The lesson page leads with that rather than with thirteen separate facts.

**How rare the four are is said on each page.** An XYZ-Wing is needed in one in five of the puzzles the first nine can't
finish, a naked quad in one in 180, a jellyfish in one in 800 and a hidden quad in one in 3,000
(`node tools/census-master.js SEED COUNT` counts them, a thousand puzzles in about 7 seconds). There's a reason. In a row, column or box with
*n* empty squares a naked quad is the same thing as a hidden one of *n* − 4, so with seven or fewer empty there is always a
pair or a triple that does the same job, and a hidden quad needs all nine. A jellyfish needs a digit placed once at most,
as with two a swordfish does it. The lessons say when it isn't worth looking. They're on Master because the
daily puzzles and every other level are made and named by the Advanced ones alone, so none of those changed.

**The two exceptions reason from the puzzle, not from the grid**, and they are the reason the
Advanced tier does not have them. The unique rectangle and BUG+1 argue from the puzzle having one
solution, so unlike every other technique on the site they keep working — confidently, and wrongly
— on a grid you have already corrupted. `SudokuMaster.findAll` gates both: neither is offered
unless the digits currently on the board still lead to exactly one solution. That is the check the
*Notes on scope* section below asked for if anyone ever added them, and it is why they could be
added at all. It cannot catch a candidate you struck by mistake, and the pages say so.

**One implementation, not two.** The Advanced figures are generated by `tools/engine.py`, a second
copy of the nine detectors written in Python. That was tolerable for nine shapes and is not for
chains, so the master tier has exactly one implementation — `assets/js/master.js`, the file
the trainer runs — and `tools/harvest-master.js` walks real puzzles with it and writes the
positions to `tools/master-examples.json`. The bank never comes near a jellyfish, so those are found in the puzzles
of `tools/rare.json`. The Python generators render from that JSON and detect
nothing themselves.

**How the switch works.** `assets/js/tier.js` owns the mapping from page name to file per tier, and
it is the only place that knows `patterns` means `index.html` down here and `master.html` up there.
Nav links carry `data-page`; the body carries `data-page` and, on a page that exists in one tier
only, `data-tier`. Visiting such a page directly sets the switch rather than arguing with it. The
tier lives in `localStorage`, not the URL: it is a setting about you, and a link someone sends you
should open at the tier you read in. The bar's links are grouped by `NAV_GROUP` in `tier.js` (the
cheat sheet lights **Learn**), and the `.viewswitch` links at the top of the lesson and cheat sheet
are retargeted per tier exactly as the nav's are.

**What the trainer does with it.** `recompute()` appends master findings to the Advanced ones and
re-sorts by rank, so a naked single still comes before a chain and the coach's ladder, chips and
drills work unchanged. The AIC search is the one thing that is conditional: it only runs when
nothing cheaper exists anywhere on the board, because a chain that duplicates a pointing pair is
not information and costs more to find than everything else combined.

## Rebuilding the content

Only needed if you want different puzzles or edited lesson text.

```bash
cd tools
python3 bank.py        # regenerate the puzzle bank (slow — it verifies uniqueness)
                       # 8 puzzles per tier; tier_of() decides which tier each lands in
python3 build.py       # regenerate ../index.html from lesson_data.py and template.html
python3 cheatsheet.py  # regenerate ../cheatsheet.html
python3 gallery.py     # regenerate ../gallery.html (slow — it generates its own puzzles)
python3 harvest_wings.py  # only to change the twelve XY-Wing boards: several minutes, seeded,
                       # writes wing-examples.json for gallery.py to draw
python3 harvest_triples.py  # the same for the twelve hidden-triple boards: triple-examples.json,
                       # which gallery.py draws and lesson_data.py takes one of for the lesson
python3 signs.py       # after changing a sign or an icon: ../assets/js/signs.js and ../assets/css/marks.css
python3 icons.py       # after changing the app's icon: every size of it, and icon.svg
node hero.js           # the prints the first pages open with: heroes.json, which the builds put in
node card.js           # the picture a shared link shows: ../assets/icons/card.png
python3 digits.py FONTS   # only to retrain the screenshot reader: needs numpy, Pillow, fontTools and a
                          # folder of fonts, writes ../assets/js/digits.js
python3 census.py      # writes nothing: prints where each pattern sits when it is the move,
                       # walked in the trainer's order. The lessons' tips quote it. Ten minutes

# master tier — figures come from the JS detectors, so this one needs a JS runtime
node ../tools/harvest-master.js > master-examples.json   # from the repo root: node tools/...
python3 master_build.py       # ../master.html
python3 master_cheatsheet.py  # ../master-cheatsheet.html
python3 master_gallery.py     # ../master-gallery.html

node census-master.js 1 1000  # writes nothing: how often each master technique is needed, from a seed
node check-lessons.js         # after changing any lesson's board: is it what the lesson says it is?
```

The three master generators do no detecting of their own: the gallery draws `master-examples.json`,
and the lessons and the cheat sheet draw `master-lessons.json`. So redrawing those pages needs
nothing but Python. Re-harvesting needs node — or, with none to hand,
a browser: load the four scripts and `tools/harvest-master.js` on a page and call
`harvestMaster(SudokuCore, SudokuTech, SudokuMaster, SUDOKU_BANK)`. The JSON is committed precisely
so that this is a rare errand.

The lessons' words are in `tools/lesson_data.py` and `tools/master_lesson_data.py`: see *How a lesson
is written*. What is true of a master technique on any board is in `tools/master_data.py`, shared by
all three of its pages, and `tools/masterfig.py` turns a harvested position into a gallery figure. The
sentences harvested with those positions are the coach's, which says *unit* and *candidate*;
`plainly()` in `master_gallery.py` puts them in the lessons' words, and stops if it meets one it
doesn't know.

All six import `shell.py`, the frame they share: see *How the reading pages work*. `build.py` and
`gallery.py` also import the cheat sheet's table for the small pictures on their first views, which is
why `cheatsheet.py` writes its page only when it is the script being run.

`build.py` takes the lessons from `lesson_data.py`, their positions from `examples.json`, and every
other view from `template.html`. Change an example, rebuild, and fix what the build complains about;
then run `check-lessons.js`.

`mini.py` is the small 9×9 figure, shared by the cards, the galleries and the pictures beside the
tips. One renderer, so the pages cannot drift into two dialects of the same picture. Its `lines()` also colours the overlay for every generated
figure, full-size ones included: each solid line (a pair, or a strong link) gets its own ink in
drawing order, a dotted crossing line is drawn half in the ink of each pair it joins, and four that
make a rectangle become one frame. The
trainer and the check board draw with the same rule in `core.js` — change one, change the other.
The pictures beside the tips, on *Pencil marks* and on *Strong and weak links* are diagrams, drawn by
hand to show one thing, as is the uniqueness figure in the last lesson. Nothing checks those. If you
edit one, check it by eye: the uniqueness figure has to stay four squares in two rows, two columns
and exactly two boxes.

`gallery.py` stands apart from the other two: it takes no prose from `template.html` and no
positions from `examples.json`. It generates its own puzzles, walks each one down the engine's own
solve path, and harvests instances of every technique straight out of `engine.py`'s `all_*`
generators — the same detectors the solver reads its moves from, so a figure on the gallery cannot
disagree with a move in the trainer. Three things are asserted before anything is written, and they
are the page's whole claim to be worth reading:

- every position is a real state of a real puzzle with one solution, reached by playing the
  engine's own moves;
- every elimination shown is checked against that puzzle's solution;
- every near miss is checked to be one — the technique is run over the position again, at the level
  of the configuration rather than the move, and must find **nothing** on the digit or in the unit
  the figure shows. A barren pattern that eliminates nothing is still a pattern, and a figure
  captioned *no* that contains one would be a lie;
- every figure captioned *yes* is a move you would need: no cheaper technique on the same board,
  ranked as the trainer ranks them, strikes every mark it strikes (`twin()`). Harvested anywhere
  on the solve path, an X-Wing can sit beside a claiming that does its whole job, and the figure
  then teaches the expensive way to a cheap answer. Before the check, eleven of the 54 were like
  that: four of the six X-Wings, three skyscrapers, two swordfish, a hidden pair that was a naked
  pair, and an XY-Wing. The harvest now reads 36 puzzles to fill the page instead of 20.

A pattern with a smaller one inside it is the smaller one, and neither engine finds the bigger: see *What a pattern is
called*. The gallery used to check that for itself for a triple and an XY-Wing and not for a swordfish, and four of its
practice boards said *yes, a swordfish* to an X-Wing with a line to spare.

Both engines put the hidden triple after the naked triple, and the hidden-triple prose depends on
it. `engine.py` tries `naked_3` first, so a hidden triple it plays always sits in a unit of seven
open squares or more — with six, the other three squares are a naked triple striking the same
marks, and that was found first. `techniques.js` ranks the two together at 6, and the stable sort
lists the naked one first, so in a unit of six the coach names both, naked side first. The lesson
says so.

Until the hidden triple got its lesson, `techniques.js` had the detector and never called it:
`hiddenSubset` was written for size 3 as well, `NAME`, `EXPLAIN` and `verify()` all knew the
triple, and `findAll` and `cheapest` asked only for pairs. Wiring it in changed nothing on the
bank (`solved 32/32 assertions 2047 fails 0` still, and `cheapest` matches the head of `findAll` at
all 1,913 steps), because no bank puzzle reaches a hidden triple as the cheapest move. On 456 made
puzzles the coach found 48,699 of them and every one of their 129,825 eliminations held against
the solution; Read the board names all 3,636 handed back to it from the bank, sterile or not.

The two engines also disagreed past the subsets: `engine.py` tried the XY-Wing before the
swordfish, where `techniques.js` ranks the swordfish 9 and the XY-Wing 10. The bank's "needs" tags
come from the Python walk and the coach walks the JS one, so one bank puzzle in 32 (the 30th, an
*extra*) is tagged skyscraper + XY-Wing and coached through a swordfish as well. `engine.py` now
has the trainer's order. That changes no page: all six regenerate byte for byte. It will change the bank's tags the next time the bank
is regenerated, which is the point; the bank itself was left alone.

**Where each pattern sits** is `tools/census.py`: 9,600 generated puzzles walked the coach's way,
counting each move past the singles and what the board looked like. The lessons' tips quote it, and
`SHARE` in `build.py` draws it on *The order to work in*. Two of its figures follow from the complement rule the hidden triple uses.
A hidden pair in a unit of n open squares leaves a naked subset of n − 2 on the others, so with
five open squares it is also a naked triple, and only from six does it have to be read by digit.
A swordfish on a digit with four copies placed leaves the other two open lines holding an X-Wing
the other way round, striking the same marks, so the X-Wing ranks ahead of it; the census finds
no swordfish there, and the lesson says to skip those digits. It also caught the stall loop
sending hidden pairs to units of seven, where fewer than a quarter of them are.

That rule also caught the lesson's own swordfish. The position `examples.json` had carried since
the first commit had four 9s placed, and rows 2 and 9 held an X-Wing striking the same two marks.
`python3 census.py swordfish` replaces that one entry with a swordfish that was the cheapest move
left on its board (the 5s in rows 4, 5 and 8, one line with three spots). No script writes the rest of `examples.json`; it is an input, like `bank.json`.

The near misses are harvested, not manufactured: a box with one stray spot, three cells pooling to
four digits, two strong lines that meet twice. They are positions, not edits to positions.

`engine.py`'s detectors each come in two forms — an `all_*` generator and the one-line wrapper the
solver uses, which takes the first result. The wrappers preserve the generators' order, so what the
solver sees is unchanged; `bank.json` regenerates byte-for-byte after the split, which is the check
worth re-running if you touch them.

`bank.py` emits `bank.json`; convert it to `assets/js/bank.js` with:

```bash
python3 -c "import json;print('window.SUDOKU_BANK = '+json.dumps(json.load(open('bank.json')),separators=(',',':'))+';')" > ../assets/js/bank.js
```

## Verifying the engine

The detectors are checked by solving every banked puzzle using only their own findings and
asserting each deduction against the known solution:

```bash
node -e "
global.window=global;
require('./assets/js/core.js'); require('./assets/js/techniques.js');
const bank=require('./tools/bank.json'), C=SudokuCore, T=SudokuTech;
let fails=0, checked=0, solved=0;
for (const b of bank) {
  const g=C.parse(b.p), sol=C.parse(b.s); let notes=C.baseCandidates(g);
  for (let s=0;s<400;s++){
    const {findings}=T.findAll(g,notes); if(!findings.length) break;
    const f=findings[0];
    for(const e of f.elims){checked++; if(sol[e.cell]===e.digit) fails++;}
    if(f.placement){checked++; if(sol[f.placement.cell]!==f.placement.digit) fails++;
      g[f.placement.cell]=f.placement.digit; notes[f.placement.cell]=new Set();
      C.PEERS[f.placement.cell].forEach(p=>notes[p].delete(f.placement.digit));
    } else f.elims.forEach(e=>notes[e.cell].delete(e.digit));
    if(g.every(x=>x)){solved++;break;}
  }
}
console.log('solved',solved+'/'+bank.length,'assertions',checked,'fails',fails);
"
```

Expected: `solved 32/32 assertions 2047 fails 0`.

The same snippet runs in a browser console on any page of the site, where `SudokuCore`,
`SudokuTech` and `SUDOKU_BANK` are already globals — drop the three `require` lines and read the
bank from `SUDOKU_BANK`. Useful when the machine in front of you has no node, which is the usual
case here: the last full pass over this file was run that way, from `trainer.html`, and produced
the figures above.

### The tests

`tests/` is run by hand before a push, in under a minute, or three on a slow machine:

```bash
cd tests
npm ci && npx playwright install chromium     # once
npm test
BASE=origin/main npm test                     # what to compare sw.js with; this is what it takes anyway
SEED=9 PRESSES=200 node --test rules.test.js   # other presses, and more of them
```

| | |
|---|---|
| `files.test.js` | `VERSION` went up if a kept file changed; the precache list is complete; every page has the same policy and nothing it blocks; no name used twice in a script; the colours are in both themes, and the one `scan.js` looks for is still the board's; the six generated pages, the signs and the icons match their generators |
| `engine.test.js` | the bank, solved by the coach with every step checked; the check board's audits against what the coach finds; the lessons' boards; merging two copies; the Practise pages' figures, drawn as the page's own are and still true after the swaps; what a hint says of how a pattern lies, read back into squares |
| `coach.test.js` | every pattern the coach names against `patterns.js`, which says what each one is a second time: right, called what it is, and none missed; that notes left over from before a digit went in don't fool it; and what a hint says of each thing crossed off, worked out again from the lists |
| `days.test.js` | a missed day played to the end and put in its place, what counts towards the days in a row, two calendars joined, how far back it goes, and how many New game says are left |
| `practise.test.js` | a round of ten, the score and where it is kept, the mixed round, that a figure gives nothing away before its answer, and the page with no scripts |
| `hint.test.js` | a hint's steps and going back over them, what is counted, your own board under the coach's drawing and back, the coach in the pads' place at eight sizes of screen, the drawing of how each pattern lies, and a hint part done, done, somebody else's or not it, with Undo, Clear and a reload in between |
| `play.test.js` | a game from first digit to the record: Undo, notes, tap and hold on both pads, a left key at half when only some squares have it, two highlighted crossing off the rest and how far that goes, a slip put right, Check my notes, Fix the board, Autofill, Catch me up, Restart, the coach, coming back, looking back, copies, the print over the solved board, the wallpaper, and picking squares by touch |
| `past.test.js` | a line for every game, and one for each from before there were any; the list of what you need help with letting go; what is said of a level, from how many games, and where they stopped you; the columns and the whole list on the page |
| `sync.test.js` | the same record on several devices, with a stand-in for GitHub: a game going from one to the other and back, two at once, a cleared browser getting it all back, clearing everywhere, each way a key can be turned down, no network, where the key does and doesn't go; and five devices doing all of it in any order, after which every game is counted once, and every setting the same on them all, whichever was changed last |
| `rules.test.js` | the board against a second reading of its rules, on random presses: every square after each one, the left pad's keys before it, Undo, Redo and coming back |
| `motion.test.js` | the only one with motion on: every page and lesson turns into the next, from its own side; whatever goes on a board comes off it; what has closed is gone at once and leaves nothing behind; nothing on its way in makes a page wider; one place holds the durations; and with motion off there is none |
| `shot.test.js` | boards read out of pictures, drawn by the test in three styles, and this site's own: plain, marked up, in every level's colours, as Windows draws it, and with a hint drawn on it |
| `layout.test.js` | the measured sizes, the room the keys have on a phone, a phone on its side, the marks in the small figures, the cheat sheets on one side of paper, nothing wider than the screen, and every page with no network |

**What a change did to the look of it** is `node looks.js`, in the same place. It draws every page twice in one browser,
as it is published (`origin/main`, or any commit you name) and as it is here, in both themes and at up to three sizes:
every view of the six generated pages, and the board dealt, lit, hinted, solved and looked back over. What differs is
listed, and `looks/index.html` has each one before, after and with the difference in red. So a list with something on it
you didn't mean to touch is the point of running it. There are no pictures kept to go out of date, and none in the repo.
A page none of whose files changed isn't drawn twice, and a change to the stylesheet takes a bit over a minute.

Nothing runs them by itself. `.github/workflows/test.yml` can, on a machine of GitHub's, but only when you press
**Run workflow** on the Actions tab, because every run there takes about a minute of the account's Actions
time. A push to `main` starts the Pages deploy and nothing else.

### Checks that need no engine

Three cheap sweeps that catch the kind of rot a static site accumulates, worth running before a
push. All of them are grep; none needs node or Python beyond the generators themselves.

- **The generated pages match their generators.** Copy `tools/` somewhere, run the six
  generators there, and `diff` each output against the committed page. `gallery.py` is seeded and
  takes four seconds, so this covers every generated page. A page that differs was hand-edited
  after generation and will be silently reverted the next time anyone rebuilds it.
- **Every element id the scripts ask for exists, and every id in the page is asked for.**
  `grep -oP "\$\('\K[A-Za-z]+(?='\))" assets/js/{play-*,trainer}.js` against
  `grep -oP 'id="\K[A-Za-z]+(?=")' trainer.html`, and the same for the check page. Ids only in
  the HTML are containers and harmless; an id only in the JS is a dead control.
- **Every class the stylesheet styles is used somewhere.** Pull the class names out of
  `site.css` and grep each against the pages, scripts and generators. `c0`–`c5` will show up as
  unused and are not: they are built as `'c' + ink` in `core.js` and `mini.py`. Anything
  else is a rule nobody wears — one was, until this pass.

The same pass turned up a listener that had outlived the button it was written for: Erase was a
plain button in the first commit and became a mode later, and the old click handler was still
attached, so switching the mode also erased whatever was selected. Worth remembering as the
shape of bug a `git log -L` on the wiring block finds and a read-through does not.

### Checking the master detectors

Twenty-two detectors is more than twice as many chances to be confidently wrong, and the master ones include
four that reason over chains rather than shapes. The first nine of them were checked the same way and harder: every
banked puzzle is walked with both tiers running, every finding's eliminations and placements are
asserted against the known solution, and then the whole run is repeated over the bank's own
symmetries — transposed and relabelled, which is where a row/column bug hides.

```
puzzles 96   states 5739   assertions 231571   solved 96/96   FAILS 0
```

The four that came later were checked over 4,300 fresh puzzles of `gen.js`, every finding of theirs at every step against the
answer, and *Check*'s reading of a seventh of them. That turned up one fault, a limit on how many squares a jellyfish may have.
The Practise figures turned up another: three squares in one line are a naked triple, and the XYZ-Wing's detector called them
its own. `engine.test.js` now asks of every figure whether it is what it says.

### What a pattern is called

All of that asks whether a move is *right*. None of it asks whether it is what the coach calls it, and in December 2026
somebody sent a picture of an XY-Wing with all three squares in row 1 and asked. It was a naked triple. The move was right
and so was every other one, but plenty of the bigger patterns the coach listed beside it had the wrong name:

- **a pattern with a smaller one inside it**: a triple holding a pair, a hidden quad holding a hidden single, a
  swordfish with an X-Wing on two of its lines. `within()` in `techniques.js` asks it of all of them, for the detectors,
  `verify()` and `audit()`, and `within()` in `engine.py` for the figures;
- **an XY-Wing whose wings see each other**: all three squares are in one unit, and that is a naked triple, which takes out more;
- **a kite with both spots of a line in the shared box**: claiming;
- **a finned X-Wing** whose finned line is all in one box, which is claiming, or that has one fin and no corner beside it, which is a
  skyscraper. With two fins and no corner it is real, and one in six of those the coach plays are that, but it said there *would be an
  X-Wing* where there wouldn't. It has words of its own now;
- **an XY-chain** was listed again for every length it could be made in, and left out if its two ends could see each other. Check
  said yes to one with every square in one unit, which is a naked triple or quad.

The smaller one is always found first, so none of the wrong names was ever on the simplest move. On the nine the coach plays exactly what
it did (3,624 puzzles, 173,131 moves), so no puzzle changes difficulty and no day's puzzle changes (545 of them dealt by both). On Master
the chains do play differently in about one puzzle in 75. What changed is the list beside the move, Name it, Read the board, Check, and twenty
of the practice boards.

`tests/patterns.js` is every pattern written again from its definition, sharing nothing with the site, and `coach.test.js`
plays the two against each other on boards solved neatly and boards crossed off in any old order: each move has to be right,
has to be on the other's list under that name, and has to be all of them.

The run above predates the hidden triple joining the Advanced detectors, and every finding listed is
asserted, so a rerun now counts more. The script was not kept. A reproduction made for that change
(the bank, its transposes and a relabelling, both tiers) walks 5,740 states and makes 241,630
assertions with hidden triples and 213,675 without — the same walk, solved 96/96, no failures
either way.

Two real bugs turned up that way and are worth recording, because both were the same kind of
mistake — a rule that looked right and was one condition short:

- **BUG+1** identified the extra digit as the one appearing three times in the odd cell's own
  units. A unit whose counts run 1, 3, 2 also has a three in it, and also has a hidden single, and
  is nothing like a grave. The test now is the definition itself: remove the digit and check that
  every digit left has exactly two homes in every unit.
- **The AIC audit** accepted chains that *ended on a weak link*, which proves nothing at all. The
  flag it tested said "the next link must be strong" and it read as "the last link was".

Neither would have been caught by reading the code, and both were caught in the first hundred
puzzles.

### Three questions, three code paths

`findAll` answers *what can I play here?* and every detector past the singles bails the moment a
pattern kills nothing, because a move that changes no candidate is not a move. `cheapest` is the
same question asked by the walks — the drill builder, catch-up, the importer, the maker — which
only ever read the first answer: the same detectors in rank order, stopping at the first rank that
yields, which is exactly what heads `findAll`'s list (checked step for step over the bank) and
about eight times cheaper on a step that is a single. `verify` — what **Read the board** runs on —
answers *am I reading these squares right?*, where a pattern that kills nothing is still a pattern
correctly read.

That is why it is a separate pass rather than a filter over `findAll`: an inspector built on
`findAll` would answer "nothing here" precisely when you had got it right and the pattern happened
to be sterile, which is the worst thing a confidence check can do. So `verify` tests shape alone
and counts the kills afterwards, and an empty kill list is a result rather than a rejection.

Checked the same way as the detectors — every finding in every banked puzzle, played to the wall,
each one handed back to `verify` as a bare set of cells, and then handed back again with its own
eliminations already applied so that it kills nothing:

```
shapes 33793   missed 0   still-named-when-sterile 19098   vanished 0
```

Nineteen thousand of those thirty-four thousand shapes are invisible to the coach. That is the
feature, not a rounding error.

The third question is `audit`, which is what **`check.html`** runs: *would this be one?* — asked of
a blank board carrying nothing but the handful of marks and digits you have typed. It cannot share the other
two paths because it cannot share their idea of an empty square. On the trainer's board an unmarked
square has the candidates its peers leave it; on the scratch board it has none, because you have
not said anything about it, and the code must not invent something.

That splits every technique's conditions in two, and the split is the whole design:

- conditions the marks settle — two cells holding the same two digits, a hinge that sees both its
  wings, four cells making a rectangle — come back ok or bad;
- conditions that are claims about squares you have **not** typed — "row 2 holds no other 6" —
  come back `assume`, named in full as the scan you still owe.

So a naked pair or an XY-Wing can be answered outright, because everything they claim is local. A
fish, a hidden pair or a locked candidate cannot: their trigger is a count over a whole unit, and
the honest answer is *the rest checks out, and here is the count only your grid can make*. A tool
that reported those as ok would be guessing, and guessing confidently is the exact failure the page
exists to fix.

**A no means every way of reading them fails.** The same squares can often be read more than one
way: they share a 2 and a 5, or the two are in one row and one box, or either pair of lines could be
the X-Wing's base. `bestReading()` in `core.js` goes through an audit once for each and keeps the
best answer, and says which digit it was about when there were several. Until v93 the audits took the first
reading there was, usually the lowest digit, so on a board with everything filled in a good third
of the pointing pairs there really are came back *no*. And a W-Wing whose link had a third spot in
one of its own squares came back *yes*, striking a digit that was right: whatever is in the unit
counts against a strong link, a square of the pattern as much as any.

Checked in both directions, on a couple of thousand puzzles made for it and played to the wall:
everything the coach found was handed to `audit`, alone and with the rest of the board typed in, and
none came back *no*; and squares picked at random never got a *yes* that struck a true digit. The
short version of it is in `tests/engine.test.js`.

Type more of the position in and the assumptions resolve — a mark that contradicts one turns it
from unchecked to false, and a unit you fill in completely turns it into a tick. That is the right
incentive, and it is why the page rewards copying in the rest of a line rather than only the
pattern.

## Notes on scope

**On the Advanced tier** the trainer detects naked and hidden singles, pointing pairs, claiming,
naked pairs and triples, hidden pairs and triples, X-Wing, swordfish, skyscraper and XY-Wing. That
is comfortably enough for the News+ challenging tier — every puzzle in the bank solves with them
alone, and the tier stops there on purpose: a coach that answers with a chain a position you should
have solved with a pointing pair is teaching you the wrong reflex.

**The Master tier** adds four that are a size up from ones above (the naked quad, the hidden quad, the XYZ-Wing and
the jellyfish), the unique rectangle, BUG+1, the finned X-Wing, the 2-string kite, the
empty rectangle, simple colouring, the W-Wing, the XY-chain and the AIC. It is switched off by
default and switched on from the site bar, which is the whole of the answer to *should this be
here* — the two audiences never have to see each other's techniques.

Uniqueness was documented as a footnote and deliberately not detected for the site's first years,
because it is the one argument that reasons from the puzzle having a single solution rather than
from the grid in front of you. Every other detector degrades safely on a corrupted grid: it finds
nothing, or it contradicts itself, and you learn that you made a mistake. A uniqueness detector
keeps working and names a confident, wrong elimination. The note here used to end *if you ever add
one, gate it on the position still being solvable* — and that is exactly what
`SudokuMaster.findAll` does before it will offer either of the two.

Still deliberately absent, on both tiers: almost locked sets, Sue de Coq, death blossom, grouped
and finned chains, forcing chains and Nishio. They are past what any generator's hardest tier
asks for, and each is rarer than the mistake you would make hunting it.

## The look

One typeface, a handful of flat colours, and corners that are turned. Four things run through all of it:

- **A mat** is a large rounded block of one colour with a board on it, pale by day and deep by night. Its colour
  says what the board is: blue for Advanced and violet for Master on the reading pages, and the puzzle's level on the
  Play page (`data-mat`), which goes green, teal, blue, navy and violet as they get harder.
  On a mat there is one ink and shades of it. A part asks for a colour by its job, and `.mat` sets what each job is there.
- **Amber is the pattern and nothing else**: the squares that make it, your own highlights, and the amber parts of
  its sign. Whatever is selected, and every button that matters, is ink: dark by day, light by night.
- **What goes is a digit reversed out of a red tile**, in a hatched square, so it can be told by its shape as well as
  its colour. It used to be struck through, which turns a 6 into an 8 at this size.
  On an amber square the tile is `--b-go-2`, which by day is the same red and at night is a deep one: the night's own
  tile is pale, for the dark squares, and on amber it all but vanished.
- **Corners are turned by about a third of the thing's own height**, whatever its size. Inside a square of the board
  they aren't: see below.

**The board** is nine equal ninths, because picking, the lines and the screenshot reader all divide by nine. So the
gaps between the boxes are not laid out: they are painted over the squares, by one mask (`--gaps`), and the squares
beside a gap move their digit over by half of it. They are `--tray`, which is the mat's colour taken halfway to the
ink of your own digits, and the same goes round the outside, so the boxes sit in a tray. They used to be the mat's own
colour, and at night on a phone that was fainter than the thin lines inside a box. The gaps have to be the plainer of
the two, at every level and in both themes, and `layout.test.js` holds them to it. **A wash** says where to look, so a row
reads as a row. **A tile** says something about one square, and is told from a wash by how strong it is. Both fill the
square. Tiles used to stand inside it with round corners and room about them, which on a phone took a tenth off each
side of a square 41 pixels across and pushed its nine notes together. Only the corners of a box are turned now, and a
ring runs just inside the square's edge. A note's chip is its own ninth of the square, so two side by side never touch.

**Printed digits are heavy and yours are light**, in the mat's colour, so they are told apart by weight first.

**Each pattern has a sign**, and it is a piece of a real board: the boxes the pattern is in, with its squares
where they were in some puzzle. They were neat shapes once, a V for the XY-Wing and dominoes for the XY-chain, and
taught the eye to look for something that is never there: an XY-Wing on a board is one long arm and one short. A
pattern that is about where a digit's spots are is seen from far enough off to see the boxes, with what goes hatched,
and one that is about what is in the squares is one box close up, with its marks. There a naked one is squares of solid
amber and a hidden one is amber digits among the others. A hollow spot is the odd one out, or the other colour. It
stands beside the name everywhere the name is, in the contents, on the coach's chips and on the cheat sheet, so the two
are learned together. In the contents, on a chip and in a list it is about 21 pixels, where a mark is a speck: there the
small marks are left out (`--sg-m`) and the amber says it alone. The signs and the icons on the buttons are in `tools/signs.py`, which says how they are drawn.

**The app's icon is one box of a print**: nine shapes in the nine Challenging inks by night, on the dark board's navy
whatever the theme. It is the middle box of a real puzzle, so each ink is in it once, and the drops point the way
they did when it was solved. The whole print was tried and is speckle at the size a phone shows it. It was four plain
bars round an amber square before, which had nothing to do with the pictures a game makes. `tools/icons.py`.

The typeface is Rubik, for everything. The four the site had before are in `tests/fonts`, where the screenshot tests
draw their boards with them.

### Colour

There are two themes and a button in the site bar choosing **System**, **Light** or **Dark**;
System follows the device, live. `theme.js` runs in the head, ahead of the stylesheet, and writes
`data-theme` on `<html>`; the choice is kept in `localStorage` as `ast:theme`. It also sets the
browser's `theme-color` and, for an installed iPhone app, `apple-mobile-web-app-status-bar-style`
(`black` for dark, `default` for light), which is why the script sits after both metas in every
head. With JS off the site
is light.

Light is a warm off-white page and an off-white board on a pale mat. Dark is the same thing at night: the board
goes dark too, the mats go down to a deep shade of the same colour, and a light ink takes over from the dark one.
Neither goes as far as pure white or black, and nothing big is a strong colour: the first look had both, and it was
too bright to sit with. What is still strong is small, the amber and the red tile, so they are what you see first.
Links and small headings are `--accent-text`, which is the tier's colour. Amber is never text: it cannot be read on
white. What is written on amber (`--amber-ink`, and `.fi` in a sign) is dark in both.

Every colour that differs is a token set twice in `site.css`. The board's tints (`--b-*`) are chosen against
each other rather than against the page, and each is a solid
colour rather than a transparent one: a digit with a connector behind it sits on a chip of its own
square's tint, and the two have to be the same colour. The mats are set once for each level and theme, under
*The mats*, and what stands on one is `--on-mat`, `--glass` and `--key-noted`. A print carries its own colours, in
`prints.js`: a ground and nine inks for each level, twice. A shape has the day's as its `fill` and the night's beside
it as `--n`, so a print on the page changes with the theme and nothing has to draw it again.

Text is 4.5:1 or better on whatever it can land on, which for a note is any of those tints. There
are two pencils for that reason: `--pencil`, and `--pencil-2` for a mark that is set back. Set a mark back with
the second pencil and not with opacity, which is what
took them down to 3:1. The exceptions are a mark you have crossed off, which is out of the game until you change
your mind, and a square stepping back while you hunt one digit, which is
meant to be hard to read and is one press from coming back.

**The small figures work their type size out.** `mini()` counts the longest label in a figure into
`--n`, the page sets the square in `--gcell`, and the rule on `.mini i` does the rest. Four marks or more stand in
two lines (`stack()`, and `--l` is how many), as do three where one goes or the square has a ring: four across came to 6px,
and six on the cheat sheet to under 4. On a phone the galleries go two across; under 375px a section with two lines of marks
goes one across at full size. `layout.test.js` holds the least there is, and that no label is wider than its square.

On a phone the site's name leaves the bar, which has no room for it and four destinations.

## Motion

One system for everything that moves. What a movement looks like and how long it takes is the
*Motion* section at the foot of `site.css`; when it happens is `assets/js/motion.js`. A new
animation picks one of the four durations, the two distances, the two curves and the one beat rather
than bringing its own. `--ease` is for what moves and `--fade` for what changes colour: on the first, a colour is three quarters
of the way there in 50ms, which is when an iPhone showed the second frame of a digit being lit, and it looked like no fade at all.

There are five things a thing can do. Each has a way back, and it takes one duration less.

| | Going on | Coming off | What does it |
|---|---|---|---|
| Comes in | `in`, or `next` and `prev` from a side | `out` | text, panels, lessons, months, boards, pages |
| Lands | `place`; `light` for a highlight | `lift`; a highlight washes out | a digit. A note picked out, by you or by the coach in red, is there already: it swells and settles |
| Is struck | `strike` | `unstrike` | the slash through a note you cross off |
| Is drawn | `draw` | `out` | connectors |
| Washes | `wash` | `wash` | a square's colour, a note written or rubbed out, a digit lit, the notes the coach sets back |

- **Which side a thing comes from says where you are.** What comes after arrives from the right and what
  came before from the left, whether it is a page in the bar, a lesson in the contents, a month or a
  board. Master is above Advanced. The back button goes back the way you came.
- **What has gone has gone.** `Mo.show()` puts up and takes away dialogs, covers and panels. One is closed the
  moment you close it, and what is seen leaving is a picture that nothing can press, so the next tap
  lands on the board. Something in the run of the page goes at once, as its room goes with it.
- **Words fade as they come and a panel is solid.** Two pages of words half seen through each other can't be read, so
  a list slides up on a phone and the contents unroll from under their strip.
- **A fold** (`<details>`) opens and shuts through one listener in `motion.js`, which measures it, as not
  every browser can animate to a height it hasn't been told. From a script it is `Mo.open()`, and
  `Mo.toSee()` waits for it before scrolling to what is inside.
- **Everything that can be pressed** gives under the finger and washes to its new colour: one list, near the
  foot of the section. A new control goes in it.

- **The board is never waiting.** A move is finished the moment you make it, and the animation only
  plays the way there. The next move ends whatever is still playing, so tapping quickly is safe.
- **An effect is an attribute.** `Mo.play(el, 'place', i)` sets `data-fx` and `--i`, the number of
  beats to wait, and clears both afterwards. Not a class, because `render()` rewrites `className` on
  every square.
- **`.sq` only ever changes its colour, and its tile that and its ring.** Opacity or a transform on it would make it a
  stacking context, and its notes would drop under the connector lines. Move the digit or the note.
- **The solved board** is two effects: a square's ground comes in (`dim`) as its shape grows out of the middle
  of it (`ink`), `--i` being its turn. The digits under it stay where they are.
- **Nothing on or above the board changes height**, for the reasons under the layout constants.
- **A hint shows no more than the step you asked for.** `score()` in `motion.js` puts the squares,
  lines and struck notes in the order you would find them, for the trainer and the check board both.
- **Reduced motion** is one block that sets every duration to nothing, and one test in `motion.js`.
  It follows the device; there is no switch.

On a board, `changed()` in `core.js` compares the last drawing with the new one and decides what to play,
for both boards; `changes()` beside each `render()` adds what only that board has. **Nothing changes colour at a stroke**, and
`motion.test.js` holds it to that: with everything that is playing stopped at its start, the board has to look as it did before the press.
What goes by less than a fifth is let off: with a digit lit the other notes go back by a tenth, at once, and nobody sees it. The next test
wants every colour to be under halfway two frames after the press, as a fade can be there and too quick to see. **Ink changes once, when its
ground is halfway** (`--turn-at`): at night a lit digit goes from light on dark to dark on light, and with both fading it was gone for four frames.

A board is a thousand things, so what fades was measured, on a processor slowed four times over. The longest frame of a press is
about what it was when most of this snapped, 90 to 130ms, because of what the measuring found:

- **A note fades because it is marked**, and `changed()` marks the ones that will look different. A mark on the board itself, or a
  rule that starts from one, is worked out again for every note there is: 90ms, twice.
- **Text put back the same is new text to a browser**, and all 81 squares were laid out again on every tap. `C.write()` and
  `C.wear()` in `core.js` touch only what is different.
- **A note's weight changes once**, on the way. Fading it lays its square out on every frame, and cost a third of them.
  Changed first, it was a flicker before the fade.
- **Every square has its tile** (`.sq::before`), in its own colour, and only that fades. One coming out of nothing over a square that is
  changing too gets there in half the time, and both fading is twice the work.
- **Hatching is a layer over the tile** (`.notes::before`), as a picture can't be faded into a colour, and a digit has a ground of its
  own only where there are lines or hatching for it to stand clear of (`.lined`).

On the generated pages the beats are in the markup: `lines()` in `mini.py` times the connectors,
`mini()` and `Board.draw()` the struck marks. A lesson figure's lines draw when you scroll to it.

Changing page is the browser's own cross-document view transition, so there is no loader and a
browser without it just changes page. `motion.js` asks for it and not `site.css`: the browser settles whether
a page takes part when it reaches `<body>`, before a stylesheet has arrived, and while the rule was in
there one change in eight was animated and nothing said so. From lesson to lesson is the same thing within a
page (`turn()` in `views.js`), and a browser without that plays the new one in. The bar's parts are named one by one in `site.css` so they
stay put. That is why `tier.js` is loaded straight after the bar and not at the foot: the switch and
the theme button have to be there before the first paint. A technique's name on a card grows into the
heading it leads to, and then nothing else on the page goes anywhere.

The other tests all run with motion off. `tests/motion.test.js` has it on: each way on a board and off
it, each page to the next, and that what has closed has closed.

To look at one, stop it partway in the console, then take the screenshot:

```js
document.getAnimations().forEach(a => { a.pause(); a.currentTime = 200; })
```

## Words

A word for each job, and the site is consistent about them — worth keeping that way, because
they are near-synonyms in ordinary sudoku writing and drift is invisible until someone reads two
pages in a row.

- **Pattern** — the configuration on the board, and the site's countable noun for the nine.
  *Nine patterns, the pattern doing the work, pattern cells.* The default; when in doubt, use it.
- **Technique** — the named method you apply, as a method: the drills, the coach ladder, the
  detectors in `techniques.js`.
- **Area names in the site bar** — *Learn, Practise, Play, Check* — name what you have come to do.
  The pages keep their nouns in prose: the lesson or reference, the cheat sheet, the gallery, the
  pattern check. Neither replaces the other. The Play page is *the Play page* there, and *the coach*
  where it is the coach that is meant; *the trainer* is a word for this file and the code.
- **Square, mark, spot, line** are the lessons' words. A *square* is never a cell. A *mark* is a digit
  that could still go in one. A *spot* is a square where one particular digit could go. A *line* is a
  row or a column, and all three together are spelled out as *row, column or box*. The trainer's coach
  says *unit* and *candidate* for short, and *Pencil marks* explains both.
- **Shape** is not used as a synonym for either pattern or technique. It was — in the hero, the figure captions and the
  cheat sheet's title — and the pages ended up disagreeing about what to call the same thing.
