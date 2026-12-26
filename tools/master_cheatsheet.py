# Generates ../master-cheatsheet.html: the sheet for the tier above the nine.
#
# The same page as cheatsheet.py, one tier up. The figures are the lessons' own
# boards drawn small, by way of master_lesson_data.py, and the words are
# master_data.py's.
#
# One difference is the WHY line. On the Advanced sheet a card is what to look
# for and what to cross off, because you already believe the technique. Up here
# the argument is the thing you forget mid-puzzle, so every card carries the
# one sentence that reconstructs it.
#
# Run:  python3 master_cheatsheet.py

from master_data import TECH, ORDER
from master_lesson_data import LESSONS
from mini import mini
import shell, signs

def card(t):
    fig = '%s\n      <p class="figcap">%s</p>' % (mini(LESSONS[t["id"]]["small"]), shell.type(LESSONS[t["id"]]["tag"]))
    # The argument is the longest thing on the card and the one you need least
    # often, so it folds. It is on the sheet at all because a chain you cannot
    # rebuild is one you will not trust.
    return '''
  <article class="card mcard" id="%(id)s">
    <div class="cardhead">
      %(sign)s
      <span class="eyebrow">%(family)s</span>
      <h2><a href="master.html#%(id)s">%(title)s</a></h2>
      <p class="what">%(what)s</p>
    </div>
    <div class="cardfig">%(fig)s
    </div>
    <dl class="kv">
      <div class="look4"><dt>Look for</dt><dd>%(find)s</dd></div>
      <div class="kill4"><dt>Then cross off</dt><dd>%(kill)s</dd></div>
    </dl>
    <p class="guard"><span>Where it goes wrong</span>%(guard)s</p>
    <details class="because"><summary>Why it works</summary><p>%(why)s</p></details>
  </article>''' % dict(t, fig=fig, sign=shell.sign(t["id"]))


CARDS = "".join(card(TECH[k]) for k in ORDER)

# The trigger table, read feature-first the way the Advanced crib's is: what you
# are looking at, and which of the thirteen it means.
TRIGGERS = [
    ("An XY-Wing whose hinge has three marks", "xyz-wing",
     "XYZ-Wing &mdash; if the third is the digit the wings share, clear it where the far wing&rsquo;s line crosses the hinge&rsquo;s box"),
    ("An X-Wing with a spot too many", "finned-fish",
     "Finned X-Wing &mdash; if the extra spot is in a corner&rsquo;s box, clear the corner&rsquo;s column inside that box"),
    ("A row and a column with two spots each, one of each in the same box", "kite",
     "2-string kite &mdash; clear the one square that sees both far ends"),
    ("Two squares with the same two marks that don&rsquo;t see each other", "w-wing",
     "W-Wing &mdash; look for a line with exactly two spots for one of the digits, one in sight of each"),
    ("A naked pair inside a box, and the same two marks again along one of its lines", "unique-rectangle",
     "Unique rectangle &mdash; look at the fourth corner, and count the boxes before you trust it"),
    ("A box where a digit&rsquo;s spots make an L", "empty-rectangle",
     "Empty rectangle &mdash; follow one arm to a line with exactly two spots"),
    ("Plenty of squares with two marks, and an XY-Wing that nearly works", "xy-chain",
     "XY-chain &mdash; add a fourth square, or a fifth, until you&rsquo;re back to the digit you started with"),
    ("One digit with two spots in line after line", "colouring",
     "Simple colouring &mdash; colour the trail, and clear any square that sees both colours"),
    ("Every empty square has two marks except one", "bug",
     "BUG+1 &mdash; fill in the digit that appears three times in that square&rsquo;s row"),
    ("A row, column or box with eight or nine empty squares", "naked-quad",
     "Naked quad &mdash; four squares with only four digits between them. With all nine empty, try the <a href=\"master.html#hidden-quad\">hidden quad</a> too"),
    ("A digit that&rsquo;s been placed once, or not at all", "jellyfish",
     "Jellyfish &mdash; four rows that use only four columns, or four columns that use only four rows"),
    ("Nothing above works", "aic",
     "AIC &mdash; take a square with three marks, suppose one of them isn&rsquo;t there, and follow it round"),
]

LOOP = [
    "Work through <a href=\"cheatsheet.html\">the Advanced steps</a> first. Every time.",
    "Go back over the XY-Wings that nearly worked, where the hinge had three marks: XYZ-Wing.",
    "Go back to the rows and columns with three or four spots for a digit: finned X-Wing.",
    "From your list of rows and columns with exactly two spots, a row and a column that meet in a box: kite. Then any box where the digit&rsquo;s spots make an L: empty rectangle.",
    "Go back over the naked pairs you found inside a box, and follow their lines outwards: unique rectangle.",
    "Two squares with the same two marks that don&rsquo;t see each other: W-Wing. Then step from one two-mark square to the next: XY-chain.",
    "For the digit with the most two-spot rows and columns, colour the trail.",
    "Is anything still nearly empty? A row, column or box with eight or nine empty squares: naked quad. A digit placed once at most: jellyfish.",
    "Only then follow an AIC. Expect five steps, and check each one.",
]

