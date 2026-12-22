/* sync.js — the same games and the same record on every device you play on.

   There is no account and nothing of the site's to hold it: you run the other
   end yourself (sync/ in the repo), and without one the site is what it always
   was. What travels is keep.js's parcel. A round is: take the parcel out of the
   box, put it together with what is here, and put that back if it says anything
   the one in the box didn't. The box takes a parcel only from someone who had the last
   one, so two devices at once means one of them goes round again.

   A code made on the first device is the whole of it. Hashed one way it is the
   number of the box, hashed another it is the key the parcel is locked with, and
   the server only ever sees the first. So whoever has the code has the games,
   and whoever runs the server doesn't.

   It doesn't touch the page. trainer.js says what is on the board and shows
   what comes back. */
(function (root) {
  'use strict';
  const Ke = root.SudokuKeep, Ga = root.SudokuGame;
  const KEY = 'ast:sync', CODE = '[A-Za-z0-9_-]{22}';
  const SOON = 5000, AGAIN = 30000, SLOW = 15 * 60000, PATIENCE = 12000;
  const { read, write } = Ga;

  /* ---------------- where, and the code ---------------- */
  const able = () => !!(root.crypto && root.crypto.subtle && root.fetch);
  function tidy(v) {
    if (!v || typeof v.url !== 'string' || !new RegExp('^' + CODE + '$').test(v.code)) return null;
    const at = place(v.url), text = x => (typeof x === 'string' ? x : ''), base = v.base || {};
    if (!at) return null;
    return { url: at, code: v.code, version: text(v.version), print: text(v.print), at: Number(v.at) || 0,
             joined: v.joined === true, no: Number(v.no) || 0, base: { p: text(base.p), at: Number(base.at) || 0 } };
  }
  const on = () => tidy(read(KEY));
  /* An address as somebody would type it, or null. */
  function place(text) {
    try {
      const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : 'https://' + text);
      if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return null;
      return u.origin + u.pathname.replace(/\/+$/, '');
    } catch (e) { return null; }
  }
  /* What was put in the box on the page: the server's address, for the first
     device, or the link the first one gave out. */
  function parse(text) {
    text = String(text).trim();
    const m = new RegExp('(?:#sync=|^)(' + CODE + ')@(\\S+)$').exec(text);
    let where = m ? m[2] : text;
    if (m) { try { where = decodeURIComponent(where); } catch (e) { return null; } }
    if (!where || /\s/.test(where) || /#/.test(where)) return null;
    const url = place(where);
    return url ? { url, code: m ? m[1] : null } : null;
  }
  const host = url => url.replace(/^https:\/\//, '');
  const link = v => root.location.href.replace(/[?#].*$/, '') + '#sync=' + v.code + '@' + encodeURIComponent(host(v.url)).replace(/%2F/g, '/').replace(/%3A/g, ':');
  function code() {
    const b = root.crypto.getRandomValues(new Uint8Array(16));
    return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  /* ---------------- locking it ---------------- */
  const utf8 = s => new TextEncoder().encode(s);
  const digest = async s => new Uint8Array(await root.crypto.subtle.digest('SHA-256', utf8(s)));
  const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  let held = null;                          // the last code's box and key
  async function keys(c) {
    if (held && held.code === c) return held;
    const key = await root.crypto.subtle.importKey('raw', await digest('ast sync key ' + c), 'AES-GCM', false, ['encrypt', 'decrypt']);
    return (held = { code: c, box: hex(await digest('ast sync box ' + c)), key });
  }
  async function lock(key, v) {
    const iv = root.crypto.getRandomValues(new Uint8Array(12));
    const body = new Uint8Array(await root.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8(JSON.stringify(v))));
    const out = new Uint8Array(12 + body.length);
    out.set(iv); out.set(body, 12);
    return out;
  }
  async function unlock(key, buf) {
    try {
      const b = new Uint8Array(buf);
      const text = await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12));
      return Ke.tidy(JSON.parse(new TextDecoder().decode(text)));
    } catch (e) { return null; }
  }

  /* ---------------- a round ---------------- */
  const fail = why => Object.assign(new Error(why), { why });
  /* What is here, put together with itself, which leaves out what a merge would. */
  function pack() {
    const v = page.parcel();
    return Object.assign(Ke.merge(v, v), { board: v.board });
  }
  async function ask(url, opts) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const r = await root.fetch(url, Object.assign({
        mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal: stop.signal
      }, opts));
      return { status: r.status, version: r.headers.get('Sync-Version') || '', body: r.status === 200 ? await r.arrayBuffer() : null };
    } catch (e) { throw fail('reach'); }
    finally { clearTimeout(t); }
  }
  async function round(leaving) {
    let v = on();
    if (!v) return;
    const k = await keys(v.code), at = v.url + '/v1/' + k.box;
    for (let go = 0; go < 5; go++) {
      /* Nothing new here, so it only has to say whether there is anything there. */
      const still = v.version && hex(await digest(Ke.text(pack()))) === v.print;
      const r = await ask(at + (still ? '?have=' + v.version : ''));
      if (![200, 204, 404].includes(r.status)) throw fail('odd');
      if (r.status === 204) { done(v, {}); return; }
      const theirs = r.status === 200 ? await unlock(k.key, r.body) : null;
      if (r.status === 200 && !theirs) throw fail('locked');
      if (r.status === 200 && !r.version) throw fail('odd');
      /* It took a moment to get here, and you can have moved since, or pressed
         Stop. From here to the parcel nothing waits. */
      v = on();
      if (!v || v.code !== k.code) return;
      let mine = pack(), got = null;
      if (theirs && (!v.joined || Ke.text(Ke.merge(theirs, mine)) !== Ke.text(mine))) {
        const b = mine.board;
        /* The first time, the record here goes by the date of the one it is joining,
           which every other device has already. */
        got = Ke.lay(theirs, v.joined ? undefined : theirs.record.since);
        got.old = !b || !b.started || (b.p === v.base.p && b.at === v.base.at);
        if (got.here && got.here.at === v.no) got.here = null;
        page.took(got);
        mine = pack();
      }
      const both = theirs ? Ke.merge(theirs, mine) : mine;
      const print = hex(await digest(Ke.text(mine)));
      let version = r.version;
      if (!theirs || Ke.text(both) !== Ke.text(theirs)) {
        const body = await lock(k.key, Object.assign({}, both, { board: undefined }));
        const w = await ask(at + (r.version ? '?after=' + r.version : ''),
          { method: 'PUT', body, headers: { 'Content-Type': 'application/octet-stream' }, keepalive: !!leaving && body.length < 60000 });
        if (w.status === 409) continue;
        if (w.status !== 200 || !w.version) throw fail({ 403: 'refused', 413: 'big', 507: 'full' }[w.status] || 'odd');
        version = w.version;
      }
      /* A newer board that is still waiting to be taken up has to come round
         again, so it isn't had yet. */
      done(v, { version: got && got.here ? '' : version, print, joined: true,
        base: mine.board && mine.board.started && !(got && got.here) ? { p: mine.board.p, at: mine.board.at } : v.base });
      return;
    }
    throw fail('busy');
  }
  function done(was, more) {
    const v = on();
    if (v && v.code === was.code) write(KEY, Object.assign(v, more, { at: Date.now() }));
  }

  /* ---------------- when ---------------- */
  let page = null, timer = null, turn = Promise.resolve(), waiting = null, misses = 0, tried = 0, trouble = '';
  /* One at a time. Two tabs can both be at it, and the box sorts them out as it
     would two devices. */
  function now(leaving) {
    clearTimeout(timer); timer = null;
    if (!page || !on()) return Promise.resolve();
    if (waiting) return waiting;
    waiting = turn = turn.then(() => {
      waiting = null;
      tried = Date.now();
      return round(leaving);
    }).then(() => { misses = 0; trouble = ''; }, e => {
      misses++;
      trouble = e.why || 'odd';
      if (!e.why) root.console.error(e);     // a fault in here, not in the server
    }).then(() => page.say());
    return waiting;
  }
  /* Something here has changed. Not every move: a few seconds' worth go at
     once, and a server that isn't answering is asked less and less. */
  function soon() {
    if (timer || !page || !on()) return;
    const wait = misses ? Math.max(0, tried + Math.min(SLOW, AGAIN * Math.pow(2, misses)) - Date.now()) : 0;
    timer = setTimeout(now, Math.max(SOON, wait));
  }
  /* Back at this one, maybe from another. */
  function back() { if (Date.now() - tried > (misses ? AGAIN : 2000)) now(); }

  /* `to` is { parcel, took, say }: what is here, somewhere to put what came,
     and the word that something about it has changed. */
  function start(to) {
    page = to;
    root.document.addEventListener('visibilitychange', () => { if (!root.document.hidden) back(); });
    root.addEventListener('focus', back);
    root.addEventListener('online', () => now());
    now();
  }
  function connect(to) {
    write(KEY, { url: to.url, code: to.code || code() });
    misses = 0; trouble = '';
    return now();
  }
  function stop() { write(KEY, null); trouble = ''; clearTimeout(timer); timer = null; }
  /* Not wanted, and not to be offered again until there is a newer one. */
  function no(at) { const v = on(); if (v) write(KEY, Object.assign(v, { no: at })); }
  function status() {
    const v = on();
    return v && { host: host(v.url), at: v.at, joined: v.joined, trouble, link: link(v) };
  }

  root.SudokuSync = { able, parse, start, connect, stop, now, soon, no, status };
})(typeof window !== 'undefined' ? window : globalThis);
