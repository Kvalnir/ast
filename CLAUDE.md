# Working on this repo

Static site, no build step, served from `main` at kvalnir.github.io/ast/. The README
(`docs/README.md`) is the long version; these are the rules that bite if you skip them.

GitHub Pages is all there is: no server and no container, and nothing should be added that needs one. Every push to
`main` spends Actions minutes on the Pages deploy, so group changes into one push, and add no workflow that
starts by itself.

## Before you push

- **Bump `VERSION` in `sw.js`** whenever any precached file changes (every page, `site.css`,
  every script, the fonts, the icons). Nothing does it for you, and pages are served from that
  cache too, so without it a returning visitor sees none of the change. One-line comment on what
  changed.
- **No inline scripts.** Every page's `Content-Security-Policy` blocks them silently. A new script
  is a file in `assets/js` and a line in the precache list. README, *What a page may load*.
- **Run the PII hook by hand** — `bash .githooks/pre-commit` after staging. `core.hooksPath` is
  local config and is not set in every clone, so the hook that guards this public repo may not
  fire on its own.
- **`git add` named paths, never `-A`.** Under WSL the root picks up dotfiles that must not be
  published. `.gitignore` covers the known ones; a blanket add is the wrong habit here.
- **Run the tests if there is node**: `cd tests && npm ci && npm test`, under a minute. Nothing runs them for
  you: the workflow on GitHub is started by hand only, to save Actions minutes, and stays that way. README, *The tests*.
- **Look at what it did to the pages**: `cd tests && node looks.js` draws every page as published and as it is here, about a
  minute, and lists what differs. Anything on the list you didn't mean to change is a fault. README, *The tests*.
- **Push to `main`.** That push is the deploy and the only way the site can be tested for real.
  No feature branches.

## Generated pages

`index.html`, `cheatsheet.html`, `gallery.html`, `master.html`, `master-cheatsheet.html` and
`master-gallery.html` are **outputs of `tools/*.py`**, and so are `assets/js/signs.js` and `assets/css/marks.css`
(`tools/signs.py`), and `assets/js/figures.js` and `figures-master.js`, which the two galleries write. Edit the generator (or `tools/lesson_data.py`
and `tools/master_lesson_data.py` for what a lesson says, `tools/lesson.py` for how one is laid out,
`tools/template.html` for the views that aren't lessons, or `tools/shell.py` for the head, bar,
contents and foot all six share) and regenerate — a hand edit to the page is reverted the next time
anyone runs the script. All six are seeded and deterministic; the whole set rebuilds in under
ten seconds from `tools/`. Check that the committed page matches its generator before and
after: regenerate into a scratch copy and `diff`.

`tools/bank.py` **regenerates the puzzle bank the moment it runs** — no arguments, no dry run,
minutes of uniqueness checking. Do not invoke it unless the bank is meant to change. It writes
only at the end, so a killed run leaves `bank.json` intact.

## Where things are decided once

- **Technique names**: `SudokuTech.NAME` and `SudokuMaster.NAME` in the JS; `lesson_data.py`,
  `cheatsheet.py`, `master_data.py` on the Python side. A rename is one edit per side.
- **Technique order**: `rank` in `assets/js/techniques.js` and `BASIC`/`ADVANCED` in `tools/engine.py`.
  The bank's "needs" tags come from the Python walk and the coach walks the JS one; a detector
  written on one side and never called on the other is how the coach went four months without
  seeing a hidden triple.
- **What a pattern is**: `tests/patterns.js` says it a second time for all of them, and `coach.test.js` wants the coach to find exactly
  those. A pattern with a smaller one inside is the smaller one: `within()` in `techniques.js`, and again in `engine.py`. A name the
  lesson wouldn't give it is a fault, even when the move is right. Change what one is in the detector, `verify()`, `audit()`, the lesson and there.
- **Which moves the coach offers**: `trusted()` in `play-coach.js`, never `allFindings()` for a board somebody is playing. On one with
  a wrong digit or a lost note it offers only what would be there without the mistake. README, *The coach never offers*.
- **The steps of a hint**: `STEP` in `play-board.js`, which the buttons in `trainer.html` and `score()` in `motion.js` follow. No other number for one anywhere. `showStep()` in
  `play-coach.js` is the only thing that opens one, and counts it once (`tally.opened`). `S.lit` is the digit the player lit and `S.focus` what is lit:
  the coach borrows the light and never writes `S.lit`. `S.mine` draws the board as if there were no hint, so whatever draws one asks it first.
