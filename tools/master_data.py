# The master tier's nine, in prose. Shared by master_build.py (the lesson
# page), master_cheatsheet.py (the crib) and master_gallery.py (the drill), so
# a technique is described in one place and the three pages cannot drift into
# three accounts of it.
#
# Fields:
#   id/anchor  matches SudokuMaster.LESSON in assets/js/master.js — the coach
#              links to master.html#<id>, so changing one means changing both
#   n          the number in the running order, continuing the Advanced nine
#   family     Uniqueness / Single digit / Chain — the same three the site uses
#   what       one sentence: the configuration
#   why        the argument. On this tier this is the important field: every
#              one of these is a proof you have to be able to reconstruct at
#              the board, or you will not trust it enough to delete anything
#   find       the scan that turns it up
#   kill       what it earns you
#   guard      how it lies to you
#   cost       the honest note on when it is worth reaching for

ORDER = ["unique-rectangle", "bug", "finned-fish", "kite", "empty-rectangle",
         "colouring", "w-wing", "xy-chain", "aic"]

TECH = {
    "unique-rectangle": dict(
        id="unique-rectangle", key="unique_rect", n="10", family="Uniqueness",
        title="Unique rectangle",
        what="Four cells at the corners of a rectangle, in exactly two boxes, all four able to hold the same two digits.",
        why="""If all four corners held nothing but <b>A</b> and <b>B</b>, you could fill them in
             two different ways: swap A and B in all four corners and every row, column and box
             still works. That would give the puzzle two solutions, and a published puzzle only
             has one. So the position in front of you can&rsquo;t end up like that: whatever
             stops the swap has to be true.""",
        find="""Every time you write a bi-value pair, glance along its row and column for the
             same pair again. Two matching pairs on one line is your cue; then look at the two
             cells that would complete the rectangle, and count the boxes.""",
        kill="""<b>Type 1</b>: three corners hold just the pair and the fourth has extra
             candidates. The fourth loses both pair digits, which usually solves it outright.
             <b>Type 2</b>: all four hold the pair, but two of them have the same single extra
             candidate. One of those two must be that extra digit, so every cell that sees both
             loses it.""",
        guard="""<b>Two boxes, not four.</b> Across four boxes, the swap would leave a box
             missing a digit, so there&rsquo;s nothing to rule out and no argument at all. Four
             corners with the same pair across four boxes is the most common mistake at this
             level, and it looks just as convincing as the real thing.""",
        cost="""One of only two techniques on the site that rely on the puzzle having one
             solution rather than on what&rsquo;s in the grid. On a grid where you&rsquo;ve
             already made a mistake, they keep working and confidently give you a wrong answer,
             so the trainer won&rsquo;t offer either unless the digits on the board still lead to
             exactly one solution."""),

    "bug": dict(
        id="bug", key="bug", n="11", family="Uniqueness", title="BUG+1",
        what="Every unsolved cell is down to two candidates except one, which has three.",
        why="""Picture a grid where every unsolved cell has two candidates and every digit has
             exactly two places to go in every unit. That&rsquo;s called a <i>bivalue universal
             grave</i>, or BUG (bivalue just means two candidates), and its solutions come in
             pairs: you can switch every cell to its other candidate and still have a valid grid.
             The one cell with an extra candidate, the +1 in the name, is all that separates your
             position from that grave. Take the extra candidate away and the
             puzzle would have an even number of solutions. It has exactly one, so the extra
             candidate must be the answer in that cell.""",
        find="""You don&rsquo;t look for this one; you notice it. Late in a hard puzzle, when
             the marks have thinned out to pairs everywhere, look for the one cell that still has
             three.""",
        kill="A digit placed outright, which is rare enough at this level to be worth checking for.",
        guard="""Three candidates in one cell isn&rsquo;t enough on its own. <b>Every other
             unsolved cell must hold exactly two</b>, and taking the digit out must leave every
             digit with exactly two places in every unit. A unit where the counts read one, three,
             two has a hidden single in it and is nothing like a grave. The trainer checks the
             whole board before it offers this, and so should you.""",
        cost="""An endgame move, and you won&rsquo;t see it twice in one puzzle. It&rsquo;s
             worth knowing because when it does come up it&rsquo;s instant, and because it&rsquo;s
             the clearest small proof in sudoku that knowing there&rsquo;s only one solution
             tells you something."""),

    "finned-fish": dict(
        id="finned-fish", key="finned", n="12", family="Single digit",
        title="Finned X-Wing",
        what="An X-Wing with one or two extra spots in one of its lines, all inside a single box.",
        why="""Either the extra spots (the fins) are all wrong, in which case what&rsquo;s left
             is a plain X-Wing and its eliminations hold, or one of the fins is the digit. A cell
             that&rsquo;s in one of the X-Wing&rsquo;s <i>crossing lines</i> (the two columns its
             spots line up in, if its lines are rows) <i>and</i> sees every fin loses the digit
             either way. Since the fins share a box, seeing all of them means being in
             that box.""",
        find="""This is the pattern you&rsquo;ve already half found and thrown away. Whenever a
             line has three spots instead of two, don&rsquo;t give up on the X-Wing: check
             whether the third spot is in the same box as one of the corners. If it is, you have
             a move.""",
        kill="""The digit, from the crossing lines, but only inside the fin&rsquo;s box.
             That&rsquo;s usually one or two cells, and they&rsquo;re cells the plain X-Wing
             would have cleared anyway.""",
        guard="""<b>All the fins in one box.</b> If the extra spots are in different boxes, no
             cell sees all of them, so nothing survives the second case. Also check you have the
             right box: the eliminations are where the crossing lines pass through the fin&rsquo;s
             box, not the whole crossing line.""",
        cost="""The best value at this level. It costs nothing extra to look for, since
             you&rsquo;re already counting spots per line for the X-Wing, and it turns a scan
             that usually fails into one that often pays off."""),

    "kite": dict(
        id="kite", key="kite", n="13", family="Single digit", title="2-string kite",
        what="A row and a column with exactly two spots each for one digit, where one spot from each is in the same box.",
        why="""Each line is a strong link: one of its two spots is the digit. One spot from each
             line sits in the shared box; call those two the <i>near ends</i>, and the other two
             the <i>far ends</i>. The near ends see each other, so they can&rsquo;t both be it. At least one of them
             isn&rsquo;t, and whichever it is, the other end of its line must be the digit. So
             <b>one of the two far ends is the digit</b>, and anything that sees both far ends
             can&rsquo;t be.""",
        find="""Highlight one digit and write down every line with exactly two spots. Then look
             for a row and a column from that list that each have a spot in the same box. The far
             ends are the ones that do the work, and they&rsquo;re usually nowhere near each
             other.""",
        kill="The digit, from every cell that sees both far ends. Often that&rsquo;s just one cell.",
        guard="""If the near ends share a <i>line</i> rather than a box, it&rsquo;s the
             skyscraper you already know. If the far ends also line up, it&rsquo;s an X-Wing. And
             if the near ends have nothing in common, there&rsquo;s no pattern here: two strong
             links that never meet prove nothing.""",
        cost="""The same scan as the skyscraper, with one more box check. Learn them as one
             habit: two strong links, and the only question is where their ends meet."""),

    "empty-rectangle": dict(
        id="empty-rectangle", key="empty_rect", n="14", family="Single digit",
        title="Empty rectangle",
        what="A box where every spot for one digit lies on one row and one column of it, plus a strong link elsewhere on the board.",
        why="""The box has to have the digit somewhere, and every place it could go is on that
             row or that column, so <b>the box&rsquo;s digit is on one line or the other</b>. Now
             take a strong link on the same digit with one end on the box&rsquo;s row. If that
             end is the digit, the box can&rsquo;t use its row, so it must use its column. If it
             isn&rsquo;t, the link&rsquo;s other end is the digit. Either way, the cell where the
             far end&rsquo;s line crosses the box&rsquo;s column can&rsquo;t be the digit.""",
        find="""Highlight a digit and look at each box that has three or four spots left. Check
             whether they fit an L: one row plus one column, leaving a 2&times;2 block of the box
             empty. That empty block is where the name comes from. Then look along the row and
             the column for a line with exactly two spots.""",
        kill="One cell, almost always. It&rsquo;s a precise move rather than a broad one.",
        guard="""The box&rsquo;s spots must really need both lines. If they&rsquo;re all on one
             line, it&rsquo;s a pointing pair, which is simpler and which you should have found
             already. And the strong link has to reach the box&rsquo;s row or column with its
             <i>near</i> end, outside the box itself.""",
        cost="""Fiddlier to see than the kite, but worth it: empty rectangles are common, and
             this is the one master technique that reads a box rather than a line."""),

    "colouring": dict(
        id="colouring", key="colouring", n="15", family="Single digit",
        title="Simple colouring",
        what="Every strong link for one digit, followed together, with the spots coloured in two alternating colours.",
        why="""Along a strong link, exactly one end is the digit, so a chain of them alternates:
             true, false, true, false. Colour the spots alternately and one colour is all true and
             the other all false; you just don&rsquo;t know which. Two things follow. <b>If two
             cells of the same colour share a unit</b>, that colour can&rsquo;t be the true one,
             so every cell of that colour loses the digit. <b>If a cell outside the chain sees
             both colours</b>, it loses the digit whichever colour turns out to be true.""",
        find="""Pick a digit, find any row, column or box with exactly two spots, and start
             following: from each end, look for another unit with two spots that runs through it.
             Mark the cells alternately as you go (on paper, circles and crosses). Four or five
             cells in, you usually have your answer.""",
        kill="""Either a whole colour, which can be half a dozen candidates at once, or every
             cell that sees both colours. This is the furthest-reaching move at this level.""",
        guard="""Only ever follow <b>strong</b> links: units with exactly two spots. A unit with
             three isn&rsquo;t a link and will colour your grid into nonsense. If following the
             links round gives one cell both colours, stop: the position already contradicts
             itself, which means an earlier elimination was wrong.""",
        cost="""If you only learn one, learn this. The skyscraper, the kite and many X-Wings are
             special cases of it, and all it needs is a pencil, not a new idea."""),

    "w-wing": dict(
        id="w-wing", key="w_wing", n="16", family="Chain", title="W-Wing",
        what="Two cells holding the same two candidates, connected by a strong link on one of those digits.",
        why="""Call the pair <b>A</b>/<b>B</b>, and say the strong link is on B, with one end
             seeing the first cell and the other end seeing the second. One of those two ends is
             a B. If it&rsquo;s the end next to the first cell, that cell can&rsquo;t be B, so
             it&rsquo;s A. If it&rsquo;s the other end, the second cell is A. <b>Either way, one
             of the pair is an A</b>, so anything that sees both of them can&rsquo;t be.""",
        find="""Your bi-value cells are already circled. Look for the same pair twice, in cells
             that <i>don&rsquo;t</i> see each other. Then check whether some unit has exactly two
             spots for one of the two digits, placed so that each end sees one of the cells.""",
        kill="The other digit, from every cell that sees both cells of the pair.",
        guard="""The two cells must hold <b>exactly</b> the same two digits and must not see
             each other. If they do see each other, you have a naked pair and should have used it
             already. And the link must be a real strong link on one of the pair&rsquo;s own
             digits.""",
        cost="""Quick once your bi-value cells are circled, and it reaches across the board in a
             way the XY-Wing can&rsquo;t: the two cells don&rsquo;t need to see each other at
             all."""),

    "xy-chain": dict(
        id="xy-chain", key="xy_chain", n="17", family="Chain", title="XY-chain",
        what="A line of two-candidate cells, each seeing the next and sharing a digit with it, that starts and ends on the same digit.",
        why="""Suppose the first cell isn&rsquo;t <b>Z</b>. Then it&rsquo;s its other digit.
             The next cell sees it and shares that digit, so it must be its own other digit, and
             so on down the chain. Follow it to the end and the last cell has to be Z. So
             <b>either the first cell is Z or the last one is</b>, and anything that sees both
             ends loses Z.""",
        find="""Start from a bi-value cell and pick one of its digits as the one you&rsquo;re
             chasing. Step to a neighbour that shares its other digit, and keep stepping. Four
             links is a normal length; if you haven&rsquo;t come back to your starting digit by
             six, start somewhere else.""",
        kill="The chased digit, from every cell that sees both ends of the chain.",
        guard="""Every cell in the chain must have <b>exactly two</b> candidates. A cell with
             three breaks the chain, because ruling out one digit no longer forces the other. And
             the chain has to end on the digit it started on: ending on a different one proves
             nothing.""",
        cost="""The XY-Wing with more links, found with the same scan. It&rsquo;s also the
             easiest chain to check afterwards, which makes it the right one to trust first."""),

    "aic": dict(
        id="aic", key="aic", n="18", family="Chain", title="AIC",
        what="Short for alternating inference chain: a chain that alternates strong and weak links, and starts and ends with a strong one.",
        why="""A <b>strong</b> link says at least one of two things is true; a <b>weak</b> link
             says at most one of them is. Alternate them, starting and ending with a strong link,
             and the chain proves that <b>at least one of its two ends is true</b>. That&rsquo;s
             all there is to it, and it&rsquo;s why six of the
             other eight techniques here are
             variations rather than separate facts: all but the unique rectangle and BUG+1 are
             short AICs that come up often enough to have been given names. What you can remove depends on the two ends. If they&rsquo;re
             the same digit, everything that sees both loses it. If they&rsquo;re different
             digits in cells that see each other, neither end can hold the other&rsquo;s digit.
             If they&rsquo;re two digits in the same cell, every other candidate in that cell
             goes.""",
        find="""Not by scanning, but by starting somewhere promising and following links. Take a
             candidate that&rsquo;s part of a strong link, follow the link, then leave the cell
             you land on by a weak link, and repeat. Keep the chain short enough to check: three
             links is a normal find, and five is a long one.""",
        kill="Whatever the two ends allow, which is why the ends are the only part worth writing down.",
        guard="""The links must really alternate, and the chain must start and end with a strong
             link. A chain that ends on a weak link proves nothing, whatever it looks like. A
             strong link is a unit with <b>exactly two</b> spots for the digit, or a cell with
             exactly two candidates; anything looser is a weak link in disguise.""",
        cost="""The general case, and the last thing to try. The trainer only looks for one when
             there&rsquo;s nothing simpler on the board, because an AIC that does the same job as
             a pointing pair tells you nothing new."""),
}
