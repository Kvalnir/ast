# The Advanced lessons: the nine, and the hidden triple beside its pair.
#
# Each is written round one position, from examples.json (triple-examples.json
# for the hidden triple), and node tools/check-lessons.js checks all of them with
# the trainer's engine: the technique really is the next move there, and nothing
# simpler is left on the board.
#
# The prose names squares and counts things, so each lesson first says to the
# board what the prose will say to the reader: b.spots, b.marks, b.empties and
# b.need stop the build if it isn't so. Change an example and those lines tell
# you which sentences to rewrite.
#
# Words. A place on the grid is a "square", never a cell. What's pencilled in it
# is a "mark". A place one digit could go is a "spot". "Row, column or box" is
# spelled out here; "unit" is the trainer's word, defined in the Pencil marks
# lesson, and these pages are read before that one is remembered.
#
# Lines are drawn only where they mean something: a link, or two spots in a row.
# Along a row of full squares a line strikes through every digit it passes, and
# struck digits are the answer here, so pairs and triples have none.
#
# tag is the caption on the cheat sheet's card, which draws the same board small.
#
# The numbers about how often a thing happens come from census.py: 9,600
# generated puzzles, solved simplest move first, in the coach's order.

import json
from board import Board, figure, cells, at, seg, name, andl, WORDS
from mini import mini, seg as mseg, trim, plain

EX = json.load(open("./examples.json"))
def board(key): return Board(EX[key]["state"]["g"], EX[key]["state"]["c"])
def pic(cap, **spec):
    """A small schematic for a tip, and its caption."""
    return (mini(dict(cap=cap, tint=spec.pop("tint", None), **spec)), cap)

LESSONS = []
def lesson(**t):
    b, solo, draw = t.pop("board"), t.get("solo"), t.pop("draw")
    t["figure"] = figure(b.draw(t["cap"], solo=solo, **draw), t["cap"], solo)
    t["small"] = b.small(t["tag"], around=t.pop("around", ()), solo=solo, **dict(draw, wash=[] if solo else draw.get("wash", [])))
    LESSONS.append(t)

# ---------------- 1 pointing pair ----------------
b = board("pointing")
b.empties("box 5", 4, "3689")
b.spots("box 5", 6, "r4c4 r4c5"); b.spots("box 5", 8, "r4c4 r4c6")
b.spots("box 5", 3, "r4c5 r4c6 r6c6"); b.spots("box 5", 9, "r4c4 r4c6 r6c6")
b.spots("row 4", 6, "r4c1 r4c2 r4c3 r4c4 r4c5 r4c8"); b.spots("row 4", 8, "r4c4 r4c6")
b.marks(r4c8="26")
lesson(
    tag="Box 5's 6s are stuck in row 4",
    id="pointing", n="1", family="Box and line", title="Pointing pair", often="Needed in about 1 puzzle in 2",
    look="Inside one box, a digit can only go in one row, or only in one column. That settles where the row or column gets it, so nothing else along the line can be that digit.",
    cap="Amber: the only two squares in box 5 that can be a 6. Red: the 6s that rules out.",
    board=b, draw=dict(hot={**{i: [6] for i in cells("r4c4 r4c5")}, **{i: [6] for i in cells("r4c1 r4c2 r4c3 r4c8")}},
                       base=cells("r4c4 r4c5"), kill={i: [6] for i in cells("r4c1 r4c2 r4c3 r4c8")},
                       wash=["row 4", "box 5"]),
    steps=[
        "Look at box 5, in the middle of the board. It still needs a 6, and only two of its squares can take one: r4c4 and r4c5.",
        "Both are in row 4. You don't know which of them is the 6, and you don't need to. Either way, row 4 gets its 6 inside box 5.",
        "A row only has one 6, so every other 6 in row 4 can be crossed off: r4c1, r4c2, r4c3 and r4c8. That leaves r4c8 with only a 2, and you can fill it in."],
    scan=[
        ("Pick a box with three to six empty squares, and list the digits it's missing.",
         "box 5 has four empty squares. It's missing 3, 6, 8 and 9."),
        ("Take one digit at a time. Find its spots inside the box: are they all in one row, or all in one column?",
         "the 6 fits r4c4 and r4c5, both in row 4. The 8 fits r4c4 and r4c6, also in row 4. The 3 and the 9 can go in row 6 too, so they're out."),
        ("If they are, follow that row or column out of the box in both directions, and cross the digit off wherever you find it.",
         "row 4 has four more 6s to cross off. It has no more 8s, so the 8 gets you nothing.")],
    watch="Most of the digits you find stuck in a line lead nowhere, because there's nothing along the line to cross off. The 8 on this board is one of those. Before you celebrate, check that the digit appears somewhere else in the row or column.",
    tips=[
        ("Look for boxes with one open line.", "If all the empty squares in a box are in the same row or column, every digit it's missing is stuck there. You can check three digits at once.",
         pic("Box 1 can only fit 2, 5 and 8 in row 2, so the rest of row 2 loses them", tint=("row", 2),
             cells={"1-1": ("p", "4"), "1-2": ("p", "7"), "1-3": ("p", "1"), "3-1": ("p", "9"), "3-2": ("p", "3"), "3-3": ("p", "6"),
                    "2-1": ("b", "258"), "2-2": ("b", "25"), "2-3": ("b", "58"),
                    "2-5": ("x", "2"), "2-7": ("x", "58"), "2-9": ("x", "8")})),
        ("Skip a digit both neighbours already have.", "A row runs through three boxes. If the other two already have their 6, there's no 6 left in the row to cross off, so move on."),
        ("Three squares count too.", "It's called a pair, but a digit with three spots in one line of a box works in exactly the same way. About one in ten has three.")],
    auto="Highlight a digit and every square that could hold it lights up, notes included. Go round all nine boxes before you change digit, asking one question: are the lit squares in this box all in one line? If they are, any lit note further along that line can go. You have to remove it by hand: tap the square, choose the Notes tab and tap the digit.")

