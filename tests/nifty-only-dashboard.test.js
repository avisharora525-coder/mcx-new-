const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
test('dashboard provides selectable instruments including Bank Nifty, HDFC Bank, MCX Crude Oil, Natural Gas and selected-instrument data modules', () => {
  const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  const js = fs.readFileSync(path.join(root, 'public/nifty-dashboard.js'), 'utf8');
  for (const name of ['NIFTY 50','BANK NIFTY','ICICI BANK','AXIS BANK','HDFC BANK','RELIANCE','BAJAJ FINANCE','BHARTI AIRTEL','CRUDE OIL','NATURAL GAS']) assert.ok(html.includes(name), `Missing ${name} selector`);
  assert.match(html, /instrumentBar/);
  assert.match(js, /api\(`\/api\/market-summary\/\$\{id\}`\)/);
  assert.match(js, /ajs_selected_instrument/);
  assert.match(html, /SUPPORT & RESISTANCE/);
  assert.doesNotMatch(html, /place-order|Real Order|BUY NOW/i);
});
test('server registers eight NSE instruments plus dynamically resolved MCX Crude Oil and Natural Gas', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const block = server.match(/const instruments = \[([\s\S]*?)\n\];/);
  assert.ok(block);
  for (const id of ['NIFTY','BANKNIFTY','RELIANCE','ICICIBANK','AXISBANK','HDFCBANK','BAJFINANCE','BHARTIARTL']) assert.match(block[1], new RegExp(`id:"${id}"`));
  const keys = JSON.parse(fs.readFileSync(path.join(root, 'instrument-keys.json'), 'utf8'));
  assert.equal(Object.keys(keys).length, 10);
  for (const id of ['NIFTY','BANKNIFTY','RELIANCE','ICICIBANK','AXISBANK','HDFCBANK','BAJFINANCE','BHARTIARTL']) assert.ok(keys[id].includes('|'));
  assert.equal(keys.CRUDEOIL, '');
  assert.equal(keys.NATURALGAS, '');
  assert.equal(keys.BANKNIFTY, 'NSE_INDEX|Nifty Bank');
  assert.equal(keys.HDFCBANK, 'NSE_EQ|INE040A01034');
  assert.match(block[1], /id:"CRUDEOIL"[\s\S]*kind:"commodity"/);
  assert.match(block[1], /id:"NATURALGAS"[\s\S]*kind:"commodity"/);
  assert.match(server, /resolveCommodityInstrument\("NATURALGAS"\)/);
});

test('market summary endpoint accepts selected equity instruments, not only NIFTY', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const route = server.slice(server.indexOf('app.get("/api/market-summary/:id"'), server.indexOf('// Shared candle cache'));
  assert.match(route, /instruments\.find\(x => x\.id === req\.params\.id\)/);
  assert.doesNotMatch(route, /kind === "index"/);
});