- **What became of a hint**: `assets/js/follow.js`, which touches nothing on the page. `S.hint` is the hint in hand and outlasts the pattern
  being on the board; `follow()` in `play-coach.js` sets `S.pick` and `S.level` from it, so to be rid of one it is `dropHint()`. `S.did` is what the last press
  crossed off or wrote: `snapshot()` starts it, `mark()`, `ruleOut()` and `enter()` fill it in, `recompute()` uses it up. A hint is replaced, never
  changed, as Undo keeps the old ones. Two with the same squares are told apart by `same()`, not `key()`. It says whether the hint takes a digit off, never whether that was the true one.
- **How a pattern lies**: `assets/js/lies.js`, the Pattern step. It never says or shows where: no row, column, box or square by name, and no box edges on the
  drawing, which would give it away. A new technique needs a sentence there and a reader for it in `engine.test.js`.
- **Where the coach's words are**: `#hint`, one block, beside the board from 1040px and in the pads' place under that, moved by `renderCard()` in
  `play-draw.js`. `hint.test.js` holds the board, the buttons and the words to one screen.
- **How the check board reads the squares**: `audit()` in `techniques.js` and `master.js`, through `bestReading()` in
  `core.js`, which tries every reading and keeps the best. Where squares can be read two ways (which digit, rows or
  columns, which ends), ask `choose()` and never take the first. A *no* means every one failed.
