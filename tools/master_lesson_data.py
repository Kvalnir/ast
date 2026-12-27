# The Master lessons, written the way lesson_data.py writes the Advanced ones:
# each is told on one real board, and says to the board what it is about to say
# to the reader. The words these share with the cheat sheet and the gallery (what
# the pattern is, how it goes wrong in general) are in master_data.py.
#
# The boards are in master-lessons.json. They are not the first figures of
# master-examples.json, which were harvested for the drill: on those, a pointing
# pair or a claiming move would often have done the same job. On these the
# technique really is the next move, and node tools/check-lessons.js says so.
#
# "About 1 in 7" is a share of the puzzles the first nine can't finish, which is
# three in ten of the ones gen.js makes, solved simplest move first in the coach's
# order. node tools/census-master.js counts them. The quads and the jellyfish are so
# rare that theirs are out of 240,000.

import json
from board import Board, figure, cells, at, seg, name
from mini import mini, seg as mseg, trim
from master_data import TECH, ORDER

EX = json.load(open("./master-lessons.json"))
def pic(cap, **spec):
    return (mini(dict(cap=cap, tint=spec.pop("tint", None), **spec)), cap)

LESSONS = {}
def lesson(id, **t):
    e, tech = EX[TECH[id]["key"]], TECH[id]
    b, solo = t.pop("board"), t.get("solo")
    draw, card = t.pop("draw"), t.pop("card", {})
    kill = {}
    for i, d in e["elims"]: kill.setdefault(i, []).append(d)
    t["figure"] = figure(b.draw(t["cap"], solo=solo, kill=kill, **draw), t["cap"], solo)
    # BUG+1 is about the whole board, so its small picture is the row that settles it.
    small = dict(draw, base=cells("r4c8"), hot={i: [2, 8, 9] for i in cells("r4c8")}) if id == "bug" else draw
    t["small"] = b.small(t["tag"], solo=solo, kill=kill, brief=id == "hidden-quad", around=card.get("around", ["row 4"] if id == "bug" else ()),
                         **dict(small, wash=card.get("wash", ["row 4"] if id == "bug" else ["box 8"] if id == "empty-rectangle" else [])))
    LESSONS[id] = dict(id=id, n=tech["n"], family=tech["family"], title=tech["title"], look=tech["what"], **t)
def board(id): e = EX[TECH[id]["key"]]; return Board(e["g"], e["c"])
def one(d, names): return {i: [d] for i in cells(names)}
def kills(id, *want):
    got = sorted("%s-%d" % (name(i), d) for i, d in EX[TECH[id]["key"]]["elims"])
    if got != sorted(want): raise SystemExit("%s removes %s" % (id, got))

# ---------------- 10 naked quad ----------------
b = board("naked-quad"); kills("naked-quad", "r5c9-8", "r5c9-9", "r6c9-8", "r6c9-9", "r8c9-8")
b.empties("column 9", 8); b.marks(r2c9="56", r3c9="568", r4c9="89", r9c9="59", r5c9="1789", r6c9="13789", r7c9="127", r8c9="238")
b.spots("row 5", 9, "r5c5 r5c9")
Q4 = "r2c9 r3c9 r4c9 r9c9"
lesson("naked-quad", tag="5, 6, 8 and 9 use up four squares of column 9",
    often="Needed in about 1 in 180 puzzles the nine can't finish",
    cap="Amber: four squares with only 5, 6, 8 and 9 between them. Red: the marks that rules out.",
    board=b, draw=dict(hot={i: [5, 6, 8, 9] for i in cells(Q4 + " r5c9 r6c9 r8c9")}, base=cells(Q4), wash=["column 9"]),
    card=dict(around=["column 9"], wash=["column 9"]),
    steps=[
        "Column 9 has eight empty squares. Take four of them: r2c9 has 5/6, r3c9 has 5/6/8, r4c9 has 8/9 and r9c9 has 5/9. Put them together and there are only four digits: 5, 6, 8 and 9.",
        "Four squares need four digits, and those are the only four they have. So the 5, the 6, the 8 and the 9 all go in those squares, in some order.",
        "Cross them off the rest of column 9: r5c9 and r6c9 lose their 8s and 9s, and r8c9 loses its 8. Now row 5 has only one place left for its 9, r5c5, and you can fill it in."],
    scan=[
        ("Find a row, column or box with eight or nine empty squares. With seven or fewer, a pair or a triple always does the same job.",
         "column 9 has eight."),
        ("Leave out every square with five marks or more, and start from one with two.",
         "that leaves out r6c9. r4c9 has 8/9."),
        ("Add a square that shares a digit with it, then another. You can have four digits in all, so skip a square that would bring a fifth.",
         "r9c9 (5/9) brings the 5, and r3c9 (5/6/8) brings the 6. That's four digits. r2c9 (5/6) has nothing new."),
        ("Four squares and four digits? Cross all four off every other square there.",
         "five marks go.")],
    watch="*Count the digits, not the squares.* Take r8c9 in place of r2c9 here, and you still have four squares with two or three marks each. But between them that's 2, 3, 5, 6, 8 and 9, and it proves nothing.",
    tips=[
        ("With eight empty squares there are two of them.", "The other four squares are a <a href=\"#hidden-quad\">hidden quad</a>: their four digits can't go anywhere else. Both remove the same marks, so look for the half that's easier to see. That's this one, as its squares have the fewest marks.",
         pic("The amber squares have only 1, 2, 3 and 4. The ringed ones are where 5, 6, 7 and 8 are hidden", tint=("row", 2),
             cells={"2-1": ("b", "12"), "2-2": ("r", "56<s>2</s>"), "2-3": ("b", "23"), "2-5": ("b", "134"), "2-6": ("r", "58"),
                    "2-7": ("r", "67<s>4</s>"), "2-8": ("b", "34"), "2-9": ("r", "78")})),
        ("Start from the squares with two marks.", "Nineteen in twenty of them have at least one, and most have two or more. Chase the digits from one to the next, the way you would for a naked triple."),
        ("Know when to stop looking.", "It needs a row, column or box that's nearly empty. Later in a puzzle there aren't any, and then there's no quad to find.")],
    cost="Only when everything on the Advanced tier has run out and there's a row, column or box that's still nearly empty. A pair or a triple does the job far more often. But it's the same search, so it doesn't cost you much.")

