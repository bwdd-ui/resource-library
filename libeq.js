/* 算式验证码识别（服务端）v2：布局切分 + 列投影定位 + 模板匹配
 * 验证码布局固定（实测）：[十位][个位][+][个位][=]，字符高 ~23px，= 在 x≈148+
 * 流程：JPEG → 前景掩码 → 三个数字区（列投影峰定 bbox）→ 归一化 14x17 →
 *       模板匹配（GATE 数字模板 + 真图切字模板）→ 25+6 → 答案 31
 */
'use strict';

const jpeg = require('jpeg-js');
const path = require('path');

const W_IMG = 250, H_IMG = 62;
const Y0 = 8, Y1 = 58;                    // 字符纵向带

/* 数字区（x 范围按真图标定；列投影在区内自适应定位字符 bbox） */
const Z_D1 = [10, 41];
const Z_D2 = [41, 67];
const Z_D3 = [94, 140];                   // 个位数（= 区 140+ 不需要）

let TPL = null;                            // { labels:[], tpls:[Uint8Array(238)] }

function ensureTpl() {
  if (TPL) return;
  global.window = global;
  require(path.join(__dirname, 'js', 'gateocr-data.js'));
  const G = window.GATE_TPL;
  const gateBytes = Buffer.from(G.data, 'base64');
  const dim = 238;
  const labels = [], tpls = [];
  for (let t = 0; t < G.labels.length; t++) {
    const ch = G.labels[t];
    if ('0123456789'.indexOf(ch) >= 0) { labels.push(ch); tpls.push(gateBytes.slice(t * dim, (t + 1) * dim)); }
  }
  /* 真图切字模板（base64 打包在 eqtpl-data.js，由 make-eqtpl.js 生成） */
  try {
    const E = require('./js/eqtpl-data.js');
    const bytes = Buffer.from(E.data, 'base64');
    for (let t = 0; t < E.labels.length; t++) {
      labels.push(E.labels[t]);
      tpls.push(bytes.slice(t * dim, (t + 1) * dim));
    }
  } catch (e) { /* 模板文件不存在时仅用 GATE 数字 */ }
  TPL = { labels: labels, tpls: tpls };
}

function normalizeVec(a) {
  const dim = 238;
  let m = 0; for (let i = 0; i < dim; i++) m += a[i];
  m /= dim;
  let sq = 0; const v = new Float32Array(dim);
  for (let i = 0; i < dim; i++) { v[i] = a[i] - m; sq += v[i] * v[i]; }
  const n = Math.sqrt(sq) || 1e-9;
  for (let i = 0; i < dim; i++) v[i] /= n;
  return v;
}

/* 数字 0-9 归一化到 14x17：宽度按比例缩放后水平居中（保持字形比例，抗拉伸变形） */
function fitChar(bw, bh, get) {
  const out = new Uint8Array(238);
  /* 高度映射满 15 行（上下留 1 行边），宽度等比 */
  const th = 15, tw = Math.max(2, Math.min(13, Math.round(bw * th / bh)));
  const ox = Math.floor((14 - tw) / 2), oy = 1;
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const sx = Math.floor((x + 0.5) * bw / tw);
      const sy = Math.floor((y + 0.5) * bh / th);
      if (get(sx, sy)) out[(oy + y) * 14 + ox + x] = 255;
    }
  }
  return out;
}

