// Writes first drafts of level files from the short specs below. Levels edited by hand set "keep": true and are never overwritten.
const fs = require('fs'), path = require('path'), R = require('../game/rules.js'), solve = require('./solve.js'), CLUES = require('./clues.js');
const dir = path.join(__dirname, '../levels');
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// name | pieces | sizes | extras: g=growers t=twin pairs c=lean s=switches m=biggest weight a=slam_at f=fake praise | clue
// sizes: honest, reverse, one (one lies), swap (two traded), sum (heaviest = all the others), same (all equal but one), random
// clue: a sentence, or together / apart / heavy to have one written that is true for the drafted level
const W = [
 ['the beginning', 'mostly honest', [
  '@1', 'plain dealing|3|honest|m6|here, bigger is heavier.', 'four of a kind|4|honest|m6|here, bigger is heavier.', '@2', 'the small print|4|one|m6|one size lies. the rest are honest.',
  'identity theft|4|swap|m7|two of them traded weights. the rest are honest.', 'full disclosure|5|honest|m7|here, bigger is heavier.', 'bad apple|4|random|m7|heavy', '@3',
  'trading places|5|swap|m8|two of them traded weights. the rest are honest.', 'five easy pieces|5|honest|m9 a6 f|here, bigger is heavier.', 'benefit of the doubt|5|one|m9 a6 f|one size lies. the rest are honest.']],
 ['liars', 'size is an opinion', [
  'opposite day|3|reverse|m6|the bigger, the lighter.', 'dead ringers|4|same|m6|all the same weight, except one.', 'heavy lifting|4|sum|m7|the heaviest is worth all the others together.', 'no comment|4|random|m6',
  '@4', 'opposite week|5|reverse|m8 f|the bigger, the lighter.', 'copy, paste|5|same|m8 a6|all the same weight, except one.', 'three witnesses|5|random|m7|heavy',
  'nobody is honest|5|random|m8', 'the understudy|5|sum|m10 a6|the heaviest is worth all the others together.', 'this one is honest|6|honest|m9 a6|here, bigger is heavier.', 'unreliable narrators|6|random|m8 a6 f|together']],
 ['putting on weight', 'one of them snacks', [
  'just a snack|3|honest|g1 m4|the dots are its weight. every lift adds one.', 'second helping|3|honest|g1 m5|full dots, one more lift, and it starts again.', 'holiday weight|4|honest|g1 m5', '@5', 'put it down|4|random|g1 m6',
  'two appetites|4|honest|g2 m6', 'stop picking at it|5|random|g1 m7|together', 'big boned|5|random|g1 m7 f', 'buffet|5|honest|g2 m7', 'it was the scale|5|random|g1 m7|heavy',
  'eating for two|6|random|g2 m7 a6|together', 'elastic waistband|6|random|g2 m7 a6 f']],
 ['better together', 'some of them are close', [
  'joined at the hip|3|honest|t1 m6|the striped ones weigh nothing apart.', 'long distance|4|honest|t1 m5', 'separation anxiety|4|random|t1 m6|twins', 'couples therapy|5|random|t1 m6|twins', '@6',
  'third wheel|5|honest|t2 m6', 'double date|6|honest|t2 m6|twins', 'it\'s complicated|6|random|t1 m7 f|together', 'see other people|6|random|t2 m7|twins', 'plus ones|6|random|t1 m7 a6',
  'wedding seating|7|random|t2 m7 a6|together', 'irreconcilable|7|random|t2 m7 a6 f']],
 ['it was like this', 'the floor is not the problem', [
  'slight lean|3|honest|c1 m4|it leans before you touch it. look at the notches.', 'character building|3|random|c2 m5', 'the other left|4|honest|c-2 m6', '@7', 'budget furniture|4|random|c3 m6',
  'settling|5|honest|c3 m7', 'level-ish|5|one|c1 m7|one size lies. the rest are honest.', 'old building|5|random|c-3 m7|heavy', 'scenic route|5|random|c2 m6', 'not to scale|6|reverse|c-2 m8 a6|the bigger, the lighter.',
  'folded napkin|6|random|c4 m8 a6|together', 'landlord special|6|random|c3 m8 a6 f']],
 ['mixed company', 'they talk to each other', [
  'introductions|3|honest|g1 c1 m4', 'plus one, plus one|4|honest|t1 c1 m5', 'awkward silence|4|honest|g1 t1 m5', 'office party|4|random|g1 c2 m6', 'small talk|5|random|g1 t1 m6|twins',
  'open bar|5|random|g1 c-2 m7|heavy', 'seating plan|5|random|t1 c2 m6|twins', 'lost coats|5|random|g2 t1 m6', 'who invited them|6|random|g1 t1 m6|together', 'group photo|6|random|t1 c3 m7|together',
  'after hours|6|random|g1 t1 c2 m7 a6|twins', 'taxi for six|6|random|g1 t1 c-3 m7 a6 f']],
 ['it was not like this', 'try not to upset it', [
  'mood swing|3|honest|c1 s m4|slam it, and it leans the other way.', 'overcorrection|3|random|c2 s m5', 'who touched it|4|honest|c1 s m6', '@8', 'back and forth|4|random|c2 s m6',
  'changed its mind|5|one|c2 s m7|one size lies. the rest are honest.', 'second opinion|4|random|g1 c2 s m6', 'wind direction|5|random|c4 s m7 a6|heavy', 'spite|5|random|t1 c3 s m6|twins', 'double agent|6|random|c1 s m8 a6|together',
  'revolving door|5|random|g1 c3 s m7 a6', 'no hard feelings|6|random|t1 c2 s m7 a6 f|together']],
 ['sorry', 'you did this to yourself', [
  'apology accepted|3|honest|g1 c1 m4|it leans, and the one with dots grows. that is all.', 'fine print|4|honest|t1 c1 m5|twins', 'terms and conditions|4|random|g1 c1 s m5', 'exit interview|4|random|g1 t1 m6', '@9',
  'nothing personal|5|random|g1 t1 m6|twins', 'crowd control|5|random|t1 c2 s m6|twins', 'worst of both|5|random|g2 c2 m6|together', 'final notice|6|random|t2 c-1 m6 a6|twins', 'last straw|6|random|g1 t1 c1 s m7 a6|twins',
  '@10', 'dead weight|7|random|g1 t2 c2 s m7 a6 f|twins']],
];
// Nine of the ten levels from the 0.1.0 playtest with the same shapes and weights. The first swaps one shape, so that its sizes are honest.
const P = (shape, weight, x) => ({ shape, weight, ...x }), T = weight => ({ weight, trick: 'twin', pair: 'a' }), G = max => ({ trick: 'grows', max });
const OLD = {
  1: { name: 'honest, for once', hint: 'drag everything up. each notch is how far off you are.', pieces: [P('cube', 2), P('ball', 3), P('block', 5)] },
  2: { name: 'one of them is lying', hint: 'try one on its own first. size lies.', pieces: [P('block', 1), P('crate', 2), P('pebble', 3)] },
  3: { name: 'they all are', fake_praise: true, pieces: [P('block', 1), P('crate', 2), P('pebble', 3), P('feather', 4)] },
  4: { name: 'five suspects', pieces: [P('block', 2), P('crate', 4), P('ball', 6), P('pebble', 5), P('slab', 1)] },
  5: { name: 'putting on weight', pieces: [P('crate', 3), P('ball', 4), P('block', 5), P('pebble', 1, G(4))] },
  6: { name: 'better together', fake_praise: true, pieces: [T(3), T(3), P('pebble', 1), P('crate', 2), P('block', 5)] },
  7: { name: 'it was like this', lean: 2, pieces: [P('block', 1), P('crate', 3), P('ball', 2), P('feather', 4)] },
  8: { name: 'it was not like this', lean: 3, switches: true, pieces: [P('slab', 6), P('crate', 2), P('ball', 3), P('pebble', 4)] },
  9: { name: 'crooked and growing', lean: 2, fake_praise: true, pieces: [P('ball', 2), P('crate', 5), P('pebble', 3), P('block', 1, G(4))] },
  10: { name: 'all of it', lean: 2, switches: true, fake_praise: true, pieces: [T(2), T(2), P('block', 3), P('feather', 5), P('crate', 1), P('pebble', 2, G(4))] },
};
// Shapes for plain weights, so that the sizes lie the way the spec says. Clear sizes are easy to put in order by eye.
const CLEAR = ['pebble', 'cube', 'ball', 'ring', 'crate', 'block'];
function shapes(w, lie) {
  const order = w.map((_, i) => i).sort((a, b) => w[a] - w[b]);
  if (lie === 'random' || lie === 'sum' || lie === 'same') return shuffle(R.SHAPES).slice(0, w.length);
  const pickd = shuffle(CLEAR).slice(0, w.length).sort((a, b) => CLEAR.indexOf(a) - CLEAR.indexOf(b));
  if (lie === 'reverse') pickd.reverse();
  if (lie === 'swap') { const [a, b] = shuffle(pickd.map((_, i) => i)); [pickd[a], pickd[b]] = [pickd[b], pickd[a]]; }
  if (lie === 'one') { const [x] = pickd.splice(int(0, pickd.length - 1), 1); pickd.splice(int(0, pickd.length), 0, x); }
  const out = []; order.forEach((i, k) => { out[i] = pickd[k]; }); return out;
}
function draft(spec, li) {
  const [name, n0, lie, ex = '', clue] = spec.split('|'), n = +n0, x = k => { const m = ex.match(new RegExp('(?:^| )' + k + '(-?\\d*)')); return m ? (m[1] === '' ? 1 : +m[1]) : 0; };
  const top = x('m'), g = x('g'), t = x('t'), lean = x('c'), sw = !!x('s'), slam = x('a') || 5, rest = n - g - t * 2;
  if (rest < 0) throw Error(name + ': too few pieces');
  let best = null, bs = -1e9;
  for (let k = 0; k < 1500; k++) {
    const tw = t ? shuffle(Array.from({ length: Math.max(2, top - 3) }, (_, i) => i + 2)).slice(0, t) : [];
    let w = shuffle(Array.from({ length: top }, (_, i) => i + 1)).slice(0, rest);
    if (lie === 'same') { const v = int(1, 3); w = shuffle([...Array(rest - 1).fill(v), v * int(2, rest - 1)]); }
    if (lie === 'sum') { w = w.slice(1); w = shuffle([...w, w.reduce((a, b) => a + b, 0)]); }
    if (w.some(v => v > top)) continue;
    const sh = shapes(w, lie), spare = shuffle(R.SHAPES.filter(s => !sh.includes(s)));
    const pieces = shuffle([...w.map((v, i) => ({ shape: sh[i], weight: v })), ...Array.from({ length: g }, (_, i) => ({ shape: spare[i], weight: int(1, 2), trick: 'grows', max: int(3, 5) })), ...tw.flatMap((v, i) => [0, 1].map(() => ({ weight: v, trick: 'twin', pair: 'ab'[i] })))]);
    const lv = { pieces: pieces.map(p => ({ w: p.weight, look: p.shape, kind: p.trick, max: p.max, pair: p.pair })), off: lean, flips: sw, slamAt: slam };
    const sol = R.solutions(lv, lean); if (!sol.length || sw && !R.solutions(lv, -lean).length) continue;
    if (lie === 'random' && rest > 2 && CLUES.honest(lv)) continue;
    let hint = clue;
    if (['twins', 'together', 'heavy'].includes(clue)) { const all = shuffle(CLUES.write(clue, lv)).filter(h => CLUES.check(h, lv) === true); if (!all.length) continue; hint = all.find(h => !h.startsWith('try')) || all[0]; }
    else if (clue && CLUES.check(clue, lv) === false) continue;
    const odds = Math.log2(2 ** n * lv.pieces.reduce((m, p) => m * (p.kind === 'grows' ? p.max : 1), 1) / sol.length);   // how unlikely a blind guess is
    const lop = Math.abs([...sol[0].side].filter(c => c === 'L').length * 2 - n);
    const score = -Math.abs(odds - (2 + li * .3)) + (n > 3 ? lop * .3 : 0) + rnd() * .5;
    if (score > bs) { const par = solve(lv).par; if (par == null || sw && solve(lv, -lean).par == null) continue; bs = score; best = { name, hint, lean, sw, slam, pieces, fake: !!x('f') }; }
  }
  if (!best) throw Error('no level for ' + name);
  return { name: best.name, ...(best.hint && { hint: best.hint }), ...(best.fake && { fake_praise: true }), ...(best.lean && { lean: best.lean }), ...(best.sw && { switches: true }), ...(best.slam !== 5 && { slam_at: best.slam }), pieces: best.pieces };
}
const lies = ps => { const q = ps.filter(p => !p.trick), z = p => R.SHAPES.indexOf(p.shape); return q.some(a => q.some(b => z(a) > z(b) && a.weight < b.weight)); };
const worlds = [];
W.forEach(([wname, line, specs], wi) => {
  const no = String(wi + 1).padStart(2, '0'), ids = [];
  specs.forEach((sp, li) => {
    const id = `w${no}_l${String(li + 1).padStart(2, '0')}`, file = path.join(dir, id + '.json'); ids.push(id);
    if (fs.existsSync(file) && JSON.parse(fs.readFileSync(file)).keep) return;
    const d = sp[0] === '@' ? OLD[sp.slice(1)] : draft(sp, li), { name, hint, pieces, ...rest } = d;
    const uses = [lies(pieces) && 'lying_sizes', pieces.some(p => p.trick === 'grows') && 'grows', pieces.some(p => p.trick === 'twin') && 'twins', d.lean && 'crooked', d.switches && 'switches'].filter(Boolean);
    const f = { schema_version: 2, content_version: 2, level_id: id, world_id: wi + 1, code: `${wi + 1}-${String(li + 1).padStart(2, '0')}`, name, mechanics: uses, objective: { type: 'balance', hold: 3 }, par: 0, ...rest, ...(hint && { hint }), pieces };
    f.par = solve(R.readLevel(f).level).par;
    fs.writeFileSync(file, JSON.stringify(f, null, 2).replace(/\{\s+("(?:shape|weight)"[^{}]*?)\s+\}/g, (_, b) => '{ ' + b.replace(/\s*\n\s*/g, ' ') + ' }').replace(/\[\s+("[^\[\]{}]*?)\s+\]/g, (_, b) => '[' + b.replace(/\s*\n\s*/g, ' ') + ']') + '\n');
  });
  worlds.push({ id: wi + 1, name: wname, line, levels: ids });
});
fs.writeFileSync(path.join(dir, 'catalog.json'), JSON.stringify({ schema_version: 1, worlds }, null, 1) + '\n');
