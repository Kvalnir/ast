# Generates ../master.html: the lesson page for the tier above the nine, thirteen of them.
#
# Same job as build.py does for index.html, and the same layout, from lesson.py.
# The lessons' words and boards are in master_lesson_data.py; what the pattern is
# in general, which the cheat sheet and the gallery say too, is in master_data.py.
# The views around the lessons are here.
#
# Run:  python3 master_build.py

import lesson, signs
from master_data import TECH, ORDER
from master_lesson_data import LESSONS, pic
from lesson_data import LESSONS as ADVANCED
from mini import seg
import shell


def section(t):
    ls = LESSONS[t["id"]]
    return lesson.render(ls, shell.foot(SEQ, t["id"], leads(t)), lesson.aside("Is it worth looking for?", ls["cost"]))


def leads(t):
    """Where the lesson leads. BUG+1 has no figures to practise on: see
       master_gallery.py."""
    out = []
    if t["id"] != "bug":
        out.append(("master-gallery.html#%s" % t["id"], "Spot it", "Is it one or isn&rsquo;t it? Half the figures are fakes."))
    out.append(("trainer.html#drill=%s" % t["id"], "Play it", "A live board where it&rsquo;s the next move."))
    return out


# The contents, in reading order. The families come in the order the thirteen do.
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

FIRST_NINE = [c for c in ADVANCED if not c.get("extra_one")]
GIST = {
    "naked-quad": "Four squares, four digits.",
    "hidden-quad": "Four digits with four places to go.",
    "xyz-wing": "An XY-Wing with a third mark in the hinge.",
    "jellyfish": "A swordfish with a fourth line.",
    "unique-rectangle": "The same two marks on four corners, in two boxes.",
    "bug": "Every square is down to two marks but one.",
    "finned-fish": "An X-Wing with a spot too many.",
    "kite": "A row and a column that meet in a box.",
    "empty-rectangle": "A box whose spots make an L.",
    "colouring": "One digit&rsquo;s spots, in two colours.",
    "w-wing": "Two matching pairs, joined from far away.",
    "xy-chain": "Two-mark squares, passing a digit along.",
    "aic": "Is, isn&rsquo;t, is: the one behind the rest.",
}
PCARDS = shell.cards([("#" + TECH[k]["id"], TECH[k]["id"], TECH[k]["title"], GIST[k]) for k in ORDER], "master",
                     "The thirteen, by sight", "Learn the sign and you&rsquo;ll know what to look for.")
FIRST = shell.cards([("index.html#" + c["id"], c["id"], c.get("short", c["title"]), "") for c in FIRST_NINE], "advanced",
                    "The first nine, at Advanced", "They still come first, in every puzzle.", small=True)
SECTIONS = "".join(section(TECH[k]) for k in ORDER)

LEGEND = shell.legend([
    ("b", "Amber squares are the pattern"),
    ("a", "Blue squares are the second colour, in colouring"),
    ("p", "Ringed squares are its wings, ends, fins and links"),
    ("l", "Solid lines are strong links, and dotted lines show where two of them meet. Four links in a rectangle are one frame"),
    ("k", "Digits on a red tile, in a hatched square, are the marks it removes")])

# The two links and the chain, for the view that explains them. The third is the
# Advanced tier's skyscraper, seen as what it is.
LINKS = '<ul class="trio">%s</ul>' % "".join(
    '<li><div class="tfig">%s</div><p><b>%s</b> %s</p></li>' % (fig, lead, text) for lead, text, (fig, _) in [
        ("Strong.", "Row 3 has just two spots for its 4. If one&rsquo;s wrong, the other&rsquo;s right.",
         pic("Row 3 with two spots for a 4", tint=("row", 3), cells={"3-4": ("b", "4"), "3-7": ("b", "4")}, geo=[seg("3-4", "3-7")])),
        ("Weak.", "Column 4 has three spots. If one&rsquo;s right, the others are wrong, but if one&rsquo;s wrong you don&rsquo;t know which is right.",
         pic("Column 4 with three spots for a 4", tint=("col", 4), cells={"1-4": ("d", "4"), "3-4": ("b", "4"), "9-4": ("b", "4")}, geo=[seg("3-4", "9-4", "cross")])),
        ("Strong, weak, strong.", "Put them together and one of the ringed ends must be a 4. The red squares see both, so they can&rsquo;t be. It&rsquo;s a skyscraper.",
         pic("Two strong links joined by a weak one", cells={"3-4": ("b", "4"), "9-4": ("b", "4"), "3-7": ("r", "4"), "9-8": ("r", "4"), "1-8": ("x", "4"), "7-7": ("x", "4")},
             geo=[seg("3-4", "3-7"), seg("9-4", "9-8"), seg("3-4", "9-4", "cross")])),
    ])

