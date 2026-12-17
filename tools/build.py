import json, engine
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
MOVES = dict(puzzles="9,600", claim="one claiming in seven", xw_col="two X-Wings in five",
             sf=64, sf_twos=31, hp="1,715", hp_six="1,053", hp_five=662, hp_lines="Nine in ten")

# The hidden pair's other side. With n open squares in the unit, a hidden pair
# leaves a naked subset of n - 2 on the rest, striking the same marks; the
# hidden triple's "Where it sits" says the same one square on.
PAIR_WHERE = f"""
  <h3 class="sub">Where it sits</h3>
  <p>Count the open squares in the unit. A hidden pair leaves the others holding only the digits it does not use, as many digits as squares: with four open squares that is a <a href="#naked-pair">naked pair</a> on the other two, and with five a <a href="#naked-triple">naked triple</a> on the other three, striking the same marks as the pair. The density scan finds those. With six or more, the other side is four squares deep, and the pair has to be read by digit.</p>
  <p>Of the {MOVES["hp"]} hidden pairs that were the cheapest move left in {MOVES["puzzles"]} generated puzzles, {MOVES["hp_six"]} were in units with six open squares or more and the other {MOVES["hp_five"]} in units with five. {MOVES["hp_lines"]} were in a row or column rather than a box, so read the lines first.</p>"""

# ---------------- 02 pointing ----------------
m = ex["pointing"]["move"]; st = ex["pointing"]["state"]
CASES.append(dict(
    id="pointing", family="Interaction", n="02",
    title="Pointing pair",
    look="Inside one box, a digit's only homes sit in a single row or column.",
    mode="full", key=[m["digit"]], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[m["digit"]],
    tint=[("unitbox", engine.BOXES[engine.box(m["base"][0])]), ("unitline", engine.ROWS[8])],
    geo=[seg(m["base"][0], m["base"][1])],
    steps=[
        "Look at the bottom-left box. Every 5 that is still possible in that box lives in <b>r9c1</b> or <b>r9c3</b> — nowhere else.",
        "The box has to contain a 5 somewhere, so the 5 for that box is definitely in row 9.",
        "That makes the rest of row 9 off-limits for 5. <b>r9c4</b> drops its 5 and becomes 1/4."],
    scan=[
        "Work one box at a time, and prefer boxes with three to five empty cells — full boxes have nothing to say and empty ones say too much.",
        "Read off which digits the box is still missing. A box missing 1, 4, 5 and 9 gives you exactly four questions to ask.",
        "For each missing digit, find its possible cells <i>inside that box only</i>. Two or three cells is the interesting case.",
        "Ask whether those cells all share a row, or all share a column. If they do, the digit is locked to that line.",
        "Follow the line out of the box in both directions and look for the same digit as a candidate. Those are your eliminations."],
    auto="News lets you light up one digit at a time, which is exactly the view this technique wants: every square already holding that digit turns green, and every <i>note</i> of it picks up a small green chip, so what you are looking at is the true candidate map. Highlight the digit and sweep the nine boxes asking a single visual question: do the lit squares inside this box sit in one row or one column? Then follow that line past the box walls — any lit square out there is dead. Finish all nine boxes before you switch digits, because re-lighting a digit costs a tap and re-orienting your eye costs more. Record each kill by hand: tap the square, Notes tab, tap the digit off. Automatically Remove Notes will not do it for you, since that setting only fires when you enter an answer.",
    watch="A digit locked to a line inside a box is extremely common and usually useless. It only becomes a move if that same digit still appears elsewhere along the line. Confirm the elimination exists <i>before</i> you spend time convincing yourself the pattern is real."))

