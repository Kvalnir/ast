# Generates ../cheatsheet.html: the nine techniques on one page.
#
# The lessons are in index.html. This page is the thing you keep open while you
# play, so every card is what to look for, what to cross off and how it goes
# wrong, and nothing else. The figures are the lessons' own boards, drawn small:
# lesson_data.py works out the picture and its caption from the same position,
# so the card and the lesson can't disagree.
#
# Run:  python3 cheatsheet.py

import shell, signs
from lesson_data import LESSONS
from mini import mini

_LESSON = {t["id"]: t for t in LESSONS}


def tech(id, **words):
    t = _LESSON[id]
    return dict(id=id, n=t["n"], family=t["family"], title=t.get("short", t["title"]), fig=t["small"], cap=t["tag"], **words)


TECH = [
    tech("pointing",
         find="A box where a digit&rsquo;s spots are all in one row or column.",
         kill="That digit, from the rest of the row or column, <b>outside the box</b>.",
         guard="Usually there&rsquo;s nothing to cross off. Check the digit appears further along the line <b>before</b> you celebrate."),
    tech("claiming",
         find="A row or column where a digit&rsquo;s spots are all in one box.",
         kill="That digit, from the rest of the <b>box</b>.",
         guard="Easy to get backwards. The row gets its 9 in box 8, so the row keeps its 9s and the rest of the <b>box</b> loses them."),
    tech("naked-pair",
         find="Two squares that see each other, with the same two marks and nothing else.",
         kill="Both digits, from the rest of the row, column or box they share. If they share two, clear both.",
         guard="<b>Nothing else</b> means nothing. A 3/8/9 next to a 3/8 isn&rsquo;t a pair: it might be the 9."),
    tech("naked-triple",
         find="Three squares in a row, column or box with just three digits between them. 1/2, 2/3 and 1/3 counts.",
         kill="All three digits, from the rest of that row, column or box.",
         guard="Count the <b>digits</b>, not the squares. Four digits between three squares proves nothing."),
    tech("hidden-pair",
         find="Two digits that only fit in the same two squares of a row, column or box. Try the ones with six or more empty squares.",
         kill="Every <b>other</b> mark, from those two squares.",
         guard="It clears its own squares, not the ones around them. If they already have just two marks, there&rsquo;s nothing to clear."),
    tech("x-wing",
         find="Two rows with exactly two spots for a digit, in the same two columns. Or two columns, in the same two rows.",
         kill="The digit, from the rest of those two columns (or rows).",
         guard="<b>Exactly</b> two spots each. A row with a third spot proves nothing, even if the other two line up."),
    tech("swordfish",
         find="Three rows with two or three spots for a digit, using only three columns between them. Or the same with columns.",
         kill="The digit, from the rest of those three columns (or rows).",
         guard="It&rsquo;s rare. Run the quicker scans again first: a <b>pointing pair you missed</b> is far more likely."),
    tech("skyscraper",
         find="Two rows with exactly two spots for a digit, lined up in one column but not the other. Or the same with columns.",
         kill="The digit, from any square that sees <b>both</b> loose ends. There are only ever four to check.",
         guard="If the loose ends line up too, it&rsquo;s an <b>X-Wing</b>. If they&rsquo;re in the same box, it&rsquo;s a <b>pointing pair</b>."),
    tech("xy-wing",
         find="Two squares with two marks that see each other and share one digit. 1/5 and 1/9 need a <b>5/9</b> that sees just one of them.",
         kill="The digit the hinge doesn&rsquo;t have, from any square that sees both wings.",
         guard="The hinge sees both wings, and the wings don&rsquo;t see each other. If all three do, it&rsquo;s a <b>naked triple</b>."),
]

