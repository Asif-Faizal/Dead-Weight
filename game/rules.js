// Dead Weight rules. No drawing in here, so the same code runs in the game and in the tools.
// Sides: 'L', 'R' or 't' (the pile). diff > 0 means the left side is heavier.
const SHAPES = ['pebble', 'wedge', 'cube', 'ball', 'feather', 'ring', 'slab', 'tall', 'crate', 'block'];   // smallest to biggest
const MECHANICS = ['lying_sizes', 'grows', 'twins', 'crooked', 'switches'];

// Reads a level file. Returns { error } with a reason, or { level } ready to play.
function readLevel(f) {
  const bad = error => ({ error });
  if (!f || f.schema_version !== 2) return bad('schema_version must be 2');
  if (!/^w\d\d_l\d\d$/.test(f.level_id)) return bad('level_id must look like w01_l01');
  if (+f.level_id.slice(1, 3) !== f.world_id) return bad('world_id does not match level_id');
  if (!f.name || typeof f.name !== 'string') return bad('name is missing');
  if (f.objective?.type !== 'balance') return bad('objective type must be "balance"');
  const ps = f.pieces;
  if (!Array.isArray(ps) || ps.length < 2 || ps.length > 8) return bad('a level needs 2 to 8 pieces');
  const pairs = {}, uses = new Set();
  for (const [i, p] of ps.entries()) {
    const at = `piece ${i + 1}: `;
    if (!Number.isInteger(p.weight) || p.weight < 1 || p.weight > 20) return bad(at + 'weight must be a whole number from 1 to 20');
    if ('label' in p) return bad(at + 'levels have no numbers on the pieces, so take label out');
    if (p.trick === 'twin') { const k = p.pair || 'a'; (pairs[k] = pairs[k] || []).push(p.weight); uses.add('twins'); }
    else if (!SHAPES.includes(p.shape)) return bad(at + `unknown shape "${p.shape}"`);
    if (p.trick === 'grows') { uses.add('grows'); if (!Number.isInteger(p.max) || p.max <= p.weight) return bad(at + 'max must be a whole number above weight'); }
    else if (p.trick && p.trick !== 'twin') return bad(at + `unknown trick "${p.trick}"`);
  }
  for (const [k, v] of Object.entries(pairs)) if (v.length !== 2 || v[0] !== v[1]) return bad(`twin pair "${k}" needs exactly two pieces of the same weight`);
  const plain = ps.filter(p => !p.trick), size = p => SHAPES.indexOf(p.shape);
  if (plain.some(p => plain.some(q => size(p) > size(q) && p.weight < q.weight))) uses.add('lying_sizes');
  const lean = f.lean || 0, slamAt = f.slam_at ?? 5;
  if (!Number.isInteger(slamAt) || slamAt < 2 || slamAt > 20) return bad('slam_at must be from 2 to 20');
  if (!Number.isInteger(lean) || Math.abs(lean) >= slamAt) return bad('lean must be a whole number smaller than slam_at');
  if (lean) uses.add('crooked');
  if (f.switches) { uses.add('switches'); if (!lean) return bad('switches needs a lean'); }
  const list = f.mechanics || [];
  for (const m of list) if (!MECHANICS.includes(m)) return bad(`unknown mechanic "${m}"`); else if (!uses.has(m)) return bad(`"${m}" is listed but nothing in the level uses it`);
  for (const m of uses) if (!list.includes(m)) return bad(`the level uses "${m}" but does not list it`);
  return { level: { id: f.level_id, code: f.code, name: f.name, hint: f.hint, par: f.par, hold: f.objective.hold || 3, fake: !!f.fake_praise, off: lean, flips: !!f.switches, slamAt,
    pieces: ps.map(p => ({ look: p.trick === 'twin' ? (p.pair === 'b' ? 'twinb' : 'twin') : p.shape, w: p.weight, kind: p.trick, max: p.max, pair: p.trick === 'twin' ? p.pair || 'a' : undefined })) } };
}

