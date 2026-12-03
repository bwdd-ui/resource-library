/* 多设备磁力同步
 *
 * 同一个分享链接（URL 里的 sharecode）下的所有设备共用一个同步池：
 *   - 复制磁力成功后立刻上传
 *   - 打开页面、回到前台、每分钟各拉一次，写进本地永久磁力表
 * 网络失败不打扰，进队列下次补传。
 */
(function (global) {
  'use strict';

  var API = '/api/sync';
  var LAST_KEY = 'reslib.syncAt';
  var LEGACY_KEY = 'reslib.magCache';
  var LEGACY_DONE = 'reslib.syncLegacy';
  var RECON_KEY = 'reslib.syncRecon';
  var QUEUE_KEY = 'reslib.syncQueue';
  var bucket = '';
  var timer = null;
  var busy = false;
  var lastErr = '';
  var cloudTotal = -1;

  try {
    var q = new URL(global.location.href).searchParams;
    bucket = (q.get('sharecode') || q.get('sync') || '').trim();
  } catch (e) { bucket = ''; }

  function ls(k, d) {
    try { var v = global.localStorage.getItem(k); return v == null ? d : v; }
    catch (e) { return d; }
  }
  function lsSet(k, v) {
    try { global.localStorage.setItem(k, v); } catch (e) {}
  }

  function getJson(url) {
    return fetch(url, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function postJson(url, body) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin'
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function toItem(row) {
    if (!row || !row.magnet) return null;
    return {
      key: row.key,
      idcode: row.idcode || '',
      seedId: row.seedId || '',
      title: row.title || '',
      seedName: row.seedName || '',
      size: row.size || '',
      quality: row.quality || '',
      magnet: row.magnet,
      hash: row.hash || '',
      savedAt: row.savedAt || Date.now()
    };
  }

  function push(items) {
    if (!bucket || !items || !items.length) return Promise.resolve(false);
    return postJson(API + '/push', { bucket: bucket, items: items }).then(function (j) {
      lastErr = '';
      return !!(j && j.ok);
    });
  }

  function chunkPush(items) {
    var chunks = [];
    for (var i = 0; i < items.length; i += 200) chunks.push(items.slice(i, i + 200));
    var sent = 0;
    return chunks.reduce(function (p, c) {
      return p.then(function () {
        return push(c).then(function (ok) { if (ok) sent += c.length; });
      });
    }, Promise.resolve()).then(function () { return sent; });
  }

  /* 老版本只把磁力放在 localStorage 临时缓存里，永远不会上传。
   * 这里把它们搬进永久磁力表，让历史复制也能进云端。 */
  function importLegacy() {
    if (!bucket || !global.LocalLib) return Promise.resolve(0);
    if (ls(LEGACY_DONE, '') === bucket) return Promise.resolve(0);
    var raw = '';
    try { raw = global.localStorage.getItem(LEGACY_KEY) || ''; } catch (e) { raw = ''; }
    if (!raw) { lsSet(LEGACY_DONE, bucket); return Promise.resolve(0); }
    var obj = null;
    try { obj = JSON.parse(raw); } catch (e) { obj = null; }
    if (!obj) { lsSet(LEGACY_DONE, bucket); return Promise.resolve(0); }

    var keys = Object.keys(obj);
    return global.LocalLib.listMagnets(20000).then(function (rows) {
      var seen = {};
      (rows || []).forEach(function (r) { if (r.hash) seen[r.hash] = 1; });
      var batch = [];
      var now = Date.now();
      keys.forEach(function (k) {
        var m = obj[k];
        if (typeof m !== 'string' || !/^magnet:\?/i.test(m)) return;
        var h = /btih:([a-z0-9]+)/i.exec(m);
        h = h ? h[1].toLowerCase() : '';
        if (h && seen[h]) return;              // 永久表里已有，不重复搬
        if (h) seen[h] = 1;
        var sid = (k.match(/^s(\d+)_/) || [])[1] || '';
        var nm = k.replace(/^s\d+_/, '');
        batch.push({
          idcode: '', seedId: sid, title: '', seedName: nm,
          size: '', quality: '', magnet: m, savedAt: now
        });
      });
      if (!batch.length) return 0;
      return global.LocalLib.saveMagnets(batch).then(function (n) { return n; });
    }).then(function (n) {
      lsSet(LEGACY_DONE, bucket);
      return n;
    }).catch(function () { return 0; });
  }

  /* 把本地有、云端没有的磁力补传上去（换设备/之前失败漏传的都在这里补齐） */
  function reconcile() {
    if (!bucket || !global.LocalLib) return Promise.resolve(0);
    return global.LocalLib.listMagnets(20000).then(function (rows) {
      var items = (rows || []).map(toItem).filter(Boolean);
      if (!items.length) return 0;
      return getJson(API + '/pull?bucket=' + encodeURIComponent(bucket) + '&since=0')
        .then(function (j) {
          var have = {};
          ((j && j.items) || []).forEach(function (it) { if (it && it.key) have[it.key] = 1; });
          var miss = items.filter(function (it) { return !have[it.key]; });
          if (!miss.length) return 0;
          return chunkPush(miss);
        });
    }).catch(function () { return 0; });
  }

  function flushQueue() {
    var q = [];
    try { q = JSON.parse(ls(QUEUE_KEY, '[]') || '[]'); } catch (e) { q = []; }
    if (!q.length) return Promise.resolve();
    lsSet(QUEUE_KEY, '[]');
    return push(q).catch(function () {
      // 还是失败就放回去，等下一轮
      var old = [];
      try { old = JSON.parse(ls(QUEUE_KEY, '[]') || '[]'); } catch (e) {}
      lsSet(QUEUE_KEY, JSON.stringify(q.concat(old).slice(-300)));
    });
  }

  /* 拉取并写入本地库 */
  function pullOnce() {
    if (!bucket || !global.LocalLib || busy) return Promise.resolve(0);
    busy = true;
    var since = Number(ls(LAST_KEY, '0')) || 0;
    return getJson(API + '/pull?bucket=' + encodeURIComponent(bucket) + '&since=' + since)
      .then(function (j) {
        var items = (j && j.items) || [];
        var save = global.LocalLib.saveMagnets
          ? global.LocalLib.saveMagnets(items)
          : Promise.resolve(0);
        return save.then(function (n) {
          lsSet(LAST_KEY, String((j && j.now) || Date.now()));
          if (j && typeof j.total === 'number') cloudTotal = j.total;
          lastErr = '';
          if (n && global.App && global.App.applySyncedMagnets) {
            try { global.App.applySyncedMagnets(items); } catch (e) {}
          }
          return n;
        });
      })
      .catch(function (e) {
        lastErr = (e && e.message) || String(e);
        return 0;
      })
      .then(function (n) { busy = false; return n; });
  }

  /* 复制成功后调用：立即上传，失败进队列 */
  function pushItem(item) {
    if (!bucket || !item) return;
    push([item]).catch(function () {
      var old = [];
      try { old = JSON.parse(ls(QUEUE_KEY, '[]') || '[]'); } catch (e) {}
      old.push(item);
      lsSet(QUEUE_KEY, JSON.stringify(old.slice(-300)));
    });
  }

  function start() {
    if (!bucket || !global.LocalLib) return;
    importLegacy()
      .then(function () {
        // 同一页面生命周期内只做一次全量对账，避免反复拉全表
        var last = Number(ls(RECON_KEY, '0')) || 0;
        if (Date.now() - last < 120000) return 0;
        return reconcile().then(function (n) {
          lsSet(RECON_KEY, String(Date.now()));
          return n;
        });
      })
      .then(function () { return flushQueue(); })
      .then(function () { return pullOnce(); })
      .catch(function () {});
    if (timer) clearInterval(timer);
    timer = setInterval(function () {
      if (!global.document.hidden) { flushQueue(); pullOnce(); }
    }, 60000);
    global.document.addEventListener('visibilitychange', function () {
      if (!global.document.hidden) { flushQueue(); pullOnce(); }
    });
  }

  function status() {
    var pending = 0;
    try { pending = (JSON.parse(ls(QUEUE_KEY, '[]') || '[]') || []).length; } catch (e) {}
    return {
      on: !!bucket,
      lastAt: Number(ls(LAST_KEY, '0')) || 0,
      pending: pending,
      cloud: cloudTotal,
      error: lastErr
    };
  }

  global.ResSync = {
    start: start, pushItem: pushItem, pullOnce: pullOnce, status: status,
    resync: reconcile, importLegacy: importLegacy
  };
})(window);
