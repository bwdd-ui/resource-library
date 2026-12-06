/* 统一资源总库 · 共享单例加载器
 * 三合一：115网盘链接(.d) + 磁力/ed2k(.m) + 大包(.p)
 * libyingku.js / lib115.js 共用这一份，避免92MB文件重复加载、重复构建视图。
 */
'use strict';
const fs = require('fs');
const FILE = '/workspace/resource-app-v2/server-data/资源总库.json';
let db = null, loaded = false;

function load() {
  if (loaded) return db;
  loaded = true;
  try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch (e) { db = null; }
  return db;
}

/* 构建三个查询视图（只构建一次）：
 * d: 片名 -> [{url,pin,src}]  115链接
 * p: 片名 -> [{name,pkg,url,pin,dir}]  大包
 * m: 片名 -> [{url,src}]  磁力/ed2k
 */
function views() {
  if (viewsCache) return viewsCache;
  const raw = load();
  if (!raw) return null;
  const d = {}, p = {}, m = {};
  for (const k of Object.keys(raw)) {
    const v = raw[k];
    if (v.d && v.d.length) d[k] = v.d;
    if (v.p && v.p.length) p[k] = v.p;
    if (v.m && v.m.length) m[k] = v.m;
  }
  viewsCache = { d: d, p: p, m: m, raw: raw };
  return viewsCache;
}
let viewsCache = null;

module.exports = { load: load, views: views, FILE: FILE };