# ---------------- 11 hidden quad ----------------
b = board("hidden-quad"); kills("hidden-quad", "r7c4-1", "r7c4-6", "r7c4-9", "r7c5-1", "r7c5-3", "r7c5-6", "r7c6-9", "r7c8-1", "r7c8-9")
b.empties("row 7", 9)
for d, where in {1: "r7c2 r7c4 r7c5 r7c7 r7c8", 2: "r7c4 r7c6", 3: "r7c1 r7c3 r7c5", 4: "r7c1 r7c3 r7c9", 5: "r7c4 r7c5 r7c6 r7c8", 6: "r7c2 r7c4 r7c5 r7c9",
                 7: "r7c5 r7c6", 8: "r7c5 r7c6 r7c8", 9: "r7c1 r7c3 r7c4 r7c6 r7c7 r7c8"}.items(): b.spots("row 7", d, where)
b.spots("column 5", 3, "r7c5 r9c5")
H4 = "r7c4 r7c5 r7c6 r7c8"
lesson("hidden-quad", tag="Row 7's 2, 5, 7 and 8 only fit in four squares",
    often="Needed in about 1 in 3,000 puzzles the nine can't finish",
    cap="Amber: the only four squares in row 7 that can hold the 2, the 5, the 7 and the 8. Red: everything else in them.",
    board=b, draw=dict(hot={i: [2, 5, 7, 8] for i in cells(H4)}, base=cells(H4), wash=["row 7"]), card=dict(around=["row 7"], wash=["row 7"]),
    steps=[
        "Row 7 is completely empty. Go through it digit by digit. The 2 can only go in r7c4 or r7c6. The 7 can only go in r7c5 or r7c6. The 8 can go in r7c5, r7c6 or r7c8. And the 5 can go in any of those four, and nowhere else.",
        "Four digits need four squares, and those are the only four they've got. So there's no room in them for anything else.",
        "Cross off every other mark in r7c4, r7c5, r7c6 and r7c8. Nine of them go. Now column 5 has only one place left for its 3, r9c5, and you can fill it in."],
    scan=[
        ("Find a row, column or box with all nine squares empty. With eight, there's a naked quad that does the same job and is easier to see. With fewer, it's a triple or a pair.",
         "row 7 has nine."),
        ("For each digit, write down its spots. Keep the digits with four or fewer.",
         "the 1 has five spots and the 9 has six, so they're out."),
        ("Start from the digits with two spots. Between them they name three or four squares. Look for others that fit in those.",
         "the 2 and the 7 name r7c4, r7c5 and r7c6. The 8 fits if you add r7c8, and then so does the 5."),
        ("Cross everything else out of the four squares.",
         "nine marks go.")],
    watch="*Not one spot outside.* The 6 has four spots in row 7 as well, and two of them are in r7c4 and r7c5. But the others are r7c2 and r7c9, so it can't be one of the four. And don't cross off the wrong ones: the four digits stay.",
    tips=[
        ("Try the empty box first.", "Two in three of them are in a box. A box with nothing in it is also the easiest place to count, as you can see all nine squares at once.",
         pic("1, 2, 3 and 4 only fit in the amber squares, so everything else in them goes", tint=("box", 4),
             cells={"4-4": ("b", "12<s>7</s>"), "4-5": ("b", "23<s>8</s>"), "5-4": ("b", "14<s>6</s>"), "5-5": ("b", "34<s>9</s>"),
                    "4-6": ("d", "57"), "5-6": ("d", "689"), "6-4": ("d", "56"), "6-5": ("d", "789"), "6-6": ("d", "58")})),
        ("Let your other lists find it.", "You write down each digit's spots when you look for a hidden pair or a hidden triple. If four of those lists fit in four squares, you've got one, and it hasn't cost you anything.")],
    cost="No, and you'll very likely never need one. It's here so that you know what's left when a pair and a triple have failed, and so that you can stop there with an easy mind.")

# ---------------- 12 XYZ-Wing ----------------
b = board("xyz-wing"); kills("xyz-wing", "r3c8-6", "r3c9-6")
b.marks(r3c7="256", r2c7="56", r3c2="26", r3c8="169", r3c9="16", r2c2="67")
lesson("xyz-wing", tag="One of the three is the 6, so r3c8 and r3c9 lose theirs",
    often="Needed in about 1 in 5 puzzles the nine can't finish",
    cap="Amber: the hinge, with all three digits. Ringed: the wings, with two each. Red: the 6s that see all three.",
    board=b, draw=dict(hot={at("r3c7"): [2, 5, 6], at("r2c7"): [5, 6], at("r3c2"): [2, 6], at("r3c8"): [6], at("r3c9"): [6]},
                       base=cells("r3c7"), ring=cells("r2c7 r3c2"), geo=[seg("r3c7", "r2c7", by=.4), seg("r3c7", "r3c2", by=.4)]),
    steps=[
        "The hinge is r3c7, with 2/5/6. It sees r2c7 (5/6) in its box and r3c2 (2/6) along its row. Those are the wings. All three squares have a 6.",
        "Try the hinge all three ways. If it's the 5, then r2c7 can't be 5, so it's the 6. If it's the 2, then r3c2 can't be 2, so that's the 6. And if it's neither, the hinge is the 6 itself.",
        "So one of the three is a 6. r3c8 and r3c9 see all of them, so neither can be. That leaves r3c9 with only a 1, and you can fill it in."],
    scan=[
        ("Find a square with three marks that has a two-mark square in its box, with two of the same three.",
         "r3c7 has 2/5/6, and r2c7 has 5/6."),
        ("Which of the three does that one lack? The other wing has to have it, with one of the other two.",
         "r2c7 has no 2, so you're looking for a 2/5 or a 2/6."),
        ("Look for that square along the hinge's row and column, outside the box.",
         "r3c2 is a 2/6, along row 3."),
        ("Take the digit all three have. Cross it off where that row or column goes through the hinge's box.",
         "it's the 6, and it goes from r3c8 and r3c9.")],
    watch="With an XY-Wing, any square that sees both wings loses the digit. *Here it has to see the hinge too.* r2c2 has a 6 and sees both wings, but it keeps it, because the 6 might be in the hinge.",
    tips=[
        ("There are only ever two squares to check.", "One wing is always in the hinge's own box, and the other is always along its row or column. So look at the two other squares where that line crosses the box. If neither has the digit, move on, however neat the wings are.",
         pic("The far wing is along row 5, so only the rest of row 5 in the hinge's box can lose the 3",
             cells={"5-5": ("b", "123"), "4-4": ("r", "13"), "5-9": ("r", "23"), "5-4": ("x", "3"), "5-6": ("x", "3")},
             geo=[trim(mseg("5-5", "4-4")), trim(mseg("5-5", "5-9"))])),
        ("It's an XY-Wing that nearly worked.", "You've found two squares with two marks that would do as wings, and the square between them has three. If the extra mark is the digit the wings share, you've got one of these instead."),
        ("If all three see each other, it's a naked triple.", "Three squares, three digits, one row, column or box. That's simpler, and it removes more.")],
    cost="Yes. About one in five of the puzzles the first nine can't finish need one. It uses the squares you've already picked out for XY-Wings, and there are only two others to check.")

