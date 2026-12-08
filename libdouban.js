#!/usr/bin/env node
/* 豆瓣热门片单：抓取豆瓣“热门/最新/华语/豆瓣高分”等榜单片名，本地缓存，
 * 供转存时判断「片名是否在豆瓣热门片单里」。不设评分门槛——上榜即算热门。
 * 数据源：movie.douban.com/j/search_subjects（公开接口，无需登录）。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');

const DATA_DIR = process.env.SYNC_DIR || path.join(__dirname, 'server-data');
const CACHE_FILE = path.join(DATA_DIR, 'douban-hot.json');
/* 聚合多个榜单：国内(华语/最新/治愈/动画) + 国外(欧美/日韩/经典/冷门佳片) + 综合(热门/豆瓣高分)
 * 每个 tag 抓 2 页(40 条)，去重后目标 100+ 部，国内外兼顾。 */
const TAGS = ['热门', '最新', '华语', '豆瓣高分', '欧美', '日韩', '经典', '冷门佳片', '治愈', '动画'];
const PAGE_LIMIT = 20;
const PAGES = 2;                                     // 每个 tag 抓 2 页
const CACHE_TTL = 6 * 60 * 60 * 1000;               // 缓存 6 小时

function log(level, msg) {
  const line = '[' + new Date().toLocaleString('zh-CN', { hour12: false }) + '][douban] ' + msg;
  try { fs.appendFileSync(path.join(DATA_DIR, 'douban.log'), line + '\n'); } catch (e) {}
}

function httpGet(url) {
  return new Promise(function (resolve, reject) {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://movie.douban.com/'
      },
      timeout: 12000
    }, function (res) {
      let buf = '';
      res.on('data', function (c) { buf += c; });
      res.on('end', function () { resolve({ status: res.statusCode, text: buf }); });
    });
    req.on('timeout', function () { req.destroy(); reject(new Error('豆瓣请求超时')); });
    req.on('error', reject);
  });
}

function loadCache() {
  try { return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { return null; }
}
function saveCache(data) {
  try { fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2)); } catch (e) {}
}

/* 刷新片单：抓每个 tag 若干页，聚合去重。返回 {names:[...], titles:{norm:原名}, at, count} */
async function refresh() {
  const names = [];
  const seen = {};
  for (const tag of TAGS) {
    let tagCount = 0;
    for (let pg = 0; pg < PAGES; pg++) {
      try {
        const q = encodeURIComponent(tag);
        const url = 'https://movie.douban.com/j/search_subjects?type=movie&tag=' + q + '&sort=recommend&page_limit=' + PAGE_LIMIT + '&page_start=' + (pg * PAGE_LIMIT);
        const r = await httpGet(url);
        if (r.status !== 200) { log('warn', 'tag=' + tag + ' p' + pg + ' HTTP ' + r.status); await new Promise(function (res) { setTimeout(res, 500); }); continue; }
        const j = JSON.parse(r.text);
        const subjects = (j && j.subjects) || [];
        subjects.forEach(function (s) {
          const t = String(s.title || '').trim();
          if (!t) return;
          const k = norm(t);
          if (k && !seen[k]) { seen[k] = 1; names.push({ title: t, rate: s.rate || '', id: s.id || '', tag: tag }); tagCount++; }
        });
        await new Promise(function (res) { setTimeout(res, 600); });   // 防限流
      } catch (e) { log('warn', 'tag=' + tag + ' p' + pg + ' 失败：' + e.message); }
    }
    log('info', 'tag=' + tag + ' 新增 ' + tagCount + ' 条（累计 ' + names.length + '）');
  }
  const data = { at: Date.now(), count: names.length, names: names };
  saveCache(data);
  log('info', '豆瓣热门片单已刷新：' + names.length + ' 部');
  return data;
}

function norm(s) {
  return String(s || '').replace(/[\s:：·・\-—_()（）《》\[\]【】,.!！?？' '"'']/g, '').toLowerCase();
}

/* 取片单（过期自动刷新） */
async function getList() {
  let c = loadCache();
  if (!c || !c.names || !c.names.length || (Date.now() - (c.at || 0) > CACHE_TTL)) {
    c = await refresh();
  }
  return c;
}

/* 判断片名是否在豆瓣热门片单里。
 * 匹配规则：规范化后完全相等，或一方包含另一方（片单名 vs 分享标题带年份/版本后缀）。 */
async function isHot(title) {
  const c = await getList();
  if (!c || !c.names) return { hot: false, reason: 'list-empty' };
  const nt = norm(title);
  if (!nt) return { hot: false, reason: 'empty-title' };
  for (const item of c.names) {
    const nn = norm(item.title);
    if (!nn || nn.length < 2) continue;
    if (nn === nt || nt.indexOf(nn) >= 0 || nn.indexOf(nt) >= 0) {
      return { hot: true, title: item.title, rate: item.rate, id: item.id };
    }
  }
  return { hot: false, reason: 'not-in-list' };
}

/* 同步版本：用当前缓存判断（不触发刷新），供高频文件级过滤使用 */
function isHotSync(title) {
  const c = loadCache();
  if (!c || !c.names) return false;
  const nt = norm(title);
  if (!nt) return false;
  for (const item of c.names) {
    const nn = norm(item.title);
    if (nn && nn.length >= 2 && (nn === nt || nt.indexOf(nn) >= 0 || nn.indexOf(nt) >= 0)) return true;
  }
  return false;
}

module.exports = { load: getList, refresh, isHot, isHotSync, norm, CACHE_FILE };
