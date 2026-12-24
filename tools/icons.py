"""The app's icon: every size of it, and the drawing they come from.

Run from this directory:  python3 icons.py

The mark is a box of a board, seen as four bars that go round a filled square. Each
bar is two squares long, off-white ones along the rows and pale blue ones down the
columns, and the square they turn about is the amber one: the one you are looking
for. Everything has the corners the rest of the site has.

It is described once, in MARK, in a square 60 across, and written out as icon.svg
as well as drawn, so the two can't come apart. The pictures are drawn eight times
the size and brought down, which is easier than getting PIL to draw a soft edge.

Writes to ../assets/icons/. Run it only when the mark changes; the files are
committed, because the site has no build step. The bar at the top of each page
shows icon.svg itself.
"""

from PIL import Image, ImageDraw

# The dark board's: the lessons' mat at night in site.css, its ink, --b-sel and --amber.
GROUND, ACROSS, DOWN, AMBER = "#1B2A50", "#F1EEE6", "#93ABD8", "#DDB04A"
SIDE, TURN = 60, 18                       # the tile, and how round its corners are

# x, y, width, height, corner, colour
MARK = [
    (10, 10, 25.7, 12, 4.8, ACROSS),
    (24.3, 38, 25.7, 12, 4.8, ACROSS),
    (38, 10, 12, 25.7, 4.8, DOWN),
    (10, 24.3, 12, 25.7, 4.8, DOWN),
    (24.3, 24.3, 11.4, 11.4, 4, AMBER),
]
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
    for x, y, w, h, r, fill in MARK:
        d.rounded_rectangle([at(x), at(y), at(x + w) - 1, at(y + h) - 1], radius=r * k, fill=fill)
    return img.resize((size, size), Image.LANCZOS)


def svg():
    bar = '<rect x="%g" y="%g" width="%g" height="%g" rx="%g" fill="%s"/>'
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">'
            '<rect width="%d" height="%d" rx="%d" fill="%s"/>%s</svg>\n'
            % (SIDE, SIDE, SIDE, SIDE, TURN, GROUND, "".join(bar % m for m in MARK)))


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
    # are 26.3 out from the middle of 60, so at this size they are 23 of the 24 there are.
    for size in (192, 512):
        save(draw(size, scale=0.875, bleed=True), f"icon-maskable-{size}.png")

    # iOS turns the corners itself, and paints anything clear in black.
    save(draw(180, scale=0.98, bleed=True).convert("RGB"), "apple-touch-icon.png")

    # In a tab it is 16 pixels as often as 32, so the mark is as large as it will go.
    save(draw(32, scale=1.14), "favicon-32.png")
