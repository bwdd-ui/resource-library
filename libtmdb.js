/* TMDB 辅助判定模块
 *
 * 作用：用 TMDB 的确切首播年份，辅助 115 分享转存的「内容年份」判定，
 * 修正「文件名年份缺失/被压制组乱标」的情况，让刮削软件拿到更新更准的资源。
 *
 * 设计原则（重要）：
 * 1. 只做辅助，不做唯一判据——TMDB 对多季作品返回首季年份（如喜人奇妙夜=2024），
 *    与「第2季 2025」不符，所以带续作标记的分享不采信 TMDB 年份。
 * 2. 失败即放行——网络超时、查不到、无 Key，一律返回 null，绝不因 TMDB 故障误杀资源。
 * 3. 强缓存——片名→年份落盘缓存，避免重复查询浪费额度、拖慢转存。
 * 4. 凭据只在 server-data/tmdb.json，不进任何分发包。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');
const { execFile } = require('child_process');
/* 走本机代理（NAS 直连 api.themoviedb.org 被墙；cfg.proxy 例如 http://127.0.0.1:7897） */
function curlGetJson(url, headers) {
  return new Promise(function (resolve, reject) {
    const args = ['-sS', '--max-time', String(Math.max(1, Math.round(TIMEOUT_MS / 1000)))];
    if (cfg && cfg.proxy) args.push('--proxy', cfg.proxy);
    Object.keys(headers || {}).forEach(function (k) { args.push('-H', k + ': ' + headers[k]); });
    args.push('-w', '\\n%{http_code}', url);
    execFile('curl', args, { maxBuffer: 4 * 1024 * 1024 }, function (err, stdout) {
      if (err) return reject(new Error('curl ' + String(err.message || '').slice(0, 100)));
      const i = stdout.lastIndexOf('\n');
      const code = stdout.slice(i + 1).trim();
      const body = stdout.slice(0, i);
      if (code !== '200') return reject(new Error('HTTP ' + code));
      try { resolve(JSON.parse(body)); } catch (e) { reject(new Error('JSON 解析失败')); }
    });
  });
}

const DATA_DIR = process.env.SYNC_DIR || path.join(__dirname, 'server-data');
const CFG_FILE = path.join(DATA_DIR, 'tmdb.json');
const CACHE_FILE = path.join(DATA_DIR, 'tmdb-cache.json');
const API = 'https://api.themoviedb.org/3';
const TIMEOUT_MS = 5000;          // 单次查询超时：转存链路不能久等
const CACHE_MAX = 800;            // 缓存上限
const CACHE_TTL = 180 * 86400000; // 180 天：首播年份几乎不变

let cfg = null;
let cache = null;
let cacheDirty = false;

function load() {
  try { cfg = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')); } catch (e) { cfg = null; }
  if (!cfg) cfg = {};
  try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { cache = {}; }
  if (!cache || typeof cache !== 'object') cache = {};
}

function enabled() {
  if (!cfg) load();
  return !!(cfg && cfg.enabled !== false && (cfg.readToken || cfg.apiKey));
}

function saveCache() {
  if (!cacheDirty) return;
  try {
    const keys = Object.keys(cache);
    if (keys.length > CACHE_MAX) {
      // 超限时按时间戳删最旧的一批
      keys.sort(function (a, b) { return (cache[a].at || 0) - (cache[b].at || 0); });
      keys.slice(0, keys.length - CACHE_MAX).forEach(function (k) { delete cache[k]; });
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache), 'utf8');
    cacheDirty = false;
  } catch (e) { /* 缓存写失败不影响主流程 */ }
}

/* 从分享标题里提取用于查询的片名：去掉技术标记、年份、季期标记、括号内容。
 * 例如「喜人奇妙夜 第2季（2025）[4K 60帧 高码率][全12期] (2025)」→「喜人奇妙夜」 */
