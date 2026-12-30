// node tools/check_levels.js          every level
// node tools/check_levels.js w03      one world, or w03_l04 for one level
const fs = require('fs'), path = require('path'), R = require('../game/rules.js'), solve = require('./solve.js'), CLUES = require('./clues.js');
const dir = path.join(__dirname, '../levels'), cat = JSON.parse(fs.readFileSync(path.join(dir, 'catalog.json'))), only = process.argv[2] || '';
let bad = 0, n = 0; const say = (id, m) => { bad++; console.log('BAD', id, m); };
const listed = cat.worlds.flatMap(w => w.levels), names = {}, boards = {};
for (const f of fs.readdirSync(dir)) if (/^w/.test(f) && !listed.includes(f.slice(0, -5))) say(f, 'is not in catalog.json');
for (const id of listed.filter(i => i.startsWith(only))) {
  n++; let f; try { f = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'))); } catch (e) { say(id, e.message); continue; }
  const { level: lv, error } = R.readLevel(f); if (error) { say(id, error); continue; }
  if (lv.id !== id) say(id, 'level_id does not match the file name');
  if (names[lv.name]) say(id, 'has the same name as ' + names[lv.name]); names[lv.name] = id;
  const b = JSON.stringify([lv.off, lv.flips, lv.pieces.map(p => [p.w, p.look, p.kind]).sort()]); if (boards[b]) say(id, 'is the same as ' + boards[b]); boards[b] = id;
  const a = solve(lv), z = lv.flips ? solve(lv, -lv.off) : a;
  if (a.par == null) say(id, 'cannot be finished without a slam'); if (z.par == null) say(id, 'cannot be finished after the seesaw switches');
  if (a.par !== f.par) say(id, `par says ${f.par}, true par is ${a.par}`);
  if (lv.hint && CLUES.check(lv.hint, lv) === false) say(id, 'the hint is not true: ' + lv.hint);
  const odds = 2 ** lv.pieces.length * lv.pieces.reduce((m, p) => m * (p.kind === 'grows' ? p.max : 1), 1) / R.solutions(lv, lv.off).length;
  console.log(f.code.padEnd(5), lv.name.padEnd(24), 'pieces', lv.pieces.length, ' par', a.par, ' a blind guess wins 1 in', String(Math.round(odds)).padStart(3), ' slam risk', (a.risk * 100).toFixed(0) + '%', ' ', f.mechanics.join(' '));
}
console.log(n, 'levels,', bad, 'problems'); process.exit(bad ? 1 : 0);
