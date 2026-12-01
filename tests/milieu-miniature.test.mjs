import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('La moitié : extrémités, milieu et graduations de la miniature concordent', () => {
  const svg = readFileSync(new URL('../assets/miniatures/milieu-segment.svg', import.meta.url), 'utf8');
  const cx = id => Number(svg.match(new RegExp('id="'+id+'" cx="(\\d+)"'))[1]);
  const a = cx('endpoint-a'), b = cx('endpoint-b'), m = cx('midpoint');
  const ticks = [...svg.match(/id="graduations"[^>]*>([\s\S]*?)<\/g>/)[1].matchAll(/M(\d+) 116v(\d+)/g)].map(t => [Number(t[1]), Number(t[2])]);
  assert.equal(ticks.length, 81);
  const zero = ticks[0][0], mm = ticks[1][0] - zero;
  assert.ok(mm > 0);
  ticks.forEach(([x, h], i) => {
    assert.equal(x, zero + i * mm);
    assert.equal(h, i % 10 === 0 ? 17 : i % 5 === 0 ? 12 : 7);
  });
  assert.equal(a, zero);
  assert.equal(b, ticks[76][0]);
  assert.equal(m, ticks[38][0]);
  assert.equal(m-a, b-m);
  assert.match(svg, new RegExp('id="segment" d="M'+a+' 96H'+b+'"'));
  assert.match(svg, new RegExp('id="reading-midpoint" d="M'+m+' 116v14"'));
  assert.match(svg, new RegExp('id="reading-endpoint" d="M'+b+' 116v14"'));
  assert.match(svg, /3,8 cm<\/text>/);
  assert.match(svg, /7,6<\/text>/);
});
