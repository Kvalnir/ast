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
  const GOES = 5;                           // how many places to try, if the first isn't it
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
  /* The longest stretch along each row (or column) with no real gap in it. */
  function longLines(sum, rows, len) {
    const gap = Math.max(3, Math.round(len * 0.012)), runs = [];
    for (let r = 0; r < rows; r++) {
      const at = r * (len + 1);
      let best = 0, from = -1, last = -1;
      for (let i = 0; i < len; i++) {
        if (sum[at + i + 1] === sum[at + i]) continue;
        if (from < 0 || i - last > gap) from = i;
        last = i;
        best = Math.max(best, last - from + 1);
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
      return { score: best.score, x: best.x * f, y: best.y * f, size: best.s * f,
               rows: place(got.rows, best.y, best.h), cols: place(got.cols, best.x, best.w) };
    });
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
  const apart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

  /* Everything drawn on that colour, as blobs of pixels that touch. */
  function blobs(img, x0, y0, x1, y1, bg) {
    const { width: w, data: p } = img, W = x1 - x0, H = y1 - y0, v = new Float32Array(W * H), seen = new Uint8Array(W * H), out = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = ((y + y0) * w + x + x0) * 4;
      v[y * W + x] = Math.max(Math.abs(p[i] - bg[0]), Math.abs(p[i + 1] - bg[1]), Math.abs(p[i + 2] - bg[2]));
    }
    const INK = 17, stack = [];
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
  /* Two inks in one blob, one of them red: a note with a stroke through it. */
  function struck(img, b, bg) {
    let red = 0, not = 0;
    b.px.forEach(q => {
      if (b.v[q] < 26) return;
      const x = q % b.W, y = (q - x) / b.W, i = ((y + b.y0) * img.width + x + b.x0) * 4, p = img.data;
      const r = (p[i] - Math.max(p[i + 1], p[i + 2])) - (bg[0] - Math.max(bg[1], bg[2]));
      if (r > 22) red++; else if (r < 12) not++;
    });
    return red > (red + not) * 0.15 && not > (red + not) * 0.15;
  }

  function cell(img, box, r, c) {
    const X0 = box.cols[c], X1 = box.cols[c + 1], Y0 = box.rows[r], Y1 = box.rows[r + 1], cw = X1 - X0, ch = Y1 - Y0;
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
    blobs(img, x0, y0, x1, y1, g.c).forEach(b => {
      const w = b.w / cw, h = b.h / ch;
      /* What is left of a line, a ring round the square, or a speck. */
      const l = b.x === 0, t = b.y === 0, e = b.x + b.w === b.W, f = b.y + b.h === b.H;
      if ((l && e) || (t && f) || (h < 0.1 && w < 0.1)) return;
      if ((l || e) && w < 0.08) return;
      if ((t || f) && h < 0.08) return;
      /* A chip: a filled shape with the note on it, so look again inside. Its edge is
         all one colour, or it fills the box round it. A bold 8 comes close to both,
         so whichever reads better as a digit is what it is. */
      let it = b, on = g.c, says = null;
      if (h > 0.14 && h < 0.42 && w < 0.42 && b.h > 7 && b.w > b.h * 0.6) {
        const bx = b.x0 + b.x, by = b.y0 + b.y, k = ground(img, bx, by, bx + b.w, by + b.h);
        if (apart(k.c, g.c) > 24 && k.part > 0.25) {
          let rim = 0, all = 0;
          const same = (x, y) => { const i = (y * img.width + x) * 4; all++; if (apart([img.data[i], img.data[i + 1], img.data[i + 2]], k.c) < 26) rim++; };
          const m = Math.max(1, Math.round(b.h * 0.05));
          for (let x = m + 2; x < b.w - m - 2; x++) { same(bx + x, by + m); same(bx + x, by + b.h - 1 - m); }
          for (let y = m + 2; y < b.h - m - 2; y++) { same(bx + m, by + y); same(bx + b.w - 1 - m, by + y); }
          if (rim > all * 0.75 || b.n > b.w * b.h * 0.9) {
            const n = Math.max(1, Math.round(b.h * 0.07));
            const inside = blobs(img, bx + n, by + n, bx + b.w - n, by + b.h - n, k.c).filter(q => q.h > b.h * 0.35).sort((p, q) => q.n - p.n)[0];
            const a = glyph(b), z = inside && glyph(inside), good = q => q.sure * (1 - q.junk);
            says = a;
            if (z && good(z) > good(a)) { it = inside; on = k.c; says = z; }
          }
        }
      }
      /* A digit is the big one, in the middle. */
      const mid = Math.abs((b.x0 + b.x + b.w / 2 - X0) / cw - 0.5) < 0.13 && Math.abs((b.y0 + b.y + b.h / 2 - Y0) / ch - 0.5) < 0.13;
      if (it === b && (h >= 0.4 && h < 0.92 || (h >= 0.285 && mid && h > w * 0.8))) {
        /* More than one is a digit and something left over from a line or a corner. */
        const a = says || glyph(b), good = a.sure * (1 - a.junk);
        if (!big || good > big.good) big = { b, a, good };
        return;
      }
      if (h < 0.1 || h >= 0.42 || w > 0.45) return;
      const cx = (b.x0 + b.x + b.w / 2 - X0) / cw, cy = (b.y0 + b.y + b.h / 2 - Y0) / ch;
      const slot = Math.min(2, Math.max(0, Math.floor(cy * 3))) * 3 + Math.min(2, Math.max(0, Math.floor(cx * 3))) + 1;
      out.notes.push(Object.assign({ slot, peak: it.peak, struck: struck(img, it, on), lit: it !== b }, says || glyph(it)));
    });
    if (big) {
      Object.assign(out, big.a);
      out.digit = out.d;
      out.ink = ink(img, big.b);
      out.notes = [];
    }
    return out;
  }

  /* ---------------- the whole board ---------------- */
  const median = a => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0);
  function readAt(img, box) {
    const all = [];
    for (let i = 0; i < 81; i++) all.push(cell(img, box, Math.floor(i / 9), i % 9));
    const digits = all.filter(c => c.digit);

    /* Notes. Most apps keep each one in its own place in the square, and there the
       place says which it is, better than reading it does. Where the two mostly
       disagree the app packs them together, so it is what they say that counts. */
    const flat = [].concat(...all.map(c => c.notes));
    const placed = flat.filter(n => n.slot === n.d).length >= flat.length * 0.6;
    const usual = median(flat.filter(n => !n.lit).map(n => n.peak));
    const bit = d => 1 << d, notes = [], off = [];
    all.forEach(c => {
      let a = 0, x = 0;
      c.notes.forEach(n => {
        if (!placed && (n.sure < 0.5 || n.junk > 0.4)) return;
        const d = placed ? n.slot : n.d;
        a |= bit(d);
        if (n.struck || (!n.lit && n.peak < usual * 0.5)) x |= bit(d);
      });
      notes.push(a); off.push(x);
    });

    /* Printed, or put in by you. The squares with no digit in them show what an
       open square looks like, so a digit on one of those colours is yours and one
       on a colour of its own was printed. A digit that is lit up says nothing
       either way. Where the squares are all one colour it is the ink: yours is in
       colour and the printed ones aren't. null is not known. */
    const open = [];
    all.forEach(c => { if (!c.digit && !open.some(o => apart(o, c.bg) < 5)) open.push(c.bg); });
    const tint = c => (open.length ? Math.min(...open.map(o => apart(o, c.bg))) : 0);
    const vivid = c => Math.max(...c) - Math.min(...c);
    const lit = c => c.digit && tint(c) > 34 && vivid(c.bg) > 60 &&
      digits.every(o => apart(o.bg, c.bg) > 6 || o.digit === c.digit);
    let given = all.map(c => (!c.digit ? false : lit(c) ? null : tint(c) > 5));
    if (digits.every(c => lit(c) || tint(c) <= 5)) {
      const hue = all.map(c => c.digit && vivid(c.ink) > 60);
      given = all.map((c, i) => (!c.digit ? false : digits.some((o, k) => vivid(o.ink) > 60) && digits.some(o => vivid(o.ink) <= 60) ? !hue[i] : null));
    }
    return {
      box, count: digits.length, noted: flat.length,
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
    if (!got) {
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
    let best = null;
    for (const box of find(img)) {
      const r = readAt(img, box), p = puzzle(r);
      if (p.ok) return Object.assign(r, { puzzle: p });
      const sense = r.sure.reduce((n, v, i) => n + (r.grid[i] ? v - 0.5 : 0), 0);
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