- **Difficulty tiers**: `tier_of()` in `tools/bank.py` and `tierOf()` in `assets/js/import.js`
  are the same rule twice. Change both. (The trainer and the maker's worker both read the JS one.)
- **The difficulties, today's puzzle and the record**: `assets/js/game.js` (`SudokuGame`). `LEVELS` is
  the five levels and what each asks; `WEEK` is which one each day gets. It touches nothing on the page.
- **What is kept, and how two copies of it merge**: `assets/js/keep.js`, with the record's own half in
  `game.js` (`mergeRecord`). The record is written by `store()` there and nothing else, which leaves the noughts out. Counts live in a part per device and are only ever added to there. Anything new
  that should survive a restore or reach another device goes through `gather()`, `tidy()` and `merge()`, and `newer()` if it can't wait.
- **A line for every game, and the last few tries at each pattern**: `past`, `tries` and `looks` in `game.js`, and what is made of them
  `past.js`, which only reads. A line's fields are never moved or renamed: there are years of them. `weak()` and `got()` go by the last few, never by the counts.
- **A setting**: `LIKE` in `keep.js` is every one there is, with what it is to begin with and what it may be, and a new one goes there. All of them go to every
  device, the last changed winning. `putOn()` in `play-games.js` does whatever one does to the page when it comes from elsewhere, so a new one that shows goes in there too.
  The switch in the bar counts only when it is pressed (`choose()` in `tier.js`).
- **The same record on every device**: `assets/js/sync.js` asks GitHub and `play-sync.js` decides when and shows it. What comes back is laid
  out by `level()` in `keep.js`, not `lay()`, which is for a file asked for by name: they differ over a cleared record. The key lives in `ast:sync` and nothing
  else may hold it, print it or put it in a parcel. `trainer.html` alone may ask `https://api.github.com`; no page may ask anything else. Whatever
  throws a puzzle away or finishes one calls `syncSoon()`. After changing how two copies merge, `SEED=9 node --test sync.test.js`, with a few seeds.
- **The calendar of daily puzzles**: `assets/js/days.js` draws it and says what is on it; what a press does to the board is
  `playDay()` and `partOf()` in `play-games.js`. `prints` in the record is every day finished, `days` only the ones done on their
  day, which `add()` in `game.js` decides. `FIRST` there is the day it starts, and `soFar()` in `days.js` the one count of a month. A day is kept as `pack()` in `prints.js` writes it: never change that code's letters.
- **Changing the puzzle on the board**: `makeWay()` in `play-games.js` puts one to one side and takes the other off the shelf, in the
  order that never loses one. Nothing else calls `setAside()` first and looks for the other after. `endGame()` is the only thing that gives up
  the one on the board.
- **What a game was, move by move**: `assets/js/replay.js`. `writeDown()` in `play-coach.js` compares boards; a
  move the coach makes sets `S.by = 1` before `recompute()`.
- **Reading a screenshot**: `assets/js/scan.js`, which touches nothing on the page; `readShot()` in `play-bring.js`
  puts the answer on the board. Other apps' screenshots are never committed, here or as test pictures. It knows a hint
  on this site's board by `--b-pat`, repeated there as `HINTED`, and it relies on the squares being even ninths. After a change, read this site's own board back with
  notes highlighted, a digit lit and squares selected, in every level's colours, and other styles too: what helps one can break another. A note
  is pale, and so crossed off, only beside others in its own ink. `corners()` clears the bend of a ring and must leave a note printed in the
  corner, which meets the same two sides. Try every pair of highlights that can meet in a square, and a JPEG. The
  browser here draws text in plain grey and Windows doesn't: `shot.test.js` shows how to make a picture like one from there.
- **How a puzzle is dealt**: `assets/js/gen.js`. The day's puzzle is a seed through it, so any change to
  how it deals changes today's puzzle for everybody, and every day on the calendar they haven't done. Not a reason not to, but do it knowingly.
- **How squares are selected**, on both boards: `picking()` in `assets/js/core.js`. A drag takes empty squares only and a
  tap takes any; with several selected a number on the pen lets go of them and lights up (`press()`, `pen()`). Test a change to it with
  real touch input (CDP `Input.dispatchTouchEvent`), not a mouse or made-up events: the browser's own
  scrolling is what breaks it, and neither of those has any.
- **What is lit once a digit is written**: the number you asked for stays, and the light goes along only when nobody asked. `S.litBy`
  says who did, and `light()` in `play-board.js` is what lights a digit, never `S.focus = d` by hand; `S.focus = null` puts it out.
- **A tap and a hold on the pads**: `tapOrHold()` in `assets/js/play-board.js`. The same goes for testing it. A hold
  always highlights, on either pad, and the buttons choose what a tap on the left one does. The pen's is a shortcut and
  nothing on the page mentions it. A left key is at full strength when what it wears is so in every selected square, half (`.some`) when in only some.
  Loudest first it goes highlighted, still in, crossed off, not there; the solid grey is only for a mark you wrote.
- **The two pads say different things**: the left what the selected squares have, the right what the board has left. Selecting
  changes nothing on the right except in Erase; a digit there goes back only with all nine placed. They must not look alike either: the left is one square made
  large (`.padmark` is the tile, a key on it has none) and the right is nine keys that keep their shape. On a phone `--key`
  comes from the width, and whatever is added to that column comes out of the keys. `layout.test.js` holds both.
- **Two of a digit highlighted cross off the rest**: `ruleOut()` in `assets/js/play-moves.js`, called only when a highlight
  goes on. The two have to be in one box: it clears that, and the row or column if they are in line, and never pairs a
  square with one in another box. It is given only what the press has just lit, and Autoclear follows it in that
  box alone. Two held together are the pair, and an older highlight saves nothing, in the box or along the line; being
  held with the pair does. Held along a line across boxes, nothing goes. `S.pairs` is its switch in Settings. On a board of your own notes (`S.own`) it rubs out, as nothing is
  crossed off there.
- **What a digit does to the notes**: `cover()` and `uncover()` in `assets/js/core.js`, for both boards. Nothing else
  writes a digit into `S.grid` during play or takes one out, or the notes it covered can't come back. `S.under` holds
  them, is saved with the position, and is worked out by `bury()` after anything that rebuilds the notes from the digits.
- **What a press does**: `tests/rules.test.js` says it a second time, in its own words, and plays the two against each
  other. Change a rule and that has to change with it. Say what every press should do before fixing one that doesn't.
- **Connector colours**: `lines()` in `tools/mini.py` and `lineColours()` in `assets/js/core.js`.
  Both also put `pathLength="1"` on solid lines, which is what the drawing effect needs, and both turn four links
  that make a rectangle into one frame.
- **The look**: README, *The look*. Amber is the pattern and nothing else; buttons and what is selected are ink; what
  goes is a digit on a red tile in a hatched square, never struck through; corners are turned by about a third of the
  thing's height, except inside a square, where there is no room for it. One typeface, Rubik. The old ones in `tests/fonts` are for drawing test pictures and no page loads them.
- **The board's squares** are even ninths and the gaps between boxes are painted over them (`--gaps` in `site.css`).
  Never lay the gaps out: `picking()`, the lines and `scan.js` all divide by nine. They are `--tray`, never the mat's own
  colour, and plainer than `--rule` in both themes; any wider than .12 and small notes run together for the reader. A finding is a tile (`::before`) and
  a place to look is a wash; both fill the square, and only a box's own corners are turned (`--turn`). A ring runs just
  inside the square's edge, and a note's chip is its ninth of the square, so nothing meets anything else.
- **A lit digit is found at a glance**: every note of it is `--b-hit`, highlighted or not (a highlight on one is a
  ring outside the chip, `--b-ring`, at .11em: wider, and the screenshot reader runs it into the next note), and while one is lit nothing else on the board is as strong: highlights on other digits go to
  `--b-hi-back` (`.board.finding`). A new kind of chip has to give way the same. The squares it can go in are `--b-open`
  and the rest `--b-cold`: the two have to be told apart at arm's length in both themes, so look at night first.
- **Letting go of what is selected**: the bar between the board and the pads (`#bDrop`), on both boards. On a phone the
  board and the pads are the whole screen, so tapping away from the board isn't something anyone can find. It takes no
  room of its own: the captions give way to it, and the switches at its two ends stay where they are.
- **A pattern's sign, and the icons on the buttons**: `tools/signs.py`. A sign is `SudokuSigns.sign(id)` in a script and
  `sign(id)` from `signs.py` in a generator; an icon is `<i class="ic ic-undo">`. A sign is a piece of a real board
  (`far()` and `near()`), never a tidy shape: take the squares from a position the engine found.
- **A practice figure**: `assets/js/fresh.js` makes one from the stock in `figures.js` by swapping digits, rows and
  columns, and `draw()` there writes what `mini()` in `tools/mini.py` would. Change one and the other has to follow;
  `engine.test.js` holds them to it. `drill.js` asks, and `quiz()` in `tools/shell.py` is its markup. A figure must not tell
  before it is asked: no difference in ink, order, or how many squares a yes has and a no hasn't.
- **A puzzle as a picture**: `assets/js/prints.js`, which touches nothing on the page. The inks are for each level, on its
  own colour, and set twice: a shape's `fill` is the day's and `--n` beside it the night's, which `site.css` takes up. An ink
  has to stand clear of its ground, of that theme's mat (the row of 81) and of the other eight. The first pages' prints are
  `tools/heroes.json`, from `node tools/hero.js`.
- **A mat's colour**: `data-mat`, or the tier on `<body>`; *The mats* in `site.css`, pale by day and deep by night, with
  `GROUND` in `prints.js` beside it. `--mine`, your own digits' ink, goes with it. What stands on a mat is `--on-mat`, never white.
- **Colours**: tokens in `assets/css/site.css`, set twice — `:root` is light, and
  `:root[data-theme="dark"]` is dark. A new colour goes in both; a literal in a rule shows in only
  one theme. Links and small headings are `--accent-text`; amber is never text. The board's tints are `--paper`,
  `--rule*` and `--b-*`, and the `--b-*` ones are solid, never `rgba`. Notes are `--pencil`; one set
  back is `--pencil-2`, never opacity, and one crossed off is `--b-off`. `assets/js/theme.js` picks the theme and repeats the bar
  colour for `theme-color` and the iOS status-bar style; each page head loads it before the
  stylesheet, after both metas.
- **On paper**: the *On paper* section of `site.css`. A cheat sheet is one side of A4 or Letter and its rows are counted, so
  after making a card longer run `layout.test.js`. The Master sheet is full: about 5px between its rows. `theme.js` has it light while it prints.
- **Motion**: durations, curve and effects are the Motion section at the foot of `site.css`; what
  plays and when is `assets/js/motion.js`. Nothing else holds a duration or a keyframe, and `motion.test.js` looks. What has
  a way in has a way out, one duration quicker: a panel goes up and away through `Mo.show()`, a fold through `Mo.open()`, never `.hidden`,
  `showModal()` or `.open` by hand, and what a move did to a board is `changed()` in `core.js`, for both. A side says where a thing
  lies: next from the right, before from the left, Master from above. `@view-transition` is asked for in `motion.js`, as in
  the stylesheet it comes too late to count. A new control goes in the one list of what gives when pressed. Never put
  opacity or a transform on `.sq` (its notes drop under the connector lines). `tier.js` loads right
  after the bar on every page, not at the foot. Nothing on a board changes colour at a stroke: a new thing drawn there is marked in `changed()`
  so that it fades, each note by itself and never the whole board, which costs a phone the frames. What moves is on `--ease` and what changes colour
  on `--fade`, or it is over before it is seen; ink changes once, at `--turn-at`, or at night it meets its ground halfway. README, *Motion*.
- **How large a small figure's marks are**: `mini()` in `tools/mini.py` counts them (`--n` across, `--l` lines) and `.mini i`
  in `site.css` sizes the type. Four or more go over two lines; `layout.test.js` holds the smallest there may be.
- **The app's icon**: `MARK` in `tools/icons.py`, which writes every size of it and `icon.svg`. It is a box of a real print
  and repeats the inks from `prints.js`. Run `node tools/card.js` after it, as the mark is on that picture too.
- **What a shared link shows**: `card()` in `tools/shell.py`, repeated by hand in `trainer.html` and `check.html`; the
  picture is `tools/card.js`.
- **What a master technique is, in short**: `tools/master_data.py`, shared by three pages. Its lesson
  is in `tools/master_lesson_data.py`.
- **Puzzles that need a rare one**: `tools/rare.json`, repeated as `RARE` in `play-drills.js`; a test holds the two together
  and checks each still needs it, which a new detector can end. `node tools/census-master.js SEED COUNT` says how rare one is.
- **A lesson's board**: `tools/examples.json`, `triple-examples.json` and `master-lessons.json`. Every
  figure of it (lesson, overview, cheat sheet) is drawn from there. The lesson states what it says
  about the board as `b.spots`, `b.marks` and so on, and the build stops if that isn't so. After
  changing a board run `node tools/check-lessons.js`. README, *How a lesson is written*.
- **Lines on a figure** only where they mean a link or two spots in a row: along a row of digits a line
  reads as crossing them out.

## Layout constants that were measured, not derived

`--rest` on `.tplay` in `site.css` sizes the board against the
viewport height, on the trainer and the check page both, and was measured in a browser at a 900px window. If anything
in that column changes height — the status line, the hint line, the pads, the tools — re-measure:
the column's bottom should land just above the viewport bottom. Over, and `position:sticky`
stops working; short, and the board is smaller than it could be.

A phone on its side has the board on the left and the rest beside it (`(max-height:480px) and (min-width:600px)`), and under
800px takes the upright phone's rules for the pads and the tools. An iPhone gives a page less than its width there: look at
750 by 381 and not only at 844 by 390.

The mat sticks at `var(--bar) + 6px`, under the sticky site bar, and on desktop `.tside`
carries 46px of the page's foot so the grid ends close enough to the page bottom for the board
to stay stuck to the end. Change the bar's height, the page's bottom padding or the 6px, and
check the mat's top after scrolling to the end of the page (it should be 58px at a 900px
window).

