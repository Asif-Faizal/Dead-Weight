// Writes first drafts of level files from the short specs below. Levels edited by hand set "keep": true and are never overwritten.
const fs = require('fs'), path = require('path'), R = require('../game/rules.js'), solve = require('./solve.js');
const dir = path.join(__dirname, '../levels');
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// name | pieces | lie | extras: g=growers t=twin pairs c=lean s=switches m=biggest weight a=slam_at f=fake praise | hint
const W = [
 ['the beginning', 'mostly honest', [
  '@1', 'plain dealing|3|honest|m6', 'four of a kind|4|honest|m6', '@2', 'the small print|4|one|m6|exactly one label lies.',
  'identity theft|4|swap|m7|two labels are swapped.', 'full disclosure|5|honest|m7', 'bad apple|5|one|m7|exactly one label lies.', '@3',
  'trading places|5|swap|m8|two labels are swapped.', 'five easy pieces|5|honest|m9 a6 f', 'benefit of the doubt|5|one|m9 a6 f|exactly one label lies.']],
 ['liars', 'the labels have opinions', [
  '@4', 'opposite day|4|reverse|m7|biggest number, smallest weight.', 'rounding up|4|plus|m7|every label is 1 too high.', 'no comment|4|blank|m6',
  'exaggeration|4|double|m5|every label is doubled.', 'copy, paste|5|same|m7', 'opposite week|5|reverse|m8 f|biggest number, smallest weight.', 'three witnesses|5|blank2|m7',
  'nobody is honest|5|random|m8', 'modest, by one|6|minus|m8 a6|every label is 1 too low.', 'this one is honest|6|honest|m9 a6', 'unreliable narrators|6|random|m8 a6 f']],
 ['putting on weight', 'one of them snacks', [
  '@5', 'second helping|3|honest|g1 m5', 'just a snack|4|honest|g1 m6', 'holiday weight|4|one|g1 m6', 'put it down|5|honest|g1 m7',
  'stop picking at it|5|swap|g1 m7', 'two appetites|4|honest|g2 m6', 'big boned|5|random|g1 m7 f', 'buffet|5|honest|g2 m7', 'it was the scale|5|blank|g1 m6',
  'eating for two|6|honest|g2 m8 a6', 'elastic waistband|6|random|g2 m7 a6 f']],
 ['better together', 'some of them are close', [
  '@6', 'joined at the hip|4|honest|t1 m6', 'long distance|5|honest|t1 m6', 'separation anxiety|5|swap|t1 m7', 'couples therapy|5|random|t1 m7',
  'double date|6|honest|t2 m6', 'third wheel|5|honest|t2 m6', 'it\'s complicated|6|random|t1 m7 f', 'see other people|6|one|t2 m7|exactly one label lies.', 'plus ones|6|plus|t1 m7 a6|every label is 1 too high.',
  'wedding seating|7|honest|t2 m7 a6', 'irreconcilable|7|random|t2 m7 a6 f']],
 ['it was like this', 'the floor is not the problem', [
  '@7', 'slight lean|3|honest|c1 m5', 'character building|4|honest|c2 m6', 'budget furniture|4|swap|c3 m6', 'the other left|4|honest|c-2 m7',
  'settling|5|honest|c3 m7', 'level-ish|5|one|c1 m7|exactly one label lies.', 'old building|5|random|c-3 m7', 'scenic route|5|blank|c2 m6', 'folded napkin|6|honest|c4 m8 a6',
  'not to scale|6|reverse|c-2 m8 a6|biggest number, smallest weight.', 'landlord special|6|random|c3 m8 a6 f']],
 ['mixed company', 'they talk to each other', [
  'introductions|4|honest|g1 t1 m5', 'awkward silence|5|honest|g1 t1 m6', 'office party|5|honest|g1 c2 m6', 'plus one, plus one|5|honest|t1 c1 m6',
  'small talk|5|swap|g1 t1 m6', 'open bar|5|random|g1 c-2 m7', 'seating plan|6|honest|t2 c2 m6', 'lost coats|6|random|g1 t1 m7 f', 'who invited them|6|honest|g2 t1 m6',
  'group photo|6|random|t1 c3 m7', 'after hours|6|honest|g1 t1 c2 m7 a6', 'taxi for six|6|random|g1 t1 c-3 m7 a6 f']],
 ['it was not like this', 'try not to upset it', [
  '@8', 'mood swing|3|honest|c2 s m5', 'overcorrection|4|honest|c1 s m6', 'who touched it|4|swap|c2 s m6', 'back and forth|5|honest|c3 s m7',
  'changed its mind|5|one|c2 s m7|exactly one label lies.', 'second opinion|5|honest|g1 c2 s m6', 'wind direction|5|random|c4 s m7', 'spite|5|honest|t1 c3 s m6', 'double agent|6|random|c1 s m8 a6',
  'revolving door|6|honest|g1 c3 s m7 a6', 'no hard feelings|6|random|t1 c2 s m7 a6 f']],
 ['sorry', 'you did this to yourself', [
  '@9', 'apology accepted|5|random|g1 t1 m7 a4', 'fine print|6|minus|g1 c2 m7 a5|every label is 1 too low.', 'terms and conditions|6|random|t1 c3 s m7', 'exit interview|6|blank|g1 t1 m6',
  'nothing personal|7|random|m9 a6', 'crowd control|7|honest|g1 t1 c2 s m7 a6', 'worst of both|6|random|g2 c2 s m7', 'final notice|7|random|t2 c-3 m7 a6', 'last straw|7|random|g1 t1 c1 s m8 a6 f',
  '@10', 'dead weight|8|random|g1 t2 c2 s m7 a6 f']],
];
// The ten levels from the 0.1.0 playtest, unchanged.
const P = (shape, label, weight, x) => ({ shape, label, weight, ...x }), T = (label, weight) => ({ label, weight, trick: 'twin', pair: 'a' }), G = max => ({ trick: 'grows', max });
const OLD = {
  1: { name: 'honest, for once', hint: 'drag everything up. make it level.', pieces: [P('crate', '2', 2), P('ball', '3', 3), P('block', '5', 5)] },
  2: { name: 'one of them is lying', pieces: [P('block', '9', 1), P('crate', '2', 2), P('pebble', '3', 3)] },
  3: { name: 'they all are', fake_praise: true, pieces: [P('block', '10', 1), P('crate', '5', 2), P('pebble', '1', 3), P('feather', '0', 4)] },
  4: { name: 'five suspects', pieces: [P('block', '1', 2), P('crate', '7', 4), P('ball', '2', 6), P('pebble', '8', 5), P('slab', '9', 1)] },
  5: { name: 'putting on weight', pieces: [P('crate', '3', 3), P('ball', '4', 4), P('block', '5', 5), P('pebble', '1', 1, G(4))] },
  6: { name: 'better together', fake_praise: true, pieces: [T('3', 3), T('3', 3), P('pebble', '6', 1), P('crate', '1', 2), P('block', '4', 5)] },
  7: { name: 'it was like this', lean: 2, pieces: [P('block', '8', 1), P('crate', '2', 3), P('ball', '6', 2), P('feather', '0', 4)] },
  8: { name: 'it was not like this', lean: 3, switches: true, pieces: [P('slab', '2', 6), P('crate', '4', 2), P('ball', '9', 3), P('pebble', '7', 4)] },
  9: { name: 'crooked and growing', lean: 2, fake_praise: true, pieces: [P('ball', '5', 2), P('crate', '1', 5), P('pebble', '3', 3), P('block', '2', 1, G(4))] },
  10: { name: 'all of it', lean: 2, switches: true, fake_praise: true, pieces: [T('2', 2), T('2', 2), P('block', '1', 3), P('feather', '0', 5), P('crate', '9', 1), P('pebble', '4', 2, G(4))] },
};
function labels(w, lie, fixed, top) {
  const L = w.map(String), n = w.length, free = w.map((_, i) => i).filter(i => !fixed[i]);
  const wrong = i => { let x; do x = int(0, top + 1); while (x === w[i]); return String(x); };
  if (lie === 'one') { const i = free[int(0, free.length - 1)]; L[i] = wrong(i); }
  if (lie === 'swap') { const [a, b] = shuffle(free); if (w[a] === w[b]) return null; [L[a], L[b]] = [L[b], L[a]]; }
  if (lie === 'reverse') { const o = [...free].sort((a, b) => w[a] - w[b]); if (new Set(free.map(i => w[i])).size < free.length) return null; o.forEach((i, k) => { L[i] = String(w[o[o.length - 1 - k]]); }); }
  if (lie === 'plus') w.forEach((x, i) => { L[i] = String(x + 1); }); if (lie === 'minus') w.forEach((x, i) => { L[i] = String(x - 1); }); if (lie === 'double') w.forEach((x, i) => { L[i] = String(x * 2); });
  if (lie === 'same') { const x = String(int(3, 6)); free.forEach(i => { L[i] = x; }); }
  if (lie === 'blank') free.forEach(i => { L[i] = '?'; }); if (lie === 'blank2') shuffle(free).slice(0, 2).forEach(i => { L[i] = '?'; });
  if (lie === 'random') free.forEach(i => { L[i] = wrong(i); });
  return L;
}
function draft(spec) {
  const [name, n0, lie, ex = '', hint] = spec.split('|'), n = +n0, x = k => { const m = ex.match(new RegExp('(?:^| )' + k + '(-?\\d*)')); return m ? (m[1] === '' ? 1 : +m[1]) : 0; };
  const top = x('m'), g = x('g'), t = x('t'), lean = x('c'), sw = !!x('s'), slam = x('a') || 5;
  let best = null, bs = -1e9;
  for (let k = 0; k < 1500; k++) {
    const tw = t ? shuffle(Array.from({ length: Math.max(3, top - 3) }, (_, i) => i + 2)).slice(0, t) : [], rest = n - g - t * 2;
    if (rest < 0) throw Error(name + ': too few pieces');
    const w = shuffle(Array.from({ length: top }, (_, i) => i + 1)).slice(0, rest);
    const raw = [...w.map(x => ({ weight: x })), ...Array.from({ length: g }, () => ({ weight: int(1, 2), trick: 'grows', max: int(3, 5) })), ...tw.flatMap((x, i) => [0, 1].map(() => ({ weight: x, trick: 'twin', pair: 'ab'[i] })))];
    const L = labels(raw.map(p => p.weight), lie, raw.map(p => p.trick), top); if (!L) continue;
    const sh = shuffle(R.SHAPES);
    const pieces = shuffle(raw.map((p, i) => p.trick === 'twin' ? { label: L[i], ...p } : { shape: sh[i], label: L[i], ...p }));
    const lv = { pieces: pieces.map(p => ({ w: p.weight, kind: p.trick, max: p.max, pair: p.pair })), off: lean, flips: sw, slamAt: slam };
    const sol = R.solutions(lv, lean); if (!sol.length || sw && !R.solutions(lv, -lean).length) continue;
    const sides = new Set(sol.map(s => lean || s.side[0] === 'L' ? s.side.join('') : s.side.map(c => c === 'L' ? 'R' : 'L').join('')));
    // A good lie has a layout that the labels say is level and that is not.
    const said = { pieces: pieces.map(p => ({ w: +p.label || 0 })), off: 0 }, trap = lie !== 'honest' && R.solutions(said, 0).some(s => !R.solved(lv, { ...s, g: lv.pieces.map(p => p.w), off: lean }));
    const apart = t && sol.some(s => pieces.every((p, i) => !p.trick || p.trick !== 'twin' || pieces.some((q, j) => q.pair === p.pair && s.side[j] !== s.side[i])));
    const lop = Math.abs([...sol[0].side].filter(c => c === 'L').length * 2 - n);
    const score = -Math.abs(sides.size - 1) * (g ? .5 : 1.5) + (trap ? 3 : 0) - (apart ? 1.5 : 0) + lop * .4 + rnd() * .5;
    if (score > bs) { bs = score; best = { name, hint, lean, sw, slam, pieces, fake: !!x('f') }; }
  }
  if (!best) throw Error('no level for ' + name);
  return { name: best.name, ...(best.hint && { hint: best.hint }), ...(best.fake && { fake_praise: true }), ...(best.lean && { lean: best.lean }), ...(best.sw && { switches: true }), ...(best.slam !== 5 && { slam_at: best.slam }), pieces: best.pieces };
}
const worlds = [];
W.forEach(([wname, line, specs], wi) => {
  const no = String(wi + 1).padStart(2, '0'), ids = [];
  specs.forEach((sp, li) => {
    const id = `w${no}_l${String(li + 1).padStart(2, '0')}`, file = path.join(dir, id + '.json'); ids.push(id);
    if (fs.existsSync(file) && JSON.parse(fs.readFileSync(file)).keep) return;
    const d = sp[0] === '@' ? OLD[sp.slice(1)] : draft(sp), { name, hint, pieces, ...rest } = d;
    const uses = [pieces.some(p => p.label !== String(p.weight)) && 'lying_labels', pieces.some(p => p.trick === 'grows') && 'grows', pieces.some(p => p.trick === 'twin') && 'twins', d.lean && 'crooked', d.switches && 'switches'].filter(Boolean);
    const f = { schema_version: 1, content_version: 1, level_id: id, world_id: wi + 1, code: `${wi + 1}-${String(li + 1).padStart(2, '0')}`, name, mechanics: uses, objective: { type: 'balance', hold: 3 }, par: 0, ...rest, ...(hint && { hint }), pieces };
    f.par = solve(R.readLevel(f).level).par;
    fs.writeFileSync(file, JSON.stringify(f, null, 2).replace(/\{\s+("(?:shape|label)"[^{}]*?)\s+\}/g, (_, b) => '{ ' + b.replace(/\s*\n\s*/g, ' ') + ' }').replace(/\[\s+("[^\[\]{}]*?)\s+\]/g, (_, b) => '[' + b.replace(/\s*\n\s*/g, ' ') + ']') + '\n');
  });
  worlds.push({ id: wi + 1, name: wname, line, levels: ids });
});
fs.writeFileSync(path.join(dir, 'catalog.json'), JSON.stringify({ schema_version: 1, worlds }, null, 1) + '\n');
