/* follow.js — what became of a hint. The coach used to look for the pattern again after every move,
   so the one you had just finished was simply not there, and with three of a kind on the board it
   went straight on to the next under the same name. This keeps hold of the hint itself, with
   everything it takes off, and says of each move whether it was that one, all of it, some of it,
   another pattern's or nobody's. It touches nothing on the page.

   A hint in hand is never changed, only replaced, so Undo can keep the old one:

     f      the pattern as it was when the hint began
     left   what it still has to take off
     level  the step it is open at, and `up` whether it is on the screen
     quiet  you cleared it: from then on it speaks only of its own
     own    a board of your own notes, where a note that isn't there may never have been
     end    null, or how it ended: you, coach, gone (nothing left for it to do) or moved (a digit went
            into one of its squares)
     said   what the last move was, when it wasn't simply part of it */
(function (root) {
  'use strict';
  const C = root.SudokuCore;
  const key = f => f.id + ' ' + f.cells.join('.') + ' ' + f.digits.join('');
  /* Two squares in one row and one box are a pair in each of them, with different things to cross off, so
     the name and the squares are not enough to say which one was meant. */
  const same = (a, b) => key(a) === key(b) && a.region === b.region;
  const code = e => e.cell * 9 + e.digit - 1, uncode = n => ({ cell: Math.floor(n / 9), digit: n % 9 + 1 });
  const takes = f => (f.placement ? [f.placement] : f.elims);
  const begin = (f, level, own) => ({ f, left: takes(f), level, up: true, quiet: false, own: !!own, end: null, said: null });

  /* Whose these are, if not the hint's: one pattern that takes every one of them, of the same name
     if there is one, and otherwise the simplest. `several` is when it needs more than one. */
  function whose(list, f, others) {
    const rest = others.filter(o => !o.placement === !f.placement && !same(o, f));
    const has = (o, n) => takes(o).some(e => code(e) === n), all = rest.filter(o => list.every(n => has(o, n)));
    const by = all.find(o => o.id === f.id) || all[0];
    return by ? { by } : list.every(n => rest.some(o => has(o, n))) ? { several: true } : null;
  }

  /* The hint after a move. `now` is the board: its digits and the notes still in. `did` is what the
     move was, or null if there wasn't one: `cross` and `wrote` are yours, as [square, digit], and
     `coach` is Apply it. `others` is what the coach could see before the move. */
  function judge(h, now, did, others) {
    /* Something else has been done since, so that is that. */
    if (h.end && did) return null;
    const f = h.f, p = f.placement;
    const off = e => (p ? now.grid[e.cell] === e.digit : !now.live[e.cell].has(e.digit) && now.grid[e.cell] !== e.digit);
    const blind = h.own && now.own && !p, left = blind ? h.left : takes(f).filter(e => !off(e));
    /* Nobody's move: a redraw, or Undo or Redo, which can finish a hint you have opened since. */
    if (!did) {
      if (!h.end && !left.length) return h.quiet ? null : Object.assign({}, h, { left, end: 'gone', said: null });
      return Object.assign({}, h, { left }, h.end && left.length && h.end !== 'moved' ? { end: null, said: null } : {});
    }
    if (blind) return Object.assign({}, h, { said: null });

    const mine = new Set(takes(f).map(code));
    const list = (p ? (did.wrote ? [did.wrote] : []) : did.cross || []).map(([cell, digit]) => code({ cell, digit }));
    const hit = list.filter(n => mine.has(n)), miss = list.filter(n => !mine.has(n));
    const out = Object.assign({}, h, { left, said: null });
    const by = miss.length ? whose(miss, f, others) : null;
    if (!left.length) {
      out.end = did.coach ? 'coach' : hit.length ? 'you' : 'gone';
      if (h.quiet && out.end === 'gone') return null;
      if (out.end === 'you' && miss.length && !by) out.said = { kind: 'over', miss };
      return out;
    }
    /* A slip can fill one of its squares, through Autoclear. Then the slip is the news. */
    const moved = !p && f.cells.some(i => now.grid[i]), slip = miss.length > 0 && !by;
    if (moved && (h.quiet || !slip)) { out.end = 'moved'; return h.quiet ? null : out; }
    if (h.quiet) return out;
    if (!p && did.wrote && mine.has(code({ cell: did.wrote[0], digit: did.wrote[1] }))) out.said = { kind: 'against', miss: [code({ cell: did.wrote[0], digit: did.wrote[1] })] };
    else if (hit.length && slip) out.said = { kind: 'mixed', hit, miss };
    else if (!hit.length && by) out.said = Object.assign({ kind: 'other', miss, more: by.by && !p ? by.by.elims.filter(e => now.live[e.cell].has(e.digit)).length : 0 }, by);
    /* A digit written somewhere else is only an answer to the hint if it could have been one. */
    else if (!hit.length && miss.length && (!p || did.wrote[0] === p.cell || did.wrote[1] === p.digit)) out.said = { kind: 'not', miss };
    return out;
  }

  /* Undo and Redo: the hint as it was then, unless you have opened another since. How far you have
     read this one is not something either of them takes back. */
  function back(then, now) {
    if (!now) return then || null;
    if (!then || !same(then.f, now.f)) return now.end ? then || null : Object.assign({}, now, { said: null });
    return then.end || now.end ? then : Object.assign({}, then, { level: now.level, up: now.up, quiet: now.quiet });
  }

  /* As it is kept with the puzzle: which one it is and what it takes off. The rest is found again. */
  const pack = h => (h && !h.end ? { k: key(h.f), level: h.level, quiet: h.quiet, takes: takes(h.f).map(code) } : null);

  /* ---------------- in words ---------------- */
  const listed = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]);
  /* "9 from r6c1 and r8c2", a digit at a time. */
  function naming(list, word) {
    const by = new Map();
    list.map(uncode).forEach(e => { if (!by.has(e.digit)) by.set(e.digit, []); by.get(e.digit).push(C.cellName(e.cell)); });
    return [...by].map(([d, at]) => '<b>' + d + '</b> ' + (word || 'from') + ' ' + listed(at)).join(', ');
  }
  const done = h => takes(h.f).length - h.left.length;

  /* In two words, for the button between the board and the pads. `tone` is yes, no or part. */
  function brief(h) {
    if (!h || h.end === 'moved') return null;
    if (h.end) return { tone: 'yes', text: 'Done' };
    const k = h.said && h.said.kind;
    if (k === 'not' || k === 'against') return { tone: 'no', text: 'Not this one' };
    if (k === 'mixed') return { tone: 'no', text: 'Partly right' };
    if (k === 'other') return { tone: 'part', text: 'Another one' };
    return done(h) ? { tone: 'part', text: done(h) + ' of ' + takes(h.f).length } : null;
  }

  /* And in full. `name` is a technique's name with a or an in front of it if asked, and `like` how many
     more of the same there are on the board, or 0 for not saying. */
  function words(h, name, like) {
    const f = h.f, n = takes(f).length, s = h.said, its = name(f.id), all = takes(f).map(code), where = f.placement ? 'in' : 'from';
    const more = like ? ' There ' + (like === 1 ? 'is 1 more' : 'are ' + like + ' more') + ' like it on the board.' : '';
    if (h.end === 'you') return '<b>Done.</b> That’s the one' + (n > 1 ? ', and all of it' : '') + ': ' + naming(all, where) + '.' +
      (s ? ' But it doesn’t take ' + naming(s.miss) + '.' : '') + more;
    if (h.end === 'coach') return '<b>Done for you:</b> ' + naming(all, where) + '.' + more;
    if (h.end === 'gone') return '<b>Done.</b> ' + (f.placement ? 'The digit is in: ' + naming(all, where) + '.' : 'There’s nothing left for this ' + its + ' to take off.') + more;
    if (h.end === 'moved') return '<b>The board has moved on.</b> A digit has gone into one of the ' + its + '’s squares, so the pattern isn’t there any more.' +
      (done(h) ? ' You had crossed off ' + done(h) + ' of its ' + n + '.' : '');
    if (s && s.kind === 'against') return '<b>Not that.</b> This ' + its + ' takes ' + naming(s.miss) + '. Undo takes it back out.';
    if (s && s.kind === 'mixed') return '<b>Partly right.</b> It does take ' + naming(s.hit) + '. It doesn’t take ' + naming(s.miss) + '.';
    if (s && s.kind === 'not') return '<b>Not this one.</b> The ' + its + ' in the hint ' + (f.placement ? 'isn’t ' + naming(s.miss, 'in') + '. Undo takes it back out.'
      : 'doesn’t take ' + naming(s.miss) + '. Undo puts ' + (s.miss.length > 1 ? 'them' : 'it') + ' back.');
    if (s && s.kind === 'other') return '<b>Right, but not the one in the hint.</b> ' + (s.several ? 'Other patterns take those off.'
      : key(s.by) === key(f) ? 'That’s the same ' + its + ', but in ' + s.by.region + '. The hint has it in ' + f.region + '.'
      : 'That’s ' + (s.by.id === f.id ? 'another ' + its : name(s.by.id, true)) + ': ' + s.by.region + '.' +
        (s.more ? ' It has ' + s.more + ' more to cross off.' : '')) + (s.by && key(s.by) === key(f) ? ' That’s still to do.' : ' The hint’s is still to do.');
    return '<b>' + done(h) + ' of ' + n + '.</b> Right so far, with ' + h.left.length + ' more to cross off.';
  }

  root.SudokuFollow = { key, same, code, uncode, begin, judge, back, pack, brief, words };
})(typeof window !== 'undefined' ? window : globalThis);