The solved board is covered by its print (`#turned`, `turnOver()` in `play-finish.js`), a shape on each square: the squares are
even ninths there too. The finished card sits in the pads' own grid area (`.deck.done`), so the page doesn't jump when a
puzzle is solved. It is allowed to be taller than the pads on a phone and must not be shorter.

The six generated pages show **one view at a time**: `<section class="view" id data-title>`, chosen
by the hash, by `assets/js/views.js`. A new lesson is a section and a line in its generator's
`CONTENTS`; the previous and next links and the phone's strip follow from that. `--strip` (45px, only
under 1000px) is that strip's height, and landing offsets use `--bar` and `--strip`. The contents
column has to fit a 900px window without scrolling. README, *How the reading pages work*.

A class on those pages can also be one the trainer or the check board uses (`.look` and `.step` both
were, and `.picks`, which is the gallery's list of boards, so New game's lists are `.games` and `.game`).
After adding a rule, measure the two boards again.

The trainer has no entry text, just the status line (level, clock, progress, New game) and the row of 81; the check
board's entry text is one sentence on purpose, beside the board. Every line of prose above the board is a line taken from
the grid on every visit, on every phone.

## Verifying

The Play page's script is eleven parts, listed at the top of `play-board.js`: each says at its head what it takes from the
others and at its foot what it gives them. A new name another part needs goes in both places. Between parts one name
given twice, or never, stops the page; within a part **two functions with one name is not an error**, the second
quietly wins, which once broke Undo on the live site, and `files.test.js` is what looks for it. After touching the board,
write a digit and press Undo.

No node on the usual machine. The engine checks in the README run unchanged in a browser
console on any page of the site (`SudokuCore`, `SudokuTech`, `SudokuMaster`, `SUDOKU_BANK` are
globals). Expected: `solved 32/32 assertions 2047 fails 0`.

The gitignored `dev/` directory may hold a headless-Chromium harness (`dev/scripts/dev-browser.sh`)
for screenshots and `eval`; git will never show it, so look before assuming there is no way to
render a page. Its service worker serves assets cache-first, so the first shot after an edit is
the previous build — take two.

## Words

The lessons say **square** (never cell), **mark**, **spot**, and **row, column or box** spelled out.
Only the trainer's coach says *unit* and *candidate*. The page is **Play** in the bar and *the Play page*
in prose, or *the coach* where that is what is meant; *trainer* is for the code and the README.

**Pattern** is the configuration on the board and the countable noun for the nine. **Technique**
is the named method. **Shape** is not a synonym for either. The README's *Words* section has the
reasoning; the pages are consistent about this and should stay so.
