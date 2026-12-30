{
const $ = id => document.getElementById(id);
const cv = $('c'), cx = cv.getContext('2d');

/* ---------- saved things ---------- */
const KEY = 'deadweight-proto-2';
const fresh = () => ({ stars: {}, tips: 3, best: {}, clears: 0, set: {}, levels: 2 });
const NOTCH = 10;   // notches on each side of the seesaw
let save = fresh();
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) {}
if (save.levels !== 2) { save.stars = {}; save.levels = 2; }   // stars from the numbered levels don't fit the new ones
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
const opt = Object.assign({ strength: 1, slams: 3, slamAt: 0, hold: 0, show: 0, amount: 1, heavy: 0, pace: 1 }, save.set);
const addTips = n => { save.tips = Math.max(0, Math.min(9, save.tips + n)); store(); };

/* ---------- haptics: [on ms, strength 1-255, pause after] ---------- */
const FEEL = {
  lift: ['pick up', [[14, 90, 0]]],
  place: ['put down', [[24, 150, 0]]],
  lean: ['seesaw leans', [[12, 70, 40], [12, 45, 0]]],
  grow: ['it got heavier', [[14, 90, 60], [34, 190, 0]]],
  twins: ['twins meet', [[18, 150, 50], [18, 150, 0]]],
  tick: ['holding level', [[16, 110, 0]]],
  level: ['level cleared', [[24, 130, 60], [24, 170, 60], [60, 230, 0]]],
  slam: ['slam', [[150, 255, 40], [50, 120, 0]]],
  flip: ['seesaw switches side', [[30, 80, 40], [30, 140, 40], [30, 210, 0]]],
  star: ['a star lands', [[28, 180, 0]]],
  last: ['the late third star', [[70, 255, 0]]],
  land: ['new pieces drop', [[14, 120, 50], [14, 100, 50], [14, 80, 0]]],
  warn: ['pile nearly full', [[40, 160, 90], [40, 160, 0]]],
  over: ['run over', [[90, 220, 80], [90, 150, 80], [200, 90, 0]]],
};
let lastFeel = '';
function buzz(p) {
  if (!opt.strength) return;
  try {
    if (window.Phone) {
      const t = [0], a = [0];
      for (const [on, amp, gap] of p) { t.push(on, gap); a.push(Math.min(255, Math.round(amp * opt.strength)), 0); }
      window.Phone.buzz(t.join(), a.join());
    } else if (navigator.vibrate) navigator.vibrate(p.flatMap(([on, , gap]) => [Math.round(on * opt.strength), gap]));
  } catch (e) {}
}
const feel = k => { lastFeel = k; buzz(FEEL[k][1]); };

/* ---------- looks ---------- */
const LOOK = {
  crate: { w: 56, h: 46, f: '#1A1A1D', s: '#fff', c: '#fff' }, ball: { w: 46, h: 46, f: '#8C8C94', c: '#000', r: 1 },
  block: { w: 70, h: 64, f: '#fff', c: '#000' }, pebble: { w: 32, h: 32, f: '#8C8C94', c: '#000', r: 1 },
  feather: { w: 64, h: 24, f: '#000', s: '#8C8C94', c: '#fff' }, slab: { w: 74, h: 28, f: '#fff', c: '#000' },
  twin: { w: 42, h: 50, f: '#1A1A1D', s: '#fff', c: '#fff', stripe: 1 }, tall: { w: 34, h: 62, f: '#8C8C94', c: '#000' },
  twinb: { w: 50, h: 40, f: '#1A1A1D', s: '#fff', c: '#fff', stripe: 2 },
  cube: { w: 38, h: 38, f: '#fff', c: '#000' }, wedge: { w: 56, h: 44, f: '#fff', c: '#000', tri: 1 },
  ring: { w: 50, h: 50, f: '#000', s: '#fff', c: '#fff', r: 1 },
};
// Endless is honest: a heavier number is a bigger shape.
const honestLook = w => { const a = w < 4 ? ['pebble'] : w < 7 ? ['cube', 'pebble'] : w < 11 ? ['ball', 'cube'] : w < 15 ? ['ring', 'crate'] : ['crate', 'block']; return a[Math.floor(Math.random() * a.length)]; };

/* ---------- level files ---------- */
let cat = { worlds: [] }, ids = [];
const files = {};
const getJson = async p => { if (window.LEVEL_FILES?.[p]) return window.LEVEL_FILES[p]; const r = await fetch(p); if (!r.ok) throw Error('could not open ' + p); return r.json(); };
async function getLevel(id) {   // refused files give a reason instead of a broken level
  if (!files[id]) {
    let r; try { r = readLevel(await getJson('levels/' + id + '.json')); } catch (e) { r = { error: e.message }; }
    if (r.error) return r; files[id] = r;
  }
  return files[id];
}

