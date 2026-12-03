/* 磁力链接生成器
 * 站方接口只下发 .torrent 文件（/prod/api/v1/down?lx=1），不直接给 magnet。
 * 这里在前端完成：下载种子 → bencode 解析 → 取 info 段原始字节 → SHA-1 → 拼 magnet。
 * info 段必须是原始字节，不能重新序列化，否则 hash 会变，所以解析时记录区间而不是重建。
 */
(function (global) {
  'use strict';

  var CACHE_KEY = 'reslib.magCache';
  var CACHE_MAX = 400;
  var cache = {};      // key: seed id → magnet
  var pending = {};    // key → Promise，避免连点重复下载

  /* ---------- 缓存 ---------- */
  function loadCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (raw) cache = JSON.parse(raw) || {};
    } catch (e) { cache = {}; }
  }
  function saveCache() {
    try {
      var keys = Object.keys(cache);
      if (keys.length > CACHE_MAX) {
        // 超量时丢掉最早的一半
        var keep = {};
        keys.slice(-CACHE_MAX).forEach(function (k) { keep[k] = cache[k]; });
        cache = keep;
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (e) {}
  }
  function cacheKey(seed) {
    return 's' + (seed.id || '') + '_' + (seed.name || '').slice(0, 20);
  }

  /* ---------- 字节工具 ---------- */
  function ascii(u8, s, e) {
    var out = '';
    for (var i = s; i < e; i++) out += String.fromCharCode(u8[i]);
    return out;
  }
  function utf8(u8, s, e) {
    if (global.TextDecoder) {
      try { return new TextDecoder('utf-8').decode(u8.subarray(s, e)); } catch (err) {}
    }
    return ascii(u8, s, e);
  }

  /* ---------- bencode 解析 ----------
   * 返回 { v: 值, next: 结束位置 }，dict 额外带 spans 记录每个值的原始字节区间
   */
  function decode(u8, pos) {
    var c = u8[pos];
    // 整数 i...e
    if (c === 0x69) {
      var e = pos + 1;
      while (e < u8.length && u8[e] !== 0x65) e++;
      return { v: Number(ascii(u8, pos + 1, e)), next: e + 1 };
    }
    // 列表 l...e
    if (c === 0x6c) {
      var i = pos + 1, arr = [];
      while (i < u8.length && u8[i] !== 0x65) {
        var r = decode(u8, i);
        arr.push(r.v);
        i = r.next;
      }
      return { v: arr, next: i + 1 };
    }
    // 字典 d...e
    if (c === 0x64) {
      var j = pos + 1, obj = {}, spans = {};
      while (j < u8.length && u8[j] !== 0x65) {
        var kr = decode(u8, j);            // key 一定是字符串
        var k = kr.v;
        var vr = decode(u8, kr.next);
        obj[k] = vr.v;
        spans[k] = { start: kr.next, end: vr.next };
        j = vr.next;
      }
      return { v: obj, spans: spans, next: j + 1 };
    }
    // 字符串 <长度>:<字节>
    var colon = pos;
    while (colon < u8.length && u8[colon] !== 0x3a) colon++;
    var len = 0;
    for (var p = pos; p < colon; p++) len = len * 10 + (u8[p] - 48);
    var start = colon + 1;
    return { v: utf8(u8, start, start + len), next: start + len };
  }

  /* ---------- SHA-1（纯 JS，不依赖 crypto.subtle，file:// 下也能用） ---------- */
  function sha1Hex(bytes) {
    var ml = bytes.length * 8;
    var total = ((bytes.length + 8) >> 6 << 6) + 64;
    var buf = new Uint8Array(total);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    var dv = new DataView(buf.buffer);
    dv.setUint32(total - 4, ml >>> 0, false);
    dv.setUint32(total - 8, Math.floor(ml / 4294967296) >>> 0, false);

    var h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0;
    var w = new Int32Array(80);

    for (var off = 0; off < total; off += 64) {
      var t;
      for (t = 0; t < 16; t++) w[t] = dv.getInt32(off + t * 4, false);
      for (t = 16; t < 80; t++) {
        var n = w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16];
        w[t] = (n << 1) | (n >>> 31);
      }
      var a = h0, b = h1, c = h2, d = h3, e = h4;
      for (t = 0; t < 80; t++) {
        var f, k;
        if (t < 20) { f = (b & c) | (~b & d); k = 0x5A827999; }
        else if (t < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; }
        else if (t < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; }
        else { f = b ^ c ^ d; k = 0xCA62C1D6; }
        var tmp = (((a << 5) | (a >>> 27)) + f + e + k + w[t]) | 0;
        e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = tmp;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0;
      h3 = (h3 + d) | 0; h4 = (h4 + e) | 0;
    }
    return [h0, h1, h2, h3, h4].map(function (x) {
      return ('00000000' + (x >>> 0).toString(16)).slice(-8);
    }).join('');
  }

  /* ---------- tracker 收集 ---------- */
  function collectTrackers(meta) {
    var out = [];
    var push = function (t) {
      if (typeof t === 'string' && t && out.indexOf(t) < 0) out.push(t);
    };
    push(meta.announce);
    var list = meta['announce-list'];
    if (Array.isArray(list)) {
      list.forEach(function (tier) {
        if (Array.isArray(tier)) tier.forEach(push);
        else push(tier);
      });
    }
    return out.slice(0, 8);
  }

  /* ---------- 主流程 ---------- */
  function magnetFromTorrent(buffer, fallbackName) {
    var u8 = new Uint8Array(buffer);
    if (!u8.length || u8[0] !== 0x64) throw new Error('种子文件不是 bencode 格式（链接可能已过期）');
    var root = decode(u8, 0);
    var span = root.spans && root.spans.info;
    if (!span) throw new Error('种子文件里没有 info 段');
    var infoBytes = u8.subarray(span.start, span.end);
    var hash = sha1Hex(infoBytes);

    var meta = root.v || {};
    var info = meta.info || {};
    // 优先用接口给的片名：种子里的 name 常带回站推广前缀
    var name = fallbackName || info.name || '';
    var parts = ['magnet:?xt=urn:btih:' + hash];
    if (name) parts.push('dn=' + encodeURIComponent(name));
    collectTrackers(meta).forEach(function (tr) {
      parts.push('tr=' + encodeURIComponent(tr));
    });
    return { magnet: parts.join('&'), hash: hash, name: name };
  }

  function fetchMagnet(url, seed) {
    var key = cacheKey(seed);
    if (cache[key]) return Promise.resolve(cache[key]);
    if (pending[key]) return pending[key];

    pending[key] = fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (res) {
        if (!res.ok) throw new Error('种子下载失败（HTTP ' + res.status + '）');
        return res.arrayBuffer();
      })
      .then(function (buf) {
        var r = magnetFromTorrent(buf, seed.name);
        cache[key] = r.magnet;
        saveCache();
        delete pending[key];
        return r.magnet;
      })
      .catch(function (err) {
        delete pending[key];
        throw err;
      });
    return pending[key];
  }

  /* 补上 dn 便于下载器显示片名（站方返回的 zlink 只有 hash） */
  function withName(link, name) {
    if (!link) return '';
    if (/[?&]dn=/i.test(link) || !name) return link;
    return link + (link.indexOf('?') >= 0 ? '&' : '?') + 'dn=' + encodeURIComponent(name);
  }

  /* 站点官方磁力接口 recordMagnetView：一次 GET 直接给 zlink，不用下种子 */
  function fromApi(seed) {
    if (!window.API || typeof API.magnetLink !== 'function' || !seed.id) {
      return Promise.resolve('');
    }
    return API.magnetLink(seed.id).then(function (link) {
      return link ? withName(link, seed.name) : '';
    }, function (err) {
      // 风控拦截交给上层弹验证，其余错误静默回退到种子解析
      if (err && err.needVerify) throw err;
      return '';
    });
  }

  /* 拿磁力：本地库→缓存→站点官方磁力接口→下载 .torrent 现场解析 */
  function get(seed, base) {
    if (!seed) return Promise.reject(new Error('没有种子信息'));
    if (seed.local) {
      return seed.link ? Promise.resolve(seed.link) : Promise.reject(new Error('这条没有磁力链接'));
    }
    var key = cacheKey(seed);
    if (cache[key]) return Promise.resolve(cache[key]);

    var remember = function (m) {
      if (m) { cache[key] = m; saveCache(); }
      return m;
    };

    return fromApi(seed).then(function (official) {
      if (official) return remember(official);
      if (!seed.down) throw new Error('这条没有下载地址，可能需登录或 VIP');
      var url = /^https?:/i.test(seed.down) ? seed.down : (base || '') + seed.down;
      return fetchMagnet(url, seed).then(remember);
    });
  }

  function cached(seed) {
    return cache[cacheKey(seed)] || '';
  }

  loadCache();

  global.Magnet = { get: get, cached: cached, fromTorrent: magnetFromTorrent };
})(window);
