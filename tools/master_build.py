# Generates ../master.html — the lesson page for the tier above the nine.
#
# Same job as build.py does for index.html, and deliberately shorter. The
# Advanced page has to teach someone who has never deliberately eliminated a
# candidate; this one is written for a reader who has already broken the
# News+ challenging tier with the nine, so it spends its length on the ONE
# thing that tier does not need and this one cannot do without: why each of
# these is true. A chain you cannot reconstruct at the board is a chain you
# will not trust enough to delete anything with.
#
# Prose lives in master_data.py, shared with the crib and the drill. Figures
# come from master-examples.json by way of masterfig.py — real positions from
# real puzzles, every elimination checked against the puzzle's own solution
# before it was written down. Nothing on this page is drawn by hand.
#
# Run:  python3 master_build.py

import json
from master_data import TECH, ORDER
from masterfig import figure, killed
from mini import mini
import shell

EX = json.load(open("./master-examples.json"))


def example(key, n=0):
    got = EX["yes"].get(key) or []
    return got[n] if len(got) > n else None


def fig_html(inst, t):
    """The caption says WHERE and WHAT DIES, in the width a 216px figure has.
       The argument on this particular position is prose, so it goes in the
       body beside the general one rather than under the picture."""
    kills = killed(inst)
    region = inst["region"]
    if region and kills.startswith(region + " "):
        region = None   # BUG+1: the region is the one square the caption already names
    return '''
      <figure class="mfig">
        %s
        <figcaption class="figcap"><b>%s.</b>%s</figcaption>
      </figure>''' % (mini(figure(inst, True)), region or t["title"],
                      (" " + kills) if kills else "")


def section(t):
    """One technique, as a view of its own: the board beside the argument, and
       under the pair of them the way it goes wrong and what it is worth."""
    inst = example(t["key"])
    fig = fig_html(inst, t) if inst else ""
    case = ('<p class="mcase"><span>On this board</span>%s</p>' % inst["why"]) if inst and inst["why"] else ""
    return """
<section class="view case" id="%(id)s" data-title="%(name)s">
  <header class="viewhead">
    <span class="eyebrow"><i>%(n)s</i> %(family)s</span>
    <h2>%(title)s</h2>
    <p class="look">%(what)s</p>
  </header>
  <div class="pair">%(fig)s
    <div class="say">
      <h3 class="sub">Why it works</h3>
      <p class="mwhy">%(why)s</p>
      %(case)s
      <div class="scan"><span>How to find it</span><p>%(find)s</p>
        <span>Then delete</span><p>%(kill)s</p></div>
    </div>
    <p class="watch"><span>Where it goes wrong</span>%(guard)s</p>
  </div>
  <div class="auto%(long)s"><span>Is it worth looking for?</span><p>%(cost)s</p></div>
  %(foot)s
</section>""" % dict(t, fig=fig, case=case, long=shell.long(t["cost"]), name=shell.plain(t["title"]), foot=shell.foot(SEQ, t["id"], leads(t)))


def leads(t):
    """Where the lesson leads. BUG+1 has no figures to practise on: see
       master_gallery.py."""
    out = []
    if t["id"] != "bug":
        out.append(("master-gallery.html#%s" % t["id"], "Spot it", "Nine figures, and three of them are fakes."))
    out.append(("trainer.html#drill=%s" % t["id"], "Play it", "A live board where it&rsquo;s the next move."))
    return out


# The contents, in reading order. The families come in the order the nine do.
FAMILIES = []
for k in ORDER:
    t = TECH[k]
    if not FAMILIES or FAMILIES[-1][0] != t["family"]: FAMILIES.append((t["family"], []))
    FAMILIES[-1][1].append((t["id"], t["title"]))
CONTENTS = ([(None, [("overview", "Overview")]),
             ("Before you start", [("links", "Strong and weak links")])]
            + FAMILIES
            + [("At the board", [("order", "The order to work in"), ("uniqueness", "The two that trust the puzzle")])])
SEQ = shell.order(CONTENTS)

GIST = {
    "unique-rectangle": "The same pair on four corners, in two boxes.",
    "bug": "Every cell is down to two marks but one.",
    "finned-fish": "An X-Wing with a spot too many, in one box.",
    "kite": "A row and a column that meet in a box.",
    "empty-rectangle": "A box whose spots make an L.",
    "colouring": "One digit&rsquo;s strong links, in two colours.",
    "w-wing": "Two matching pairs, joined by a strong link.",
    "xy-chain": "Two-mark cells in a line, ending where it began.",
    "aic": "Strong, weak, strong: the one behind the rest.",
}
PCARDS = shell.cards([("#" + TECH[k]["id"], mini(figure(example(TECH[k]["key"]), True)), TECH[k]["title"], GIST[k])
                      for k in ORDER])
SECTIONS = "".join(section(TECH[k]) for k in ORDER)

LEGEND = shell.legend([
    ("b", "Amber cells are the pattern doing the work"),
    ("l", "Lines connect the pattern: one colour per pair, and a dashed line takes the colours of both pairs it joins"),
    ("p", "Ringed cells are the ends, fins or wings"),
    ("k", "Struck red digits are the candidates it removes")])