/* ---------- the run ---------- */
let W = 360, H = 700, S = 1, by = 0, gy = 0, floor = 0;   // sizes: logical width is always 360
let lv = null, st = null, ps = [], mode = null, no = 0;    // current level, state, drawn pieces
let slams = 0, hold = 0, lastTick = 0, faked = 0, busy = 0, done = false, bet = 0, locked = {}, helped = false;
let ang = 0, vang = 0, shake = 0, slamDir = 0, drag = null, pick = null;
let run = null, runId = 0, world = 0;
const hint = t => { $('hint').textContent = t || ''; };
const say = t => { $('say').textContent = t; };
const later = (f, ms) => { const id = runId; setTimeout(() => { if (id === runId) f(); }, ms); };

function size() {
  const b = $('app').getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1);
  cv.width = b.width * d; cv.height = b.height * d; S = b.width * d / 360; H = b.height / b.width * 360;
  by = Math.round(H * .47); gy = by + 52; floor = H - 8;
  if (ps.length) { settle(); ps.forEach(p => { p.x = p.tx; p.y = p.ty; }); }
}

/* stacking: gravity only, no physics engine, so the same moves always give the same picture */
const over = (a, x, w) => a.px < x + w - 1 && a.px + a.lk.w > x + 1;
function rest(list, x, w) { let t = 0; for (const q of list) if (over(q, x, w)) t = Math.max(t, q.top); return t; }
function spot(list, p, x0, x1, want) {
  const xs = [x0, x1 - p.lk.w, ...list.flatMap(q => [q.px + q.lk.w + 2, q.px - p.lk.w - 2])].filter(x => x >= x0 && x + p.lk.w <= x1);
  let best = xs[0], bs = 1e9;
  for (const x of xs) { const s = rest(list, x, p.lk.w) * 4 + Math.abs(x - want) * .1; if (s < bs) { bs = s; best = x; } }
  return best;
}
function settle() {
  const pile = ps.filter(p => p.on === 't' && p !== drag?.p);
  const old = pile.filter(p => p.px != null && p.in === 't').sort((a, b) => a.top - b.top), done = [];
  for (const p of old) { p.top = rest(done, p.px, p.lk.w) + p.lk.h; done.push(p); }
  for (const p of pile) if (!done.includes(p)) { p.px = spot(done, p, 6, 354, p.want ?? Math.random() * 300); p.top = rest(done, p.px, p.lk.w) + p.lk.h; p.in = 't'; done.push(p); }
  for (const p of pile) { p.tx = p.px + p.lk.w / 2; p.ty = floor - p.top + p.lk.h / 2; }
  for (const s of 'LR') {
    const row = [], x0 = s === 'L' ? 30 : 192, x1 = s === 'L' ? 168 : 330;
    for (const p of ps.filter(p => p.on === s).sort((a, b) => a.seq - b.seq)) {
      p.in = s; p.px = spot(row, p, x0, x1, s === 'L' ? 80 : 240); p.top = rest(row, p.px, p.lk.w) + p.lk.h; row.push(p);
      p.tx = p.px + p.lk.w / 2; p.ty = by - 4 - p.top + p.lk.h / 2;
    }
  }
}
const pileTop = () => Math.max(0, ...ps.filter(p => p.on === 't' && p !== drag?.p).map(p => p.top));
const LINE = 14, room = () => floor - gy - LINE;   // the endless top line sits just under the seesaw

let seq = 0;
// A growing piece looks as big as it is heavy right now.
const fit = p => { if (p.d.kind === 'grows') { const b = LOOK[p.d.look], k = .8 + .4 * (st.g[p.i] - 1) / (p.d.max - 1); p.lk = { ...b, w: b.w * k, h: b.h * k }; } return p; };
const mk = (d, i) => fit({ d, i, lk: LOOK[d.look], on: 't', px: null, x: 180, y: 0, seq: ++seq });

async function startLevel(n, askBet = true) {
  const r = await getLevel(ids[n]);
  if (r.error) { runId++; mode = null; show(null); hint(''); card(`<h2>this level file was refused.</h2><p id="why"></p><div class="row"><button data-a="menu">menu</button></div>`); $('why').textContent = ids[n] + ': ' + r.error; return; }
  runId++; mode = 'level'; no = n; lv = r.level; world = +lv.id.slice(1, 3) - 1; st = newState(lv); run = null;
  slams = 0; locked = {}; helped = false; bet = 0; begin();
  ps = lv.pieces.map(mk); settle(); ps.forEach((p, i) => { p.x = p.tx; p.y = p.ty - 260 - i * 50; });
  show(null); say(lv.name + '.'); hint(lv.hint);
  if (ids[n + 1]) getLevel(ids[n + 1]);
  if (askBet && n % 6 === 5 && save.tips > 0 && save.stars[lv.id] !== 3) offerBet();
}
function begin() { slamDir = 0; shake = 0; hold = 0; lastTick = 0; faked = 0; busy = 0; done = false; drag = null; pick = null; ang = target(); vang = 0; hud(); }

