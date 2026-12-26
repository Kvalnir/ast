# Generates ../index.html: the first nine techniques, a lesson each.
#
# The lessons' words and boards are in lesson_data.py and their layout is in
# lesson.py, which the Master tier's page uses too. The views around them (pencil
# marks, News+, the order to work in, what to try, after the nine) are
# template.html. This file puts them together, and holds the pictures those views
# need, the practice grid and the first view.
#
# Run:  python3 build.py

import json, re
import shell, lesson, signs
from lesson_data import LESSONS, pic
from master_data import TECH, ORDER
from mini import seg as mseg

CASES = LESSONS

# Where each lesson leads. The gallery files each pattern under the same anchor
# the lesson does, and trainer.html#drill= takes the anchor too. The hidden
# triple has no drill: no puzzle in the bank needs one.
BOARDS = {"xy-wing": "xy-wing-boards", "hidden-triple": "hidden-triple-boards"}
def onward(case):
    out = []
    if not case.get("extra_one"):
        out.append(("gallery.html#%s" % case["id"], "Spot it", "Is it one or isn&rsquo;t it? Half the figures are fakes."))
    if case["id"] in BOARDS:
        out.append(("gallery.html#%s" % BOARDS[case["id"]], "Find it", "Twelve full boards with one hidden on each."))
    if not case.get("extra_one"):
        out.append(("trainer.html#drill=%s" % case["id"], "Play it", "A live board where it&rsquo;s the next move."))
    return out

def render_case(case):
    return lesson.render(case, "<!--FOOT:%s-->" % case["id"], lesson.aside("In Apple News+", case["auto"]))


# ---------------- pictures for the pencil marks view ----------------
# The three things the lessons take for granted: how a square is named and what
# it sees, and the two kinds of single. Small, because each makes one point.
def figs(*items):
    return '<ul class="trio">%s</ul>' % "".join(
        '<li><div class="tfig">%s</div><p><b>%s</b> %s</p></li>' % (fig, lead, text) for lead, text, (fig, _) in items)

def key(r, c): return "%d-%d" % (r, c)
_sees = {key(r, c): ("tint", "") for r in range(1, 10) for c in range(1, 10)
         if (r, c) != (5, 3) and (r == 5 or c == 3 or (4 <= r <= 6 and c <= 3))}
MARKS_FIGS = figs(
    ("Naming squares.", "This is <b>r5c3</b>: count down to row 5, then across to column 3. It&rsquo;s in box 4. The shaded squares are the 20 it sees.",
     pic("r5c3, and the twenty squares it sees", cells=dict(_sees, **{"5-3": ("b", "")}))),
    ("Naked single.", "The amber square sees every digit except 7, so it&rsquo;s the 7. To find these, look at the fullest rows, columns and boxes.",
     pic("A square that sees every digit but 7", cells={"5-5": ("b", "7"), "5-1": ("p", "1"), "5-8": ("p", "4"), "5-3": ("p", "8"), "2-5": ("p", "2"), "9-5": ("p", "9"), "4-4": ("p", "3"), "6-6": ("p", "5"), "6-4": ("p", "6")})),
    ("Hidden single.", "Box 5 needs a 7. The 7s around it rule out every empty square but one, so that&rsquo;s where it goes.",
     pic("The only square in box 5 that can be a 7", geo=[mseg("4-1", "4-6", "plain"), mseg("1-4", "6-4", "plain"), mseg("9-6", "4-6", "plain")],
         cells={"4-1": ("p", "7"), "1-4": ("p", "7"), "9-6": ("p", "7"), "6-5": ("p", "2"), "5-5": ("b", "7")})),
)


# ---------------- uniqueness footnote ----------------
# Not one of the nine, and deliberately drawn small: it earns a mention because
# you will meet it in other apps, not a lesson. Master has the lesson. The figure
# is the plainest kind, three corners bare and the fourth with one extra.
UNIQUE_FIG, UNIQUE_CAP = pic("Three corners are just 4/7, so r3c5 must be the 9",
    cells={"2-1": ("b", "47"), "2-5": ("b", "47"), "3-1": ("b", "47"), "3-5": ("b", "<s>47</s>9")},
    geo=[mseg("2-1", "2-5"), mseg("3-1", "3-5"), mseg("2-1", "3-1"), mseg("2-5", "3-5")])

