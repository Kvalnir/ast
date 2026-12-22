# Generates ../master-cheatsheet.html — the crib for the tier above the nine.
#
# Same page as cheatsheet.py, one tier up, with one deliberate difference: its
# figures are not hand-drawn. The Advanced crib carries nine schematics
# transcribed by hand from examples.json, which is affordable for nine shapes
# that fit in a glance and dishonest for nine chains — a hand-drawn chain is a
# chain nobody checked. So these come out of master-examples.json like the
# lesson page's, verified against their puzzles' own solutions before they were
# written down.
#
# The other difference is the WHY column. On the Advanced crib a card is a
# trigger and a deletion, because you already believe the technique. Up here
# the argument is the thing you forget mid-puzzle, so every card carries the
# one sentence that reconstructs it.
#
# Run:  python3 master_cheatsheet.py

import json
from master_data import TECH, ORDER
from masterfig import figure, killed
from mini import mini
import shell

EX = json.load(open("./master-examples.json"))


def example(key):
    got = EX["yes"].get(key) or []
    return got[0] if got else None


def card(t):
    inst = example(t["key"])
    fig = ""
    if inst:
        kills = killed(inst)
        region = inst["region"]
        if region and kills.startswith(region + " "):
            region = None   # BUG+1: the region is the one square the caption already names
        fig = '%s\n      <p class="figcap">%s</p>' % (
            mini(figure(inst, True)),
            ("<b>%s.</b> %s" % (region, kills)) if region else kills)
    # The argument is the longest thing on the card and the one you need least
    # often, so it folds. It is on the sheet at all because a chain you cannot
    # rebuild is one you will not trust.
    return '''
  <article class="card mcard" id="%(id)s">
    <div class="cardhead">
      <span class="eyebrow"><i>%(n)s</i> %(family)s</span>
      <h2><a href="master.html#%(id)s">%(title)s</a></h2>
      <p class="what">%(what)s</p>
    </div>
    <div class="cardfig">%(fig)s
    </div>
    <dl class="kv">
      <div class="look4"><dt>Look for</dt><dd>%(find)s</dd></div>
      <div class="kill4"><dt>Then delete</dt><dd>%(kill)s</dd></div>
    </dl>
    <p class="guard"><span>Where it goes wrong</span>%(guard)s</p>
    <details class="because"><summary>Why it works</summary><p>%(why)s</p></details>
  </article>''' % dict(t, fig=fig)


CARDS = "".join(card(TECH[k]) for k in ORDER)

# The trigger table, read feature-first the way the Advanced crib's is: what you
# are looking at, and which of the nine it means.
TRIGGERS = [
    ("Two cells on one line with the same two marks", "unique-rectangle",
     "Unique rectangle &mdash; count the boxes before you trust it"),
    ("Every square down to two marks except one", "bug",
     "BUG+1 &mdash; the odd square out takes the digit that appears three times"),
    ("A line with three spots where you wanted two", "finned-fish",
     "Finned X-Wing &mdash; if the extra spot is in a corner&rsquo;s box, you still have a move"),
    ("A row and a column with two spots each, one of each in the same box", "kite",
     "2-string kite &mdash; clear the digit from cells that see both far ends"),
    ("A box whose spots all lie on one row and one column", "empty-rectangle",
     "Empty rectangle &mdash; combine it with a two-spot line"),
    ("One digit with two-spot units all over the grid", "colouring",
     "Simple colouring &mdash; if one colour appears twice in a unit, that whole colour goes"),
    ("The same pair of marks in two cells that don&rsquo;t see each other", "w-wing",
     "W-Wing &mdash; look for a two-spot unit on one of the digits that connects them"),
    ("A line of two-mark cells, each sharing a digit with the next", "xy-chain",
     "XY-chain &mdash; it works if it ends on the digit it started with"),
    ("Nothing above works and the position is tight", "aic",
     "Build an AIC by hand &mdash; strong, weak, strong &mdash; and see what the two ends allow"),
]

LOOP = [
    "Work through the <a href=\"cheatsheet.html\">Advanced routine</a> first. Every time.",
    "Circle the bi-value cells, then look for the same pair twice on a line: unique rectangle.",
    "Go back to the lines with three spots for a digit: finned X-Wing.",
    "From your list of two-spot lines: a row and a column with ends in the same box make a kite; a box whose spots lie on one row and one column makes an empty rectangle.",
    "Colour all of one digit&rsquo;s strong links. Then do the same for the digit with the next most two-spot units.",
    "Matching pairs that don&rsquo;t see each other: W-Wing. Then chain the bi-value cells together: XY-chain.",
    "Only then build a chain by hand, and keep it to three links if you want to be able to check it.",
]