# ---------------- 13 jellyfish ----------------
b = board("jellyfish"); kills("jellyfish", "r9c2-9")
b.need(b.placed(9) == 1 and b.g[at("r4c4")] == 9, "one 9 placed, at r4c4")
b.need(b.lines(9, upto=4) == {1: "c3 c9", 2: "c5 c6", 3: "c1 c7", 5: "c1 c2", 6: "c7 c8", 7: "c6 c9", 8: "c2 c8", 9: "c2 c3 c5"}, "the 9s' rows")
b.marks(r9c2="39")
JB = "r3c1 r3c7 r5c1 r5c2 r6c7 r6c8 r8c2 r8c8"
lesson("jellyfish", tag="Rows 3, 5, 6 and 8 keep their 9s in columns 1, 2, 7 and 8",
    often="Needed in about 1 in 800 puzzles the nine can't finish",
    solo=9, cap="Amber: every 9 in rows 3, 5, 6 and 8. They only use columns 1, 2, 7 and 8. Red: the 9 that rules out.",
    board=b, draw=dict(hot=one(9, JB + " r9c2"), base=cells(JB), wash=["row 3", "row 5", "row 6", "row 8"],
                       geo=[seg("r3c1", "r3c7"), seg("r5c1", "r5c2"), seg("r6c7", "r6c8"), seg("r8c2", "r8c8"),
                            seg("r3c1", "r5c1", "cross"), seg("r5c2", "r8c2", "cross"), seg("r3c7", "r6c7", "cross"), seg("r6c8", "r8c8", "cross")]),
    steps=[
        "Only the 9s are shown. Row 3 has spots in columns 1 and 7, row 5 in columns 1 and 2, row 6 in columns 7 and 8, and row 8 in columns 2 and 8.",
        "That's four rows, and only four columns between them. Each row needs a 9, and no column can have two. So the four rows use up all four columns.",
        "Every other 9 in columns 1, 2, 7 and 8 can go. There's just one, in r9c2. That leaves it with only a 3, and you can fill it in."],
    scan=[
        ("Pick a digit that's been placed once or not at all. With two or more, a swordfish or an X-Wing always does the same job.",
         "the 9 has been placed once, in r4c4."),
        ("Write down every row with four spots or fewer, and which columns they're in.",
         "`r1: c3 c9`, `r2: c5 c6`, `r3: c1 c7`, `r5: c1 c2`, `r6: c7 c8`, `r7: c6 c9`, `r8: c2 c8`, `r9: c2 c3 c5`."),
        ("Start from a row with two spots and follow its columns to other rows. Look for four rows that use only four columns.",
         "row 3 shares column 1 with row 5 and column 7 with row 6. Row 5 leads to column 2 and row 6 to column 8, and row 8 has just those two."),
        ("Cross the digit off the rest of those four columns.",
         "the 9 in r9c2 goes."),
        ("Nothing? Try four columns that share four rows.",)],
    watch="Every spot in all four rows has to be in those four columns. Put row 9 in place of row 8 here, and it's six columns: 1, 2, 3, 5, 7 and 8. *One stray spot is enough to spoil it.*",
    tips=[
        ("Look for a ring.", "Most of them have only eight or nine spots, so at least three of the rows have just two. Rows like that join up in a ring: each shares a column with the next, and the last one shares a column with the first.",
         pic("Four rows, four columns, two spots in each: a ring",
             cells={"1-2": ("b", "4"), "1-5": ("b", "4"), "3-5": ("b", "4"), "3-8": ("b", "4"), "6-3": ("b", "4"), "6-8": ("b", "4"), "8-2": ("b", "4"), "8-3": ("b", "4"),
                    "5-2": ("x", "4"), "9-5": ("x", "4"), "4-3": ("x", "4"), "7-8": ("x", "4")},
             geo=[mseg("1-2", "1-5"), mseg("3-5", "3-8"), mseg("6-3", "6-8"), mseg("8-2", "8-3"),
                  mseg("1-5", "3-5", "cross"), mseg("3-8", "6-8", "cross"), mseg("8-3", "6-3", "cross"), mseg("1-2", "8-2", "cross")])),
        ("With the digit placed once, rows are enough.", "Eight rows and eight columns are left. If four of the rows make a jellyfish, so do the four columns they don't use, and both remove the same marks. So you only have to look one way."),
        ("Look for the quicker ones first.", "About half the boards with one of these have an <a href=\"#empty-rectangle\">empty rectangle</a> on them as well, and a third have a <a href=\"#kite\">kite</a>. You'll find either in less time.")],
    cost="Hardly ever. About one in 800 of the puzzles the first nine can't finish needs one. But if you've already listed a digit's rows for a swordfish, and it's barely been placed, one more look costs you nothing.")

