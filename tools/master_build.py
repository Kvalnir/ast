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
    inst = example(t["key"])
    fig = fig_html(inst, t) if inst else ""
    case = ('<p class="mcase"><span>On the board beside this</span>%s</p>' % inst["why"]) if inst and inst["why"] else ""
    return '''
<section class="block mblock" id="%(id)s">
  <span class="eyebrow"><i>%(n)s</i> %(family)s</span>
  <h2>%(title)s</h2>
  <p class="mwhat">%(what)s</p>
  <div class="mrow">%(fig)s
    <div class="mbody">
      <p class="mwhy">%(why)s</p>
      %(case)s
      <dl class="kv">
        <dt>Find it</dt><dd>%(find)s</dd>
        <dt>Then delete</dt><dd>%(kill)s</dd>
      </dl>
      <p class="guard"><span>Where it goes wrong</span>%(guard)s</p>
      <p class="mcost">%(cost)s</p>
    </div>
  </div>
</section>''' % dict(t, fig=fig, case=case)


NAV = "".join('<a href="#%s">%s</a>' % (TECH[k]["id"], TECH[k]["title"]) for k in ORDER)
SECTIONS = "".join(section(TECH[k]) for k in ORDER)

PAGE = '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<!-- This site's own files and nothing else: see the README, "What a page may load". -->
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Master techniques — Advanced Sudoku Techniques</title>
<meta name="description" content="The tier above the nine: unique rectangles, BUG+1, finned fish, kites, empty rectangles, colouring, W-Wings, XY-chains and the alternating inference chain that generates them all.">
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
<body data-page="patterns" data-tier="master">
<div class="wrap">

<header class="sitebar">
    <span class="mark"><span class="mark-long">Advanced Sudoku <em>Techniques</em></span><span class="mark-short">AST</span></span>
    <nav aria-label="Site">
      <a data-page="trainer" href="trainer.html">Train</a>
      <a data-page="patterns" aria-current="page" href="master.html">Learn</a>
      <a data-page="gallery" href="master-gallery.html">Practise</a>
      <a data-page="check" href="check.html">Check</a>
    </nav>
  </header>
<main>

  <header class="hero">
  <div class="viewswitch" role="group" aria-label="Learn: the lesson or the cheat sheet">
    <a data-page="patterns" href="master.html" aria-current="page">Lesson</a>
    <a data-page="cheatsheet" href="master-cheatsheet.html">Cheat sheet</a>
  </div>
  <script src="assets/js/tier.js"></script>
  <p class="kicker" id="bar-ready">Master tier · beyond the News+ challenging grid</p>
  <h1>Nine more, and really <em>one idea</em>.</h1>
  <p class="lede">The <a href="index.html" style="color:var(--accent-text)">Advanced nine</a> will get you through every News+ challenging puzzle and most puzzles an app calls expert. Beyond that, a puzzle will now and then reach a point where the only move is one none of them can find. These are those moves: nine more, and seven of them are the same idea laid out in different ways.</p>
  <p class="lede">The idea is the <b>strong link</b>: a unit where a digit has exactly two possible squares, so one of them must be right. You already use it: a skyscraper is two strong links that share an end. Once you really understand it, the names below stop being nine separate things to remember.</p>
  <p class="lede" style="margin-bottom:20px">The other two, the <a href="#unique-rectangle" style="color:var(--accent-text)">unique rectangle</a> and <a href="#bug" style="color:var(--accent-text)">BUG+1</a>, rely on the puzzle having only one solution rather than on what&rsquo;s in the grid, so they&rsquo;re the only techniques here that can be confidently wrong once you&rsquo;ve made a mistake. <a href="#uniqueness" style="color:var(--accent-text)">More on that below</a>; the trainer won&rsquo;t offer either unless your board still leads to a single solution.</p>
  <div class="legend">
    <p><span class="swatch b"></span> Amber cells are the pattern doing the work</p>
    <p><span class="swatch l"></span> Lines connect the pattern: one colour per pair, and a dashed line takes the colours of both pairs it joins</p>
    <p><span class="swatch p"></span> Ringed cells are the ends, fins or wings</p>
    <p><span class="swatch k"></span> Struck red digits are the candidates it removes</p>
  </div>
  <p class="galnote">Squares are named like <code>r5c3</code>, for row 5, column 3, and boxes are numbered 1 to 9, left to right and top to bottom. Strong links are explained just below, and the other words these techniques use, like <i>fin</i> and <i>far end</i>, are collected in <a href="master-cheatsheet.html#glossary">the cheat sheet&rsquo;s glossary</a>.</p>
</header>

<nav aria-label="Techniques">%(nav)s</nav>