GLOSSARY = [
    ("Strong link", "A unit with exactly two places for a digit, or a cell with exactly two candidates: <b>at least one is true</b>."),
    ("Weak link", "Two candidates that can&rsquo;t both be true: the same digit twice in one unit, or two digits in one cell."),
    ("Alternating chain", "Strong, weak, strong &hellip; starting and ending strong. It proves at least one end is true."),
    ("Crossing lines", "In an X-Wing, the two lines its spots line up in: the columns, if you counted spots in rows. The digit comes out of the rest of them."),
    ("Fin", "An extra spot in one of an X-Wing&rsquo;s lines, off its crossing lines. You can still use the X-Wing if all the fins are in one box."),
    ("Near end / far end", "In a kite, the two ends that share a box, and the two that don&rsquo;t. The far ends do the work."),
    ("Colour", "One side of a coloured chain. All true or all false, and you don&rsquo;t know which."),
    ("Deadly pattern", "Four cells on a rectangle in two boxes holding the same two candidates. A puzzle with one solution can&rsquo;t contain one."),
    ("Grave (BUG)", "A position where every unsolved cell holds two candidates and every digit has two places in each unit. Its solutions come in pairs."),
    ("Fails safely", "What a technique does on a grid with a mistake in it: finds nothing, rather than finding something wrong. Every technique here does, except the two that rely on the puzzle having one solution."),
]

TRIG = shell.triggers(TRIGGERS)
LOOPLIS = "".join("<li>%s</li>" % s for s in LOOP)
GLOSS = "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (t, d) for t, d in GLOSSARY)

LEGEND = shell.legend([
    ("b", "Amber cells are the pattern doing the work"),
    ("l", "Lines connect the pattern: one colour per pair, and a dashed line takes the colours of both pairs it joins"),
    ("p", "Ringed cells are ends, fins and wings"),
    ("k", "Struck red digits are the candidates it removes"),
    ("n", "Grey is the rest of the position; a dot is a cell with more marks than fit")])

HTML = shell.head("Master cheat sheet &mdash; Advanced Sudoku Techniques",
                  "The master tier on one sheet: what to look for, what each technique lets you delete, why it works, and where it goes wrong.") + f"""
<body data-page="cheatsheet" data-tier="master">
<div class="crib">

  {shell.bar("patterns", "master")}
  <script src="assets/js/tier.js"></script>
<main>

  <header class="cribhead" id="bar-ready">
    {shell.switch("cheatsheet", "master")}
    <h1>Nine more, <em>one sheet</em></h1>
    {shell.tabs("On this sheet", [("cards", "Patterns"), ("triggers", "What you see"), ("loop", "Where they go"), ("glossary", "Words"), ("warning", "Caution")])}
  </header>

  <section class="view" id="cards" data-home data-title="Master cheat sheet &mdash; Advanced Sudoku Techniques">
    <h2 class="sr-only">The nine master patterns</h2>
    {shell.jump([TECH[k] for k in ORDER])}
    <div class="cards">{CARDS}
    </div>
    <h3 class="sub">Reading the figures</h3>
    {LEGEND}
    <p class="galnote">Squares are named like <code>r5c3</code>, for row 5, column 3, and boxes are numbered 1 to 9, left to right and top to bottom. Each pattern&rsquo;s name opens its full lesson. The <a href="cheatsheet.html">Advanced sheet</a> still comes first, because everything on it still comes first.</p>
  </section>

  <section class="view cribblock" id="triggers" data-title="What you see, what to try">
    <h2>What you see, what to try</h2>
    <p>What you&rsquo;re looking at, and which of the nine it points to. Roughly from the quickest to find to the slowest.</p>
    <ol class="triage">{TRIG}</ol>
    <p class="hint">If nothing works, the likeliest explanations are still the simple ones: a missed pointing pair, a wrong digit, or an elimination you made by hand that wasn&rsquo;t sound. Check those three before you go looking for a longer chain.</p>
  </section>

  <section class="view cribblock" id="loop" data-title="Where these go in the order">
    <h2>Where these go in the order</h2>
    <p>Nothing here is worth a minute while there&rsquo;s a pointing pair you haven&rsquo;t played. Go back to the top whenever you make progress: at this level, one deletion often opens up the quick techniques again.</p>
    <ol class="order">{LOOPLIS}</ol>
  </section>

  <section class="view cribblock" id="glossary" data-title="Words">
    <h2>The words</h2>
    <dl class="gloss">{GLOSS}</dl>
  </section>

  <section class="view cribblock" id="warning" data-title="Two of these trust the puzzle">
    <h2>Two of these trust the puzzle, not your grid</h2>
    <p>The unique rectangle and BUG+1 rely on the puzzle having exactly one solution. Every other technique on both tiers works only from what&rsquo;s in front of it, and finds nothing on a grid with a mistake in it; these two keep working and confidently give you a wrong elimination instead. The trainer won&rsquo;t offer either unless the digits on your board still lead to a single solution. <a href="master.html#uniqueness">The lesson explains more</a>.</p>
  </section>

</main>
<footer>
  <p>Every figure is a real position from a real puzzle, and every elimination shown was checked against that puzzle&rsquo;s solution before the figure was drawn, using the same code the <a href="trainer.html">trainer</a> runs.</p>
</footer>

</div>
""" + shell.close()

open("../master-cheatsheet.html", "w").write(HTML)
print("master-cheatsheet.html", len(HTML))
