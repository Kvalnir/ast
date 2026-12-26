# The little 9x9 figure, shared by the generators.
#
# The cheat sheets draw one per card, the galleries nine per pattern, and the
# lessons the pictures beside their tips. One renderer, so the pages can't drift
# into dialects of the same picture, and .mini / .geo3 in site.css style them all.
# lines() is shared wider still: board.py's full-size figures draw their overlay
# through it too, so a swordfish is coloured the same way at every size.
#
# A spec is a dict:
#   cap    the caption, also the figure's accessible name
#   cells  {"<row>-<col>": (class, label)} — see the key in cheatsheet.py
#   tint   ("box"|"row"|"col", n), a list of them, or None: what to shade
#   geo    [seg(...), ...] connecting lines, or absent for none


import html
import math
import re


def seg(a, b, cls="lead"):
    """Cell centres, in the 0..9 units the overlay's viewBox uses."""
    (r1, c1), (r2, c2) = (int(x) for x in a.split("-")), (int(x) for x in b.split("-"))
    return (c1 - 0.5, r1 - 0.5, c2 - 0.5, r2 - 0.5, cls)


def trim(sg, by=.36):
    """A connector pulled back from both its ends, so it runs up to a square's
       marks instead of through them. For the XY-Wing, which is three squares
       and six marks, every one of them part of the argument."""
    x1, y1, x2, y2, cls = sg
    n = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** .5
    dx, dy = (x2 - x1) / n * by, (y2 - y1) / n * by
    return (x1 + dx, y1 + dy, x2 - dx, y2 - dy, cls)


def plain(s):
    """A caption as an accessible name: no tags, no entities, safe in quotes."""
    return html.escape(html.unescape(re.sub(r"<[^>]*>", "", s)), quote=True)


def boxof(r, c):
    return (r - 1) // 3 * 3 + (c - 1) // 3


# Colouring the overlay. Six inks, --link-0 to --link-5 in site.css, and the
# same rule core.js draws the trainer and check boards with — change one and
# change the other.
#
# Every solid segment is a pair, or a strong link: it gets its own colour, in
# drawing order, so an X-Wing's two rows and a swordfish's three columns can be
# told apart at a glance. A dotted segment is a crossing line, and a crossing
# line joins two pairs — so it is drawn in two halves, each in the colour of the
# pair it leaves from, meeting in the middle. A dotted segment touching only
# one solid takes that colour whole; one touching none takes the first ink.
#
# Four segments that are the sides of a rectangle are one frame round the outside
# of its corner squares, in the first ink: an X-Wing, a unique rectangle.
#
# A segment marked "plain" is grey whatever it is: for the colouring lesson, where
# the squares are coloured and a coloured line would be a third thing to read.
PALETTE = 6


def colours(geo):
    """For each segment, (ink at its first end, ink at its second end)."""
    solid = [k for k, s in enumerate(geo) if s[4] != "cross"]
    own = {k: n % PALETTE for n, k in enumerate(solid)}
    at = {}
    for k in solid:
        x1, y1, x2, y2, _ = geo[k]
        at.setdefault((x1, y1), own[k])
        at.setdefault((x2, y2), own[k])
    out = []
    for k, (x1, y1, x2, y2, _) in enumerate(geo):
        if k in own:
            out.append((own[k], own[k]))
            continue
        a, b = at.get((x1, y1)), at.get((x2, y2))
        if a is None and b is None:
            a = b = 0
        out.append((a if a is not None else b, b if b is not None else a))
    return out


def rectangle(geo):
    """The rectangle these four are the sides of, as (x1, y1, x2, y2), or None."""
    if len(geo) != 4 or any(s[4] == "plain" for s in geo): return None
    ends = [(s[k], s[k + 1]) for s in geo for k in (0, 2)]
    xs, ys = sorted({x for x, _ in ends}), sorted({y for _, y in ends})
    if len(xs) != 2 or len(ys) != 2 or any(ends.count(e) != 2 for e in ends): return None
    if any((s[0] == s[2]) == (s[1] == s[3]) for s in geo): return None
    return xs[0], ys[0], xs[1], ys[1]


def beat(n):
    """How many beats apart n lines start. A long chain runs its beats closer
    together, so it takes no longer than a short one."""
    return min(5.0, 30.0 / max(1, n))