/* endless: honest numbers, on a clock. New weights drop in, each wait is shorter than the last, and touching the top line ends the run. */
const DROP = { first: 9, each: 3, wait: 12, faster: .96, least: 1.5 };   // pieces, pieces, seconds, times, seconds
function startEndless() {
  runId++; mode = 'endless'; no = 'timed'; slams = 0; locked = {};
  run = { clears: 0, score: 0, drops: 0, wait: DROP.wait * opt.pace, next: DROP.wait * opt.pace };
  lv = { pieces: [], off: 0, slamAt: 15, hold: 1 }; st = newState(lv); ps = [];
  begin(); addPile(DROP.first); ps.forEach((p, i) => { p.x = p.tx; p.y = p.ty - 300 - i * 30; });
  show(null); hint(''); say('make both sides equal. more is coming.');
}
function clock(dt) {
  if (mode !== 'endless' || busy || done) return;
  const was = Math.ceil(run.next); run.next -= dt;
  if (run.next <= 0) { run.drops++; run.wait = Math.max(DROP.least * opt.pace, run.wait * DROP.faster); run.next = run.wait; addPile(DROP.each); }
  if (Math.ceil(run.next) !== was) hud();
}
function addPile(n) {
  // Numbers grow with the pile, so there is always a new one to deal. Only piling up far too much on one side slams.
  const biggest = Math.max(15, ps.length + n + 4); lv.slamAt = biggest;
  for (const w of deal(ps.map(p => p.d.w), n, biggest)) {
    const d = { look: honestLook(w), label: String(w), w }, i = lv.pieces.length;
    lv.pieces.push(d); st.side.push('t'); st.g.push(w); const p = mk(d, i); p.y = -60; ps.push(p); p.want = Math.random() * 300; p.x = p.want + 20;
  }
  settle(); feel('land');
  if (!overLine() && pileTop() > room() * .78) later(() => { if (!done) { feel('warn'); say('nearly at the line.'); } }, 450);
}
function overLine() { if (mode !== 'endless' || done || pileTop() < room()) return false; endRun(); return true; }
function removeOn() {   // balanced pieces vanish; indexes are rebuilt
  const keep = ps.filter(p => p.on === 't'), gone = ps.length - keep.length;
  ghosts = ps.filter(p => p.on !== 't').map(p => ({ ...p, t: 1 }));
  ps = keep; lv.pieces = keep.map(p => p.d); st.side = keep.map(() => 't'); st.g = keep.map(p => p.d.w); keep.forEach((p, i) => { p.i = i; });
  return gone;
}
let ghosts = [];
function endlessClear() {
  const n = removeOn(), pts = n * n / 2 | 0;
  run.clears++; run.score += pts; feel('level'); say('plus ' + pts + '.'); hold = 0; lastTick = 0; busy = 1; hud();
  later(() => { busy = 0; if (!canBalance(ps.map(p => p.d.w))) run.next = Math.min(run.next, .6); hud(); }, 420);   // nothing left to solve: no waiting around
}
function endRun() {
  done = true; busy = 1; feel('over');
  const best = save.best[no] || 0, isBest = run.score > best; if (isBest) { save.best[no] = run.score; store(); }
  later(() => card(`<h2>${isBest ? 'new best.' : 'it reached the line.'}</h2><p>score ${run.score}, ${run.clears} balances. ${isBest ? '' : `best is ${best}. ${best - run.score} short.`}</p><div class="row"><button data-a="again" class="on">one more</button><button data-a="menu">menu</button></div>`), 900);
}

