# A census of the cheapest move, walked in the trainer's order, for the
# figures the lesson quotes about where each pattern sits when it is the move.
#
# The walk is the coach's, not engine.run's: rank as in techniques.js, and the
# most eliminations within a rank (the naked and hidden triple share one), so
# what it counts is what the trainer would have pointed at. engine.ADVANCED is
# in the same order.
#
# What the lesson takes from it, and why each holds:
#
#   * Hidden pairs. With n open squares in the unit, a hidden pair leaves a
#     naked subset of n - 2 on the others, striking the same marks: with four
#     that is a naked pair, found first; with five, a naked triple. So a hidden
#     pair that is the move is in a unit of five or more, and one you can only
#     find by digit is in a unit of six or more. It also counts rows and
#     columns against boxes.
#   * Claiming. Whether a single follows, and where. The claimed digit keeps
#     two or three homes in the box, so it is never a hidden single there.
#   * X-Wings by row and by column.
#   * Swordfish. How many have two spots in every line, and how many copies of
#     the digit are placed. With four or more placed only five lines are open,
#     and a swordfish on three of them leaves the other two holding an X-Wing
#     the other way round, striking the same marks: never the move.
#   * How often each technique is the move at all.
#
# Seeded, and prints the same figures every time. Ten minutes or so.
#
# It also chose the lesson's swordfish. The one examples.json carried from the
# first commit had four 9s placed, and rows 2 and 9 held an X-Wing striking the
# same two marks: a swordfish you would never need. `census.py swordfish`
# writes in its place one that was the cheapest move left on its board, so no
# X-Wing or anything cheaper strikes what it strikes. Seconds, and writes only
# that entry; build.py reads the steps and lines off the move.
#
# Run:  python3 census.py             (prints)
#       python3 census.py swordfish   (writes examples.json["swordfish"])

import random, itertools, json
from collections import Counter
from multiprocessing import Pool
import engine
from engine import ROWS, COLS, UNITS, State

SEEDS = range(401, 417)     # the hidden-triple harvest's seeds
PUZZLES = 600               # per seed
SINGLES = ("naked_single", "hidden_single")


def n_elims(s, mv):
    t, ds = mv["type"], set(mv.get("digits", ()))
    if t in ("naked_2", "naked_3"): return sum(len(s.c[i] & ds) for i in mv["elim"])
    if t in ("hidden_2", "hidden_3"): return sum(len(s.c[i] - ds) for i in mv["elim"])
    return len(mv["elim"])


def best(gen, s):
    out, n = None, -1
    for mv in gen:
        k = n_elims(s, mv)
        if k > n: out, n = mv, k
    return out


RANKS = [
    engine.naked_single,
    engine.hidden_single,
    lambda s: best(engine.all_locked_candidates(s), s),
    lambda s: best(engine.all_naked_subset(s, 2), s),
    lambda s: best(engine.all_hidden_subset(s, 2), s),
    lambda s: best(itertools.chain(engine.all_naked_subset(s, 3), engine.all_hidden_subset(s, 3)), s),
    lambda s: best(engine.all_fish(s, 2), s),
    lambda s: best(engine.all_skyscraper(s), s),
    lambda s: best(engine.all_fish(s, 3), s),
    lambda s: best(engine.all_xy_wing(s), s),
]


def cheapest(s):
    for rank in RANKS:
        mv = rank(s)
        if mv: return mv
    return None


def opens(s, u): return sum(1 for i in u if not s.g[i])


def record(s, mv):
    t = mv["type"]
    r = {"type": t}
    if t in ("hidden_2", "naked_2", "naked_3", "hidden_3"):
        u = mv["unit"]
        r.update(open=opens(s, u), line=u in ROWS or u in COLS)
    elif t in ("xwing", "swordfish"):
        r.update(orient=mv["orient"], shape=tuple(sorted(len(x) for x in mv["spots"])),
                 placed=sum(1 for x in s.g if x == mv["digit"]))
    box = set(mv["box"]) if t == "claiming" else None
    engine.apply(s, mv)
    if box is not None:
        after = list(engine.all_naked_single(s)) + list(engine.all_hidden_single(s))
        r["single"] = "box" if any(x["cell"] in box for x in after) else "elsewhere" if after else None
    return r


def scan(seed):
    rng = random.Random(seed)
    recs, moves = [], Counter()
    for _ in range(PUZZLES):
        s = State(engine.make_puzzle(rng))
        for _ in range(500):
            mv = cheapest(s)
            if mv is None: break
            moves[mv["type"]] += 1
            if mv["type"] in SINGLES: engine.apply(s, mv)
            else: recs.append(record(s, mv))
            if all(s.g): break
    return recs, moves


def main():
    with Pool() as pool: runs = pool.map(scan, SEEDS, chunksize=1)
    recs = [r for x, _ in runs for r in x]
    moves = sum((m for _, m in runs), Counter())
    of = lambda t: [r for r in recs if r["type"] == t]
    pct = lambda a, b: "%d of %d (%d%%)" % (a, b, round(100 * a / b)) if b else "none"
    print("%d puzzles; the move, past the singles:" % (len(SEEDS) * PUZZLES))
    for t, n in moves.most_common():
        if t not in SINGLES: print("  %-10s %d" % (t, n))
    hp = of("hidden_2")
    print("hidden pairs: open squares in the unit", sorted(Counter(r["open"] for r in hp).items()))
    print("  six or more:", pct(sum(1 for r in hp if r["open"] >= 6), len(hp)),
          "| in a row or column:", pct(sum(1 for r in hp if r["line"]), len(hp)))
    cl = of("claiming")
    print("claiming: a single in the box after", pct(sum(1 for r in cl if r["single"] == "box"), len(cl)),
          "| anywhere", pct(sum(1 for r in cl if r["single"]), len(cl)))
    xw = of("xwing")
    print("X-Wings by column:", pct(sum(1 for r in xw if r["orient"] == "col"), len(xw)))
    sf = of("swordfish")
    print("swordfish: two spots in every line", pct(sum(1 for r in sf if r["shape"] == (2, 2, 2)), len(sf)),
          "| placed copies", sorted(Counter(r["placed"] for r in sf).items()))


SWORDFISH = (402, 238)       # seed, puzzle: rows 4, 5 and 8, the 5s, two spots, two and three


def swordfish():
    seed, n = SWORDFISH
    rng = random.Random(seed)
    for _ in range(n + 1): grid = engine.make_puzzle(rng)
    s = State(grid)
    while True:
        mv = cheapest(s)
        if mv["type"] == "swordfish": break
        engine.apply(s, mv)
    from gallery import solution
    answer = solution(grid)    # every kill checked against the puzzle's answer
    assert all(answer[i] != mv["digit"] for i in mv["elim"])
    ex = json.load(open("examples.json"))
    ex["swordfish"] = {"move": {k: mv[k] for k in ("type", "digit", "base", "elim", "orient", "lines", "cross")},
                       "state": s.snapshot()}
    json.dump(ex, open("examples.json", "w"))
    print("examples.json: swordfish on the %ds, %ss %s" % (mv["digit"], mv["orient"], [x + 1 for x in mv["lines"]]))


if __name__ == "__main__":
    import sys
    swordfish() if sys.argv[1:] == ["swordfish"] else main()
