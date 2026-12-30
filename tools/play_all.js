// Finishes every level by dragging in simulated phones (one per world), then plays endless. First: python3 tools/build.py, then python3 -m http.server 8123 -d build/app
const { chromium } = require('playwright'), fs = require('fs'), R = require('../game/rules.js'), solve = require('./solve.js');
const OUT = require('path').join(__dirname, '../build'), k = 393 / 360, cat = JSON.parse(fs.readFileSync(__dirname + '/../levels/catalog.json')), ids = cat.worlds.flatMap(w => w.levels);
const lvOf = id => R.readLevel(JSON.parse(fs.readFileSync(__dirname + `/../levels/${id}.json`))).level;
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async set => { const p = await (await b.newContext({ viewport: { width: 393, height: 780 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => localStorage.setItem('deadweight-proto-2', JSON.stringify({ stars: {}, tips: 3, best: {}, clears: 0, set: s })), set); await p.goto(`http://localhost:${process.env.PORT || 8123}/index.html`); await p.waitForSelector('[data-w]'); return p; };
  const S = p => p.evaluate(() => __dw.s);
  const drag = async (p, i, to) => { await p.waitForTimeout(420); const s = await S(p), q = s.ps.find(x => x.i === i); if (!q) return; const x = { L: 95, R: 265, t: 180 }[to], y = to === 't' ? s.gy + 120 : s.by - 60;
    await p.mouse.move(q.x * k, q.y * k); await p.mouse.down(); await p.mouse.move(x * k, (y + 34) * k, { steps: 4 }); await p.waitForTimeout(40); await p.mouse.up(); };
  const wait = async (p, f, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await S(p); if (f(s)) return s; await p.waitForTimeout(50); } return null; };
  const shot = (p, n) => p.screenshot({ path: OUT + '/shot-' + n + '.png' });
  const worlds = (process.argv[2] === 'endless' ? [] : cat.worlds).map(async (w, wi) => {
    const p = await open({ hold: 1 }); if (!wi) await shot(p, 'menu'); let ok = 0;
    await p.click(`[data-w="${wi}"]`); await p.waitForSelector('#levels span');
    for (const id of w.levels) {
      await p.click(`#levels [data-l="${ids.indexOf(id)}"]`); await wait(p, s => s.id === id && s.mode, 3000);
      if (await p.isVisible('[data-a=nobet]')) await p.click('[data-a=nobet]');
      if (['w01_l03', 'w03_l04', 'w04_l07', 'w08_l01', 'w08_l12'].includes(id)) { await p.waitForTimeout(900); await shot(p, id); }
      for (const [i, to] of solve(lvOf(id)).path) await drag(p, i, to);
      const s = await wait(p, s => s.done, 4500); if (s && s.stars[id] === 3) ok++; else { const z = await S(p); console.log('FAILED', id, z.slams, z.side, z.diff, z.say); }
      await p.evaluate(() => goBack()); await p.waitForTimeout(80);
    }
    if (wi === 3) await shot(p, 'world'); console.log('world', w.id, ok, 'of', w.levels.length); });
  const endless = (process.argv[2] === 'levels' ? [] : [0, 1]).map(async big => {
    const p = await open({}); await p.click('[data-e]'); await p.waitForTimeout(500); let same = 0; const t = Date.now();
    for (let r = 0; r < 30 && Date.now() - t < 60000; r++) {
      const s = await S(p); if (s.done) break; const on = s.ps.slice(0, 12); same += s.ps.length - new Set(s.ps.map(q => q.w)).size; let best = null;
      const rec = (j, d, L, Q) => { if (j === on.length) { const n = L.length + Q.length; if (!d && L.length && Q.length && (!best || (big ? n > best.n : n < best.n))) best = { n, L, Q }; return; } rec(j + 1, d, L, Q); if (L.length + Q.length < (big ? 5 : 3)) { rec(j + 1, d + on[j].w, [...L, on[j]], Q); rec(j + 1, d - on[j].w, L, [...Q, on[j]]); } };
      rec(0, 0, [], []); if (!best) break; const c = s.run.clears;
      for (let j = 0; j < Math.max(best.L.length, best.Q.length); j++) { if (best.L[j]) await drag(p, best.L[j].i, 'L'); if (best.Q[j]) await drag(p, best.Q[j].i, 'R'); }
      if (!await wait(p, z => z.done || z.run.clears > c, 2500)) for (const q of (await S(p)).ps.filter(q => q.on !== 't')) await drag(p, q.i, 't');
      await p.waitForTimeout(700); if (r === 2 && !big) await shot(p, 'endless'); }
    const s = await S(p); console.log('endless', big ? 'sets of 5' : 'sets of 3', JSON.stringify(s.run), 'over', s.done, 'pile', s.top | 0, '/', s.room | 0, 'slams', s.slams, 'drops', s.run.drops, 'extra equal weights seen', same, ((Date.now() - t) / 1000 | 0) + 's'); });
  await Promise.all(process.argv[2] === 'endless' ? endless : process.argv[2] === 'levels' ? worlds : [...worlds, ...endless]); console.log('page errors', errs); await b.close();
})();