# ---------------- 14 unique rectangle ----------------
b = board("unique-rectangle"); kills("unique-rectangle", "r5c7-1", "r5c7-5")
b.marks(r5c2="15", r6c2="15", r6c7="15", r5c7="156")
C4 = "r5c2 r5c7 r6c2 r6c7"
lesson("unique-rectangle", tag="Three corners are 1/5, so r5c7 can't be either: it's the 6",
    often="Needed in about 1 in 7 puzzles the nine can't finish",
    cap="Amber: four corners that all hold 1 and 5. Red: the 1 and the 5 that can't be the answer.",
    board=b, draw=dict(hot={i: [1, 5] for i in cells(C4)}, base=cells(C4),
                       geo=[seg("r5c2", "r5c7"), seg("r6c2", "r6c7"), seg("r5c2", "r6c2"), seg("r5c7", "r6c7")]),
    steps=[
        "r5c2, r6c2 and r6c7 can each only be 1 or 5. r5c7 can be 1, 5 or 6. Those four squares are the corners of a rectangle, and they're in only two boxes, 4 and 6.",
        "Suppose r5c7 was a 1 or a 5 as well. Then the corners would be two 1s and two 5s, and you could swap every 1 with every 5 without upsetting any row, column or box. The puzzle would have two solutions.",
        "A proper sudoku has only one. So r5c7 can't be the 1 or the 5. It has to be the 6, and you can fill it in."],
    scan=[
        ("Find a naked pair inside one box, with its two squares in the same column (or the same row).",
         "r5c2 and r6c2 are both 1/5, in column 2 and in box 4."),
        ("Follow their two rows across the board (or their two columns). Look for a third square with the same two marks.",
         "row 6 has one: r6c7."),
        ("Look at the fourth corner. Does it have both of those marks, plus something extra?",
         "the fourth corner is r5c7. It has the 1 and the 5, plus a 6."),
        ("Count the boxes the corners are in. It has to be exactly two.",
         "boxes 4 and 6."),
        ("Cross the pair's two digits off the fourth corner.",
         "that leaves the 6.")],
    watch="*Two boxes, not four.* If the corners are in four different boxes, swapping the digits would break the boxes, so there's no second solution and nothing to rule out. It's the most common mistake here, and it looks just as convincing.",
    tips=[
        ("Start from pairs you've already found.", "Three matching corners in two boxes means two of them are always in the same box. So every one of these starts from a naked pair inside a box. Go back over the ones you've used and follow their lines outwards."),
        ("Two corners with the same extra works too.", "If two corners are just the pair and the other two have the same extra digit, one of those two must be the extra. So any square that sees both of them can't be it. This is about one in seven of them.",
         pic("One of the ringed squares is the 7, so the red squares can't be",
             cells={"2-1": ("b", "49"), "3-1": ("b", "49"), "2-5": ("r", "479"), "3-5": ("r", "479"),
                    "6-5": ("x", "7"), "1-6": ("x", "7")},
             geo=[mseg("2-1", "2-5"), mseg("3-1", "3-5"), mseg("2-1", "3-1"), mseg("2-5", "3-5")])),
        ("Check your work before you use it.", "This one trusts that the puzzle has a single solution. If you've placed a wrong digit, it will still give you an answer, and it will be wrong. <a href=\"#uniqueness\">More about that here</a>.")],
    cost="Yes, once you've got the hang of naked pairs. It's quick to check, it usually gives you a digit straight away, and it doesn't need a chain. Just be sure of the digits you've already placed.")

# ---------------- 15 BUG+1 ----------------
b = board("bug")
b.marks(r4c3="78", r4c6="26", r4c7="89", r4c8="289", r4c9="67")
b.empties("row 4", 5)
b.spots("row 4", 8, "r4c3 r4c7 r4c8"); b.spots("row 4", 2, "r4c6 r4c8"); b.spots("row 4", 9, "r4c7 r4c8")
b.spots("column 8", 8, "r2c8 r4c8 r6c8")
b.need(len(b.two()) == 19 and b.g.count(0) == 20, "nineteen squares with two marks and one with three")
b.need(EX["bug"]["placement"] == [at("r4c8"), 8], "r4c8 is the 8")
ALL = [i for i in range(81) if not b.g[i]]
lesson("bug", tag="The 8 appears three times in row 4, so r4c8 is the 8",
    often="Needed in about 1 in 30 puzzles the nine can't finish",
    cap="Amber: the only square with three marks. The 8s in its row and column are picked out: three in each.",
    board=b, draw=dict(hot={**{i: [8] for i in cells("r4c3 r4c7 r4c8 r2c8 r6c8")}}, base=cells("r4c8"), near=ALL, wash=["row 4", "column 8"]),
    steps=[
        "Nineteen of the twenty empty squares have exactly two marks. Only r4c8 has three: 2, 8 and 9.",
        "Suppose r4c8 isn't the 8. Take the 8 out, and every empty square has two marks, and every missing digit has exactly two spots in every row, column and box. In a grid like that, called a BUG, you could switch every square to its other mark and it would work just as well. So it can't have exactly one solution.",
        "This puzzle does have exactly one. So the 8 can't be taken out: r4c8 is the 8, and you can fill it in."],
    scan=[
        ("Wait until nearly every empty square has just two marks. Then look for any that has three.",
         "there's one: r4c8, with 2/8/9."),
        ("Make sure it's the only one. If two squares have three marks, this doesn't work.",
         "the other nineteen all have two."),
        ("Take the row that square is in, and count how many times each of its marks appears. One of them appears three times.",
         "in row 4, the 2 appears twice, the 9 twice, and the 8 three times: r4c3, r4c7 and r4c8."),
        ("Fill that digit in.", "r4c8 is the 8.")],
    watch="Pick the digit that appears _three_ times, not the one that looks out of place. And the count has to come out clean: if a digit appears just once in a row, it's a single you've missed, so fill that in instead.",
    tips=[
        ("Count twice.", "The digit appears three times in the square's row, in its column and in its box. Check any two of the three. If they give you different digits, a mark is missing somewhere.",
         pic("The 8 appears three times in row 4, and three times in column 8",
             cells={"4-3": ("d", "78"), "4-6": ("d", "26"), "4-7": ("d", "89"), "4-8": ("b", "289"), "4-9": ("d", "67"), "2-8": ("d", "58"), "6-8": ("d", "28"), "5-8": ("d", "67"),
                    "7-8": ("d", "56"), "9-8": ("d", "79")})),
        ("You don't look for it. You notice it.", "It turns up near the end, when you glance round the board and see pairs everywhere. That's the moment to look for the odd one out."),
        ("Two squares with three marks? Not yet.", "Look for any other move that takes a mark out of one of them, however small, then count again. You're one step away.")],
    cost="Don't go looking for it, but do know it. When it turns up it takes ten seconds and hands you a digit. Like the unique rectangle, it relies on the puzzle having exactly one solution.")