# ---------------- 03 claiming ----------------
m = ex["claiming"]["move"]; st = ex["claiming"]["state"]
CASES.append(dict(
    id="claiming", family="Interaction", n="03",
    title="Claiming (line to box)", chip="Claiming",
    look="Along one row or column, a digit's only homes sit inside a single box.",
    mode="full", key=[m["digit"]], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[m["digit"]],
    tint=[("unitline", engine.ROWS[7]), ("unitbox", engine.BOXES[6])],
    geo=[seg(m["base"][0], m["base"][1])],
    steps=[
        "Same puzzle, one move later. In row 8 the only cells that can still be 1 are <b>r8c1</b> and <b>r8c2</b>.",
        "Both sit in the bottom-left box, so that box's 1 must be one of them.",
        "Every other cell in the box loses its 1: <b>r9c1</b> and <b>r9c3</b> go from 1/5/9 down to 5/9."],
    scan=[
        "Pick a row or column with four or fewer empty cells — these are where a digit gets squeezed into one box.",
        "List the digits that line still needs.",
        "For each, find its candidate cells along the line. If they all fall in the same block of three columns (or three rows), the line is claiming that box.",
        "Eliminate the digit from the other six cells of the box.",
        f"Then look back over the box for a single. About {MOVES['claim']} leaves one there; most leave none, so do not stop to stare."],
    auto="Same lit digit, opposite sweep: run along the rows and columns looking for one whose lit squares all fall inside a single block. Do both sweeps while the digit is still highlighted — you are already looking at the right map, and pointing asks <i>where in the box</i> while claiming asks <i>where in the line</i>. Afterwards, watch for squares that drop to a single note and touch and hold that number on the keypad to commit it.",
    watch="It is easy to mix this up with pointing and apply the elimination in the wrong direction. Say the conclusion out loud before erasing anything: <i>the box's 1 must be in row 8</i> means the rest of row 8 is safe and the rest of the box is not."))

# ---------------- 04 naked pair ----------------
m = ex["naked_2"]["move"]; st = ex["naked_2"]["state"]
CASES.append(dict(
    id="naked-pair", family="Subset", n="04",
    title="Naked pair",
    look="Two cells in one unit hold the same two candidates and nothing else.",
    mode="full", key=m["digits"], state=st, base=m["base"], elim=m["elim"],
    elimdigits=m["digits"],
    tint=[("unitline", engine.ROWS[4])],
    geo=[seg(m["base"][0], m["base"][1])],
    steps=[
        "In row 5, <b>r5c3</b> and <b>r5c7</b> are both exactly 3/8.",
        "Whichever way round they go, those two cells consume both the 3 and the 8 of row 5. No other cell in the row can have either digit.",
        "Strike 3 and 8 from the rest of the row. <b>r5c5</b> was 1/8 — it collapses to a bare 1, and the puzzle starts moving again."],
    scan=[
        "Find every cell with exactly two candidates. Ignore the rest for now; a three-candidate cell cannot be half of a pair.",
        "Take one such cell and check its three units in turn: the eight cells of its row, then its column, then its box.",
        "You are looking for one twin — an identical two-candidate cell. Not a cell that merely contains both digits, an identical one.",
        "When you find the twin, erase both digits from every other cell of the shared unit.",
        "Bonus check: if the twins also sit in the same box, the elimination applies to the box as well as the line. Two units for the price of one."],
    auto="Here the one-digit-at-a-time limit bites: a naked pair is about two digits at once and News can only light one. So drop the highlight and read by density instead. Autofill once after your singles pass, then hunt the emptiest squares — two marks against four or five — and compare the ones sharing a unit. The highlight still helps as a check: light one of the pair's digits and confirm the rest of the unit really does lose it. Then edit each affected square by hand in Notes mode, and never run Autofill again, because it rebuilds notes from the placed digits and restores everything you just deduced away.",
    watch="A naked pair needs both cells to hold <i>nothing but</i> those two digits. A cell reading 3/8/9 beside a 3/8 cell is not a pair — it is the thing the pair is about to shrink."))

# ---------------- 05 naked triple ----------------
m = ex["naked_3"]["move"]; st = ex["naked_3"]["state"]
CASES.append(dict(
    id="naked-triple", family="Subset", n="05",
    title="Naked triple",
    look="Three cells in one unit share three candidates between them — no cell needs to hold all three.",
    mode="full", key=m["digits"], state=st, base=m["base"], elim=m["elim"],
    elimdigits=m["digits"],
    tint=[("unitline", engine.ROWS[4])],
    geo=[seg(m["base"][0], m["base"][2])],
    steps=[
        "Row 5 again, different puzzle: <b>r5c1</b> is 1/3/9, <b>r5c8</b> is 1/3, <b>r5c9</b> is 3/9.",
        "Take the union: {1,3,9} across exactly three cells. Those three cells must swallow all three digits.",
        "So 1, 3 and 9 vanish from the rest of row 5: <b>r5c2</b> 4/5/6/9 &rarr; 4/5/6, <b>r5c3</b> 1/3/4/6 &rarr; 4/6, <b>r5c6</b> 3/5/8/9 &rarr; 5/8."],
    scan=[
        "Choose a unit and mentally cross out every cell with four or more candidates. They can never belong to a triple, which usually removes half the unit instantly.",
        "From what remains you need three cells. Start from a two-candidate cell to keep the search small.",
        "Add a second cell sharing at least one digit with the first, then a third, keeping a running union of digits.",
        "If the union reaches four digits, abandon that combination and back up. If it stops at three digits across three cells, you have it.",
        "Erase all three digits from every other cell in the unit — including the crowded cells you set aside in step one."],
    auto="Three digits, one highlight — the app cannot show you this pattern, so density reading is the whole method. Find the units holding three or four sparse squares and read only those; anything carrying four notes is out. Applying it is the slow part: three digits struck from as many as six squares, each tapped individually in Notes mode, with Undo walking back one action at a time. Confirm the triple twice before you start tapping.",
    watch="Every triple has two sides. In a unit with six open squares, three squares holding three digits leave the other three holding the rest, and that is a hidden triple; the reverse is true too, so when one side is buried in marks, read the other. With seven open squares or more there is no naked side small enough to see, and the triple has to be found by digit, as a <a href=\"#hidden-triple\">hidden triple</a>."))

