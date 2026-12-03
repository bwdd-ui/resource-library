/* 生成真字模板：从 6 张已知答案的验证码切出字符 → js/eqtpl-data.js
 * 标注：cap1 25+6 | cap2 14+3 | cap3 25+2 | cap4 21+8 | cap5 14+4 | cap6 25+4
 */
'use strict';
const jpeg = require('jpeg-js');
const fs = require('fs');
const eq = require('./libeq.js');

const TRUTH = {
  1: { d: ['2', '5', '6'] },
  2: { d: ['1', '4', '3'] },
  3: { d: ['2', '5', '2'] },
  4: { d: ['2', '1', '8'] },
  5: { d: ['1', '4', '4'] },
  6: { d: ['2', '5', '4'] }
};
const ZONES = [[10, 41], [41, 67], [94, 140]];
const Y0 = 8, Y1 = 58;

function fgOf(img) {
  const { width: W, height: H, data: d } = img;
  const fg = new Uint8Array(W * H);
  for (let p = 0, q = 0; p < d.length; p += 4, q++) {
    const R = d[p], G = d[p + 1], B = d[p + 2];
    const g = (R * 299 + G * 587 + B * 114) / 1000;
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    if (g < 205 && (sat > 0.12 || g < 150)) fg[q] = 1;
  }
  return fg;
}

const labels = [], dims = [];
for (let i = 1; i <= 6; i++) {
  const img = jpeg.decode(fs.readFileSync('/tmp/cap' + i + '.jpeg'), { useArrayBuffer: true });
  const W = img.width;
  const fg = fgOf(img);
  ZONES.forEach((z, zi) => {
    const box = eq.charBoxInZone(fg, W, z[0], z[1]);
    const ch = TRUTH[i].d[zi];
    if (!box) { console.log('cap' + i + ' zone' + zi + ' (' + ch + ') 切分失败'); return; }
    const get = (sx, sy) => fg[(box.y0 + sy) * W + (box.x0 + sx)] ? 255 : 0;
    const px = eq.fitChar(box.w, box.h, get);
    labels.push(ch);
    dims.push(Buffer.from(px).toString('base64'));
    console.log('cap' + i + ' zone' + zi + ': ' + ch + '  box ' + box.w + 'x' + box.h + '@' + box.x0);
  });
}
const all = Buffer.concat(dims.map(b => Buffer.from(b, 'base64'))).toString('base64');
const js = '/* 真图切字模板（数字 1/2/3/4/5/6/8），14x17 灰度 0/255，由 make-eqtpl.js 生成 */\n' +
  'module.exports = { labels: ' + JSON.stringify(labels.join('')) + ', data: ' + JSON.stringify(all) + ' };\n';
fs.writeFileSync('js/eqtpl-data.js', js);
console.log('\n模板数:', labels.length, '| 字符:', labels.join(''), '| 已写 js/eqtpl-data.js');