# ---------------- 16 finned X-Wing ----------------
b = board("finned-fish"); kills("finned-fish", "r6c7-6")
b.spots("row 2", 6, "r2c2 r2c7"); b.spots("row 5", 6, "r5c2 r5c7 r5c9"); b.spots("row 6", 6, "r6c1 r6c2 r6c5 r6c7")
b.marks(r6c7="16"); b.spots("column 7", 6, "r2c7 r3c7 r5c7 r6c7")
CORN = "r2c2 r2c7 r5c2 r5c7"
lesson("finned-fish", tag="Rows 2 and 5, with a fin at r5c9. r6c7 loses its 6",
    often="Needed in about 2 in 5 puzzles the nine can't finish",
    solo=6, cap="Amber: what would be an X-Wing. Ringed: the extra spot, or fin. Red: the 6 that can go anyway.",
    board=b, draw=dict(hot=one(6, CORN + " r5c9 r6c7"), base=cells(CORN), ring=cells("r5c9"), wash=["row 2", "row 5"],
                       geo=[seg("r2c2", "r2c7"), seg("r5c2", "r5c7"), seg("r2c2", "r5c2", "cross"), seg("r2c7", "r5c7", "cross")]),
    steps=[
        "Only the 6s are shown. Row 2 has two spots, in columns 2 and 7. Row 5 has spots in the same two columns, but it has one more as well: r5c9. That extra spot is the *fin*. Without it, this would be an X-Wing.",
        "If the fin isn't a 6, then it _is_ an X-Wing, and columns 2 and 7 lose all their other 6s. If the fin is a 6, then box 6 has its 6, and the rest of box 6 loses them.",
        "r6c7 loses its 6 both ways: it's in column 7 _and_ in box 6. That leaves it with only a 1, and you can fill it in."],
    scan=[
        ("Count spots as you would for an X-Wing, but this time keep the rows with three or four.",
         "for the 6, `r2: c2 c7` and `r5: c2 c7 c9`."),
        ("Take a row with exactly two spots. Look for another row that has those two columns, plus extras.",
         "row 5 has both of row 2's columns, plus column 9. Row 6 has both too, plus columns 1 and 5."),
        ("Check that all the extras are in one box, together with one of the corners.",
         "r5c9 is in box 6 with the corner r5c7. Row 6's extras are in two different boxes, so that one fails."),
        ("In that box, cross the digit off the rest of the corner's column.",
         "that's r6c7."),
        ("Nothing? Try it with columns.",)],
    watch="Only the squares in the fin's box lose the digit. r3c7 is in column 7 as well, and a plain X-Wing would clear it. But if the fin is the 6, r3c7 could still be one too, so leave it alone.",
    tips=[
        ("Look at just two squares.", "The corner's column has three squares in the fin's box, and one of those is the corner. So only the other two can ever lose the digit. If neither has it, move on.",
         pic("The fin is ringed. Only the two red squares see it and are in the corner's column",
             cells={"2-2": ("b", "6"), "2-7": ("b", "6"), "5-2": ("b", "6"), "5-7": ("b", "6"), "5-9": ("r", "6"), "4-7": ("x", "6"), "6-7": ("x", "6")},
             geo=[mseg("2-2", "2-7"), mseg("5-2", "5-7"), mseg("2-2", "5-2", "cross"), mseg("2-7", "5-7", "cross")])),
        ("Go back to the rows you threw out.", "You've already found these while looking for X-Wings, and dropped them because one row had a spot too many. Check where the extra spot is before you drop it."),
        ("The corner by the fins can be missing.", "With two fins, it still works if the corner next to them isn't there. About one in six are like that. The same two squares lose the digit. With one fin and no corner, it's a skyscraper.")],
    cost="Yes, more than anything else on this tier. You're already counting spots for X-Wings, so it costs you almost nothing, and two in five of the puzzles the first nine can't finish need one.")

# ---------------- 17 2-string kite ----------------
b = board("kite"); kills("kite", "r9c5-5")
b.spots("row 4", 5, "r4c2 r4c5"); b.spots("column 1", 5, "r6c1 r9c1"); b.spots("row 6", 5, "r6c1 r6c8"); b.marks(r9c5="57")
b.need(b.lines(5) == {4: "c2 c5", 6: "c1 c8", 8: "c4 c8"} and b.lines(5, "column") == {1: "r6 r9", 7: "r5 r7"}, "the 5s' two-spot lines")
KB = "r4c2 r4c5 r6c1 r9c1"
lesson("kite", tag="Row 4 and column 1 meet in box 4. r9c5 loses its 5",
    often="Needed in about 1 in 10 puzzles the nine can't finish",
    solo=5, cap="Amber: the only 5s in row 4 and in column 1. Ringed: the far ends. Red: the 5 that sees both.",
    board=b, draw=dict(hot=one(5, KB + " r9c5"), base=cells(KB), ring=cells("r4c5 r9c1"), wash=["row 4", "column 1"],
                       geo=[seg("r4c2", "r4c5"), seg("r6c1", "r9c1"), seg("r4c2", "r6c1", "cross")]),
    steps=[
        "Only the 5s are shown. Row 4 has two spots, r4c2 and r4c5. Column 1 has two, r6c1 and r9c1. One spot from each, r4c2 and r6c1, is in box 4. Those are the *near ends*. The other two are the *far ends*.",
        "Box 4 can't have two 5s, so at least one near end is wrong. Whichever it is, that line's 5 has to be at its far end. So one of the far ends, r4c5 or r9c1, is a 5, and maybe both.",
        "r9c5 sees both of them: r4c5 up column 5, and r9c1 along row 9. So it can't be a 5. That leaves it with only a 7, and you can fill it in."],
    scan=[
        ("Pick a digit. List the rows with exactly two spots, then the columns with exactly two.",
         "for the 5: `r4: c2 c5`, `r6: c1 c8`, `r8: c4 c8`, and `c1: r6 r9`, `c7: r5 r7`."),
        ("Take one row and one column. Do they each have a spot in the same box?",
         "row 4 and column 1 do, in box 4."),
        ("Find their far ends, the two spots outside that box.",
         "r4c5 and r9c1."),
        ("Go to the square where the far ends' lines cross. If it has the digit, cross it off.",
         "column 5 and row 9 cross at r9c5, which has a 5.")],
    watch="The near ends must be two _different_ squares. Row 6 and column 1 on this board both have a spot at r6c1, but that's one square, not two, so it proves nothing. And both lines need exactly two spots.",
    tips=[
        ("There's only one square to check.", "A row and a column cross in one place, so a kite can only ever remove one mark. Find the far ends, look at the fourth corner, and you'll know in a second if it's worth checking the rest.",
         pic("The near ends share box 1. The far ends are ringed, and only the red square sees both",
             cells={"2-2": ("b", "5"), "2-8": ("r", "5"), "3-1": ("b", "5"), "8-1": ("r", "5"), "8-8": ("x", "5")},
             geo=[mseg("2-2", "2-8"), mseg("3-1", "8-1"), mseg("2-2", "3-1", "cross")])),
        ("Use the list you've already got.", "Two rows (or two columns) from it can make a skyscraper. A row and a column can make a kite. Check for both before you change digit."),
        ("Start with the box.", "If a box has just two or three spots for a digit, and they aren't all in one line, look along the row of one and down the column of another. If each has exactly one more spot, outside the box, you've got one.")],
    cost="Yes, if you already look for skyscrapers. It's the same list and one more question. It comes up in about one in ten of the puzzles the first nine can't finish.")