/* seesaw */
function target() {
  const d = diff(lv, st), both = has(st, 'L') && has(st, 'R'), none = !has(st, 'L') && !has(st, 'R');
  if (!d) return 0;
  if (mode === 'level') return -Math.sign(d) * (opt.amount ? Math.min(14, 1.5 + Math.abs(d) * 1.25) : 6);   // even one piece alone shows its weight
  const m = both || none ? (opt.amount ? Math.min(13, 2 + Math.abs(d) * 2.4) : 6) : 6;
  return -Math.sign(d) * m;   // positive angle tips right
}
function afterMove(oldDir) {
  settle(); hold = 0; lastTick = 0;
  const d = diff(lv, st);
  if (Math.sign(d) !== oldDir && d) later(() => { if (!busy) feel('lean'); }, 130);
  if (mode === 'level' && !has(st, 't')) {
    if (d === 0) say('level.'); else if (Math.abs(d) === 1) say('one notch off. one.'); else say('not level.');
  } else if (mode === 'level' && d === 0 && has(st, 'L') && has(st, 'R')) say('level. now use the rest.');
  else if (mode === 'endless') { if (d === 0 && has(st, 'L') && has(st, 'R')) say('hold it.'); }
}
function takeUp(p, x, y) {
  if (locked[p.i]) { say('that one stays.'); feel('tick'); return; }
  const dir = Math.sign(diff(lv, st)), was = st.side[p.i];
  lift(lv, st, p.i); fit(p); p.on = 't'; p.in = null;
  drag = { p, x, y, dir, was };
  if (p.d.kind === 'grows') { feel('grow'); say(st.g[p.i] === 1 ? 'back to its lightest.' : st.g[p.i] === p.d.max ? 'as heavy as it gets.' : 'it got heavier.'); } else if (opt.heavy) buzz([[12 + 14 * p.d.w, 90 + 22 * p.d.w, 0]]); else feel('lift');
  settle(); hold = 0; lastTick = 0;
}
function putDown(p, to) {
  const dir = drag.dir, was = drag.was, wt = weight(lv, st, p.i); if (done) to = 't';
  if (mode === 'endless' && to !== 't' && ps.filter(q => q.on === to).reduce((n, q) => Math.max(n, q.top), 0) + p.lk.h > by - 110) { to = 't'; say('no room up there.'); }
  drag = null; p.want = p.x - p.lk.w / 2; p.seq = ++seq;
  const r = drop(lv, st, p.i, to, (mode === 'level' && opt.slamAt) || lv.slamAt);
  if (r.slam) return doSlam(p, r.diff, to);
  p.on = to; p.in = null; if (to === 't') p.px = null;
  const twins = p.d.kind === 'twin' && to !== 't' && weight(lv, st, p.i) > 0 && !wt;
  feel(twins ? 'twins' : 'place'); if (twins) later(() => say('together, they weigh something.'), 60);
  else if (p.d.kind === 'twin' && to !== 't') later(() => say('on its own, it weighs nothing.'), 60);
  afterMove(dir); if (to === 't' && was !== 't') overLine();
}
const SLAMMED = ['bold.', 'the big one, was it.', 'it slipped. sure.', 'interesting. not smart.'];
function doSlam(p, d, to) {
  slams++; busy = 1; hold = 0; feel('slam'); shake = 1; slamDir = -Math.sign(d); p.on = to; p.in = null; settle(); hud();
  const out = mode === 'level' && opt.slams && slams >= opt.slams;
  say(out ? 'too far off. from the top.' : mode === 'endless' ? 'too heavy. one more piece.' : SLAMMED[(slams - 1) % 4]);
  later(() => {
    if (out) { if (bet) lostBet(); const n = no; startLevel(n, false); say('again.'); return; }
    p.on = 't'; p.in = null; p.px = null; p.want = 150; slamDir = 0; busy = 0; settle();
    if (lv.flips) { for (const k in locked) { locked[k] = locked[k] === 'L' ? 'R' : 'L'; st.side[k] = locked[k]; ps[k].on = locked[k]; ps[k].in = null; } settle(); later(() => { feel('flip'); say('it was not like this.'); }, 250); }
    if (mode === 'endless' && !overLine()) addPile(1);
  }, out ? 1000 : 620);
}
function lostBet() { bet = 0; addTips(-1); }

/* ---------- finishing a level ---------- */
const LINES = { 3: 'suspicious.', 2: 'almost impressive.', 1: 'it\'s level. let\'s not discuss how.' };
const star = '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.6 7.2.8-5.4 4.8 1.6 7.1L12 17.6 5.6 21.300l1.6-7.100L1.800 9.400 9 8.600z"/></svg>';
function finish() {
  done = true; busy = 1; feel('level');
  let n = Math.max(1, 3 - slams); if (helped) n = Math.min(2, n);
  const was = save.stars[lv.id] || 0, notes = [];
  if (n === 3 && was < 3) { addTips(1); notes.push('+1 tip for 3 stars.'); }
  if (!was) { save.clears++; if (save.clears % 4 === 0) { addTips(1); notes.push('+1 tip for clearing 4 levels.'); } }
  if (bet) { if (slams === 0) { addTips(2); notes.push('you won the bet. +2 tips.'); } else { lostBet(); notes.push('you lost the bet. -1 tip.'); } bet = 0; }
  save.stars[lv.id] = Math.max(was, n); store(); hud();
  const nx = ids[no + 1];
  later(() => {
    card(`<h2 id="line">&nbsp;</h2><div id="stars">${star.repeat(3)}</div><p id="notes">${notes.join(' ')}</p>
      <p>${nx ? 'next: ' + (no % 2 ? 'this one is honest.' : 'nothing to worry about.') : 'that was the last one.'}</p>
      <div class="row">${nx ? '<button data-a="next" class="on">next</button>' : ''}<button data-a="again">again</button><button data-a="menu">menu</button></div>`);
    const el = [...$('stars').children], drop1 = (k, ms, f) => later(() => { if (el[k].isConnected) { el[k].classList.add('in'); feel(f); } }, ms);
    drop1(0, 250, 'star'); if (n > 1) drop1(1, 600, 'star'); if (n > 2) drop1(2, 1900, 'last');
    later(() => { const l = $('line'); if (l) l.textContent = LINES[n]; }, n > 2 ? 2000 : 1300);
  }, 650);
}

