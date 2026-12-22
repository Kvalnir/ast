import json, re, engine
import shell
from cheatsheet import TECH as CRIB          # the small figures on the first view are the cheat sheet's
from mini import seg as mseg, trim, mini as minifig, lines as geolines   # build.py has its own seg(); these draw the small figure

ex = json.load(open("./examples.json"))
def rc(i): return (i//9, i%9)
def cell(r,c): return r*9+c
def seg(a, b, cls="lead"):
    (r1,c1),(r2,c2) = rc(a), rc(b)
    return {"x1":c1+0.5,"y1":r1+0.5,"x2":c2+0.5,"y2":r2+0.5,"cls":cls}

CASES = []

# Where the patterns sit when they are the move, as tools/census.py prints it:
# 9,600 generated puzzles walked in the trainer's order. Said in words below.
MOVES = dict(puzzles="9,600", claim="one claiming move in seven", xw_col="two X-Wings in every five",
             sf=64, sf_twos=31, hp="1,715", hp_six="1,053", hp_five=662, hp_lines="Nine in ten")

# The hidden pair's other side. With n open squares in the unit, a hidden pair
# leaves a naked subset of n - 2 on the rest, striking the same marks; the
# hidden triple's "Where to look" says the same one square on.
PAIR_WHERE = f"""
  <div class="cols">
  <p>Count the empty squares in the unit. The squares outside a hidden pair can only hold the unit&rsquo;s other missing digits, and there are exactly as many of those digits as there are squares. So with four empty squares, the other two are a <a href="#naked-pair">naked pair</a>, and with five, the other three are a <a href="#naked-triple">naked triple</a>. Either one removes the same marks as the hidden pair, and you&rsquo;ll find it by looking for sparse squares. With six or more empty squares, the rest of the unit is four squares or more, too many to spot, so you have to find the pair digit by digit.</p>
  <p>In {MOVES["puzzles"]} generated puzzles, a hidden pair was the simplest move left {MOVES["hp"]} times. Of those, {MOVES["hp_six"]} were in a unit with six or more empty squares and the other {MOVES["hp_five"]} in a unit with five. {MOVES["hp_lines"]} were in a row or column rather than a box, so check rows and columns first.</p>
  </div>"""

# ---------------- 02 pointing ----------------
m = ex["pointing"]["move"]; st = ex["pointing"]["state"]
CASES.append(dict(
    id="pointing", family="Box and line", n="1",
    title="Pointing pair",
    look="Inside one box, every place a digit can go is in the same row or column.",
    mode="full", key=[m["digit"]], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[m["digit"]],
    tint=[("unitbox", engine.BOXES[engine.box(m["base"][0])]), ("unitline", engine.ROWS[8])],
    geo=[seg(m["base"][0], m["base"][1])],
    steps=[
        "Look at the bottom-left box. The only places a 5 can still go in that box are <b>r9c1</b> and <b>r9c3</b>.",
        "The box has to have a 5 somewhere, so its 5 is definitely in row 9.",
        "So no other square in row 9 can be a 5. <b>r9c4</b> loses its 5 and becomes 1/4."],
    scan=[
        "Work one box at a time, starting with boxes that have three to five empty cells. Nearly full boxes rarely give you anything, and nearly empty ones have too much going on.",
        "Note which digits the box is still missing. A box missing 1, 4, 5 and 9 gives you four digits to check.",
        "For each missing digit, find where it can go <i>inside that box only</i>. Two or three cells is what you&rsquo;re looking for.",
        "Check whether those cells are all in one row or all in one column. If they are, the digit is locked to that line.",
        "Follow the line out of the box in both directions and look for that digit in the marks. Those are your eliminations."],
    auto="News lets you highlight one digit at a time, which is exactly the view this technique needs: every square holding that digit turns green, and so does every <i>note</i> of it, so you&rsquo;re seeing everywhere the digit can go. Highlight the digit and go through the nine boxes asking one question: are the lit squares in this box all in one row or one column? If they are, follow that line out of the box. Any lit note out there can go. Finish all nine boxes before you switch digits, because changing the highlight costs a tap and getting your bearings again costs more. Remove each note by hand: tap the square, choose the Notes tab and tap the digit off. Automatically Remove Notes won&rsquo;t do it for you, because it only acts when you enter an answer.",
    watch="A digit locked to one line inside a box is very common and usually gets you nothing. It&rsquo;s only a move if the same digit still appears somewhere else along that line. Make sure there&rsquo;s something to eliminate <i>before</i> you spend time checking the pattern."))

# ---------------- 03 claiming ----------------
m = ex["claiming"]["move"]; st = ex["claiming"]["state"]
CASES.append(dict(
    id="claiming", family="Box and line", n="2",
    title="Claiming (line to box)", short="Claiming",
    look="In one row or column, every place a digit can go is inside the same box.",
    mode="full", key=[m["digit"]], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[m["digit"]],
    tint=[("unitline", engine.ROWS[7]), ("unitbox", engine.BOXES[6])],
    geo=[seg(m["base"][0], m["base"][1])],
    steps=[
        "Same puzzle, one move later. In row 8 the only cells that can still be 1 are <b>r8c1</b> and <b>r8c2</b>.",
        "Both are in the bottom-left box. Row 8&rsquo;s 1 has to be one of them, so the box&rsquo;s 1 is one of them too.",
        "Every other cell in the box loses its 1: <b>r9c1</b> and <b>r9c3</b> go from 1/5/9 down to 5/9."],
    scan=[
        "Pick a row or column with four or fewer empty cells. That&rsquo;s where a digit is most likely to be squeezed into one box.",
        "List the digits that line still needs.",
        "For each one, find where it can go along the line. If those cells are all in the same box, the line claims the digit for that box.",
        "Eliminate the digit from the other six cells of the box.",
        f"Then check the box for a single. About {MOVES['claim']} leaves one there and most leave none, so don&rsquo;t spend long looking."],
    auto="Keep the same digit highlighted and turn the question around: go along the rows and columns for one whose lit squares are all inside one box. Do both checks while the digit is still lit, since you&rsquo;re already looking at the right map: pointing asks <i>where in the box</i>, and claiming asks <i>where in the line</i>. Afterwards, look for squares left with a single note, and touch and hold that number on the keypad to fill it in.",
    watch="It&rsquo;s easy to mix this up with pointing and eliminate in the wrong direction. Say the conclusion to yourself before you erase anything: <i>the box&rsquo;s 1 must be in row 8</i> means the rest of row 8 is safe and the rest of the box isn&rsquo;t."))

# ---------------- 04 naked pair ----------------
m = ex["naked_2"]["move"]; st = ex["naked_2"]["state"]
CASES.append(dict(
    id="naked-pair", family="Pairs and triples", n="3",
    title="Naked pair",
    look="Two cells in one unit hold the same two candidates and nothing else.",
    mode="full", key=m["digits"], state=st, base=m["base"], elim=m["elim"],
    elimdigits=m["digits"],
    tint=[("unitline", engine.ROWS[4])],
    geo=[seg(m["base"][0], m["base"][1])],
    steps=[
        "In row 5, <b>r5c3</b> and <b>r5c7</b> both hold exactly 3/8.",
        "One of them is the 3 and the other is the 8, so between them they use up row 5&rsquo;s 3 and 8. No other cell in the row can be either digit.",
        "Cross 3 and 8 off the rest of the row. <b>r5c5</b> was 1/8, so it&rsquo;s now just 1, and the puzzle starts moving again."],
    scan=[
        "Find every cell with exactly two candidates. Ignore the rest for now: a cell with three candidates can&rsquo;t be part of a pair.",
        "Take one of them and check its row, then its column, then its box.",
        "You&rsquo;re looking for a twin: another cell with exactly the same two candidates. Not one that just contains both digits, but an exact match.",
        "When you find it, erase both digits from every other cell in the unit the twins share.",
        "Bonus: if the twins are also in the same box, you can clear the box as well as the line."],
    auto="This is where the one-digit limit hurts: a naked pair is about two digits at once, and News can only highlight one. So turn the highlight off and look for sparse squares instead. Autofill once after you&rsquo;ve done the singles, then look for the squares with only two notes rather than four or five, and compare the ones that share a row, column or box. The highlight still helps for checking: light one of the pair&rsquo;s digits and make sure the rest of the unit really has it to lose. Then edit each square by hand in Notes mode, and don&rsquo;t run Autofill again, because it rebuilds the notes from the placed digits and brings back everything you&rsquo;ve just eliminated.",
    watch="Both cells must hold <i>nothing but</i> those two digits. A 3/8/9 cell next to a 3/8 cell isn&rsquo;t a pair. If anything, it&rsquo;s the kind of cell a real pair would trim."))

# ---------------- 05 naked triple ----------------
m = ex["naked_3"]["move"]; st = ex["naked_3"]["state"]
CASES.append(dict(
    id="naked-triple", family="Pairs and triples", n="4",
    title="Naked triple",
    look="Three cells in one unit hold only three candidates between them. No single cell needs all three.",
    mode="full", key=m["digits"], state=st, base=m["base"], elim=m["elim"],
    elimdigits=m["digits"],
    tint=[("unitline", engine.ROWS[4])],
    geo=[seg(m["base"][0], m["base"][2])],
    steps=[
        "Row 5 again, in a different puzzle: <b>r5c1</b> is 1/3/9, <b>r5c8</b> is 1/3 and <b>r5c9</b> is 3/9.",
        "Put their candidates together and you get only 1, 3 and 9: three digits for three cells. So those three cells must hold the 1, the 3 and the 9.",
        "That means 1, 3 and 9 come out of the rest of row 5: <b>r5c2</b> 4/5/6/9 &rarr; 4/5/6, <b>r5c3</b> 1/3/4/6 &rarr; 4/6, <b>r5c6</b> 3/5/8/9 &rarr; 5/8."],
    scan=[
        "Choose a unit and ignore every cell with four or more candidates. They can never be part of a triple, and that usually rules out half the unit straight away.",
        "You need three of the cells that are left. Start from one with two candidates to keep the search small.",
        "Add a second cell that shares at least one digit with the first, then a third, keeping track of all the digits so far.",
        "If you get to four digits, drop that combination and try another. If you have three cells with only three digits between them, you&rsquo;ve found it.",
        "Erase all three digits from every other cell in the unit, including the crowded ones you ignored in step one."],
    auto="With three digits and only one highlight, the app can&rsquo;t show you this pattern, so looking for sparse squares is the only way. Find the units with three or four squares holding two or three notes, and look only at those; any square with four notes is out. Applying it is the slow part: up to three digits to remove from as many as six squares, each one tapped off by hand in Notes mode, and Undo only goes back one action at a time. Check the triple twice before you start tapping.",
    watch="Every triple comes with a partner. In a unit with six empty squares, if three squares hold only three digits, the leftover digits can only go in the other three squares, and that&rsquo;s a hidden triple. It works the other way too, so if one group of three is buried in marks, look at the other three squares. With seven or more empty squares, the naked group would be too big to spot, so you have to find the triple digit by digit, as a <a href=\"#hidden-triple\">hidden triple</a>."))

# ---------------- 06 hidden pair ----------------
m = ex["hidden_2"]["move"]; st = ex["hidden_2"]["state"]
CASES.append(dict(
    id="hidden-pair", family="Pairs and triples", n="5",
    title="Hidden pair",
    look="In one unit, two digits can only go in the same two cells, hidden among other candidates.",
    mode="full", key=m["digits"], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[], keep=m["digits"],
    tint=[("unitline", engine.ROWS[1])],
    extra=PAIR_WHERE,
    geo=[seg(m["base"][0], m["base"][1])],
    steps=[
        "Go through row 2 digit by digit. The 3 can only go in <b>r2c1</b> or <b>r2c4</b>, and so can the 5.",
        "Two digits and two cells, so those cells must be the 3 and the 5. They can&rsquo;t hold anything else.",
        "<b>r2c4</b> is currently 3/5/7. The 7 comes out, so row 2&rsquo;s 7 has to go somewhere else."],
    scan=[
        "Pick a unit with six or more empty squares (rows and columns before boxes) and change how you&rsquo;re looking: instead of reading cells, read digits.",
        "For each digit the unit still needs, write down where it could go, like <code>3: c1 c4</code>.",
        "Ignore digits with three or more possible cells. You want the ones with exactly two.",
        "Compare those short lists. Two digits with the <i>same</i> two cells are a hidden pair.",
        "Delete every other candidate from those two cells. Notice what gets cleared: the pair&rsquo;s own cells, not the rest of the unit."],
    auto="This is where the digit highlight really helps, because a hidden pair is about where digits can go, and News shows you that for one digit at a time. Take the row you&rsquo;re stuck on, highlight each digit in turn, and count how many squares in that row light up. Two digits that each light exactly two squares, and the same two, are your pair. Nine taps, and a row that looked hopeless gives you a move. The highlight shows notes as well as placed digits, so you&rsquo;re counting every place the digit can go, not just the answers already on the board.",
    watch="A hidden pair is only worth finding when at least one of the two cells has other candidates too. If both already show just 3/5, it&rsquo;s just a naked pair and there&rsquo;s nothing to erase."))

# ---------------- 07 X-Wing ----------------
m = ex["xwing"]["move"]; st = ex["xwing"]["state"]
CASES.append(dict(
    id="x-wing", family="Single digit", n="6",
    title="X-Wing",
    look="Two rows where a digit has exactly two spots each, lined up in the same two columns. It works with rows and columns swapped, too.",
    mode="single", key=[m["digit"]], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[m["digit"]],
    tint=[("unitline", engine.COLS[1]+engine.COLS[6])],
    geo=[seg(cell(5,1), cell(6,1)), seg(cell(5,6), cell(6,6)),
         seg(cell(5,1), cell(5,6), "cross"), seg(cell(6,1), cell(6,6), "cross")],
    steps=[
        "Only the 6s are shown. Column 2 has exactly two: <b>r6c2</b> and <b>r7c2</b>. Column 7 also has exactly two: <b>r6c7</b> and <b>r7c7</b>.",
        "All four are in rows 6 and 7, at the corners of a rectangle. The 6s must be on one pair of opposite corners or the other; there&rsquo;s no third option.",
        "Either way, rows 6 and 7 both get their 6 from those two columns, so no other square in those rows can be a 6: <b>r6c4</b> and <b>r6c8</b> lose theirs."],
    scan=[
        "Pick one digit and stick with it. Switching between digits is why people never find X-Wings.",
        "Go down the nine rows and count how many cells could still hold that digit. Skip any row where it&rsquo;s already been placed.",
        "Keep only the rows with exactly two, and note which columns those cells are in, like <code>r6: c2 c7</code>.",
        "Compare the lists. Two rows with the same two columns make an X-Wing.",
        f"Eliminate the digit from the rest of both columns. Then do the whole scan again by column, comparing pairs of rows. The two directions are separate searches, and the column search finds {MOVES['xw_col']}.",
        "Move on to the next digit. Once you&rsquo;ve done all nine digits both ways, you&rsquo;ve checked for every X-Wing on the board."],
    auto="With a digit highlighted, you&rsquo;re looking at exactly the view in this figure, so finding an X-Wing is a matter of reading the board rather than searching it. Highlight the digit, count the lit squares in each row, keep the rows with exactly two, then do the same by column. The hard part is remembering, not seeing: News has no colouring, so the pattern only exists in your head while you switch to Notes mode and start erasing. Write the two rows and two columns down first (four characters on paper), then start tapping.",
    watch="Both lines must have <i>exactly</i> two spots. A row with three, even if two of them are in your columns, proves nothing, and it&rsquo;s the most common mistake there is. If one line has three, make a note of it anyway: you might have a swordfish or a skyscraper instead."))

# ---------------- 08 Swordfish ----------------
# The position is chosen by census.py (`python3 census.py swordfish`): the
# cheapest move left on its board, so no X-Wing or anything cheaper strikes what
# it strikes. The one it replaced was also an X-Wing. Tint, lines and steps are
# read off the move, so a different position needs no new prose.
m = ex["swordfish"]["move"]; st = ex["swordfish"]["state"]
SF_D, SF_LINES, SF_CROSS = m["digit"], m["lines"], m["cross"]
SF_ROW = m["orient"] == "row"
SF_LW, SF_CW = ("row", "column") if SF_ROW else ("column", "row")
def sf_at(li, x): return li * 9 + x if SF_ROW else x * 9 + li
SF_SPOTS = [[x for x in range(9) if sf_at(li, x) in m["base"]] for li in SF_LINES]
def sf_and(xs):
    xs = [str(x + 1) for x in xs]
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " and " + xs[-1]
def sf_name(i): return "<b>r%dc%d</b>" % (i // 9 + 1, i % 9 + 1)
SF_GEO = [seg(sf_at(li, sp[0]), sf_at(li, sp[-1])) for li, sp in zip(SF_LINES, SF_SPOTS)]
for x in SF_CROSS:
    on = [li for li, sp in zip(SF_LINES, SF_SPOTS) if x in sp]
    if len(on) > 1: SF_GEO.append(seg(sf_at(on[0], x), sf_at(on[-1], x), "cross"))
SF_KILLS = sorted(m["elim"])
CASES.append(dict(
    id="swordfish", family="Single digit", n="7",
    title="Swordfish",
    look="An X-Wing with an extra line: three rows where a digit has two or three spots each, all in the same three columns.",
    mode="single", key=[SF_D], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[SF_D],
    tint=[("unitline", sum(((engine.ROWS if SF_ROW else engine.COLS)[li] for li in SF_LINES), []))],
    geo=SF_GEO,
    steps=[
        "Only the %ds are shown. " % SF_D + ", ".join(
            ("%s %d has %ds in %ss %s" % (SF_LW.capitalize(), li + 1, SF_D, SF_CW, sf_and(sp)) if k == 0 else
             "%s%s %d in %ss %s" % ("and " if k == len(SF_LINES) - 1 else "", SF_LW, li + 1, SF_CW, sf_and(sp)))
            for k, (li, sp) in enumerate(zip(SF_LINES, SF_SPOTS))) + ".",
        "So all the %ds in those three %ss are in just three %ss: %s. Each %s needs a %d, and each %s can only hold one, so between them the three %ss use up the %ds of those three %ss."
        % (SF_D, SF_LW, SF_CW, sf_and(SF_CROSS), SF_LW, SF_D, SF_CW, SF_LW, SF_D, SF_CW),
        "That means no other %d in %ss %s can stay: %s lose theirs."
        % (SF_D, SF_CW, sf_and(SF_CROSS),
           ", ".join(map(sf_name, SF_KILLS[:-1])) + " and " + sf_name(SF_KILLS[-1]))],
    scan=[
        "First count how many times the digit has already been placed, and skip it if that&rsquo;s four or more. Then only five rows and five columns are without it, and a swordfish in three of those rows leaves the other two columns with their spots in the other two rows. That&rsquo;s an X-Wing going down the columns, removing the same marks, and your X-Wing scan (or a single) will find it first.",
        "Do the same count as for the X-Wing, but this time keep the lines with two <i>or</i> three spots.",
        "If fewer than three lines qualify, there&rsquo;s no swordfish for that digit. Move straight on: ruling digits out quickly is most of the speed.",
        f"Otherwise, take those rows three at a time and note every column their spots are in. Start with the rows from your X-Wing list: of the {MOVES['sf']} swordfish that were the move in {MOVES['puzzles']} generated puzzles, {MOVES['sf_twos']} had exactly two spots in every row.",
        "If that comes to exactly three columns, it&rsquo;s a swordfish. If it&rsquo;s four or more, it isn&rsquo;t.",
        "Remove the digit from the rest of those three columns, outside your three rows."],
    auto="Quick to check once the digit is highlighted, since it uses the same line counts as your X-Wing scan, but it&rsquo;s rarely the answer. Apple&rsquo;s challenging puzzles usually crack with locked candidates or a pair or triple, so if a swordfish is the only thing you can see, run the quicker scans again before you act on it. A pointing pair you missed is far more likely than a real swordfish. If you do go ahead, write the three lines down first, because the elimination means a lot of tapping notes off by hand, and a mistake halfway through is hard to undo.",
    watch="Check that the digit isn&rsquo;t already placed in any of your three lines, and that they really are three rows or three columns, not a mix. And try the quicker techniques first: many apparent swordfish turn out to be a pointing pair or an X-Wing you missed."))

# ---------------- 09 Skyscraper ----------------
m = ex["skyscraper"]["move"]; st = ex["skyscraper"]["state"]
CASES.append(dict(
    id="skyscraper", family="Single digit", n="8",
    title="Skyscraper",
    look="Two rows where a digit has exactly two spots each, lined up in one column but not the other. The two loose ends do the work.",
    mode="single", key=[m["digit"]], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[m["digit"]],
    tint=[("unitline", engine.ROWS[2]+engine.ROWS[8])],
    geo=[seg(cell(2,3), cell(2,6)), seg(cell(8,3), cell(8,7)),
         seg(cell(2,3), cell(8,3), "cross")],
    steps=[
        "Only the 4s are shown. Row 3 has two: <b>r3c4</b> and <b>r3c7</b>. Row 9 has two: <b>r9c4</b> and <b>r9c8</b>. Both rows have a spot in column 4.",
        "Column 4 can only hold one 4, so <b>r3c4</b> and <b>r9c4</b> can&rsquo;t both be 4s. At least one of the two rows must have its 4 at the other end.",
        "So at least one of the loose ends, <b>r3c7</b> and <b>r9c8</b>, is a 4, and any cell that sees both of them can&rsquo;t be: <b>r1c8</b> and <b>r7c7</b> lose their 4."],
    scan=[
        "Use your X-Wing list: every line where the digit has exactly two spots. This time you want the pairs of lines that <i>weren&rsquo;t</i> X-Wings.",
        "Find two rows that each have a spot in the same column but not in the other. The two spots that don&rsquo;t line up are the loose ends.",
        "Check that the loose ends aren&rsquo;t in the same box. If they are, it&rsquo;s a pointing pair, and there&rsquo;s a simpler move available.",
        "Find the cells that see both loose ends: where each end&rsquo;s row crosses the other end&rsquo;s column, and any cell in the same box as one end and the same row or column as the other.",
        "Any of those cells with the digit in its marks loses it."],
    auto="The best-value advanced pattern in News+, because you find it during the X-Wing scan you&rsquo;ve already done with the digit highlighted: two rows with two lit squares each, lined up in one column but not the other. Write the four squares down, work out which squares see both loose ends, then tap those notes off. If a square is left with one note, touch and hold that number on the keypad to make it an answer.",
    watch="If the loose ends line up in a column as well, it&rsquo;s an X-Wing, not a skyscraper. If they&rsquo;re in the same box, it&rsquo;s a pointing pair. The skyscraper is the near miss in between, and it&rsquo;s the simplest real chain in sudoku. It&rsquo;s worth learning well, because the same strong-link logic is behind everything harder."))

# ---------------- 10 XY-Wing ----------------
m = ex["xy_wing"]["move"]; st = ex["xy_wing"]["state"]
p, (w1, w2) = m["pivot"], m["wings"]
def wingline(a, b):
    g = seg(a, b)
    g["x1"], g["y1"], g["x2"], g["y2"], _ = trim((g["x1"], g["y1"], g["x2"], g["y2"], "lead"))
    return g

# The two layouts, which are the only two: a wing either shares the hinge's box
# or it does not, and if neither does there is one along each of its lines.
# Schematic, in X, Y and Z, with every square that could lose the Z struck. The
# proportions come from harvest_wings.py, which counts them.
STRIP_FIG = minifig(dict(
    cap="five squares that could lose the Z",
    tint=None,
    cells={"2-2": ("b", "XY"), "3-1": ("r", "XZ"), "2-8": ("r", "YZ"),
           "2-1": ("x", "Z"), "2-3": ("x", "Z"), "3-7": ("x", "Z"), "3-8": ("x", "Z"), "3-9": ("x", "Z")},
    geo=[trim(mseg("2-2", "3-1")), trim(mseg("2-2", "2-8"))],
))
CORNER_FIG = minifig(dict(
    cap="one square that could lose the Z",
    tint=None,
    cells={"2-2": ("b", "XY"), "8-2": ("r", "XZ"), "2-8": ("r", "YZ"), "8-8": ("x", "Z")},
    geo=[trim(mseg("2-2", "8-2")), trim(mseg("2-2", "2-8"))],
))
LAYOUTS = """
  <p>The two wings never see each other. If they did, all three squares would be in one row, column or box, and you&rsquo;d have a naked triple. So think of an XY-Wing as <b>a naked triple with one square moved out of line</b>: three squares with two marks each, three digits, and each digit appearing twice. There are only two ways to lay that out.</p>
  <div class="cols">
  <div class="minicase">
    <div class="mcfig">%s<p class="figcap">five squares that could lose the Z</p></div>
    <div>
      <span class="mclabel">In one strip &middot; about four in five</span>
      <p>One wing is in the hinge&rsquo;s own box. The other is further along the hinge&rsquo;s row or column, in another box. All three squares, and every mark they remove, are in <b>one strip of three boxes</b>.</p>
      <p>The digit can be removed in two places: the far wing&rsquo;s box, on the near wing&rsquo;s row or column, and the hinge&rsquo;s box, on the hinge&rsquo;s row or column.</p>
    </div>
  </div>
  <div class="minicase">
    <div class="mcfig">%s<p class="figcap">one square that could lose the Z</p></div>
    <div>
      <span class="mclabel">Around a corner &middot; about one in five</span>
      <p>One wing is along the hinge&rsquo;s row and the other is down its column, and all three are in different boxes. They make three corners of a rectangle, and the <b>fourth corner</b> is the only square that can lose the digit. If that square doesn&rsquo;t have the digit in its marks, there&rsquo;s nothing to gain.</p>
    </div>
  </div>
  </div>""" % (STRIP_FIG, CORNER_FIG)

CASES.append(dict(
    id="xy-wing", family="Chain", n="9",
    title="XY-Wing",
    look="Three squares with two candidates each. One of them, the <i>hinge</i>, holds X and Y and sees the other two, the <i>wings</i>: one wing holds X and Z, the other Y and Z.",
    mode="full", key=[m["digit"]], state=st, base=[p, w1, w2], elim=m["elim"],
    elimdigits=[m["digit"]], pivot=p, tint=[],
    geo=[wingline(p, w1), wingline(p, w2)],
    steps=[
        "The hinge is <b>r5c7</b>, holding 1/5. It sees <b>r7c7</b> (1/9) down its column and <b>r6c8</b> (5/9) in its box. Those two are the wings: each shares one digit with the hinge, and both have a 9.",
        "If the hinge is 1, then r7c7 must be 9. If the hinge is 5, then r6c8 must be 9. The hinge has to be one or the other, so one of the wings is a 9 either way.",
        "So any cell that sees <i>both</i> wings can&rsquo;t be 9. <b>r7c8</b> shares row 7 with one wing and column 8 with the other, so it loses its 9."],
    extra=LAYOUTS,
    scan=[
        "Look only at the squares with two marks. A grid that&rsquo;s stuck on an XY-Wing usually has fifteen to twenty-five of them, and nothing else can be part of one. On the <a href=\"trainer.html\">trainer</a>, the <b>two-mark</b> button fades out the rest for you.",
        "Take one strip of three boxes at a time: the three across, then the three down. Find two squares in it with two marks each that see each other and share <b>one</b> digit, for example 1/5 and 1/9.",
        "Those two tell you what the third square must be: drop the digit they share and keep the other two. For 1/5 and 1/9, that&rsquo;s a <b>5/9</b>. Now you&rsquo;re looking for one particular square.",
        "Look for it in the strip first. If your two squares are in different boxes, look outside the strip as well, down each one&rsquo;s column (or along its row, if the strip runs down the grid).",
        "Whichever square sees the other two is the hinge. Remove the digit it <i>doesn&rsquo;t</i> hold from every square that sees both wings. If there&rsquo;s no third square, or nothing to remove, try the next pair."],
    auto="The highlight can find the wings if you start from the digit that gets removed. Highlight one digit and ignore every lit square with three or more notes: the four or five that are left are all the possible wings for that digit. Take two that can&rsquo;t see each other, read the other note in each, and look for a square that holds exactly those two notes and sees both of them. That&rsquo;s the hinge. Two warnings that are specific to News. Your eliminations only exist as notes you erased by hand, so running Autofill later undoes the whole thing. And if a chain leads somewhere impossible, the mistake is in your notes, not your digits: Autocheck would have flagged a wrong digit. It&rsquo;s an elimination you made by hand, and the only fix is to rebuild the notes.",
    watch="The hinge must see both wings, and the wings must <i>not</i> see each other. People look for three squares close together in a neat triangle and miss the usual case, where one wing is out on its own at the far end of the row. And check which digit you&rsquo;re removing: it&rsquo;s the one the hinge doesn&rsquo;t hold, never one of the hinge&rsquo;s own two."))

# ---------------- rendering ----------------
def render_grid(case):
    st = case["state"]
    base = set(case["base"]); elim = set(case["elim"]); keydigits = set(case["key"])
    tintmap = {}
    for cls, cells in case.get("tint", []):
        for i in cells: tintmap.setdefault(i, set()).add(cls)
    # The beat each square's marks are struck on when the button is pressed.
    due = {i: round(k * min(3.0, 18.0 / len(elim)), 1) for k, i in enumerate(sorted(elim))}
    out = ['<div class="gridwrap"><div class="grid%s">' % (' solo' if case['mode']=='single' else '')]
    for i in range(81):
        r, c = rc(i)
        cls = ["cell"]
        if c % 3 == 0 and c: cls.append("bl")
        if r % 3 == 0 and r: cls.append("bt")
        cls += sorted(tintmap.get(i, []))
        if i in base: cls.append("base")
        if i == case.get("pivot"): cls.append("pivot")
        if i in elim: cls.append("target")
        if st["g"][i]:
            out.append('<div class="%s given"><span class="dig">%d</span></div>' % (" ".join(cls), st["g"][i]))
        else:
            marks = []
            for d in range(1, 10):
                mcls = ["m"]; present = d in st["c"][i]
                if case["mode"] == "single" and d not in keydigits: present = False
                if present:
                    mcls.append("on")
                    if d in keydigits: mcls.append("key")
                    if i in elim:
                        if case.get("keep") is not None:
                            if d not in case["keep"]: mcls.append("kill")
                        elif d in case["elimdigits"]:
                            mcls.append("kill")
                marks.append('<span class="%s">%s</span>' % (" ".join(mcls), d if present else "&nbsp;"))
            at = ' style="--i:%g"' % due[i] if i in due else ""
            out.append('<div class="%s"%s><div class="marks">%s</div></div>' % (" ".join(cls), at, "".join(marks)))
    out.append('</div>')
    svg = ['<svg class="geo" viewBox="0 0 9 9" preserveAspectRatio="none" aria-hidden="true">']
    svg.append(geolines([(g["x1"], g["y1"], g["x2"], g["y2"], g["cls"]) for g in case.get("geo", [])]))
    svg.append('</svg>')
    out.append("".join(svg)); out.append('</div>')
    return "".join(out)

# Where each lesson leads. The gallery files each pattern under the same anchor
# the lesson does, and trainer.html#drill= takes the anchor too. The hidden
# triple has no drill: no puzzle in the bank needs one.
BOARDS = {"xy-wing": "xy-wing-boards", "hidden-triple": "hidden-triple-boards"}
def onward(case):
    out = []
    if not case.get("extra_one"):
        out.append(("gallery.html#%s" % case["id"], "Spot it", "Nine figures, and three of them are fakes."))
    if case["id"] in BOARDS:
        out.append(("gallery.html#%s" % BOARDS[case["id"]], "Find it", "Twelve full boards with one hidden on each."))
    if not case.get("extra_one"):
        out.append(("trainer.html#drill=%s" % case["id"], "Play it", "A live board where it&rsquo;s the next move."))
    return out

def render_case(case):
    """One technique, as a view of its own. The board stands beside the argument
       on a wide screen, so you can look from one to the other; how to do it in the
       app goes under the pair of them, and anything longer after that."""
    steps = "".join("<li>%s</li>" % s for s in case["steps"])
    scan = "".join("<li>%s</li>" % s for s in case["scan"])
    if case["mode"] == "single":
        only = 'Showing only the %ds. Every other pencil mark is hidden so the pattern stands out.' % case["key"][0]
    elif len(case["key"]) == 1:
        only = 'Full pencil marks. The %ds are picked out in amber.' % case["key"][0]
    else:
        ks = [str(d) + "s" for d in case["key"]]
        only = 'Full pencil marks. The %s and %s are picked out in amber.' % (", ".join(ks[:-1]), ks[-1])
    num = "<i>%s</i> " % case["n"] if case.get("n") else ""
    watch = '\n    <p class="watch"><span>Where it goes wrong</span>%s</p>' % case["watch"]
    auto = '\n  <div class="auto%s"><span>In Apple News+</span><p>%s</p></div>' % (shell.long(case["auto"]), case["auto"])
    more = ('\n  <div class="where">\n  <h3 class="sub">Where to look</h3>%s\n  </div>' % case["extra"]) if case.get("extra") else ""
    return f'''
<section class="view case" id="{case['id']}" data-title="{shell.plain(case.get('short', case['title']))}">
  <header class="viewhead">
    <span class="eyebrow">{num}{case['family']}</span>
    <h2>{case['title']}</h2>
    <p class="look">{case['look']}</p>
  </header>
  <div class="pair">
    <figure class="fig" data-state="hidden">
      {render_grid(case)}
      <p class="only">{only}</p>
      <button class="reveal" type="button">Show the eliminations</button>
    </figure>
    <div class="say">
      <h3 class="sub">Why it works</h3>
      <ol class="steps">{steps}</ol>
      <div class="scan"><span>How to find it</span><ol>{scan}</ol></div>
    </div>{watch}
  </div>{auto}{more}
  <!--FOOT:{case['id']}-->
</section>'''

# ---------------- the hidden triple ----------------
# Not one of the nine, so it has no number, but a lesson like the others, after
# the hidden pair's. It gets a figure, a search and a link to twelve boards
# because it is the one pattern a density scan walks past, its squares being the
# crowded ones. The figure is board 1 of the gallery's twelve, from
# triple-examples.json. The census in the prose (CENSUS) comes from
# harvest_triples.py, which prints it.
trips = json.load(open("./triple-examples.json"))
tb = trips[0]
TU = engine.UNITS[tb["unit"]]
TUNIT = ("row %d", "column %d", "box %d")[tb["unit"] // 9] % (tb["unit"] % 9 + 1)
TSTRUCK = {int(k): [int(d) for d in v] for k, v in tb["struck"].items()}
WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
def andl(xs):
    xs = [str(x) for x in xs]
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " and " + xs[-1]
def cname(i): return "r%dc%d" % (i // 9 + 1, i % 9 + 1)
def homes_of(d): return [i for i in TU if not int(tb["g"][i]) and str(d) in tb["c"][i]]

TRIPLE_CASE = dict(
    id="hidden-triple", family="Pairs and triples", title="Hidden triple", extra_one=True,
    look="In one unit, three digits can only go in the same three squares, hidden among other candidates.",
    mode="full", key=tb["digits"], keep=tb["digits"], elimdigits=[],
    state={"g": [int(x) for x in tb["g"]], "c": [[int(d) for d in x] for x in tb["c"]]},
    base=tb["cells"], elim=sorted(TSTRUCK),
    tint=[("unitline" if tb["unit"] < 18 else "unitbox", TU)],
    # No line. Along a row it runs through the middle of every square's marks
    # and reads as the 4, 5 and 6 struck out, on a figure whose answer is
    # struck marks; in a box it only cuts a corner. The amber is enough.
    geo=[])
TRIPLE_STEPS = [
    "%s has %s empty squares. Check where each of its missing digits can go, and you&rsquo;ll find three that only fit in three squares between them: %s." %
    (TUNIT[0].upper() + TUNIT[1:], WORDS[tb["open"]],
     "; ".join("the %d fits <b>%s</b>" % (d, andl(cname(i) for i in homes_of(d))) for d in tb["digits"])),
    "Each of the three digits needs a square of its own, so those three squares must be the %s in some order, and there&rsquo;s no room in them for anything else." % andl(tb["digits"]),
    "So every other mark in them can go: %s." %
    "; ".join(("<b>%s</b> loses its %s" if k == 0 else "<b>%s</b> its %s") % (cname(i), andl(TSTRUCK[i]))
              for k, i in enumerate(i for i in tb["cells"] if i in TSTRUCK))]

# The census, as harvest_triples.py printed it. Six numbers, said in words below.
CENSUS = dict(puzzles="9,600", found=107, seven=83, eight=23, nine="one", top=51, rings="about one in four")

# A row with six open squares, read both ways round. Amber is the hidden
# triple, 1/2/5 in three squares; ringed is the naked triple 3/4/6 the other
# three are left holding. Each strikes the 3 and the 4, and nothing else.
TURN_FIG = minifig(dict(
    cap="1, 2 and 5 hidden in three squares, 3, 4 and 6 naked in the other three",
    tint=("row", 2),
    cells={"2-1": ("b", "12<s>3</s>"), "2-2": ("r", "36"), "2-4": ("b", "25<s>4</s>"),
           "2-6": ("r", "46"), "2-7": ("b", "125"), "2-9": ("r", "34")},
))

TRIPLE_CASE["steps"] = TRIPLE_STEPS
TRIPLE_CASE["scan"] = [
    "Find the units with seven or more empty squares, and start with the emptiest. A stuck board usually has a handful.",
    "In one of them, check where each missing digit can go. In News+, highlight the digit and count the lit squares in that unit. Write down any digit with three squares or fewer, like <code>2: c1 c4 c7</code>.",
    "A digit with four or more squares can&rsquo;t be part of a triple. From the rest, find three digits whose squares, put together, come to just three. Start from a digit with two squares: the other two digits must fit inside those two plus one more.",
    "Remove every other mark from those three squares. As with the pair, it&rsquo;s the triple&rsquo;s own squares that get cleared, not the rest of the unit."]
TRIPLE_CASE["watch"] = "It hides in the squares you&rsquo;d skip: the crowded ones, with four or five marks. And no square has to hold all three digits. Half the time, one digit can go in all three squares and the other two in two each. In %s, each digit has two squares and they overlap in a ring, so no square holds more than two of the three." % CENSUS["rings"]
TRIPLE_CASE["auto"] = "The same scan as the hidden pair, since you&rsquo;re reading one digit at a time and that&rsquo;s what the highlight shows. Pick the emptiest unit, light each of its missing digits in turn, and count the lit squares inside it. Write the short lists down as you go: you need three of them to compare, and News can only show you one."
TRIPLE_CASE["extra"] = f"""
  <div class="cols">
    <div>
      <p>Count the empty squares in the unit, as for the pair. The squares outside a hidden triple can only hold the unit&rsquo;s other missing digits, and there are exactly as many of those as there are squares, so they form a naked group. Both groups remove exactly the same marks.</p>
      <p><b>With seven or more, you have to find it as a hidden triple.</b> The rest of the unit would be four or five squares, too many to spot as a naked group. In {CENSUS["puzzles"]} generated puzzles, a hidden triple was the simplest move left {CENSUS["found"]} times: {CENSUS["seven"]} in a unit with seven empty squares, {CENSUS["eight"]} with eight and {CENSUS["nine"]} with nine. In {CENSUS["top"]} of those, no unit on the board had more empty squares, and in all but three, no more than two units did. So start with the emptiest units, the ones you&rsquo;d usually skip because they&rsquo;re so crowded with marks.</p>
    </div>
    <div class="minicase">
      <div class="mcfig">{TURN_FIG}<p class="figcap">1/2/5 hidden, 3/4/6 naked, and the same two marks go</p></div>
      <div>
        <span class="mclabel">Six empty squares or fewer &middot; look at the rest of the unit</span>
        <p>With six, the other three squares hold only three digits between them: a <a href="#naked-triple">naked triple</a>. With five, the other two are a <a href="#naked-pair">naked pair</a>. Look at those squares instead, because they have fewer marks. It&rsquo;s the same move, and it&rsquo;s easier to see.</p>
        <p>On the <a href="trainer.html">trainer</a>, when a unit of six has one, the coach names both, the naked triple first. They&rsquo;re the same move, seen two ways.</p>
      </div>
    </div>
  </div>"""

k = next(i for i, c in enumerate(CASES) if c["id"] == "hidden-pair")
CASES.insert(k + 1, TRIPLE_CASE)


# ---------------- uniqueness footnote ----------------
# Not one of the nine, and deliberately drawn at cheat-sheet size rather than
# figure size: it earns a mention because you will meet it in other apps, not a
# card. The example is a textbook Type 1 -- three corners bare, the fourth
# carrying one extra -- rather than a position from the bank, which is why it is
# built by hand here and not read out of examples.json. Check it stays honest if
# you edit it: four cells, two rows, two columns, and exactly two boxes.
UNIQUE_FIG = minifig(dict(
    cap="three bare 4/7 corners over two boxes",
    tint=None,
    cells={"2-1": ("b", "47"), "2-5": ("b", "47"), "3-1": ("b", "47"),
           "3-5": ("b", "<s>47</s>9")},
    geo=[mseg("2-1", "2-5"), mseg("3-1", "3-5"), mseg("2-1", "3-1"), mseg("2-5", "3-5")],
))

UNIQUE = """
<div class="minicase wide" id="uniqueness">
  <div class="mcfig">%s<p class="figcap">three bare 4/7 corners over two boxes</p></div>
  <div>
    <span class="mclabel">Not one of the nine</span>
    <p>The one other quick technique you&rsquo;ll come across that isn&rsquo;t a chain is the <b>unique rectangle</b>: four cells at the corners of a rectangle, in exactly two boxes, all holding the same two candidates. If all four held nothing but those two digits, the puzzle would have two solutions (swap the two digits round the rectangle and both grids work), so a puzzle with only one solution can&rsquo;t contain that pattern. In the figure, three corners are down to just 4/7, so <b>r3c5</b> can&rsquo;t be 4 or 7 either: its 9 is the answer.</p>
    <p>It&rsquo;s only a footnote here, for two reasons. You never need it at this level: anything it finds, the nine find too, just a bit more slowly. And it&rsquo;s the only argument in these lessons that relies on something outside the grid. It assumes the puzzle has exactly one solution, which is true of Apple&rsquo;s puzzles but not necessarily of the grid in front of you, once you&rsquo;ve placed a wrong digit or erased a note by mistake. On a grid with a mistake in it, every one of the nine fails safely: it finds nothing, or it contradicts itself. This one keeps working, and confidently hands you a deletion based on something that&rsquo;s no longer true. It&rsquo;s worth recognising when you see it, but not worth looking for.</p>
  </div>
</div>""" % UNIQUE_FIG


# ---------------- practice ----------------
pr = json.load(open("./practice.json"))
pcells = []
for i in range(81):
    r, c = rc(i)
    cls = ["cell"]
    if c % 3 == 0 and c: cls.append("bl")
    if r % 3 == 0 and r: cls.append("bt")
    if pr["puzzle"][i]:
        cls.append("given")
        pcells.append('<div class="%s"><span class="dig">%d</span></div>' % (" ".join(cls), pr["puzzle"][i]))
    else:
        # In from the top left corner, as a new puzzle is dealt on the trainer.
        pcells.append('<div class="%s"><span class="sol" style="--i:%g">%d</span></div>' % (" ".join(cls), round((r + c) * .8, 1), pr["solution"][i]))

# The same grid as a link the trainer opens: 81 digits, 0 for a blank.
GIVENS = "".join(str(d) for d in pr["puzzle"])
PRACTICE = """
<section class="view block" id="practice" data-title="Practice grid">
  <header class="viewhead">
    <span class="eyebrow">At the board</span>
    <h2>One grid, five of the nine</h2>
    <p>24 givens, at about the level of a News+ challenging puzzle. Singles alone won&rsquo;t finish it: it needs a pointing pair, a claiming move, a naked pair, a skyscraper and an XY-Wing, roughly in that order.</p>
  </header>
  <div class="pair">
    <figure class="fig" data-state="hidden">
      <div class="gridwrap"><div class="grid">%s</div></div>
      <p class="only">Press only when you want to check your work.</p>
      <button class="reveal" type="button">Show the solution</button>
    </figure>
    <div class="say">
      <p>Copy it onto paper, type the givens into any app, or play it here. Take your time: the point is the search, not the finish.</p>
      <p><a class="button" href="trainer.html#p=%s">Play it on the trainer</a></p>
      <h3>When you get stuck, work down this list</h3>
      <ol class="order">
        <li>No more singles? Check each box for a digit stuck on one line.</li>
        <li>Still nothing? Circle every two-candidate cell and look for a repeated pair.</li>
        <li>Still nothing? Pick one digit and count its spots in every row and column.</li>
      </ol>
      <p>If you&rsquo;d rather be told which pattern is next, the coach beside the trainer&rsquo;s board gives hints a level at a time.</p>
    </div>
  </div>
  <!--FOOT:practice-->
</section>""" % ("".join(pcells), GIVENS)

# ---------------- the first view, and the frame ----------------
# The contents, in reading order. The patterns are grouped by family, which is
# how they are numbered too; the hidden triple sits with its pair.
short = lambda c: c.get("short", c["title"])
FAMILIES = []
for c in CASES:
    if not FAMILIES or FAMILIES[-1][0] != c["family"]: FAMILIES.append((c["family"], []))
    FAMILIES[-1][1].append((c["id"], short(c)))
CONTENTS = ([(None, [("overview", "Overview")]),
             ("Before you start", [("marks", "Pencil marks"), ("autonotes", "Apple News+ setup")])]
            + FAMILIES
            + [("At the board", [("order", "The order to work in"), ("triage", "What to try"),
                                 ("practice", "Practice grid"), ("after", "After the nine")])])
SEQ = shell.order(CONTENTS)

# The hidden triple's picture: its own board, its three squares and what they
# lose. The other nine are the cheat sheet's.
struck = lambda i: "".join("<s>%s</s>" % d if int(d) in TSTRUCK.get(i, []) else d for d in tb["c"][i])
where = tb["unit"] // 9
TRIPLE_FIG = dict(cap="", geo=[], tint=(("row", "col")[where], tb["unit"] % 9 + 1) if where < 2 else ("box", tb["unit"] % 9),
                  cells={"%d-%d" % (i // 9 + 1, i % 9 + 1): ("b", struck(i)) for i in tb["cells"]})
FIGS = {t["id"]: t for t in CRIB}
FIGS["hidden-triple"] = TRIPLE_FIG
GIST = {
    "pointing": "A box&rsquo;s spots for a digit are all on one line.",
    "claiming": "A line&rsquo;s spots for a digit are all in one box.",
    "naked-pair": "Two cells share the same two marks, and only those.",
    "naked-triple": "Three cells hold three digits between them.",
    "hidden-pair": "Two digits fit only the same two cells.",
    "hidden-triple": "Three digits fit only the same three cells.",
    "x-wing": "Two lines, two spots each, making a rectangle.",
    "swordfish": "Three lines whose spots fall in three columns.",
    "skyscraper": "Two lines that match at one end only.",
    "xy-wing": "A hinge and two wings, two marks each.",
}
PCARDS = shell.cards([("#" + c["id"], minifig(FIGS[c["id"]]), short(c), GIST[c["id"]]) for c in CASES])

OVERVIEW = f"""<section class="view home" id="overview" data-home data-title="Advanced Sudoku Techniques &mdash; cracking the News+ Challenging tier">
  <header class="hero">
    <p class="kicker">Apple News+ Sudoku &middot; the Challenging tier</p>
    <h2 class="headline">You&rsquo;re not missing a number. You&rsquo;re missing a <em>pattern</em>.</h2>
    <p class="lede">Hard puzzles are built so that at some point no square can be filled in directly. The only way forward is to prove that a digit <i>can&rsquo;t</i> go somewhere, and that proof is always a pattern. Here are the nine that matter, each on a real position, with a routine for finding it.</p>
    <p class="ways"><a class="button" href="#marks">Start with pencil marks</a> <a class="button quiet" href="cheatsheet.html">Open the cheat sheet</a> <a class="button quiet carryon" hidden>Carry on: <b></b></a></p>
    <p class="waysnote">New to these? Take the lessons in order; each pattern ends with boards to practise it on. Here to refresh one? Pick it below.</p>
  </header>

  <h3 class="sub">The patterns</h3>
  {PCARDS}

  <div class="cols three">
    <div>
      <h3 class="sub">Before you start</h3>
      <ul class="onward">
        <li><a href="#marks"><b>Pencil marks</b> <span>Four rules, and the words the lessons use.</span></a></li>
        <li><a href="#autonotes"><b>Apple News+ setup</b> <span>What each control does, and what a second Autofill costs you.</span></a></li>
      </ul>
    </div>
    <div>
      <h3 class="sub">At the board</h3>
      <ul class="onward">
        <li><a href="#order"><b>The order to work in</b> <span>Quickest scan first, and how long to give each.</span></a></li>
        <li><a href="#triage"><b>What to try</b> <span>From what you can see to what it might be.</span></a></li>
        <li><a href="#practice"><b>Practice grid</b> <span>One puzzle that needs five of the nine.</span></a></li>
        <li><a href="#after"><b>After the nine</b> <span>What&rsquo;s next, and whether you need it.</span></a></li>
      </ul>
    </div>
    <div>
      <h3 class="sub">Put it to work</h3>
      <ul class="onward">
        <li><a href="gallery.html"><b>Practise</b> <span>Each pattern on nine boards, three of them fakes.</span></a></li>
        <li><a href="trainer.html"><b>Train</b> <span>A live board that tells you which patterns are in it.</span></a></li>
        <li><a href="check.html"><b>Check</b> <span>Copy in squares from another screen and test them.</span></a></li>
        <li><a href="master.html"><b>Master tier</b> <span>Nine more, for the hardest puzzles an app can make.</span></a></li>
      </ul>
    </div>
  </div>

  <h3 class="sub">Reading the figures</h3>
  {shell.legend([("b", "Amber cells are the pattern doing the work"),
                 ("l", "Lines connect the pattern: one colour per pair, and a dashed line takes the colours of both pairs it joins"),
                 ("k", "Struck red digits are the candidates it removes")])}
</section>"""

TOP = shell.head("Advanced Sudoku Techniques &mdash; cracking the News+ Challenging tier",
                 "The nine patterns behind hard sudoku, one lesson each: a real position, why it works, how to find it, and where it goes wrong.") + f"""
<body data-page="patterns" data-tier="advanced">
<div class="wrap">

  {shell.bar("patterns", "advanced")}
  <script src="assets/js/tier.js"></script>
<div class="paper">
  {shell.rail("Lessons", CONTENTS, shell.switch("patterns", "advanced"),
              '<p class="tocmore"><a href="master.html">Master tier: nine more &rarr;</a></p>')}
<main>
<h1 class="sr-only" id="bar-ready">The nine patterns, a lesson each</h1>

{OVERVIEW}
"""
END = f"""
</main>
</div>
<footer>
  <p>Every grid in these lessons is a real position from a real puzzle with one solution, and every elimination shown has been checked against that solution. What&rsquo;s said here about the app follows Apple&rsquo;s current documentation for News+ sudoku on iPhone, iPad and Mac; if a future update adds cell colouring or lets you highlight more than one digit, the scans will get easier, not different.</p>
</footer>

</div>
""" + shell.close()

ONWARD = {c["id"]: onward(c) for c in CASES}
ONWARD["after"] = [("master.html", "Master tier", "Nine more patterns, seven of them built from the strong link."),
                   ("gallery.html", "Practise", "Each pattern on nine boards, three of them fakes."),
                   ("trainer.html", "Train", "A live board that tells you which patterns are in it.")]

HTML = open("./template.html").read()
HTML = (HTML.replace("<!--TOP-->", TOP)
            .replace("<!--CASES-->", "\n".join(render_case(c) for c in CASES))
            .replace("<!--PRACTICE-->", PRACTICE)
            .replace("<!--UNIQUE-->", UNIQUE)) + END
HTML = re.sub(r"<!--FOOT:([\w-]+)-->", lambda m: shell.foot(SEQ, m[1], ONWARD.get(m[1], ())), HTML)
open("../index.html", "w").write(HTML)
print("ok", len(HTML))
