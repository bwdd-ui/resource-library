/* 本地资源库：加载 mag.bin（40万条磁力/ED2K/115 索引），提供按片名检索 */
(function (global) {
  'use strict';
  const DB_URL = 'data/mag.bin';
  const VER_URL = 'data/ver.txt';
  const CACHE_NAME = 'reslib-mag';
  const LT_BT = 0, LT_ED2K = 1, LT_115 = 2, LT_URL = 3;
  const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));

  const DB = {
    ready: false, n: 0, titles: '', lower: '', offs: null, u8: null, dv: null,
    hashOff: 0, szOff: 0, ltOff: 0, links: '', linkMap: null, sizeTexts: null,
    stOff: 0, stLen: 0, err: ''
  };

  function hashOf(i) {
    let s = '';
    const o = DB.hashOff + i * 20;
    for (let k = 0; k < 20; k++) s += HEX[DB.u8[o + k]];
    return s;
  }
  function ltOf(i) { return DB.u8[DB.ltOff + i]; }

  function buildLinkMap(links, n, ltAt) {
    let any = false;
    for (let i = 0; i < n; i++) { if (ltAt(i) !== LT_BT) { any = true; break; } }
    if (!any) return null;
    const map = new Map();
    let pos = 0;
    for (let i = 0; i < n; i++) {
      let end = links.indexOf('\n', pos);
      if (end < 0) end = links.length;
      if (ltAt(i) !== LT_BT) map.set(i, links.slice(pos, end));
      pos = end + 1;
    }
    return map;
  }

  function parseDb(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    if (u8[0] !== 77 || u8[1] !== 71 || u8[2] !== 68 || u8[3] !== 66) throw new Error('数据格式不正确');
    const ver = dv.getUint16(4, true);
    if (ver !== 4 && ver !== 5) throw new Error('数据版本不兼容');
    const n = dv.getUint32(6, true), tlen = dv.getUint32(10, true);
    let p = 14;
    const titlesBytes = u8.subarray(p, p + tlen);
    p += tlen; p += (4 - (p % 4)) % 4;
    const hashOff = p, szOff = hashOff + n * 20, ltOff = szOff + n * 2;
    if (ltOff + n + 4 > u8.length) throw new Error('数据长度校验失败');
    const llen = dv.getUint32(ltOff + n, true), linksOff = ltOff + n + 4;
    let stOff = 0, stLen = 0, sizeTexts = null;
    if (ver >= 5 && linksOff + llen + 4 <= u8.length) {
      stOff = linksOff + llen;
      stLen = dv.getUint32(stOff, true);
      if (stOff + 4 + stLen <= u8.length) {
        sizeTexts = new TextDecoder().decode(u8.subarray(stOff + 4, stOff + 4 + stLen)).split('\n');
        while (sizeTexts.length < n) sizeTexts.push('');
        sizeTexts.length = n;
      }
    }
    Object.assign(DB, { u8, dv, n, hashOff, szOff, ltOff, links: '', linkMap: null,
      sizeTexts, stOff, stLen });
    const dec = new TextDecoder();
    DB.titles = dec.decode(titlesBytes);
    DB.lower = DB.titles.toLowerCase();
    const offs = new Uint32Array(n + 1);
    let pos = 0;
    for (let i = 0; i < n; i++) {
      offs[i] = pos;
      const nl = DB.titles.indexOf('\n', pos);
      pos = nl < 0 ? DB.titles.length : nl + 1;
    }
    offs[n] = DB.titles.length + 1;
    DB.offs = offs;
    if (llen > 0) {
      DB.links = dec.decode(u8.subarray(linksOff, linksOff + llen));
      DB.linkMap = buildLinkMap(DB.links, n, (i) => u8[ltOff + i]);
    }
  }

  async function gunzip(blob) {
    if (typeof DecompressionStream === 'undefined') throw new Error('浏览器不支持解压，请用新版 Chrome/Edge');
    const stream = blob.stream().pipeThrough(new DecompressionStream('gzip'));
    const reader = stream.getReader(), chunks = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); total += value.length;
    }
    const out = new Uint8Array(total);
    let o = 0;
    for (const c of chunks) { out.set(c, o); o += c.length; }
    return out.buffer;
  }

  /* ---------------- 本地库文件的缓存 ----------------
   * mag.bin 有 15MB，之前为了防旧数据每次刷新都强制重下，很费流量也很慢。
   * 现在按 ver.txt 里的版本号走 Cache Storage：
   *   第一次下载后存本地，之后直接读本地；版本号变了才重新下载并清理旧文件。
   */
  function cacheStore() {
    try { return typeof caches !== 'undefined' ? caches : null; } catch (e) { return null; }
  }

  async function dbVersion() {
    try {
      const r = await fetch(VER_URL, { cache: 'no-store' });
      if (r.ok) {
        const t = (await r.text()).trim();
        if (/^\d+$/.test(t)) return t;
      }
    } catch (e) {}
    return '5';
  }

  async function fetchDb(ver) {
    let url = DB_URL + '?v=' + encodeURIComponent(ver);
    // Cache Storage 用绝对 URL 匹配最稳（部分浏览器不接受相对路径）
    try { url = new URL(url, location.href).href; } catch (e) {}
    const cs = cacheStore();
    if (!cs) {
      const r0 = await fetch(url);
      if (!r0.ok) throw new Error('数据库请求失败 HTTP ' + r0.status);
      return r0.blob();
    }

    let store = null;
    try { store = await cs.open(CACHE_NAME); } catch (e) { store = null; }

    if (store) {
      try {
        const hit = await store.match(url);
        if (hit) return hit.blob();
      } catch (e) {}
    }

    const res = await fetch(url);
    if (!res.ok) throw new Error('数据库请求失败 HTTP ' + res.status);
    const blob = await res.blob();

    if (store) {
      try {
        await store.put(url, new Response(blob, {
          headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(blob.size) }
        }));
        // 清掉同目录下的旧版本，避免一直占着空间
        const keys = await store.keys();
        await Promise.all(keys
          .filter(function (req) { return req.url.indexOf(DB_URL) >= 0 && req.url !== url; })
          .map(function (req) { return store.delete(req); }));
      } catch (e) {}
    }
    return blob;
  }

  async function load(onProgress) {
    const ver = await dbVersion();
    const blob = await fetchDb(ver);
    const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    const isGzip = head[0] === 0x1f && head[1] === 0x8b;
    const buf = isGzip ? await gunzip(blob) : await blob.arrayBuffer();
    if (onProgress) onProgress(0.8);
    parseDb(buf);
    DB.ready = true;
    return DB.n;
  }

  /* ---------------- 附加条目 ----------------
   * 云端同步/本机复制的磁力不写进只读的 mag.bin，而是挂在这层。
   * 检索时和原库一起按片名匹配，详情页就能像本地资源一样直接复制。
   */
  const EXTRA = [];
  const EXTRA_HASH = new Set();

  function addExtra(list) {
    let n = 0;
    (list || []).forEach(function (r) {
      if (!r) return;
      const link = r.link || r.magnet || '';
      if (!link) return;
      let h = String(r.hash || '').toLowerCase();
      if (!h) {
        const m = /btih:([a-z0-9]+)/i.exec(link);
        h = m ? m[1].toLowerCase() : '';
      }
      if (h && EXTRA_HASH.has(h)) return;
      const title = r.title || '';
      const name = r.seedName || r.name || title;
      if (!title && !name) return;
      if (h) EXTRA_HASH.add(h);
      EXTRA.push({
        i: -1 - EXTRA.length,
        name: name,
        size: r.size || '',
        link: link,
        hash: h,
        typeName: r.typeName || '磁力',
        extra: true,
        match: (title + ' ' + name).toLowerCase()
      });
      n++;
    });
    return n;
  }

  /* 按片名检索：返回匹配的资源记录数组 */
  function search(title, limit) {
    limit = limit || 500;
    if (!title) return [];
    // 提取中文/英文主关键词
    const key = String(title).replace(/[（(].*?[)）]/g, '').trim().toLowerCase();
    const terms = key.split(/[\s\/:：·,，\-]+/).filter(t => t && t.length >= 2).slice(0, 3);
    if (!terms.length) return [];

    // 附加条目（云端/本机已存磁力）先匹配，片名或种子名命中都算
    const extra = [];
    for (let i = 0; i < EXTRA.length && extra.length < limit; i++) {
      const e = EXTRA[i];
      for (let k = 0; k < terms.length; k++) {
        if (e.match.indexOf(terms[k]) >= 0) { extra.push(e); break; }
      }
    }

    if (!DB.ready) return extra;

    const hits = [];
    const seen = new Set();
    for (const term of terms) {
      let from = 0, iter = 0;
      for (;;) {
        const pos = DB.lower.indexOf(term, from);
        if (pos < 0) break;
        // 找到该位置对应的记录索引
        let lo = 0, hi = DB.n - 1, idx = -1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (DB.offs[mid] <= pos) idx = mid, lo = mid + 1;
          else hi = mid - 1;
        }
        if (idx >= 0 && !seen.has(idx)) {
          seen.add(idx);
          hits.push(idx);
        }
        from = pos + 1;
        if (++iter > 200000 || hits.length >= limit * 3) break;
      }
      if (hits.length >= limit * 3) break;
    }
    // 优先包含完整片名的记录
    hits.sort((a, b) => {
      const ta = DB.titles.slice(DB.offs[a], DB.offs[a + 1] - 1).toLowerCase();
      const tb = DB.titles.slice(DB.offs[b], DB.offs[b + 1] - 1).toLowerCase();
      const sa = ta.indexOf(key) >= 0 ? 0 : 1;
      const sb = tb.indexOf(key) >= 0 ? 0 : 1;
      return sa - sb;
    });
    const room = Math.max(0, limit - extra.length);
    return hits.slice(0, room).map(i => record(i)).concat(extra);
  }

  /* 取单条记录详情 */
  function record(i) {
    const name = DB.titles.slice(DB.offs[i], DB.offs[i + 1] - 1);
    const lt = ltOf(i);
    let hash = '';
    if (lt === LT_BT) hash = hashOf(i);
    else if (lt === LT_ED2K) hash = hashOf(i).slice(0, 32);
    let link = '';
    if (lt === LT_BT) {
      link = 'magnet:?xt=urn:btih:' + hash;
    } else if (DB.linkMap) {
      link = DB.linkMap.get(i) || '';
    }
    const szByte = DB.u8[DB.szOff + i * 2] | (DB.u8[DB.szOff + i * 2 + 1] << 8);
    let size = '';
    if (DB.sizeTexts && DB.sizeTexts[i]) size = DB.sizeTexts[i];
    else if (szByte === 0xffff) size = '未知';
    else if (szByte === 0xfffe) size = '6.5TB+';
    else if (szByte > 0) size = (szByte / 10).toFixed(2) + ' GB';
    const typeName = ['磁力', 'ED2K', '115', '链接'][lt] || '链接';
    return { i, name, hash, link, size, sizeByte: szByte, lt, typeName };
  }

  global.LocalDB = {
    load, search, record, addExtra, DB,
    get extraCount() { return EXTRA.length; },
    get ready() { return DB.ready; },
    get n() { return DB.n; }
  };
})(window);