TRIGGERS = [
    ("A box&rsquo;s spots for a digit are all in one line", "pointing", "Pointing pair &mdash; clear it from the rest of the line, outside the box"),
    ("A line&rsquo;s spots for a digit are all in one box", "claiming", "Claiming &mdash; clear it from the rest of the box"),
    ("Two squares that see each other have the same two marks", "naked-pair", "Naked pair &mdash; clear both digits from the rest of what they share"),
    ("Three squares with only three digits between them", "naked-triple", "Naked triple &mdash; clear all three from the rest"),
    ("Two digits that only fit in the same two squares, where six or more are empty", "hidden-pair", "Hidden pair &mdash; clear everything else from those two squares"),
    ("Three digits that only fit in the same three squares, where seven or more are empty", "index.html#hidden-triple", "Hidden triple &mdash; clear everything else from those three squares"),
    ("Two rows, two spots each, lined up at both ends", "x-wing", "X-Wing &mdash; clear the digit from the rest of both columns"),
    ("Two rows, two spots each, lined up at one end only", "skyscraper", "Skyscraper &mdash; clear it from squares that see both loose ends"),
    ("Three rows, two or three spots each, using only three columns", "swordfish", "Swordfish &mdash; clear it from the rest of those three columns"),
    ("Two squares with two marks that see each other and share one digit", "xy-wing", "XY-Wing &mdash; look for the third square they point to, then clear the digit the hinge doesn&rsquo;t have"),
]

LOOP = [
    "Fill in every single you can see. Then Autofill Notes, <b>once</b>.",
    "Highlight each digit in turn. Check the boxes for a digit stuck in one line, then the lines for a digit stuck in one box.",
    "Highlight off. Look at the squares with two marks, then three, for pairs and triples.",
    "Take the rows, columns and boxes with six or more empty squares. Highlight each missing digit and count where it can go. Two digits sharing two squares are a hidden pair. With seven or more empty, three sharing three are a hidden triple.",
    "Highlight each digit again and write down the rows and columns with exactly two spots. Check that list for skyscrapers and X-Wings.",
    "One strip of three boxes at a time, look at the squares with two marks. Two that see each other and share a digit tell you what an XY-Wing&rsquo;s third square must be.",
    "Make the changes by hand in Notes mode, and never Autofill again.",
]

GLOSSARY = [
    ("Mark", "A digit that could still go in a square. Also called a candidate, or a note in News+."),
    ("Spot", "A square where one particular digit could still go. &ldquo;Two spots&rdquo; means two places it could go in that row, column or box."),
    ("Line", "A row or a column, when it doesn&rsquo;t matter which."),
    ("Unit", "Any row, column or box: nine squares that must hold 1 to 9 once each. The coach&rsquo;s word for it."),
    ("Single", "A square with only one mark left (a naked single), or a digit with only one spot left in a row, column or box (a hidden single). Fill these in before anything else."),
    ("Sees", "Two squares see each other if they share a row, column or box. They can&rsquo;t both be the same digit."),
    ("Strip", "Three boxes side by side, or three in a stack. There are six on the board."),
    ("Locked candidates", "Another name for pointing and claiming together."),
    ("Crossing lines", "In an X-Wing or swordfish, the lines the spots line up in: the columns, if you counted spots in rows. The digit comes out of the rest of them."),
    ("Loose end", "In a skyscraper, the spot on each line that isn&rsquo;t in the shared column (or row)."),
    ("Hinge", "In an XY-Wing, the square that sees the other two."),
    ("Wing", "In an XY-Wing, each of the two squares the hinge sees. The two wings share the digit that gets crossed off."),
    ("Strong link", "A row, column or box with exactly two spots for a digit, so one of them must be right."),
    ("Deadly pattern", "Four corners of a rectangle, in two boxes, that hold only the same two digits. A puzzle with one solution can&rsquo;t contain one. <a href=\"index.html#uniqueness\">The last lesson</a> says why that&rsquo;s a footnote here."),
]


def card(t):
    # Heading FIRST in the source, then the figure, then the detail, so that the
    # reading order is right however the three are laid out. The sentence that
    # defines the pattern is not on the card: "look for" says the same
    # thing as an instruction, and this page is meant to be taken in at a glance.
    return f"""
  <article class="card" id="{t['id']}">
    <div class="cardhead">
      {shell.sign(t['id'])}
      <span class="eyebrow">{t['family']}</span>
      <h2><a href="index.html#{t['id']}">{t['title']}</a></h2>
    </div>
    <div class="cardfig">
      {mini(t['fig'])}
      <p class="figcap">{shell.type(t['cap'])}</p>
    </div>
    <dl class="kv">
      <div class="look4"><dt>Look for</dt><dd>{t['find']}</dd></div>
      <div class="kill4"><dt>Then cross off</dt><dd>{t['kill']}</dd></div>
    </dl>
    <p class="guard"><span>Where it goes wrong</span>{t['guard']}</p>
  </article>"""


