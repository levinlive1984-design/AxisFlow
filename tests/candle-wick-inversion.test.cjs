const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Exercise the shipped canvas renderer directly, including negative fillRect heights.
const enginePath = process.env.ENGINE_PATH || path.join(__dirname, '..', 'vendor', 'engine.js');
const source = fs.readFileSync(enginePath, 'utf8');
const start = source.indexOf('  var Ke = class extends R {');
const end = source.indexOf('  var Ze = class extends je {', start);
assert(start >= 0 && end > start, 'Candlestick renderer not found');
const Renderer = new Function('R', 'u', 'L', source.slice(start, end) + '\nreturn Ke;')(
  class {}, x => x, () => { throw Error('Unexpected rounded-border call'); }
);

function renderWicks(bar, inverted, ratio) {
  const [open, high, low, close] = bar;
  const y = price => inverted ? 100 + (price - 100) * 2 : 100 - (price - 100) * 2;
  const point = { _t: 50, Jo: y(open), Qo: y(high), t_: y(low), i_: y(close), rh: '#123456' };
  const rects = [];
  const context = { fillRect: (x, y, width, height) => rects.push({ x, y, width, height }) };
  const renderer = new Renderer();
  renderer.Kb = 7;
  renderer.ht({ Un: [point], fl: 10, lt: { from: 0, to: 1 } });
  renderer.iS({ context, horizontalPixelRatio: ratio, verticalPixelRatio: ratio }, [point], { from: 0, to: 1 });
  const bodyTop = Math.round(Math.min(y(open), y(close)) * ratio);
  const bodyBottom = Math.round(Math.max(y(open), y(close)) * ratio);
  const highTop = Math.round(Math.min(y(high), y(low)) * ratio);
  const lowBottom = Math.round(Math.max(y(high), y(low)) * ratio);
  assert.equal(rects.length, 2);
  for (const rect of rects) {
    assert(rect.width > 0 && rect.height >= 0, JSON.stringify(rect));
    if (rect.height) assert(rect.y + rect.height <= bodyTop || rect.y > bodyBottom,
      'Wick overlaps candle body: ' + JSON.stringify({ rect, bodyTop, bodyBottom }));
  }
  assert.equal(rects[0].y, highTop);
  assert.equal(rects[0].y + rects[0].height, bodyTop);
  assert.equal(rects[1].y, bodyBottom + 1);
  assert.equal(rects[1].y + rects[1].height, lowBottom + 1);
}

const cases = [
  ['up candle', [98, 105, 95, 102]],
  ['down candle', [102, 105, 95, 98]],
  ['doji', [100, 105, 95, 100]],
  ['no upper wick', [98, 102, 95, 102]],
  ['no lower wick', [102, 105, 98, 98]],
  ['no wicks', [98, 102, 98, 102]],
  ['flat', [100, 100, 100, 100]],
];
for (const [name, bar] of cases) {
  for (const inverted of [false, true]) {
    for (const ratio of [1, 1.25, 2, 3]) {
      test(name + ' ' + (inverted ? 'inverted' : 'normal') + ' DPR ' + ratio,
        () => renderWicks(bar, inverted, ratio));
    }
  }
}