/* ---------- tips and the bet ---------- */
function offerBet() {
  busy = 1;
  card(`<h2>bet you can't do it without a slam.</h2><p>Win and you get 2 tips. Lose and it takes 1.</p><div class="row"><button data-a="bet" class="on">take the bet</button><button data-a="nobet">no thanks</button></div>`);
}
function openTips() {
  if (busy || done || mode !== 'level') return;
  if (pick) { pick = null; say('never mind.'); return; }
  const b = (a, c, t) => `<button data-a="${a}" ${save.tips < c ? 'disabled' : ''}>${c} · ${t}</button>`;
  card(`<h2>${save.tips} tip${save.tips === 1 ? '' : 's'}</h2><p>Tips never lie.</p><div class="row">${b('tip1', 1, 'which of two is heavier')}${b('tip2', 2, 'mark one with its weight')}${b('tip3', 3, 'place one for me')}</div><div class="row"><button data-a="close">close</button></div>`);
}
const NAME = { block: 'big block', feather: 'black slab', slab: 'white slab', tall: 'tall one', cube: 'small cube' };
const nm = p => 'the ' + (p.d.kind === 'twin' ? 'twin' : NAME[p.d.look] || p.d.look);
function truth(p) {
  if (p.d.kind === 'grows') return 'its dots are its weight. one more each lift, then back to one.';
  if (p.d.kind === 'twin') return 'marked. each twin weighs that, but only together.';
  return 'marked. one dot is one notch.';
}
function choose(p) {
  if (pick.n === 2) { addTips(-2); p.known = 1; if (p.d.pair) ps.forEach(q => { if (q.d.pair === p.d.pair) q.known = 1; }); pick = null; say(truth(p)); feel('tick'); hud(); return; }
  if (pick.a === p) return;
  if (!pick.a) { pick.a = p; feel('tick'); say(nm(p) + ' against...'); return; }
  const v = q => q.d.kind === 'grows' ? st.g[q.i] : q.d.kind === 'twin' ? weight(lv, st, q.i) : q.d.w;
  const a = pick.a, x = v(a), y = v(p); addTips(-1); pick = null; feel('tick'); hud();
  say(x === y ? 'exactly the same, right now.' : `${nm(x > y ? a : p)} is heavier. embarrassing for ${nm(x > y ? p : a)}.`);
}
function placeOne() {
  const sols = solutions(lv, st.off, locked).filter(s => s);
  const free = ps.filter(p => !locked[p.i] && !p.d.kind);
  if (!sols.length || !free.length) { say('nothing left to place for you.'); return; }
  const near = s => s.side.filter((x, i) => x === st.side[i]).length, s = sols.sort((a, b) => near(b) - near(a))[0];
  const p = free.sort((a, b) => b.d.w - a.d.w)[0], dir = Math.sign(diff(lv, st));
  addTips(-3); helped = true; st.side[p.i] = p.on = locked[p.i] = s.side[p.i]; p.in = null; p.seq = ++seq; feel('place'); afterMove(dir); say(nm(p) + ' goes there. and stays there.'); hud();
}

