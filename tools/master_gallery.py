# Generates ../master-gallery.html — the recognition drill for the master tier.
#
# Same page as gallery.py one tier up, and the same bargain: nine figures per
# technique, six real and three that are not, shuffled, with the answer hidden
# until you tap. What changes is where the positions come from — the harvest in
# tools/harvest-master.js rather than a second Python engine — and what the
# figures show. A chain is an argument about a handful of squares, so a chain's
# figure draws those squares and nothing else; a single-digit technique is
# hunted on the digit's whole map, so its figure draws the map.
#
# BUG+1 has no section here on purpose. It is a claim about every unsolved
# square at once, and a fair figure of it is sixty dots — there is nothing to
# recognise and nothing to get wrong. It is taught on the lesson page and
# detected in the trainer, and this page says so rather than inventing an
# exercise for it.
#
# Run:  python3 master_gallery.py

import json
import random
import re
from master_data import TECH, ORDER
from master_lesson_data import LESSONS
from masterfig import figure, killed, cold_cap, cellname
from mini import mini
import shell

EX = json.load(open("./master-examples.json"))
SKIP = {"bug"}
SHOWN = [k for k in ORDER if TECH[k]["key"] not in SKIP]


# The coach's sentences were harvested with the positions, and the coach says
# "unit" and "candidate". The lessons don't, so neither does this page.
PLAIN = [
    ("its other candidates go", "its other marks go"),
    ("one of its other candidates", "one of its other marks"),
    ("has two candidates except", "has two marks except"),
    ("exactly two places in every unit", "exactly two places in every row, column and box"),
    ("of one colour share a unit", "of one colour see each other"),
    ("no unit where", "no row, column or box where"),
]


def plainly(s):
    for a, b in PLAIN: s = s.replace(a, b)
    odd = re.search(r"\b(units?|candidates?|cells?)\b", s)
    if odd: raise SystemExit("master_gallery: %r still says %r; add it to PLAIN" % (s, odd.group()))
    return s


def spot_html(inst, ok):
    cold = cold_cap(inst)
    inst = dict(inst, why=plainly(inst["why"] or ""), miss=plainly(inst["miss"] or ""))
    if ok:
        kills = killed(inst)
        # Skip the tally when the explanation's last sentence already names every square
        # and digit in it ("Either way, r5c8 loses the 5.")
        last = (inst["why"] or "").rstrip().split(". ")[-1]
        if kills and all(cellname(i) in last and ("the %d" % d) in last for i, d in inst["elims"]):
            kills = ""
        warm = '<b>Yes.</b> ' + (inst["why"] or "") + ((' <b>' + kills + '</b>') if kills else '')
    else:
        miss = inst["miss"] or "it fails one of the conditions."
        # A square's name keeps its small r, at the start of a sentence too.
        warm = '<b>No.</b> ' + (miss if re.match(r"r\dc\d", miss) else miss[0].upper() + miss[1:]) + '.'
    return ('<figure class="spot" data-state="hidden">'
            '<button class="spotbtn" type="button" aria-expanded="false">'
            '<span class="sr-only">Show the answer for this position:</span>%s</button>'
            '<figcaption class="figcap"><span class="cold">%s</span>'
            '<span class="warm %s">%s</span></figcaption></figure>'
            % (mini(figure(inst, ok), timed=True), cold, "yes" if ok else "no", warm))


# The contents, in the lesson's order. BUG+1 is in it, for what to do instead.
FAMILIES = []
for k in ORDER:
    t = TECH[k]
    if not FAMILIES or FAMILIES[-1][0] != t["family"]: FAMILIES.append((t["family"], []))
    FAMILIES[-1][1].append((t["id"], t["title"]))
CONTENTS = [(None, [("overview", "Overview")])] + FAMILIES
SEQ = shell.order(CONTENTS)


def leads(t):
    return [("master.html#%s" % t["id"], "Read the lesson", "Why it works, how to find it, and tips for spotting it."),
            ("trainer.html#drill=%s" % t["id"], "Play it", "A live board where it&rsquo;s the next move.")]


def section_html(t, figs):
    spots = "".join(spot_html(inst, ok) for inst, ok in figs)
    return """
  <section class="view galsec" id="%s" data-title="%s">
    <div class="galintro">
      <span class="eyebrow"><i>%s</i> %s</span>
      <h2>%s</h2>
      <p class="what">%s</p>
      <p class="guard"><span>Where it goes wrong</span>%s</p>
      <p class="task">Six of these nine are real. Look at each one, decide, then tap it.</p>
      <button class="reveal galall" type="button">Show all nine</button>
    </div>
    <div class="spots">%s</div>
    %s
  </section>""" % (t["id"], shell.plain(t["title"]), t["n"], t["family"], t["title"], t["what"], t["guard"], spots,
                   shell.foot(SEQ, t["id"], leads(t)))


