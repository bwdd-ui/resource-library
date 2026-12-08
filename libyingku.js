/* 影库数据源模块 —— 自动片源发现
 *
 * 数据源：https://movie.feiniunas.asia （无声机器人的影库，匿名只读）
 * 用途：按「最近365天上映的电视剧/电影 + 正在更新的动漫」发现片名，
 *       交给 自动发剧名.js 在群里「精确搜索+剧名」自问自答索链，再转存。
 *
 * 关键经验（踩过的坑，勿回退）：
 *  1. discover?sort_by=first_air_date.desc → 全是未来年份垃圾（2043/2030，热度0），不可用。
 *  2. discover?sort_by=popularity.desc → 全是老剧（绝命毒师/犯罪心理），无上映日期，不可用。
 *  3. trending?window=week → 自带 release_date + series_status，是唯一靠谱的新片来源。
 *  4. year/primary_release_year 参数服务端不生效，必须客户端按 365 天窗口过滤。
 *  5. Python urllib 直连被 403，Node https 必须带 User-Agent: Mozilla/5.0。
 *
 * 设计原则：
 *  - 匿名只读，不碰写接口（写库要登录）。
 *  - 中文片名优先（群机器人对中文剧名命中率高）。
 *  - 只做片源发现，不做转存判定——转存仍走 lib115.js 的既有规则链。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');

const BASE = 'https://movie.feiniunas.asia';
const DATA_DIR = process.env.SYNC_DIR || path.join(__dirname, 'server-data');
const CACHE_FILE = path.join(DATA_DIR, 'yingku-sources.json');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36';
const TIMEOUT_MS = 12000;
const DEFAULT_DAYS = 365;

function log() { console.log('[影库]', ...arguments); }

/* HTTPS GET，带 UA（否则 403），返回解析后的 JSON */
function apiGet(p) {
  return new Promise(function (resolve, reject) {
    const req = https.get(BASE + p, {
      headers: { 'User-Agent': UA, 'accept': 'application/json' },
      timeout: TIMEOUT_MS
    }, function (res) {
      let buf = '';
      res.on('data', function (c) { buf += c; });
      res.on('end', function () {
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
        try { resolve(JSON.parse(buf)); } catch (e) { reject(new Error('JSON 解析失败')); }
      });
    });
    req.on('timeout', function () { req.destroy(new Error('请求超时')); });
    req.on('error', reject);
  });
}

/* 拉 trending 多页：mediaType=tv|movie, window=week|month */
async function trending(mediaType, pages, window) {
  pages = pages || 3;
  window = window || 'week';
  const out = [];
  for (let pg = 1; pg <= pages; pg++) {
    try {
      const p = '/api/tmdb/trending?' + new URLSearchParams({
        media_type: mediaType, window: window, page: String(pg)
      });
      const j = await apiGet(p);
      const rs = (j && j.results) || [];
      if (!rs.length) break;
      out.push.apply(out, rs);
    } catch (e) {
      log('trending', mediaType, 'page', pg, '失败:', e.message);
      break;
    }
  }
  return out;
}

/* 判断上映日期是否在最近 days 天窗口内（服务端 year 参数不生效，必须本地算） */
function inWindow(item, days) {
  const raw = item.release_date || item.first_air_date || '';
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw)) return false;
  const ts = Date.parse(raw.slice(0, 10) + 'T00:00:00+08:00');
  if (!isFinite(ts)) return false;
  const now = Date.now();
  const cutoff = now - (days || DEFAULT_DAYS) * 86400000;
  // 上映日期不能晚于今天太多（留 7 天容差防时区误差），不能早于窗口
  return ts <= now + 7 * 86400000 && ts >= cutoff;
}

/* 是否含中文字符（群机器人对中文剧名命中率高） */
function hasChinese(s) {
  return /[\u4e00-\u9fa5]/.test(String(s || ''));
}

/* 是否更新中动漫：genre/genres 含"动画"且 series_status=ongoing */
function isOngoingAnime(item) {
  const g = [item.genre, (item.genres || []).join(' ')].join(' ');
  const anime = /动画|动漫|anime|animation/i.test(g) || item.category === 'anime';
  return anime && String(item.series_status || '').toLowerCase() === 'ongoing';
}

/* 是否动漫（含动画标记，不要求 ongoing，用于电影类动漫兜底） */
function isAnime(item) {
  const g = [item.genre, (item.genres || []).join(' ')].join(' ');
  return /动画|动漫|anime|animation/i.test(g) || item.category === 'anime';
}