PAGE = shell.head("Master techniques &mdash; Advanced Sudoku Techniques",
                  "The tier above the nine: unique rectangles, BUG+1, finned fish, kites, empty rectangles, colouring, W-Wings, XY-chains and the alternating inference chain that generates most of them.") + f"""
<body data-page="patterns" data-tier="master">
<div class="wrap">

  {shell.bar("patterns", "master")}
  <script src="assets/js/tier.js"></script>
<div class="paper">
  {shell.rail("Lessons", CONTENTS, shell.switch("patterns", "master"),
              '<p class="tocmore"><a href="index.html">&larr; Advanced tier: the first nine</a></p>')}
<main>
<h1 class="sr-only" id="bar-ready">The nine master patterns, a lesson each</h1>

<section class="view home" id="overview" data-home data-title="Master techniques &mdash; Advanced Sudoku Techniques">
  <header class="hero">
    <p class="kicker">Master tier &middot; beyond the News+ challenging grid</p>
    <h2 class="headline">Nine more, and really <em>one idea</em>.</h2>
    <p class="lede">The <a href="index.html">first nine</a> will get you through every News+ challenging puzzle. Beyond that, a puzzle will now and then reach a point where none of them can find a move. These can, and seven of them are one idea laid out in different ways: the <b>strong link</b>, a unit where a digit has exactly two possible squares, so one of them must be right.</p>
    <p class="ways"><a class="button" href="#links">Start with strong links</a> <a class="button quiet" href="master-cheatsheet.html">Open the cheat sheet</a> <a class="button quiet carryon" hidden>Carry on: <b></b></a></p>
    <p class="waysnote">New to these? Take the lessons in order; each pattern ends with boards to practise it on. Here to refresh one? Pick it below.</p>
  </header>

  <h3 class="sub">The patterns</h3>
  {PCARDS}

  <div class="cols three">
    <div>
      <h3 class="sub">Before you start</h3>
      <ul class="onward">
        <li><a href="#links"><b>Strong and weak links</b> <span>The two ideas this whole tier rests on.</span></a></li>
        <li><a href="index.html"><b>Advanced tier</b> <span>The first nine, which still come first in every puzzle.</span></a></li>
      </ul>
    </div>
    <div>
      <h3 class="sub">At the board</h3>
      <ul class="onward">
        <li><a href="#order"><b>The order to work in</b> <span>What to look for once the first nine run out.</span></a></li>
        <li><a href="#uniqueness"><b>The two that trust the puzzle</b> <span>Why the unique rectangle and BUG+1 need care.</span></a></li>
      </ul>
    </div>
    <div>
      <h3 class="sub">Put it to work</h3>
      <ul class="onward">
        <li><a href="master-gallery.html"><b>Practise</b> <span>Each pattern on nine boards, three of them fakes.</span></a></li>
        <li><a href="trainer.html"><b>Train</b> <span>A live board that tells you which patterns are in it.</span></a></li>
        <li><a href="check.html"><b>Check</b> <span>Copy in squares from another screen and test them.</span></a></li>
      </ul>
    </div>
  </div>

  <h3 class="sub">Reading the figures</h3>
  {LEGEND}
  <p class="galnote">Squares are named like <code>r5c3</code>, for row 5, column 3, and boxes are numbered 1 to 9, left to right and top to bottom. The words these techniques use, like <i>fin</i> and <i>far end</i>, are collected on <a href="master-cheatsheet.html#glossary">the cheat sheet</a>.</p>
</section>

<section class="view block" id="links" data-title="Strong and weak links">
  <header class="viewhead">
    <span class="eyebrow">Before you start</span>
    <h2>Strong links, weak links, and what a chain is</h2>
  </header>
  <div class="cols">
    <div>
  <p>This whole tier rests on two ideas, and it&rsquo;s worth being able to state them exactly.</p>
  <ul>
    <li><b>A strong link</b> joins two candidates where <i>at least one is true</i>. There are two kinds: a unit with exactly two places for a digit, and a cell with exactly two candidates. You can count both, and counting them is the whole skill.</li>
    <li><b>A weak link</b> joins two candidates where <i>at most one is true</i>: the same digit in two cells of a unit, or two digits in one cell. These are everywhere; they&rsquo;re just the rules of sudoku.</li>
  </ul>
  <p>Alternate them, starting and ending with a strong link, and you have a chain that proves <b>at least one of its two ends is true</b>. That one sentence is the whole of the <a href="#aic">alternating inference chain</a>, or AIC, and all but two of the named patterns (the unique rectangle and BUG+1) are particular short chains that come up often enough to have been given names. You don&rsquo;t have to think of them that way to use them, but when none of the nine works, thinking of them that way is what lets you build a chain of your own.</p>
    </div>
    <div>
  <h3 class="top">What this changes about scanning</h3>
  <p>On the Advanced tier, the question you scan with is <i>where can this digit go?</i> Up here it&rsquo;s <i>which lines have exactly two spots?</i> It&rsquo;s a different question about the same board, and you can answer it while you&rsquo;re already counting for X-Wings. Write the two-spot lines down as you find them. Half the techniques here are just two entries from that list compared side by side.</p>
    </div>
  </div>
  {shell.foot(SEQ, "links")}
</section>
{SECTIONS}

<section class="view block" id="order" data-title="The order to work in">
  <header class="viewhead">
    <span class="eyebrow">At the board</span>
    <h2>The order to work in, master edition</h2>
    <p>The Advanced routine still comes first, all of it, every time. Nothing here is worth a minute of your time while there&rsquo;s a pointing pair you haven&rsquo;t played, and even at this level, when you&rsquo;re stuck, the likeliest reason by far is still a quick move you missed or a wrong digit several steps back.</p>
  </header>
  <div class="cols">
    <div>
  <ol class="order">
    <li>Work through the <a href="index.html#order">Advanced order</a> to the end: singles, locked candidates, pairs and triples, X-Wing, skyscraper, swordfish, XY-Wing.</li>
    <li><b>Unique rectangle.</b> Easy to spot if your bi-value cells are circled: you&rsquo;re looking for the same pair twice on one line.</li>
    <li><b>Finned X-Wing.</b> You&rsquo;ve already counted the lines; now go back to the ones with three spots.</li>
    <li><b>Kite, then empty rectangle.</b> Both come from the list of two-spot lines you made during the X-Wing scan.</li>
    <li><b>Colouring</b>, one digit at a time, starting with whichever digit has the most two-spot units.</li>
    <li><b>W-Wing</b>, then <b>XY-chain</b>, both starting from the bi-value cells.</li>
    <li><b>AIC</b>, built by hand from wherever the position looks most constrained. If you&rsquo;ve got this far, expect a chain of three links, or five at the most.</li>
    <li><b>BUG+1</b> isn&rsquo;t on this list because you don&rsquo;t look for it. You notice it late in the puzzle, when every square is down to two.</li>
  </ol>
    </div>
    <div>
  <h3 class="top">What comes after these</h3>
  <p>Almost nothing you&rsquo;ll need. The next level up is about <b>sets</b> rather than chains (almost locked sets, Sue de Coq, death blossom), and after that about searching: forcing chains, Nishio, and eventually just trying a digit and seeing what breaks. They&rsquo;re left out on purpose, for the same reason the Advanced lesson stops where it does: once a technique is rarer than the mistakes you&rsquo;d make looking for it, it costs you more than it gives back.</p>
  <p>If a puzzle beats every technique on both tiers, the realistic explanations, most likely first, are: a quick move you missed, a wrong digit, an elimination you made by hand that wasn&rsquo;t sound, or a puzzle that really does need a search. The first three cover almost every case.</p>
    </div>
  </div>
  {shell.foot(SEQ, "order")}
</section>

<section class="view block" id="uniqueness" data-title="The two that trust the puzzle">
  <header class="viewhead">
    <span class="eyebrow">At the board</span>
    <h2>The two that trust the puzzle</h2>
  </header>
  <div class="cols">
    <div>
  <p>Every other technique on this site, on both tiers, works only from the grid in front of you. Give one a position with a wrong digit or a mistaken elimination in it, and it either finds nothing or finds something that contradicts something else, and you discover the mistake. That&rsquo;s worth spelling out: when something&rsquo;s wrong, they <b>fail safely</b>.</p>
  <p>The unique rectangle and BUG+1 don&rsquo;t. They rely on the puzzle having exactly one solution, which is a fact about the puzzle rather than your marks, and it stays true however badly you&rsquo;ve messed up the grid. So they keep working after you&rsquo;ve made a mistake, and what they give you is a confident, specific, wrong elimination, in exactly the situation this site spends so much time warning about.</p>
    </div>
    <div>
  <p>Two things follow, and they&rsquo;re why these two are included here, when the Advanced tier leaves them out:</p>
  <ul>
    <li><b>The trainer holds them back.</b> It won&rsquo;t offer either unless the digits on your board still lead to exactly one solution. That catches a wrong digit straight away. It can&rsquo;t catch a candidate you crossed out by mistake, because nothing can: your notes are your own claim about the position.</li>
    <li><b>Use them where the puzzle is guaranteed.</b> A puzzle from an app has one solution by design, and an app that checks your entries as you go removes the rest of the risk. On a printed puzzle from who knows where, or one you&rsquo;ve been fighting for an hour, make them the last thing you try, not the first.</li>
  </ul>
  <p>The <a href="index.html#uniqueness">last lesson on the Advanced tier</a> makes the same point from the other side, and explains why the deadly pattern is a footnote there but a technique here.</p>
    </div>
  </div>
  {shell.foot(SEQ, "uniqueness")}
</section>

</main>
</div>
<footer>
  <p>Every position in these lessons is a real point in a real puzzle with one solution, and every elimination shown has been checked against that solution, using the same code the <a href="trainer.html">trainer</a> runs.</p>
</footer>

</div>
""" + shell.close()

open("../master.html", "w").write(PAGE)
print("master.html", len(PAGE), "bytes")
missing = [k for k in ORDER if not example(TECH[k]["key"])]
if missing:
    print("  no example harvested for:", ", ".join(missing))
