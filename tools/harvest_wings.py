# Harvests the twelve full boards at the foot of the gallery's XY-Wing section,
# and writes them to wing-examples.json, which gallery.py draws from.
#
# The nine figures above them ask "is this one?" over a board already cut down
# to its two-mark squares. These ask "where is it?" over the board you really
# meet, every mark in, so the conditions are tighter:
#
#   * nothing else on the board moves -- no single, no pointing pair, no subset,
#     no fish, no skyscraper. The XY-Wing is the only thing left to find;
#   * there is exactly ONE, counted as a configuration rather than a move, so a
#     wing that kills nothing cannot be found instead and look like a mistake;
#   * the elimination is checked against the puzzle's own solution.
#
# That turns down all but about one puzzle in a hundred, which is why this is a
# harvest and not part of gallery.py: it takes a few minutes, gallery.py takes
# seconds, and the JSON is committed so nobody has to run this twice. It is
# seeded, and gives the same twelve every time.
#
# It also prints the census the lesson quotes: how many XY-Wings lie inside a
# strip of three boxes and how many turn a corner. There is no third way. If
# neither wing shares the hinge's box, one is along its row and the other down
# its column; both wings in the box, or both on one line, would be a naked
# triple and gone already.
#
# Run:  python3 harvest_wings.py

import json, random
from multiprocessing import Pool
import engine, gallery
from engine import PEERS, box, row, col, State

SEEDS = range(101, 109)
PUZZLES = 450               # per seed
STRIPS, CORNERS = 9, 3      # twelve boards, in the proportion they turn up
OTHER = [t for t in engine.ADVANCED if t[0] != "xy_wing"]


def first(s, techs):
    for _, fn in techs:
        mv = fn(s)
        if mv: return mv
    return None


def layout(mv):
    p, (a, b) = mv["pivot"], mv["wings"]
    return "strip" if box(p) in (box(a), box(b)) else "corner"


def wings(s):
    """Every XY-Wing that kills something, by its hinge and its wings."""
    return {(mv["pivot"], tuple(sorted(mv["wings"]))): mv for mv in engine.all_xy_wing(s)}


def scan(seed):
    rng = random.Random(seed)
    boards, census, sizes = [], {"strip": 0, "corner": 0}, []
    for n in range(PUZZLES):
        grid = engine.make_puzzle(rng)
        sol, seen, s = gallery.solution(grid), set(), State(grid)
        for _ in range(500):
            mv = first(s, engine.BASIC)
            if mv is None:
                other = first(s, OTHER)
                found = wings(s)
                for k, w in found.items():
                    assert k[1][1] not in PEERS[k[1][0]], "wings that see each other"
                    if k not in seen: census[layout(w)] += 1
                    seen.add(k)
                if other is None and found:
                    sizes.append(sum(1 for c in s.c if len(c) == 2))
                    if len(found) == 1 and len({tuple([x[0]] + sorted(x[1:]))
                                                for x in gallery.shapes("xy_wing", s, None)}) == 1:
                        w = next(iter(found.values()))
                        gallery.verify_move("xy_wing", w, s, sol)
                        boards.append({"g": "".join(map(str, s.g)),
                                       "c": ["".join(map(str, sorted(x))) for x in s.c],
                                       "pivot": w["pivot"], "wings": w["wings"], "digit": w["digit"],
                                       "elim": sorted(w["elim"]), "layout": layout(w),
                                       "two": sizes[-1], "puzzle": "%d/%d" % (seed, n)})
                mv = other or (next(iter(found.values())) if found else None)
            if mv is None: break
            engine.apply(s, mv)
            if all(s.g): break
    return boards, census, sizes


def features(b):
    p, (x, y) = b["pivot"], b["wings"]
    f = [("puzzle", b["puzzle"]), ("digit", b["digit"]),
         ("box", box(p)), ("elims", len(b["elim"]))]
    if b["layout"] == "strip":
        far = y if box(x) == box(p) else x
        across = row(far) == row(p)
        f.append(("way", across))
        f.append(("strip", across, row(p) // 3 if across else col(p) // 3))
    return f


def spread(pool, n):
    """gallery.py's greedy pick for variety, over these features."""
    chosen, used = [], {}
    for _ in range(n):
        best = min((b for b in pool if b not in chosen),
                   key=lambda b: (sum(used.get(f, 0) ** 2 for f in features(b)), b["two"], b["puzzle"]))
        chosen.append(best)
        for f in features(best): used[f] = used.get(f, 0) + 1
    return chosen


def main():
    with Pool() as pool: runs = pool.map(scan, SEEDS, chunksize=1)
    boards = [b for r in runs for b in r[0]]
    census = {k: sum(r[1][k] for r in runs) for k in ("strip", "corner")}
    sizes = sorted(n for r in runs for n in r[2])
    total = sum(census.values())
    print("%d XY-Wings: %d in a strip (%d%%), %d round a corner"
          % (total, census["strip"], round(100 * census["strip"] / total), census["corner"]))
    print("two-mark squares when it is the move: median %d, middle eight in ten %d to %d"
          % (sizes[len(sizes) // 2], sizes[len(sizes) // 10], sizes[9 * len(sizes) // 10]))
    strips = [b for b in boards if b["layout"] == "strip"]
    corners = [b for b in boards if b["layout"] == "corner"]
    print("usable boards: %d strip, %d corner" % (len(strips), len(corners)))
    # Fewest two-mark squares first: the easiest board to search, then busier.
    picks = sorted(spread(strips, STRIPS) + spread(corners, CORNERS), key=lambda b: (b["two"], b["puzzle"]))
    with open("./wing-examples.json", "w") as f:
        f.write("[\n" + ",\n".join(json.dumps(b, separators=(",", ":")) for b in picks) + "\n]\n")
    for b in picks:
        print("  %-7s %2d two-mark, %d struck, puzzle %s" % (b["layout"], b["two"], len(b["elim"]), b["puzzle"]))


if __name__ == "__main__":
    main()
