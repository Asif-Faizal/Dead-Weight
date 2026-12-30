// Fewest placements to finish without a slam, or null. Also how often a random placement slams.
const R = require('../game/rules.js');
module.exports = (lv, off = lv.off) => {
  const key = s => s.side.join('') + s.g.join(',') + s.off, st = R.newState(lv); st.off = off;
  const seen = new Map([[key(st), 0]]), q = [st]; let par = null, tries = 0, slams = 0, path = null; const from = new Map();
  for (let h = 0; h < q.length; h++) {
    const s = q[h], d = seen.get(key(s));
    if (R.solved(lv, s)) { par = d; path = []; let k = key(s); while (from.has(k)) { const [pk, m] = from.get(k); path.unshift(m); k = pk; } break; }
    for (let i = 0; i < lv.pieces.length; i++) for (const to of 'LRt') {
      if (to === 't' && s.side[i] === 't' && lv.pieces[i].kind !== 'grows') continue;
      const c = { side: [...s.side], g: [...s.g], off: s.off }; R.lift(lv, c, i);
      const r = R.drop(lv, c, i, to); if (to !== 't' && s.side[i] === 't') { tries++; if (r.slam) slams++; } if (r.slam) continue;
      const k = key(c); if (!seen.has(k)) { seen.set(k, d + 1); from.set(k, [key(s), [i, to]]); q.push(c); }
    }
  }
  return { par, path, risk: tries ? slams / tries : 0 };
};
