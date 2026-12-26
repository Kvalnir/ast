# The master tier's thirteen, in short. Shared by the lesson page (master_build.py),
# the cheat sheet (master_cheatsheet.py) and the gallery (master_gallery.py), so
# a technique is described in one place and the three can't drift into three
# accounts of it. The lessons themselves, each told on a board of its own, are in
# master_lesson_data.py; this is what is true of the pattern on any board.
#
# Fields:
#   id/anchor  matches SudokuMaster.LESSON in assets/js/master.js: the coach
#              links to master.html#<id>, so changing one means changing both
#   key        the engine's name for it, and its key in the two example files
#   n          the number in the running order, continuing the Advanced nine
#   family     Uniqueness / Single digit / Chain, the same three the site uses, after
#              A size up: the four that are one of the Advanced nine with one more
#   what       one or two sentences: the pattern. The line under a lesson's title
#   find       the scan that turns it up      (cheat sheet)
#   kill       what it earns you              (cheat sheet)
#   guard      how it goes wrong              (cheat sheet and gallery)
#   why        the argument, for rebuilding it at the board (cheat sheet, folded)
#
# Words, as in lesson_data.py: "square" and never cell, "mark", "spot", and "row,
# column or box" spelled out.

ORDER = ["naked-quad", "hidden-quad", "xyz-wing", "jellyfish",
         "unique-rectangle", "bug", "finned-fish", "kite", "empty-rectangle",
         "colouring", "w-wing", "xy-chain", "aic"]