# ---------------- 06 hidden pair ----------------
m = ex["hidden_2"]["move"]; st = ex["hidden_2"]["state"]
CASES.append(dict(
    id="hidden-pair", family="Subset", n="06",
    title="Hidden pair",
    look="Two digits in a unit have only two possible cells between them — buried under other candidates.",
    mode="full", key=m["digits"], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[], keep=m["digits"],
    tint=[("unitline", engine.ROWS[1])],
    extra=PAIR_WHERE,
    geo=[seg(m["base"][0], m["base"][1])],
    steps=[
        "Scan row 2 digit by digit. The 3 can only go in <b>r2c1</b> or <b>r2c4</b>. The 5 can only go in <b>r2c1</b> or <b>r2c4</b>.",
        "Two digits, two cells. Those cells are reserved for 3 and 5 — they can hold nothing else.",
        "<b>r2c4</b> is currently 3/5/7. The 7 gets deleted, and row 2's 7 must now live elsewhere."],
    scan=[
        "Pick a unit with six open squares or more, rows and columns before boxes, and switch modes: stop reading cells, start reading digits.",
        "For each digit the unit still needs, write down where it could go — a footprint like <code>3: c1 c4</code>.",
        "Ignore digits with three or more possible cells. You want the ones with exactly two.",
        "Compare those short footprints. Two digits occupying the <i>same</i> two cells is a hidden pair.",
        "Delete every other candidate from those two cells. Note the direction: this technique cleans out the pattern cells themselves, not the rest of the unit."],
    auto="This is where the digit highlight earns its keep, because hidden subsets live in digits and News shows you exactly one digit's footprint at a time. Take the stuck row, light each digit in turn, and note how many squares in that row stay lit. Two digits scoring exactly two, in the same two squares, is your pair — nine taps and a hopeless-looking unit gives itself up. The chips appear on notes as well as on placed digits, so the count you are reading is the real footprint and not just the answers already on the board.",
    watch="A hidden pair is only worth finding when at least one of the two cells carries extra baggage. If both already read 3/5, you have rediscovered a naked pair and there is nothing to erase."))