GLOSSARY = [
    ("Strong link", "Two marks where <b>if one&rsquo;s wrong, the other&rsquo;s right</b>. Either the only two spots for a digit in a row, column or box, or the only two marks in a square."),
    ("Weak link", "Two marks that <b>can&rsquo;t both be right</b>: the same digit in two squares that see each other, or two digits in one square."),
    ("Chain", "Links joined end to end, strong and weak in turn, starting and ending with a strong one. At least one of its two ends is true."),
    ("Crossing lines", "In an X-Wing, the two lines its spots line up in: the columns, if you counted spots in rows. The digit comes out of the rest of them."),
    ("Fin", "An extra spot in one of an X-Wing&rsquo;s rows (or columns). It still works if all the fins are in one box with a corner."),
    ("Near end, far end", "In a kite, the two ends that share a box, and the two that don&rsquo;t. The far ends do the work."),
    ("Colour", "One side of a coloured trail. All right or all wrong, and you don&rsquo;t know which."),
    ("Deadly pattern", "Four corners of a rectangle, in two boxes, that hold only the same two digits. A puzzle with one solution can&rsquo;t contain one."),
    ("BUG", "Short for bivalue universal grave: a board where every empty square has two marks and every missing digit has two spots everywhere. It can&rsquo;t have exactly one solution."),
    ("Fails safely", "What a technique does on a board with a mistake in it: finds nothing, or runs into the mistake, rather than giving you another wrong digit. All of these do, except the two that trust the puzzle to have one solution."),
]

TRIG = shell.triggers(TRIGGERS)
LOOPLIS = "".join("<li>%s</li>" % s for s in LOOP)
GLOSS = "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (t, d) for t, d in GLOSSARY)

LEGEND = shell.legend([
    ("b", "Amber squares are the pattern"),
    ("a", "Blue squares are the second colour, in colouring"),
    ("p", "Ringed squares are its wings, ends, fins and links"),
    ("l", "Solid lines are strong links, and dotted lines show where two of them meet. Four links in a rectangle are one frame"),
    ("k", "Digits on a red tile, in a hatched square, are the marks it removes"),
    ("n", "Grey is the digit&rsquo;s other spots")])

HTML = shell.head("Master cheat sheet &mdash; Advanced Sudoku Techniques",
                  "The master tier on one sheet: what to look for, what each technique lets you cross off, why it works, and where it goes wrong.") + f"""
<body data-page="cheatsheet" data-tier="master">
{signs.sheet([TECH[k]["id"] for k in ORDER])}
<div class="crib">

  {shell.bar("patterns", "master")}
  <script src="assets/js/tier.js"></script>
<main>

  <header class="cribhead" id="bar-ready">
    {shell.switch("cheatsheet", "master")}
    <h1>Thirteen more, <em>one sheet</em></h1>
    {shell.tabs("On this sheet", [("cards", "Patterns"), ("triggers", "What you see"), ("loop", "Where they go"), ("glossary", "Words"), ("warning", "Caution")])}
    {shell.paper()}
  </header>

  <section class="view" id="cards" data-home data-title="Master cheat sheet &mdash; Advanced Sudoku Techniques">
    <h2 class="sr-only">The thirteen master patterns</h2>
    {shell.jump([TECH[k] for k in ORDER])}
    <div class="cards">{CARDS}
    <div class="reading">
    <h3 class="sub">Reading the figures</h3>
    {LEGEND}
    <p class="galnote">Squares are named like <code>r5c3</code>, for row 5, column 3, and boxes are numbered 1 to 9, left to right and top to bottom. Each pattern&rsquo;s name opens its full lesson. The <a href="cheatsheet.html">Advanced sheet</a> still comes first, because everything on it still comes first.</p>
    </div>
    </div>
    {shell.paper()}
  </section>

  <section class="view cribblock" id="triggers" data-title="What you see, what to try">
    <h2>What you see, what to try</h2>
    <p>What you&rsquo;re looking at, and which of the thirteen it points to. Roughly from the quickest to find to the slowest.</p>
    <ol class="triage">{TRIG}</ol>
    <p class="hint">If nothing works, the likeliest explanations are still the simple ones: a missed pointing pair, a wrong digit, or a mark you crossed off by hand that you shouldn&rsquo;t have. Check those three before you go looking for a longer chain.</p>
  </section>

  <section class="view cribblock" id="loop" data-title="Where these go in the order">
    <h2>Where these go in the order</h2>
    <p>Nothing here is worth a minute while there&rsquo;s a pointing pair you haven&rsquo;t played. Go back to the top whenever you make progress: at this level, crossing off one mark is often enough to open up the quick techniques again.</p>
    <ol class="order">{LOOPLIS}</ol>
  </section>

  <section class="view cribblock" id="glossary" data-title="Words">
    <h2>The words</h2>
    <dl class="gloss">{GLOSS}</dl>
  </section>

  <section class="view cribblock" id="warning" data-title="Two of these trust the puzzle">
    <h2>Two of these trust the puzzle, not your grid</h2>
    <p>The unique rectangle and BUG+1 rely on the puzzle having exactly one solution. Every other technique on both tiers works only from what&rsquo;s in front of it, and finds nothing on a grid with a mistake in it; these two keep working and confidently give you a wrong answer instead. The coach won&rsquo;t offer either unless the digits on your board still lead to a single solution. <a href="master.html#uniqueness">The lesson explains more</a>.</p>
  </section>

</main>
<footer>
  <p>These figures are the boards <a href="master.html">the lessons</a> work through in full, and every mark they cross off was checked against the puzzle&rsquo;s solution, using the same code the <a href="trainer.html">coach</a> runs.</p>
</footer>

</div>
""" + shell.close()

open("../master-cheatsheet.html", "w").write(HTML)
print("master-cheatsheet.html", len(HTML))
