// Writes clues and checks that they are true. check() says true, false, or null for a sentence it does not know.
const R = require('../game/rules.js');
const CLEAR = ['pebble', 'cube', 'ball', 'ring', 'crate', 'block'], NAMES = { block: 'big block', feather: 'black slab', slab: 'white slab', tall: 'tall one', cube: 'small cube' };
const nm = look => 'the ' + (NAMES[look] || look), lookOf = name => R.SHAPES.find(s => nm(s) === name);
const plain = lv => lv.pieces.filter(p => !p.kind), rank = p => CLEAR.indexOf(p.look);
const sorted = (q, s = 1) => q.every(a => rank(a) >= 0) && q.every(a => q.every(b => rank(a) <= rank(b) || s * (a.w - b.w) > 0));
const honest = lv => sorted(plain(lv));
const without = (q, i) => q.filter((_, j) => j !== i), pairs = q => q.flatMap((a, i) => q.slice(i + 1).map((_, j) => [i, i + 1 + j]));
const always = (lv, f) => [lv.off, ...(lv.flips ? [-lv.off] : [])].every(off => { const s = R.solutions(lv, off); return s.length && s.every(f); });
const some = (lv, f) => [lv.off, ...(lv.flips ? [-lv.off] : [])].every(off => R.solutions(lv, off).some(f));   // works, whichever way it leans
const heaviest = lv => { const q = [...plain(lv)].sort((a, b) => b.w - a.w); return q.length > 1 && q[0].w > q[1].w ? q[0] : null; };
const twinsAt = lv => ['a', 'b'].map(k => lv.pieces.flatMap((p, i) => p.pair === k ? [i] : [])).filter(x => x.length);
function check(h, lv) {
  const q = plain(lv), sum = q.reduce((n, p) => n + p.w, 0); let m;
  if (h === 'here, bigger is heavier.') return honest(lv);
  if (h === 'the bigger, the lighter.') return sorted(q, -1);
  if (h.startsWith('one size lies.')) return !honest(lv) && q.some((_, i) => sorted(without(q, i)));
  if (h.startsWith('two of them traded weights.')) return !honest(lv) && pairs(q).some(([i, j]) => sorted(q.map((p, k) => k === i ? { ...p, w: q[j].w } : k === j ? { ...p, w: q[i].w } : p)));
  if (h.startsWith('the heaviest is worth all')) return Math.max(...q.map(p => p.w)) * 2 === sum;
  if (h.startsWith('all the same weight, except one')) return new Set(q.map(p => p.w)).size === 2 && q.some((_, i) => new Set(without(q, i).map(p => p.w)).size === 1);
  if ((m = h.match(/^(the .+) is the heaviest\.$/))) return heaviest(lv)?.look === lookOf(m[1]);
  if ((m = h.match(/^(the .+) and (the .+) go together\.$/))) { const [i, j] = [1, 2].map(k => lv.pieces.findIndex(p => p.look === lookOf(m[k]))); return i >= 0 && j >= 0 && always(lv, s => s.side[i] === s.side[j]); }
  if (h === 'keep the twins together.') return twinsAt(lv).length > 0 && always(lv, s => twinsAt(lv).every(([a, b]) => s.side[a] === s.side[b]));
  if (h === 'keep the twins apart.') return twinsAt(lv).length > 0 && always(lv, s => twinsAt(lv).every(([a, b]) => s.side[a] !== s.side[b]));
  if (h === 'one pair stays together. the other does not.') return twinsAt(lv).length === 2 && always(lv, s => twinsAt(lv).filter(([a, b]) => s.side[a] === s.side[b]).length === 1);
  if ((m = h.match(/^try (the .+) and (the .+) on the same side\.$/))) { const [i, j] = [1, 2].map(k => lv.pieces.findIndex(p => p.look === lookOf(m[k]))); return i >= 0 && j >= 0 && some(lv, s => s.side[i] === s.side[j]); }
  if (h === 'try the twins together.') return twinsAt(lv).length > 0 && some(lv, s => twinsAt(lv).every(([a, b]) => s.side[a] === s.side[b]));
  if (h === 'try the twins apart.') return twinsAt(lv).length > 0 && some(lv, s => twinsAt(lv).every(([a, b]) => s.side[a] !== s.side[b]));
  return null;
}
function write(kind, lv) {
  if (kind === 'heavy') return heaviest(lv) ? [nm(heaviest(lv).look) + ' is the heaviest.'] : [];
  if (kind === 'twins') return ['keep the twins together.', 'keep the twins apart.', 'one pair stays together. the other does not.', 'try the twins together.', 'try the twins apart.'];
  const q = plain(lv); return pairs(q).flatMap(([i, j]) => [`${nm(q[i].look)} and ${nm(q[j].look)} go together.`, `try ${nm(q[i].look)} and ${nm(q[j].look)} on the same side.`]);
}
module.exports = { check, write, honest };
