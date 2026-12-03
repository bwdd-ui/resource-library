/*!
 * 验证码识别 —— 纯前端模板匹配
 * 流程：灰度 -> 逐位对齐（质心平移 + 双线性重采样）-> 归一化相关 -> 易混字符二次判别
 * 无网络请求、无第三方依赖、不发图片到任何服务器
 */
(function (global) {
  'use strict';

  var WIN_W = 14;
  var WIN_H = 17;
  var POS = [18, 76, 134, 192, 250];   // 5 个字符的固定横坐标
  var BIG_Y0 = 18, BIG_Y1 = 52;        // 对齐用的大窗口
  var BIG_DX0 = -8, BIG_DX1 = 16;
  var TARGET_Y = 15.0, TARGET_X = 9.0; // 大窗口内的目标质心
  var CY = WIN_H / 2, CX = WIN_W / 2;

  // 易混字符：键为 [高 ratio 字符, 低 ratio 字符]，值为分界
  var CONFUSE = [
    { hi: 'M', lo: 'W', th: 0.364 },
    { hi: 'Y', lo: 'V', th: 0.296 }
  ];

  var TPL = null;
  var LABELS = '';
  var N = 0;

  /* ---------------- 模板加载 ---------------- */

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var n = bin.length;
    var out = new Uint8Array(n);
    for (var i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function buildTemplates(dataB64, labels) {
    var bytes = b64ToBytes(dataB64);
    var dim = WIN_W * WIN_H;
    var count = labels.length;
    var arr = new Float32Array(count * dim);
    for (var t = 0; t < count; t++) {
      var v = new Float32Array(dim);
      var sum = 0;
      for (var i = 0; i < dim; i++) {
        var g = bytes[t * dim + i] / 255;
        v[i] = g;
        sum += g;
      }
      var mean = sum / dim;
      var sq = 0;
      for (var j = 0; j < dim; j++) { v[j] -= mean; sq += v[j] * v[j]; }
      var nrm = Math.sqrt(sq) || 1e-9;
      for (var k = 0; k < dim; k++) arr[t * dim + k] = v[k] / nrm;
    }
    TPL = arr;
    LABELS = labels;
    N = count;
  }

  /* ---------------- 图像处理 ---------------- */

  /* 双线性采样 */
  function sample(g, w, h, fx, fy) {
    if (fx < 0) fx = 0; if (fy < 0) fy = 0;
    if (fx > w - 1) fx = w - 1; if (fy > h - 1) fy = h - 1;
    var x0 = Math.floor(fx), y0 = Math.floor(fy);
    var x1 = x0 + 1 < w ? x0 + 1 : x0;
    var y1 = y0 + 1 < h ? y0 + 1 : y0;
    var tx = fx - x0, ty = fy - y0;
    var a = g[y0 * w + x0], b = g[y0 * w + x1];
    var c = g[y1 * w + x0], d = g[y1 * w + x1];
    return a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty;
  }

  /* 中间列（x=4..9）上半能量占比 —— 区分 M/W 与 Y/V */
  function ratioFeature(patch) {
    var top = 0, bot = 0;
    for (var y = 0; y < WIN_H; y++) {
      for (var x = 4; x < 10; x++) {
        var val = patch[y * WIN_W + x];
        if (val > 0) { if (y < 8) top += val; else if (y > 8) bot += val; }
      }
    }
    return top / (top + bot + 1e-9);
  }

  /* 取一位字符：对齐 + 归一化，返回 {v, ratio} */
  function extract(gray, gw, gh, cx0) {
    var bw = BIG_DX1 - BIG_DX0;
    var bh = BIG_Y1 - BIG_Y0;
    var big = new Float32Array(bw * bh);
    var lo = 255, hi = 0;
    var x, y;
    for (y = 0; y < bh; y++) {
      for (x = 0; x < bw; x++) {
        var gx = cx0 + BIG_DX0 + x;
        var gy = BIG_Y0 + y;
        var val = (gx >= 0 && gx < gw && gy >= 0 && gy < gh) ? gray[gy * gw + gx] : 0;
        big[y * bw + x] = val;
        if (val < lo) lo = val;
        if (val > hi) hi = val;
      }
    }
    if (hi - lo < 20) return null;

    var span = hi - lo;
    var wsum = 0, wy = 0, wx = 0;
    var norm = new Float32Array(bw * bh);
    for (y = 0; y < bh; y++) {
      for (x = 0; x < bw; x++) {
        var g = (big[y * bw + x] - lo) / span;
        norm[y * bw + x] = g;
        var wt = g - 0.45;
        if (wt > 0) { wsum += wt; wy += wt * y; wx += wt * x; }
      }
    }
    if (wsum <= 0) return null;

    var dy = TARGET_Y - wy / wsum;
    var dx = TARGET_X - wx / wsum;

    var patch = new Float32Array(WIN_W * WIN_H);
    // 用 floor 而非 round：与 Python 端保持完全一致（6.5 这种边界值上 round 的结果不同）
    var y0 = Math.floor(TARGET_Y - CY);
    var x0 = Math.floor(TARGET_X - CX);
    for (y = 0; y < WIN_H; y++) {
      for (x = 0; x < WIN_W; x++) {
        patch[y * WIN_W + x] = sample(norm, bw, bh, x0 + x - dx, y0 + y - dy);
      }
    }

    // 结构特征必须在减均值之前算（依赖真实灰度）
    var rf = ratioFeature(patch);

    // 归一化
    var s = 0;
    for (var i = 0; i < patch.length; i++) s += patch[i];
    var mean = s / patch.length;
    var sq = 0;
    for (var j = 0; j < patch.length; j++) { patch[j] -= mean; sq += patch[j] * patch[j]; }
    var nrm = Math.sqrt(sq) || 1e-9;
    var vec = new Float32Array(patch.length);
    for (var k = 0; k < patch.length; k++) vec[k] = patch[k] / nrm;

    return { v: vec, ratio: rf };
  }

  /* ---------------- 识别 ---------------- */

  function recognize(gray, gw, gh) {
    if (!TPL) throw new Error('模板未加载');
    var dim = WIN_W * WIN_H;
    var out = [];
    var detail = [];

    for (var p = 0; p < POS.length; p++) {
      var item = extract(gray, gw, gh, POS[p]);
      if (!item) { out.push('?'); detail.push(null); continue; }

      var best = -2, second = -2, bi = 0, si = 0;
      for (var t = 0; t < N; t++) {
        var dot = 0, off = t * dim;
        for (var i = 0; i < dim; i++) dot += TPL[off + i] * item.v[i];
        if (dot > best) { second = best; si = bi; best = dot; bi = t; }
        else if (dot > second) { second = dot; si = t; }
      }

      var c1 = LABELS.charAt(bi), c2 = LABELS.charAt(si);
      var pick = c1;
      for (var q = 0; q < CONFUSE.length; q++) {
        var cf = CONFUSE[q];
        if ((c1 === cf.hi && c2 === cf.lo) || (c1 === cf.lo && c2 === cf.hi)) {
          pick = item.ratio > cf.th ? cf.hi : cf.lo;
          break;
        }
      }
      out.push(pick);
      detail.push({ c1: c1, c2: c2, s1: best, s2: second, ratio: item.ratio, pick: pick });
    }

    return { code: out.join(''), detail: detail };
  }

  /* 从 Image / Canvas / dataURL 取灰度 */
  function grayFromImage(img, w, h) {
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    var d = ctx.getImageData(0, 0, w, h).data;
    var g = new Uint8Array(w * h);
    for (var i = 0, p = 0; i < d.length; i += 4, p++) {
      g[p] = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    }
    return g;
  }

  function recognizeImage(img) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    return recognize(grayFromImage(img, w, h), w, h);
  }

  global.GateOCR = {
    load: buildTemplates,
    ready: function () { return !!TPL; },
    recognize: recognize,
    recognizeImage: recognizeImage,
    grayFromImage: grayFromImage
  };
})(window);
