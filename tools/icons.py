"""The app's icon: every size of it, and the drawing they come from.

Run from this directory:  python3 icons.py

The mark is one box of a print, the picture a finished puzzle makes: nine shapes in
nine inks, a rounded square for a digit that was printed and a drop for one of yours.
It is a real one, the middle box of SUDOKU_BANK[6] solved simplest move first, as
hero.js does it. A box has each digit once, so it has each ink once, and the amber is
in the middle.

It is described once, in MARK, and written out as icon.svg as well as drawn, so the
two can't come apart. The pictures are drawn eight times
the size and brought down, which is easier than getting PIL to draw a soft edge.

Writes to ../assets/icons/. Run it only when the mark changes; the files are
committed, because the site has no build step. The bar at the top of each page
shows icon.svg itself.
"""

from PIL import Image, ImageDraw

# The dark board's mat in site.css, and the Challenging inks by night in prints.js, by
# digit. files.test.js looks that these are still those.
GROUND = "#1B2A50"
INK = ["", "#D9E8F2", "#7FB6DE", "#3C9F8B", "#A48CDD", "#EDB6A4", "#DD6A50", "#EAC05A", "#5890E2", "#ABD6AE"]
SIDE, TURN = 60, 18                       # the tile, and how round its corners are

# The digit in each square, and who filled it: None is printed, and a number is the
# corner the drop points to, from top left the way a clock goes. As in prints.js.
MARK = [(9, 1), (4, 2), (2, None),
        (6, 2), (7, 2), (5, None),
        (8, None), (3, 3), (1, 0)]
STEP = SIDE / 41.2                        # a tenth of a square, in the tile's own units


def shapes():
    """Each shape as x, y, width, its four corners and its colour, in the 60."""
    for k, (digit, point) in enumerate(MARK):
        x, y = (SIDE / 2 + (v * 10 - 15 + 0.4) * STEP for v in (k % 3, k // 3))
        turn = [3] * 4 if point is None else [1.6 if c == point else 4.6 for c in range(4)]
        yield x, y, 9.2 * STEP, [r * STEP for r in turn], INK[digit]


SS = 8                                    # how much larger it is drawn


def draw(size, *, scale=1.0, bleed=False):
    """One icon. `scale` is how large the mark is on its tile, and `bleed` fills the
    whole picture with the ground instead of turning its corners, which is what
    anything that cuts the icon to a shape of its own wants."""
    big = size * SS
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bleed:
        d.rectangle([0, 0, big, big], fill=GROUND)
    else:
        d.rounded_rectangle([0, 0, big - 1, big - 1], radius=big * TURN / SIDE, fill=GROUND)
    k = big / SIDE * scale
    at = lambda v: big / 2 + (v - SIDE / 2) * k
    for x, y, w, turn, fill in shapes():
        l, t, r, b = at(x), at(y), at(x + w), at(y + w)
        # The square less its corners, then a round of each corner's own size.
        tl, tr, br, bl = (v * k for v in turn)
        d.polygon([(l + tl, t), (r - tr, t), (r, t + tr), (r, b - br), (r - br, b), (l + bl, b), (l, b - bl), (l, t + tl)], fill=fill)
        for cx, cy, v in ((l + tl, t + tl, tl), (r - tr, t + tr, tr), (r - br, b - br, br), (l + bl, b - bl, bl)):
            d.ellipse([cx - v, cy - v, cx + v, cy + v], fill=fill)
    return img.resize((size, size), Image.LANCZOS)


def svg():
    n = lambda v: ("%.2f" % v).rstrip("0").rstrip(".")
    out = ""
    for x, y, w, (tl, tr, br, bl), fill in shapes():
        arc = lambda v, dx, dy: "a%s %s 0 0 1 %s %s" % (n(v), n(v), n(dx), n(dy))
        out += '<path fill="%s" d="M%s %sH%s%sV%s%sH%s%sV%s%sz"/>' % (
            fill, n(x + tl), n(y), n(x + w - tr), arc(tr, tr, tr), n(y + w - br), arc(br, -br, br),
            n(x + bl), arc(bl, -bl, -bl), n(y + tl), arc(tl, tl, -tl))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">'
            '<rect width="%d" height="%d" rx="%d" fill="%s"/>%s</svg>\n'
            % (SIDE, SIDE, SIDE, SIDE, TURN, GROUND, out))


def save(img, name):
    img.save("../assets/icons/" + name, optimize=True)
    print("wrote", name)


if __name__ == "__main__":
    with open("../assets/icons/icon.svg", "w") as f:
        f.write(svg())
    print("wrote icon.svg")

    for size in (192, 512):
        save(draw(size), f"icon-{size}.png")

    # A launcher may cut these to a circle four fifths across. The mark's own corners
    # are 28.3 out from the middle of 60, so at this size they are 23.7 of the 24 there are.
    for size in (192, 512):
        save(draw(size, scale=0.84, bleed=True), f"icon-maskable-{size}.png")

    # iOS turns the corners itself, and paints anything clear in black.
    save(draw(180, scale=0.98, bleed=True).convert("RGB"), "apple-touch-icon.png")

    # In a tab it is 16 pixels as often as 32, so the mark is as large as it will go.
    save(draw(32, scale=1.12), "favicon-32.png")
