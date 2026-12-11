const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {test} = require('node:test');
function library(){const window={};vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'..','symbol-identity.js'),'utf8'),{window});return window.AxisFlowSymbol;}
test('symbol suffix is the only user-facing ticker, not base or baseCurrency',()=>{
  const lib=library();
  assert.equal(lib.fromContract({symbol:'LIT_USDT_PERP',base:'LIGHTER'}),'LIT');
  assert.equal(lib.fromContract({symbol:'WTI_USDT_PERP',baseCurrency:'CL'}),'WTI');
  assert.equal(lib.fromContract({symbol:'PUMP_USDT_PERP',base:'PUMPFUN'}),'PUMP');
  assert.equal(lib.fromContract({symbol:'SNDKX_USDT_PERP',base:'SNDKXV1'}),'SNDKX');
});
test('market contract aliases resolve to actual symbol without changing source TV ticker',()=>{
  const lib=library(), dir=lib.directory([{symbol:'LIT_USDT_PERP',base:'LIGHTER',type:'PERP'},{symbol:'SOXXX_USDT_PERP',base:'SOXXXV1',type:'PERP'},{symbol:'3SOXXX_USDT_PERP',base:'SOXXX',type:'PERP'},{symbol:'WTI_USDT_PERP',base:'CL',type:'PERP'}]);
  assert.equal(dir.resolve('LIGHTER'),'LIT_USDT_PERP');
  assert.equal(dir.resolve('CL'),'WTI_USDT_PERP');
  assert.equal(dir.resolve('SOXXX'),'SOXXX_USDT_PERP');
  assert.equal(lib.fromContract(dir.resolve('LIGHTER')),'LIT');
  assert.equal(lib.fromContract(dir.resolve('SOXXX')),'SOXXX');
});
test('registered records keep internal identifiers while presenting official symbols',()=>{
  const lib=library(); lib.register('LIGHTER','LIT_USDT_PERP');lib.register('CL','WTI_USDT_PERP');
  assert.equal(lib.display('LIGHTER'),'LIT');
  assert.equal(lib.display('CL'),'WTI');
  assert.equal(lib.display('BTC'),'BTC');
  assert.equal(lib.display('LIT_USDT_PERP'),'LIT');
});

test('known TradingView legacy aliases map to verified Pionex contract symbol if directory is temporarily unavailable',()=>{const d=library().directory([]);assert.equal(d.resolve('LIGHTER'),'LIT_USDT_PERP');assert.equal(d.resolve('CL'),'WTI_USDT_PERP');});