TECH = {
    "naked-quad": dict(
        id="naked-quad", key="naked_quad", n="10", family="A size up", title="Naked quad",
        what="A naked triple with one more square. Four squares in the same row, column or box have only four digits between them, though each square needn't have all four.",
        find="A row, column or box with eight or nine empty squares. Leave out any with five marks or more, and look for four that stick to the same four digits.",
        kill="All four digits, from <b>every other square</b> in that row, column or box.",
        guard="<b>Count the digits, not the squares.</b> Four neat squares with five digits between them prove nothing.",
        why="Four squares need four digits, and those are the only four they have. So all four digits go there, in some order, and no other square in that row, column or box can have one."),

    "hidden-quad": dict(
        id="hidden-quad", key="hidden_quad", n="11", family="A size up", title="Hidden quad",
        what="A hidden triple with one more digit. In one row, column or box, four digits can only go in the same four squares, hidden among other marks.",
        find="A row, column or box with all nine squares empty. List each digit's spots, and look for four digits that share four squares.",
        kill="Every <b>other</b> mark in those four squares.",
        guard="One spot outside the four squares, for <b>any</b> of the four digits, and it isn't one. And the four digits stay: it's the others that go.",
        why="Four digits need four squares, and those are the only four they've got. So there's no room in them for anything else."),

    "xyz-wing": dict(
        id="xyz-wing", key="xyz_wing", n="12", family="A size up", title="XYZ-Wing",
        what="An XY-Wing whose hinge has the third digit as well. The hinge has three marks, and each wing has two of them. One digit is in all three squares, and one of the three has to be it.",
        find="A square with three marks, and one in its box with two of the three. Then another with a different two, along the hinge's row or column.",
        kill="The digit all three have, from the squares that see <b>all three</b>: where the far wing's line crosses the hinge's box. That's two at most.",
        guard="Seeing both wings <b>isn't enough</b>. The digit might be in the hinge, so a square has to see that too.",
        why="The hinge has three digits. If it's the one the first wing also has, that wing is the shared digit. If it's the one the second wing has, that wing is. And if it's neither, it's the shared digit itself. So one of the three always is, and a square that sees all three can't be."),

    "jellyfish": dict(
        id="jellyfish", key="jellyfish", n="13", family="A size up", title="Jellyfish",
        what="A swordfish with one more row. Four rows each have two, three or four spots for a digit, and all of them fall in the same four columns. Or the same, with rows and columns swapped.",
        find="A digit that's been placed once or not at all. List its rows with four spots or fewer, and look for four that use only four columns between them.",
        kill="The digit, from <b>the rest of those four columns</b>.",
        guard="<b>One stray spot in a fifth column</b> and it proves nothing. And with the digit placed twice or more, a smaller fish always does the same job.",
        why="Each of the four rows needs the digit, and no column can have it twice. Four rows, and only four columns, means each of those columns gets its digit from one of those rows. So the rest of the column can't have it."),

    "unique-rectangle": dict(
        id="unique-rectangle", key="unique_rect", n="14", family="Uniqueness",
        title="Unique rectangle",
        what="Four squares at the corners of a rectangle, in just two boxes, can all hold the same two digits. If that were all they held, the puzzle would have two solutions, so it can't be.",
        find="A naked pair inside one box. Follow its two lines across the board for a third square with the same two marks, then look at the fourth corner.",
        kill="If only the fourth corner has extra marks, <b>both pair digits</b> from that corner. If two corners have the same one extra digit, <b>that digit</b> from every square that sees both.",
        guard="<b>Two boxes, not four.</b> With the corners in four boxes, swapping the digits would break the boxes, so there's nothing to rule out.",
        why="If all four corners held only A and B, you could swap every A with every B and each row, column and box would still work. That's two solutions, and a proper puzzle has one. So something has to stop the swap, and the only thing that can is an extra mark in a corner."),

    "bug": dict(
        id="bug", key="bug", n="15", family="Uniqueness", title="BUG+1",
        what="Every empty square on the board is down to two marks, except one, which has three. One of its three digits has to be the answer, and you can tell which by counting.",
        find="Late in a hard puzzle, the one square that still has three marks when every other has two.",
        kill="Nothing to delete: <b>fill in</b> the digit that appears three times in that square's row, column and box.",
        guard="It has to be the <b>only</b> square with more than two marks. And if some digit appears just once in a row, column or box, that's a single you've missed.",
        why="Take that digit out, and every empty square has two marks and every missing digit has two spots in each row, column and box. In a grid like that you could switch every square to its other mark and it would work just as well, so it can't have one solution. This puzzle has, so the digit stays."),

    "finned-fish": dict(
        id="finned-fish", key="finned", n="16", family="Single digit",
        title="Finned X-Wing",
        what="An X-Wing with a spot too many. One of its two rows (or columns) has one or two extra spots, all in the same box as one of the corners. Those are the fins.",
        find="An X-Wing you gave up on because one line had three or four spots. Check whether the extras are all in one corner's box.",
        kill="The digit, from the corner's crossing line, <b>only inside the fins' box</b>. That's two at most.",
        guard="<b>All the fins in one box.</b> If the extras are in different boxes, nothing sees all of them. And outside that box, the crossing lines keep their digits.",
        why="If the fins are all wrong, it's a plain X-Wing and the crossing line loses its other spots. If one of the fins is right, its box has the digit, and the rest of the box loses it. A square that's in the crossing line and in the box loses it both ways."),

    "kite": dict(
        id="kite", key="kite", n="17", family="Single digit", title="2-string kite",
        what="A row and a column each have exactly two spots for a digit, and one spot from each is in the same box. The other two ends do the work.",
        find="From your list of lines with two spots, a row and a column that both have one in the same box.",
        kill="The digit, from the <b>one square</b> that sees both far ends: where the row end's column crosses the column end's row.",
        guard="The near ends must be two different squares in one box. If they're in the same row or column instead, it's a <b>skyscraper</b>.",
        why="The near ends share a box, so they can't both be the digit. At least one is wrong, and its line's digit is then at the far end. So one of the far ends is the digit, and a square that sees both can't be."),

    "empty-rectangle": dict(
        id="empty-rectangle", key="empty_rect", n="18", family="Single digit",
        title="Empty rectangle",
        what="In one box, a digit's spots are all in one row and one column, like an L. Add a line with exactly two spots that meets one of them, and a square on the other loses the digit.",
        find="A box where a digit's spots make an L. Follow one arm out of the box to a line that crosses it and has exactly two spots.",
        kill="The digit, from the <b>one square</b> where that line's other spot meets the L's other arm.",
        guard="The spots must need both arms. If they're all in one row or column, it's a <b>pointing pair</b>, which is simpler.",
        why="The box's digit is on one arm or the other. If the crossing line's near spot is the digit, that arm is used up, so the box uses the other arm. If it isn't, the far spot is the digit. The square where the two meet loses it both ways."),

    "colouring": dict(
        id="colouring", key="colouring", n="19", family="Single digit",
        title="Simple colouring",
        what="Follow one digit through every row, column and box where it has exactly two spots, colouring the spots in turn. One colour is all right and the other is all wrong.",
        find="The digit with the most two-spot rows, columns and boxes. Colour from one to the next, changing colour each time.",
        kill="The digit, from any square that sees <b>both colours</b>. Or, if two squares of one colour see each other, from <b>every square of that colour</b>.",
        guard="Only follow rows, columns and boxes with <b>exactly</b> two spots. One with three doesn't link anything.",
        why="With two spots, one is the digit and the other isn't, so right and wrong take turns along the trail. One colour is all right, though you don't know which. A square that sees both is next to a right one whichever it is. And two right ones can't be in the same row, column or box."),

    "w-wing": dict(
        id="w-wing", key="w_wing", n="20", family="Chain", title="W-Wing",
        what="Two squares have the same two marks but don't see each other. Somewhere else, a row, column or box has exactly two spots for one of those digits, and each spot sees one of the pair.",
        find="The same two marks in two squares that don't see each other. Then a line with exactly two spots for one of the digits, one spot in sight of each.",
        kill="The <b>other</b> digit, from every square that sees both of the pair.",
        guard="It's easy to cross off the wrong one. The digit that makes the link stays, and the <b>other</b> digit goes.",
        why="Say the pair is A/B and the link is on B. One of the link's two spots is a B, and whichever it is, the pair square it sees can't be B, so that one's an A. Either way, one of the pair is an A, and nothing that sees both can be."),

    "xy-chain": dict(
        id="xy-chain", key="xy_chain", n="21", family="Chain", title="XY-chain",
        what="A trail of squares with two marks each. Each one sees the next and shares a digit with it, and the trail ends on the digit it started with.",
        find="A square with two marks. Chase one digit, step to a two-mark square that has the other, and keep going until you're back to the digit you're chasing.",
        kill="The digit you chased, from every square that sees <b>both ends</b>.",
        guard="It has to come back to the <b>same digit</b>, and every square in it needs <b>exactly two</b> marks.",
        why="If the first square isn't the digit you're chasing, it's its other one. So the next square can't be that, and has to be its own other one, and so on, until the last square has to be the digit you're chasing. So one of the two ends is."),

    "aic": dict(
        id="aic", key="aic", n="22", family="Chain", title="AIC",
        what="Short for alternating inference chain. Suppose something isn't true, follow what has to happen, and see what comes out the same either way. Most of the others on this tier are short ones of these.",
        find="A square with three marks where one digit has only two spots in its row, column or box. Suppose it isn't there, and follow it round.",
        kill="Whatever can't be true either way. If the ends are the same digit, that digit goes from squares that see both.",
        guard="From \"it isn't\", you can only go on if there's <b>exactly one</b> place or mark left. If there are two, you're guessing.",
        why="Two spots, or two marks, make a <b>strong link</b>: if one's wrong, the other's right. Two squares that see each other make a <b>weak link</b>: if one's right, the other's wrong. Take turns, start and finish with a strong one, and at least one of the two ends has to be true."),
}

# Typed the way it reads, set the way it prints.
for _t in TECH.values():
    for _k in ("what", "find", "kill", "guard", "why"):
        _t[_k] = _t[_k].replace("'", "&rsquo;").replace(' "', " &ldquo;").replace('"', "&rdquo;")