/* 清洗片名：去副标题、年份、括号技术标记，保留核心中文名
 * 纯英文/纯数字片名索链命中率低，返回空串由去重环节剔除。 */
function cleanTitle(item) {
  let title = String(item.title || '').trim();
  let orig = String(item.original_title || '').trim();
  let t = title.replace(/[（(【\[].*?[)）】\]]/g, ' ')
               .replace(/\b(19|20)\d{2}\b/g, ' ')
               .replace(/\s+/g, ' ').trim();
  // 标题无中文时，尝试用 original_title（很多片 original_title 是中文，title 是英文）
  if (!hasChinese(t) && hasChinese(orig)) {
    t = orig.replace(/[（(【\[].*?[)）】\]]/g, ' ')
            .replace(/\b(19|20)\d{2}\b/g, ' ')
            .replace(/\s+/g, ' ').trim();
  }
  // 仍无中文 → 剔除（纯英文/纯数字/乱码，群机器人命中率低）
  if (!hasChinese(t)) return '';
  return t;
}

/* 去重并挑优：同名保留热度更高的；中文优先 */
function dedupe(items) {
  const map = new Map();
  for (const it of items) {
    const name = cleanTitle(it);
    if (!name || name.length < 2) continue;
    const key = name.toLowerCase();
    const prev = map.get(key);
    if (!prev) { map.set(key, it); continue; }
    const prevZh = hasChinese(cleanTitle(prev));
    const curZh = hasChinese(name);
    if ((curZh && !prevZh) || (Number(it.popularity) || 0) > (Number(prev.popularity) || 0)) {
      map.set(key, it);
    }
  }
  return Array.from(map.values());
}

/* 主入口：发现片源，返回分类剧名清单
 * 返回 { tv:[], movie:[], anime:[], all:[], meta:{...} }
 */
async function discover(options) {
  options = options || {};
  const days = options.days || DEFAULT_DAYS;
  const pages = options.pages || 3;
  const includeMovie = options.movie !== false;
  const includeAnime = options.anime !== false;

  log('开始发现片源：剧集/电影最近', days, '天 · 更新中动漫', includeAnime ? '含' : '不含');

  // 剧集、电影周榜（月榜实测 window=month 返回空，不用）；动漫多拉一页扩大样本
  const jobs = [trending('tv', pages, 'week')];
  if (includeMovie) jobs.push(trending('movie', pages, 'week'));
  if (includeAnime) jobs.push(trending('tv', pages + 2, 'week'));
  const results = await Promise.all(jobs);
  const tvRaw = results[0];
  const movieRaw = results[1] || [];
  const animeRaw = results[2] || [];

  // 更新中动漫：ongoing + 动画标记，不卡上映日期
  // （名侦探柯南/航海王这类连载多年的 ongoing 番才符合"正在更新"）
  let animeList = [];
  if (includeAnime) {
    animeList = dedupe(animeRaw.filter(function (it) { return isOngoingAnime(it); }));
    // 主榜不足则补 genre=16 热度榜（经典连载番）
    if (animeList.length < 8) {
      try {
        const j = await apiGet('/api/tmdb/discover?' + new URLSearchParams({ media_type: 'tv', genre: '16', page: '1' }));
        animeList = dedupe(animeList.concat((j && j.results || []).filter(isOngoingAnime)));
      } catch (e) { log('动漫补充榜失败:', e.message); }
    }
  }

  // 最近上映剧集：窗口内、非动画（动画单独归类）
  const tvList = dedupe(tvRaw.filter(function (it) {
    return inWindow(it, days) && !(includeAnime && isAnime(it));
  }));

  // 最近上映电影：窗口内
  const movieList = includeMovie ? dedupe(movieRaw.filter(function (it) {
    return inWindow(it, days);
  })) : [];

  const names = function (list) { return list.map(cleanTitle).filter(Boolean); };
  const result = {
    tv: names(tvList),
    movie: names(movieList),
    anime: names(animeList),
    meta: {
      generatedAt: new Date().toISOString(),
      days: days,
      windowFrom: new Date(Date.now() - days * 86400000).toISOString().slice(0, 10),
      rawCounts: { tv: tvRaw.length, movie: movieRaw.length, anime: animeRaw.length },
      counts: { tv: tvList.length, movie: movieList.length, anime: animeList.length }
    }
  };
  result.all = result.anime.concat(result.tv).concat(result.movie); // 动漫优先（更新中、时效强）
  log('发现完成：动漫', result.anime.length, '· 剧集', result.tv.length, '· 电影', result.movie.length, '· 合计', result.all.length);
  return result;
}

