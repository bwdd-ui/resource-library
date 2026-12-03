/* 资源库 Web 版 —— 接口结果缓存
 *
 * 目的：同一份数据不重复打站方接口。站方对详情浏览/磁力查看有配额
 *      （满一定次数要过图形验证），少发一次请求就少消耗一点。
 *
 * 策略：
 *   1. 两层：内存（本次会话，零延迟）→ localStorage（关掉页面再开还在）
 *   2. 带 TTL，过期即失效，保证内容不会太旧
 *   3. 超出条数/容量时按写入时间淘汰最旧的一半
 *   4. 额外提供 getStale：请求失败时拿过期缓存顶一下，别让页面白屏
 *
 * 缓存只存接口原始返回，和业务解析无关；登录态变化由调用方拼进 key。
 */
(function (global) {
  'use strict';

  var PREFIX = 'reslib.c.';
  var MAX_ENTRIES = 60;                 // 最多缓存 60 条（列表 + 详情）
  var MAX_BYTES = 2.6 * 1024 * 1024;    // 约 2.6MB，给 localStorage 留余量
  var mem = {};                         // 内存层
  var usable = true;                    // localStorage 是否可用

  function ls() {
    if (!usable) return null;
    try {
      var s = global.localStorage;
      s.setItem('reslib.probe', '1');
      s.removeItem('reslib.probe');
      return s;
    } catch (e) { usable = false; return null; }
  }

  function read(k) {
    if (Object.prototype.hasOwnProperty.call(mem, k)) return mem[k];
    var s = ls();
    if (!s) return null;
    var raw;
    try { raw = s.getItem(PREFIX + k); } catch (e) { return null; }
    if (!raw) return null;
    var o;
    try { o = JSON.parse(raw); } catch (e) {
      try { s.removeItem(PREFIX + k); } catch (e2) {}
      return null;
    }
    if (!o || !('v' in o)) return null;
    mem[k] = o;
    return o;
  }

  function del(k) {
    delete mem[k];
    var s = ls();
    if (s) { try { s.removeItem(PREFIX + k); } catch (e) {} }
  }

  /* 取有效缓存；过期返回 null。
   * 过期的条目**不立刻删** —— 留着给 getStale 在断网时兜底，靠 trim 慢慢淘汰。
   */
  function get(k) {
    var o = read(k);
    if (!o) return null;
    if (o.e && Date.now() > o.e) return null;
    return o.v;
  }

  /* 取缓存，不管是否过期（网络失败时兜底用） */
  function getStale(k) {
    var o = read(k);
    return o ? o.v : null;
  }

  function listKeys() {
    var s = ls();
    if (!s) return [];
    var out = [];
    try {
      for (var i = 0; i < s.length; i++) {
        var k = s.key(i);
        if (k && k.indexOf(PREFIX) === 0) out.push(k.slice(PREFIX.length));
      }
    } catch (e) {}
    return out;
  }

  /* 按写入时间从旧到新淘汰，keepRatio 为保留比例 */
  function dropOldest(keepRatio) {
    var rows = listKeys().map(function (k) {
      var o = read(k);
      return { k: k, t: (o && o.t) || 0 };
    }).sort(function (a, b) { return a.t - b.t; });

    var keep = Math.max(4, Math.floor(rows.length * (keepRatio == null ? 0.5 : keepRatio)));
    rows.slice(0, Math.max(0, rows.length - keep)).forEach(function (r) { del(r.k); });
  }

  /* 条数或体积任一超限就清一批 */
  function trim() {
    if (listKeys().length > MAX_ENTRIES) dropOldest(0.5);
    if (info().bytes > MAX_BYTES) dropOldest(0.4);
  }

  function set(k, v, ttl) {
    var o = { v: v, t: Date.now(), e: ttl ? Date.now() + ttl : 0 };
    mem[k] = o;
    var s = ls();
    if (!s) return;
    var raw;
    try { raw = JSON.stringify(o); } catch (e) { return; }
    try {
      s.setItem(PREFIX + k, raw);
    } catch (e) {
      dropOldest(0.4);                              // 空间不够先清一批再试
      try { s.setItem(PREFIX + k, raw); } catch (e2) { delete mem[k]; }
    }
    trim();
  }

  function clear() {
    mem = {};
    listKeys().forEach(function (k) {
      var s = ls();
      if (s) { try { s.removeItem(PREFIX + k); } catch (e) {} }
    });
  }

  function info() {
    var ks = listKeys();
    var bytes = 0;
    ks.forEach(function (k) {
      var o = read(k);
      try { bytes += JSON.stringify(o).length; } catch (e) {}
    });
    return { entries: ks.length, bytes: bytes, at: Date.now() };
  }

  global.ResCache = { get: get, getStale: getStale, set: set, del: del, clear: clear, info: info };
})(window);