# ---------------- 07 X-Wing ----------------
m = ex["xwing"]["move"]; st = ex["xwing"]["state"]
CASES.append(dict(
    id="x-wing", family="Single digit", n="07",
    title="X-Wing",
    look="One digit, two lines, each with exactly two spots — and the spots line up in the same two crossing lines.",
    mode="single", key=[m["digit"]], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[m["digit"]],
    tint=[("unitline", engine.COLS[1]+engine.COLS[6])],
    geo=[seg(cell(5,1), cell(6,1)), seg(cell(5,6), cell(6,6)),
         seg(cell(5,1), cell(5,6), "cross"), seg(cell(6,1), cell(6,6), "cross")],
    steps=[
        "Only the 6s are shown. Column 2 has exactly two: <b>r6c2</b> and <b>r7c2</b>. Column 7 also has exactly two: <b>r6c7</b> and <b>r7c7</b>.",
        "All four sit on rows 6 and 7, forming a rectangle. Either the 6s take one pair of opposite corners, or the other — no third option.",
        "Either way, rows 6 and 7 have both used up their 6 inside those columns. Every other 6 on those rows dies: <b>r6c4</b> and <b>r6c8</b>."],
    scan=[
        "Commit to one digit and stay with it. Mixing digits is why people never find fish.",
        "Go down the nine rows and count how many cells could still hold that digit. Skip any row that already contains it as a solved value.",
        "Keep only rows scoring exactly 2, and note which columns those cells are in — <code>r6: c2 c7</code>.",
        "Compare the short lists. Two rows with the identical column pair is an X-Wing.",
        f"Eliminate the digit from the rest of both columns. Then run the whole scan again by column, comparing row pairs. The two directions are separate hunts, and the second finds {MOVES['xw_col']}.",
        "Move to the next digit. Nine digits, two directions, and every X-Wing on the board has been checked."],
    auto="The lit digit is precisely the single-digit map this figure uses, so the technique becomes a reading exercise rather than a search. Light the digit, count lit squares per row, keep the rows scoring exactly two, then repeat by column. The catch is memory, not vision: News has no colouring, so the pattern exists only in your head while you switch to Notes mode and start erasing. Write the two rows and two columns down first — four characters on paper — then tap.",
    watch="Both lines must have <i>exactly</i> two spots. A row with three that happen to include your two columns proves nothing, and it is the most common false positive there is. If one line has three, keep the note — you may have a swordfish or a skyscraper instead."))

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
    id="swordfish", family="Single digit", n="08",
    title="Swordfish",
    look="The X-Wing grown by one: three lines, each with two or three spots, all confined to the same three crossing lines.",
    mode="single", key=[SF_D], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[SF_D],
    tint=[("unitline", sum(((engine.ROWS if SF_ROW else engine.COLS)[li] for li in SF_LINES), []))],
    geo=SF_GEO,
    steps=[
        "Only the %ds are shown. " % SF_D + " ".join(
            ("%s %d has %ds in %ss %s." % (SF_LW.capitalize(), li + 1, SF_D, SF_CW, sf_and(sp)) if k == 0 else
             "%s %d in %ss %s." % (SF_LW.capitalize(), li + 1, SF_CW, sf_and(sp)))
            for k, (li, sp) in enumerate(zip(SF_LINES, SF_SPOTS))),
        "Three %ss, and every one of their %ds falls in just three %ss: %s. Those %ss need three %ds, and those %ss can supply exactly three."
        % (SF_LW, SF_D, SF_CW, sf_and(SF_CROSS), SF_LW, SF_D, SF_CW),
        "So %ss %s are fully committed. Any %d in those %ss outside %ss %s is dead: %s."
        % (SF_CW, sf_and(SF_CROSS), SF_D, SF_CW, SF_LW, sf_and(SF_LINES),
           ", ".join(map(sf_name, SF_KILLS[:-1])) + " and " + sf_name(SF_KILLS[-1]))],
    scan=[
        "Count the digit's placed copies first, and skip it at four or more. Only five rows and five columns are open then, and a swordfish on three of the rows leaves the other two columns with their spots in the other two rows: an X-Wing read down the columns, striking the same marks. Your X-Wing scan, or a single, gets there first.",
        "Run the same per-digit count as the X-Wing scan, but this time keep the lines scoring 2 <i>or</i> 3.",
        "If fewer than three lines qualify, there is no swordfish for that digit. Move on immediately — this rejection is most of the speed.",
        f"Otherwise take the qualifying lines three at a time and pool their crossing positions. Start with the lines on your X-Wing list: of the {MOVES['sf']} swordfish that were the move in {MOVES['puzzles']} generated puzzles, {MOVES['sf_twos']} had exactly two spots in every line.",
        "Exactly three distinct crossing lines in the pool is a swordfish. Four or more and it fails.",
        "Eliminate the digit from those three crossing lines everywhere outside the three base lines."],
    auto="Cheap to attempt once the digit is lit, since it reuses the line counts from your X-Wing pass; still rarely the answer. Apple's challenging puzzles tend to break open on locked candidates or a subset, so if a swordfish is the only thing you can see, re-run the cheaper scans before committing — a pointing pair you walked past is far likelier than a genuine three-line fish. If you do commit, write the three base lines down first, because the elimination is a long run of manual note tapping and a mistake mid-way is hard to unpick.",
    watch="Check that no base line contains the digit as a solved value, and that you really have three distinct lines of the same type. Also check the cheap techniques first: a large share of apparent swordfish dissolve into a pointing pair or an X-Wing you walked past."))

