# The signs and the icons: every small drawing on the site that isn't a board.
#
# A SIGN is one pattern, drawn as it falls on a board: a piece of a real one, with the
# boxes it is in and its squares where they were. A tidy shape is easier to draw and
# teaches the wrong thing, as an XY-Wing on a board is one long arm and one short and is
# never a V. It stands beside the pattern's name everywhere the name is, so the two are
# learned together. There are two ways to draw one: far(), for a pattern that is where a
# digit's spots are, and near(), one box close up, for one that is what is in the squares.
#
# Each is on a 60-unit field and in a few colours, given by class and not by value, so one
# drawing works on white, on the dark and on a mat: .fq is a box, .lb the lines in it, .fs and
# .ls the pattern (the amber, which means that here as everywhere), .lk what holds it together,
# .lh what goes and what is only there, .fb the ground showing through, .fw a square with
# more in it than the pattern, and .li what is written on the amber, which is dark day and
# night. .lm is marks, which are left out where the sign is no taller than two lines of
# words: they come to a pixel there. site.css says what each is where.
#
# An ICON is something you do. 24 units, 2.2 strokes, round ends, one solid part
# each. They are masks in assets/css/marks.css, so an icon is
#
#     <i class="ic ic-undo"></i>
#
# in any page or script, in whatever colour the words beside it are.
#
# Corners are turned, about a third of the shape's own height, and lines have
# round ends. A new one has to hold up at 20 pixels, on the squares and the amber alone.
#
# Run:  python3 signs.py     (writes ../assets/js/signs.js and ../assets/css/marks.css)

import json
import math
import re
from urllib.parse import quote

GAP, PAD = 2.6, .8              # between two boxes, and round the squares in one


def n(v):
    s = ("%.2f" % v).rstrip("0").rstrip(".")
    return re.sub(r"^(-?)0\.", r"\1.", "0" if s == "-0" else s)


def rect(cls, x, y, w, h=None, r=None, line=0):
    """A tile, or with `line` a ring of that thickness just inside the same edge."""
    h = h or w
    r = min(w, h) * .33 if r is None else r
    return '<rect class="%s" x="%s" y="%s" width="%s" height="%s" rx="%s"%s/>' % (
        cls, n(x + line / 2), n(y + line / 2), n(w - line), n(h - line), n(r - line / 2),
        ' stroke-width="%s"' % n(line) if line else "")


def path(cls, d, w):
    return '<path class="%s" d="%s" stroke-width="%s"/>' % (cls, d, n(w)) if d else ""


