/* 服务端验证码识别：复用网页端 GateOCR 模板（纯本地，不发图到任何第三方）
 * GIF（站点实际格式）用 omggif 解码；PNG 走 pngjs（可选，未装则跳过）。
 */
'use strict';

global.window = global;
require('./js/gateocr-data.js');
require('./js/gateocr.js');
const GifReader = require('./vendor/omggif.js').GifReader;

window.GateOCR.load(window.GATE_TPL.data, window.GATE_TPL.labels);

let pngjs = null;
try { pngjs = require('pngjs'); } catch (e) { pngjs = null; }

function grayFromGif(buf) {
  const gr = new GifReader(buf);
  const w = gr.width, h = gr.height;
  const rgba = new Uint8ClampedArray(w * h * 4);
  gr.decodeAndBlitFrameRGBA(0, rgba);
  const g = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
    g[p] = (rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114) / 1000;
  }
  return { gray: g, w: w, h: h };
}

function grayFromPng(buf) {
  const png = pngjs.PNG.sync.read(buf);
  const w = png.width, h = png.height;
  const d = png.data;
  const g = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    g[p] = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
  }
  return { gray: g, w: w, h: h };
}

function recognize(bytes) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  let im;
  if (buf.length > 3 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) im = grayFromGif(buf);
  else if (pngjs && buf.length > 3 && buf[0] === 0x89 && buf[1] === 0x50) im = grayFromPng(buf);
  else throw new Error('不支持的验证码图片格式');
  const r = window.GateOCR.recognize(im.gray, im.w, im.h);
  return r && r.code ? r : null;
}

module.exports = { recognize: recognize };
