# Harvests the twelve full boards in the gallery's hidden-triple section, and
# writes them to triple-examples.json, which gallery.py draws and lesson_data.py takes
# the lesson's figure from (the first board).
#
# A hidden triple is the pattern a density scan walks past: its squares are the
# crowded ones. So, like the XY-Wing boards, these ask "where is it?" over the
# board you really meet, every mark in, and the conditions are tight:
#
#   * nothing else on the board moves -- no single, no pointing pair, no naked
#     pair or triple, no hidden pair, no fish, no skyscraper, no XY-Wing;
#   * there is exactly ONE hidden triple, counted as a configuration rather
#     than a move, so one that kills nothing cannot be found instead and look
#     like a mistake. A unit with three open squares is left out of the count:
#     its last three digits are trivially confined to its last three squares,
#     and nobody hunts that;
#   * the elimination is checked against the puzzle's own solution.
#
# It also prints the census the lesson quotes. With n open squares in a unit, a
# hidden triple leaves a naked subset of n - 3 on the other squares, and it is
# the same move: it strikes the same marks. With five or six open squares that
# is a naked pair or triple, and engine.py tries those first, so a hidden
# triple that is the move always has seven or more. The trainer ranks the two
# triples together, naked side first, so it agrees.
#
# Seeded, and gives the same twelve every time. A few minutes.
#
# Run:  python3 harvest_triples.py

import json, random, itertools
from collections import Counter
from multiprocessing import Pool
import engine, gallery
from engine import ROWS, COLS, UNITS, State

SEEDS = range(401, 417)
PUZZLES = 600               # per seed
# Twelve boards, in roughly the proportion each spread of homes turns up: one
# digit with three homes and two with two is the commonest; a ring, where each
# digit has two and no square holds all three, is the hardest to see.
QUOTA = {(3, 2, 2): 6, (3, 3, 2): 4, (2, 2, 2): 2}
BEFORE = [t for t in engine.BASIC if t[0] != "hidden_3"]


def first(s, techs):
    for _, fn in techs:
        mv = fn(s)
        if mv: return mv
    return None


def opens(s, u):
    return sum(1 for i in u if not s.g[i])


def homes(s, u, d):
    return [i for i in u if not s.g[i] and d in s.c[i]]


def configurations(s):
    """Every hidden triple on the board, barren or not, as (cells, digits)."""
    out = set()
    for u in UNITS:
        if opens(s, u) <= 3: continue
        h = {d: set(homes(s, u, d)) for d in range(1, 10)}
        digs = [d for d in range(1, 10) if 1 <= len(h[d]) <= 3]
        for combo in itertools.combinations(digs, 3):
            spots = h[combo[0]] | h[combo[1]] | h[combo[2]]
            if len(spots) == 3: out.add((tuple(sorted(spots)), combo))
    return out


def spread_of(s, mv):
    return tuple(sorted((len(homes(s, mv["unit"], d)) for d in mv["digits"]), reverse=True))


def board(s, mv, tag):
    u = mv["unit"]
    sizes = [opens(s, x) for x in UNITS]
    n = opens(s, u)
    keep = set(mv["digits"])
    return {"g": "".join(map(str, s.g)),
            "c": ["".join(map(str, sorted(x))) for x in s.c],
            "unit": UNITS.index(u), "cells": mv["base"], "digits": mv["digits"],
            "struck": {str(i): "".join(map(str, sorted(s.c[i] - keep))) for i in mv["elim"]},
            "homes": [len(homes(s, u, d)) for d in mv["digits"]],
            "open": n, "more": sum(1 for k in sizes if k > n),
            "crowded": sum(1 for k in sizes if k >= 7), "puzzle": tag}


def scan(seed):
    rng = random.Random(seed)
    boards, census = [], []
    for n in range(PUZZLES):
        grid = engine.make_puzzle(rng)
        sol, s, took = gallery.solution(grid), State(grid), False
        for _ in range(500):
            mv = first(s, BEFORE)
            if mv is None:
                found = list(engine.all_hidden_subset(s, 3))
                if found:
                    t = found[0]
                    sizes = [opens(s, x) for x in UNITS]
                    census.append({"open": opens(s, t["unit"]), "spread": spread_of(s, t),
                                   "more": sum(1 for k in sizes if k > opens(s, t["unit"])),
                                   "crowded": sum(1 for k in sizes if k >= 7)})
                    if not took and first(s, engine.ADVANCED) is None and len(configurations(s)) == 1:
                        gallery.verify_move("hidden_3", t, s, sol)
                        boards.append(board(s, t, "%d/%d" % (seed, n)))
                        took = True
                    mv = t
            if mv is None: mv = first(s, engine.ADVANCED)
            if mv is None: break
            engine.apply(s, mv)
            if all(s.g): break
    return boards, census


def kind(b):
    return "row" if b["unit"] < 9 else "column" if b["unit"] < 18 else "box"


def features(b):
    return [("puzzle", b["puzzle"]), ("kind", kind(b)), ("unit", b["unit"]),
            ("open", b["open"])] + [("digit", d) for d in b["digits"]]


def spread(pool, n):
    """gallery.py's greedy pick for variety, over these features."""
    chosen, used = [], {}
    for _ in range(min(n, len(pool))):
        best = min((b for b in pool if b not in chosen),
                   key=lambda b: (sum(used.get(f, 0) ** 2 for f in features(b)), b["puzzle"]))
        chosen.append(best)
        for f in features(best): used[f] = used.get(f, 0) + 1
    return chosen


def pct(a, b): return round(100 * a / b)


def main():
    with Pool() as pool: runs = pool.map(scan, SEEDS, chunksize=1)
    boards = [b for r in runs for b in r[0]]
    census = [c for r in runs for c in r[1]]
    total = len(census)
    print("%d puzzles, %d hidden triples that were the move" % (len(SEEDS) * PUZZLES, total))
    print("  open squares in the unit:", sorted(Counter(c["open"] for c in census).items()))
    print("  spread of homes:", sorted(Counter(c["spread"] for c in census).items()))
    print("  no unit on the board emptier: %d (%d%%); at most two emptier: %d%%"
          % (sum(1 for c in census if c["more"] == 0), pct(sum(1 for c in census if c["more"] == 0), total),
             pct(sum(1 for c in census if c["more"] <= 2), total)))
    print("  units with seven or more open squares:", sorted(Counter(c["crowded"] for c in census).items()))
    print("usable boards:", sorted(Counter(tuple(sorted(b["homes"], reverse=True)) for b in boards).items()))
    picks = []
    for sp, n in QUOTA.items():
        pool = [b for b in boards if tuple(sorted(b["homes"], reverse=True)) == sp]
        picks += spread(pool, n)
    # Easiest first: the unit is the emptiest on the board, and few others come close.
    picks.sort(key=lambda b: (b["more"], b["crowded"], b["puzzle"]))
    with open("./triple-examples.json", "w") as f:
        f.write("[\n" + ",\n".join(json.dumps(b, separators=(",", ":")) for b in picks) + "\n]\n")
    for b in picks:
        print("  %-6s %d  open %d, %d emptier, %d crowded, homes %s, puzzle %s"
              % (kind(b), b["unit"] % 9 + 1, b["open"], b["more"], b["crowded"], b["homes"], b["puzzle"]))


if __name__ == "__main__":
    main()
