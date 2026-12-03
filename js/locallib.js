/* 资源库 Web 版 —— 浏览器本地增量库
 *
 * 目的：凡是成功从站点取回的详情（磁力 + 网盘链接），都永久存一份到本机。
 *      下次再看同一部片子直接读本地，不再请求站方接口 —— 既不耗时，
 *      也不消耗站点的"浏览配额"（满额会弹图形验证）。
 *
 * 为什么不用 mag.bin：那是打包好的只读二进制，浏览器无法回写。
 *      这里用 IndexedDB 建一个同性质的增量库，容量大、读取快。
 *
 * 结构：reslib / movies
 *      { key: idcode, title, poster, savedAt, data: <归一化后的详情> }
 */
(function (global) {
  'use strict';

  var DB_NAME = 'reslib';
  var STORE = 'movies';
  var MAG = 'magnets';        // 已复制的磁力单独一张表，永久保存
  var VERSION = 2;
  var MAX_ROWS = 1500;        // 约 60–90MB，够存上千部；超出按保存时间淘汰
  var MAX_MAGNETS = 20000;    // 磁力链接很小，留足量；基本等于永久
  var dbp = null;
  var broken = false;

  /* 申请「持久化存储」：不申请的话，浏览器在磁盘紧张时可能把 IndexedDB 当缓存清掉。
     申请成功后这份库不会被自动回收，只能由用户手动清站点数据。 */
  var persistP = null;
  function ensurePersist() {
    if (persistP) return persistP;
    var st = global.navigator && global.navigator.storage;
    if (!st || typeof st.persist !== 'function') {
      persistP = Promise.resolve(false);
      return persistP;
    }
    persistP = Promise.resolve()
      .then(function () { return st.persisted ? st.persisted() : false; })
      .then(function (ok) { return ok ? true : !!st.persist(); })
      .catch(function () { return false; });
    return persistP;
  }

  function usage() {
    var st = global.navigator && global.navigator.storage;
    if (!st || typeof st.estimate !== 'function') return Promise.resolve(null);
    return st.estimate().then(function (e) {
      return { used: e.usage || 0, quota: e.quota || 0 };
    }).catch(function () { return null; });
  }

  function open() {
    if (broken) return Promise.reject(new Error('本地库不可用'));
    ensurePersist();                       // 顺手申请持久化，失败不影响使用
    if (dbp) return dbp;
    dbp = new Promise(function (resolve, reject) {
      if (!global.indexedDB) { broken = true; reject(new Error('浏览器不支持 IndexedDB')); return; }
      var req;
      try { req = global.indexedDB.open(DB_NAME, VERSION); }
      catch (e) { broken = true; reject(e); return; }

      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          var os = db.createObjectStore(STORE, { keyPath: 'key' });
          os.createIndex('savedAt', 'savedAt');
        }
        // v2：新开一张磁力表；老用户的 movies 表原样保留
        if (!db.objectStoreNames.contains(MAG)) {
          var ms = db.createObjectStore(MAG, { keyPath: 'key' });
          ms.createIndex('savedAt', 'savedAt');
          ms.createIndex('idcode', 'idcode');
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { broken = true; reject(req.error || new Error('本地库打开失败')); };
      req.onblocked = function () { /* 别的标签页占用旧版本，等它关闭即可 */ };
    });
    return dbp;
  }

  function storeOf(name, mode) {
    return open().then(function (db) {
      return db.transaction(name, mode).objectStore(name);
    });
  }

  function store(mode) { return storeOf(STORE, mode); }

  function get(key) {
    return store('readonly').then(function (os) {
      return new Promise(function (resolve, reject) {
        var r = os.get(String(key));
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { reject(r.error); };
      });
    }).catch(function () { return null; });
  }

  /* 只留业务字段，别把 __stale / __fromLocal 之类的临时标记也存进去 */
  function clean(d) {
    var c = {};
    Object.keys(d).forEach(function (k) {
      if (k.charAt(0) === '_' && k.charAt(1) === '_') return;
      c[k] = d[k];
    });
    return c;
  }

  function put(row) {
    if (!row || !row.key) return Promise.resolve(false);
    return store('readwrite').then(function (os) {
      return new Promise(function (resolve, reject) {
        var r = os.put(row);
        r.onsuccess = function () { resolve(true); };
        r.onerror = function () { reject(r.error); };
      });
    }).then(function () {
      trim();
      return true;
    }).catch(function () { return false; });
  }

  /* 存一条详情 */
  function save(idcode, d) {
    if (!idcode || !d || d.needLogin) return Promise.resolve(false);
    var hasSeed = (d.seeds || []).length;
    var hasNet = (d.netdisk || []).length;
    if (!hasSeed && !hasNet) return Promise.resolve(false);   // 没资源的空壳不值得存
    return put({
      key: String(idcode),
      title: d.title || '',
      poster: d.poster || '',
      savedAt: Date.now(),
      data: clean(d)
    });
  }

  /* 把已经解析出来的磁力写回该条详情的种子记录：
     以后从本地库打开这条详情，不用再请求站点就能直接复制。 */
  function setSeedMagnet(idcode, seedId, magnet) {
    if (!idcode || seedId == null || !magnet) return Promise.resolve(false);
    return get(idcode).then(function (row) {
      if (!row || !row.data || !row.data.seeds) return false;
      var hit = false;
      row.data.seeds.forEach(function (s) {
        if (String(s.id) === String(seedId)) { s.magnet = magnet; hit = true; }
      });
      if (!hit) return false;
      row.savedAt = Date.now();          // 视为一次更新，避免被当成最旧淘汰
      return put(row);
    }).catch(function () { return false; });
  }

  /* ---------------- 已复制磁力：独立永久表 ----------------
   * 和详情表分开存：详情被 1500 条上限淘汰，磁力也不会跟着丢。
   * 同一条种子重复复制只更新时间，不会重复占行。
   */
  function magnetKey(idcode, seedId, magnet) {
    var sid = seedId == null ? '' : String(seedId);
    if (!sid) {
      var m = /btih:([a-z0-9]+)/i.exec(magnet || '');
      sid = m ? m[1].toLowerCase() : String(magnet || '').slice(-24);
    }
    return String(idcode || '') + ':' + sid;
  }

  function magnetRow(o) {
    if (!o || !o.magnet) return null;
    var idcode = String(o.idcode || '');
    var m = /btih:([a-z0-9]+)/i.exec(o.magnet);
    return {
      key: magnetKey(idcode, o.seedId, o.magnet),
      idcode: idcode,
      seedId: o.seedId == null ? '' : String(o.seedId),
      title: o.title || '',
      seedName: o.seedName || '',
      size: o.size || '',
      quality: o.quality || '',
      magnet: o.magnet,
      hash: m ? m[1].toLowerCase() : '',
      savedAt: Number(o.savedAt) || Date.now()
    };
  }

  function saveMagnet(o) {
    var row = magnetRow(o);
    if (!row) return Promise.resolve(false);
    return storeOf(MAG, 'readwrite').then(function (os) {
      return new Promise(function (resolve, reject) {
        var r = os.put(row);
        r.onsuccess = function () { resolve(true); };
        r.onerror = function () { reject(r.error); };
      });
    }).then(function () {
      trimMagnets();
      return true;
    }).catch(function () { return false; });
  }

  /* 批量写入（云端拉下来的整批），单事务，比逐条快得多 */
  function saveMagnets(list) {
    if (!list || !list.length) return Promise.resolve(0);
    var rows = [];
    list.forEach(function (o) {
      var r = magnetRow(o);
      if (r) rows.push(r);
    });
    if (!rows.length) return Promise.resolve(0);
    return storeOf(MAG, 'readwrite').then(function (os) {
      return new Promise(function (resolve, reject) {
        var tx = os.transaction;
        rows.forEach(function (r) { os.put(r); });
        tx.oncomplete = function () { resolve(rows.length); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error); };
      });
    }).then(function (n) {
      trimMagnets();
      return n;
    }).catch(function () { return 0; });
  }

  /* 某部片已存过的磁力：{ 种子编号: magnet }，打开详情时直接补上 */
  function magnetMap(idcode) {
    if (!idcode) return Promise.resolve({});
    return storeOf(MAG, 'readonly').then(function (os) {
      return new Promise(function (resolve) {
        var out = {};
        var req = os.index('idcode').openCursor(global.IDBKeyRange.only(String(idcode)));
        req.onsuccess = function () {
          var c = req.result;
          if (!c) { resolve(out); return; }
          if (c.value.seedId) out[c.value.seedId] = c.value.magnet;
          c.continue();
        };
        req.onerror = function () { resolve(out); };
      });
    }).catch(function () { return {}; });
  }

  /* 按保存时间倒序列出，供导出/排查 */
  function listMagnets(limit) {
    return storeOf(MAG, 'readonly').then(function (os) {
      return new Promise(function (resolve) {
        var out = [];
        var max = limit || 500;
        var req = os.index('savedAt').openCursor(null, 'prev');
        req.onsuccess = function () {
          var c = req.result;
          if (!c || out.length >= max) { resolve(out); return; }
          out.push(c.value);
          c.continue();
        };
        req.onerror = function () { resolve(out); };
      });
    }).catch(function () { return []; });
  }

  function countMagnets() {
    return storeOf(MAG, 'readonly').then(function (os) {
      return new Promise(function (resolve) {
        var r = os.count();
        r.onsuccess = function () { resolve(r.result || 0); };
        r.onerror = function () { resolve(0); };
      });
    }).catch(function () { return 0; });
  }

  function delMagnet(key) {
    return storeOf(MAG, 'readwrite').then(function (os) {
      return new Promise(function (resolve) {
        var r = os.delete(String(key));
        r.onsuccess = function () { resolve(true); };
        r.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }

  /* 超过上限才按时间淘汰最旧的，正常用量永远碰不到 */
  function trimMagnets() {
    return storeOf(MAG, 'readwrite').then(function (os) {
      return new Promise(function (resolve) {
        var c = os.count();
        c.onsuccess = function () {
          var over = c.result - MAX_MAGNETS;
          if (over <= 0) { resolve(0); return; }
          var n = 0;
          var cur = os.index('savedAt').openCursor();
          cur.onsuccess = function () {
            var cursor = cur.result;
            if (cursor && n < over) { cursor.delete(); n++; cursor.continue(); }
            else resolve(n);
          };
          cur.onerror = function () { resolve(n); };
        };
        c.onerror = function () { resolve(0); };
      });
    }).catch(function () { return 0; });
  }

  function del(key) {
    return store('readwrite').then(function (os) {
      return new Promise(function (resolve) {
        var r = os.delete(String(key));
        r.onsuccess = function () { resolve(true); };
        r.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }

  function count() {
    return store('readonly').then(function (os) {
      return new Promise(function (resolve) {
        var r = os.count();
        r.onsuccess = function () { resolve(r.result || 0); };
        r.onerror = function () { resolve(0); };
      });
    }).catch(function () { return 0; });
  }

  /* 超出条数上限时，按保存时间从旧到新删 */
  function trim() {
    return store('readwrite').then(function (os) {
      return new Promise(function (resolve) {
        var c = os.count();
        c.onsuccess = function () {
          var over = c.result - MAX_ROWS;
          if (over <= 0) { resolve(0); return; }
          var n = 0;
          var cur = os.index('savedAt').openCursor();
          cur.onsuccess = function () {
            var cursor = cur.result;
            if (cursor && n < over) { cursor.delete(); n++; cursor.continue(); }
            else resolve(n);
          };
          cur.onerror = function () { resolve(n); };
        };
        c.onerror = function () { resolve(0); };
      });
    }).catch(function () { return 0; });
  }

  /* 统计：条数 + 最早/最晚保存时间 */
  function stats() {
    return count().then(function (n) {
      if (!n) return { count: 0, oldest: 0, newest: 0 };
      return store('readonly').then(function (os) {
        return new Promise(function (resolve) {
          var out = { count: n, oldest: 0, newest: 0 };
          var cur = os.index('savedAt').openCursor();
          var first = true;
          cur.onsuccess = function () {
            var c = cur.result;
            if (!c) { resolve(out); return; }
            if (first) { out.oldest = c.value.savedAt; first = false; }
            out.newest = c.value.savedAt;
            c.continue();
          };
          cur.onerror = function () { resolve(out); };
        });
      });
    }).catch(function () { return { count: 0, oldest: 0, newest: 0 }; });
  }

  function clear() {
    var wipe = function (name) {
      return storeOf(name, 'readwrite').then(function (os) {
        return new Promise(function (resolve) {
          var r = os.clear();
          r.onsuccess = function () { resolve(true); };
          r.onerror = function () { resolve(false); };
        });
      }).catch(function () { return false; });
    };
    return Promise.all([wipe(STORE), wipe(MAG)]).then(function (r) { return r[0]; });
  }

  global.LocalLib = {
    get: get, put: put, save: save, del: del, count: count,
    stats: stats, clear: clear, persist: ensurePersist, usage: usage,
    setSeedMagnet: setSeedMagnet,
    saveMagnet: saveMagnet, saveMagnets: saveMagnets,
    magnetMap: magnetMap, listMagnets: listMagnets,
    countMagnets: countMagnets, delMagnet: delMagnet,
    MAX_ROWS: MAX_ROWS, MAX_MAGNETS: MAX_MAGNETS
  };
})(window);