/* 落盘缓存（便于人工检查/断点） */
function save(result) {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(result, null, 2), 'utf8');
    log('已缓存:', CACHE_FILE);
  } catch (e) { log('缓存写失败:', e.message); }
}

function load() {
  try { return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { return null; }
}

/* ---------- 登录影库 + 按片名取真 115 链接（供群友@求片用，只查不转存） ---------- */
const YK_CFG = path.join(DATA_DIR, 'yingku.json');
let ykCookie = '';
function ykCfg() {
  try { return JSON.parse(fs.readFileSync(YK_CFG, 'utf8')); } catch (e) { return null; }
}
async function ykLogin() {
  const c = ykCfg();
  if (!c || !c.base || !c.username || !c.password) throw new Error('未配置影库账号');
  const body = JSON.stringify({ username: c.username, password: c.password });
  const r = await new Promise(function (resolve, reject) {
    const req = https.request(c.base + '/api/auth/login', {
      method: 'POST', timeout: 12000,
      headers: { 'Content-Type': 'application/json', 'User-Agent': UA }
    }, function (res) {
      let buf = ''; res.on('data', function (x) { buf += x; });
      res.on('end', function () { resolve({ status: res.statusCode, text: buf, headers: res.headers }); });
    });
    req.on('timeout', function () { req.destroy(new Error('登录超时')); });
    req.on('error', reject);
    req.write(body); req.end();
  });
  let j; try { j = JSON.parse(r.text); } catch (e) { throw new Error('登录返回异常'); }
  if (!j.success) throw new Error('影库登录失败');
  const sc = (r.headers['set-cookie'] || []).find(function (x) { return /^movieye_session=/.test(x); });
  if (!sc) throw new Error('未拿到 session');
  ykCookie = sc.split(';')[0];
}
function ykGet(c, p) {
  return new Promise(function (resolve) {
    const req = https.get(c.base + p, {
      headers: { 'User-Agent': UA, 'accept': 'application/json', 'Cookie': ykCookie }, timeout: 12000
    }, function (res) {
      let buf = ''; res.on('data', function (x) { buf += x; });
      res.on('end', function () {
        if (res.statusCode !== 200) return resolve(null);
        try { resolve(JSON.parse(buf)); } catch (e) { resolve(null); }
      });
    });
    req.on('timeout', function () { req.destroy(); resolve(null); });
    req.on('error', function () { resolve(null); });
  });
}
/* 查本地Excel链接索引（Grab4K + LGNB 合集）：片名精确/包含匹配，返回链接列表。
 * 索引文件 /workspace/求片链接索引.json，懒加载。返回 [{url, pin, src}]。 */
/* 统一资源总库：115链接(.d) + 磁力(.m) + 大包(.p) 三合一，由 libunified 共享单例加载。
 * 优先读总库；若总库不存在则回退旧的分库文件（兼容/降级）。 */
const LIBUNIFIED = require('./libunified.js');
const LINK_INDEX_FILE = '/workspace/求片链接索引.json';
const PKG_INDEX_FILE = '/workspace/电影大包索引.json';
let linkIndex = null;
let pkgIndex = null;
function lookupLocalIndex(name, limit) {
  limit = limit || 10;
  const uv = LIBUNIFIED.views();
  if (uv) {
    linkIndex = uv.d;
  } else {
    try {
      if (!linkIndex) linkIndex = JSON.parse(fs.readFileSync(LINK_INDEX_FILE, 'utf8'));
    } catch (e) { return []; }
  }
  if (!linkIndex) return [];
  const needle = String(name || '').trim().replace(/\s+/g, '').toLowerCase();
  if (!needle) return [];
  // 精确优先，其次包含
  let out = [];
  if (linkIndex[name]) out = linkIndex[name].slice();
  else {
    for (const k of Object.keys(linkIndex)) {
      const kk = k.replace(/\s+/g, '').toLowerCase();
      if (kk === needle || kk.indexOf(needle) >= 0 || needle.indexOf(kk) >= 0) {
        out = out.concat(linkIndex[k]);
        if (out.length >= limit * 2) break;
      }
    }
  }
  // 去重
  const seen = {}, uniq = [];
  for (const it of out) {
    if (seen[it.url]) continue;
    seen[it.url] = 1; uniq.push(it);
    if (uniq.length >= limit) break;
  }
  return uniq;
}

/* 查「电影大包索引」：这个片在哪个115大包里（大包带115链接+提取码）。
 * 精确优先，其次包含匹配；返回 [{name, pkg, url, pin, dir}]。 */
function lookupPkgIndex(name, limit) {
  limit = limit || 5;
  const uv = LIBUNIFIED.views();
  if (uv) {
    pkgIndex = uv.p;
  } else {
    try {
      if (!pkgIndex) pkgIndex = JSON.parse(fs.readFileSync(PKG_INDEX_FILE, 'utf8'));
    } catch (e) { return []; }
  }
  if (!pkgIndex) return [];
  const needle = String(name || '').trim().replace(/\s+/g, '').toLowerCase();
  if (needle.length < 2) return [];
  let out = [];
  if (pkgIndex[needle]) out = pkgIndex[needle].slice();
  else {
    for (const k of Object.keys(pkgIndex)) {
      const kk = k.replace(/\s+/g, '').toLowerCase();
      // 精确相等或片名互含（避免"恶魔"命中"恶魔之口"：要求长度差不大）
      if (kk === needle || (kk.indexOf(needle) >= 0 && needle.length >= 3) || (needle.indexOf(kk) >= 0 && kk.length >= 3)) {
        out = out.concat(pkgIndex[k]);
        if (out.length >= limit) break;
      }
    }
  }
  const seen = {}, uniq = [];
  for (const it of out) {
    if (seen[it.url]) continue;
    seen[it.url] = 1; uniq.push(it);
    if (uniq.length >= limit) break;
  }
  return uniq;
}

/* 联网(TMDB)判断片名是否符合求片范围：剧/电影上映在最近 days 天内；更新中动漫放行。
 * 返回 {ok, reason, date, isAnime}。查不到/异常 → 放行（不误杀）。带缓存。 */
const recentCache = {};
const RECENT_TTL = 12 * 3600 * 1000;   // 12小时过期：上映窗口判断是时间敏感的，不能永久缓存
async function tmdbRecentOk(name, days) {
  days = days || 365;
  const ck = String(name).trim().toLowerCase() + '|' + days;
  const hit = recentCache[ck];
  if (hit && hit.at && (Date.now() - hit.at < RECENT_TTL)) return hit.val;
  const c = ykCfg();
  if (!c) return { ok: true, reason: '无配置' };
  let out = { ok: true, reason: '放行' };
  try {
    const d = await ykGet(c, '/api/tmdb/search?q=' + encodeURIComponent(String(name).trim()) + '&media_type=multi');
    const rs = (d && d.results) || [];
    if (!rs.length) { recentCache[ck] = { at: Date.now(), val: out }; return out; }
    const needle = String(name).trim().replace(/\s+/g, '').toLowerCase();
    let pick = rs[0];
    for (const r of rs) {
      const t = String(r.title || r.name || '').replace(/\s+/g, '').toLowerCase();
      if (t === needle) { pick = r; break; }
    }
    let date = pick.release_date || pick.first_air_date || '';
    const mt = pick.media_type || 'tv', tid = pick.tmdb_id;
    let genres = [pick.genre, (pick.genres || []).join(' ')].join(' ');
    let status = pick.series_status || '';
    if (tid) {
      try {
        const det = await ykGet(c, '/api/tmdb/' + mt + '/' + tid);
        const m = (det && det.movie) || {};
        status = m.series_status || status;
        date = m.release_date || date;
        genres = [m.genre, (m.genres || []).join(' ')].join(' ');
      } catch (e) {}
    }
    const isAnime = /动画|anime|animation|动漫/i.test(genres);
    if (isAnime && String(status).toLowerCase() === 'ongoing') {
      out = { ok: true, reason: '更新中动漫', date: date, isAnime: true };
    } else if (!/^\d{4}-\d{2}-\d{2}/.test(date)) {
      out = { ok: true, reason: '无上映日期' };
    } else {
      const ts = Date.parse(date.slice(0, 10) + 'T00:00:00+08:00');
      const cutoff = Date.now() - days * 86400000;
      const ok = ts >= cutoff && ts <= Date.now() + 7 * 86400000;
      out = { ok: ok, reason: ok ? 'OK' : (date.slice(0, 4) + '年超期'), date: date, isAnime: isAnime };
    }
  } catch (e) { out = { ok: true, reason: 'TMDB异常放行' }; }
  recentCache[ck] = { at: Date.now(), val: out };
  return out;
}

/* 按片名查影库，返回 { name, item, url, pin, provider, size, resolution, expiry, found }
 * 只查链接，不转存。失败/未找到返回 found:false，绝不抛异常影响机器人主流程。 */
async function lookupLinks(name, opts) {
  opts = opts || {};
  const strict = opts.strict === true;       // 严格模式：只认标题互相包含，不认子串模糊
  const wantYear = String(opts.year || '');  // 期望年份（加权）
  const c = ykCfg();
  if (!c) return { name: name, found: false, reason: '未配置影库账号' };
  try {
    if (!ykCookie) await ykLogin();
    const needle = String(name).trim().replace(/\s+/g, '').toLowerCase();
    const seen = {}, scored = [];
    async function collect(q) {
      const d = await ykGet(c, '/api/app/catalog?q=' + encodeURIComponent(q) + '&page_size=12');
      if (!d) return;
      for (const it of (d.items || [])) {
        if (seen[it.id]) continue;
        const t = String(it.title || '').replace(/\s+/g, '').toLowerCase();
        let s = 0;
        if (t === needle) s = 100;
        else if (t.indexOf(needle) >= 0) s = 60;                              // 候选包含完整片名（精确方向）
        else if (!strict && needle.indexOf(t) >= 0 && t.length >= 2) s = 40;  // 片名包含候选（仅宽松模式，如"恶魔"vs"恶魔之口"）
        else continue;   // strict 模式：反向包含一律不要（求片必须精确）
        if (it.year) s += 10;
        if (wantYear && String(it.year) === wantYear) s += 30;   // 年份吻合加权
        else if (wantYear && it.year && Math.abs(Number(it.year) - Number(wantYear)) >= 3) s -= 20;
        seen[it.id] = 1; scored.push({ it: it, s: s });
      }
    }
    await collect(String(name).trim());
    if (!strict && scored.length < 3 && needle.length > 4) await collect(needle.slice(0, 4));
    if (!strict && scored.length < 3 && needle.length > 2) await collect(needle.slice(0, 2));
    // 严格模式下过滤掉负分（年份差太大）
    const positive = scored.filter(function (x) { return x.s > 0; });
    if (positive.length) scored.length = 0, positive.forEach(function (x) { scored.push(x); });
    if (!scored.length) return { name: name, found: false };
    scored.sort(function (a, b) { return b.s - a.s; });
    // 收集所有候选条目的所有资源版本（不限数量，用户要求全部推）
    const recentOnly = opts.recentOnly === true;   // 求片模式：联网TMDB过滤365天
    const all = [];
    const filtered = [];
    for (const cand of scored.map(function (x) { return x.it; })) {
      // 求片模式：先联网判定该条目是否在求片范围（剧/电影365天；更新中动漫放行）
      if (recentOnly) {
        const chk = await tmdbRecentOk(cand.title || name, Number(opts.days) || 365);
        if (!chk.ok) {
          filtered.push({ film: cand.title || name, year: cand.year || '', reason: chk.reason, date: chk.date || '' });
          continue;
        }
      }
      const d = await ykGet(c, '/api/app/resources/local/' + encodeURIComponent(cand.id));
      const items = (d && d.items) || [];
      for (const r of items) {
        const url = String(r.url || '').trim();
        if (!url) continue;
        all.push({
          film: cand.title || name, year: cand.year || '',
          url: url, pin: r.pin || r.code || '',
          provider: r.provider || '115 网盘', size: r.size || '',
          resolution: r.resolution || r.quality || '', expiry: r.expiry || '',
          title: (r.title || '').slice(0, 80)
        });
      }
    }
    if (!all.length) return { name: name, found: false, item: scored[0].it, filtered: filtered };
    return {
      name: name, found: true, item: scored[0].it,
      resources: all,                       // 全部资源（新）
      filtered: filtered,                   // 求片模式被365天规则剔除的条目
      url: all[0].url, pin: all[0].pin,     // 兼容旧调用：第一个资源
      provider: all[0].provider, size: all[0].size,
      resolution: all[0].resolution, expiry: all[0].expiry
    };
  } catch (e) {
    return { name: name, found: false, reason: e.message };
  }
}

module.exports = {
  discover: discover,
  trending: trending,
  inWindow: inWindow,
  isOngoingAnime: isOngoingAnime,
  isAnime: isAnime,
  cleanTitle: cleanTitle,
  hasChinese: hasChinese,
  lookupLinks: lookupLinks,
  tmdbRecentOk: tmdbRecentOk,   // 联网(TMDB 代理)按上映日期判断是否在最近 N 天内
  lookupLocalIndex: lookupLocalIndex,
  lookupPkgIndex: lookupPkgIndex,
  save: save,
  load: load,
  BASE: BASE
};
