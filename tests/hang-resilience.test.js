const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const js = fs.readFileSync(path.join(__dirname, '..', 'public', 'nifty-dashboard.js'), 'utf8');

test('failed option-chain refresh is throttled from attempt time, not success time', () => {
  assert.match(js, /lastOiAttemptAt=0/);
  assert.match(js, /const shouldRefreshOi=!lastOiAttemptAt\|\|Date\.now\(\)-lastOiAttemptAt>=300000/);
  assert.match(js, /if\(shouldRefreshOi\)lastOiAttemptAt=Date\.now\(\)/);
});

test('option tick DOM rendering is batched to avoid burst reflows', () => {
  assert.match(js, /__ajsOptionRenderTimer/);
  assert.match(js, /},350\)/);
});

test('high-frequency market ticks are coalesced before DOM rendering', () => {
  assert.match(js, /function scheduleMarketRender\(\)/);
  assert.match(js, /},250\)/);
  assert.match(js, /scheduleMarketRender\(\);/);
  assert.match(js, /__ajsSelectedTickTimer/);
});