const newState = lv => ({ side: lv.pieces.map(() => 't'), g: lv.pieces.map(p => p.w), off: lv.off || 0 });

function weight(lv, s, i) {
  const p = lv.pieces[i];
  if (p.kind === 'grows') return s.g[i];
  if (p.kind === 'twin') return s.side[i] !== 't' && lv.pieces.every((q, j) => q.pair !== p.pair || s.side[j] === s.side[i]) ? p.w : 0;
  return p.w;
}
const has = (s, x) => s.side.includes(x);
function diff(lv, s) {
  return s.side.reduce((d, x, i) => d + (x === 'L' ? 1 : x === 'R' ? -1 : 0) * weight(lv, s, i), s.off);
}
// Picking a piece up. Taking something off never slams.
function lift(lv, s, i) {
  const p = lv.pieces[i];
  s.side[i] = 't';
  if (p.kind === 'grows') s.g[i] = s.g[i] >= p.max ? 1 : s.g[i] + 1;
}
// Putting it down. A slam needs both sides in use, a big mismatch, and that this piece made it worse.
function drop(lv, s, i, to, slamAt = lv.slamAt || 5) {
  const before = diff(lv, s);
  s.side[i] = to;
  if (to === 't') return { slam: false, diff: before };
  const after = diff(lv, s);
  const slam = has(s, 'L') && has(s, 'R') && Math.abs(after) >= slamAt && Math.abs(after) > Math.abs(before);
  if (slam) { s.side[i] = 't'; if (lv.flips) s.off = -s.off; }
  return { slam, diff: after };
}
const solved = (lv, s) => !has(s, 't') && has(s, 'L') && has(s, 'R') && diff(lv, s) === 0;

// Every finished layout that keeps the locked pieces where they are.
function solutions(lv, off, locked = {}) {
  const n = lv.pieces.length, out = [];
  let gs = [lv.pieces.map(p => p.w)];
  lv.pieces.forEach((p, i) => { if (p.kind === 'grows') gs = gs.flatMap(g => Array.from({ length: p.max }, (_, k) => g.map((x, j) => j === i ? k + 1 : x))); });
  for (let m = 0; m < 1 << n; m++) for (const g of gs) {
    const s = { side: lv.pieces.map((_, i) => m >> i & 1 ? 'L' : 'R'), g, off };
    if (solved(lv, s) && Object.keys(locked).every(k => s.side[k] === locked[k])) out.push({ ...s, g: [...g] });
  }
  return out;
}

// Endless: can some of these weights balance, with something on both sides?
function canBalance(ws) {
  let seen = new Set(['0,0,0']);
  for (const w of ws) for (const k of [...seen]) {
    const [d, l, r] = k.split(',').map(Number);
    seen.add([d + w, 1, r].join()); seen.add([d - w, l, 1].join());
    if (seen.has('0,1,1')) return true;
  }
  return seen.has('0,1,1');
}
// Endless: n new honest weights. A weight already in the pile is only allowed now and then.
const SAME = .08;
function deal(pile, n, top, rnd = Math.random) {
  const all = Array.from({ length: top }, (_, i) => i + 1);
  for (let tries = 0; tries < 60; tries++) {
    const got = [];
    for (let k = 0; k < n; k++) {
      const used = new Set([...pile, ...got]), free = all.filter(w => !used.has(w));
      const from = free.length && rnd() >= SAME ? free : all;
      got.push(from[Math.floor(rnd() * from.length)]);
    }
    if (canBalance([...pile, ...got])) return got;
  }
  const w = pile[0] || 1; return [w, ...Array.from({ length: n - 1 }, () => 1 + Math.floor(rnd() * top))];   // always balances: w against w
}
if (typeof module !== 'undefined') module.exports = { SHAPES, readLevel, newState, weight, diff, lift, drop, solved, solutions, canBalance, deal };