<section class="block mblock" id="links">
  <span class="eyebrow"><i>10</i> Groundwork</span>
  <h2>Strong links, weak links, and what a chain is</h2>
  <p>This whole tier rests on two ideas, and it&rsquo;s worth being able to state them exactly.</p>
  <ul>
    <li><b>A strong link</b> joins two candidates where <i>at least one is true</i>. There are two kinds: a unit with exactly two places for a digit, and a cell with exactly two candidates. You can count both, and counting them is the whole skill.</li>
    <li><b>A weak link</b> joins two candidates where <i>at most one is true</i>: the same digit in two cells of a unit, or two digits in one cell. These are everywhere; they&rsquo;re just the rules of sudoku.</li>
  </ul>
  <p>Alternate them, starting and ending with a strong link, and you have a chain that proves <b>at least one of its two ends is true</b>. That one sentence is the whole of the <a href="#aic">alternating inference chain</a>, or AIC, and all but two of the named patterns below (the unique rectangle and BUG+1) are particular short chains that come up often enough to have been given names. You don&rsquo;t have to think of them that way to use them, but when none of the nine works, thinking of them that way is what lets you build a chain of your own.</p>
  <h3>What this changes about scanning</h3>
  <p>On the Advanced tier, the question you scan with is <i>where can this digit go?</i> Up here it&rsquo;s <i>which lines have exactly two spots?</i> It&rsquo;s a different question about the same board, and you can answer it while you&rsquo;re already counting for X-Wings. Write the two-spot lines down as you find them. Half the techniques below are just two entries from that list compared side by side.</p>
</section>
%(sections)s

<section class="block mblock" id="uniqueness">
  <span class="eyebrow"><i>20</i> Caution</span>
  <h2>The two that trust the puzzle</h2>
  <p>Every other technique on this site, on both tiers, works only from the grid in front of you. Give one a position with a wrong digit or a mistaken elimination in it, and it either finds nothing or finds something that contradicts something else, and you discover the mistake. That&rsquo;s worth spelling out: when something&rsquo;s wrong, they <b>fail safely</b>.</p>
  <p>The unique rectangle and BUG+1 don&rsquo;t. They rely on the puzzle having exactly one solution, which is a fact about the puzzle rather than your marks, and it stays true however badly you&rsquo;ve messed up the grid. So they keep working after you&rsquo;ve made a mistake, and what they give you is a confident, specific, wrong elimination, in exactly the situation this site spends so much time warning about.</p>
  <p>Two things follow, and they&rsquo;re why these two are included here, when the Advanced tier leaves them out:</p>
  <ul>
    <li><b>The trainer holds them back.</b> It won&rsquo;t offer either unless the digits on your board still lead to exactly one solution. That catches a wrong digit straight away. It can&rsquo;t catch a candidate you crossed out by mistake, because nothing can: your notes are your own claim about the position.</li>
    <li><b>Use them where the puzzle is guaranteed.</b> A puzzle from an app has one solution by design, and an app that checks your entries as you go removes the rest of the risk. On a printed puzzle from who knows where, or one you&rsquo;ve been fighting for an hour, make them the last thing you try, not the first.</li>
  </ul>
  <p>The <a href="index.html#uniqueness">note at the end of the Advanced lesson</a> makes the same point from the other side, and explains why the deadly pattern is a footnote there but a technique here.</p>
</section>

<section class="block mblock" id="order">
  <span class="eyebrow"><i>21</i> Method</span>
  <h2>The order to work in, master edition</h2>
  <p>The Advanced routine still comes first, all of it, every time. Nothing here is worth a minute of your time while there&rsquo;s a pointing pair you haven&rsquo;t played, and even at this level, when you&rsquo;re stuck, the likeliest reason by far is still a quick move you missed or a wrong digit several steps back.</p>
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
  <h3>What comes after these</h3>
  <p>Almost nothing you&rsquo;ll need. The next level up is about <b>sets</b> rather than chains (almost locked sets, Sue de Coq, death blossom), and after that about searching: forcing chains, Nishio, and eventually just trying a digit and seeing what breaks. They&rsquo;re left out on purpose, for the same reason the Advanced lesson stops where it does: once a technique is rarer than the mistakes you&rsquo;d make looking for it, it costs you more than it gives back.</p>
  <p>If a puzzle beats every technique on both tiers, the realistic explanations, most likely first, are: a quick move you missed, a wrong digit, an elimination you made by hand that wasn&rsquo;t sound, or a puzzle that really does need a search. The first three cover almost every case.</p>
</section>

</main>
<footer>
  <p>Every position on this page is a real point in a real puzzle with one solution, and every elimination shown has been checked against that solution, using the same code the <a href="trainer.html">trainer</a> runs. The trainer is the place to practise these. The nine that come before these are on the <a href="index.html">Advanced tier</a>.</p>
</footer>

</div>
<script src="assets/js/pwa.js" defer></script>
</body>
</html>
''' % dict(nav=NAV, sections=SECTIONS)

open("../master.html", "w").write(PAGE)
print("master.html", len(PAGE), "bytes")
missing = [k for k in ORDER if not example(TECH[k]["key"])]
if missing:
    print("  no example harvested for:", ", ".join(missing))