UNIQUE = """
<div class="minicase wide" id="uniqueness">
  <div class="mcfig tfig">%s<p class="figcap">%s</p></div>
  <div>
    <span class="mclabel">Not one of the nine</span>
    <p>One other quick technique is worth knowing by sight: the <b>unique rectangle</b>. Four squares are the corners of a rectangle, in exactly two boxes, and three of them have the same two marks and nothing else. If the fourth were one of those digits too, you could swap the two digits round the rectangle and have a second answer. A proper puzzle has only one, so the fourth corner has to be something else.</p>
    <p>It isn&rsquo;t one of the nine because it relies on something you can&rsquo;t see on the board: that the puzzle has a single answer. The nine only use what&rsquo;s in front of you, so if you&rsquo;ve made a mistake they usually run into it and you notice. This one carries on and gives you another wrong digit. <a href="master.html#unique-rectangle">The Master tier has the full lesson</a>.</p>
  </div>
</div>""" % (UNIQUE_FIG, UNIQUE_CAP)


# ---------------- how often ----------------
# From census.py, over 9,600 generated puzzles solved simplest move first. The
# lesson's own line under its title says the same number; the bar is the share.
SHARE = {"pointing": 49, "claiming": 29, "naked-pair": 21, "hidden-pair": 14, "skyscraper": 11.5, "xy-wing": 7.8,
         "x-wing": 3.4, "naked-triple": 3.3, "hidden-triple": 1.1, "swordfish": .7}
_t = {c["id"]: c for c in CASES}
OFTEN = '<ul class="often-list">%s</ul>' % "".join(
    '<li><a href="#%s">%s</a><span class="share" aria-hidden="true"><i style="width:%g%%"></i></span><span>%s</span></li>'
    % (k, _t[k].get("short", _t[k]["title"]), v * 2, _t[k]["often"].replace("Needed in about ", ""))
    for k, v in sorted(SHARE.items(), key=lambda kv: -kv[1]))


# ---------------- practice ----------------
pr = json.load(open("./practice.json"))
pcells = []
for i in range(81):
    r, c = divmod(i, 9)
    cls = ["cell"]
    if pr["puzzle"][i]:
        cls.append("given")
        pcells.append('<div class="%s"><span class="dig">%d</span></div>' % (" ".join(cls), pr["puzzle"][i]))
    else:
        # In from the top left corner, as a new puzzle is dealt on the trainer.
        pcells.append('<div class="%s"><span class="sol" style="--i:%g">%d</span></div>' % (" ".join(cls), round((r + c) * .8, 1), pr["solution"][i]))

# The same grid as a link the trainer opens: 81 digits, 0 for a blank.
GIVENS = "".join(str(d) for d in pr["puzzle"])
PRACTICE = """
<section class="view block" id="practice" data-title="Practice grid">
  <header class="viewhead">
    <span class="eyebrow">At the board</span>
    <h2>One grid, five of the nine</h2>
    <p>24 givens, at about the level of a News+ challenging puzzle. Singles alone won&rsquo;t finish it. Take the easiest move there is each time and you&rsquo;ll use a pointing pair, a claiming move, naked pairs, an XY-Wing and skyscrapers, roughly in that order.</p>
  </header>
  <div class="pair">
    <figure class="fig mat" data-state="hidden">
      <div class="gridwrap"><div class="grid">%s</div></div>
      <div class="figfoot">
        <p class="only">Press only when you want to check your work.</p>
        <button class="reveal" type="button" data-other="Hide the solution">Show the solution</button>
      </div>
    </figure>
    <div class="say">
      <p>Copy it onto paper, type the givens into any app, or play it on this site. Take your time: the point is the search, not the finish.</p>
      <p><a class="button" href="trainer.html#p=%s">Play it here</a></p>
      <h3>When you get stuck, work down this list</h3>
      <ol class="order">
        <li>No more singles? Go box by box, looking for a digit that&rsquo;s stuck in one row or column.</li>
        <li>Still nothing? Find every square with two marks, and look for a matching pair.</li>
        <li>Still nothing? Pick one digit and count its spots in every row and column. Look for a skyscraper.</li>
        <li>Still nothing? Go back to the squares with two marks, and look for an XY-Wing.</li>
      </ol>
      <p>If you&rsquo;d rather be told which pattern is next, the coach beside the board gives hints a level at a time.</p>
    </div>
  </div>
  <!--FOOT:practice-->
</section>""" % ("".join(pcells), GIVENS)