function extractTitle(title) {
  let t = String(title || '');
  // 去掉括号内「技术标记」：含分辨率/帧率/编码/年份/体积/全N期等；纯片名括号（如【香帅传奇】）保留
  t = t.replace(/[\[【《（(]([^\]】》）：)]{0,80})[\]】》）)]/g, function (whole, inner) {
    const tech = /(2160|1080|720|480|360)p|4k|8k|hdr|dovi|sdr|10bit|hevc|h26[45]|x26[45]|remux|web[-.]?dl|blu[-.]?ray|国语|粤语|中字|高码|臻悦|hifi|60帧|30帧|帧率|修复|DIY|\bHQ\b|全\d+[集期]|\b19[6-9]\d\b|\b20[0-4]\d\b|\d+(\.\d+)?\s*(gb|mb|kb|tb)/i;
    return tech.test(inner) ? ' ' : inner;   // 技术标记→删除；否则保留括号里的文字
  });
  // 去掉季/期/集标记
  t = t.replace(/第\s*\d+\s*[季期部集]/g, ' ');
  t = t.replace(/\bS\d{1,2}\b/gi, ' ');
  t = t.replace(/全\d+[集期]/g, ' ');
  // 去掉年份、分辨率、体积、编码标记
  t = t.replace(/\b(19[6-9]\d|20[0-4]\d)\b/g, ' ');
  t = t.replace(/\b(2160|1080|720|480|360)p\b/gi, ' ');
  t = t.replace(/\b\d+(\.\d+)?\s*(gb|mb|kb|tb)\b/gi, ' ');
  t = t.replace(/\b(4k|8k|hdr10?\+?|dovi|dv|sdr|10bit|hevc|h26[45]|x26[45]|remux|web[-.]?dl|blu[-.]?ray|国语|中字|高码|臻悦|hifi|hq|60帧|30帧|修复|DIY)\b/gi, ' ');
  t = t.replace(/[\s._\-—·,，:：;；!！?？'"]+/g, ' ').trim();
  return t;
}

/* 是否有续作/多季标记——有则 TMDB 首季年份不可信，不采信 */
function isSequel(title) {
  const t = String(title || '');
  if (/第\s*[2-9一二三四五六七八九十]+\s*[季期部]/.test(t)) return true;
  if (/\bS\d{2,}\b/i.test(t)) return true;   // S02/S03...
  if (/续集|续作|第二部|下季|最终季|完结篇/i.test(t)) return true;
  return false;
}

/* 底层 HTTPS GET（带 Bearer 鉴权 + 超时） */
function apiGet(p) {
  if (cfg && cfg.proxy) return curlGetJson(API + p, { 'Authorization': 'Bearer ' + (cfg.readToken || ''), 'accept': 'application/json', 'User-Agent': 'resource-library/1.0' });
  return new Promise(function (resolve, reject) {
    const req = https.get(API + p, {
      headers: {
        'Authorization': 'Bearer ' + (cfg.readToken || ''),
        'accept': 'application/json',
        'User-Agent': 'resource-library/1.0'
      },
      timeout: TIMEOUT_MS
    }, function (res) {
      let buf = '';
      res.on('data', function (c) { buf += c; });
      res.on('end', function () {
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
        try { resolve(JSON.parse(buf)); } catch (e) { reject(new Error('JSON 解析失败')); }
      });
    });
    req.on('timeout', function () { req.destroy(new Error('查询超时')); });
    req.on('error', reject);
  });
}

/* 用 v3 api_key 兜底（万一 v4 token 失效） */
function apiGetV3(p) {
  const sep0 = p.indexOf('?') >= 0 ? '&' : '?';
  if (cfg && cfg.proxy) return curlGetJson(API + p + sep0 + 'api_key=' + encodeURIComponent(cfg.apiKey || ''), { 'accept': 'application/json', 'User-Agent': 'resource-library/1.0' });
  return new Promise(function (resolve, reject) {
    const sep = p.indexOf('?') >= 0 ? '&' : '?';
    const full = API + p + sep + 'api_key=' + encodeURIComponent(cfg.apiKey || '');
    const req = https.get(full, {
      headers: { 'accept': 'application/json', 'User-Agent': 'resource-library/1.0' },
      timeout: TIMEOUT_MS
    }, function (res) {
      let buf = '';
      res.on('data', function (c) { buf += c; });
      res.on('end', function () {
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
        try { resolve(JSON.parse(buf)); } catch (e) { reject(new Error('JSON 解析失败')); }
      });
    });
    req.on('timeout', function () { req.destroy(new Error('查询超时')); });
    req.on('error', reject);
  });
}

function request(p) {
  return (cfg.readToken ? apiGet(p) : Promise.reject(new Error('no v4')))
    .catch(function () { return cfg.apiKey ? apiGetV3(p) : Promise.reject(new Error('no key')); });
}

/* 查询片名，返回 { year, title, id, source } 或 null（失败一律 null） */
async function lookup(title) {
  if (!enabled()) return null;
  if (!cache) load();
  const name = extractTitle(title);
  if (!name || name.length < 2) return null;
  const ckey = name.toLowerCase();
  const hit = cache[ckey];
  if (hit && (Date.now() - (hit.at || 0) < CACHE_TTL) && hit.year) {
    return { year: hit.year, date: hit.date || '', title: hit.title || name, id: hit.id, source: 'cache' };
  }
  try {
    const q = encodeURIComponent(name);
    let best = null;
    // 先查剧集，再查电影，取年份最接近合理域且匹配度最高的
    for (const type of ['tv', 'movie']) {
      let j;
      try { j = await request('/search/' + type + '?query=' + q + '&language=zh-CN&include_adult=false'); }
      catch (e) { continue; }
      const results = (j && j.results) || [];
      if (!results.length) continue;
      const r = results[0];
      const date = r.first_air_date || r.release_date || '';
      const y = parseInt(String(date).slice(0, 4), 10);
      if (y >= 1960 && y <= 2049) {
        best = { year: y, date: date, title: r.name || r.title || name, id: r.id, source: 'tmdb-' + type };
        break;
      }
    }
    if (!best) return null;
    cache[ckey] = { year: best.year, date: best.date || '', title: best.title, id: best.id, at: Date.now() };
    cacheDirty = true;
    return best;
  } catch (e) {
    return null;   // 失败即放行
  }
}

/* 供 saveShare 调用：给定分享标题，返回可用于「内容年份」判定的 TMDB 年份。
 * 续作/多季返回 null（TMDB 首季年份不可信）；查不到返回 null。 */
async function yearFor(title) {
  if (!enabled()) return null;
  if (isSequel(title)) return null;   // 多季作品不采信 TMDB 首季年份
  const info = await lookup(title);
  if (!info) return null;
  return info.year;
}

/* 供转存/离线调用：返回影视上映日期距今天数（正数=已上映N天）。
 * 查不到返回 null（放行，不误杀）；续作/多季用首季上映日仅供参考。
 * 返回 { date:'YYYY-MM-DD', days:距今天数, ok:是否在 maxDays 内 } */
async function releaseDate(title, maxDays) {
  if (!enabled()) return null;
  const info = await lookup(title);
  if (!info || !info.date) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(info.date);
  if (!m) return null;
  const ts = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (!ts || ts > Date.now() + 30 * 86400000) return null;   // 无效或未来太远，放行
  const days = Math.floor((Date.now() - ts) / 86400000);
  const md = Number(maxDays) || 0;
  return { date: info.date, days: days, ok: md > 0 ? (days >= 0 && days <= md) : true, title: info.title };
}

module.exports = {
  load: load, enabled: enabled, extractTitle: extractTitle, isSequel: isSequel,
  lookup: lookup, yearFor: yearFor, releaseDate: releaseDate, saveCache: saveCache,
  _api: API
};