/* 区域内列投影定位字符 bbox：选前景密度最高、宽 6~26px 的列段 */
function charBoxInZone(fg, W, zx0, zx1) {
  const col = new Array(zx1 - zx0).fill(0);
  for (let y = Y0; y < Y1; y++) for (let x = zx0; x < zx1; x++) if (fg[y * W + x]) col[x - zx0]++;
  /* 平滑 */
  const sm = col.map((v, i) => {
    let s = 0, c = 0;
    for (let d = -2; d <= 2; d++) { const j = i + d; if (j >= 0 && j < col.length) { s += col[j]; c++; } }
    return s / c;
  });
  /* 连续段（col>0.6）内挑「总前景/宽」最高的段，宽 6-26 */
  let best = null;
  let i = 0;
  while (i < sm.length) {
    if (sm[i] <= 0.6) { i++; continue; }
    let j = i;
    while (j + 1 < sm.length && sm[j + 1] > 0.6) j++;
    const w = j - i + 1;
    if (w >= 5 && w <= 28) {
      let sum = 0;
      for (let k = i; k <= j; k++) sum += col[k];
      const dens = sum / w;
      if (!best || dens > best.dens) best = { x0: i + zx0, x1: j + zx0, w: w, dens: dens };
    }
    i = j + 1;
  }
  if (!best) return null;
  /* 该列段内的 y bbox */
  let y0 = 1e9, y1 = -1;
  for (let y = Y0; y < Y1; y++) for (let x = best.x0; x <= best.x1; x++) if (fg[y * W + x]) {
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (y1 < 0) return null;
  return { x0: best.x0, w: best.w, y0: y0, h: y1 - y0 + 1 };
}

/* 识别单个数字框 */
function matchDigit(fg, W, box) {
  const get = (sx, sy) => fg[(box.y0 + sy) * W + (box.x0 + sx)] ? 255 : 0;
  const px = fitChar(box.w, box.h, get);
  const vin = normalizeVec(px);
  let bc = '?', bs = -2;
  for (let t = 0; t < TPL.labels.length; t++) {
    const s = corr(vin, TPL.normed[t]);
    if (s > bs) { bs = s; bc = TPL.labels[t]; }
  }
  return { ch: bc, score: bs, px: px };
}
function corr(v, vt) {
  let s = 0;
  for (let i = 0; i < 238; i++) s += v[i] * vt[i];
  return s;
}

/* 主入口：jpegBuffer → { digits:[d1,d2,d3], answer, conf } */
function recognizeEquation(buf) {
  ensureTpl();
  if (!TPL.normed) TPL.normed = TPL.tpls.map(normalizeVec);
  const img = jpeg.decode(Buffer.isBuffer(buf) ? buf : Buffer.from(buf), { useArrayBuffer: true });
  const W = img.width, H = img.height, d = img.data;
  const fg = new Uint8Array(W * H);
  for (let p = 0, q = 0; p < d.length; p += 4, q++) {
    const R = d[p], G = d[p + 1], B = d[p + 2];
    const g = (R * 299 + G * 587 + B * 114) / 1000;
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    if (g < 205 && (sat > 0.12 || g < 150)) fg[q] = 1;
  }
  const out = { digits: [], answer: null, conf: [] };
  const boxes = [];
  [Z_D1, Z_D2, Z_D3].forEach(z => {
    const b = charBoxInZone(fg, W, z[0], z[1]);
    boxes.push(b);
  });
  /* d2 缺失 = 个位数+个位数题（少见）：整体右移重试一次（把 d1 当十位缺省） */
  if (!boxes[1]) return Object.assign(out, { fail: 'd2 missing' });
  let ok = true;
  boxes.forEach((b, i) => {
    if (!b) { out.digits.push('?'); out.conf.push(0); ok = false; return; }
    const m = matchDigit(fg, W, b);
    out.digits.push(m.ch);
    out.conf.push(+m.score.toFixed(3));
  });
  if (!ok) return out;
  /* 布局：[两位数 d1d2] + [一位数 d3] → 答案 = (d1*10+d2) + d3 */
  const a = parseInt(out.digits[0], 10), b = parseInt(out.digits[1], 10), c = parseInt(out.digits[2], 10);
  if ([a, b, c].some(Number.isNaN)) return out;
  out.answer = String(a * 10 + b + c);
  out.text = out.digits[0] + out.digits[1] + '+' + out.digits[2] + '=';
  return out;
}

module.exports = { recognizeEquation: recognizeEquation, fitChar: fitChar, charBoxInZone: charBoxInZone };