# ---------------- the first view, and the frame ----------------
# The contents, in reading order. The patterns are grouped by family, which is
# how they are numbered too; the hidden triple sits with its pair.
short = lambda c: c.get("short", c["title"])
FAMILIES = []
for c in CASES:
    if not FAMILIES or FAMILIES[-1][0] != c["family"]: FAMILIES.append((c["family"], []))
    FAMILIES[-1][1].append((c["id"], short(c)))
CONTENTS = ([(None, [("overview", "Overview")]),
             ("Before you start", [("marks", "Pencil marks"), ("autonotes", "Apple News+ setup")])]
            + FAMILIES
            + [("At the board", [("order", "The order to work in"), ("triage", "What to try"),
                                 ("practice", "Practice grid"), ("after", "After the nine")])])
SEQ = shell.order(CONTENTS)

GIST = {
    "pointing": "A box&rsquo;s spots for a digit are all in one line.",
    "claiming": "A line&rsquo;s spots for a digit are all in one box.",
    "naked-pair": "Two squares have the same two marks, and only those.",
    "naked-triple": "Three squares share just three digits.",
    "hidden-pair": "Two digits only fit in the same two squares.",
    "hidden-triple": "Three digits only fit in the same three squares.",
    "x-wing": "Two rows, two spots each, making a rectangle.",
    "swordfish": "Three rows whose spots use only three columns.",
    "skyscraper": "Two rows, or two columns, that line up at one end only.",
    "xy-wing": "A hinge and two wings, two marks each.",
}
PCARDS = shell.cards([("#" + c["id"], c["id"], short(c), GIST[c["id"]]) for c in CASES], "advanced",
                     "The patterns, by sight", "Learn the sign and you&rsquo;ll know what to look for.")
MORE = shell.cards([("master.html#" + TECH[k]["id"], TECH[k]["id"], TECH[k]["title"], "") for k in ORDER], "master",
                   "Thirteen more, at Master", "For the puzzles where the first set finds nothing.", small=True)

