# The full-size board: the one a lesson is written round, on both tiers.
#
# mini.py draws the small schematic figures. This draws the real thing: every
# digit on the board, every mark still in play, with the rows and columns
# numbered so that r5c3 in the text can be found without counting.
#
# A figure has two faces. As the page opens it shows the pattern: its squares in
# amber, the lines that join them, and what it removes on red in a hatched square. A button
# turns that back into the board as you'd meet it in a game, to look for it
# yourself. Which face is up is data-state on the figure, and all the difference
# between them is in site.css.
#
# Board also checks what the prose says. A lesson that says "the 6 only fits r4c4
# and r4c5" has the same claim made to spots() beside it, and the build stops if
# the board doesn't agree. So a different example can't leave the old words
# standing.

import re
from engine import ROWS, COLS, BOXES
import mini
from mini import plain

WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]


def name(i): return "r%dc%d" % (i // 9 + 1, i % 9 + 1)
def at(n): return (int(n[1]) - 1) * 9 + int(n[3]) - 1
def cells(names): return [at(n) for n in names.split()]
def andl(xs):
    xs = [str(x) for x in xs]
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " and " + xs[-1]


def unit(u):
    kind, n = u.split()
    return {"row": ROWS, "column": COLS, "box": BOXES}[kind][int(n) - 1]


def seg(a, b, cls="lead", by=0, aside=0):
    """A line from one named square to another, pulled back from both ends by
       `by` so it stops short of the marks where they are the point. `aside`
       moves it that far across, for two that run along the same column."""
    a, b = at(a), at(b)
    s = (a % 9 + .5 + aside, a // 9 + .5, b % 9 + .5 + aside, b // 9 + .5, cls)
    return mini.trim(s, by) if by else s


class Board:
    def __init__(self, g, c):
        self.g = [int(x) for x in g]
        self.c = [set(int(d) for d in x) for x in c]

    # ---- what the prose may ask of it ----
    def open(self, u): return [i for i in unit(u) if not self.g[i]]
    def missing(self, u): return "".join(str(d) for d in range(1, 10) if d not in [self.g[i] for i in unit(u)])
    def where(self, u, d): return [i for i in unit(u) if not self.g[i] and d in self.c[i]]
    def placed(self, d): return self.g.count(d)
    def two(self): return [i for i in range(81) if len(self.c[i]) == 2]

    # ---- what the prose has to get right ----
    def need(self, ok, what):
        if not ok: raise SystemExit("the board doesn't say so: " + what)
    def spots(self, u, d, names):
        self.need(self.where(u, d) == sorted(cells(names)),
                  "%d in %s is %s, not %s" % (d, u, " ".join(map(name, self.where(u, d))), names))
    def marks(self, **squares):
        for n, ds in squares.items():
            self.need(self.c[at(n)] == set(int(d) for d in ds), "%s holds %s, not %s" % (n, sorted(self.c[at(n)]), ds))
    def empties(self, u, n, missing=None):
        self.need(len(self.open(u)) == n, "%s has %d empty squares, not %d" % (u, len(self.open(u)), n))
        if missing: self.need(self.missing(u) == missing, "%s is missing %s" % (u, self.missing(u)))
    def lines(self, d, kind="row", upto=2):
        """'r6: c1 c7' for every line of that kind with 2 to `upto` spots."""
        other = "c" if kind == "row" else "r"
        out = {}
        for n in range(1, 10):
            w = self.where("%s %d" % (kind, n), d)
            if 2 <= len(w) <= upto:
                out[n] = " ".join("%s%d" % (other, (i % 9 if kind == "row" else i // 9) + 1) for i in w)
        return out

    # ---- the picture ----
    def draw(self, cap, hot, base=(), alt=(), ring=(), kill=None, near=(), wash=(), geo=(), solo=None):
        """cap    says what the picture shows; also its accessible name
           hot    {square: digits} drawn in amber, or in `alt`'s colour there
           base   the pattern's squares, amber; alt, the ones in the second colour
           ring   squares that get a ring: hinge, fin, loose ends
           kill   {square: digits} the pattern removes
           near   other squares the argument reads, so not set back
           wash   the row, column or box being read, shaded
           solo   one digit: show only its marks, as the News+ highlight would"""
        kill = kill or {}
        washed = set(i for u in wash for i in unit(u))
        here = set(base) | set(alt) | set(ring) | set(kill) | set(near) | washed
        due = {i: round(k * min(3.0, 18.0 / len(kill)), 1) for k, i in enumerate(sorted(kill))}
        out = ['<div class="axes">',
               '<div class="ax top" aria-hidden="true">%s</div>' % "".join("<i>c%d</i>" % n for n in range(1, 10)),
               '<div class="ax side" aria-hidden="true">%s</div>' % "".join("<i>r%d</i>" % n for n in range(1, 10)),
               '<div class="gridwrap"><div class="grid%s" role="img" aria-label="%s">' % (" solo" if solo else "", plain(cap))]
        for i in range(81):
            cls = ["cell"]
            if i in washed: cls.append("unitline")
            if i in base: cls.append("base")
            if i in alt: cls.append("alt")
            if i in ring: cls.append("ring")
            if i in kill: cls.append("target")
            if not solo and i not in here: cls.append("back")
            if self.g[i]:
                out.append('<div class="%s given"><span class="dig">%d</span></div>' % (" ".join(cls), self.g[i]))
                continue
            ms = []
            for d in range(1, 10):
                on = d in self.c[i] and (not solo or d == solo)
                m = ["m"] + (["on"] if on else [])
                if on and d in hot.get(i, ()): m.append("key")
                if on and d in kill.get(i, ()): m.append("kill")
                ms.append('<span class="%s">%s</span>' % (" ".join(m), d if on else "&nbsp;"))
            beat = ' style="--i:%g"' % due[i] if i in due else ""
            out.append('<div class="%s"%s><div class="marks">%s</div></div>' % (" ".join(cls), beat, "".join(ms)))
        out.append("</div>")
        if geo:
            out.append('<svg class="geo" viewBox="0 0 9 9" preserveAspectRatio="none" aria-hidden="true">%s</svg>' % mini.lines(geo))
        out.append("</div></div>")
        return "".join(out)


    def small(self, cap, hot, base=(), alt=(), ring=(), kill=None, near=(), wash=(), geo=(), solo=None, around=(), brief=False):
        """The same picture as a mini.py spec, for the cards: the pattern's
           squares and what goes, on an empty grid. One digit's patterns get
           every spot for that digit; the rest get the marks that matter.
           around: rows, columns or boxes whose other marks are drawn in grey.
           brief: what goes from a square of the pattern is one dot, however many
           they are. A hidden quad's have up to seven marks, and what stays is the point."""
        kill = kill or {}
        used = set(d for ds in hot.values() for d in ds)
        one = list(used)[0] if len(used) == 1 else None
        key = lambda i: "%d-%d" % (i // 9 + 1, i % 9 + 1)
        out = {}
        for i in range(81):
            c, lost = sorted(self.c[i]), kill.get(i, ())
            strike = lambda ds: "".join("<s>%d</s>" % d if d in lost else str(d) for d in ds)
            if self.g[i]: continue
            # Three marks don't fit inside a ring at a card's 16px, so that square stays amber.
            cls = "r" if i in ring and (one or len(c) < 3) else "a" if i in alt else "b" if i in base else ""
            if cls:
                if one: lab = str(one)
                elif brief: lab = "".join(str(d) for d in c if d not in lost) + ("<s>&middot;</s>" if lost else "")
                elif len(c) <= 4: lab = strike(c)
                else: lab = "".join(str(d) for d in c if d not in lost) + "<s>&middot;&middot;&middot;</s>"
                out[key(i)] = (cls, lab)
            elif lost: out[key(i)] = ("x", "".join(map(str, lost)))
            elif one and one in self.c[i]: out[key(i)] = ("d", str(one))
            elif any(i in unit(u) for u in around): out[key(i)] = ("d", "".join(map(str, c)) if len(c) <= 4 else "&middot;")
        tint = [(u.split()[0].replace("column", "col"), int(u.split()[1]) - (u[0] == "b")) for u in wash]
        return dict(cap=plain(cap), cells=out, tint=tint, geo=list(geo))


KEY = {"Amber": "b", "Amber and blue": "b a", "Ringed": "p", "Red": "k"}


def key(cap):
    """A caption that names its colours, "Amber: these. Red: those.", as a list with
       a sample of each. The word is still there for whoever can't see the sample."""
    bits = re.split(r"(Amber and blue|Amber|Ringed|Red): ", cap)
    if len(bits) < 3: return cap
    out = []
    for word, text in zip(bits[1::2], bits[2::2]):
        out.append('<span class="ck">%s<span><span class="sr-only">%s: </span>%s</span></span>'
                   % ("".join('<i class="swatch %s"></i>' % k for k in KEY[word].split()), word,
                      text[0].upper() + text[1:].strip()))
    return "".join(out)


def figure(picture, cap, solo=None):
    """The board, the line that says what the colours are, and the button that
       turns it over."""
    cap = key(cap.replace("'", "&rsquo;"))
    bare = ("Every place the %d can still go, the way the News+ highlight shows it." % solo) if solo else "The board as you&rsquo;d meet it in a game. Can you see it?"
    return f'''<figure class="fig mat" data-state="shown">
      {picture}
      <div class="figfoot">
        <p class="only"><span class="pat">{cap}</span><span class="raw">{bare}</span></p>
        <button class="reveal" type="button" data-other="Show the pattern">Hide it and try</button>
      </div>
    </figure>'''
