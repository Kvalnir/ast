# The master tier's figures: one harvested position in, one mini spec out.
#
# For the gallery: the lesson and the cheat sheet draw the lesson's own board,
# through board.py. Nothing here is drawn by hand, because a hand-drawn chain
# figure is a chain nobody checked. Everything comes out of
# master-examples.json, which assets/js/master.js produced and verified against
# each puzzle's own solution (see tools/harvest-master.js).
#
# The class vocabulary is the cheat sheet's, extended by gallery.py:
#   b   pattern cell             (amber)
#   r   loose end, wing, or fin  (amber ring)
#   x   eliminated, whole cell   (red, struck) — single-digit figures
#   xk  eliminated, some marks   (red tint, <s> on what dies) — cell figures
#   f   the mark that breaks it  (red ring) — near misses only
#   p   a placed digit
#   d   another spot for the digit, or another cell's marks
#
# A figure is drawn one of three ways, and which one depends on how the technique
# is hunted rather than on what family it is in. The five single-digit ones get
# the digit's whole map, which is the view the News+ highlight gives you. A quad
# gets the whole of the row, column or box it is in, as a pair does in gallery.py. The
# rest get only the squares the argument runs through, because a chain is an
# argument about those squares and painting the other sixty around it is noise.

from mini import seg

SOLO = {"jellyfish", "finned", "kite", "empty_rect", "colouring"}
MAXLAB = 4
# In a hidden quad's, any square may hold one of the four, so none can be a dot.
QUAD = {"naked_quad": 4, "hidden_quad": 6}