class Field:
    """So many boxes down and across, as large as they go. A square is its row and its
       column in them as one number: 24 is row 2, column 4, counted from nought."""

    def __init__(self, down, across):
        most = max(down, across)
        self.s = (60 - GAP * (most - 1) - 2 * PAD * most) / (3 * most)
        self.box = 3 * self.s + 2 * PAD
        self.down, self.across = down, across
        self.w, self.h = (k * self.box + GAP * (k - 1) for k in (across, down))
        self.x, self.y = (60 - self.w) / 2, (60 - self.h) / 2

    def at(self, q):
        return tuple(o + k // 3 * (self.box + GAP) + PAD + k % 3 * self.s
                     for o, k in ((self.x, q % 10), (self.y, q // 10)))

    def mid(self, q):
        return tuple(v + self.s / 2 for v in self.at(q))

    def ground(self, w):
        """The boxes, and the lines in them, which are the ground's own colour and so can
           run straight across the gaps."""
        step = self.box + GAP
        return "".join(rect("fq", self.x + c * step, self.y + r * step, self.box, r=self.box * .21)
                       for r in range(self.down) for c in range(self.across)) + path("lb", "".join(
            ["M%s %sv%s" % (n(self.at(c)[0]), n(self.y), n(self.h)) for c in range(3 * self.across) if c % 3] +
            ["M%s %sh%s" % (n(self.x), n(self.at(r * 10)[1]), n(self.w)) for r in range(3 * self.down) if r % 3]), w)


def pairs(said):
    return [tuple(map(int, p.split("-"))) for p in said.split()]


def far(down, across, spots, links="", sees="", goes=(), odd=(), small=(), ring=None):
    """The squares from far enough off to see the boxes. `links` are the two spots of a row,
       column or box, `sees` two squares that only see each other, `odd` the spots that are one
       too many or the other colour, `small` the ones that only join the rest up, and `ring` the
       first and last square of what the spots are kept to."""
    f = Field(down, across)
    s = f.s
    hatch, dots = "", ""
    for q in goes:
        x, y = f.at(q)
        a, m, z = s * .2, s * .5, s * .8
        hatch += "".join("M%s %sL%s %s" % tuple(map(n, (x + p, y + r, x + r, y + p))) for p, r in ((a, m), (a, z), (m, z)))
    for a, z in pairs(sees):
        (x, y), (x2, y2) = f.mid(a), f.mid(z)
        far_off = math.hypot(x2 - x, y2 - y)
        many = max(1, round((far_off - s) / 3.9))
        for k in range(many):
            t = (s * .5 + (far_off - s) * (k + .5) / many) / far_off
            dots += "M%s %sh0" % (n(x + (x2 - x) * t), n(y + (y2 - y) * t))
    out = f.ground(.8) + path("lh", hatch, 1.3) + path("lk", "".join(
        "M%s %sL%s %s" % tuple(map(n, f.mid(a) + f.mid(z))) for a, z in pairs(links)), 3.2) + path("lk", dots, 2.3)
    if ring:
        (x, y), (x2, y2) = map(f.at, ring)
        w, h = x2 + s - x, y2 + s - y
        out += rect("lk", x - 1.1, y - 1.1, w + 2.2, h + 2.2, min(w, h) * .24 + 2.6, 2.5)
    for q in spots:
        x, y = f.at(q)
        if q in small:
            out += rect("fs", x + s * .16, y + s * .16, s * .68, r=s * .34)
        elif q in odd:
            out += rect("fb", x + .1, y + .1, s - .2) + rect("ls", x + .1, y + .1, s - .2, line=s * .25)
        else:
            out += rect("fs", x + .1, y + .1, s - .2)
    return out


# The digits as lines, about 4 wide and 6 high, each from its own middle.
DIGIT = dict(zip("123456789", (
    "m-1.3-1.9l1.7-1.1v6", "m-1.8-1.4c.1-2.2 3.6-2.1 3.6 0c0 1.6-2.6 2.9-3.7 4.4h3.9",
    "m-1.7-3h3.3l-2 2.2c2.9-.1 3 3.8.3 3.8c-.9 0-1.5-.4-1.8-1", "m.9 3v-6l-3 4.4h4.2",
    "m1.6-3h-2.9l-.3 2.6c1.8-.9 3.5-.1 3.5 1.5c0 2.2-2.8 2.5-3.8 1.1",
    "m1-3l-2.6 3.1m3.5 1a1.9 1.9 0 1 1-3.8 0a1.9 1.9 0 1 1 3.8 0", "m-1.9-3h3.8l-2.5 6",
    "m1.5-1.6a1.5 1.4 0 1 1-3 0a1.5 1.4 0 1 1 3 0m.4 2.9a1.9 1.7 0 1 1-3.8 0a1.9 1.7 0 1 1 3.8 0",
    "m-1 3l2.6-3.1m-3.5-1a1.9 1.9 0 1 1 3.8 0a1.9 1.9 0 1 1-3.8 0")))


def digit(d, x, y, k):
    """One digit as part of a path, k times its size."""
    out = "M%s %s" % (n(x), n(y))
    for cmd, args in re.findall(r"([a-z])([^a-z]*)", DIGIT[d]):
        nums = [float(v) for v in re.findall(r"-?(?:\d+\.\d+|\.\d+|\d+)", args)]
        out += cmd + "".join((" " if i else "") + (n(v) if cmd == "a" and i in (2, 3, 4) else n(v * k))
                             for i, v in enumerate(nums)).replace(" -", "-")
    return out


def near(box, at, show):
    """One box close up: nine squares, each a digit or its marks in brackets. The pattern is
       the squares in `at` and the digits in `show`. If there is nothing else in the squares they
       are amber, and if there is, in any of them, the digits are."""
    f = Field(1, 1)
    s = f.s
    tiles, chips, quiet, big, ink, one = "", "", "", "", "", ""
    box = box.split()
    bare = all(set(box[q // 10 * 3 + q % 10].strip("()")) <= set(show) for q in at)
    for i, said in enumerate(box):
        q = i // 3 * 10 + i % 3
        x, y = f.at(q)
        mx, my = f.mid(q)
        marks = said.strip("()")
        if marks == said:
            big += digit(said, mx, my, 1.55)
            continue
        on = q in at
        if on:
            tiles += rect("fs" if bare else "fw", x + .8, y + .8, s - 1.6, r=5.2)
        if on and len(marks) == 1:
            one += digit(marks, mx, my, 1.55)
            continue
        for d in marks:
            k = int(d) - 1
            step = s * (.295 if on and not bare else .285 if on else .27)
            dx, dy = mx + step * (k % 3 - 1), my + step * (k // 3 - 1)
            if on and d in show:
                chips += "" if bare else rect("fs", dx - 2.7, dy - 2.75, 5.4, 5.5, 1.9)
                ink += digit(d, dx, dy, .7 if bare else .62)
            else:
                quiet += digit(d, dx, dy, .6)
    return (f.ground(1.2) + tiles + path("lh lm", quiet, .85) + path("lh", big, 1.9) + chips +
            path("li lm", ink, 1.1) + path("li", one, 1.9))


# Every one is a position from a real puzzle, turned or with a box nobody is in left out:
# the lesson's own where it is small enough, and if not one the engine found.
SIGNS = {
    # The two singles have no lesson, but the coach names them all the time.
    "naked_single": near("1 (456) 3 (6) (569) (569) 2 8 7", [10], "6"),
    "hidden_single": near("(268) (26) (28) 1 7 4 (289) 5 (2389)", [22], "3"),
    # Ringed: what the spots are kept to, which is all that tells these two apart.
    "pointing": far(1, 2, [13, 14], goes=[10, 11], ring=(3, 25)),
    "claiming": far(1, 2, [13, 14], goes=[4, 23], ring=(10, 15)),
    "naked_pair": near("(57) (139) (1579) 8 2 6 (457) (34) (57)", [0, 22], "57"),
    "naked_triple": near("(78) 2 (678) 3 (58) 4 1 9 (678)", [0, 2, 22], "678"),
    "hidden_pair": near("(12457) (125) (1247) (123467) (12) 9 8 (25) (23467)", [10, 22], "36"),
    "hidden_triple": near("(578) 3 6 (259) (59) (129) (2478) (48) (12)", [0, 20, 21], "478"),
    "xwing": far(2, 2, [10, 14, 30, 34], "10-14 30-34", goes=[20, 50, 54]),
    "swordfish": far(2, 2, [1, 5, 21, 23, 25, 31, 33], "1-5 21-25 31-33", goes=[51, 55]),
    # Stood on its base, as towers are.
    "skyscraper": far(2, 2, [50, 54, 10, 24], "50-10 54-24 50-54", goes=[21]),
    "xy_wing": far(1, 2, [4, 0, 25], "4-0 4-25", goes=[21]),
    # The four that are a size up. A quad is a corner of one box, so it is told from the
    # triple by its four squares; the jellyfish has a line more than the swordfish.
    "naked_quad": near("(1345) (58) (578) (1359) (15) 2 (1679) (17) (146)", [1, 2, 11, 21], "1578"),
    "hidden_quad": near("(589) 7 (568) (368) (1248) (1268) (689) (1478) (1678)", [11, 12, 21, 22], "1247"),
    "xyz_wing": far(1, 2, [23, 14, 20], "23-14 23-20", goes=[24, 25]),
    "jellyfish": far(2, 2, [0, 1, 13, 14, 30, 34, 51, 53], "0-1 13-14 30-34 51-53", goes=[21]),
    "unique_rect": far(1, 2, [1, 4, 21, 24], "1-4 21-24 1-21 4-24", odd=[21]),
    "bug": near("(89) (289) (67) 3 (67) 4 1 (28) 5", [1], "289"),
    "finned": far(2, 2, [11, 13, 41, 43, 45], "11-13 41-43", odd=[45], goes=[53]),
    "kite": far(2, 2, [4, 1, 20, 50], "1-4 20-50", "1-20", goes=[54]),
    "empty_rect": far(2, 2, [35, 45, 53, 54, 52, 2], "2-52", goes=[5]),
    "colouring": far(2, 2, [0, 12, 32, 34, 54], "0-12 12-32 32-34 34-54", odd=[12, 34], goes=[24]),
    "w_wing": far(2, 2, [12, 15, 35, 31], "15-35", "12-15 35-31", goes=[1], small=[15, 35]),
    "xy_chain": far(2, 2, [5, 0, 30, 34], "5-0 0-30 30-34", goes=[14, 35, 45]),
    "aic": far(2, 2, [2, 3, 23, 25, 55, 43], "2-3 23-25 55-43", "3-23 25-55", goes=[42]),
}

ICONS = {
    "undo": (
        '<path d="M9 8.5h6a4.9 4.9 0 0 1 0 9.8H8"/>'
        '<path d="M9 5.2v6.6L4.3 8.5z" fill="#000" stroke="#000" stroke-width="2"/>'),
    "erase": (
        '<path d="M5 21.5h14"/>'
        '<g transform="rotate(-45 12 10)"><rect x="4.2" y="5.8" width="15.6" height="8.6" rx="3"/><path d="M7.2 5.8H12v8.6H7.2a3 3 0 0 1-3-3V8.8a3 3 0 0 1 3-3z" fill="#000"/></g>'),
    "highlight": (
        '<path fill="#000" stroke="none" fill-rule="evenodd" d="M8.7 2.5h6.6a6.2 6.2 0 0 1 6.2 6.2v6.6a6.2 6.2 0 0 1-6.2 6.2H8.7a6.2 6.2 0 0 1-6.2-6.2V8.7a6.2 6.2 0 0 1 6.2-6.2z"/>'),
    "crossoff": (
        '<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="5"/><path d="M3 21 21 3"/>'),
    "write": (
        '<g transform="rotate(-45 12 12)"><path d="M2.6 12 8 8.2h9.8a2.6 2.6 0 0 1 2.6 2.6v2.4a2.6 2.6 0 0 1-2.6 2.6H8z"/>'
        '<path d="M2.6 12 8 8.2v7.6z" fill="#000"/></g>'),
    "autofill": (
        '<circle cx="5" cy="5" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="5" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="19" cy="5" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="5" cy="12" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="12" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="19" cy="12" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="5" cy="19" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="19" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="19" cy="19" r="2.3" fill="#000" stroke="none"/>'),
    "autoclear": (
        '<rect x="8.4" y="8.4" width="7.2" height="7.2" rx="2.6" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="1.8" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="5.2" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="18.8" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="22.2" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="1.8" cy="12" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="5.2" cy="12" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="18.8" cy="12" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="22.2" cy="12" r="1.15" fill="#000" stroke="none"/>'),
    "pause": (
        '<rect x="5.6" y="4" width="4.8" height="16" rx="2.4" fill="#000" stroke="none"/>'
        '<rect x="13.6" y="4" width="4.8" height="16" rx="2.4" fill="#000" stroke="none"/>'),
    "play": (
        '<path d="M8 6.2 17.6 12 8 17.8z" fill="#000" stroke="#000" stroke-width="4"/>'),
    "newgame": (
        '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5.2"/><path d="M12 4v16M4 12h16"/>'
        '<path d="M12 12h8.4v3.2a5.2 5.2 0 0 1-5.2 5.2H12z" fill="#000"/>'),
    "share": (
        '<path d="M5 11.5v5.8a3.5 3.5 0 0 0 3.5 3.5h7a3.5 3.5 0 0 0 3.5-3.5v-5.8M12 15V7"/>'
        '<path d="M12 3.4l3.4 4H8.6z" fill="#000" stroke="#000" stroke-width="2"/>'),
    "shot": (
        '<path d="M3 8V7a4 4 0 0 1 4-4h1M16 3h1a4 4 0 0 1 4 4v1M21 16v1a4 4 0 0 1-4 4h-1M8 21H7a4 4 0 0 1-4-4v-1"/>'
        '<rect x="7.8" y="7.8" width="8.4" height="8.4" rx="2.9" fill="#000" stroke="none"/>'),
    "typein": (
        '<rect x="2.2" y="5" width="19.6" height="14" rx="4.6"/>'
        '<circle cx="7" cy="10" r="1.4" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="10" r="1.4" fill="#000" stroke="none"/>'
        '<circle cx="17" cy="10" r="1.4" fill="#000" stroke="none"/><path d="M8.6 14.7h6.8"/>'),
    "settings": (
        '<path d="M3 7.2h18M3 16.8h18"/><circle cx="15.4" cy="7.2" r="3.7" fill="#000" stroke="none"/>'
        '<circle cx="8.6" cy="16.8" r="3.7" fill="#000" stroke="none"/>'),
    "day": (
        '<circle cx="12" cy="12" r="4.4" fill="#000" stroke="none"/>'
        '<path d="M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22"/>'),
    "night": (
        '<path d="M13 4a8.3 8.3 0 1 0 7 11.6A8 8 0 0 1 13 4z" fill="#000" stroke="#000" stroke-width="2"/>'),
    "learn": (
        '<path d="M12 6C9.5 4.3 6.5 4 3 4.4v14.2c3.5-.4 6.5-.1 9 1.6 2.5-1.7 5.5-2 9-1.6V4.4C17.5 4 14.5 4.3 12 6z"/>'
        '<path d="M12 6c2.5-1.7 5.5-2 9-1.6v14.2c-3.5-.4-6.5-.1-9 1.6z" fill="#000"/>'),
    "practise": (
        '<circle cx="12" cy="12" r="9"/>'
        '<rect x="8.3" y="8.3" width="7.4" height="7.4" rx="2.6" fill="#000" stroke="none"/>'),
    "board": (
        '<rect x="2.4" y="2.4" width="8.8" height="8.8" rx="3" fill="#000" stroke="none"/>'
        '<path d="M17.2 2.4a4.4 4.4 0 1 1 0 8.8h-3.7a.7.7 0 0 1-.7-.7V6.8a4.4 4.4 0 0 1 4.4-4.4zM17.2 21.6a4.4 4.4 0 1 0 0-8.8h-3.7a.7.7 0 0 0-.7.7v3.7a4.4 4.4 0 0 0 4.4 4.4z" fill="#000" stroke="none"/>'
        '<rect x="3.4" y="13.8" width="6.8" height="6.8" rx="2.3"/>'),
    "check": (
        '<circle cx="10" cy="10" r="7.2"/><path d="m16 16 5 5" stroke-width="3.2"/>'
        '<rect x="7.2" y="7.2" width="5.6" height="5.6" rx="2" fill="#000" stroke="none"/>'),
    "system": (
        '<circle cx="12" cy="12" r="8.4"/><path d="M12 3.6a8.4 8.4 0 0 1 0 16.8z" fill="#000" stroke="none"/>'),
    "settled": (
        '<mask id="a"><path fill="#fff" stroke="none" d="M0 0h24v24H0z"/><path d="m7 12.6 3.6 3.5L17 8.6" stroke="#000" stroke-width="2.8"/></mask>'
        '<rect x="1.8" y="1.8" width="20.4" height="20.4" rx="6.8" fill="#000" stroke="none" mask="url(#a)"/>'),
    "fails": (
        '<rect x="3.1" y="3.1" width="17.8" height="17.8" rx="5.8" stroke="#000" stroke-width="2.6"/>'
        '<path d="m8.6 8.6 6.8 6.8m0-6.8-6.8 6.8" stroke="#000" stroke-width="2.8"/>'),
    "yours": (
        '<rect x="3.1" y="3.1" width="17.8" height="17.8" rx="5.8" stroke="#000" stroke-width="2.6" stroke-dasharray="2.6 5.03"/>'
        '<rect x="8.6" y="8.6" width="6.8" height="6.8" rx="2.4" fill="#000" stroke="none"/>'),
}

# What a page calls a pattern, where that isn't the engine's name with a hyphen in it.
AKA = {"x-wing": "xwing", "unique-rectangle": "unique_rect", "finned-fish": "finned", "empty-rectangle": "empty_rect"}


def key(page_id):
    return AKA.get(page_id, page_id.replace("-", "_"))


# The ones that are one row of boxes, and so half as tall as the rest.
LOW = {"pointing", "claiming", "xy_wing", "xyz_wing", "unique_rect"}


def sign(page_id, cls=""):
    """One sign, as the page's own id for the pattern names it. The page carries
       the drawing once, in sheet(), however many times it shows it."""
    if key(page_id) in LOW: cls = (cls + " low").strip()
    return '<svg class="sign%s" viewBox="0 0 60 60" aria-hidden="true"><use href="#sg-%s"/></svg>' % (
        " " + cls if cls else "", key(page_id))


def sheet(page_ids):
    """The drawings a page's signs point to, out of sight."""
    return '<svg width="0" height="0" style="position:absolute" aria-hidden="true">%s</svg>' % "".join(
        '<symbol id="sg-%s" viewBox="0 0 60 60">%s</symbol>' % (k, SIGNS[k]) for k in dict.fromkeys(map(key, page_ids)))


def icon(name):
    assert name in ICONS, name
    return '<i class="ic ic-%s" aria-hidden="true"></i>' % name


JS = """/* signs.js: one drawing for each pattern. Written by tools/signs.py, which says
   how they are made; change it there. */
(function (root) {
  'use strict';
  const SIGN = %s;
  /* As markup, to go in beside a name. */
  const sign = id => (id in SIGN ? '<svg class="sign" viewBox="0 0 60 60" aria-hidden="true">' + SIGN[id] + '</svg>' : '');
  root.SudokuSigns = { sign };
})(typeof window !== 'undefined' ? window : globalThis);
"""

CSS = """/* The icons, as masks: the shape is here and the colour is the text's. Written by
   tools/signs.py; change them there. */
.ic{
  display:inline-block;flex:none;width:20px;height:20px;background:currentColor;
  -webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat;
}
@media (forced-colors:active){.ic{forced-color-adjust:none;background:CanvasText}}
%s
"""


def data(body):
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" '
           'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">%s</svg>' % body).replace('"', "'")
    return 'url("data:image/svg+xml,%s")' % quote(svg, safe=" '=/:;,.()-+!*$&?@~_")


def main():
    signs = "{\n%s\n  }" % ",\n".join("    %s: %s" % (k, json.dumps(v).replace('\\"', "'").replace('"', "`"))
                                     for k, v in SIGNS.items())
    open("../assets/js/signs.js", "w").write(JS % signs)
    open("../assets/css/marks.css", "w").write(CSS % "\n".join(".ic-%s{--ic:%s}" % (k, data(v)) for k, v in ICONS.items()))


if __name__ == "__main__":
    main()
