# Generates ../cheatsheet.html — the one-page crib of the nine techniques.
#
# The long-form explanations live in index.html; this page is the thing you keep
# open while you play, so every card is a trigger and a deletion and nothing
# else. The figures are deliberately schematic — 16px cells, a digit or two each —
# but the positions are the SAME positions index.html uses, taken from
# examples.json, so the base cells and the eliminations agree with the full
# write-up card for card. Do not invent extra eliminations here: the site claims
# every elimination it shows is verified against the puzzle's solution, and this
# page is part of the site.
#
#   b   pattern cell            (amber fill, the site's .cell.base)
#   r   loose end / wing        (amber ring, the site's .cell.pivot)
#   x   eliminated              (red tint, struck) — label it with the digits
#                               that cell actually loses, not the whole pattern
#   <s> inside a label          one struck digit within a cell that survives
#   d   another spot for the same digit, or `·` for an ordinary unsolved cell
#
# `geo` draws the connecting lines over the figure, the same overlay index.html
# puts on its full-size grids and with the same coordinates -- lifted from the
# geo= lists in build.py so the two pictures tell one story. "cross" is the
# dashed kind: the link the pattern rules out rather than the one it asserts.
#
# Run:  python3 cheatsheet.py

import json
from mini import seg, mini



# The swordfish card is the lesson's position, read off examples.json rather
# than copied by hand, because census.py chooses it and may choose again. Every
# spot of the digit is drawn: pattern, kills, and the ones that survive.
def _swordfish():
    ex = json.load(open("./examples.json"))["swordfish"]
    m, g, c = ex["move"], ex["state"]["g"], ex["state"]["c"]
    d, row = m["digit"], m["orient"] == "row"
    at = lambda li, x: li * 9 + x if row else x * 9 + li
    rc = lambda i: "%d-%d" % (i // 9 + 1, i % 9 + 1)
    spots = [[x for x in range(9) if at(li, x) in m["base"]] for li in m["lines"]]
    geo = [seg(rc(at(li, sp[0])), rc(at(li, sp[-1]))) for li, sp in zip(m["lines"], spots)]
    for x in m["cross"]:
        on = [li for li, sp in zip(m["lines"], spots) if x in sp]
        if len(on) > 1: geo.append(seg(rc(at(on[0], x)), rc(at(on[-1], x)), "cross"))
    cells = {}
    for i in range(81):
        if g[i] or d not in c[i]: continue
        cells[rc(i)] = ("b" if i in m["base"] else "x" if i in m["elim"] else "d", str(d))
    lw, cw = ("rows", "cols") if row else ("cols", "rows")
    return dict(cap="%s %s &rarr; %s %s" % (lw, ", ".join(str(x + 1) for x in m["lines"]),
                                             cw, ", ".join(str(x + 1) for x in m["cross"])),
                tint=None, geo=geo, cells=cells)
SWORDFISH = _swordfish()


TECH = [
    dict(
        id="pointing", n="02", family="Box and line", title="Pointing pair",
        what="Inside one box, every place a digit can go is in the same row or column.",
        find="A box with two or three spots for a digit, all on one line.",
        kill="That digit, from the rest of the line, outside the box.",
        guard="Usually there&rsquo;s nothing to delete. Check the digit still appears further along the line <b>before</b> you spend time on the pattern.",
        cap="box 7&rsquo;s 5s are stuck in row 9",
        tint=("box", 6),
        geo=[seg("9-1", "9-3")],
        cells={"9-1": ("b", "5"), "9-3": ("b", "5"), "9-4": ("x", "5"),
               "3-1": ("d", "·"), "5-6": ("d", "·"), "1-8": ("d", "·")},
    ),
    dict(
        id="claiming", n="03", family="Box and line", title="Claiming",
        what="In one row or column, every place a digit can go is inside the same box.",
        find="A line with two or three spots for a digit, all inside one box.",
        kill="That digit, from the rest of the box.",
        guard="Easy to get backwards. The box&rsquo;s 1 is in row 8, so the rest of the row is safe and the rest of the <b>box</b> isn&rsquo;t.",
        cap="row 8&rsquo;s 1s are stuck in box 7",
        tint=("row", 8),
        geo=[seg("8-1", "8-2")],
        cells={"8-1": ("b", "1"), "8-2": ("b", "1"), "9-1": ("x", "1"), "9-3": ("x", "1"),
               "2-5": ("d", "·"), "4-8": ("d", "·")},
    ),
    dict(
        id="naked-pair", n="04", family="Pairs and triples", title="Naked pair",
        what="Two cells in one unit hold the same two candidates and nothing else.",
        find="Two cells in a unit with exactly the same two marks.",
        kill="Both digits, from every other cell in that unit.",
        guard="Both cells must hold <b>nothing but</b> those two digits. A 3/8/9 cell next to a 3/8 cell isn&rsquo;t half a pair; it&rsquo;s a cell a real pair would trim.",
        cap="r5c3 and r5c7 are both 3/8",
        tint=("row", 5),
        geo=[seg("5-3", "5-7")],
        # Struck cells carry the digit each one actually loses, not the pair:
        # r5c1 and r5c9 held a 3, r5c5 held the 8.
        cells={"5-3": ("b", "38"), "5-7": ("b", "38"),
               "5-1": ("x", "3"), "5-5": ("x", "8"), "5-9": ("x", "3")},
    ),
    dict(
        id="naked-triple", n="05", family="Pairs and triples", title="Naked triple",
        what="Three cells hold only three candidates between them. No single cell needs all three.",
        find="Three cells in a unit whose marks add up to just three digits.",
        kill="All three digits, from every other cell in that unit.",
        guard="A cell with four or more marks can <b>never</b> be part of a triple. Ignore those first and half the unit drops out.",
        cap="139 / 13 / 39 across three cells of row 5",
        tint=("row", 5),
        geo=[seg("5-1", "5-9")],
        cells={"5-1": ("b", "139"), "5-8": ("b", "13"), "5-9": ("b", "39"),
               "5-2": ("x", "9"), "5-3": ("x", "13"), "5-6": ("x", "39")},
    ),
    dict(
        id="hidden-pair", n="06", family="Pairs and triples", title="Hidden pair",
        what="In one unit, two digits can only go in the same two cells, hidden among other candidates.",
        find="Two digits that can only go in the same two cells of a unit.",
        kill="Every <em>other</em> candidate, from those two cells.",
        guard="Only worth it if one of the cells has other marks too. Two cells that already show just 3/5 are a naked pair with <b>nothing left to delete</b>.",
        cap="3 and 5 only fit r2c1 and r2c4, so r2c4 loses its 7",
        tint=("row", 2),
        geo=[seg("2-1", "2-4")],
        # The pattern cell is also the cell the deletion lands in, so the 7 is
        # struck inside an otherwise amber cell.
        cells={"2-1": ("b", "35"), "2-4": ("b", "35<s>7</s>"),
               "2-6": ("d", "·"), "2-8": ("d", "·"), "2-9": ("d", "·")},
    ),
    dict(
        id="x-wing", n="07", family="Single digit", title="X-Wing",
        what="Two rows where a digit has exactly two spots each, lined up in the same two columns (or the same with rows and columns swapped).",
        find="Two lines whose two spots line up at <em>both</em> ends, making a rectangle.",
        kill="The digit, from the rest of the two crossing lines.",
        guard="<b>Exactly</b> two spots per line. A line with three, even if two are in your columns, proves nothing, and it&rsquo;s the most common mistake there is.",
        cap="cols 2 and 7, both with their 6s in rows 6 and 7",
        tint=None,
        geo=[seg("6-2", "7-2"), seg("6-7", "7-7"),
             seg("6-2", "6-7", "cross"), seg("7-2", "7-7", "cross")],
        cells={"6-2": ("b", "6"), "7-2": ("b", "6"), "6-7": ("b", "6"), "7-7": ("b", "6"),
               "6-4": ("x", "6"), "6-8": ("x", "6"), "2-5": ("d", "6"), "4-9": ("d", "6")},
    ),
    dict(
        id="swordfish", n="08", family="Single digit", title="Swordfish",
        what="An X-Wing with an extra line: three rows where a digit has two or three spots each, all in the same three columns.",
        find="Three lines whose spots for one digit fall in just three crossing lines. Skip a digit that&rsquo;s been placed four or more times.",
        kill="The digit, from the rest of those three crossing lines.",
        guard="Rarely the real answer at this level. Run the quicker scans again first: most apparent swordfish are a <b>pointing pair you missed</b>.",
        # Read off examples.json, which census.py chose: see _swordfish() above.
        **SWORDFISH,
    ),
    dict(
        id="skyscraper", n="09", family="Single digit", title="Skyscraper",
        what="Two rows where a digit has two spots each, lined up in one column but not the other. One of the two loose ends must be the digit.",
        find="Two rows, two spots each, lined up in one column and not at the other end.",
        kill="The digit, from any cell that sees <em>both</em> loose ends.",
        guard="Check the loose ends. If they line up in a column too, it&rsquo;s an <b>X-Wing</b>; if they share a box, it&rsquo;s a <b>pointing pair</b>. The skyscraper is the near miss, where the ends don&rsquo;t see each other at all.",
        cap="rows 3 and 9 share column 4; the loose ends do the work",
        tint=None,
        geo=[seg("3-4", "3-7"), seg("9-4", "9-8"),
             seg("3-4", "9-4", "cross")],
        cells={"3-4": ("b", "4"), "9-4": ("b", "4"), "3-7": ("r", "4"), "9-8": ("r", "4"),
               "1-8": ("x", "4"), "7-7": ("x", "4"), "5-2": ("d", "4"), "6-9": ("d", "4")},
    ),
    dict(
        id="xy-wing", n="10", family="Chain", title="XY-Wing",
        what="Three cells with two candidates each. The <i>hinge</i>, XY, sees the other two, the <i>wings</i>: one XZ and one YZ.",
        find="Two bi-value cells that see each other and share one digit. They tell you the third: 1/5 and 1/9 need a <b>5/9</b> that sees just one of them, and the one it sees is the hinge.",
        kill="The digit the hinge doesn&rsquo;t hold, from any cell that sees both wings.",
        guard="The hinge must see both wings. The wings never see each other (that would be a naked triple), so don&rsquo;t look for three cells huddled together.",
        cap="hinge 1/5 &rarr; wings 1/9 and 5/9, so r7c8 loses its 9",
        tint=None,
        geo=[seg("5-7", "7-7"), seg("5-7", "6-8")],
        cells={"5-7": ("b", "15"), "7-7": ("r", "19"), "6-8": ("r", "59"), "7-8": ("x", "9"),
               "3-2": ("d", "·"), "8-4": ("d", "·")},
    ),
]

TRIGGERS = [
    ("A box&rsquo;s spots for one digit are all on one line", "pointing", "Pointing pair &mdash; clear it from the rest of the line, outside the box"),
    ("A line&rsquo;s spots for one digit are all in one box", "claiming", "Claiming &mdash; clear it from the rest of the box"),
    ("Two cells in a unit show the same two marks", "naked-pair", "Naked pair &mdash; clear both digits from the rest of the unit"),
    ("Three cells with only three digits between them", "naked-triple", "Naked triple &mdash; clear all three from the rest of the unit"),
    ("Two digits that fit only the same two squares, in a unit with six or more empty squares", "hidden-pair", "Hidden pair &mdash; clear everything else from those two cells"),
    ("Three digits that fit only the same three squares, in a unit with seven or more empty squares", "index.html#hidden-triple", "Hidden triple &mdash; clear everything else from those three cells"),
    ("Two lines, two spots each, lined up at both ends", "x-wing", "X-Wing &mdash; clear the digit from the rest of both crossing lines"),
    ("Two lines, two spots each, lined up at one end only", "skyscraper", "Skyscraper &mdash; clear it from cells that see both loose ends"),
    ("Three lines, two or three spots each, in just three crossing lines", "swordfish", "Swordfish &mdash; clear it from the rest of those three crossing lines"),
    ("Two bi-value cells that see each other and share one digit", "xy-wing", "XY-Wing &mdash; find the third cell they point to, then clear the wings&rsquo; shared digit from cells that see both"),
]

LOOP = [
    "Fill in every single you can see. Then Autofill Notes, <b>once</b>.",
    "Highlight each digit in turn. Check the boxes for a digit stuck on one line, then the lines for a digit stuck in one box.",
    "Highlight off. Look at the squares with only two marks, then three, for pairs and triples.",
    "In units with six or more empty squares, highlight each digit and count where it can go. Two digits sharing two squares are a hidden pair; with seven or more empty squares, three sharing three are a hidden triple.",
    "Highlight each digit again and count its spots in each row and column. Lines with exactly two are what X-Wings and skyscrapers are made of.",
    "One strip of three boxes at a time: two squares with two marks that see each other and share a digit tell you what an XY-Wing&rsquo;s third square must be.",
    "Make the changes by hand in Notes mode, and never Autofill again.",
]

GLOSSARY = [
    ("Unit", "Any row, column or box: nine cells that must hold 1&ndash;9 once each."),
    ("Line", "A row or a column, when it doesn&rsquo;t matter which."),
    ("Candidate", "A digit that can still go in a cell. Your pencil marks."),
    ("Spot", "A cell where a particular digit is still a candidate. &ldquo;Two spots&rdquo; means two places it could go in that unit."),
    ("Single", "A cell with only one candidate left (a naked single), or a digit with only one spot left in a unit (a hidden single). Fill these in before anything else."),
    ("Sees", "Two cells see each other if they share a row, column or box. They can&rsquo;t both hold the same digit."),
    ("Strong link", "A unit with exactly two spots for a digit, so one of them must be right."),
    ("Loose end", "In a skyscraper, the spot on each line that isn&rsquo;t in the shared column (or row)."),
    ("Bi-value cell", "A cell with exactly two candidates. What pairs, wings and chains are built from."),
    ("Locked candidates", "The general name for pointing pairs and claiming."),
    ("Crossing lines", "In an X-Wing or swordfish, the lines the spots line up in: the columns, if you counted spots in rows. The digit comes out of the rest of them."),
    ("Hinge", "In an XY-Wing, the middle cell that sees both wings."),
    ("Wing", "In an XY-Wing, each of the two cells the hinge sees. Each shares one digit with the hinge, and the two wings share the digit that gets removed."),
    ("Deadly pattern", "Four cells at the corners of a rectangle in two boxes, all holding the same two candidates. A puzzle with one solution can&rsquo;t contain one. <a href=\"index.html#uniqueness\">The note at the end of the lesson</a> explains why it&rsquo;s a footnote here rather than a tenth card."),
]



def card(t):
    # Heading FIRST in the source, then the figure, then the detail. The card is
    # laid out with grid areas, so on a wide screen the figure still sits in a
    # column of its own to the left of both; in one column the reading order is
    # the DOM order, and a figure printed above its own title reads as belonging
    # to the card above it.
    return f'''
  <article class="card" id="{t['id']}">
    <div class="cardhead">
      <span class="eyebrow"><i>{t['n']}</i> {t['family']}</span>
      <h2><a href="index.html#{t['id']}">{t['title']}</a></h2>
    </div>
    <div class="cardfig">
      {mini(t)}
      <p class="figcap">{t['cap']}</p>
    </div>
    <div class="cardbody">
      <p class="what">{t['what']}</p>
      <dl class="kv">
        <dt>Look for</dt><dd>{t['find']}</dd>
        <dt>Then delete</dt><dd>{t['kill']}</dd>
      </dl>
      <p class="guard"><span>Where it goes wrong</span>{t['guard']}</p>
    </div>
  </article>'''


CARDS = "".join(card(t) for t in TECH)
TRIG = "".join(
    '<li><span class="see">%s</span><span class="try">&rarr; <a href="%s">%s</a></span></li>' % (see, aid if "#" in aid else "#" + aid, then)
    for see, aid, then in TRIGGERS)
LOOPLIS = "".join("<li>%s</li>" % s for s in LOOP)
GLOSS = "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (t, d) for t, d in GLOSSARY)

HTML = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<!-- This site's own files and nothing else: see the README, "What a page may load". -->
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cheat sheet — Advanced Sudoku Techniques</title>
<meta name="description" content="The nine patterns on one page: what to look for, what each one lets you delete, and where it goes wrong.">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#FFFFFF">
<link rel="icon" href="assets/icons/icon.svg" type="image/svg+xml">
<link rel="icon" href="assets/icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="AST">
<script src="assets/js/theme.js"></script>
<script src="assets/js/motion.js"></script>
<link rel="stylesheet" href="assets/css/fonts.css">
<link rel="stylesheet" href="assets/css/site.css">
<link rel="expect" href="#bar-ready" blocking="render">
</head>
<body data-page="cheatsheet" data-tier="advanced">
<div class="crib">

  <header class="sitebar">
    <span class="mark"><span class="mark-long">Advanced Sudoku <em>Techniques</em></span><span class="mark-short">AST</span></span>
    <nav aria-label="Site">
      <a data-page="trainer" href="trainer.html">Train</a>
      <a data-page="patterns" aria-current="page" href="index.html">Learn</a>
      <a data-page="gallery" href="gallery.html">Practise</a>
      <a data-page="check" href="check.html">Check</a>
    </nav>
  </header>
<main>

  <header class="cribhead">
  <div class="viewswitch" role="group" aria-label="Learn: the lesson or the cheat sheet">
    <a data-page="patterns" href="index.html">Lesson</a>
    <a data-page="cheatsheet" href="cheatsheet.html" aria-current="page">Cheat sheet</a>
  </div>
  <script src="assets/js/tier.js"></script>
    <p class="kicker" id="bar-ready">Advanced Sudoku Techniques · crib notes</p>
    <h1>Nine patterns, <em>one page</em>.</h1>
    <p class="lede">Every technique boiled down to what to look for and what it lets you delete. <a href="index.html">The lesson</a> explains them; this is the page to keep open while you play. Each name links back to its full write-up.</p>
    <div class="legend cribleg">
      <p><span class="swatch b"></span> Amber cells are the pattern doing the work</p>
      <p><span class="swatch l"></span> Lines connect the pattern: one colour per pair, and a dashed line takes the colours of both pairs it joins</p>
      <p><span class="swatch p"></span> Ringed cells are the loose ends of a chain</p>
      <p><span class="swatch k"></span> Struck red digits are the candidates it removes</p>
      <p><span class="swatch n"></span> Grey digits are other spots for the same digit, and a dot is any unsolved cell</p>
    </div>
    <p class="galnote">Squares are named like <code>r5c3</code>, for row 5, column 3, and boxes are numbered 1 to 9, left to right and top to bottom. Words like <i>spot</i> and <i>unit</i> are explained in the <a href="#glossary">glossary</a> at the bottom.</p>
  </header>

  <div class="cards">{CARDS}
  </div>

  <section class="block cribblock" id="loop">
    <span class="eyebrow"><i>A</i> Routine</span>
    <h2>When you get stuck, in seven steps</h2>
    <p>Go back to the top whenever you make progress: one placement usually opens up the quick techniques again.</p>
    <ol class="order">{LOOPLIS}</ol>
  </section>

  <section class="block cribblock" id="triggers">
    <span class="eyebrow"><i>B</i> Diagnosis</span>
    <h2>What you see, what to try</h2>
    <p>These are prompts, not proofs: you notice something on the board, and it tells you what to try. They&rsquo;re listed roughly from the quickest move to the slowest.</p>
    <ol class="triage">{TRIG}</ol>
    <p class="hint">If nothing works, you missed something in the scan or crossed out a note by mistake.<br>Pick three digits and make sure each one can still go somewhere in every row, column and box.<br>A digit with nowhere to go means a mistake several moves back, and no technique will fix it.</p>
  </section>

  <section class="block cribblock" id="glossary">
    <span class="eyebrow"><i>C</i> Vocabulary</span>
    <h2>Glossary</h2>
    <dl class="gloss">{GLOSS}</dl>
  </section>

</main>
  <footer>
    <p>These figures use the same positions that <a href="index.html">the lesson</a> works through in full, and every elimination shown is checked against the puzzle&rsquo;s solution. To practise the patterns on a live board, open the <a href="trainer.html">trainer</a>.</p>
  </footer>

</div>
<script src="assets/js/pwa.js" defer></script>
</body>
</html>
'''

open("../cheatsheet.html", "w").write(HTML)
print("ok", len(HTML))
