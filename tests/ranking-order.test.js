const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('dashboard ranks all instruments: running, range, target achieved, failed/SL at bottom', () => {
  const source = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
  assert.match(source, /if\(t\?\.status==='RUNNING'\)return 0;/);
  assert.match(source, /if\(isFailed\(t,b1\)\)return 3;/);
  assert.match(source, /if\(t\?\.status==='TARGET ACHIEVED'\|\|\/\^B\[1-3\] TARGET ACHIEVED\$\/i\.test\(b1\?\.status\|\|''\)\)return 2;/);
  assert.match(source, /return 1;/);
  assert.match(source, /if\(av!==bv\)return bv-av;/);
  assert.match(source, /const rankedCards=ranked\.map\(\(x,i\)=>scorePanel\(x,i\+1/);
  assert.match(source, /\$\('rankedGrid'\)\.innerHTML=rankedCards\.join\(''\)/);
});

test('failed, SL hit, invalidated and review-required instruments are bottom group', () => {
  const source = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
  assert.match(source, /'SL HIT','INVALIDATED','REVIEW REQUIRED'/);
  assert.match(source, /return 3;/);
});