PAGE = shell.head("Master techniques &mdash; Advanced Sudoku Techniques",
                  "The tier above the nine: quads, XYZ-Wings, jellyfish, unique rectangles, BUG+1, finned fish, kites, empty rectangles, colouring, W-Wings, XY-chains and the alternating inference chain that generates most of them.") + f"""
<body data-page="patterns" data-tier="master">
{signs.sheet([TECH[k]["id"] for k in ORDER] + [c["id"] for c in FIRST_NINE])}
<div class="wrap">

  {shell.bar("patterns", "master")}
  <script src="assets/js/tier.js"></script>
<div class="paper">
  {shell.rail("Lessons", CONTENTS, shell.switch("patterns", "master"),
              '<p class="tocmore"><a href="index.html">Advanced tier: the first nine</a></p>')}
<main>
<h1 class="sr-only" id="bar-ready">The thirteen master patterns, a lesson each</h1>

<section class="view home" id="overview" data-home data-title="Master techniques &mdash; Advanced Sudoku Techniques">
  <header class="hero two">
    <div class="herowords">
    <p class="kicker">Master tier</p>
    <h2 class="headline">Thirteen more, and mostly one idea.</h2>
    <p class="lede">The <a href="index.html">first nine</a> will get you through every News+ challenging puzzle. Beyond that, a puzzle will now and then reach a point where none of them can find a move. These can. Four are <b>a size up</b> from patterns you know. Seven of the rest are one idea laid out in different ways: the <b>strong link</b>, a row, column or box where a digit has exactly two spots, so one of them must be right.</p>
    <p class="ways"><a class="button" href="#links">Start with strong links</a> <a class="button quiet" href="master-cheatsheet.html">Open the cheat sheet</a> <a class="button quiet carryon" hidden>Carry on: <b></b></a></p>
    </div>
    {shell.hero("master")}
  </header>

  {PCARDS}
  {FIRST}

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
        <li><a href="trainer.html"><b>Play</b> <span>A new puzzle whenever you want one, with a coach for when you&rsquo;re stuck.</span></a></li>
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
    <h2>Strong and weak links</h2>
    <p>Most of this tier is built from two small ideas. You&rsquo;ve been using both already: a skyscraper is two strong links joined by a weak one.</p>
  </header>
  {LINKS}
  <div class="cols">
    <div>
  <h3 class="top">The two links</h3>
  <ul>
    <li><b>A strong link: if one&rsquo;s wrong, the other&rsquo;s right.</b> There are two kinds. A row, column or box with exactly two spots for a digit, or a square with exactly two marks.</li>
    <li><b>A weak link: if one&rsquo;s right, the other&rsquo;s wrong.</b> Any two squares that see each other, for the same digit, or any two marks in one square. These are everywhere. They&rsquo;re just the rules of sudoku.</li>
  </ul>
  <h3>Joining them up</h3>
  <p>Take turns, strong, weak, strong, and you have a chain. If its first end is wrong, then the next one&rsquo;s right, the one after that is wrong, and the last one&rsquo;s right. So <b>at least one of the two ends is right</b>, and you don&rsquo;t need to know which. Any square that would clash with both ends loses its mark.</p>
  <p>That&rsquo;s how seven of these work, from the finned X-Wing to the AIC. They have names because they come up often. (The other six are the four <a href="#naked-quad">a size up</a>, and <a href="#uniqueness">the two that trust the puzzle</a>.) When none of them is there, you can build <a href="#aic">a chain of your own</a>.</p>
    </div>
    <div>
  <h3 class="top">What to look for now</h3>
  <p>On the Advanced tier you ask <i>where can this digit go?</i> Here you ask <i>where does it have exactly two spots?</i> You can do it while you&rsquo;re already counting for X-Wings and skyscrapers.</p>
  <ul>
    <li><b>Write the list down</b>, one digit at a time: <code>r3: c4 c7</code>, <code>c1: r6 r9</code>. Kites, empty rectangles and colouring all start from it.</li>
    <li><b>Include boxes.</b> A box with exactly two spots is as good as a row with two, and it&rsquo;s the one people forget.</li>
    <li><b>Know your two-mark squares.</b> Each is a strong link between two digits. W-Wings and XY-chains are made of them.</li>
  </ul>
  <h3>How often you&rsquo;ll need this tier</h3>
  <p>In 4,000 hard puzzles made by this site&rsquo;s own generator, seven in ten were solved with the first nine alone. Of the rest, two in five needed a <a href="#finned-fish">finned X-Wing</a> somewhere, so start with that if you only want one.</p>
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
    <li>Work through the <a href="index.html#order">Advanced order</a> to the end, from singles to the XY-Wing.</li>
    <li><b>XYZ-Wing.</b> You&rsquo;ve just been looking for XY-Wings. Look again where the hinge has three marks.</li>
    <li><b>Finned X-Wing.</b> You&rsquo;ve already counted the rows and columns. Go back to the ones with three or four spots.</li>
    <li><b>Kite, then empty rectangle.</b> Both come from the list of rows and columns with exactly two spots.</li>
    <li><b>Unique rectangle.</b> Go back over your naked pairs, and follow their lines out of the box.</li>
    <li><b>W-Wing, then XY-chain.</b> Both start from the squares with two marks.</li>
    <li><b>Colouring</b>, starting with the digit that has the most two-spot rows and columns.</li>
    <li><b>AIC.</b> Start from a square with three marks, and expect a chain of five links. Every three-link one already has a name.</li>
    <li><b>The quads and the jellyfish</b> are only worth a look when something is still nearly empty: a row, column or box with eight or nine empty squares, or a digit that&rsquo;s been placed once at most.</li>
    <li><b>BUG+1</b> has no place in the list, because you don&rsquo;t look for it. You notice it near the end, when every other square is down to two marks.</li>
  </ol>
  <p>The coach on the <b>Play</b> page names them in the order of the lessons, so it may offer you a naked quad or a unique rectangle before a finned X-Wing. Both are fine. This is the order that&rsquo;s quickest to look in.</p>
    </div>
    <div>
  <h3 class="top">What comes after these</h3>
  <p>Almost nothing you&rsquo;ll need. The next level up is about <b>sets</b> rather than chains (almost locked sets, Sue de Coq, death blossom), and after that about searching: forcing chains, Nishio, and eventually just trying a digit and seeing what breaks. They&rsquo;re left out on purpose, for the same reason the Advanced lesson stops where it does: once a technique is rarer than the mistakes you&rsquo;d make looking for it, it costs you more than it gives back.</p>
  <p>If a puzzle beats every technique on both tiers, the realistic explanations, most likely first, are: a quick move you missed, a wrong digit, a mark you crossed off by hand that you shouldn&rsquo;t have, or a puzzle that really does need a search. The first three cover almost every case.</p>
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
  <p>Every other technique on this site, on both tiers, works only from the grid in front of you. Give one a board with a wrong digit or a missing mark in it, and it either finds nothing or finds something that contradicts something else, and you discover the mistake. That&rsquo;s worth spelling out: when something&rsquo;s wrong, they <b>fail safely</b>.</p>
  <p>The unique rectangle and BUG+1 don&rsquo;t. They rely on the puzzle having exactly one solution, which is a fact about the puzzle rather than your marks, and it stays true however badly you&rsquo;ve messed up the grid. So they keep working after you&rsquo;ve made a mistake, and what they give you is a confident wrong answer, in exactly the situation this site spends so much time warning about.</p>
    </div>
    <div>
  <p>Two things follow, and they&rsquo;re why these two are included here, when the Advanced tier leaves them out:</p>
  <ul>
    <li><b>The coach holds them back.</b> It won&rsquo;t offer either unless the digits on your board still lead to exactly one solution. That catches a wrong digit straight away. It can&rsquo;t catch a mark you crossed off by mistake, because nothing can: your notes are your own claim about the position.</li>
    <li><b>Use them where the puzzle is guaranteed.</b> A puzzle from an app has one solution by design, and an app that checks your entries as you go removes the rest of the risk. On a printed puzzle from who knows where, or one you&rsquo;ve been fighting for an hour, make them the last thing you try, not the first.</li>
  </ul>
  <p>The <a href="index.html#uniqueness">last lesson on the Advanced tier</a> makes the same point from the other side, and explains why the unique rectangle is a footnote there but a lesson here.</p>
    </div>
  </div>
  {shell.foot(SEQ, "uniqueness")}
</section>

</main>
</div>
<footer>
  <p>Every position in these lessons is a real point in a real puzzle with one solution, and every mark they cross off has been checked against that solution, using the same code the <a href="trainer.html">coach</a> runs.</p>
</footer>

</div>
""" + shell.close()

open("../master.html", "w").write(PAGE)
print("master.html", len(PAGE), "bytes")