# ---------------- 2 claiming ----------------
b = board("claiming")
b.empties("row 9", 4, "5689")
b.spots("row 9", 9, "r9c4 r9c6"); b.spots("row 9", 5, "r9c4 r9c5")
b.spots("row 9", 6, "r9c4 r9c5 r9c7"); b.spots("row 9", 8, "r9c4 r9c6 r9c7")
b.spots("box 8", 9, "r7c4 r7c6 r8c4 r9c4 r9c6"); b.spots("box 8", 5, "r9c4 r9c5"); b.marks(r7c6="79")
lesson(
    tag="Row 9's 9s are stuck in box 8",
    id="claiming", n="2", family="Box and line", title="Claiming (line to box)", short="Claiming", often="Needed in about 3 puzzles in 10",
    look="The pointing pair, turned round. In one row or column, a digit can only go inside one box. The line claims that digit, so the rest of the box can't have it.",
    cap="Amber: the only two squares in row 9 that can be a 9. Red: the 9s that rules out.",
    board=b, draw=dict(hot={i: [9] for i in cells("r9c4 r9c6 r7c4 r7c6 r8c4")}, base=cells("r9c4 r9c6"),
                       kill={i: [9] for i in cells("r7c4 r7c6 r8c4")}, wash=["row 9", "box 8"]),
    steps=[
        "Go along row 9, at the bottom. It still needs a 9, and only r9c4 and r9c6 can take one.",
        "Both are in box 8. Row 9 has to get its 9 from one of them, so that's box 8's 9 as well.",
        "Cross the 9 off the rest of box 8: r7c4, r7c6 and r8c4. That leaves r7c6 with only a 7, and you can fill it in."],
    scan=[
        ("Pick a row or column with two to five empty squares, and list the digits it's missing.",
         "row 9 has four empty squares. It's missing 5, 6, 8 and 9."),
        ("Take one digit at a time. Find its spots along the line: are they all in the same box?",
         "the 9 fits r9c4 and r9c6, both in box 8. The 5 fits r9c4 and r9c5, also in box 8. The 6 and the 8 can go in r9c7 as well, which is in box 9, so they're out."),
        ("If they are, cross the digit off the other squares of that box.",
         "box 8 has three more 9s to cross off. It has no more 5s, so the 5 gets you nothing.")],
    watch="It's easy to cross off the wrong squares. Say it to yourself first: \"box 8 gets its 9 from row 9\". The row keeps its 9s, and the rest of the box loses them. With a pointing pair it's the other way round.",
    tips=[
        ("Compare two boxes side by side.", "If a digit can only go in the same two rows of both boxes, those boxes use up both rows. The third box has to use the row that's left. It's the same move, and often easier to see.",
         pic("Boxes 1 and 2 need rows 1 and 2 for their 7s, so box 3's 7 is in row 3",
             cells={"1-1": ("d", "7"), "2-3": ("d", "7"), "1-5": ("d", "7"), "2-4": ("d", "7"),
                    "1-8": ("x", "7"), "2-7": ("x", "7"), "3-7": ("b", "7"), "3-9": ("b", "7")})),
        ("Look for lines with one open box.", "If all the empty squares in a row or column are in the same box, every digit it's missing is claimed, and the rest of that box loses all of them."),
        ("Then look for something to fill in.", "About one claiming move in four gives you a digit straight away, like the 7 in r7c6 here. Check the squares that just lost a mark first.")],
    auto="Keep the same digit highlighted and ask the question the other way round: go along each row and column, looking for one where all the lit squares are in the same box. Pointing asks about a box and claiming asks about a line, but they use the same picture, so do both before you change digit. If a square is left with one note, touch and hold that number on the keypad to fill it in.")