# ---------------- 18 empty rectangle ----------------
b = board("empty-rectangle"); kills("empty-rectangle", "r4c6-1")
b.spots("box 8", 1, "r7c6 r8c6 r9c4 r9c5"); b.spots("column 3", 1, "r4c3 r9c3"); b.marks(r4c6="19")
EB = "r7c6 r8c6 r9c4 r9c5"
lesson("empty-rectangle", tag="Box 8's 1s make an L. With column 3, r4c6 loses its 1",
    often="Needed in about 1 in 15 puzzles the nine can't finish",
    solo=1, cap="Amber: box 8's 1s, all in column 6 or row 9. Ringed: the only two 1s in column 3. Red: the 1 that goes.",
    board=b, draw=dict(hot=one(1, EB + " r9c3 r4c3 r4c6"), base=cells(EB + " r9c3 r4c3"), ring=cells("r9c3 r4c3"), wash=["box 8", "column 3"],
                       geo=[seg("r9c3", "r4c3"), seg("r9c3", "r9c5", "cross"), seg("r4c3", "r4c6", "cross")]),
    steps=[
        "Only the 1s are shown. Every spot in box 8 is in column 6 or in row 9. So box 8 gets its 1 from one of those two lines.",
        "Column 3 has exactly two spots: r9c3, which is in row 9 too, and r4c3. If r9c3 is the 1, row 9 is used up, so box 8's 1 has to be in column 6. If r9c3 isn't the 1, r4c3 is.",
        "r4c6 is in column 6 and in row 4, so it loses its 1 either way. That leaves it with only a 9, and you can fill it in."],
    scan=[
        ("Pick a digit. Find a box where all its spots are in one row plus one column of the box.",
         "the 1s in box 8: two are in column 6, and two are in row 9."),
        ("Follow the box's row out of the box. Look for a column that crosses it and has exactly two spots, one of them on that row.",
         "column 3 crosses row 9 at r9c3, and its only other 1 is r4c3."),
        ("Go to that column's other spot, then along its row to the box's column. If the digit's there, cross it off.",
         "from r4c3, along row 4 to column 6: r4c6."),
        ("Nothing? Start from the box's column and look for a row with two spots.",)],
    watch="The box's spots must need _both_ lines. If they're all in one row or all in one column, it's a pointing pair, and that's a simpler move. And the column with two spots must have exactly two, or it doesn't force anything.",
    tips=[
        ("Look for the hole.", "If a digit's spots in a box are all in one row and one column, the other four squares have none. That gap is the \"empty rectangle\", and it's easier to notice than the spots are.",
         pic("The shaded squares are the hole. Every 1 in box 8 is in the L around it",
             cells={"7-4": ("tint", ""), "7-5": ("tint", ""), "8-4": ("tint", ""), "8-5": ("tint", ""),
                    "7-6": ("b", "1"), "8-6": ("b", "1"), "9-4": ("b", "1"), "9-5": ("b", "1")})),
        ("Only one square can lose the digit.", "It's where the box's line meets the far spot's line. Go straight there. If the digit isn't in it, try another line with two spots."),
        ("Ignore the corner of the L.", "The square where the box's row and column cross can have the digit or not. It doesn't matter, because it's on both lines.")],
    cost="Now and then. It takes longer to see than a kite and comes up less often, so look for it after the kites, while you still have the list of rows and columns with two spots.")

# ---------------- 19 colouring ----------------
b = board("colouring"); kills("colouring", "r9c7-4")
b.spots("row 3", 4, "r3c7 r3c9"); b.spots("column 9", 4, "r3c9 r4c9"); b.spots("row 4", 4, "r4c4 r4c9")
b.spots("box 5", 4, "r4c4 r5c5"); b.spots("column 5", 4, "r5c5 r9c5"); b.spots("column 7", 4, "r3c7 r6c7 r7c7 r9c7")
b.need(sum(len(b.where(u, 4)) == 2 for u in ["%s %d" % (k, n) for k in ("row", "column", "box") for n in range(1, 10)]) == 11, "eleven rows, columns and boxes with two 4s")
AM, BL = "r3c7 r4c9 r5c5", "r3c9 r4c4 r9c5"
lesson("colouring", tag="r9c7 sees both colours, so it loses its 4",
    often="Needed in about 1 in 50 puzzles the nine can't finish",
    solo=4, cap="Amber and blue: one of these colours is all 4s, and the other has none. Red: a 4 that sees both colours.",
    board=b, draw=dict(hot=one(4, AM + " " + BL + " r9c7"), base=cells(AM), alt=cells(BL),
                       geo=[seg(a, b, "plain") for a, b in zip("r3c7 r3c9 r4c9 r4c4 r5c5".split(), "r3c9 r4c9 r4c4 r5c5 r9c5".split())]),
    steps=[
        "Only the 4s are shown. Row 3 has just two spots, r3c7 and r3c9. One is the 4 and the other isn't, so give them different colours: amber and blue.",
        "Keep going. Column 9 has just r3c9 and r4c9, so r4c9 is amber. Row 4 has just r4c9 and r4c4, so r4c4 is blue. Box 5 makes r5c5 amber, and column 5 makes r9c5 blue.",
        "Now either all the ambers are 4s or all the blues are. r9c7 sees an amber, r3c7, up its column, and a blue, r9c5, along its row. One of those is a 4, so r9c7 can't be."],
    scan=[
        ("Pick the digit with the most rows, columns and boxes that have exactly two spots.",
         "the 4 has eleven."),
        ("Start at any of them. Colour one spot amber and the other blue.",
         "r3c7 amber, r3c9 blue."),
        ("From each coloured spot, look for another row, column or box with exactly two spots. Give the new spot the other colour. Go on until you run out.",
         "r3c9, r4c9, r4c4, r5c5, r9c5."),
        ("Look for a square with the digit that sees one of each colour, and cross it off.",
         "r9c7 sees r3c7 (amber) and r9c5 (blue).")],
    watch="Only follow a row, column or box with _exactly_ two spots. Column 7 here has four 4s, so r3c7 being wrong wouldn't make r9c7 right. Don't colour across it.",
    tips=[
        ("Check the squares near the ends.", "With only a few squares coloured, a skyscraper or a kite usually finds the same thing. It pays off when the two ends of a long trail come back near each other, so look there first."),
        ("The same colour twice is a jackpot.", "It's rare, but if two squares of one colour are in the same row, column or box, that whole colour is wrong. Every square in it loses the digit, and the other colour is the answer.",
         pic("Two ambers in column 2, so amber is wrong and both blues are right",
             cells={"2-2": ("b", "<s>4</s>"), "2-8": ("a", "4"), "7-8": ("b", "<s>4</s>"), "7-1": ("a", "4"), "9-2": ("b", "<s>4</s>")},
             geo=[mseg("2-2", "2-8", "plain"), mseg("2-8", "7-8", "plain"), mseg("7-8", "7-1", "plain"), mseg("7-1", "9-2", "plain")])),
        ("Use paper.", "News+ can't colour squares. Draw a quick grid, mark one colour with circles and the other with crosses, and you won't lose your place.")],
    cost="Rarely on its own: skyscrapers, kites and finned X-Wings get there first. But it's the best way to learn to follow links from one square to the next, and the chains that come after it are all built on that.")

