/* scan.js — a board out of a screenshot.

   Given the pixels of a picture, says where the grid is and what is in every
   square: a digit, or notes, which of those are crossed off, and whether a digit
   was printed or put in by you. It is all done here, in the browser. The picture
   goes nowhere, and nothing else is loaded to do it.

   Each step is a function below:

     find()     where the ten lines each way are
     cell()     what is drawn in one square, as separate blobs
     name()     which digit a blob is, by the small network in digits.js
     readAt()   the whole board, and what the colours of the squares mean
     puzzle()   whether that is a Sudoku: it has one answer, so a digit that was
                misread nearly always shows, and can often be put right

   and board() does all four, trying the next likeliest place for the grid when the
   first one makes no sense.

   It is for screenshots, which are flat and square on. A photo of a newspaper
   is neither, and it will usually say it can't find a grid. */
(function (root) {
  'use strict';
  const C = root.SudokuCore, D = root.SudokuDigits;
  const SIDE = 16;                          // a digit is looked at as 16 by 16

  /* ---------------- which digit ---------------- */
  let net = null;
  function unpack() {
    if (net) return net;
    const raw = Uint8Array.from(root.atob(D.data), c => c.charCodeAt(0)), v = new DataView(raw.buffer);
    const { n, h, out } = D, w1 = new Float32Array(n * h), w2 = new Float32Array(h * out);
    let at = 0;
    for (let i = 0; i < n * h; i++) w1[i] = v.getInt8(at++) * D.s1;
    for (let i = 0; i < h * out; i++) w2[i] = v.getInt8(at++) * D.s2;
    const f = k => { const a = new Float32Array(k); for (let i = 0; i < k; i++) { a[i] = v.getFloat32(at, true); at += 4; } return a; };
    net = { w1, w2, b1: f(h), b2: f(out), n, h, out };
    return net;
  }
  /* The best two, how sure it is of the first, and how much it looks like
     something that isn't a digit at all. */
  function name(x) {
    const { w1, w2, b1, b2, n, h, out } = unpack(), mid = new Float32Array(h), z = new Float32Array(out);
    for (let j = 0; j < h; j++) {
      let s = b1[j];
      for (let i = 0; i < n; i++) if (x[i]) s += x[i] * w1[i * h + j];
      mid[j] = s > 0 ? s : 0;
    }
    let top = -Infinity;
    for (let k = 0; k < out; k++) {
      let s = b2[k];
      for (let j = 0; j < h; j++) if (mid[j]) s += mid[j] * w2[j * out + k];
      z[k] = s;
      top = Math.max(top, s);
    }
    const p = [...z].map(v => Math.exp(v - top)), all = p.reduce((a, b) => a + b, 0);
    const best = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort((a, b) => p[b - 1] - p[a - 1]);
    return { d: best[0], next: best[1], sure: p[best[0] - 1] / all, junk: p[9] / all };
  }
  /* A blob, shrunk to 16 by 16 by averaging, its shape kept and centred. The same
     sum tools/digits.py does before it trains on one. */
  function shrink(v, w, h) {
    const s = SIDE / Math.max(w, h), W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s));
    const x0 = (SIDE - W) >> 1, y0 = (SIDE - H) >> 1, out = new Float32Array(SIDE * SIDE);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const xa = i * w / W, xb = (i + 1) * w / W, ya = j * h / H, yb = (j + 1) * h / H;
      let sum = 0, area = 0;
      for (let y = Math.floor(ya); y < Math.ceil(yb); y++) {
        const hy = Math.min(yb, y + 1) - Math.max(ya, y);
        for (let x = Math.floor(xa); x < Math.ceil(xb); x++) {
          const a = hy * (Math.min(xb, x + 1) - Math.max(xa, x));
          sum += a * v[y * w + x]; area += a;
        }
      }
      out[(y0 + j) * SIDE + x0 + i] = area ? sum / area : 0;
    }
    return out;
  }

  /* ---------------- where the grid is ----------------
     A line is a row of pixels where the colour changes from one side to the other,
     for a long way without a break. Some boards draw every line, some only the
     heavy ones and tell the squares apart by tint, and some run off the edges of
     the screen; all of them have the change of colour. So: list the rows and
     columns that have a long one, take every pair of each that could be the two
     ends of a square, and score what is found at each ninth of the way between. */
  const JUMP = 9;                           // how much of a change counts, of 255
  const GOES = 7;                           // how many places to try, if the first isn't it
  function edges(img) {
    const { width: w, height: h, data: p } = img;
    const across = new Uint32Array((w + 1) * h), down = new Uint32Array((h + 1) * w), W = w * 4;
    for (let y = 0; y < h; y++) {
      const row = y * (w + 1), up = Math.max(0, y - 1) * W, dn = Math.min(h - 1, y + 1) * W;
      let n = 0;
      for (let x = 0, a = up, b = dn; x < w; x++, a += 4, b += 4) {
        const r = p[a] - p[b], g = p[a + 1] - p[b + 1], u = p[a + 2] - p[b + 2];
        if (r > JUMP || r < -JUMP || g > JUMP || g < -JUMP || u > JUMP || u < -JUMP) n++;
        across[row + x + 1] = n;
      }
    }
    for (let y = 0; y < h; y++) {
      const row = y * W;
      for (let x = 0; x < w; x++) {
        const a = row + (x ? x - 1 : 0) * 4, b = row + (x < w - 1 ? x + 1 : x) * 4, col = x * (h + 1) + y;
        const r = p[a] - p[b], g = p[a + 1] - p[b + 1], u = p[a + 2] - p[b + 2];
        down[col + 1] = down[col] + (r > JUMP || r < -JUMP || g > JUMP || g < -JUMP || u > JUMP || u < -JUMP ? 1 : 0);
      }
    }
    return { w, h, across, down };
  }
  /* A smaller copy to look for the grid in, by averaging. Every line is still
     there, a quarter of the work. */
  function fewer(img, f) {
    if (f < 2) return img;
    const w = Math.floor(img.width / f), h = Math.floor(img.height / f), p = img.data, W = img.width, d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < f; j++) for (let i = 0, k = ((y * f + j) * W + x * f) * 4; i < f; i++, k += 4) { r += p[k]; g += p[k + 1]; b += p[k + 2]; }
      const o = (y * w + x) * 4, n = f * f;
      d[o] = r / n; d[o + 1] = g / n; d[o + 2] = b / n; d[o + 3] = 255;
    }
    return { width: w, height: h, data: d };
  }
  /* The longest stretch along each row (or column) with no real gap in it. Boxes
     with round corners and a space between them break the lines they are on, so three
     long pieces with less than a third of one between them are a stretch as well. */
  function longLines(sum, rows, len) {
    const gap = Math.max(3, Math.round(len * 0.012)), runs = [];
    for (let r = 0; r < rows; r++) {
      const at = r * (len + 1), bits = [];
      let best = 0, from = -1, last = -1;
      for (let i = 0; i < len; i++) {
        if (sum[at + i + 1] === sum[at + i]) continue;
        if (from < 0 || i - last > gap) { if (from >= 0) bits.push([from, last]); from = i; }
        last = i;
        best = Math.max(best, last - from + 1);
      }
      if (from >= 0) bits.push([from, last]);
      for (let k = 2; k < bits.length; k++) {
        const [a, b, c] = bits.slice(k - 2, k + 1), long = [a, b, c].map(q => q[1] - q[0] + 1), least = Math.min(...long);
        if (least > 30 && least > Math.max(...long) * 0.7 && Math.max(b[0] - a[1], c[0] - b[1]) < least * 0.34) best = Math.max(best, c[1] - a[0] + 1);
      }
      runs.push(best);
    }
    const least = Math.max(60, len * 0.07), out = [];
    for (let r = 0; r < rows; r++) {
      if (runs[r] < least) continue;
      let top = true;
      for (let k = -2; k <= 2; k++) if (k && runs[r + k] !== undefined && (runs[r + k] > runs[r] || (runs[r + k] === runs[r] && k < 0))) top = false;
      if (top) out.push([r, runs[r]]);
    }
    return out.sort((a, b) => b[1] - a[1]).slice(0, 46).map(x => x[0]);
  }
  function find(full) {
    const f = Math.max(1, Math.floor(Math.min(full.width, full.height) / 450)), img = fewer(full, f);
    const e = edges(img), { w, h } = e;
    const rows = longLines(e.across, h, w), cols = longLines(e.down, w, h);
    /* One that runs off the screen has the edge of the screen for a side. */
    [0, w].forEach(x => { if (!cols.includes(x)) cols.push(x); });
    [0, h].forEach(y => { if (!rows.includes(y)) rows.push(y); });
    rows.sort((a, b) => a - b); cols.sort((a, b) => a - b);
    /* How much of a line there is at `at`, or a pixel or two either side of it. */
    const cover = (sum, count, len, at, from, to, slack) => {
      if (at < slack || at > count - 1 - slack) return [0.5, at];
      from = Math.max(0, from); to = Math.min(len, to);
      let best = 0, where = at;
      /* From the middle out, and further only for a clearly better one: a ring round
         the board is as good a line as its edge is. */
      for (let j = 0; j <= slack * 2; j++) {
        const r = Math.round(at) + (j % 2 ? (j + 1) / 2 : -j / 2);
        if (r < 0 || r >= count) continue;
        const row = r * (len + 1), n = (sum[row + to] - sum[row + from]) / (to - from);
        if (n > best * 1.1) { best = n; where = r; }
      }
      return [best, where];
    };
    const lines = (y0, x0, s, slack) => {
      const out = [[], []];
      let sum = 0;
      for (let k = 0; k < 10; k++) {
        const a = cover(e.across, h, w, y0 + k * s / 9, Math.round(x0), Math.round(x0 + s), slack);
        const b = cover(e.down, w, h, x0 + k * s / 9, Math.round(y0), Math.round(y0 + s), slack);
        out[0].push(a); out[1].push(b);
        sum += (a[0] + b[0]) * (k % 3 ? 1 : 2);
      }
      return { score: sum / 28, rows: out[0], cols: out[1] };
    };
    const top = [];
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
      const s = rows[j] - rows[i];
      if (s < 100) continue;
      for (let k = 0; k < cols.length; k++) for (let l = k + 1; l < cols.length; l++) {
        const t = cols[l] - cols[k];
        if (t > s * 1.03 + 2) break;
        if (t < s * 0.97 - 2) continue;
        const got = lines(rows[i], cols[k], (s + t) / 2, Math.max(1, Math.round(s * 0.004)));
        /* Of two much the same, the larger: a box has lines round it as well. */
        const score = got.score + s / Math.min(w, h) * 0.02;
        if (score < 0.45 || (top.length === GOES && score <= top[GOES - 1].score)) continue;
        const b = { score, y: rows[i], x: cols[k], s: (s + t) / 2, h: s, w: t }, near = s * 0.03;
        const same = top.findIndex(o => Math.abs(o.y - b.y) < near && Math.abs(o.x - b.x) < near && Math.abs(o.s - b.s) < near);
        if (same >= 0) { if (top[same].score >= score) continue; top.splice(same, 1); }
        top.push(b);
        top.sort((p, q) => q.score - p.score);
        top.length = Math.min(top.length, GOES);
      }
    }
    return top.map(best => {
      /* Each line where it really is, if it can be seen, and where it should be if
         it can't. */
      const got = lines(best.y, best.x, best.s, Math.max(2, Math.round(best.s * 0.012)));
      const place = (list, from, size) => list.map(([n, at], k) => (n > 0.6 ? at + 0.5 : from + k * size / 9) * f);
      const rows = place(got.rows, best.y, best.h), cols = place(got.cols, best.x, best.w), seen = list => list.map(v => v[0] > 0.6);
      return { score: best.score, x: best.x * f, y: best.y * f, size: best.s * f,
               rows, cols, tall: boxed(rows, f, seen(got.rows)), wide: boxed(cols, f, seen(got.cols)) };
    });
  }
  /* Where each square starts and stops along one side, from the two lines inside each
     box. They are the ones to go by: there can be a space between one box and the next,
     and a ring round the board that is a better line than its edge. Nearly always they
     are evenly spaced, and the best even spacing through them is nearer than any one
     is, which is only as good as the small copy it was found in. One or two can be
     some other line altogether, so those that are nothing like it are left out. So is
     one that wasn't seen, if four were, as it was only put where the edge of the board
     says, and that may be a ring round it. Where no spacing fits, each box has its own
     place. The line between two boxes goes to the middle of whatever is there. */
  function boxed(at, f, seen) {
    const size = (at[9] - at[0]) / 9, slack = f * 1.3 + size * 0.02;
    const fit = ks => {
      const n = ks.length, k0 = ks.reduce((s, k) => s + k, 0) / n, mean = ks.reduce((s, k) => s + at[k], 0) / n;
      const step = ks.reduce((s, k) => s + (k - k0) * (at[k] - mean), 0) / ks.reduce((s, k) => s + (k - k0) ** 2, 0);
      return { step, from: mean - k0 * step, off: Math.max(...ks.map(k => Math.abs(mean + (k - k0) * step - at[k]))) };
    };
    const inner = [1, 2, 4, 5, 7, 8], sure = inner.filter(k => seen[k]), all = sure.length > 3 ? sure : inner, out = [];
    let even = fit(all);
    for (let n = 1; n < 3 && even.off > slack; n++) {
      all.forEach(p => all.forEach(q => {
        if (n === 1 ? p !== q : p >= q) return;
        const got = fit(all.filter(k => k !== p && k !== q));
        if (got.off < even.off) even = got;
      }));
    }
    const sound = even.off <= slack, one = sound ? even.step : (at[2] - at[1] + at[5] - at[4] + at[8] - at[7]) / 3;
    if (Math.abs(one - size) > size * 0.12) return at.slice(1).map((to, k) => [at[k], to]);
    for (let k = 0; k < 9; k++) {
      const b = k - k % 3, from = sound ? even.from + k * one : (at[b + 1] + at[b + 2]) / 2 + (k % 3 - 1.5) * one;
      out.push([from, from + one]);
    }
    for (let k = 0; k <= 9; k++) at[k] = !k ? out[0][0] : k === 9 ? out[8][1] : (out[k - 1][1] + out[k][0]) / 2;
    return out;
  }

  /* ---------------- one square ---------------- */
  /* The colour most of an area is. */
  function ground(img, x0, y0, x1, y1) {
    const { width: w, data: p } = img, n = new Map();
    let best = 0, top = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4, k = (p[i] >> 3) << 10 | (p[i + 1] >> 3) << 5 | p[i + 2] >> 3, c = (n.get(k) || 0) + 1;
      n.set(k, c);
      if (c > top) { top = c; best = k; }
    }
    const mid = [best >> 10 << 3, (best >> 5 & 31) << 3, (best & 31) << 3], sum = [0, 0, 0];
    let m = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      if (Math.abs(p[i] - mid[0]) > 12 || Math.abs(p[i + 1] - mid[1]) > 12 || Math.abs(p[i + 2] - mid[2]) > 12) continue;
      sum[0] += p[i]; sum[1] += p[i + 1]; sum[2] += p[i + 2]; m++;
    }
    return { c: m ? sum.map(v => v / m) : mid, part: m / Math.max(1, (x1 - x0) * (y1 - y0)) };
  }
  /* How far from a chip's colour still counts as it. Saved as a JPEG one colour is a dozen,
     and one that stands well clear of its square can stray further and not be the square. */
  const stray = (c, bg) => { const d = apart(c, bg); return Math.min(48, Math.max(26, d * 0.25), d * 0.6); };
  /* What most of a chip is, and how much of it that is: of its commonest colours, the one
     with the most near it. */
  function filling(img, x0, y0, x1, y1, bg) {
    const px = [], n = new Map();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * img.width + x) * 4, c = [img.data[i], img.data[i + 1], img.data[i + 2]], k = (c[0] >> 4) << 8 | (c[1] >> 4) << 4 | c[2] >> 4;
      px.push(c); n.set(k, (n.get(k) || 0) + 1);
    }
    let best = { c: bg, near: 26, part: 0 };
    [...n].sort((p, q) => q[1] - p[1]).slice(0, 5).forEach(([k]) => {
      const mid = [(k >> 8 << 4) + 8, ((k >> 4 & 15) << 4) + 8, ((k & 15) << 4) + 8], own = px.filter(c => apart(c, mid) < 20);
      const c = [0, 1, 2].map(j => own.reduce((s, q) => s + q[j], 0) / Math.max(1, own.length)), near = stray(c, bg);
      const part = px.filter(q => apart(q, c) < near).length / px.length;
      if (apart(c, bg) > 24 && part > best.part) best = { c, near, part };
    });
    return best;
  }
  const apart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

  /* Everything drawn on that colour, as blobs of pixels that touch. */
  function blobs(img, x0, y0, x1, y1, bg, round, chip) {
    const { width: w, data: p } = img, W = x1 - x0, H = y1 - y0, v = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = ((y + y0) * w + x + x0) * 4;
      v[y * W + x] = Math.max(Math.abs(p[i] - bg[0]), Math.abs(p[i + 1] - bg[1]), Math.abs(p[i + 2] - bg[2]));
    }
    if (round) corners(v, W, H, round);
    /* On a chip only what is well inked: the colour under it wavers in a JPEG. */
    if (chip) { const least = v.reduce((m, q) => Math.max(m, q), 0) * 0.25; v.forEach((q, i) => { if (q < least) v[i] = 0; }); }
    return touching(v, W, H, x0, y0);
  }
  /* What shows round a square with round corners isn't in it, and nor is the bend of a
     ring round it or round the board: whatever is met first going in from a corner, if
     it runs from one side to the other at full strength, which the soft edge of a note
     does not. No further in than `far`.
     A note printed right in the corner of its square meets both sides at full strength
     too. But a bend curves out towards the corner, so all of it is on that side of a
     straight line between the two places where it meets them, and a third of a note or
     more is past it. What goes on along a side, out of reach, is wider than a note is. */
  function corners(v, W, H, far) {
    const seen = new Uint8Array(W * H);
    [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]].forEach(([cx, cy]) => {
      const dx = cx ? -1 : 1, dy = cy ? -1 : 1;
      for (let k = 0; k < far * 0.22; k++) {
        const stack = [(cy + dy * k) * W + cx + dx * k], all = [];
        let up = 0, side = 0, peak = 0, a = 0, b = 0;
        while (stack.length) {
          const q = stack.pop(), x = q % W, y = (q - x) / W;
          if (seen[q] || v[q] <= INK || Math.abs(x - cx) + Math.abs(y - cy) > far) continue;
          seen[q] = 1; all.push(q);
          peak = Math.max(peak, v[q]);
          if (x === cx) { side = Math.max(side, v[q]); b = Math.max(b, Math.abs(y - cy) + 1); }
          if (y === cy) { up = Math.max(up, v[q]); a = Math.max(a, Math.abs(x - cx) + 1); }
          for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (x + i >= 0 && x + i < W && y + j >= 0 && y + j < H) stack.push((y + j) * W + x + i);
        }
        if (Math.min(up, side) <= peak * 0.6) continue;
        const past = all.filter(q => { const x = q % W; return Math.abs(x - cx) / a + Math.abs((q - x) / W - cy) / b > 1; });
        if (past.length < all.length * 0.2 || Math.max(a, b) > far) all.forEach(q => { v[q] = 0; });
      }
    });
  }
  const INK = 17;
  function touching(v, W, H, x0, y0) {
    const seen = new Uint8Array(W * H), out = [], stack = [];
    for (let s = 0; s < W * H; s++) {
      if (seen[s] || v[s] <= INK) continue;
      const px = [];
      let l = W, r = 0, t = H, b = 0, peak = 0;
      stack.push(s); seen[s] = 1;
      while (stack.length) {
        const q = stack.pop(), x = q % W, y = (q - x) / W;
        px.push(q);
        if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
        if (v[q] > peak) peak = v[q];
        for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
          const nx = x + dx, ny = y + dy, k = ny * W + nx;
          if (nx >= 0 && nx < W && ny >= 0 && ny < H && !seen[k] && v[k] > INK) { seen[k] = 1; stack.push(k); }
        }
      }
      out.push({ x: l, y: t, w: r - l + 1, h: b - t + 1, n: px.length, peak, px, v, W, H, x0, y0 });
    }
    return out;
  }
  /* A blob as the network wants it: how strong the ink is, cut close. */
  function glyph(b) {
    let l = b.W, r = 0, t = b.H, m = 0;
    b.px.forEach(q => {
      if (b.v[q] < b.peak * 0.4) return;
      const x = q % b.W, y = (q - x) / b.W;
      if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > m) m = y;
    });
    const w = r - l + 1, h = m - t + 1, v = new Float32Array(w * h);
    b.px.forEach(q => {
      const x = q % b.W, y = (q - x) / b.W;
      if (x >= l && x <= r && y >= t && y <= m) v[(y - t) * w + x - l] = Math.min(1, b.v[q] / b.peak);
    });
    return name(shrink(v, w, h));
  }
  /* A plain bar, at any slant: a piece of a line, where a 1 has a flag or a foot. By
     how far its ink is spread across it against how far along. */
  function bar(b) {
    let n = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
    b.px.forEach(q => { const f = b.v[q], x = q % b.W, y = (q - x) / b.W; n += f; mx += f * x; my += f * y; xx += f * x * x; yy += f * y * y; xy += f * x * y; });
    mx /= n; my /= n;
    const a = xx / n - mx * mx, d = yy / n - my * my, c = xy / n - mx * my, r = Math.sqrt((a - d) ** 2 / 4 + c * c);
    return ((a + d) / 2 - r) / ((a + d) / 2 + r) < 0.18 ** 2;
  }
  /* The colour of the ink, from where it is strongest. */
  function ink(img, b) {
    const sum = [0, 0, 0];
    let n = 0;
    b.px.forEach(q => {
      if (b.v[q] < b.peak * 0.85) return;
      const x = q % b.W, y = (q - x) / b.W, i = ((y + b.y0) * img.width + x + b.x0) * 4;
      sum[0] += img.data[i]; sum[1] += img.data[i + 1]; sum[2] += img.data[i + 2]; n++;
    });
    return sum.map(v => v / Math.max(1, n));
  }
  /* Two inks in one blob, one of them red: a note with a stroke through it. Red in
     itself, and redder than the square is: plain grey ink is redder than a green
     square, which had every note in the selected one down as crossed off. Red, too,
     and not the amber of a note in a hint, nor the orange that yellow ink has for an edge
     in a picture saved as a JPEG.
     Each pixel is taken with the ones beside it. Windows draws small text with its
     left edges orange and its right edges blue, and together they are very nearly
     plain ink: 21 at most of what `own` measures, where a stroke is 56 or more. */
  function struck(img, b, bg) {
    let red = 0, not = 0;
    b.px.forEach(q => {
      if (b.v[q] < 26) return;
      const x = q % b.W, y = (q - x) / b.W, at = x + b.x0, row = (y + b.y0) * img.width, p = img.data;
      const l = (row + Math.max(0, at - 1)) * 4, m = (row + at) * 4, n = (row + Math.min(img.width - 1, at + 1)) * 4;
      const c = [0, 1, 2].map(k => (p[l + k] + p[m + k] + p[n + k]) / 3);
      const own = c[0] - Math.max(c[1], c[2]), r = own - (bg[0] - Math.max(bg[1], bg[2]));
      if (r > 22 && own > 36 && c[1] - c[2] < (c[0] - c[2]) * 0.35) red++; else if (r < 12 || own < 6) not++;
    });
    return red > (red + not) * 0.15 && not > (red + not) * 0.15;
  }

  /* Chips of one colour that meet, along a side or only at a corner, are one shape. They
     are all one size, so it divides evenly: the part of it in each share, the fullest first. */
  function parts(b, cw, ch) {
    const nx = Math.max(1, Math.round(b.w / cw / 0.3)), ny = Math.max(1, Math.round(b.h / ch / 0.3)), all = [];
    b.px.forEach(q => {
      const x = q % b.W, y = (q - x) / b.W, k = Math.floor((y - b.y) / b.h * ny) * nx + Math.floor((x - b.x) / b.w * nx);
      const p = all[k] = all[k] || { l: x, r: x, t: y, m: y, n: 0 };
      p.l = Math.min(p.l, x); p.r = Math.max(p.r, x); p.t = Math.min(p.t, y); p.m = Math.max(p.m, y); p.n++;
    });
    return all.filter(Boolean).map(p => ({ x: p.l, y: p.t, w: p.r - p.l + 1, h: p.m - p.t + 1, n: p.n })).sort((p, q) => q.n - p.n);
  }

  /* A chip has its note on a colour of its own, and with a ring round it as well it
     can touch the note beside it or the edge of the square, and come out as one
     shape too big to be a note. This finds the chip in one of those, by its fill,
     and gives back where it is, what is on it, and the rest without it. A bold 3 is
     as solid as a chip is, but a chip has its fill along every side of it. */
  function takeChip(img, b, bg, cw, ch, place) {
    const colour = q => { const x = q % b.W, i = (((q - x) / b.W + b.y0) * img.width + x + b.x0) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
    const n = new Map(), one = glyph(b), asOne = one.sure * (1 - one.junk);
    b.px.forEach(q => { const [r, g, u] = colour(q), k = (r >> 3) << 10 | (g >> 3) << 5 | u >> 3; n.set(k, (n.get(k) || 0) + 1); });
    for (const [k] of [...n].sort((x, y) => y[1] - x[1]).slice(0, 4)) {
      const fill = [(k >> 10 << 3) + 4, ((k >> 5 & 31) << 3) + 4, ((k & 31) << 3) + 4], v = new Float32Array(b.W * b.H), near = stray(fill, bg);
      b.px.forEach(q => { if (apart(colour(q), fill) < near) v[q] = 255; });
      const small = q => q.w >= cw * 0.14 && q.w <= cw * 0.42 && q.h >= ch * 0.14 && q.h <= ch * 0.42 && q.n >= q.w * q.h * 0.36;
      const whole = touching(v, b.W, b.H, b.x0, b.y0).sort((x, y) => y.n - x.n)[0];
      if (!whole) continue;
      const met = whole.w > cw * 0.42 || whole.h > ch * 0.42;
      for (const a of (met ? parts(whole, cw, ch) : [whole]).filter(small)) {
        const rim = Math.max(1, Math.round(a.h * 0.06)), cut = Math.round(a.h * 0.2);
        /* On the edge or just inside it: the note can come very near one side. */
        const full = (x, y, dx, dy, len) => [rim, rim >> 1, 0].some(m => {
          let c = 0;
          for (let i = cut; i < len - cut; i++) if (v[(a.y + (y ? y - m : m * dx) + dy * i) * b.W + a.x + (x ? x - m : m * dy) + dx * i]) c++;
          return c > (len - cut * 2) * 0.8;
        });
        /* One against the edge of the square can have that side of it cut away. */
        const by = a.h * 0.15;
        if (!((a.x < by || full(0, 0, 0, 1, a.h)) && (a.x + a.w > b.W - by || full(a.w - 1, 0, 0, 1, a.h)))) continue;
        const ends = (a.y < by || full(0, 0, 1, 0, a.w)) && (a.y + a.h > b.H - by || full(0, a.h - 1, 1, 0, a.w));
        const on = blobs(img, b.x0 + a.x, b.y0 + a.y, b.x0 + a.x + a.w, b.y0 + a.y + a.h, fill, a.h * 0.36, true)
          .filter(q => q.h > a.h * 0.35 && q.h < a.h).sort((x, y) => y.n - x.n)[0];
        /* A note as tall as its chip can break the top and bottom of it, and then it has to
           be a clear one. */
        const says = on && glyph(on), sure = on ? says.sure * (1 - says.junk) : 0;
        if (sure < (ends ? 0.5 : 0.9)) continue;
        /* The hole in a large 9 can pass for a note, and the two loops of an 8 divide like two
           chips. But what is on a chip reads better than all of it does together, and where
           two have met it is the note that goes in that part of the square. */
        if (sure < asOne || (met && says.d !== place(b.x0 + a.x + a.w / 2, b.y0 + a.y + a.h / 2))) continue;
        /* The ring goes with it: a side at a time, for as long as there is mostly
           something drawn there. */
        let l = a.x, r = a.x + a.w - 1, t = a.y, m = a.y + a.h - 1;
        const drawn = (x, y, dx, dy, len) => {
          let c = 0;
          for (let i = 0; i < len; i++) if (b.v[(y + dy * i) * b.W + x + dx * i] > INK) c++;
          return c > len * 0.6;
        };
        for (let i = 0; i < cw * 0.07; i++) {
          const more = [l > 0 && drawn(l - 1, a.y, 0, 1, a.h), r < b.W - 1 && drawn(r + 1, a.y, 0, 1, a.h), t > 0 && drawn(a.x, t - 1, 1, 0, a.w), m < b.H - 1 && drawn(a.x, m + 1, 1, 0, a.w)];
          /* A ring goes all the way round. What is on some sides only is the chip beside it. */
          if (i > cw * 0.02 && ![l === 0, r === b.W - 1, t === 0, m === b.H - 1].every((e, k) => e || more[k])) break;
          if (more[0]) l--;
          if (more[1]) r++;
          if (more[2]) t--;
          if (more[3]) m++;
        }
        /* Not a sliver of the edge it was cut along. */
        const left = new Float32Array(b.W * b.H);
        b.px.forEach(q => { const x = q % b.W, y = (q - x) / b.W; if (x < l || x > r || y < t || y > m) left[q] = b.v[q]; });
        return { x: b.x0 + a.x + a.w / 2, y: b.y0 + a.y + a.h / 2, on, fill,
          rest: touching(left, b.W, b.H, b.x0, b.y0).filter(q => !((q.w < cw * 0.1 && (q.x === r + 1 || q.x + q.w === l)) || (q.h < ch * 0.1 && (q.y === m + 1 || q.y + q.h === t)))) };
      }
    }
    return null;
  }

  function cell(img, box, r, c) {
    const [X0, X1] = box.wide[c], [Y0, Y1] = box.tall[r], cw = X1 - X0, ch = Y1 - Y0;
    let x0 = Math.max(0, Math.round(X0 + cw * 0.055)), x1 = Math.min(img.width, Math.round(X1 - cw * 0.055)),
        y0 = Math.max(0, Math.round(Y0 + ch * 0.055)), y1 = Math.min(img.height, Math.round(Y1 - ch * 0.055));
    if (x1 - x0 < 8 || y1 - y0 < 8) return { bg: [0, 0, 0], digit: 0, notes: [] };
    const g = ground(img, x0, y0, x1, y1), out = { bg: g.c, digit: 0, notes: [] };
    /* What is still showing of a thick line comes off each side, or it joins up with
       the notes beside it. */
    const line = (x, y, dx, dy, n) => {
      let off = 0;
      for (let k = 0; k < n; k++) { const i = ((y + dy * k) * img.width + x + dx * k) * 4; if (apart([img.data[i], img.data[i + 1], img.data[i + 2]], g.c) > 14) off++; }
      return off > n * 0.75;
    };
    for (let k = Math.ceil(cw * 0.07); k > 0; k--) {
      if (line(x0, y0, 0, 1, y1 - y0)) x0++;
      if (line(x1 - 1, y0, 0, 1, y1 - y0)) x1--;
      if (line(x0, y0, 1, 0, x1 - x0)) y0++;
      if (line(x0, y1 - 1, 1, 0, x1 - x0)) y1--;
    }
    let big = null;
    const place = (x, y) => Math.min(2, Math.max(0, Math.floor((y - Y0) / ch * 3))) * 3 + Math.min(2, Math.max(0, Math.floor((x - X0) / cw * 3))) + 1;
    const good = q => q.sure * (1 - q.junk), drawn = [];
    /* What is left when a chip is taken can be two more run together, so that is looked
       at again. It can be the bend of the square's round corner as well, which is thin
       and lies along two sides. */
    const bend = q => (q.x === 0 || q.x + q.w === q.W) && (q.y === 0 || q.y + q.h === q.H) && q.n < q.w * q.h * 0.5;
    const todo = blobs(img, x0, y0, x1, y1, g.c, cw * 0.3);
    for (const b of todo) {
      const chip = (b.h >= ch * 0.42 || b.w >= cw * 0.42) && takeChip(img, b, g.c, cw, ch, place);
      if (!chip) { drawn.push(b); continue; }
      out.notes.push(Object.assign({ slot: place(chip.x, chip.y), peak: chip.on.peak, struck: struck(img, chip.on, chip.fill), lit: true }, glyph(chip.on)));
      todo.push(...chip.rest.filter(q => !bend(q)));
    }
    drawn.forEach(b => {
      const w = b.w / cw, h = b.h / ch;
      /* What is left of a line, a ring round the square, or a speck. */
      const l = b.x === 0, t = b.y === 0, e = b.x + b.w === b.W, f = b.y + b.h === b.H;
      if ((l && e) || (t && f) || (h < 0.1 && w < 0.1)) return;
      if ((l || e) && w < 0.08) return;
      if ((t || f) && h < 0.08) return;
      /* A chip: a filled shape with the note on it, so look again inside. Its edge is
         all one colour, or it fills the box round it. There can be a ring round it
         in another colour, so the edge is looked for a little way in as well. A bold
         8 comes close to both, so whichever reads better as a digit is what it is. */
      let it = b, on = g.c, says = null;
      if (h > 0.14 && h < 0.47 && w < 0.47 && b.h > 7 && b.w > b.h * 0.6) {
        const bx = b.x0 + b.x, by = b.y0 + b.y, k = filling(img, bx, by, bx + b.w, by + b.h, g.c), near = k.near;
        if (apart(k.c, g.c) > 24 && k.part > 0.25) {
          const least = Math.max(1, Math.round(b.h * 0.05)), small = h < 0.42 && w < 0.42;
          let m = least - 1, rim = false, into = [0, 0, 0, 0];
          const side = (x, y, dx, dy, len) => {
            let c = 0;
            const turn = Math.max(m + 2, Math.round(len * 0.27));      // its corners are round
            for (let j = turn; j < len - turn; j++) {
              const i = ((by + y + dy * j) * img.width + bx + x + dx * j) * 4;
              if (apart([img.data[i], img.data[i + 1], img.data[i + 2]], k.c) < near) c++;
            }
            return [c, Math.max(0, len - turn * 2)];
          };
          while (!rim && m < Math.max(2, b.h * 0.17)) {
            m++;
            const all = [side(0, m, 1, 0, b.w), side(0, b.h - 1 - m, 1, 0, b.w), side(m, 0, 0, 1, b.h), side(b.w - 1 - m, 0, 0, 1, b.h)];
            /* Further in, or as big as a digit, each side has to do by itself: a bold
               3 has three that would. Not all as far in as each other, as part of a ring
               can have gone with the chip beside it. */
            all.forEach((q, s) => { if (!into[s] && q[0] > q[1] * 0.7) into[s] = m; });
            rim = into.every(Boolean);
            if (!rim && m === least && small && all.reduce((s, q) => s + q[0], 0) > all.reduce((s, q) => s + q[1], 0) * 0.75) { rim = true; into = into.map(() => m); }
          }
          if (rim || b.n > b.w * b.h * 0.9) {
            const [n, u, l, r] = into.map(q => Math.max(1, Math.round(b.h * 0.07), rim ? q : 0));
            const inside = blobs(img, bx + l, by + n, bx + b.w - r, by + b.h - u, k.c, 0, true).filter(q => q.h > b.h * 0.35).sort((p, q) => q.n - p.n)[0];
            const a = glyph(b), z = inside && glyph(inside);
            says = a;
            /* Clearly better, not by a hair: the hole in a bold 9 is a fair 4. */
            if (z && good(z) > good(a) + 0.1) { it = inside; on = k.c; says = z; }
          }
        }
      }
      /* A digit is the big one, in the middle. But what is no larger than a chip,
         as solid as one and hardly a digit at all is the note 5, on a chip that couldn't
         be made out. */
      const mid = Math.abs((b.x0 + b.x + b.w / 2 - X0) / cw - 0.5) < 0.13 && Math.abs((b.y0 + b.y + b.h / 2 - Y0) / ch - 0.5) < 0.13;
      if (it === b && (h >= 0.4 && h < 0.92 || (h >= 0.285 && mid && h > w * 0.8 && !(b.n > b.w * b.h * 0.72 && good(says || glyph(b)) < 0.35)))) {
        /* More than one is a digit and something left over from a line or a corner. */
        const a = says || glyph(b);
        if (!big || good(a) > good(big.a)) big = { b, a, side: l || e || t || f };
        return;
      }
      if (h < 0.1 || (it === b && (h >= 0.42 || w > 0.45))) return;
      const slot = place(b.x0 + b.x + b.w / 2, b.y0 + b.y + b.h / 2);
      out.notes.push(Object.assign({ slot, peak: it.peak, struck: struck(img, it, on), lit: it !== b,
        tone: ink(img, it).map((v, k) => v - on[k]) }, says || glyph(it)));
    });
    if (big) {
      Object.assign(out, big.a);
      out.digit = out.d;
      out.ink = ink(img, big.b);
      out.side = big.side;
      out.bar = out.digit === 1 && bar(big.b);
      out.notes = [];
    }
    return out;
  }

  /* Whether anything is drawn from one square into the next, which is what a hint
     is: one colour all the way over the line between them, for a short stretch of
     it, and not the colour of that line. Two notes facing each other have it showing
     in between. The lines go through digits and the notes round them are
     often faded, so what is under one can't be trusted. Gives back the colour of
     each place it happens. */
  function drawnOver(img, box, all) {
    const { width: w, height: h, data: p } = img, STEP = 0.035;
    const at = (x, y) => { const i = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4; return [p[i], p[i + 1], p[i + 2]]; };
    const found = [];
    for (let k = 1; k < 9; k++) for (let j = 0; j < 9; j++) [0, 1].forEach(way => {
      const line = way ? box.rows : box.cols, along = way ? box.cols : box.rows, from = along[j], size = along[j + 1] - from;
      const mid = Math.round(line[k] - 0.5);
      const one = all[way ? (k - 1) * 9 + j : j * 9 + k - 1].bg, two = all[way ? k * 9 + j : j * 9 + k].bg;
      const own = [0, 1, 2].map(c => median(Array.from({ length: 41 }, (_, i) => {
        const q = Math.round(from + size * (0.1 + i * 0.02));
        return (way ? at(q, mid) : at(mid, q))[c];
      })));
      /* Where no line shows it may be a pixel or two from here, and the edge of a chip
         on this side of it: so look further to each side. */
      const deep = line[k + 1] - line[k], d = apart(own, one) < 12 || apart(own, two) < 12 ? Math.max(4, Math.round(deep * STEP * 2)) : Math.max(2, Math.round(deep * STEP));
      /* One that starts or stops with the stretch looked at is the end of a thick
         line going the other way, and one in pieces is as wide as they are together:
         the edge of a chip, in a picture that has been squeezed. */
      const first = Math.round(from + size * 0.1), gap = Math.max(2, size * 0.05);
      let run = 0, far = 0, hue = null, since = 0, last = 0;
      const end = () => {
        const wide = last - since + 1;
        if (run > 1 && run > size * 0.02 && wide < size * 0.15 && since > first) found.push(hue);
        run = far = 0;
      };
      for (let q = first; q < from + size * 0.9; q++) {
        /* Straight over, or at a slant. */
        const on = way ? at(q, mid) : at(mid, q);
        const over = apart(on, own) > 30 && [0, 1, -1, 2, -2].some(tilt => {
          for (let s = -d; s <= d; s++) {
            const z = Math.round(q + s * tilt), c = way ? at(z, mid + s) : at(mid + s, z);
            if (apart(on, c) >= 30 || (s === -d && apart(c, one) <= 45) || (s === d && apart(c, two) <= 45)) return false;
          }
          return true;
        });
        if (over) {
          if (!run++) since = q;
          last = q;
          if (apart(on, one) > far) { far = apart(on, one); hue = on; }
        } else if (run && q - last > gap) end();
      }
    });
    /* And from corner to corner, where four squares meet: all along one slant and
       nowhere on the other, and not the colour of the lines that meet there. */
    for (let r = 1; r < 9; r++) for (let c = 1; c < 9; c++) [1, -1].forEach(tilt => {
      const x = Math.round(box.cols[c] - 0.5), y = Math.round(box.rows[r] - 0.5), size = box.cols[c + 1] - box.cols[c];
      const on = at(x, y), near = Math.max(2, Math.round(size * 0.045)), to = Math.max(4, Math.round(size * 0.1)), off = Math.round(size / 4);
      if ([at(x - off, y), at(x + off, y), at(x, y - off), at(x, y + off)].some(l => apart(l, on) < 30)) return;
      const bg = (dx, dy) => all[(dy < 0 ? r - 1 : r) * 9 + (dx < 0 ? c - 1 : c)].bg;
      for (let s = near; s <= to; s++) for (const m of [-s, s]) {
        const mine = at(x + m, y + m * tilt), other = at(x + m, y - m * tilt);
        if (apart(on, mine) >= 30 || apart(mine, bg(m, m * tilt)) <= 45 || apart(other, bg(m, -m * tilt)) > 45) return;
      }
      found.push(on);
    });
    return found;
  }

  /* ---------------- the whole board ---------------- */
  const median = a => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0);
  const HINTED = [[235, 192, 90], [221, 176, 74]];      // --b-pat, light and dark
  function readAt(img, box) {
    const all = [];
    for (let i = 0; i < 81; i++) all.push(cell(img, box, Math.floor(i / 9), i % 9));
    /* A line that ends in the middle of an open square reads as a 1, and so does one
       dash of a broken line. A digit stands clear of the edges of its square, reads
       as one, and is in the colour of the others and not of the line. Where the line
       is in that colour too, as it is here, a 1 has more to it than a plain bar has.
       And a note on its red tile, run together with the hatching round it, can read as a
       digit: not a sure one, and in no digit's colour.
       A line can be hard to see, with a chip at each end of it. This site also fades
       the notes a hint is not about, on a board with squares in --b-pat. */
    const drawn = drawnOver(img, box, all);
    const faint = all.reduce((n, c) => n + c.notes.filter(q => !q.lit && q.peak < 34).length, 0);
    const lines = drawn.length || (faint > 5 && all.some(c => HINTED.some(h => apart(h, c.bg) < 9)) ? 1 : 0);
    if (lines) {
      const clear = least => all.filter(c => c.digit > 1 && !c.side && c.sure * (1 - c.junk) >= least).map(c => c.ink);
      const inks = clear(0.6), best = clear(0.9);
      all.forEach(c => {
        if (c.digit && (c.side || c.sure * (1 - c.junk) < 0.6 ||
            (c.sure * (1 - c.junk) < 0.9 && best.length > 5 && !best.some(o => apart(o, c.ink) < 40)) ||
            (c.digit === 1 && (drawn.some(l => apart(l, c.ink) < 60 && (c.bar || !inks.some(o => apart(o, l) < 60))) ||
              !inks.some(o => apart(o, c.ink) < 40))))) c.digit = 0;
      });
    }
    const digits = all.filter(c => c.digit);

    /* Notes. Most apps keep each one in its own place in the square, and there the
       place says which it is, better than reading it does. Where the two mostly
       disagree the app packs them together, so it is what they say that counts. */
    const flat = [].concat(...all.map(c => c.notes));
    const placed = flat.filter(n => n.slot === n.d).length >= flat.length * 0.6;
    /* A pale one is crossed off, going by the others in the same ink: one that is faded is
       the same colour, only nearer to the square's. An app can have its plain notes in grey
       and the highlighted ones in yellow, and with most of them highlighted every plain one
       is pale beside the rest. */
    const plain = flat.filter(n => !n.lit), long = t => Math.hypot(...t);
    const alike = (a, b) => a.tone.reduce((s, v, k) => s + v * b.tone[k], 0) > long(a.tone) * long(b.tone) * 0.95;
    const pale = n => !n.lit && n.peak < median(plain.filter(o => alike(n, o)).map(o => o.peak)) * 0.5;
    const bit = d => 1 << d, notes = [], off = [];
    all.forEach(c => {
      let a = 0, x = 0;
      c.notes.forEach(n => {
        if (!placed && (n.sure < 0.5 || n.junk > 0.4)) return;
        const d = placed ? n.slot : n.d;
        a |= bit(d);
        if (n.struck || pale(n)) x |= bit(d);
      });
      notes.push(a); off.push(x);
    });

    /* Printed, or put in by you. The squares with no digit in them show what an
       open square looks like, so a digit on one of those colours is yours and one
       on a colour of its own was printed. A digit that is lit up says nothing
       either way, unless the others show that yours are in coloured ink. Where the
       squares are all one colour it is the ink too: yours is in colour and the
       printed ones aren't. They are if fewer than seventeen have a colour of their
       own, because no puzzle has fewer printed than that: those are lit, or wrong.
       null is not known. */
    const open = [];
    all.forEach(c => { if (!c.digit && !open.some(o => apart(o, c.bg) < 5)) open.push(c.bg); });
    const tint = c => (open.length ? Math.min(...open.map(o => apart(o, c.bg))) : 0);
    const vivid = c => Math.max(...c) - Math.min(...c);
    const lit = c => c.digit && tint(c) > 34 && vivid(c.bg) > 60 &&
      digits.every(o => apart(o.bg, c.bg) > 6 || o.digit === c.digit);
    /* An ink is a colour from 60 up, or from less where the printed digits are plainly
       under it: this site's own are as quiet as 32, beside printed ones of 10 or 25. The
       plain ones are the printed ones, so there are seventeen of them at least. A lit
       one has some of the colour it stands on in its ink, so it isn't asked where the
       line is, and has further to go to be over it. */
    const inks = digits.filter(c => !lit(c)).map(c => vivid(c.ink)).sort((a, b) => a - b);
    const least = 17 - (digits.length - inks.length);
    let cut = 60, gap = 10;
    inks.forEach((v, i) => {
      const step = inks[i + 1] - v;
      if (i + 1 >= least && v < 34 && v + step > 30 && step > gap) { gap = step; cut = Math.min(60, v + step / 2); }
    });
    const hued = c => vivid(c.ink) > (lit(c) ? Math.max(cut, 28) : cut);
    let given = all.map(c => (!c.digit ? false : lit(c) ? null : tint(c) > 5));
    if (digits.filter(c => tint(c) > 5).length < 17) {
      const both = digits.some(hued) && !digits.every(hued);
      given = all.map(c => (!c.digit ? false : both ? !hued(c) : null));
    }
    const inked = (want, hue) => all.some((c, i) => c.digit && given[i] === want && hued(c) === hue);
    if (inked(false, true) && inked(true, false) && !inked(false, false) && !inked(true, true)) {
      given = given.map((g, i) => (g === null ? !hued(all[i]) : g));
    }
    return {
      box, lines, count: digits.length, noted: flat.length,
      grid: all.map(c => c.digit), given, notes, off,
      sure: all.map(c => (c.digit ? c.sure * (1 - c.junk) : 1)), next: all.map(c => (c.digit ? c.next : 0))
    };
  }

  /* ---------------- against the rules ----------------
     The printed digits have one answer. If what was read doesn't, try the least
     certain of them as the digit they looked like next, one at a time and then in
     pairs. A digit of yours that is wrong is left as it is, because finding that is
     half of what anyone brings a board here for, unless it was hard to read and
     the answer is the other thing it could have been. */
  function answer(grid) {
    if (grid.filter(v => v).length < 17) return null;
    for (let i = 0; i < 81; i++) if (grid[i] && [...C.PEERS[i]].some(p => grid[p] === grid[i])) return null;
    const s = C.solve(grid.slice(), 2);
    return s.length === 1 ? s[0] : null;
  }
  function puzzle(r) {
    const grid = r.grid.slice(), printed = () => grid.map((v, i) => (v && r.given[i] !== false ? v : 0));
    const known = r.given.some(g => g === false) || r.given.every((g, i) => g || !grid[i]);
    const tries = known ? [printed, () => grid.slice()] : [() => grid.slice()];
    const test = () => { for (const t of tries) { const p = t(), s = answer(p); if (s) return { p, s }; } return null; };
    let got = test();
    const fixed = [];
    /* Not under a hint, where digits can be missing: changing another to make up for
       one gives the answer to some other puzzle. */
    if (!got && !r.lines) {
      const weak = grid.map((v, i) => i).filter(i => grid[i] && r.sure[i] < 0.995).sort((a, b) => r.sure[a] - r.sure[b]).slice(0, 9);
      const swap = i => { const was = grid[i]; grid[i] = r.next[i]; return () => { grid[i] = was; }; };
      for (let a = 0; a < weak.length && !got; a++) {
        const back = swap(weak[a]);
        got = test();
        if (got) fixed.push(weak[a]); else back();
      }
      for (let a = 0; a < weak.length && !got; a++) for (let b = a + 1; b < weak.length && !got; b++) {
        const one = swap(weak[a]), two = swap(weak[b]);
        got = test();
        if (got) fixed.push(weak[a], weak[b]); else { two(); one(); }
      }
    }
    if (!got) return { ok: false, grid, doubt: grid.map((v, i) => i).filter(i => grid[i] && r.sure[i] < 0.9) };
    grid.forEach((v, i) => { if (v && v !== got.s[i] && !got.p[i] && r.sure[i] < 0.9 && r.next[i] === got.s[i]) { grid[i] = got.s[i]; fixed.push(i); } });
    return { ok: true, p: got.p, s: got.s, grid, notes: r.notes, off: r.off, fixed };
  }

  /* The board in a picture, or null if there isn't one. The likeliest grid first,
     and on to the next only if what is in that one makes no sense as a Sudoku. */
  function board(img) {
    let best = null, top = null;
    for (const box of find(img)) {
      const r = readAt(img, box), p = puzzle(r);
      if (p.ok) return Object.assign(r, { puzzle: p });
      /* A box a row out can have more in it that reads as a digit than the right one
         has, but its lines are not as good. */
      if (top === null) top = box.score;
      const sense = r.sure.reduce((n, v, i) => n + (r.grid[i] ? v - 0.5 : 0), 0) - (top - box.score) * 80;
      if (!best || sense > best.sense) best = Object.assign(r, { puzzle: p, sense });
    }
    return best && best.sense > 5 ? best : null;
  }

  /* A picture as pixels, no larger than it needs to be. */
  const MOST = 4e6;
  async function pixels(file) {
    const pic = await root.createImageBitmap(file), k = Math.min(1, Math.sqrt(MOST / (pic.width * pic.height)));
    const c = root.document.createElement('canvas');
    c.width = Math.max(1, Math.round(pic.width * k)); c.height = Math.max(1, Math.round(pic.height * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(pic, 0, 0, c.width, c.height);
    if (pic.close) pic.close();
    return g.getImageData(0, 0, c.width, c.height);
  }

  root.SudokuScan = { pixels, board };
})(typeof window !== 'undefined' ? window : globalThis);