def page():
    CARDS = "".join(card(t) for t in TECH)
    TRIG = shell.triggers(TRIGGERS)
    LOOPLIS = "".join("<li>%s</li>" % x for x in LOOP)
    GLOSS = "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (t, d) for t, d in GLOSSARY)
    LEGEND = shell.legend([
        ("b", "Amber squares are the pattern"),
        ("p", "Ringed squares are its ends: a skyscraper&rsquo;s loose ends, an XY-Wing&rsquo;s wings"),
        ("l", "Solid lines join squares that belong together, and dotted lines show where two of those meet. Four that make a rectangle are one frame"),
        ("k", "Digits on a red tile, in a hatched square, are the marks it removes"),
        ("n", "Grey is what&rsquo;s left: the digit&rsquo;s other spots, or the other marks in the row")])
    return shell.head("Cheat sheet &mdash; Advanced Sudoku Techniques",
                      "The nine patterns on one sheet: what to look for, what each one lets you cross off, and where it goes wrong.") + f"""
<body data-page="cheatsheet" data-tier="advanced">
{signs.sheet([t["id"] for t in TECH] + ["hidden-triple"])}
<div class="crib">

  {shell.bar("patterns", "advanced")}
  <script src="assets/js/tier.js"></script>
<main>

  <header class="cribhead" id="bar-ready">
    {shell.switch("cheatsheet", "advanced")}
    <h1>Nine patterns, <em>one sheet</em></h1>
    {shell.tabs("On this sheet", [("cards", "Patterns"), ("triggers", "What you see"), ("loop", "When you&rsquo;re stuck"), ("glossary", "Words")])}
    {shell.paper()}
  </header>

  <section class="view" id="cards" data-home data-title="Cheat sheet &mdash; Advanced Sudoku Techniques">
    <h2 class="sr-only">The nine patterns</h2>
    {shell.jump(TECH)}
    <div class="cards">{CARDS}
    </div>
    <div class="reading">
    <h3 class="sub">Reading the figures</h3>
    {LEGEND}
    <p class="galnote">Squares are named like <code>r5c3</code>, for row 5, column 3, and boxes are numbered 1 to 9, left to right and top to bottom. Each pattern&rsquo;s name opens its full lesson.</p>
    </div>
    {shell.paper()}
  </section>

  <section class="view cribblock" id="triggers" data-title="What you see, what to try">
    <h2>What you see, what to try</h2>
    <p>These are prompts, not proofs: you notice something on the board, and it tells you what to try. They&rsquo;re listed roughly from the quickest move to the slowest.</p>
    <ol class="triage">{TRIG}</ol>
    <p class="hint">If nothing works, you missed something in the scan or crossed out a note by mistake. Pick three digits and make sure each one can still go somewhere in every row, column and box. A digit with nowhere to go means a mistake several moves back, and no technique will fix it.</p>
  </section>

  <section class="view cribblock" id="loop" data-title="When you&rsquo;re stuck">
    <h2>When you get stuck, in seven steps</h2>
    <p>Go back to the top whenever you make progress: one placement usually opens up the quick techniques again. The steps are written for News+; in another app, <i>highlight</i> means whatever shows you every place one digit can go.</p>
    <ol class="order">{LOOPLIS}</ol>
  </section>

  <section class="view cribblock" id="glossary" data-title="Words">
    <h2>The words</h2>
    <dl class="gloss">{GLOSS}</dl>
  </section>

</main>
<footer>
  <p>These figures are the boards <a href="index.html">the lessons</a> work through in full, and every mark crossed off is checked against the puzzle&rsquo;s solution. To use them on a live board, <a href="trainer.html">play a puzzle</a>.</p>
</footer>

</div>
""" + shell.close()


if __name__ == "__main__":
    HTML = page()
    open("../cheatsheet.html", "w").write(HTML)
    print("ok", len(HTML))