# ---------------- 20 W-Wing ----------------
b = board("w-wing"); kills("w-wing", "r1c2-3", "r7c3-3")
b.marks(r2c3="36", r7c2="36", r2c9="26", r7c9="56", r1c2="35", r7c3="38"); b.spots("column 9", 6, "r2c9 r7c9")
b.need(len(b.two()) == 15, "fifteen two-mark squares")
lesson("w-wing", tag="Two 3/6s, linked by the 6s in column 9. The 3s go",
    often="Needed in about 1 in 4 puzzles the nine can't finish",
    cap="Amber: two squares that can only be 3 or 6. Ringed: the only two 6s in column 9. Red: the 3s that go.",
    board=b, draw=dict(hot={at("r2c3"): [3, 6], at("r7c2"): [3, 6], at("r2c9"): [6], at("r7c9"): [6], at("r1c2"): [3], at("r7c3"): [3]},
                       base=cells("r2c3 r7c2"), ring=cells("r2c9 r7c9"), wash=["column 9"],
                       geo=[seg("r2c3", "r2c9", "cross", .4), seg("r2c9", "r7c9", by=.4), seg("r7c9", "r7c2", "cross", .4)]),
    steps=[
        "r2c3 and r7c2 are both 3/6. They don't see each other, so they aren't a naked pair. They need something to connect them.",
        "Column 9 has only two spots for its 6: r2c9, in the same row as r2c3, and r7c9, in the same row as r7c2. One of them is the 6.",
        "If it's r2c9, then r2c3 can't be a 6, so it's a 3. If it's r7c9, then r7c2 can't be a 6, so _that's_ a 3. Either way, one of the pair is a 3.",
        "So any square that sees both of them loses its 3. That's r1c2, which is left with a 5, and r7c3, which is left with an 8. You can fill both in."],
    scan=[
        ("Look at the squares with two marks. Find the same two marks twice, in squares that don't see each other.",
         "there are fifteen. r2c3 and r7c2 are both 3/6."),
        ("Look at the squares that see both. Do any have one of the two digits?",
         "r1c2 and r7c3 see both, and each has a 3. So you want a link on the _other_ digit, the 6."),
        ("Find a row or column with exactly two spots for that other digit, where one spot sees the first square and one sees the second.",
         "column 9 has 6s in just r2c9 and r7c9."),
        ("Cross the first digit off every square that sees both of the pair.",
         "the 3s in r1c2 and r7c3.")],
    watch="The link is on one digit, and the _other_ digit is the one that goes. Here the 6s make the link, and the 3s get crossed off. It's easy to cross off the wrong one.",
    tips=[
        ("See what you'd gain first.", "Before you hunt for a link, look at the squares that see both of the pair. If none of them has either digit, there's nothing to win, however good the link is."),
        ("Look for the link along the pair's own rows.", "If the pair is in rows 2 and 7, look for a column whose only two spots are in rows 2 and 7. If it's in columns 3 and 8, look for a row whose only two are in columns 3 and 8. Most W-Wings are linked this way.",
         pic("The pair is in rows 2 and 7. So are column 9's only two 6s",
             cells={"2-3": ("b", "36"), "7-2": ("b", "36"), "2-9": ("r", "6"), "7-9": ("r", "6"), "1-2": ("x", "3"), "7-3": ("x", "3")},
             geo=[trim(mseg("2-3", "2-9", "cross")), trim(mseg("2-9", "7-9")), trim(mseg("7-9", "7-2", "cross"))])),
        ("Try it both ways round.", "One pair gives you two chances: a link on the first digit removes the second, and a link on the second removes the first.")],
    cost="Yes. About a quarter of the puzzles the first nine can't finish need one, and it uses squares you've already picked out for XY-Wings.")