OVERVIEW = f"""<section class="view home" id="overview" data-home data-title="Advanced Sudoku Techniques &mdash; cracking the News+ Challenging tier">
  <header class="hero two">
    <div class="herowords">
      <h2 class="headline">You&rsquo;re not missing a number. You&rsquo;re missing a pattern.</h2>
      <p class="lede">Hard puzzles are built so that at some point no square can be filled in directly. The only way forward is to prove that a digit can&rsquo;t go somewhere, and that proof is always a pattern.</p>
      <p class="ways"><a class="button" href="#marks">Start with pencil marks</a> <a class="button quiet" href="trainer.html#daily">{signs.icon("board")}Play today&rsquo;s puzzle</a> <a class="button quiet carryon" hidden>Carry on: <b></b></a></p>
      <p class="waysnote">The picture is a finished puzzle. The squares were printed. The drops were worked out.</p>
    </div>
    {shell.hero("extra")}
  </header>

  {PCARDS}
  {MORE}

  <div class="cols three">
    <div>
      <h3 class="sub">Before you start</h3>
      <ul class="onward">
        <li><a href="#marks"><b>Pencil marks</b> <span>Four rules, how squares are named, and the words the lessons use.</span></a></li>
        <li><a href="#autonotes"><b>Apple News+ setup</b> <span>What each control does, and what a second Autofill costs you.</span></a></li>
      </ul>
    </div>
    <div>
      <h3 class="sub">At the board</h3>
      <ul class="onward">
        <li><a href="#order"><b>The order to work in</b> <span>Quickest first, how often each one comes up, and how long to give it.</span></a></li>
        <li><a href="#triage"><b>What to try</b> <span>From what you can see to what it might be.</span></a></li>
        <li><a href="#practice"><b>Practice grid</b> <span>One puzzle that needs five of the nine.</span></a></li>
        <li><a href="#after"><b>After the nine</b> <span>What&rsquo;s next, and whether you need it.</span></a></li>
      </ul>
    </div>
    <div>
      <h3 class="sub">Put it to work</h3>
      <ul class="onward">
        <li><a href="cheatsheet.html"><b>Cheat sheet</b> <span>The nine on one page, to keep open while you play.</span></a></li>
        <li><a href="gallery.html"><b>Practise</b> <span>Each pattern on nine boards, three of them fakes.</span></a></li>
        <li><a href="trainer.html"><b>Play</b> <span>A new puzzle whenever you want one, with a coach for when you&rsquo;re stuck.</span></a></li>
        <li><a href="check.html"><b>Check</b> <span>Copy in squares from another screen and test them.</span></a></li>
      </ul>
    </div>
  </div>

  <h3 class="sub">Reading the figures</h3>
  {shell.legend([("b", "Amber squares are the pattern"),
                 ("p", "Ringed squares are the ends of the pattern, the ones that decide what goes"),
                 ("l", "Solid lines join squares that belong together, and dotted lines show where two of those meet. Four that make a rectangle are one frame"),
                 ("k", "Digits on a red tile, in a hatched square, are the marks it removes")])}
</section>"""

TOP = shell.head("Advanced Sudoku Techniques &mdash; cracking the News+ Challenging tier",
                 "The nine patterns behind hard sudoku, one lesson each: a real position, why it works, how to find it, and where it goes wrong.") + f"""
<body data-page="patterns" data-tier="advanced">
{signs.sheet([c["id"] for c in CASES] + [TECH[k]["id"] for k in ORDER])}
<div class="wrap">

  {shell.bar("patterns", "advanced")}
  <script src="assets/js/tier.js"></script>
<div class="paper">
  {shell.rail("Lessons", CONTENTS, shell.switch("patterns", "advanced"),
              '<p class="tocmore"><a href="master.html">Master tier: thirteen more</a></p>')}
<main>
<h1 class="sr-only" id="bar-ready">The nine patterns, a lesson each</h1>

{OVERVIEW}
"""
END = f"""
</main>
</div>
<footer>
  <p>Every grid in these lessons is a real position from a real puzzle with one solution, and every mark crossed off has been checked against that solution. What&rsquo;s said here about the app follows Apple&rsquo;s current documentation for News+ sudoku on iPhone, iPad and Mac; if a future update lets you colour squares or highlight more than one digit, the scans will get easier, not different.</p>
</footer>

</div>
""" + shell.close()

ONWARD = {c["id"]: onward(c) for c in CASES}
ONWARD["after"] = [("master.html", "Master tier", "Thirteen more patterns, seven of them built from the strong link."),
                   ("gallery.html", "Practise", "Each pattern on nine boards, three of them fakes."),
                   ("trainer.html", "Play", "A new puzzle whenever you want one, with a coach for when you&rsquo;re stuck.")]

HTML = open("./template.html").read()
HTML = (HTML.replace("<!--TOP-->", TOP)
            .replace("<!--CASES-->", "\n".join(render_case(c) for c in CASES))
            .replace("<!--PRACTICE-->", PRACTICE)
            .replace("<!--MARKSFIGS-->", MARKS_FIGS)
            .replace("<!--OFTEN-->", OFTEN)
            .replace("<!--UNIQUE-->", UNIQUE)) + END
HTML = re.sub(r"<!--SIGN:([\w-]+)-->", lambda m: shell.sign(m[1]), HTML)
HTML = re.sub(r"<!--FOOT:([\w-]+)-->", lambda m: shell.foot(SEQ, m[1], ONWARD.get(m[1], ())), HTML)
open("../index.html", "w").write(HTML)
print("ok", len(HTML))
