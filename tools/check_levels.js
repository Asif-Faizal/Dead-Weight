// node tools/check_levels.js          every level
// node tools/check_levels.js w03      one world, or w03_l04 for one level
const fs = require('fs'), path = require('path'), R = require('../game/rules.js'), solve = require('./solve.js');
const dir = path.join(__dirname, '../levels'), cat = JSON.parse(fs.readFileSync(path.join(dir, 'catalog.json'))), only = process.argv[2] || '';
let bad = 0, n = 0; const say = (id, m) => { bad++; console.log('BAD', id, m); };
const listed = cat.worlds.flatMap(w => w.levels), names = {}, boards = {};
for (const f of fs.readdirSync(dir)) if (/^w/.test(f) && !listed.includes(f.slice(0, -5))) say(f, 'is not in catalog.json');
for (const id of listed.filter(i => i.startsWith(only))) {
  n++; let f; try { f = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'))); } catch (e) { say(id, e.message); continue; }
  const { level: lv, error } = R.readLevel(f); if (error) { say(id, error); continue; }
  if (lv.id !== id) say(id, 'level_id does not match the file name');
  if (names[lv.name]) say(id, 'has the same name as ' + names[lv.name]); names[lv.name] = id;
  const b = JSON.stringify([lv.off, lv.flips, lv.pieces.map(p => [p.w, p.label, p.kind]).sort()]); if (boards[b]) say(id, 'is the same as ' + boards[b]); boards[b] = id;
  const a = solve(lv), z = lv.flips ? solve(lv, -lv.off) : a;
  if (a.par == null) say(id, 'cannot be finished without a slam'); if (z.par == null) say(id, 'cannot be finished after the seesaw switches');
  if (a.par !== f.par) say(id, `par says ${f.par}, true par is ${a.par}`);
  const wrong = lv.pieces.filter(p => p.label !== String(p.w)).length;   // hints must be true
  if (/exactly one label lies/.test(lv.hint) && wrong !== 1) say(id, `hint says one lie, there are ${wrong}`);
  if (/two labels are swapped/.test(lv.hint) && wrong !== 2) say(id, `hint says two lies, there are ${wrong}`);
  console.log(f.code.padEnd(5), lv.name.padEnd(24), 'pieces', lv.pieces.length, ' par', a.par, ' answers', String(R.solutions(lv, lv.off).length).padStart(3), ' slam risk', (a.risk * 100).toFixed(0) + '%', ' ', f.mechanics.join(' '));
}
console.log(n, 'levels,', bad, 'problems'); process.exit(bad ? 1 : 0);