def key(i):
    return "%d-%d" % (i // 9 + 1, i % 9 + 1)


def marks(cs, kill=(), fit=MAXLAB):
    """A cell's marks, with the dying ones struck. None if it will not fit."""
    ds = [int(x) for x in cs]
    if len(ds) > fit:
        return None
    return "".join(("<s>%d</s>" % d) if d in kill else str(d) for d in ds)


def dual(cold, warm):
    return '<span class="cold">%s</span><span class="warm">%s</span>' % (cold, warm)


def solo_cells(inst, ok):
    g, c = inst["g"], inst["c"]
    d = inst["soloDigit"] or (inst["digits"] or [0])[0]
    cells = {}
    for i in range(81):
        if g[i] != "0" and int(g[i]) == d:
            cells[key(i)] = ("p", str(d))
        elif g[i] == "0" and str(d) in c[i]:
            cells[key(i)] = ("d", str(d))
    for i in inst["cells"]:
        cells[key(i)] = ("b", str(d))
    for i in inst.get("roof") or []:
        cells[key(i)] = ("r", str(d))
    for i in inst.get("fins") or []:
        cells[key(i)] = ("r", str(d))
    if ok:
        for i, dd in inst["elims"]:
            cells[key(i)] = ("x", str(dd))
    elif inst.get("bad") is not None:
        cells[key(inst["bad"])] = ("f", str(d))
    return cells


def cell_figure(inst, ok):
    """Only the squares the argument runs through, with their marks."""
    g, c = inst["g"], inst["c"]
    cells = {}
    dead = {}
    if ok:
        for i, dd in inst["elims"]:
            dead.setdefault(i, set()).add(dd)
    for i in inst["cells"]:
        if g[i] != "0":
            cells[key(i)] = ("p", g[i])
            continue
        lab = marks(c[i])
        cells[key(i)] = ("b", lab if lab else "·")
    for i in inst.get("roof") or []:
        if key(i) in cells:
            cls, lab = cells[key(i)]
            cells[key(i)] = ("r", lab)
    if inst.get("pivot") is not None:
        cells[key(inst["pivot"])] = ("b", cells.get(key(inst["pivot"]), ("b", "·"))[1])
    for i, ds in dead.items():
        if g[i] != "0":
            continue
        lab = marks(c[i], ds)
        cells[key(i)] = ("xk", lab if lab else
                         dual("·", "".join("<s>%d</s>" % d for d in sorted(ds))))
    # What it would clear if it were real, plain: a figure with no such squares in
    # it would be a no before anyone had read it.
    for i in inst.get("would") or []:
        cells.setdefault(key(i), ("d", marks(c[i]) or "·"))
    if not ok and inst.get("bad") is not None:
        cls, lab = cells.get(key(inst["bad"]), ("f", marks(c[inst["bad"]]) or "·"))
        cells[key(inst["bad"])] = ("f", lab)
    return cells


def unit_figure(inst, ok):
    """Every empty square of the quad's row, column or box, with its marks."""
    g, c, fit, four = inst["g"], inst["c"], QUAD[inst["id"]], set(inst["digits"])
    dead = {}
    for i, d in inst["elims"]: dead.setdefault(i, set()).add(d)
    cells = {}
    for i in inst["unit"]:
        if g[i] != "0":
            cells[key(i)] = ("p", g[i])
            continue
        cold = marks(c[i], fit=fit) or "·"
        cls, lab = "b" if i in inst["cells"] else "d", cold
        if ok and i in dead:
            if inst["id"] == "hidden_quad":     # what stays comes first, once it is out
                lab = dual(cold, "".join(x for x in c[i] if int(x) in four) + "".join("<s>%s</s>" % x for x in c[i] if int(x) not in four))
            else:
                cls, lab = "xk", marks(c[i], dead[i]) or dual("·", "".join("<s>%d</s>" % d for d in sorted(dead[i])))
        cells[key(i)] = (cls, lab)
    if not ok: cells[key(inst["bad"])] = ("f", cells[key(inst["bad"])][1])
    return cells


def unit_of(inst):
    """("row", 5) and so on, as mini.py tints it, for the nine squares of a unit."""
    a, z = inst["unit"][0], inst["unit"][8]
    if z - a == 8: return ("row", a // 9 + 1)
    if z - a == 72: return ("col", a % 9 + 1)
    return ("box", a // 27 * 3 + a % 9 // 3)


def tint_of(inst):
    if inst["id"] in QUAD: return unit_of(inst)
    if inst["id"] != "empty_rect":
        return None
    boxes = {}
    for i in inst["cells"]:
        b = (i // 9 // 3) * 3 + (i % 9) // 3
        boxes[b] = boxes.get(b, 0) + 1
    best = max(boxes.items(), key=lambda kv: kv[1])
    return ("box", best[0]) if best[1] >= 2 else None


def geometry(inst):
    if inst["id"] in QUAD: return []
    return [seg(key(a), key(b), style) for a, b, style in (inst.get("lines") or [])
            if a != b]


def cold_cap(inst):
    i = inst["id"]
    if i in SOLO:
        return "the %ds" % (inst["soloDigit"] or inst["digits"][0])
    if i == "unique_rect":
        return "four corners"
    if i in QUAD:
        kind, n = unit_of(inst)
        return "the marks in %s" % ("box %d" % (n + 1) if kind == "box" else "%s %d" % ("column" if kind == "col" else kind, n))
    return ("%d squares, their marks and links" if i == "aic" else "%d squares and their marks") % len(set(inst["cells"]) | {i for i, _ in inst["elims"]} | set(inst.get("would") or []))


def figure(inst, ok=True):
    if inst["id"] in SOLO:
        cells = solo_cells(inst, ok)
    elif inst["id"] in QUAD:
        cells = unit_figure(inst, ok)
    else:
        cells = cell_figure(inst, ok)
    return dict(cap=cold_cap(inst), cells=cells, tint=tint_of(inst), geo=geometry(inst))


def cellname(i):
    return "r%dc%d" % (i // 9 + 1, i % 9 + 1)


def names(cs, cap=4):
    cs = list(cs)
    if len(cs) > cap:
        return ", ".join(cellname(i) for i in cs[:cap]) + " and %d more" % (len(cs) - cap)
    if len(cs) == 1:
        return cellname(cs[0])
    return ", ".join(cellname(i) for i in cs[:-1]) + " and " + cellname(cs[-1])


def killed(inst, cap=4):
    """What the move actually takes off the board, in words."""
    if inst.get("placement"):
        return "%s is the %d." % (cellname(inst["placement"][0]), inst["placement"][1])
    es = inst["elims"]
    if not es:
        return ""
    by_digit, by_cell = {}, {}
    for i, d in es:
        by_digit.setdefault(d, []).append(i)
        by_cell.setdefault(i, []).append(d)
    if len(by_cell) == 1:
        (i, ds), = by_cell.items()
        ds = [str(d) for d in ds]
        return "%s loses its %s." % (
            cellname(i), ds[0] if len(ds) == 1 else ", ".join(ds[:-1]) + " and " + ds[-1])
    return "; ".join("%s %s the %d" % (names(cs, cap), "loses" if len(cs) == 1 else "lose", d)
                     for d, cs in by_digit.items()) + "."