# ---------------- 21 XY-chain ----------------
b = board("xy-chain"); kills("xy-chain", "r1c5-4", "r2c5-4", "r4c6-4", "r5c6-4")
b.marks(r1c6="47", r1c1="17", r4c1="13", r4c5="34", r1c5="45")
XC = "r1c6 r1c1 r4c1 r4c5"
lesson("xy-chain", tag="4, 7, 1, 3, 4: anything that sees both ends loses its 4",
    often="Needed in about 1 in 3 puzzles the nine can't finish",
    cap="Amber: four squares with two marks each. Ringed: the two ends. One of them is a 4. Red: the 4s that go.",
    board=b, draw=dict(hot={**{i: b.c[i] for i in cells(XC)}, **one(4, "r1c5 r2c5 r4c6 r5c6")}, base=cells(XC), ring=cells("r1c6 r4c5"),
                       geo=[seg("r1c6", "r1c1", by=.4), seg("r1c1", "r4c1", by=.4), seg("r4c1", "r4c5", by=.4)]),
    steps=[
        "Start at r1c6, which is 4/7, and suppose it _isn't_ the 4. Then it's the 7.",
        "r1c1 is 1/7 and sees that 7, so it's the 1. r4c1 is 1/3 and sees that 1, so it's the 3. r4c5 is 3/4 and sees that 3, so it's the 4.",
        "So if the first square isn't a 4, the last one is. One of the two ends is a 4, whatever happens.",
        "Any square that sees both ends loses its 4: r1c5, r2c5, r4c6 and r5c6. That leaves r1c5 with only a 5, and you can fill it in."],
    scan=[
        ("Look only at the squares with two marks. Pick one to start from, and choose the digit you're chasing.",
         "r1c6 (4/7), chasing the 4."),
        ("It passes on its other digit. Look for a two-mark square it sees that has that digit.",
         "it passes on 7, and r1c1 (1/7) has one."),
        ("Do the same again from each new square.",
         "r1c1 passes on 1 to r4c1 (1/3). r4c1 passes on 3 to r4c5 (3/4)."),
        ("Stop when a square passes on the digit you're chasing.",
         "r4c5 passes on 4."),
        ("Cross that digit off every square that sees both ends.",
         "four 4s go.")],
    watch="It only works if the last square passes on the digit you started with. r4c1 passes on a 3, so a chain that stopped there would tell you nothing about the 4s. And every square needs exactly two marks: with three, crossing one off doesn't settle it.",
    tips=[
        ("Write down what gets passed on.", "One digit per step is enough. This chain is `4 7 1 3 4`. When the list starts and ends with the same digit, you've got one.",
         pic("4, then 7, 1, 3 and back to 4",
             cells={"1-6": ("r", "47"), "1-1": ("b", "71"), "4-1": ("b", "13"), "4-5": ("r", "34"), "1-5": ("x", "4"), "2-5": ("x", "4"), "4-6": ("x", "4"), "5-6": ("x", "4")},
             geo=[trim(mseg("1-6", "1-1")), trim(mseg("1-1", "4-1")), trim(mseg("4-1", "4-5"))])),
        ("Start from an XY-Wing that didn't work.", "An XY-Wing is a chain of three. When you have two squares and can't find the third, don't stop there. Step on to a fourth, and see if it brings you back."),
        ("Expect four to six squares.", "Three is an XY-Wing, and you've already looked for those. If you've gone past six and you're not back to your digit, start again from another square.")],
    cost="Yes. About one in three of the puzzles the first nine can't finish need one, and it's the easiest long chain to check: read the digits back and see if each one passes to the next.")

# ---------------- 22 AIC ----------------
b = board("aic"); kills("aic", "r1c4-9")
b.marks(r1c4="689", r1c7="58", r9c7="89", r6c7="29", r6c4="29")
b.spots("row 1", 8, "r1c4 r1c7"); b.spots("row 6", 9, "r6c4 r6c7")
b.need(set(b.where("row 1", 9)) == set(cells("r1c4 r1c5")), "row 1's 9s are r1c4 and r1c5")
AC = "r1c4 r1c7 r9c7 r6c7 r6c4"
lesson("aic", tag="r1c4 is the 8, or r6c4 is the 9. Either way r1c4 isn't a 9",
    often="Needed in about 2 in 5 puzzles the nine can't finish",
    cap="Amber: the squares the chain runs through, starting and ending in column 4. Ringed: where it starts. Red: the 9 that goes.",
    board=b, draw=dict(hot={at("r1c4"): [8, 9], at("r1c7"): [8], at("r9c7"): [8, 9], at("r6c7"): [9], at("r6c4"): [9]}, base=cells(AC), ring=cells("r1c4"),
                       geo=[seg("r1c4", "r1c7", by=.4), seg("r1c7", "r9c7", "cross", .4, .13), seg("r9c7", "r6c7", "cross", .4, -.13), seg("r6c7", "r6c4", by=.4)]),
    steps=[
        "Ask one question about r1c4: is it the 8? Row 1 has just two spots for its 8, r1c4 and r1c7.",
        "Suppose it isn't. Then r1c7 is the 8, so r9c7 can't be an 8 and must be the 9. So r6c7 can't be a 9, and row 6's only other spot is r6c4, so that's the 9. And r6c4 sees r1c4, so r1c4 can't be a 9.",
        "Now suppose it is. Then it's an 8, so it isn't a 9 either.",
        "Whatever the answer, r1c4 isn't a 9. That leaves r1c5 as row 1's only spot for its 9, and you can fill it in."],
    scan=[
        ("Pick a square with three marks where one digit has only two spots in its row, column or box.",
         "r1c4 is 6/8/9, and row 1 has just two 8s."),
        ("Suppose that digit _isn't_ there. Follow what has to happen, one step at a time.",
         "not 8 there, so 8 in r1c7, so 9 in r9c7, so not in r6c7, so 9 in r6c4."),
        ("Stop when the trail gets back to a square that sees your first one.",
         "r6c4 is in column 4 with r1c4."),
        ("Cross off anything that can't be true either way.",
         "r1c4 is an 8, or it sees a 9. So it isn't a 9.")],
    watch="Watch how you step. From \"it _is_ this digit\", you can go to any square it sees and say \"so not there\". From \"it _isn't_\", you can only go on if there's exactly one other place for the digit, or one other mark in the square. If there are two, you're guessing.",
    tips=[
        ("Say each step out loud.", "It should go _is, isn't, is, isn't_. The two kinds of step always take turns, so if you find yourself saying \"is\" twice in a row, you've skipped a step or made a mistake."),
        ("Two endings are worth stopping for.", "If both ends are the same digit, every square that sees both ends loses it, as with a kite. If the ends are different digits and see each other, each one loses the other's digit, as on this board.",
         pic("Ends of 8 and 9 that see each other: the 8 end can't be a 9, and the 9 end can't be an 8",
             cells={"1-4": ("r", "68<s>9</s>"), "1-7": ("b", "58"), "9-7": ("b", "89"), "6-7": ("b", "29"), "6-4": ("r", "29")},
             geo=[trim(mseg("1-4", "1-7"), .4), trim(mseg("1-7", "9-7", "cross"), .4), trim(mseg("6-7", "6-4"), .4)])),
        ("Expect five steps.", "The three-step ones already have names, like the skyscraper and the kite, so you'll have found those. The coach stops at five, because longer ones are too easy to get wrong.")],
    cost="Only when nothing else works, and then yes: two in five of the puzzles the first nine can't finish need one somewhere. It's the slowest thing on this site to find, so run everything quicker first.")

assert list(LESSONS) == ORDER