# ---------------- 09 Skyscraper ----------------
m = ex["skyscraper"]["move"]; st = ex["skyscraper"]["state"]
CASES.append(dict(
    id="skyscraper", family="Single digit", n="09",
    title="Skyscraper",
    look="Two lines with exactly two spots each, sharing one crossing line. The two loose ends do the work.",
    mode="single", key=[m["digit"]], state=st, base=m["base"], elim=m["elim"],
    elimdigits=[m["digit"]],
    tint=[("unitline", engine.ROWS[2]+engine.ROWS[8])],
    geo=[seg(cell(2,3), cell(2,6)), seg(cell(8,3), cell(8,7)),
         seg(cell(2,3), cell(8,3), "cross")],
    steps=[
        "Only the 4s are shown. Row 3 has two: <b>r3c4</b> and <b>r3c7</b>. Row 9 has two: <b>r9c4</b> and <b>r9c8</b>. Both share column 4.",
        "Column 4 can hold only one 4, so <b>r3c4</b> and <b>r9c4</b> cannot both be it. At least one of those rows must place its 4 at the far end instead.",
        "So at least one of the roof cells <b>r3c7</b> / <b>r9c8</b> is a 4. Any cell that sees both roofs can't be: <b>r1c8</b> and <b>r7c7</b> lose their 4."],
    scan=[
        "Reuse the X-Wing list: every line where the digit has exactly two spots. You are now interested in the pairs that <i>failed</i> the X-Wing test.",
        "Find two such lines sharing one crossing line but not the other. The shared column is the base; the two mismatched cells are the roof.",
        "Check the roof cells are not in the same box. If they are, this is a pointing pair and you have a simpler move available.",
        "Find the cells that see both roofs: take the row of one roof and the column of the other and note where they cross, then swap and repeat, then add any cell sharing a box with one roof and a line with the other.",
        "Any of those cells holding the digit as a candidate loses it."],
    auto="The best-value advanced pattern in News+, because it costs nothing beyond the X-Wing scan you have already run with the digit lit: two lines holding two lit squares each, sharing one crossing line but not the other. Note the four squares on paper, work out which squares see both roofs, then tap those notes off. If an elimination reduces a square to a single note, touch and hold that number on the keypad to promote it to an answer.",
    watch="If the roofs line up in the same crossing line as well, it is an X-Wing, not a skyscraper. If they share a box, it is locked candidates. The skyscraper is specifically the near-miss case — and it is the cheapest true chain in the game, worth learning well because the same strong-link logic powers everything above it."))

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
  <h3 class="sub">Where it sits</h3>
  <p>The two wings never see each other. If they did, all three squares would share a row, column or box, and you would be looking at a naked triple. So hunt an XY-Wing as <b>a naked triple with one square moved out of line</b>: three two-mark squares, three digits, each digit written twice. There are only two ways to lay that out.</p>
  <div class="minicase">
    <div class="mcfig">%s<p class="figcap">five squares that could lose the Z</p></div>
    <div>
      <span class="mclabel">In a strip &middot; about four in five</span>
      <p>One wing is in the hinge's own box. The other is further along the hinge's row or column, in another box. All three squares, and everything they strike, are inside <b>one strip of three boxes</b>.</p>
      <p>Two places can lose the digit: the far wing's box, along the near wing's line, and the hinge's box, along the hinge's line.</p>
    </div>
  </div>
  <div class="minicase">
    <div class="mcfig">%s<p class="figcap">one square that could lose the Z</p></div>
    <div>
      <span class="mclabel">Round a corner &middot; about one in five</span>
      <p>One wing is along the hinge's row and the other is down its column, in three different boxes. They make three corners of a rectangle, and the <b>fourth corner</b> is the only square that can lose the digit. If it does not hold that digit, there is nothing to win.</p>
    </div>
  </div>""" % (STRIP_FIG, CORNER_FIG)

CASES.append(dict(
    id="xy-wing", family="Chain", n="10",
    title="XY-Wing",
    look="Three two-candidate cells forming a hinge: XY sees XZ and YZ.",
    mode="full", key=[m["digit"]], state=st, base=[p, w1, w2], elim=m["elim"],
    elimdigits=[m["digit"]], pivot=p, tint=[],
    geo=[wingline(p, w1), wingline(p, w2)],
    steps=[
        "The hinge is <b>r5c7</b> = 1/5. It sees <b>r7c7</b> = 1/9 down the column, and <b>r6c8</b> = 5/9 inside its box.",
        "If the hinge is 1, then r7c7 must be 9. If the hinge is 5, then r6c8 must be 9. The hinge is one or the other, so one of the wings is a 9 no matter what.",
        "Any cell seeing <i>both</i> wings therefore cannot be 9. <b>r7c8</b> shares row 7 with one wing and column 8 with the other: its 9 is gone."],
    extra=LAYOUTS,
    scan=[
        "Read only the two-mark squares. A grid stuck on an XY-Wing usually has fifteen to twenty-five of them, and nothing else can be part of it. On the <a href=\"trainer.html\">trainer</a>, <b>Two-mark</b> sets the rest back for you.",
        "Take one strip of three boxes at a time: three strips across, then three down. Find two two-mark squares in it that see each other and share <b>one</b> digit. Say 1/5 and 1/9.",
        "Those two name the third. Drop the digit they share and keep what is left: 1/5 and 1/9 want a <b>5/9</b>. You are now looking for one particular square.",
        "Look for it along the strip first. If your two squares are in different boxes, look out of the strip as well, down the column each one sits in (or along its row, if the strip runs down).",
        "Whichever square sees the other two is the hinge. Strike the digit it does <i>not</i> hold from every square that sees both wings. No third square, or nothing to strike? Next pair."],
    auto="The highlight can find the wings, if you start from the digit that dies. Light one digit and pass over every lit square with three notes or more: the four or five left are every possible wing for that digit. Take two that cannot see each other, read the other note in each, and look for a square that holds exactly those two notes and sees them both. That square is the hinge. Two cautions specific to News — your eliminations exist only as notes you erased by hand, so a later Autofill undoes the entire deduction; and if a chain leads somewhere impossible, work out first whether the fault is a placed digit or a note. With Autocheck flagging squares, your digits are sound, which means the culprit is an elimination you made by hand — and the only fix is to rebuild the notes.",
    watch="The hinge must see both wings, and the wings must <i>not</i> see each other. People look for three neighbours in a neat triangle and walk past the usual case, where one wing is at the far end of the row with nothing near it. And check which digit you are striking: it is the one the hinge does not hold, never one of the hinge's own two.",
    more="<a href=\"gallery.html#xy-wing-boards\">Twelve full boards to find one on &rarr;</a> in the gallery. When those run out, <b>Drill one technique</b> on the <a href=\"trainer.html\">trainer</a> deals more."))

# ---------------- rendering ----------------
def render_grid(case):
    st = case["state"]
    base = set(case["base"]); elim = set(case["elim"]); keydigits = set(case["key"])
    tintmap = {}
    for cls, cells in case.get("tint", []):
        for i in cells: tintmap.setdefault(i, set()).add(cls)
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
            out.append('<div class="%s"><div class="marks">%s</div></div>' % (" ".join(cls), "".join(marks)))
    out.append('</div>')
    svg = ['<svg class="geo" viewBox="0 0 9 9" preserveAspectRatio="none" aria-hidden="true">']
    svg.append(geolines([(g["x1"], g["y1"], g["x2"], g["y2"], g["cls"]) for g in case.get("geo", [])]))
    svg.append('</svg>')
    out.append("".join(svg)); out.append('</div>')
    return "".join(out)

def render_case(case):
    steps = "".join("<li>%s</li>" % s for s in case["steps"])
    scan = "".join("<li>%s</li>" % s for s in case["scan"])
    more = '\n  <p class="more">%s</p>' % case["more"] if case.get("more") else ""
    if case["mode"] == "single":
        only = 'Showing only the %d candidates. Every other pencil mark is hidden so the pattern can surface.' % case["key"][0]
    elif len(case["key"]) == 1:
        only = 'Full pencil marks. The %ds are picked out in amber.' % case["key"][0]
    else:
        only = 'Full pencil marks. The %s are picked out in amber.' % (" and ".join(str(d)+"s" for d in case["key"]))
    return f'''
<section class="case" id="{case['id']}">
  <header class="casehead">
    <span class="eyebrow"><i>{case['n']}</i> {case['family']}</span>
    <h2>{case['title']}</h2>
    <p class="look">{case['look']}</p>
  </header>
  <figure class="fig" data-state="hidden">
    {render_grid(case)}
    <p class="only">{only}</p>
    <button class="reveal" type="button">Show the eliminations</button>
  </figure>
  <h3 class="sub">Why it works</h3>
  <ol class="steps">{steps}</ol>{case.get('extra', '')}
  <div class="scan"><span>How to find it</span><ol>{scan}</ol></div>
  <div class="auto"><span>In Apple News+</span><p>{case['auto']}</p></div>
  <p class="watch"><span>Where it goes wrong</span>{case['watch']}</p>{more}{case.get('after', '')}
</section>'''

# ---------------- the hidden triple ----------------
# Not one of the nine: a part of the hidden pair's section, after the pair's
# own write-up. It gets a figure, a search and a link to twelve boards because
# it is the one pattern a density scan walks past, its squares being the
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
    mode="full", key=tb["digits"], keep=tb["digits"], elimdigits=[],
    state={"g": [int(x) for x in tb["g"]], "c": [[int(d) for d in x] for x in tb["c"]]},
    base=tb["cells"], elim=sorted(TSTRUCK),
    tint=[("unitline" if tb["unit"] < 18 else "unitbox", TU)],
    # No line. Along a row it runs through the middle of every square's marks
    # and reads as the 4, 5 and 6 struck out, on a figure whose answer is
    # struck marks; in a box it only cuts a corner. The amber is enough.
    geo=[])
TRIPLE_STEPS = [
    "%s has %s open squares. Ask where each digit it still needs can go, and three of them come to only three squares between them: %s." %
    (TUNIT[0].upper() + TUNIT[1:], WORDS[tb["open"]],
     "; ".join("the %d fits <b>%s</b>" % (d, andl(cname(i) for i in homes_of(d))) for d in tb["digits"])),
    "Three digits with three squares between them. Each needs a square of its own, so those squares are the %s, in some order, and there is no room in them for anything else." % andl(tb["digits"]),
    "So every other mark in them goes: %s." %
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

def triple_html():
    steps = "".join("<li>%s</li>" % t for t in TRIPLE_STEPS)
    return f'''
  <div class="triple" id="hidden-triple">
    <h3>The hidden triple</h3>
    <p>Three digits with only three squares between them in a unit. Those squares are theirs, and every other mark in them goes. It is the pair with one more digit, and it hides the same way, in the crowded squares four and five marks deep that a density scan skips.</p>
    <p>It hides better, because no square has to hold all three digits. Half the time one digit has three homes and the other two have two; in {CENSUS["rings"]} each has two, and they go round in a ring, so no square holds more than two of them.</p>
    <figure class="fig" data-state="hidden">
      {render_grid(TRIPLE_CASE)}
      <p class="only">Full pencil marks, from the first of the gallery&rsquo;s boards. The {andl(str(d) + "s" for d in tb["digits"])} are picked out in amber.</p>
      <button class="reveal" type="button">Show the eliminations</button>
    </figure>
    <ol class="steps">{steps}</ol>
    <h3 class="sub">Where it sits</h3>
    <p>Count the open squares in the unit, as for the pair. A hidden triple on three of them leaves the rest holding only the digits it does not use: as many digits as squares, which is a naked subset. The two strike exactly the same marks.</p>
    <div class="minicase">
      <div class="mcfig">{TURN_FIG}<p class="figcap">1/2/5 hidden, 3/4/6 naked, and the same two marks go</p></div>
      <div>
        <span class="mclabel">Six open squares or fewer &middot; turn it round</span>
        <p>With six, the other three squares hold three digits between them: a <a href="#naked-triple">naked triple</a>. With five, the other two are a <a href="#naked-pair">naked pair</a>. Read the sparse side. It is the same move, and the density scan finds it.</p>
        <p>On the <a href="trainer.html">trainer</a>, a unit of six holding one gets both names from the coach, the naked triple first. They are one move, read from two sides.</p>
      </div>
    </div>
    <p><b>Seven or more is where it lives.</b> Only there is nothing simpler on the other side, which would be a naked four or five. Of the {CENSUS["found"]} hidden triples that were the cheapest move left in {CENSUS["puzzles"]} generated puzzles, {CENSUS["seven"]} were in a unit with seven open squares, {CENSUS["eight"]} with eight and {CENSUS["nine"]} with nine. In {CENSUS["top"]} of them no unit on the board had more, and in all but three no more than two units did. So start with the emptiest units: the ones a density scan gives up on.</p>
    <div class="scan"><span>How to find the triple</span><ol>
      <li>Find the units with seven or more open squares, and start with the emptiest. A stuck board has a handful.</li>
      <li>In one of them, ask each missing digit where it can go. In News+, light the digit and count the lit squares in that unit. Write down any with three homes or fewer: <code>2: c1 c4 c7</code>.</li>
      <li>A digit with four homes or more cannot be part of a triple. Of what is left, find three whose homes, put together, come to three squares. Start from a digit with two: the other two must fit inside its squares and one more.</li>
      <li>Strike every other mark from those three squares. As with the pair, it is the triple&rsquo;s own squares that are cleaned out, not the rest of the unit.</li>
    </ol></div>
    <p class="more"><a href="gallery.html#hidden-triple-boards">Twelve full boards to find one on &rarr;</a> in the gallery.</p>
  </div>'''

next(c for c in CASES if c["id"] == "hidden-pair")["after"] = triple_html()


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
<div class="minicase" id="uniqueness">
  <div class="mcfig">%s<p class="figcap">three bare 4/7 corners over two boxes</p></div>
  <div>
    <span class="mclabel">Not one of the nine</span>
    <p>The one cheap thing out there that is not a chain is the <b>unique rectangle</b>: four cells at the corners of a rectangle, spanning exactly two boxes, all holding the same two candidates. If all four held nothing but those two digits the puzzle would have two solutions &mdash; swap the pairs diagonally and both grids are legal &mdash; so a puzzle with a single solution cannot contain that shape. Above, three corners are down to a bare 4/7, which means <b>r3c5</b> cannot be 4 or 7 either: the 9 it was carrying is the answer.</p>
    <p>It is a footnote here for two reasons. It is never necessary at this tier &mdash; anything it finds, the nine find too, a little slower. And it is the only argument on this page that reasons from outside the grid: it assumes the puzzle has exactly one solution, which is true of Apple's puzzles and not necessarily true of the grid in front of you, once you have placed a wrong digit or erased a note in error. Every technique above degrades safely on a corrupted grid &mdash; it finds nothing, or it contradicts itself. This one keeps working, and hands you a confident deletion resting on a premise that is already false. Worth recognising when it appears; not worth hunting for.</p>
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
        pcells.append('<div class="%s"><span class="sol">%d</span></div>' % (" ".join(cls), pr["solution"][i]))

PRACTICE = """
<section class="block" id="practice">
  <span class="eyebrow"><i>12</i> Practice</span>
  <h2>One grid, five of the nine</h2>
  <p>24 givens, and pitched at roughly what a News+ challenging grid asks of you. Singles alone will not finish it — it needs a pointing pair, a claiming move, a naked pair, a skyscraper and an XY-Wing, roughly in that order. Copy it into a paper grid, or type the givens into any app, and take your time; the point is the hunt, not the finish.</p>
  <figure class="fig" data-state="hidden">
    <div class="gridwrap"><div class="grid">%s</div></div>
    <p class="only">Tap below only when you want to check your work.</p>
    <button class="reveal" type="button">Show the solution</button>
  </figure>
  <p class="hint">When it stalls, work the list in order.<br>Nothing new from singles &rarr; scan each box for a digit trapped in one line.<br>Still nothing &rarr; circle every two-candidate cell and look for a repeated pair.<br>Still nothing &rarr; pick one digit and count its spots in every row and column.</p>