/* ---------- screens ---------- */
function show(id) { for (const k of ['menu', 'lab', 'world', 'card']) $(k).hidden = k !== id; $('hud').hidden = $('say').hidden = $('hint').hidden = !!id && id !== 'card'; if (id === 'menu') menu(); if (id === 'lab') lab(); if (id === 'world') worldPage(); }
function card(h) { $('card').innerHTML = h; $('card').hidden = false; }
function hud() {
  if (!mode) return;
  $('tipb').textContent = 'tips ' + save.tips; $('tipb').hidden = mode !== 'level';
  $('info').innerHTML = mode === 'level' ? `<b>${lv.code}</b>${opt.slams ? `slams ${slams} of ${opt.slams}` : `slams ${slams}`}` : `<b>${run.score}</b>next drop in ${Math.max(1, Math.ceil(run.next))}`;
}
const plain = t => String(t).replace(/[&<>"]/g, c => '&#' + c.charCodeAt() + ';');
const starsIn = w => w.levels.reduce((n, id) => n + (save.stars[id] || 0), 0);
function leave() { runId++; mode = null; drag = null; }
function menu() {
  leave();
  $('worlds').innerHTML = cat.worlds.map((w, i) => `<button data-w="${i}"><i>${w.id}</i><span>${plain(w.name)}<small>${plain(w.line)}</small></span><span>${starsIn(w)} / ${w.levels.length * 3} ★</span></button>`).join('');
  $('endless').innerHTML = `<button data-e="1"><i>∞</i><span>the pile<small>honest numbers. they keep dropping, faster and faster. don't let them reach the line.</small></span><span>${save.best.timed || ''}</span></button>`;
  const k = ids.findIndex(id => !save.stars[id]); $('go').hidden = !ids.length; $('go').dataset.l = k < 0 ? 0 : k; $('go').textContent = k > 0 ? 'continue' : 'play';
}
async function worldPage() {
  leave(); const w = cat.worlds[world], first = ids.indexOf(w.levels[0]);
  $('wname').textContent = w.name; $('wline').textContent = w.line;
  const ls = await Promise.all(w.levels.map(getLevel));
  $('levels').innerHTML = ls.map((r, i) => `<button data-l="${first + i}"><i>${i + 1}</i><span>${r.error ? 'refused' : plain(r.level.name)}</span><span>${'★'.repeat(save.stars[w.levels[i]] || 0)}</span></button>`).join('');
}
const RULES = [['slams', 'slams allowed', { 3: '3', 5: '5', 0: 'no limit' }], ['slamAt', 'slams when off by', { 0: 'as the level says', 4: '4', 7: '7' }], ['hold', 'hold level for', { 0: 'as the level says', 1: '1 s', 2: '2 s' }],
  ['amount', 'notches show how far off', { 1: 'yes', 0: 'no' }], ['show', 'show weights as dots', { 0: 'no', 1: 'yes' }], ['heavy', 'heavier pieces buzz more', { 0: 'no', 1: 'yes' }], ['pace', 'endless drops', { 1: 'normal', 1.4: 'slower', .7: 'faster' }]];
function lab() {
  $('vibnote').textContent = window.Phone ? (window.Phone.can() ? 'Tap a name to feel it.' : 'This phone says it has no vibration motor.') : navigator.vibrate ? 'Tap a name to feel it. The Android app gives finer haptics than a browser.' : 'This browser can\'t vibrate. Use the Android app to test haptics.';
  $('strength').innerHTML = [[0, 'off'], [.6, 'soft'], [1, 'normal'], [1.6, 'strong']].map(([v, t]) => `<button data-o="strength" data-v="${v}" class="${opt.strength === v ? 'on' : ''}">${t}</button>`).join('');
  $('feel').innerHTML = Object.entries(FEEL).map(([k, v]) => `<button data-f="${k}">${v[0]}</button>`).join('');
  $('rules').innerHTML = RULES.map(([k, t, o]) => `<button data-c="${k}">${t}: ${o[opt[k]]}</button>`).join('');
}
const setOpt = (k, v) => { opt[k] = v; save.set = { ...opt }; store(); lab(); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.l) startLevel(+d.l); else if (d.e) startEndless(); else if (d.w) { world = +d.w; show('world'); }
  else if (d.f) feel(d.f); else if (d.o) { setOpt(d.o, +d.v); feel('place'); }
  else if (d.c) { const ks = Object.keys(RULES.find(r => r[0] === d.c)[2]).map(Number); setOpt(d.c, ks[(ks.indexOf(opt[d.c]) + 1) % ks.length]); }
  else if (b.id === 'openlab') show('lab'); else if (b.id === 'closelab' || b.id === 'wback') show('menu');
  else if (b.id === 'back' || d.a === 'menu') show(mode === 'level' ? 'world' : 'menu');
  else if (b.id === 'moretips') { addTips(3); b.textContent = `tips: ${save.tips}`; }
  else if (b.id === 'reset') { const s = save.set; save = fresh(); save.set = s; store(); b.textContent = 'wiped'; }
  else if (b.id === 'again' || d.a === 'again') { if (bet && slams) lostBet(); mode === 'level' ? startLevel(no) : startEndless(); }
  else if (b.id === 'tipb') openTips(); else if (d.a === 'next') startLevel(no + 1);
  else if (d.a) {
    $('card').hidden = true;
    if (d.a === 'bet') { bet = 1; busy = 0; say('noted.'); } if (d.a === 'nobet') { busy = 0; say('wise. boring, but wise.'); }
    if (d.a === 'tip1') { pick = { n: 1 }; say('tap two pieces.'); } if (d.a === 'tip2') { pick = { n: 2 }; say('tap one piece.'); } if (d.a === 'tip3') placeOne();
  }
});
window.goBack = () => { if (!$('menu').hidden) return false; show(mode === 'level' ? 'world' : 'menu'); return true; };   // Android back button