def lines(geo):
    """The <line> elements for a geo list, coloured and split as above, or the
    one <rect> when they make a rectangle.

    And timed: --i is the beat a line starts on when the figure is drawn in
    front of you, in the order the list is in. pathLength makes one dash the whole of a solid line, which is what site.css draws it with
    (see core.js, which does both of these for the live boards)."""
    box = rectangle(geo)
    if box:
        x1, y1, x2, y2 = box
        return ('<rect class="frame" pathLength="1" x="%.3f" y="%.3f" width="%.2f" height="%.2f" rx=".3"/>'
                % (x1 - .535, y1 - .535, x2 - x1 + 1.07, y2 - y1 + 1.07))
    out = []
    per = beat(len(geo))
    def line(cls, ink, x1, y1, x2, y2):
        out.append('<line class="%s c%d" style="--i:%g"%s x1="%.2f" y1="%.2f" x2="%.2f" y2="%.2f"/>'
                   % (cls, ink, tenth(k * per), '' if cls == "cross" else ' pathLength="1"', x1, y1, x2, y2))
    for k, ((x1, y1, x2, y2, cls), (a, b)) in enumerate(zip(geo, colours(geo))):
        if a == b:
            line(cls, a, x1, y1, x2, y2)
        else:
            # Both halves start at their own end, so the dots start at each
            # pair and meet in the middle rather than running through it.
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            line(cls, a, x1, y1, mx, my)
            line(cls, b, x2, y2, mx, my)
    return "".join(out)


def tenth(x):
    """To one place, a half going up as Math.round has it: Python's own goes to the even
       one, and fresh.js has to write the same figure."""
    return math.floor(x * 10 + .5) / 10


def stack(label, across):
    """A label with more marks in it than go across, over two lines."""
    out, k = [], 0
    for bit in re.findall(r"<s>.*?</s>|<[^>]*>|&#?\w+;|.", label):
        if bit.startswith("<span"): k = 0      # cold and warm are two labels, one shown at a time
        elif bit.startswith("<s>") or not bit.startswith("<"):
            if k and not k % across: out.append("<br>")
            k += 1
        out.append(bit)
    return "".join(out)


def mini(t, timed=False):
    """The figure. `timed` is for one whose answer is shown by a press: each
    square with something struck in it carries its beat, which starts when the
    last line is nearly drawn (the lines start on beat 6, --lead in site.css)."""
    geo = t.get("geo") or []
    struck = sorted(tuple(int(x) for x in k.split("-")) for k, (cls, label) in t["cells"].items()
                    if set(cls.split()) & {"x", "xk"} or "<s>" in label)
    start, gap = (6 + len(geo) * beat(len(geo)) + 4) if geo else 6, min(3.0, 18.0 / max(1, len(struck)))
    due = {rc: tenth(start + k * gap) for k, rc in enumerate(struck)} if timed else {}
    # The longest line of marks, in characters, and how many lines: the stylesheet
    # sizes the type to the two. Four marks or more stand in two lines, since four
    # across came to 6px and six to under 4. A label with two faces, cold and warm, is
    # as long as the longer of them, and one inside a ring has a quarter less room.
    long = lambda s: len(html.unescape(re.sub(r"<[^>]*>", "", re.sub("(&middot;)+", ".", s))))
    most = max([long(f) for _, s in t["cells"].values() for f in s.split('<span class="warm">')] or [0])
    # Three do too when some of them go, as a red tile is wider than its digit, or
    # inside a ring.
    ringed = lambda cls: bool(set(cls.split()) & {"r", "f"})
    tight = any(long(f) == 3 and ("<s>" in f or ringed(cls)) for cls, s in t["cells"].values() for f in s.split('<span class="warm">'))
    across = 3 if most > 4 else 2 if most == 4 or tight else most
    # One dot on its tile (Board.small, brief) is no wider than a digit.
    tiles = lambda f: f.count("<s>") - f.count("<s>&middot;</s>")
    size, tall = 1, 1
    for cls, s in t["cells"].values():
        for f in s.split('<span class="warm">'):
            size = max(size, min(long(f), across) * (1.3 if ringed(cls) else 1) + .17 * min(across, tiles(f)))
            if long(f) > across: tall = 2
    # A label is wrapped: .mini .lab is what lifts it over a line and off its tile.
    lab = lambda s: '<span class="lab">%s</span>' % stack(s, across) if s else ""
    # The overlay is a sibling of the grid inside .miniwrap, not a child of it:
    # .mini has overflow:hidden so its squares stay inside the rounded corners,
    # which would clip a frame round the edge of the board too.
    tints = [t["tint"]] if isinstance(t.get("tint"), tuple) else t.get("tint") or []
    out = ['<div class="miniwrap">']
    out.append('<div class="mini" style="--n:%.3g%s" role="img" aria-label="%s">' % (size, ";--l:%g" % tall if tall > 1 else "", plain(t["cap"])))
    for r in range(1, 10):
        for c in range(1, 10):
            cls = []
            if any({"box": boxof(r, c), "row": r, "col": c}[kind] == n for kind, n in tints): cls.append("tint")
            hit = t["cells"].get("%d-%d" % (r, c))
            if hit: cls.append(hit[0])
            at = ' style="--i:%g"' % due[r, c] if (r, c) in due else ""
            out.append('<i%s%s>%s</i>' % (' class="%s"' % " ".join(cls) if cls else "", at, lab(hit[1]) if hit else ""))
    out.append("</div>")
    if t.get("geo"):
        out.append('<svg class="geo3" viewBox="0 0 9 9" preserveAspectRatio="none" aria-hidden="true">')
        out.append(lines(t["geo"]))
        out.append("</svg>")
    out.append("</div>")
    return "".join(out)
