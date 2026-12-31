/* sync.js — the same record on every device, through a private repository of yours on GitHub.

   Off until somebody gives it a repository and a key. Then everything keep.js gathers is
   one file there, progress.json: fetched, put together with what is here, laid out here,
   and sent back if there was anything to add. Putting two together never loses a game or
   counts one twice, so it doesn't matter who goes first or how often. GitHub takes a file
   only from somebody who has seen the last one (`sha`), so two devices at once is one of
   them being told to look again.

   Beside it is latest.json, which is only what the other hasn't got: the puzzle on the
   board, as a rule. The whole of it is a hundred K, too much to send every few moves, and a
   page that is closing may send 64 and no more. So the little one goes as you play and on
   the way out, and whoever looks next puts it in with the rest.

   This is the only thing on the site that talks to anywhere else, and api.github.com is
   the only place it can: see the policy at the top of trainer.html. The key is in
   `ast:sync` and goes out in one header. It is never in a parcel, a saved copy, a link,
   the file itself or anything the page says.

   It doesn't touch the page. play-sync.js decides when, and shows what came of it. */
(function (root) {
  'use strict';
  const Ga = root.SudokuGame, Ke = root.SudokuKeep;
  const KEPT = 'ast:sync', API = 'https://api.github.com/repos/', FILE = '/contents/progress.json', LATEST = '/contents/latest.json';
  const PATIENCE = 20000, GOES = 5;
  const bad = code => Object.assign(new Error(code), { code });
  /* These mend themselves. Anything else wants somebody to do something about it. */
  const passes = code => code === 'offline' || code === 'busy';

  /* ---------------- the repository and the key ---------------- */
  /* you/sudoku-progress, or the whole address of it. */
  function repoIn(text) {
    const m = /^(?:https?:\/\/)?(?:(?:www\.)?github\.com\/)?([a-z\d][a-z\d-]{0,38})\/([\w.-]{1,100}?)(?:\.git)?\/?$/i.exec(String(text).trim());
    return m && !/^\.+$/.test(m[2]) ? m[1] + '/' + m[2] : null;
  }
  const isKey = k => typeof k === 'string' && /^github_pat_\w{20,480}$/.test(k);
  /* The older kind opens everything its owner has, which is no thing to leave in a browser. */
  const opensAll = k => /^(gh[a-z]_\w+|[0-9a-f]{40})$/.test(k);
  function mine() {
    const v = Ga.read(KEPT);
    return v && repoIn(v.repo) === v.repo && isKey(v.key) ? v : null;
  }
  const note = more => { const v = mine(); if (v) Ga.write(KEPT, Object.assign(v, more)); };

  /* ---------------- asking GitHub ---------------- */
  /* Everything out there now, so that it can all be called off. */
  const out = new Set();
  function callOff() { out.forEach(x => x.abort()); out.clear(); }
  /* What it says, `null` for a 404 where that is an answer, or what went wrong in a word. */
  async function ask(c, path, how = {}) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), PATIENCE);
    const headers = { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + c.key };
    if (how.body) headers['Content-Type'] = 'application/json';
    out.add(stop);
    let r, text;
    try {
      r = await root.fetch(API + c.repo + path, {
        method: how.body ? 'PUT' : 'GET', body: how.body, keepalive: !!how.last, headers,
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal
      });
      text = await r.text();
    } catch (e) { throw bad('offline'); }
    finally { clearTimeout(t); out.delete(stop); }
    if (r.ok) { try { return JSON.parse(text); } catch (e) { throw bad('offline'); } }
    if (r.status === 404 && how.none) return null;
    if (r.status === 401) throw bad('key');
    if (r.status === 404) throw bad('missing');
    if (r.status === 409 || r.status === 422) throw bad('again');
    /* It says no in the same way to too many questions and to a key that may only read. */
    if (r.status === 429 || (r.status === 403 && (r.headers.get('retry-after') || r.headers.get('x-ratelimit-remaining') === '0'))) throw bad('busy');
    if (r.status === 403) throw bad('write');
    throw bad('offline');
  }

  /* A file goes over as its bytes in base64. */
  function pack(text) {
    const b = new TextEncoder().encode(text);
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return root.btoa(s);
  }
  const unpack = text => new TextDecoder().decode(Uint8Array.from(root.atob(text.replace(/\s/g, '')), ch => ch.charCodeAt(0)));

  /* A file as it is there. One that isn't ours, or that this version can't read, is left
     alone: nothing is ever written over it. */
  async function look(c, file) {
    const r = await ask(c, file, { none: true });
    if (!r) return { sha: null, v: null };
    if (r.size === 0) return { sha: r.sha, v: null };
    if (!r.content) throw bad(r.sha ? 'big' : 'foreign');
    let raw = null;
    try { raw = JSON.parse(unpack(r.content)); } catch (e) { /* not ours */ }
    const v = Ke.tidy(raw);
    if (!v) throw bad('foreign');
    return { sha: r.sha, v, by: /^[\w ]{1,20}$/.test(raw.by) ? raw.by : '', at: v.at };
  }
  /* Which of your devices this is, for the list of versions GitHub keeps. */
  const device = () => {
    const a = root.navigator.userAgent, has = w => a.includes(w);
    return has('iPhone') ? 'iPhone' : has('iPad') || (has('Macintosh') && root.navigator.maxTouchPoints > 1) ? 'iPad'
      : has('Edg') ? 'Edge' : has('Firefox') ? 'Firefox' : has('Android') ? 'Android' : has('Chrome') ? 'Chrome' : has('Safari') ? 'Safari' : 'a browser';
  };
  async function send(c, file, all, sha) {
    const by = device(), body = JSON.stringify({
      message: 'Sudoku progress, from ' + by, sha: sha || undefined,
      content: pack(JSON.stringify(Object.assign(Ke.wrap(all), { by })))
    });
    const r = await ask(c, file, { body, last: file === LATEST && body.length < 60000 });
    return r.content && r.content.sha;
  }

  /* ---------------- putting the two together ----------------
     `page.ready()` brings what is kept up to date with the board, and `page.took()` is
     handed what came of it, and says no if it couldn't show it all yet. */
  let sha = null, all = null, small = null, left = null, checked = '', busy = null, began = 0, next = null, under = null;
  const wait = ms => new Promise(done => setTimeout(done, ms));
  async function turn(c, page, how) {
    let solved = 0, games = 0;
    under = how;
    for (let go = 1; ; go++) {
      /* Once a visit, that it is still nobody else's to read. */
      const [repo, there, last] = await Promise.all([checked === c.repo ? null : ask(c, ''), look(c, FILE),
        look(c, LATEST).catch(e => { if (e.code !== 'foreign') throw e; return { v: null }; })]);
      if (how.off) throw bad('offline');
      if (repo && repo.private !== true) throw bad('public');
      checked = c.repo;
      page.ready();
      const early = how.early && Date.now() - how.early.t < 30000 ? how.early : null;
      /* What went at the last moment, unless it is so old that everybody has had it. */
      const late = last.v && (!there.v || last.v.at > there.v.at - 864e5) ? last : null;
      const got = Ke.level(late && there.v ? Ke.merge(there.v, late.v) : there.v, { join: how.join && go === 1, early, file: there.v });
      how.early = null;
      solved += got.solved; games += got.games;
      const shown = page.took(got, how);
      sha = there.sha; small = last.sha;
      const from = late && late.v.at > there.at ? late : there, me = mine() || {};
      if (from.by && from.sha !== me.sent && from.sha !== me.left) how.from = { by: from.by, at: from.at };
      all = null;
      if (!got.send) { all = shown ? got.all : null; return { solved, games }; }
      let sent;
      try { sent = await send(c, FILE, got.all, sha); }
      catch (e) {
        if (e.code !== 'again') throw e;
        if (go === GOES) throw bad('busy');
        await wait(300 * 2 ** go);
        continue;
      }
      if (how.off) throw bad('offline');
      sha = how.sent = sent;
      all = shown ? got.all : null;
      return { solved, games };
    }
  }
  const after = how => Object.assign({ at: Date.now(), bad: '' }, how.from && { from: how.from }, how.sent && { sent: how.sent });
  /* One at a time. */
  function only(work) {
    began = Date.now();
    const own = busy = work.finally(() => { if (busy === own) busy = null; });
    return own;
  }
  /* Asked for while there is one, it goes round once more at the end. One that was under way
     when a phone was put in a pocket may never hear back, so `anew` calls it off. */
  function sync(page, how = {}) {
    const c = mine();
    if (!c) return Promise.resolve(null);
    if (busy) {
      if (how.anew && Date.now() - began > 4000) callOff();
      if (next) { next.how = how; return next.done; }
      const mark = next = { how };
      mark.done = busy.catch(() => {}).then(() => { if (next === mark) next = null; return sync(page, mark.how); });
      return mark.done;
    }
    return only(turn(c, page, how).then(got => { note(after(how)); return got; }, e => {
      all = null;
      if (!how.off && e.code && !passes(e.code)) note({ bad: e.code });
      throw e;
    }));
  }
  function forget() {
    if (under) under.off = true;
    callOff();
    sha = all = small = left = under = busy = next = null; checked = '';
  }
  /* The first time, and nothing is kept until it has worked. */
  async function join(page, repo, key) {
    const c = { repo: repoIn(repo), key: String(key).trim() }, how = { join: true, why: 'join' };
    if (!c.repo) throw bad('repo');
    if (opensAll(c.key)) throw bad('all');
    if (!isKey(c.key)) throw bad('typed');
    forget();
    const got = await only(turn(c, page, how));
    if (!Ga.write(KEPT, Object.assign({ repo: c.repo, key: c.key }, after(how)))) throw bad('room');
    return got;
  }
  /* What is there stays there, and what is here stays here. */
  function leave() { forget(); Ga.write(KEPT, null); }

  /* Whether it has to go all the way round: it hasn't yet, or the last time didn't work, or
     something that came back is still to be shown. */
  const owing = () => !all;
  /* What is new goes by itself, without looking first: as you play, and when the page is
     closing. If somebody else has been, GitHub turns it down, and it goes the long way. */
  function dash(page) {
    const c = mine();
    if (!c || c.bad || busy || !all) return;
    page.ready();
    const what = Ke.newer(all), how = under = {};
    if (!what || what.key === left) return;
    left = what.key;
    only(send(c, LATEST, what.v, small).then(s => { if (!how.off) { small = s; note({ at: Date.now(), left: s }); } })).catch(e => {
      left = null;
      if (how.off) return;
      if (e.code === 'again') sync(page, { why: 'left' }).catch(() => { /* and it is tried again */ });
      else if (!e.code) throw e;
      else if (!passes(e.code)) note({ bad: e.code });
    });
  }

  root.SudokuSync = { mine, sync, join, leave, owing, dash, passes };
})(typeof window !== 'undefined' ? window : globalThis);