BUG_SECTION = """
  <section class="view galsec" id="bug" data-title="BUG+1">
    <div class="galintro">
      <span class="eyebrow"><i>%s</i> Uniqueness</span>
      <h2>BUG+1</h2>
      <p class="what">%s</p>
    </div>
    <div class="galnone">
      <h3>Why there&rsquo;s no drill here</h3>
      <p>BUG+1 isn&rsquo;t a pattern you can point at, and it can&rsquo;t be turned into one. It&rsquo;s about
      <b>every unsolved square at once</b> (all of them down to two marks except one square with three), so an
      honest figure of it would be sixty dots and one number, with nothing in it to recognise or get wrong.
      You&rsquo;ll either notice the position or you won&rsquo;t.</p>
      <h3>What to do instead</h3>
      <p>When a hard puzzle thins out and every square you look at is down to two marks, stop and count. One
      square with three is all you&rsquo;re looking for. The <a href="trainer.html">coach</a> checks for it
      after every move on the Master tier, and won&rsquo;t offer it unless the digits on your board still lead
      to exactly one solution.</p>
    </div>
    %s
  </section>""" % (TECH["bug"]["n"], TECH["bug"]["what"], shell.foot(SEQ, "bug", leads(TECH["bug"])))


def build(seed=20260909, positives=6, misses=3):
    rng = random.Random(seed)
    sections, report = [], []
    for k in ORDER:
        t = TECH[k]
        if t["key"] in SKIP:
            sections.append(BUG_SECTION)
            continue
        yes = EX["yes"].get(t["key"]) or []
        no = EX["no"].get(t["key"]) or []
        if len(yes) < positives or len(no) < misses:
            raise SystemExit("%s: harvested %d real and %d near misses; need %d and %d"
                             % (t["key"], len(yes), len(no), positives, misses))
        figs = [(i, True) for i in yes[:positives]] + [(i, False) for i in no[:misses]]
        rng.shuffle(figs)
        sections.append(section_html(t, figs))
        report.append("  %-13s %d real, %d near" % (t["key"], positives, misses))
    out = page("".join(sections))
    open("../master-gallery.html", "w").write(out)
    print("master-gallery.html", len(out), "bytes")
    print("\n".join(report))


NOSCRIPT = """
<noscript><style>.spot .warm{display:block}.spot .cold{display:none}.spotbtn{cursor:default}
.spot .mini i.b{background:var(--b-pat);color:var(--amber-ink)}
.spot .mini i.x{background:var(--b-xtint);color:var(--red-ink);text-decoration:line-through}
.spot .geo3{display:block}</style></noscript>"""

LEGEND = shell.legend([
    ("b", "Amber squares are the pattern you were asked about"),
    ("p", "Ringed squares are its ends, fins and links"),
    ("l", "Solid lines are strong links, and dashed lines show where two of them meet"),
    ("k", "Red digits with a line through them are the marks it removes"),
    ("f", "A red ring is the mark that breaks it"),
    ("n", "Grey is the rest of the board, and a dot is a square with more marks than fit")])

PCARDS = shell.cards([("#" + TECH[k]["id"], mini(LESSONS[k]["small"]), TECH[k]["title"], "")
                      for k in SHOWN])


def page(sections):
    return shell.head("Master gallery &mdash; Advanced Sudoku Techniques",
                      "Nine positions per master technique, six real and three near misses, with the answer hidden until you ask. Recognition practice for chains, fins, kites and colouring.", NOSCRIPT) + f"""
<body data-page="gallery" data-tier="master">
<div class="gal">

  {shell.bar("gallery", "master")}
  <script src="assets/js/tier.js"></script>
<div class="paper">
  {shell.rail("Drills", CONTENTS, "", '<p class="tocmore"><a href="gallery.html">&larr; Advanced tier: the first nine</a></p>')}
<main>
<h1 class="sr-only" id="bar-ready">Practise the master patterns</h1>

  <section class="view home" id="overview" data-home data-title="Master gallery &mdash; Advanced Sudoku Techniques">
    <header class="hero">
      <p class="kicker">Master tier &middot; recognition drill</p>
      <h2 class="headline">Nine of each. <em>Three are lying.</em></h2>
      <p class="lede">The same drill as the <a href="gallery.html">Advanced tier</a>, and harder in one particular way: here the near misses are <b>correct readings of something that isn&rsquo;t the technique</b>, like a rectangle that can&rsquo;t swap, fins in two boxes, or a chain that ends on the wrong digit. Pick a pattern, look at a figure, decide, then tap it.</p>
    </header>

    <h3 class="sub">Is this one?</h3>
    {PCARDS}

    <div class="cols">
      <div>
        <h3 class="sub">About the figures</h3>
        <p>There are two kinds. A single-digit technique (fins, kites, empty rectangles, colouring) shows everywhere one digit can go, the way the News+ highlight does. A chain shows only its own squares and their marks: the question is whether the links hold, not whether you can find them.</p>
        <p>There are eight here rather than nine, because <a href="#bug">BUG+1</a> can&rsquo;t be drilled. Squares are named like <code>r5c3</code>, for row 5, column 3, and boxes are numbered 1 to 9, left to right and top to bottom. Strong links, fins and the other words are on <a href="master-cheatsheet.html#glossary">the cheat sheet</a>.</p>
      </div>
      <div>
        <h3 class="sub">Reading the answers</h3>
        {LEGEND}
      </div>
    </div>
  </section>
{sections}

</main>
</div>
<footer>
  <p>Every position is a real one, and every mark crossed off was checked against the puzzle&rsquo;s solution before the figure was drawn, using the code the coach runs. When you&rsquo;re unsure about a pattern in a puzzle you&rsquo;re actually playing, the <a href="check.html">pattern check</a> goes through it condition by condition, and at this level most of what it reports is a count only your own grid can settle.</p>
</footer>

</div>
""" + shell.close()


if __name__ == "__main__":
    build()