</section>""" % "".join(pcells)

CASE_HTML = "\n".join(render_case(c) for c in CASES)
# One chip per write-up, and the hidden triple's too, which is not a case of its
# own but the end of the hidden pair's. The bar is sized for two rows (--nav in
# site.css), 684px of chips each at desktop widths, and DM Mono is monospaced,
# so that is arithmetic: the triple's chip fits because Claiming goes by its
# short name, as on the gallery, and the triage section by its eyebrow. The
# second row is 678px; a longer label there and the bar wraps to three.
NAV = ('<a href="#autonotes">Apple setup</a>'
       + "".join('<a href="#%s">%s</a>' % (c["id"], c.get("chip", c["title"])) for c in CASES)
       + '<a href="#triage">Diagnosis</a><a href="#practice">Practice grid</a>')
NAV = NAV.replace('<a href="#x-wing">', '<a href="#hidden-triple">Hidden triple</a><a href="#x-wing">', 1)

HTML = open("./template.html").read()
HTML = (HTML.replace("<!--CASES-->", CASE_HTML)
            .replace("<!--NAV-->", NAV)
            .replace("<!--PRACTICE-->", PRACTICE)
            .replace("<!--UNIQUE-->", UNIQUE))
open("../index.html", "w").write(HTML)
print("ok", len(HTML))