/* ---------- touch ---------- */
const pos = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * 360 / b.width, (e.clientY - b.top) * 360 / b.width]; };
function turn(x, y, a) { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), dx = x - 180, dy = y - by; return [180 + dx * c - dy * s, by + dx * s + dy * c]; }
function hit(x, y) {
  const [ux, uy] = turn(x, y, -ang); let best = null, bd = 14;
  for (const p of ps) { const [qx, qy] = p.on === 't' ? [x, y] : [ux, uy]; const dx = Math.max(0, Math.abs(qx - p.x) - p.lk.w / 2), dy = Math.max(0, Math.abs(qy - p.y) - p.lk.h / 2), d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = p; } }
  return best;
}
const side = (x, y) => y > gy - 4 ? 't' : x < 180 ? 'L' : 'R';
cv.addEventListener('pointerdown', e => {
  if (!mode || busy || done || drag || !$('card').hidden) return;
  const [x, y] = pos(e), p = hit(x, y); if (!p) return;
  if (pick) return choose(p);
  if (p.on !== 't') { const [a, b] = turn(p.x, p.y, ang); p.x = a; p.y = b; }
  takeUp(p, x, y); if (drag) { drag.id = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
});
cv.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) [drag.x, drag.y] = pos(e); });
const up = e => { if (!drag || e.pointerId !== drag.id) return; const p = drag.p, y = drag.y - 34; putDown(p, e.type === 'pointercancel' ? 't' : side(drag.x, y)); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

/* ---------- drawing ---------- */
function shape(p, x, y, k = 1, a = 1) {
  const l = p.lk, w = l.w * k, h = l.h * k;
  const twin = p.d.kind === 'twin', awake = twin && p.on !== 't' && weight(lv, st, p.i) > 0;   // twins light up when they count
  cx.globalAlpha = a; cx.fillStyle = awake ? '#fff' : twin ? '#000' : l.f; if (twin && !awake) cx.setLineDash([5, 4]); cx.strokeStyle = l.s || l.f; cx.lineWidth = 2; cx.beginPath();
  if (l.r) cx.arc(x, y, w / 2 - 1, 0, 7); else if (l.tri) { cx.moveTo(x, y - h / 2); cx.lineTo(x + w / 2, y + h / 2); cx.lineTo(x - w / 2, y + h / 2); cx.closePath(); } else cx.rect(x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2);
  cx.fill(); if (l.s) cx.stroke(); cx.setLineDash([]);
  if (l.stripe) { cx.fillStyle = awake ? '#000' : '#fff'; for (let k = 0; k < l.stripe; k++) cx.fillRect(x - w / 2, y + h / 2 - 9 - k * 7, w, 4); }
  cx.fillStyle = l.c; cx.font = '500 15px "Space Grotesk",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  if (p.d.label) cx.fillText(p.d.label, x, y + 1);   // only endless pieces have numbers
  else if (p.d.kind === 'grows') dots(x, y + (l.tri ? 8 : 0), w, st.g[p.i], p.d.max, l.c);
  else if (opt.show || p.known) dots(x, y + (l.tri ? 8 : l.stripe ? -2 - l.stripe * 3 : 0), w, p.d.w, p.d.w, awake ? '#000' : l.c);
  if (pick && pick.a === p) { cx.strokeStyle = '#fff'; cx.setLineDash([4, 4]); cx.strokeRect(x - w / 2 - 5, y - h / 2 - 5, w + 10, h + 10); cx.setLineDash([]); }
  if (locked[p.i]) { cx.fillStyle = l.c; cx.fillRect(x - 8, y + h / 2 - 7, 16, 3); }
  cx.globalAlpha = 1;
}
// One dot is one notch. Hollow dots are weight a growing piece can still gain.
function dots(x, y, w, full, all, color) {
  const cols = Math.min(all, 5, Math.max(3, Math.floor((w - 8) / 8))), rows = Math.ceil(all / cols); cx.fillStyle = cx.strokeStyle = color; cx.lineWidth = 1;
  for (let i = 0; i < all; i++) { const r = Math.floor(i / cols), n = r === rows - 1 ? all - r * cols : cols; cx.beginPath(); cx.arc(x + (i % cols - (n - 1) / 2) * 8, y + (r - (rows - 1) / 2) * 8, i < full ? 2.8 : 2.2, 0, 7); if (i < full) cx.fill(); else cx.stroke(); }
}
// How far off the seesaw is, one notch per unit of weight. The tall notch is where it slams.
function notches() {
  const d = diff(lv, st), limit = opt.slamAt || lv.slamAt;
  for (const s of [-1, 1]) for (let i = 1; i <= NOTCH; i++) {
    const lit = Math.sign(d) === -s && Math.abs(d) >= i, h = i === limit ? 18 : 9;
    cx.fillStyle = lit ? '#fff' : '#3a3a40'; cx.fillRect(180 + s * (24 + i * 13) - (lit ? 3 : 1.5), gy - 5 - h, lit ? 6 : 3, h);
  }
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.04, (now - last) / 1000); last = now;
  if (!mode) return;
  clock(dt);
  const goal = slamDir ? slamDir * 19.5 : target(), k = slamDir ? 900 : 110, c = slamDir ? 34 : 13;
  vang += ((goal - ang) * k - vang * c) * dt; ang += vang * dt; if (Math.abs(ang) > 20) { ang = Math.sign(ang) * 20; vang *= -.25; }
  if (drag) { drag.p.x += (drag.x - drag.p.x) * Math.min(1, dt * 30); drag.p.y += (drag.y - 34 - drag.p.y) * Math.min(1, dt * 30); }
  for (const p of ps) if (p !== drag?.p) { const f = Math.min(1, dt * 13); p.x += (p.tx - p.x) * f; p.y += (p.ty - p.y) * f; }
  shake = Math.max(0, shake - dt * 3.2);

  // staying level
  const need = (mode === 'level' && opt.hold) || lv.hold, ok = !busy && !done && !drag && (mode === 'level' ? solved(lv, st) : has(st, 'L') && has(st, 'R') && diff(lv, st) === 0);
  if (ok && Math.abs(ang) < 1.2) {
    hold += dt; const t = Math.floor(hold);
    if (t > lastTick && t < need) { lastTick = t; feel('tick'); if (mode === 'level') say(lv.fake && t === need - 1 && !faked ? (faked = 1, 'well done.') : 'level' + '.'.repeat(t)); }
    if (hold >= need) { if (mode === 'level') { say('fine.'); finish(); } else endlessClear(); }
  }

  cx.setTransform(S, 0, 0, S, 0, 0); cx.fillStyle = '#000'; cx.fillRect(0, 0, 360, H);
  if (shake) cx.translate((Math.random() - .5) * 9 * shake, (Math.random() - .5) * 9 * shake);
  if (drag) { const s = side(drag.x, drag.y - 34); if (s !== 't') { cx.fillStyle = '#141416'; cx.fillRect(s === 'L' ? 0 : 181, 108, 179, gy - 108); } }
  cx.fillStyle = '#55555c'; cx.fillRect(0, gy, 360, 2);
  if (mode === 'endless') {   // the solid line runs out as the next drop gets close. The dashed one is the limit.
    const w = 360 * Math.max(0, run.next / run.wait), near = pileTop() > room() * .78; cx.fillStyle = '#fff'; cx.fillRect(180 - w / 2, gy, w, 2);
    cx.strokeStyle = near ? '#fff' : '#8C8C94'; cx.lineWidth = near ? 3 : 2; cx.setLineDash([8, 6]); cx.beginPath(); cx.moveTo(0, gy + LINE); cx.lineTo(360, gy + LINE); cx.stroke(); cx.setLineDash([]);
  }
  cx.fillStyle = '#8C8C94'; cx.beginPath(); cx.moveTo(180, by); cx.lineTo(202, gy); cx.lineTo(158, gy); cx.fill();
  if (mode === 'level' && opt.amount) notches();
  cx.save(); cx.translate(180, by); cx.rotate(ang * Math.PI / 180); cx.translate(-180, -by);
  cx.fillStyle = '#fff'; cx.fillRect(28, by - 4, 304, 7);
  if (hold > 0 && !busy) { cx.fillStyle = '#8C8C94'; const w = 304 * Math.min(1, hold / need); cx.fillRect(180 - w / 2, by + 6, w, 3); }
  for (const p of ps) if (p.on !== 't') shape(p, p.x, p.y);
  for (const g of ghosts) { g.t -= dt * 3; if (g.t > 0) shape({ ...g, i: -1 }, g.x, g.y - (1 - g.t) * 20, 1, g.t); } ghosts = ghosts.filter(g => g.t > 0);
  cx.restore();
  for (const p of ps) if (p.on === 't' && p !== drag?.p) shape(p, p.x, p.y);
  if (drag) shape(drag.p, drag.p.x, drag.p.y, 1.1);
}
addEventListener('resize', size); size(); requestAnimationFrame(frame);
getJson('levels/catalog.json').then(c => { cat = c; ids = c.worlds.flatMap(w => w.levels); show('menu'); }, e => { show('menu'); $('worlds').textContent = 'The level list did not load. ' + e.message; });
window.__dw = { get s() { return { mode, no, id: lv?.id, best: save.best, slams, hold, busy, done, off: st?.off, side: st?.side, g: st?.g, diff: lv && diff(lv, st), ang, say: $('say').textContent, tips: save.tips, stars: save.stars, run: run && { score: run.score, clears: run.clears, drops: run.drops, wait: run.wait, next: run.next }, lastFeel, top: pileTop(), room: room(), ps: ps.map(p => { const [x, y] = p.on === 't' ? [p.x, p.y] : turn(p.x, p.y, ang); return { i: p.i, on: p.on, x, y, w: p.d.w, look: p.d.look }; }), by, gy }; } };
}
