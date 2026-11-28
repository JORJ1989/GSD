// Runs every tests/*.test.js in turn. Exits 1 if any suite prints a FAIL line, crashes, or prints no PASS lines.
// Usage: node tests/run-all.js [pattern]    (needs Node 18+ and Playwright; set CHROME_PATH to use an installed Chrome)
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const only = process.argv[2];
const files = fs.readdirSync(__dirname).filter((f) => /\.test\.js$/.test(f) && (!only || f.includes(only))).sort();
let bad = 0, total = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8', timeout: 20 * 60 * 1000, env: process.env });
  const out = (r.stdout || '') + (r.stderr || '');
  const pass = (out.match(/^PASS /gm) || []).length, fail = (out.match(/^FAIL /gm) || []).length;
  total += pass + fail;
  const crashed = r.status !== 0 && !fail;
  const empty = pass + fail === 0;
  console.log((fail || crashed || empty ? 'FAIL' : 'ok  ') + '  ' + f + '  ' + pass + ' passed, ' + fail + ' failed' + (crashed ? ' (crashed: exit ' + r.status + ')' : '') + (empty ? ' (no checks ran)' : ''));
  if (fail || crashed || empty) { bad++; out.split('\n').filter((l) => /^FAIL |Error|error/.test(l)).slice(0, 8).forEach((l) => console.log('      ' + l.slice(0, 220))); }
}
console.log('\n' + (files.length - bad) + '/' + files.length + ' suites clean, ' + total + ' checks run');
process.exit(bad ? 1 : 0);