# ---------------- 3 naked pair ----------------
b = board("naked_2")
b.empties("row 5", 6); b.marks(r5c3="38", r5c7="38", r5c5="18", r5c1="139", r5c9="1356", r5c8="1569")
b.need([name(i) for i in b.two() if i // 9 == 4] == ["r5c3", "r5c5", "r5c7"], "three two-mark squares in row 5")
lesson(
    tag="r5c3 and r5c7 are both 3/8",
    id="naked-pair", n="3", family="Pairs and triples", title="Naked pair", often="Needed in about 1 puzzle in 5",
    look="Two squares in the same row, column or box have the same two marks and nothing else. Between them they use up both digits.",
    cap="Amber: two squares that can only be 3 or 8. Red: the 3s and 8s that rules out.",
    board=b, draw=dict(hot={i: [3, 8] for i in cells("r5c1 r5c3 r5c5 r5c7 r5c9")}, base=cells("r5c3 r5c7"),
                       kill={at("r5c1"): [3], at("r5c5"): [8], at("r5c9"): [3]}, wash=["row 5"]),
    steps=[
        "In row 5, r5c3 and r5c7 both have just two marks, and they're the same two: 3 and 8.",
        "One of them is the 3 and the other is the 8. You can't tell which way round, but either way those two squares take both digits.",
        "So no other square in row 5 can be a 3 or an 8. r5c1 and r5c9 lose a 3, and r5c5 loses an 8. That leaves r5c5 with only a 1, and you can fill it in."],
    scan=[
        ("Find the squares with exactly two marks. Ignore everything else for now.",
         "row 5 has three: r5c3 (3/8), r5c5 (1/8) and r5c7 (3/8)."),
        ("Take one, and look along its row, down its column and round its box for another square with the same two marks.",
         "r5c3 and r5c7 match. r5c5 shares the 8, but it isn't a match."),
        ("Cross both digits off every other square in the row, column or box the pair shares.",
         "the pair shares row 5, and three of its other squares have a 3 or an 8.")],
    watch="Both squares must have those two marks _and nothing else_. A 3/8/9 next to a 3/8 isn't a pair, because the 3/8/9 might turn out to be the 9.",
    tips=[
        ("Start inside the boxes.", "More than a third of naked pairs have both squares in the same box. If they're in the same row or column as well, you can clear both the box and the line.",
         pic("The 3/8 pair is in row 5 and in box 4, so both lose their 3s and 8s",
             tint=[("row", 5), ("box", 3)],
             cells={"5-1": ("b", "38"), "5-3": ("b", "38"), "4-2": ("x", "3"), "6-1": ("x", "8"), "6-3": ("x", "38"), "5-6": ("x", "8"), "5-9": ("x", "3")})),
        ("Check every square that drops to two.", "Each time you cross off a mark, a square with three can become a square with two. Look for its match there and then, while you know where it is."),
        ("Skip lines that are nearly full.", "You need at least four empty squares. With three, the pair leaves only one digit for the last square, and you'd have filled that in already.")],
    auto="The highlight only shows one digit at a time, so it can't show you a pair. Turn it off and look for the emptiest-looking squares instead, the ones with two notes. When you find a match, highlight each of its digits in turn to see what there is to remove. Don't run Autofill again afterwards: it brings back every note you've crossed off.")

# ---------------- 4 naked triple ----------------
b = board("naked_3")
b.empties("row 5", 7)
b.marks(r5c1="139", r5c8="13", r5c9="39", r5c7="48", r5c2="4569", r5c3="1346", r5c6="3589")
lesson(
    tag="1/3/9, 1/3 and 3/9 in row 5",
    id="naked-triple", n="4", family="Pairs and triples", title="Naked triple", often="Needed in about 1 puzzle in 30",
    look="A naked pair with one more square. Three squares in the same row, column or box have only three digits between them, though each square needn't have all three.",
    cap="Amber: three squares with only 1, 3 and 9 between them. Red: the marks that rules out.",
    board=b, draw=dict(hot={i: [1, 3, 9] for i in cells("r5c1 r5c2 r5c3 r5c6 r5c8 r5c9")}, base=cells("r5c1 r5c8 r5c9"),
                       kill={at("r5c2"): [9], at("r5c3"): [1, 3], at("r5c6"): [3, 9]}, wash=["row 5"]),
    steps=[
        "In row 5, r5c1 has 1/3/9, r5c8 has 1/3 and r5c9 has 3/9. Put them together and there are only three digits: 1, 3 and 9.",
        "Three squares need three digits, and those are the only three they have. So the 1, the 3 and the 9 all go in those squares, in some order.",
        "Cross them off the rest of row 5: r5c2 loses its 9, r5c3 its 1 and 3, and r5c6 its 3 and 9."],
    scan=[
        ("Pick a row, column or box with six or more empty squares, and ignore every square with four or more marks.",
         "row 5 has seven. Ignoring r5c2, r5c3 and r5c6 leaves four to think about."),
        ("Start from a square with three marks. It names the three digits. Now look for two more squares that have only those digits.",
         "r5c1 names 1, 3 and 9. r5c8 (1/3) and r5c9 (3/9) both fit. r5c7 (4/8) doesn't."),
        ("Nothing? Try the squares with two marks: three of them can make a triple with every digit appearing twice.",),
        ("Cross all three digits off the other squares, including the crowded ones you ignored.",
         "that's where every one of the marks goes.")],
    watch="Count the digits, not the squares. If three squares have four digits between them, it isn't a triple, however neat it looks. Here, r5c7, r5c8 and r5c9 all have just two marks, but between them that's 1, 3, 4, 8 and 9.",
    tips=[
        ("Learn to see the ring.", "1/2, 2/3 and 1/3 is a triple, even though no two of the squares match. About one naked triple in four looks like this, and it's the kind people miss.",
         pic("1/2, 2/3 and 1/3: three squares, three digits", tint=("row", 5),
             cells={"5-1": ("b", "12"), "5-4": ("b", "23"), "5-8": ("b", "13"), "5-3": ("x", "2"), "5-6": ("x", "13"), "5-9": ("x", "3")})),
        ("Finish a near miss.", "When you find a 3/8 next to a 3/8/9, it isn't a pair, but it's two-thirds of a triple. Look for a third square made only of 3, 8 and 9."),
        ("Don't wait for three full squares.", "All three squares having all three marks hardly ever happens. Almost every triple has at least one square with just two.")],
    auto="The highlight can't show you three digits at once, so look for sparse squares instead: a row, column or box where three or four squares have only two or three notes. Check the triple twice before you start tapping. You may have half a dozen notes to remove by hand, and Undo only goes back one at a time.")

# ---------------- 5 hidden pair ----------------
b = board("hidden_2")
b.empties("row 2", 6, "125678")
b.spots("row 2", 1, "r2c5 r2c6"); b.spots("row 2", 2, "r2c5 r2c6"); b.spots("row 2", 6, "r2c5 r2c6 r2c7")
for d in (5, 7, 8): b.need(len(b.where("row 2", d)) == 5, "%d has five spots in row 2" % d)
b.marks(r2c5="125678", r2c6="125678")
for c in (2, 4, 7, 9):
    b.need({1, 2} <= {b.g[i] for i in range(c - 1, 81, 9)}, "column %d has a 1 and a 2" % c)
lesson(
    tag="Row 2's 1 and 2 only fit in r2c5 and r2c6",
    id="hidden-pair", n="5", family="Pairs and triples", title="Hidden pair", often="Needed in about 1 puzzle in 7",
    look="In one row, column or box, two digits can only go in the same two squares. The other marks in those squares hide it.",
    cap="Amber: the only two squares in row 2 that can be a 1 or a 2. Red: everything else in them.",
    board=b, draw=dict(hot={i: [1, 2] for i in cells("r2c5 r2c6")}, base=cells("r2c5 r2c6"),
                       kill={i: [5, 6, 7, 8] for i in cells("r2c5 r2c6")}, wash=["row 2"]), around=["row 2"],
    steps=[
        "Read row 2 digit by digit. The 1 can only go in r2c5 or r2c6. The 2 can only go in r2c5 or r2c6 as well.",
        "Two digits need two squares, and those are the only two they've got. So one square is the 1 and the other is the 2, whatever else is written there.",
        "Cross off everything but the 1 and the 2. That takes out eight marks, two of them 6s, so row 2 has only one place left for its 6: r2c7."],
    scan=[
        ("Pick a row or column with six or more empty squares. Read it by digit, not by square.",
         "row 2 has six. It's missing 1, 2, 5, 6, 7 and 8."),
        ("For each missing digit, write down where it can go.",
         "`1: c5 c6`, `2: c5 c6`, `6: c5 c6 c7`. The 5, the 7 and the 8 have five places each."),
        ("Look for two digits with exactly two places each, and the same two.",
         "the 1 and the 2 match."),
        ("Cross everything else out of those two squares.",
         "r2c5 and r2c6 go from six marks to two.")],
    watch="This one clears the pair's own squares, not the squares around them. That's the opposite of a naked pair. And if both squares already have just those two marks, it _is_ a naked pair, and there's nothing in them to clear.",
    tips=[
        ("Look for two digits that turn up together.", "If the columns crossing your row already have both digits, both are kept out of the same squares. You can spot this without any marks at all.",
         pic("Columns 2, 4, 7 and 9 each have a 1 and a 2, so row 2 can only fit them in columns 5 and 6", tint=("row", 2),
             cells={"2-1": ("p", "4"), "2-3": ("p", "3"), "2-8": ("p", "9"), "2-5": ("b", "12"), "2-6": ("b", "12"),
                    "5-2": ("p", "1"), "9-2": ("p", "2"), "4-4": ("p", "1"), "7-4": ("p", "2"), "3-7": ("p", "1"), "6-7": ("p", "2"), "6-9": ("p", "1"), "8-9": ("p", "2")})),
        ("Look side by side.", "In about three hidden pairs in five, both squares are in the same box as well as the same line. Check the three squares where a line crosses each box first."),
        ("Count the empty squares first.", "With five or fewer, look at the _other_ empty squares instead. They'll be a <a href=\"#naked-pair\">naked pair</a> or a <a href=\"#naked-triple\">naked triple</a>, which removes the same marks and is easier to see.")],
    auto="This is where the highlight really helps, because a hidden pair is about where digits can go. Take the row you're stuck on, highlight each missing digit in turn, and count the lit squares in that row. Two digits that light up the same two squares, and no others, are your pair.")

# ---------------- hidden triple ----------------
# Not one of the nine, so it has no number, but a lesson like the others. The
# board is the first of the gallery's twelve. The figures about how often come
# from harvest_triples.py, which looked for nothing else.
TB = json.load(open("./triple-examples.json"))[0]
b = Board(TB["g"], TB["c"])
b.empties("box 9", 7, "1245789")
b.spots("box 9", 4, "r9c7 r9c8"); b.spots("box 9", 7, "r7c7 r9c7"); b.spots("box 9", 8, "r7c7 r9c7 r9c8")
b.need(len(b.where("box 9", 2)) == 4, "the 2 has four spots")
for d in (1, 5, 9): b.need(len(b.where("box 9", d)) in (2, 3), "%d stays in" % d)
b.marks(r7c7="578", r9c7="2478", r9c8="48")
# Six empty squares, read both ways round. Amber is the hidden triple, 1/2/5 in
# three squares; ringed is the naked triple 3/4/6 the other three are left
# holding. Each strikes the 3 and the 4, and nothing else.
TURN = pic("1, 2 and 5 are hidden in the amber squares. The ringed ones are a naked triple: 3, 4 and 6", tint=("row", 2),
           cells={"2-1": ("b", "12<s>3</s>"), "2-2": ("r", "36"), "2-4": ("b", "25<s>4</s>"),
                  "2-6": ("r", "46"), "2-7": ("b", "125"), "2-9": ("r", "34")})
lesson(
    tag="Box 9's 4, 7 and 8 only fit in three squares",
    id="hidden-triple", family="Pairs and triples", title="Hidden triple", extra_one=True, often="Needed in about 1 puzzle in 90",
    look="A hidden pair with one more digit. In one row, column or box, three digits can only go in the same three squares, hidden among other marks.",
    cap="Amber: the only three squares in box 9 that can hold the 4, the 7 and the 8. Red: everything else in them.",
    board=b, draw=dict(hot={i: [4, 7, 8] for i in TB["cells"]}, base=TB["cells"], kill={at("r7c7"): [5], at("r9c7"): [2]}, wash=["box 9"]), around=["box 9"],
    steps=[
        "Read box 9, at the bottom right, digit by digit. The 4 can only go in r9c7 or r9c8. The 7 can only go in r7c7 or r9c7. The 8 can go in any of those three, and nowhere else.",
        "Three digits need three squares, and those are the only three they've got. So there's no room in them for anything else.",
        "Cross off every other mark in those squares: r7c7 loses its 5 and r9c7 loses its 2."],
    scan=[
        ("Find a row, column or box with seven or more empty squares. Start with the emptiest.",
         "box 9 has seven."),
        ("For each missing digit, write down its spots. Keep the digits with two or three.",
         "the 2 has four spots, so it's out. The other six digits stay in."),
        ("Start from a digit with two spots. Look for two more digits that fit in those two squares plus one other.",
         "the 4 has r9c7 and r9c8. Add r7c7, and the 7 and the 8 fit too."),
        ("Cross everything else out of the three squares.",
         "a 5 and a 2 go.")],
    watch="It hides in the squares you'd skip, the crowded ones. And don't expect every square to have all three digits. In about one triple in four, each digit has only two spots and they overlap in a ring, so no square has more than two of them.",
    tips=[
        ("With six empty squares or fewer, look at the others.", "If three digits fill three squares, the squares left over are a <a href=\"#naked-triple\">naked triple</a> (or a <a href=\"#naked-pair\">naked pair</a>). It removes the same marks, and squares with few marks are easier to see.", TURN),
        ("Go where it's crowded.", "Most people skip the emptiest row or box because it's so full of marks. That's where these are: three in four are in a row, column or box with exactly seven empty squares."),
        ("Leave it until last.", "It's rare and slow to find. Try everything up to the hidden pair first, and come here when a line or box is still nearly empty and nothing else has moved it.")],
    auto="Use the same scan as for the hidden pair. Pick the emptiest row, column or box, highlight each of its missing digits in turn, and count the lit squares inside it. Write the short lists down as you go: you need three of them side by side, and the app only shows you one.")

# ---------------- 6 X-Wing ----------------
b = board("xwing")
b.need(b.placed(3) == 4, "four 3s placed")
b.need(b.lines(3) == {6: "c1 c7", 7: "c1 c4", 9: "c1 c7"}, "the rows with two 3s")
b.spots("row 8", 3, "r8c1 r8c3 r8c4 r8c7 r8c8"); b.spots("row 5", 3, "r5c1 r5c3 r5c7 r5c8")
b.spots("column 1", 3, "r5c1 r6c1 r7c1 r8c1 r9c1"); b.spots("column 7", 3, "r5c7 r6c7 r8c7 r9c7")
SOLO = lambda b, d: {i: [d] for i in range(81) if d in b.c[i]}
XK = cells("r5c1 r7c1 r8c1 r5c7 r8c7")
lesson(
    tag="Rows 6 and 9 both have their 3s in columns 1 and 7",
    id="x-wing", n="6", family="Single digit", title="X-Wing", often="Needed in about 1 puzzle in 30",
    look="Two rows each have exactly two spots for a digit, and the spots line up in the same two columns. It works with rows and columns swapped, too.",
    solo=3, cap="Amber: the only 3s in rows 6 and 9, lined up in columns 1 and 7. Red: the 3s that rules out.",
    board=b, draw=dict(hot={i: [3] for i in cells("r6c1 r6c7 r9c1 r9c7") + XK}, base=cells("r6c1 r6c7 r9c1 r9c7"), kill={i: [3] for i in XK}, wash=["row 6", "row 9"],
                       geo=[seg("r6c1", "r6c7"), seg("r9c1", "r9c7"), seg("r6c1", "r9c1", "cross"), seg("r6c7", "r9c7", "cross")]),
    steps=[
        "Only the 3s are shown. Row 6 has two spots, r6c1 and r6c7. Row 9 has two as well, r9c1 and r9c7, directly below.",
        "If row 6's 3 is on the left, row 9's has to be on the right, and the other way round. Either way, columns 1 and 7 both get their 3 from these two rows.",
        "So every other 3 in columns 1 and 7 can go: r5c1, r7c1, r8c1, r5c7 and r8c7. That leaves row 7 with only one place for its 3: r7c4."],
    scan=[
        ("Pick one digit and stay with it.",
         "the 3. Four are already placed, so five rows still need one."),
        ("Go down the rows. Write down each one with exactly two spots, and which columns they're in.",
         "`r6: c1 c7`, `r7: c1 c4`, `r9: c1 c7`. Rows 5 and 8 have more than two."),
        ("Look for two rows with the same two columns.",
         "rows 6 and 9. Row 7 shares column 1, but not column 7."),
        ("Cross the digit off the rest of both columns.",
         "five 3s go."),
        ("Nothing? Do it again with columns, looking for two that share the same two rows. Then move to the next digit.",)],
    watch="Each row must have _exactly_ two spots. Row 8 on this board has spots in columns 1 and 7 as well, but it has three more besides, so it proves nothing. This is the most common mistake with X-Wings.",
    tips=[
        ("Check the columns too.", "Two X-Wings in five only show up when you count down the columns. It's the same picture on its side: two columns with two spots each, and the rows lose the rest.",
         pic("Columns 2 and 7 have two 6s each, in rows 6 and 7, so the rest of those rows lose theirs",
             cells={"6-2": ("b", "6"), "7-2": ("b", "6"), "6-7": ("b", "6"), "7-7": ("b", "6"), "6-4": ("x", "6"), "6-8": ("x", "6")},
             geo=[mseg("6-2", "7-2"), mseg("6-7", "7-7"), mseg("6-2", "6-7", "cross"), mseg("7-2", "7-7", "cross")])),
        ("Start with digits you've placed three to five times.", "There are only a few rows left to count, and three X-Wings in four are on one of those digits. Once a digit has been placed six times, a single always gets there first."),
        ("Keep the list.", "The same rows with two spots are what a <a href=\"#skyscraper\">skyscraper</a> is made of, and those come up more than three times as often. Check for both before you change digit.")],
    auto="Highlight the digit and you're looking at exactly this picture. Count the lit squares in each row, then in each column. The app can't mark a pattern for you, so write the two rows and two columns down before you switch to Notes and start removing.")

# ---------------- 7 swordfish ----------------
# census.py chose this one (`python3 census.py swordfish`).
b = board("swordfish")
b.need(b.placed(5) == 3, "three 5s placed")
b.need(b.lines(5, upto=3) == {4: "c3 c7", 5: "c6 c7", 7: "c2 c3 c9", 8: "c3 c6 c7"}, "the rows with two or three 5s")
b.spots("column 3", 5, "r4c3 r7c3 r8c3 r9c3"); b.spots("column 6", 5, "r5c6 r8c6 r9c6"); b.spots("column 7", 5, "r4c7 r5c7 r6c7 r8c7")
SB, SK = cells("r4c3 r4c7 r5c6 r5c7 r8c3 r8c6 r8c7"), cells("r7c3 r9c3 r9c6 r6c7")
lesson(
    tag="Rows 4, 5 and 8 keep their 5s in columns 3, 6 and 7",
    id="swordfish", n="7", family="Single digit", title="Swordfish", often="Needed in about 1 puzzle in 150",
    look="An X-Wing with one more row. Three rows each have two or three spots for a digit, and all of them fall in the same three columns.",
    solo=5, cap="Amber: every 5 in rows 4, 5 and 8. They only use columns 3, 6 and 7. Red: the 5s that rules out.",
    board=b, draw=dict(hot={i: [5] for i in SB + SK}, base=SB, kill={i: [5] for i in SK}, wash=["row 4", "row 5", "row 8"],
                       geo=[seg("r4c3", "r4c7"), seg("r5c6", "r5c7"), seg("r8c3", "r8c7"),
                            seg("r4c3", "r8c3", "cross"), seg("r5c6", "r8c6", "cross"), seg("r4c7", "r8c7", "cross")]),
    steps=[
        "Only the 5s are shown. Row 4 has spots in columns 3 and 7, row 5 in columns 6 and 7, and row 8 in columns 3, 6 and 7.",
        "That's three rows, and only three columns between them. Each row needs a 5, and no column can have two. So the three rows use up all three columns.",
        "Every other 5 in columns 3, 6 and 7 can go: r7c3, r9c3, r9c6 and r6c7."],
    scan=[
        ("Pick a digit that's been placed three times or fewer. With four or more, an X-Wing or a single always does the same job.",
         "the 5 has been placed three times."),
        ("Write down every row with two or three spots, and which columns they're in.",
         "`r4: c3 c7`, `r5: c6 c7`, `r7: c2 c3 c9`, `r8: c3 c6 c7`."),
        ("Look for three rows that use only three columns between them.",
         "rows 4, 5 and 8 use columns 3, 6 and 7. With row 7 in place of row 8, it's five columns."),
        ("Cross the digit off the rest of those three columns.",
         "four 5s go."),
        ("Nothing? Try three columns that share three rows.",)],
    watch="Every spot in all three rows has to be in those three columns. One stray spot in a fourth column and it proves nothing. And run the quicker scans again before you act on one: a pointing pair you missed is far more likely than a swordfish.",
    tips=[
        ("Let two rows name the columns.", "Find two rows with two spots each that share one column. Between them they give you three columns. Now you only need one more row that fits inside those three.",
         pic("Rows 2 and 5 name columns 2, 5 and 8. Row 9 fits inside them",
             cells={"2-2": ("b", "4"), "2-5": ("b", "4"), "5-5": ("b", "4"), "5-8": ("b", "4"), "9-2": ("b", "4"), "9-8": ("b", "4"),
                    "4-2": ("x", "4"), "7-5": ("x", "4"), "3-8": ("x", "4")},
             geo=[mseg("2-2", "2-5"), mseg("5-5", "5-8"), mseg("9-2", "9-8"),
                  mseg("2-5", "5-5", "cross"), mseg("5-8", "9-8", "cross"), mseg("2-2", "9-2", "cross")])),
        ("Start from your X-Wing list.", "You already have the rows with exactly two spots. About half of all swordfish use only those, so try them before you add the rows with three."),
        ("Rule digits out fast.", "If fewer than three rows have two or three spots, there's no swordfish by rows for that digit. Most digits go in a few seconds.")],
    auto="Highlight the digit and use the same counts as for the X-Wing. Write the three rows and three columns down before you start, because there can be a lot of notes to tap off, and it's hard to put right if you lose your place halfway.")

# ---------------- 8 skyscraper ----------------
b = board("skyscraper")
b.need(b.lines(4) == {3: "c4 c7", 9: "c4 c8"}, "the rows with two 4s")
b.spots("column 7", 4, "r3c7 r7c7"); b.spots("column 8", 4, "r1c8 r7c8 r9c8")
b.need(b.placed(4) == 5, "five 4s placed")
lesson(
    tag="Rows 3 and 9 share column 4. One of the ringed ends is a 4",
    id="skyscraper", n="8", family="Single digit", title="Skyscraper", often="Needed in about 1 puzzle in 9",
    look="An X-Wing that only lines up at one end. Two rows each have exactly two spots for a digit. One end of each is in the same column, and the other two ends do the work.",
    solo=4, cap="Amber: the only 4s in rows 3 and 9. Ringed: the loose ends. Red: the 4s that rules out.",
    board=b, draw=dict(hot={i: [4] for i in cells("r3c4 r3c7 r9c4 r9c8 r1c8 r7c7")}, base=cells("r3c4 r3c7 r9c4 r9c8"), ring=cells("r3c7 r9c8"),
                       kill={i: [4] for i in cells("r1c8 r7c7")}, wash=["row 3", "row 9"],
                       geo=[seg("r3c4", "r3c7"), seg("r9c4", "r9c8"), seg("r3c4", "r9c4", "cross")]),
    steps=[
        "Only the 4s are shown. Row 3 has two spots, r3c4 and r3c7. Row 9 has two, r9c4 and r9c8. They line up in column 4, but not at the other end.",
        "Column 4 can't have two 4s. So at least one of the rows has its 4 at the other end. Those are the loose ends: r3c7 and r9c8. One of them is a 4, and maybe both.",
        "Any square that sees _both_ loose ends can't be a 4: r1c8 and r7c7. That leaves r3c7 as the only 4 in column 7, so you can fill it in."],
    scan=[
        ("Take the list you made for the X-Wing: the rows with exactly two spots for one digit.",
         "`r3: c4 c7`, `r9: c4 c8`."),
        ("Find two rows that share one column but not the other. The spots that don't line up are the loose ends.",
         "both have column 4. The loose ends are r3c7 and r9c8."),
        ("Check that the loose ends' columns run through the same three boxes. If they don't, nothing sees both, so move on.",
         "columns 7 and 8 both run through boxes 3, 6 and 9."),
        ("In each loose end's box, look down the column the _other_ loose end is in. Cross the digit off there.",
         "r3c7 is in box 3, where column 8 has a 4 in r1c8. r9c8 is in box 9, where column 7 has a 4 in r7c7."),
        ("Nothing? Do the same with columns.",)],
    watch="Both rows need _exactly_ two spots. After that, check the ends. If they line up at both ends, it's an X-Wing. If the loose ends are in the same box, the digit is stuck in that box, and a pointing pair does the job.",
    tips=[
        ("Only four squares can ever lose the digit.", "They're in the two loose ends' boxes, two in each. Look at those four before anything else. If none of them has the digit, there's nothing to gain.",
         pic("The loose ends are ringed. Only the four red squares see both",
             cells={"3-4": ("b", "4"), "9-4": ("b", "4"), "3-7": ("r", "4"), "9-8": ("r", "4"),
                    "1-8": ("x", "4"), "2-8": ("x", "4"), "7-7": ("x", "4"), "8-7": ("x", "4")},
             geo=[mseg("3-4", "3-7"), mseg("9-4", "9-8"), mseg("3-4", "9-4", "cross")])),
        ("If you only learn one of these, learn this.", "It comes up more than three times as often as the X-Wing, from the same list. And two times in three it gives you a digit to fill in straight away."),
        ("Don't stop at rows.", "Two skyscrapers in five are lying on their side: two columns with two spots each, sharing one row. The loose ends are then in different rows.")],
    auto="You find this during the X-Wing scan, so check for both while the digit is still highlighted. Write the four squares down, work out which squares see both loose ends, then tap those notes off. If a square is left with one note, touch and hold that number on the keypad to fill it in.")

# ---------------- 9 XY-Wing ----------------
b = board("xy_wing")
b.marks(r5c7="15", r7c7="19", r6c8="59", r7c8="149"); b.need(len(b.two()) == 19, "nineteen two-mark squares")
# The two layouts, which are the only two: a wing either shares the hinge's box
# or it doesn't, and if neither does there is one along each of its lines. The
# shares come from harvest_wings.py.
STRIP = pic("In a strip: five squares could lose the Z",
            cells={"2-2": ("b", "XY"), "3-1": ("r", "XZ"), "2-8": ("r", "YZ"),
                   "2-1": ("x", "Z"), "2-3": ("x", "Z"), "3-7": ("x", "Z"), "3-8": ("x", "Z"), "3-9": ("x", "Z")},
            geo=[trim(mseg("2-2", "3-1")), trim(mseg("2-2", "2-8"))])
CORNER = pic("Round a corner: only one square could",
             cells={"2-2": ("b", "XY"), "8-2": ("r", "XZ"), "2-8": ("r", "YZ"), "8-8": ("x", "Z")},
             geo=[trim(mseg("2-2", "8-2")), trim(mseg("2-2", "2-8"))])
lesson(
    tag="Hinge 1/5, wings 1/9 and 5/9, so r7c8 loses its 9",
    id="xy-wing", n="9", family="Chain", title="XY-Wing", often="Needed in about 1 puzzle in 13",
    look="Three squares with two marks each, and three digits between them. One square, the hinge, sees the other two, the wings. The wings don't see each other, but they share a digit the hinge doesn't have.",
    cap="Amber: the hinge. Ringed: the two wings, which share a 9. Red: the 9 that rules out.",
    board=b, draw=dict(hot={at("r5c7"): [1, 5], at("r7c7"): [1, 9], at("r6c8"): [5, 9], at("r7c8"): [9]}, base=cells("r5c7"), ring=cells("r7c7 r6c8"),
                       kill={at("r7c8"): [9]}, geo=[seg("r5c7", "r7c7", by=.36), seg("r5c7", "r6c8", by=.36)]),
    steps=[
        "The hinge is r5c7, with 1/5. It sees r7c7 (1/9) down its column and r6c8 (5/9) in its box. Those are the wings. Each shares one digit with the hinge, and both have a 9.",
        "Try the hinge both ways. If it's the 1, then r7c7 can't be 1, so it's the 9. If it's the 5, then r6c8 can't be 5, so that's the 9.",
        "Either way, one of the wings is a 9. r7c8 sees both of them, along row 7 and up column 8, so it can't be a 9."],
    scan=[
        ("Look only at the squares with two marks. Nothing else can be part of one.",
         "there are nineteen. On the Play page, the *two-mark* button fades out the rest."),
        ("Take two that see each other and share one digit.",
         "r5c7 (1/5) and r7c7 (1/9) share the 1."),
        ("Drop the digit they share. The two that are left tell you what the third square has to be.",
         "dropping the 1 leaves 5 and 9, so you're looking for a 5/9."),
        ("Look for that square where it sees just one of your two. The one it sees is the hinge.",
         "r6c8 is a 5/9. It sees r5c7, in the same box, but not r7c7."),
        ("Cross the digit the hinge doesn't have off every square that sees both wings.",
         "that's the 9 in r7c8.")],
    watch="The hinge must see both wings, and the wings must not see each other. If all three squares see each other, it's a naked triple. And check which digit you're removing: it's the one the hinge _doesn't_ have.",
    tips=[
        ("Work one strip of three boxes at a time.", "In about four XY-Wings in five, one wing is in the hinge's own box and the other is along its row or column. All three squares are in the same strip of three boxes, so do the three strips across, then the three down.", STRIP),
        ("Then look round the corner.", "In the other one in five, a wing is along the hinge's row and the other is down its column. They make three corners of a rectangle, and only the fourth corner can lose the digit. Check that square first.", CORNER),
        ("Count the squares with two marks.", "A board that needs an XY-Wing usually has fifteen or more of them. If there are only a handful, look for something else.")],
    auto="Work backwards from the digit that goes. Highlight one digit and ignore every lit square with three or more notes. The few that are left are the possible wings. Take two that can't see each other, read the other note in each, and look for a square with exactly those two notes that sees both. That's the hinge.")
