/* QQ 官方机器人（q.qq.com）接入模块
 *
 * 功能：监控群聊/单聊消息里的 115 分享链接，自动转存到 115「待归档」文件夹。
 *
 * 机制：
 *   AppID + AppSecret → access_token（约 2 小时有效，自动刷新）
 *   → GET /gateway/bot 拿 wss 地址 → WebSocket 连接（intents 1<<25：群聊+单聊事件）
 *   → GROUP_AT_MESSAGE_CREATE / C2C_MESSAGE_CREATE → 提取 115 分享链接
 *   → lib115.saveShare 转存 → 被动回复（带 msg_id，不占主动消息额度）
 *
 * 配置存 server-data/qqbot.json（含 AppSecret，注意保管）。
 * 官方限制：群聊里机器人只能收到 @它 的消息——群友发链接时需 @机器人。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const WebSocket = require('ws');
const L115 = require('./lib115');
const LYK = require('./libyingku');   // 影库求片：群友@机器人+剧名 → 查影库反馈链接（只查不转存）

const DATA_DIR = process.env.SYNC_DIR || path.join(__dirname, 'server-data');
const CFG_FILE = path.join(DATA_DIR, 'qqbot.json');
const DONE_FILE = path.join(DATA_DIR, 'qqbot-done.json');   // 已转存分享码（持续累加，不设上限）
/* 硬禁用标志：DISABLE_FILE 存在即官方机器人永不连接（独立于 qqbot.json 的 on 开关），
 * 即使有人误把 on 改回 true 也不会再刷屏。要恢复则删除该文件。 */
const DISABLE_FILE = path.join(DATA_DIR, 'qqbot.disabled');
function hardDisabled() { try { return fs.existsSync(DISABLE_FILE); } catch (e) { return false; } }
const API = 'https://api.sgroup.qq.com';
const INTENT_GROUP_C2C = 1 << 25;   // GROUP_AT_MESSAGE_CREATE / C2C_MESSAGE_CREATE 等
const MAX_LOG = 500;
const MAX_DONE = 500;

let cfg = null;
let ws = null;
let seq = 0;
let hbTimer = null;
let accessToken = '';
let tokenExp = 0;
let retryTimer = null;
let retryDelay = 3000;
let connected = false;
let msgSeq = {};
let otherDriveTip = {};
let askTip = {};              // 群友@求片限速（同群20秒一次）
let recent = new Map();
let queue = Promise.resolve();

/* ---------------- 存取 ---------------- */

function load() {
  try { cfg = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')); } catch (e) { cfg = null; }
  if (!cfg) cfg = {};
  cfg.appId = String(cfg.appId || '');
  cfg.secret = String(cfg.secret || '');
  cfg.botQq = String(cfg.botQq || '');
  cfg.on = cfg.on === true;
  cfg.groups = Array.isArray(cfg.groups) ? cfg.groups.slice(0, 50) : [];
  cfg.done = cfg.done || {};
  /* 本地 done 表（无上限，持续累加）：合并磁盘记录，兼容旧 qqbot.json 里的 done */
  try {
    const _d = JSON.parse(fs.readFileSync(DONE_FILE, 'utf8'));
    if (_d && typeof _d === 'object') cfg.done = Object.assign({}, _d, cfg.done);
  } catch (e) {}
  cfg.log = cfg.log || [];
  cfg.activeGroups = cfg.activeGroups || {};   // 记住发过消息的群 openid（主动汇报目标）
  cfg.pushGroup = String(cfg.pushGroup || ''); // 主动汇报固定目标群 openid（部署者配置）
  cfg.askGroup = String(cfg.askGroup || ''); // 求片反馈目标群 openid（部署者在 qqbot.json 配置）
  cfg.skipIso = cfg.skipIso !== false;         // 转存时剔除 ISO 原盘（默认开，false 关闭）
  cfg.skipTs = cfg.skipTs !== false;           // 转存时剔除 .ts 视频流文件（默认开，false 关闭）
  cfg.skipNoTitle = cfg.skipNoTitle !== false; // 文件名全部不含影视名称的分享整体跳过（默认开，false 关闭）
  cfg.minVideoSize = (cfg.minVideoSize === undefined) ? 524288000 : (Number(cfg.minVideoSize) || 0);   // 视频文件体积下限，字节（默认 500MB，0=不限）
  cfg.minYear = (cfg.minYear === undefined) ? 2026 : (Number(cfg.minYear) || 0);   // 年份下限：只收该年及以后的影视（默认 2026，0=不限）
  cfg.movieDays = (cfg.movieDays === undefined) ? 365 : (Number(cfg.movieDays) || 0);  // 电影：上传日期必须在最近N天内（默认365天，0=不限）
  cfg.tvDays = (cfg.tvDays === undefined) ? 365 : (Number(cfg.tvDays) || 0);           // 剧集：上传/更新日期必须在最近N天内（默认365天，与电影一致，0=不限）
  cfg.maxShareSize = Number(cfg.maxShareSize) || 1099511627776;   // 单个分享总大小上限，字节（默认 1TB，0=不限）
  cfg.autoRename = cfg.autoRename !== false;  // 转存后自动规范化命名（片名.年份[.SxxExx]），供 symedia 刮削，默认开
  cfg.stockDedup = cfg.stockDedup !== false;   // 存量去重：对比12月1日前115存量，已有集数跳过，默认开
  cfg.dailySummary = Object.assign({ enabled: true, hour: 21, atQq: '153272457', lastDate: '', sendPrivate: true }, cfg.dailySummary || {});  // 每日转存汇总：默认每天21点私聊发主人，群内@兜底
  cfg.memberOpenids = cfg.memberOpenids || {};   // 群成员 openid 表（@ 用，QQ号无法直接@）
  cfg.ownerOpenid = String(cfg.ownerOpenid || '');   // 机器人主人私聊 openid（主人发一条私聊即可捕获）
  cfg.videoOnlyGroups = Array.isArray(cfg.videoOnlyGroups) ? cfg.videoOnlyGroups.map(String).slice(0, 20) : [];
  // videoOnlyGroups：启用「仅转存视频文件」防投毒规则的群 openid 列表（QQ 群 openid 为机器人维度固定值）
}

function save() {
  /* 原子写：写一半被 kill 不会留下截断的 JSON（截断会导致 load 失败、appId/secret 静默清空） */
  try {
    const tmp = CFG_FILE + '.tmp';
    const out = Object.assign({}, cfg);
    delete out.done;   // done 单独存 qqbot-done.json（无上限，不把主配置撑大）
    fs.writeFileSync(tmp, JSON.stringify(out));
    fs.renameSync(tmp, CFG_FILE);
  } catch (e) { /* 忽略 */ }
  saveDoneFile();
}
/* done 表单独落盘（持续累加，无上限）：与主配置分开，避免主配置越写越大 */
function saveDoneFile() {
  try {
    const tmp = DONE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(cfg.done || {}));
    fs.renameSync(tmp, DONE_FILE);
  } catch (e) { /* 忽略 */ }
}

let saveTimer = null;
function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(function () { saveTimer = null; save(); }, 500);
}

function log(type, msg, detail) {
  cfg.log.unshift({ at: Date.now(), type: type, msg: String(msg).slice(0, 300), detail: detail ? String(detail).slice(0, 200) : '' });
  if (cfg.log.length > MAX_LOG) cfg.log.length = MAX_LOG;
  saveSoon();
}

/* ---------------- HTTP 基础 ---------------- */

function raw(url, opts) {
  opts = opts || {};
  return new Promise(function (resolve, reject) {
    let u;
    try { u = new URL(url); } catch (e) { reject(new Error('bad url')); return; }
    const mod = u.protocol === 'https:' ? https : http;
    const headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});
    const r = mod.request(u, { method: opts.method || 'GET', headers: headers, timeout: 20000 }, function (res) {
      const chunks = [];
      res.on('data', function (c) { chunks.push(c); });
      res.on('end', function () { resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }); });
    });
    r.on('timeout', function () { r.destroy(new Error('请求超时')); });
    r.on('error', reject);
    if (opts.body) r.write(opts.body);
    r.end();
  });
}

/* ---------------- token / 网关 ---------------- */

async function fetchToken(force) {
  if (!cfg.appId || !cfg.secret) throw new Error('缺少 AppID / AppSecret');
  if (!force && accessToken && Date.now() < tokenExp - 600000) return accessToken;
  const res = await raw('https://bots.qq.com/app/getAppAccessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ appId: cfg.appId, clientSecret: cfg.secret })
  });
  let j;
  try { j = JSON.parse(res.text); } catch (e) { throw new Error('token 返回异常：' + res.text.slice(0, 120)); }
  if (!j.access_token) throw new Error('获取 access_token 失败：' + (j.message || j.code || res.text.slice(0, 120)));
  accessToken = j.access_token;
  tokenExp = Date.now() + (Number(j.expires_in) || 7200) * 1000;
  return accessToken;
}

async function gatewayUrl() {
  const res = await raw(API + '/gateway/bot', { headers: { Authorization: 'QQBot ' + accessToken } });
  if (res.status !== 200) throw new Error('网关 HTTP ' + res.status + '：' + res.text.slice(0, 120));
  const j = JSON.parse(res.text);
  if (!j.url) throw new Error('网关返回异常');
  return j.url;
}

/* ---------------- WebSocket 会话 ---------------- */

function wsSend(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
}

function scheduleRetry() {
  if (!cfg.on || hardDisabled()) return;
  if (retryTimer) return;
  retryTimer = setTimeout(function () {
    retryTimer = null;
    connect();
  }, retryDelay);
  retryDelay = Math.min(retryDelay * 2, 120000);
}

function stopHeartbeat() {
  if (hbTimer) { clearInterval(hbTimer); hbTimer = null; }
}

function connect() {
  if (!cfg.on || hardDisabled() || !cfg.appId || !cfg.secret) return;
  stopHeartbeat();
  fetchToken(true)
    .then(function (tok) { return gatewayUrl(); })
    .then(function (url) {
      /* 连接时带上鉴权头（部分网关要求），X-Union-Appid 标识应用 */
      ws = new WebSocket(url, { headers: { Authorization: 'QQBot ' + accessToken, 'X-Union-Appid': cfg.appId } });
      ws.on('open', function () { /* 等 Hello */ });
      ws.on('message', function (buf) {
        let p;
        try { p = JSON.parse(buf.toString('utf8')); } catch (e) { return; }
        handleOp(p);
      });
      ws.on('close', function (code, reason) {
        connected = false;
        stopHeartbeat();
        if (cfg.on) { log('warn', '连接断开 code=' + code + (reason ? ' reason=' + reason : ''), Math.round(retryDelay / 1000) + 's 后重连'); scheduleRetry(); }
      });
      ws.on('error', function (e) { log('error', 'WebSocket 错误：' + e.message); });
    })
    .catch(function (e) {
      log('error', '连接失败：' + e.message);
      scheduleRetry();
    });
}

function handleOp(p) {
  if (p.op === 10) {                        // Hello：开始心跳并鉴权
    const hb = Number(p.d && p.d.heartbeat_interval) || 30000;
    /* token 必须是字符串格式 "QQBot <AccessToken>"（对象格式会 4004 Authentication fail） */
    wsSend({ op: 2, d: { token: 'QQBot ' + accessToken, intents: INTENT_GROUP_C2C, shard: [0, 1], properties: {} } });
    stopHeartbeat();
    hbTimer = setInterval(function () { wsSend({ op: 1, d: seq }); }, hb);
  } else if (p.op === 0) {                  // Dispatch
    seq = p.s;
    if (p.t === 'READY') {
      connected = true;
      retryDelay = 3000;
      log('ok', '机器人已连接（群聊/单聊事件监听中）');
    } else if (p.t === 'GROUP_AT_MESSAGE_CREATE' || p.t === 'C2C_MESSAGE_CREATE' || p.t === 'GROUP_MESSAGE_CREATE') {
      onMessage(p.t, p.d || {}).catch(function (e) { log('error', '消息处理异常：' + e.message); });
    }
  } else if (p.op === 11) {                 // 心跳 ACK，无需处理
  } else if (p.op === 7 || p.op === 9) {    // 要求重连 / 会话失效
    try { ws.close(); } catch (e) { connected = false; stopHeartbeat(); scheduleRetry(); }
  }
}

/* ---------------- 消息处理 ---------------- */

function fmtTime(t) {
  const d = new Date(Number(t) || Date.now());
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function pruneRecent() {
  if (recent.size <= 300) return;
  const keys = [...recent.keys()];
  keys.slice(0, keys.length - 300).forEach(function (k) { recent.delete(k); });
}

function pruneDone() {
  /* 2026-12-19 用户要求：done 去重表持续累加，不设上限（老分享不再重复处理）。
   * 每次变更立即写 qqbot-done.json，防止进程被杀丢记录。 */
  saveDoneFile();
}

/* 编号键帽 1️⃣~9️⃣，超 10 用 🔟/▪️ */
const CAPS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
function cap(i) { return i < 10 ? CAPS[i] : '▪️' + (i + 1); }

/* 标题瘦身：从冗长的分享标题里提取核心「片名 (年份)」，去掉主演/每集大小/格式后缀。
 * 例：「银狐(1993版)【连续剧30全集】黄日华.主演.港版国语中字[每集约3.8G]1080i.ts」→「银狐 (1993)」 */
function shortTitle(t) {
  let s = String(t || '').trim();
  if (!s) return '';
  // 优先取「片名(年份)」或「片名 年份」：年份及之前保留，之后丢弃
  const ym = s.match(/[（(]?\s*(19[6-9]\d|20[0-4]\d)\s*[版年]?\s*[)）]?/);
  if (ym) {
    let name = s.slice(0, ym.index).trim();
    // 年份出现在开头（如「1993【ATV】银狐」）：片名在年份之后，取年份后的首个有效片段
    if (!name && ym.index <= 2) {
      const after = s.slice(ym.index + ym[0].length)
        .replace(/^[】\]）)\s]+/, '')                      // 去掉年份后紧跟的右括号
        .split(/[【\[】\]\s.]/).filter(Boolean)
        .filter(function (x) { return !/^(1080|2160|720|fox|国粤|双语|全集|连续剧)/i.test(x); });
      name = after.slice(0, 2).join(' ');
    }
    s = (name ? name + ' ' : '') + '(' + ym[1] + ')';
  } else {
    // 无年份：截到第一个冗余标记（【/[/主演/连续剧/全集 等）
    s = s.split(/[【\[]|主演|连续剧|全集|每集|国语|中字|\.2160|\.1080|\.720/i)[0];
  }
  s = s.replace(/[\s._\-—·]+$/g, '').trim();
  return s.slice(0, 40) || String(t || '').slice(0, 40);
}

/* 115 原始报错 → 群友看得懂的提示（日志仍记原始错误） */
function friendlyErr(m) {
  m = String(m || '');
  if (/已接收|无需重复接收/.test(m)) return '该分享之前已转存过，无需重复处理';
  if (/过期|失效|已取消|不存在|已删除|已封/.test(m)) return '分享链接已失效（分享方取消、过期或删除），转存不了';
  if (/访问码|密码|提取码/i.test(m)) return '访问码不对，让分享方确认一下密码';
  if (/空间|容量|不足/.test(m)) return '115 账号空间不足，清理后再试';
  if (/风控|频繁|稍后|重试/.test(m)) return '115 临时限制操作，稍后重发这条链接即可';
  return m;
}

/* 被动回复：QQ 单条文本有长度上限，超长按段落边界自动分片（同一 msg_id 被动回复上限 5 条） */
async function reply(chatId, isGroup, msgId, content) {
  if (!chatId || !msgId) return;
  const text = String(content);
  const MAXLEN = 700;
  const parts = [];
  if (text.length <= MAXLEN) {
    parts.push(text);
  } else {
    let rest = text.trim();
    while (rest.length) {
      if (rest.length <= MAXLEN || parts.length === 4) {
        /* 第 5 片兜底：再长也截断（msg_id 被动回复最多 5 条） */
        parts.push(rest.length > MAXLEN ? rest.slice(0, MAXLEN) + '\n…（过长截断）' : rest);
        rest = '';
        break;
      }
      let cut = rest.lastIndexOf('\n\n', MAXLEN);
      if (cut < 200) cut = MAXLEN;   /* 找不到段落边界就硬切 */
      parts.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
  }
  const path = isGroup ? '/v2/groups/' + encodeURIComponent(chatId) + '/messages' : '/v2/users/' + encodeURIComponent(chatId) + '/messages';
  for (const p of parts) {
    const n = (msgSeq[msgId] || 0) + 1;
    if (n > 5) {
      /* 官方限制：同一 msg_id 最多被动回复 5 次（分片+限流提示可能累计超限） */
      log('warn', '同一消息回复已达 5 条上限，剩余内容不再发送（QQ 被动回复限制）', String(p).slice(0, 60));
      return;
    }
    msgSeq[msgId] = n;
    if (Object.keys(msgSeq).length > 500) { msgSeq = {}; msgSeq[msgId] = n; }
    try {
      const res = await raw(API + path, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, {}),
        body: JSON.stringify({ content: p, msg_type: 0, msg_id: msgId, msg_seq: n })
      });
      if (res.status !== 200 && res.status !== 202) {
        log('error', '回复失败 HTTP ' + res.status + '：' + res.text.slice(0, 150));
        /* token 可能刚好过期，刷新后重试一次 */
        if (res.status === 401 || res.status === 499) {
          await fetchToken(true);
          await raw(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, body: JSON.stringify({ content: p, msg_type: 0, msg_id: msgId, msg_seq: n }) });
        }
      }
    } catch (e) {
      log('error', '回复异常：' + e.message);
    }
    if (parts.length > 1) await new Promise(function (r) { setTimeout(r, 300); });   /* 分片间隔，防频控 */
  }
}

/* 文件名样例展示：按「完整文件名」拼接，不切断半个名字；超长时减少条目并标注「等N个」。 */
function briefNames(arr, total, maxLen) {
  arr = arr || [];
  maxLen = maxLen || 90;
  const full = total != null ? total : arr.length;
  if (!arr.length) return '';
  let lines = [];
  for (const n of arr) {
    const test = lines.concat([String(n)]).join('、');
    if (test.length > maxLen) break;
    lines.push(String(n));
  }
  if (!lines.length) lines = [String(arr[0]).slice(0, maxLen - 2) + '…'];
  let out = lines.join('、');
  if (full > lines.length) out += ' 等 ' + full + ' 个';
  return out;
}

/* 跳过项压缩：把多条「⏭️片名 / 原因」合并成按片名分组的紧凑汇总，避免同剧多版本刷屏。
 * 输入：skipList 数组；输出：压缩后的字符串（可能多行）。
 * 同剧（片名+年份相同）合并为一条，原因按数量累加；单剧单条则原样保留关键信息。 */
function compressSkips(skipList) {
  if (!skipList || !skipList.length) return '';
  const groups = {};   // key=片名 → {titles:Set, reasons:{原因:数量}, order}
  const order = [];
  skipList.forEach(function (item, idx) {
    const lines = String(item).split('\n');
    const head = lines[0].replace(/^(⏭️|⛔|✅|❌)\s*/, '').trim();
    const key = shortTitle(head) || head;
    const detail = lines.slice(1).join(' ');
    if (!groups[key]) { groups[key] = { reasons: {}, n: 0, sampleTitle: head }; order.push(key); }
    const g = groups[key];
    g.n++;
    // 从 detail 里提取原因+数量（如「TS 视频 30 个 · 110.21 GB」→ 原因"TS视频" 数量30）
    const reasonRe = /(ISO 原盘|TS 视频|小体积视频|非视频|旧年份视频|电影上传超\d+天|电视剧上传超\d+天|命名不规范|文件名信息不全|存量已有|文件名未包含影视名称)/g;
    let mm;
    while ((mm = reasonRe.exec(detail)) !== null) {
      const rsn = mm[1];
      const numM = detail.slice(mm.index).match(/(\d+)\s*个/);
      const cnt = numM ? parseInt(numM[1], 10) : 1;
      g.reasons[rsn] = (g.reasons[rsn] || 0) + cnt;
    }
  });
  const out = [];
  order.forEach(function (key) {
    const g = groups[key];
    const rsn = Object.keys(g.reasons);
    let line = '⏭️ ' + g.sampleTitle;
    if (g.n > 1) line += '（' + g.n + ' 个版本）';
    if (rsn.length) {
      line += '\n　' + rsn.map(function (r) {
        const c = g.reasons[r];
        return r + (c > 1 ? ' ' + c + ' 个' : '');
      }).join('、');
      line += '，已跳过';
    } else if (g.n === 1) {
      // 无结构化原因（如超大包）：取原文第二行精简
      const origin = skipList.find(function (it) { return it.indexOf(g.sampleTitle) >= 0; });
      if (origin) {
        const d = String(origin).split('\n').slice(1).join(' ').trim();
        if (d) line += '\n　' + d.slice(0, 80);
      }
    }
    out.push(line);
  });
  return out.join('\n\n');
}

/* 把行里的数量/容量数字加粗（如「30 个 · 110.21 GB」→「**30** 个 · **110.21 GB**」），
 * 只在 Markdown 卡片里用，纯文本回退不受影响。 */
function boldNums(s) {
  return String(s || '')
    .replace(/(\d+(?:\.\d+)?)\s*(GB|MB|TB|KB)/gi, '**$1 $2**')
    .replace(/(\d+)\s*(个|集|天)/g, '**$1** $2');
}

/* 年份排序：用户规则「名字一样的基本就是同一个年份」——按片名统一年份，
 * 避免同一部片的多个资源因文件名里的 K.2000 / 1982 等数字出现不同年份。 */
let _yearCache = null;
let _nameYear = {};   // 本次求片内构建：纯片名 -> 年份

/* 提取纯片名：去年份、季号、技术词，用于同名聚合 */
function baseName(s) {
  let t = String(s || '')
    .replace(/[（(《][^）)》]*[）)》]/g, '')
    .replace(/第[一二三四五六七八九十\d]+季/g, '')
    .replace(/[Ss]\d{1,2}[Ee]?\d{0,3}/g, '');
  // 只保留开头的连续中文（纯中文名最可靠），如"霹雳游侠 第一季K.2000.1982.S01.1080" → "霹雳游侠"
  const zh = t.match(/^[\s]*[\u4e00-\u9fa5]{2,}/);
  if (zh) return zh[0].replace(/\s/g, '').toLowerCase();
  // 非中文名：去技术串
  return t.replace(/[\s._\-—·:：,，\[\]【】]/g, '')
    .replace(/(蓝光原盘|中文字幕|国语|粤语|全集|电影版|剧场版|WEB|BluRay|REMUX|HDR|4K|1080p|2160p|\d{3,}).*$/i, '')
    .trim().toLowerCase();
}
/* 单条提取年份（括号年份优先，其次标题年份，再 TMDB 缓存） */
function extractYear(it) {
  if (!it) return 0;
  const bracket = String(it.year || '') + ' ' + String(it.title || '') + ' ' + String(it.grp || '');
  const bm = bracket.match(/[（(《](19\d{2}|20\d{2})[)）》]/);
  if (bm) { const n = parseInt(bm[1], 10); if (n >= 1900 && n <= new Date().getFullYear() + 1) return n; }
  const ys = [];
  for (const p of [it.year, it.title, it.grp]) {
    if (!p) continue;
    const found = String(p).match(/\b(19\d{2}|20\d{2})\b/g);
    if (found) found.forEach(function (y) { const n = parseInt(y, 10); if (n >= 1900 && n <= new Date().getFullYear() + 1) ys.push(n); });
  }
  if (ys.length) return Math.max.apply(null, ys);
  try {
    if (!_yearCache) _yearCache = JSON.parse(fs.readFileSync('/workspace/求片目录-tmdb缓存.json', 'utf8'));
    const c = _yearCache[String(it.title || '').replace(/（.*?）|\(.*?\)/g, '').trim()];
    if (c && c.date) { const y = parseInt(String(c.date).slice(0, 4), 10); if (y >= 1900) return y; }
  } catch (e) {}
  return 0;
}
/* 为本次求片的条目构建"片名->年份"统一映射：同名片取出现最多的年份，平局取最新 */
function buildNameYear(items) {
  _nameYear = {};
  const votes = {};
  for (const it of items) {
    const bn = baseName(it.title || it.grp || '');
    const y = extractYear(it);
    if (!bn || !y) continue;
    (votes[bn] = votes[bn] || {})[y] = (votes[bn][y] || 0) + 1;
  }
  for (const bn in votes) {
    const entries = Object.keys(votes[bn]).map(function (y) { return { y: parseInt(y, 10), n: votes[bn][y] }; });
    entries.sort(function (a, b) { return b.n - a.n || b.y - a.y; });   // 票数多优先，平局取新
    _nameYear[bn] = entries[0].y;
  }
}
function yearOfItem(it) {
  if (!it) return 0;
  const bn = baseName(it.title || it.grp || '');
  if (bn && _nameYear[bn]) return _nameYear[bn];   // 同名片统一年份
  return extractYear(it);
}

/* 体积字符串 → 字节数（用于按大小排序）。解析不出返回 0（视为未知，排序时靠后）。 */
function sizeToBytes(s) {
  const m = String(s || '').match(/([\d.]+)\s*(B|KB|MB|GB|TB)/i);
  if (!m) return 0;
  const n = parseFloat(m[1]) || 0;
  const u = m[2].toUpperCase();
  return n * ({ B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 }[u] || 0);
}

/* Markdown 回执：解决纯文本太长排版乱。msg_type=2，2026-04 起全机器人开放、无需模板。
 * 把现有纯文本回执（✅标题 / 💾信息 / 🗑✂️📉📅🏷剔除 / ↳明细）包装成 Markdown：
 *   首行做二级标题，明细行做列表，段落间空行保留。按 1500 字符分片，msg_seq 递增。 */
function plainToMd(text) {
  const lines = String(text || '').split('\n');
  const out = [];
  let title = '', isSkip = false;
  let body = [];   // 卡片正文行（不含标题）
  lines.forEach(function (ln) {
    const t = ln.trim();
    // 首个汇总标题行（✅ / ⏭️ / ❌ / ⛔ 开头，无前导空格）→ 卡片头
    if (!title && /^(✅|⏭️|❌|⛔|ℹ️)/.test(t)) {
      title = t;
      isSkip = /^(⏭️|❌|⛔)/.test(t);
      return;
    }
    body.push(ln);
  });
  // 无标题（异常输入）→ 退回原逻辑
  if (!title) {
    const fb = [];
    lines.forEach(function (ln, idx) {
      if (!ln.trim()) { fb.push(''); return; }
      if (/^\s*↳/.test(ln)) fb.push('  - ' + ln.replace(/^\s*↳\s*/, ''));
      else if (/^\s*[💾🗑✂️📉🛡📅🏷♻️🚫📛]/.test(ln)) fb.push('- ' + ln.trim());
      else fb.push(ln);
    });
    return fb.join('\n');
  }
  // 卡片头（二级标题 + 分割线）
  out.push('## ' + title);
  out.push('***');
  // 正文：用块引用 > 框成卡片主体；明细行转列表项
  body.forEach(function (ln) {
    if (!ln.trim()) { out.push('>'); return; }
    const t = ln.trim();
    if (/^↳/.test(t)) {
      out.push('>   - ' + t.replace(/^↳\s*/, ''));
    } else if (/^(⏭️|✅|❌|⛔)/.test(t)) {
      out.push('> **' + t + '**');   // 每个分享的小标题（多分享时独立成组）
    } else if (/^[💾🗑✂️📉🛡📅🏷♻️🚫📛]/u.test(t)) {
      out.push('> - ' + boldNums(t));   // 剔除行数字加粗，量级一眼可见
    } else if (/^[1-9🔢]/.test(t) || /^[0-9]️⃣/.test(t)) {
      out.push('> **' + t + '**');   // 编号片名行加粗
    } else if (/全部被过滤|超过上限/.test(t)) {
      out.push('> ' + boldNums(t));   // 跳过原因行数字加粗
    } else {
      out.push('> ' + t);
    }
  });
  return out.join('\n');
}

async function replyMd(chatId, isGroup, msgId, content) {
  if (!chatId || !msgId) return;
  const md = plainToMd(content);
  const MAXLEN = 1500;
  const parts = [];
  if (md.length <= MAXLEN) {
    parts.push(md);
  } else {
    let rest = md.trim();
    while (rest.length) {
      if (rest.length <= MAXLEN || parts.length === 4) {
        parts.push(rest.length > MAXLEN ? rest.slice(0, MAXLEN) : rest);
        break;
      }
      let cut = rest.lastIndexOf('\n\n', MAXLEN);
      if (cut < 200) cut = rest.lastIndexOf('\n', MAXLEN);
      if (cut < 200) cut = MAXLEN;
      parts.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
  }
  const path = isGroup ? '/v2/groups/' + encodeURIComponent(chatId) + '/messages' : '/v2/users/' + encodeURIComponent(chatId) + '/messages';
  let sent = 0;
  for (const p of parts) {
    const n = (msgSeq[msgId] || 0) + 1;
    if (n > 5) { log('warn', 'Markdown 回执已达 5 条上限', String(p).slice(0, 50)); return; }
    msgSeq[msgId] = n;
    try {
      let res = await raw(API + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken },
        body: JSON.stringify({ msg_type: 2, markdown: { content: p }, msg_id: msgId, msg_seq: n })
      });
      if (res.status === 401 || res.status === 499) {
        await fetchToken(true);
        res = await raw(API + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken },
          body: JSON.stringify({ msg_type: 2, markdown: { content: p }, msg_id: msgId, msg_seq: n })
        });
      }
      if (res.status === 200 || res.status === 202) sent++;
      else {
        log('error', 'Markdown 回执失败 HTTP ' + res.status + '，回退纯文本：' + res.text.slice(0, 100));
        await reply(chatId, isGroup, msgId, p);   // Markdown 失败回退纯文本
        return;
      }
    } catch (e) {
      log('error', 'Markdown 回执异常：' + e.message);
      await reply(chatId, isGroup, msgId, p);
      return;
    }
    if (parts.length > 1) await new Promise(function (r) { setTimeout(r, 300); });
  }
  if (sent) log('info', 'Markdown 回执已发送（' + sent + ' 片）');
  return sent;
}

/* ---------------- 主动汇报（机器人 → 群） ----------------
 * 转存回馈走被动回复（带 msg_id，不占主动消息额度）；
 * 磁力离线提交与最终离线状态走主动消息。
 * 平台对主动消息有频控：事件先进缓冲，合并后每 3 分钟最多推 1 条。 */

let notifyBuf = [];
let lastPush = 0;
let flushing = false;

function handleNotify(type, data) {
  if (type === 'magnet' || type === 'offline_done' || type === 'offline_degraded' || type === 'offline_giveup' || type === 'release_skip') {
    notifyBuf.push({ type: type, data: data || {}, at: Date.now() });
    if (notifyBuf.length > 200) notifyBuf = notifyBuf.slice(-200);
    log('info', '事件入队 ' + type + '（缓冲 ' + notifyBuf.length + ' 条）', String((data || {}).title || '').slice(0, 30));
  } else {
    log('warn', '忽略未知通知类型 ' + type);
  }
}

function brief(arr, max) {
  let s = arr.slice(0, max || 5).join('\n');
  if (arr.length > (max || 5)) s += '\n…等共 ' + arr.length + ' 个';
  return s;
}

function fmtNotify(list, mode) {
  // mode='magnet' 只输出新磁力链接；mode='status' 只输出离线状态；缺省全输出。目标群由 cfg.askGroup/cfg.pushGroup 配置。
  const m = [], d = [], g = [], v = [], rs = [];
  (list || []).forEach(function (n) {
    const dt = n.data || {};
    const title = String(dt.title || '').slice(0, 50);
    const nm = String(dt.name || '').replace(/^【[^】]*】/, '').slice(0, 45);
    if (n.type === 'magnet') {
      let s = '📥 ' + (title || nm) + (nm && nm !== title ? ' · ' + nm : '');
      if (dt.link) s += '\n' + String(dt.link);   // 磁力链接裸写，不加🔗图标
      m.push(s);
    }
    else if (n.type === 'offline_done') d.push('✅ ' + (title || nm) + (nm && nm !== title ? ' · ' + nm : ''));
    else if (n.type === 'offline_degraded') g.push('⇄ ' + title + ' ' + String(dt.reason || '离线失败/超时') + '，已换备选重试（第 ' + (dt.round || 1) + ' 轮）');
    else if (n.type === 'offline_giveup') v.push('❌ ' + title + '（' + String(dt.reason || '备选已全部尝试') + '）');
    else if (n.type === 'release_skip') {
      // reason 已含上映日期/超期说明；date 单独作为兜底显示，避免重复
      const detail = dt.reason ? String(dt.reason).replace(/，已按规则跳过$/, '')
                               : ('上映 ' + String(dt.date || '未知') + (dt.ageDays != null ? '（' + dt.ageDays + '天前）' : ''));
      rs.push('🗓 ' + title + '（' + detail + '，不离线）');
    }
  });
  const parts = [];
  // 磁力链接单独列，不受 brief 截断（用户要的就是磁力链接本身）
  if (mode !== 'status' && m.length) {
    const mLines = m.slice(0, 6).map(function (x) { return x; });
    parts.push('📥 新磁力 ' + m.length + ' 个：\n' + mLines.join('\n') + (m.length > 6 ? '\n…等共 ' + m.length + ' 个' : ''));
  }
  if (mode !== 'magnet') {
    if (d.length) parts.push('✅ 离线完成 ' + d.length + ' 个：\n' + brief(d, 5));
    if (g.length) parts.push('⇄ 离线换源 ' + g.length + ' 个：\n' + brief(g, 5));
    if (v.length) parts.push('❌ 换源放弃 ' + v.length + ' 个：\n' + brief(v, 5));
    if (rs.length) parts.push('🗓 上映超期跳过 ' + rs.length + ' 个：\n' + brief(rs, 5));
  }
  return parts.join('\n\n');
}

/* 定时撤回：已禁用（用户自己的群，消息不撤回）。
 * 原来求片/转存反馈会在 90 秒后自动撤回，这里统一关闭。 */
function scheduleRecall(gid, messageId, delayMs) {
  return;   // 全局禁用自动撤回
  if (!gid || !messageId) return;
  setTimeout(async function () {
    try {
      if (!accessToken) await fetchToken().catch(function () {});
      const path = '/v2/groups/' + encodeURIComponent(gid) + '/messages/' + encodeURIComponent(messageId);
      let res = await raw(API + path, { method: 'DELETE', headers: { Authorization: 'QQBot ' + accessToken } });
      if (res.status === 401 || res.status === 499) {
        await fetchToken(true);
        res = await raw(API + path, { method: 'DELETE', headers: { Authorization: 'QQBot ' + accessToken } });
      }
      if (res.status === 200 || res.status === 202) log('info', '求片反馈已自动撤回', '');
      else log('warn', '求片反馈撤回失败 HTTP ' + res.status, '');
    } catch (e) { log('warn', '求片反馈撤回异常：' + e.message, ''); }
  }, delayMs || 90000);
}

/* 把群内 115 分享的转存反馈发到固定反馈群（pushGroup，由配置指定），卡片式排版。
 * 失败静默不影响主流程。 */
/* 把长文本按条目边界（\n\n 或 \n）切成 ≤maxChars 的片段，不丢内容。
 * 优先在段落边界切；单段超长再按行切；行仍超长才硬切。 */
function splitByLimit(text, maxChars) {
  const s = String(text || '');
  if (s.length <= maxChars) return [s];
  const parts = [];
  let buf = '';
  // 按段落切（保留分组标题 ### 与条目的完整性）
  const paras = s.split(/\n\n/);
  for (const para of paras) {
    const candidate = buf ? buf + '\n\n' + para : para;
    if (candidate.length <= maxChars) { buf = candidate; continue; }
    if (buf) { parts.push(buf); buf = ''; }
    // 单段超长 → 按行切
    if (para.length > maxChars) {
      let lineBuf = '';
      for (const line of para.split('\n')) {
        const lc = lineBuf ? lineBuf + '\n' + line : line;
        if (lc.length <= maxChars) lineBuf = lc;
        else { if (lineBuf) parts.push(lineBuf); lineBuf = line.slice(0, maxChars); }
      }
      if (lineBuf) buf = lineBuf;
    } else buf = para;
  }
  if (buf) parts.push(buf);
  return parts;
}

/* 发送一条卡片（带 token 重试 + 可选撤回），返回 message_id */
async function sendCardOnce(card, gid, recallMs) {
  const path = '/v2/groups/' + encodeURIComponent(gid) + '/messages';
  const body = JSON.stringify({ msg_type: 2, markdown: { content: card } });
  let res = await raw(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, body: body });
  if (res.status === 401 || res.status === 499) {
    await fetchToken(true);
    res = await raw(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, body: body });
  }
  if (res.status === 200 || res.status === 202) {
    let sentId = '';
    try { sentId = JSON.parse(res.text).id || ''; } catch (e) {}
    if (recallMs) scheduleRecall(gid, sentId, recallMs);
    return { ok: true, id: sentId };
  }
  return { ok: false, status: res.status };
}

async function mirrorToPushGroup(msg, title, footer, plain, targetGroup, isRawCard, recallMs) {
  const gid = targetGroup || cfg.pushGroup;
  if (!gid || !msg) return;
  try {
    await fetchToken().catch(function () {});
    const fullMsg = String(msg);
    let cards = [];
    if (isRawCard) {
      // 完整 Markdown 卡片：按长度分片，每片带标题（第2片起标注「续」）
      const MAX = 2800;   // 留余量，QQ markdown 单条上限约 4000
      const head = String(title || '🎬 求片反馈');
      const rawMsg = fullMsg;
      // 从正文里剥离首行标题（如果调用方已带），避免重复
      const bodyStart = rawMsg.indexOf('\n');
      const bodyPart = bodyStart >= 0 ? rawMsg.slice(bodyStart + 1).replace(/^\n+/, '') : rawMsg;
      const chunks = splitByLimit(bodyPart, MAX - 30);
      chunks.forEach(function (ch, i) {
        cards.push('## ' + head + (chunks.length > 1 ? '（' + (i + 1) + '/' + chunks.length + '）' : '') + '\n\n' + ch);
      });
    } else if (plain) {
      // 求片反馈文本：卡片式（## 大标题 + 分组 + 连续引用块 >）
      const out = [];
      let prevQuote = false;
      fullMsg.split('\n').forEach(function (l) {
        const s = l.replace(/\s+$/, '');
        if (s.trim() === '') {
          if (prevQuote) { out.push('>'); prevQuote = true; }
          return;
        }
        if (s.indexOf('### ') === 0) { out.push(s); prevQuote = false; return; }
        out.push('> ' + s); prevQuote = true;
      });
      while (out.length && out[out.length - 1] === '>') out.pop();
      cards.push('## ' + (title || '🎬 求片反馈') + '\n\n' + out.join('\n'));
    } else {
      // 转存反馈：卡片式（## 标题 + 正文转引用 >）
      const bodyLines = fullMsg.split('\n').map(function (l) { return l.trim() ? '> ' + l : ''; });
      cards.push('## ' + (title || '📡 转存反馈') + '\n\n' + bodyLines.join('\n') + (footer ? '\n\n***\n' + footer : ''));
    }
    // 逐片发送（间隔 800ms，防频控）
    let sent = 0, failed = 0;
    for (let i = 0; i < cards.length; i++) {
      const r = await sendCardOnce(cards[i], gid, recallMs);
      if (r.ok) sent++; else { failed++; log('warn', '反馈分片 ' + (i + 1) + '/' + cards.length + ' 发送失败 HTTP ' + r.status, ''); }
      if (i < cards.length - 1) await new Promise(function (res) { setTimeout(res, 800); });
    }
    log('info', '反馈已发送 → 群 ' + String(gid).slice(0, 12) + ' | ' + sent + '/' + cards.length + ' 片 | 标题：' + (title || '转存反馈') + (recallMs ? ' | ' + (recallMs / 1000) + 's后撤回' : ''), '');
  } catch (e) { log('warn', '反馈卡片异常：' + e.message, ''); }
}

function pushTargets() {
  // 主动汇报固定目标群（由配置指定）。
  // 用独立配置 pushGroup，不影响 cfg.groups（消息接收白名单）。
  if (cfg.pushGroup) return [cfg.pushGroup];
  if (cfg.groups && cfg.groups.length) return cfg.groups.slice();
  const now = Date.now();
  return Object.keys(cfg.activeGroups).filter(function (g) { return now - cfg.activeGroups[g] < 7 * 86400000; });
}

/* 私聊主动消息（发给机器人主人）：C2C 接口 /v2/users/{openid}/messages */
async function pushPrivate(content, openid) {
  if (!openid) return { sent: 0, reason: 'no_openid' };
  if (!cfg.appId || !cfg.secret || !cfg.on) return { sent: 0, reason: 'off' };
  await fetchToken().catch(function () {});
  const path1 = '/v2/users/' + encodeURIComponent(openid) + '/messages';
  /* C2C 私聊用纯文本(msg_type:0)：实测官方对私聊 markdown(msg_type:2) 返回「无效markdown content」400。
   * 把 markdown 标记转成纯文本排版。 */
  const plain = String(content)
    .replace(/^##\s*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/^\s*-\s+/gm, '  · ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const body = JSON.stringify({ content: plain.slice(0, 1000), msg_type: 0 });
  try {
    let res = await raw(API + path1, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, body: body });
    if (res.status === 401 || res.status === 499) {
      await fetchToken(true);
      res = await raw(API + path1, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, body: body });
    }
    if (res.status === 200 || res.status === 202) return { sent: 1 };
    log('error', '私聊汇总发送失败 HTTP ' + res.status + '：' + res.text.slice(0, 150), openid.slice(0, 12));
    return { sent: 0, reason: 'http_' + res.status };
  } catch (e) {
    log('error', '私聊汇总异常：' + e.message, openid.slice(0, 12));
    return { sent: 0, reason: 'exception' };
  }
}

async function pushToGroups(content, targetOverride) {
  const targets = targetOverride || pushTargets();   // 可指定目标群（磁力→旧群，状态→新群）
  if (!targets.length) {
    log('info', '主动汇报未发送：还没有记住的群（群友在群里发条消息即可）', String(content).slice(0, 60));
    return { sent: 0, reason: 'no_group' };
  }
  let sent = 0;
  for (const gid of targets) {
    const path1 = '/v2/groups/' + encodeURIComponent(gid) + '/messages';
    const body = JSON.stringify({ content: String(content).slice(0, 1000), msg_type: 0 });
    try {
      let res = await raw(API + path1, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, body: body });
      if (res.status === 401 || res.status === 499) {
        await fetchToken(true);
        res = await raw(API + path1, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, body: body });
      }
      if (res.status === 200 || res.status === 202) sent++;
      else log('error', '主动汇报失败 HTTP ' + res.status + '：' + res.text.slice(0, 150), gid);
    } catch (e) {
      log('error', '主动汇报异常：' + e.message, gid);
    }
    await new Promise(function (r) { setTimeout(r, 800); });
  }
  return { sent: sent };
}

async function flushNotify() {
  if (flushing || !notifyBuf.length) return;
  const sincePush = Math.round((Date.now() - lastPush) / 1000);
  if (Date.now() - lastPush < 30 * 60000) {
    log('debug', '推送节流中（距上次 ' + sincePush + 's，缓冲 ' + notifyBuf.length + ' 条）');
    return;
  }
  log('debug', 'flush 触发：缓冲 ' + notifyBuf.length + ' 条，距上次推送 ' + sincePush + 's');
  flushing = true;
  const buf = notifyBuf;
  notifyBuf = [];
  try {
    if (!cfg.appId || !cfg.secret || !cfg.on) return;
    await fetchToken().catch(function () {});
    // 分流：磁力链接→askGroup；离线状态→pushGroup（均由配置指定）
    const magnetList = buf.filter(function (n) { return n.type === 'magnet'; });
    const statusList = buf.filter(function (n) { return n.type !== 'magnet'; });
    let anySent = 0;
    const magnetTarget = cfg.askGroup || cfg.pushGroup;   // 磁力链接推送目标群（配置）
    const magnetText = fmtNotify(magnetList, 'magnet');
    if (magnetText && magnetTarget) {
      const r1 = await pushToGroups(magnetText, [magnetTarget]);
      anySent += r1.sent || 0;
      log('info', '磁力链接已推送到群（' + magnetList.length + ' 条）', magnetText.slice(0, 60));
    }
    const statusText = fmtNotify(statusList, 'status');
    if (statusText) {
      const r2 = await pushToGroups(statusText);   // 走 pushTargets → pushGroup（配置）
      anySent += r2.sent || 0;
      log('info', '离线状态已推送到反馈群（' + statusList.length + ' 条）', statusText.slice(0, 60));
    }
    lastPush = Date.now();
    if (!anySent && magnetList.length + statusList.length) notifyBuf = buf.concat(notifyBuf);   // 全失败：放回缓冲重试
  } catch (e) {
    log('error', 'flushNotify 异常：' + e.message);
    notifyBuf = buf.concat(notifyBuf);
  } finally {
    flushing = false;
  }
}

async function notifyTest(text) {
  await fetchToken(true).catch(function () {});
  const r = await pushToGroups(String(text || '📡 资源库机器人主动汇报通道测试成功！'));
  if (r.sent) lastPush = Date.now();
  return r;
}

/* ---------------- 每日转存汇总 ----------------
 * 每天固定时间把当天转存/跳过统计发一次到群，避免被刷屏淹没。
 * 开头 @指定QQ（写文本保证可搜索）+ 若抓到该成员 openid 则真正 @。 */
function buildDailySummary() {
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const logs = cfg.log || [];
  let okShares = 0, okFiles = 0, okBytes = 0;
  const skipReasons = {};
  const titles = [];
  logs.forEach(function (e) {
    const at = Number(e.at) || 0;
    if (at < dayStart) return;
    const m = String(e.msg || '');
    const sm = /转存成功\s+(\d+)\s+个文件\s+([\d.]+)\s*(GB|MB|TB)/.exec(m);
    if (sm) {
      okShares++; okFiles += parseInt(sm[1], 10);
      const sz = parseFloat(sm[2]) * (sm[3] === 'TB' ? 1024 * 1024 : sm[3] === 'GB' ? 1024 : 1);
      okBytes += sz * 1024 * 1024;
      const t = String(e.detail || '').split('|')[0].trim();
      if (t) titles.push(t);
    }
    if (m.indexOf('已全部跳过') >= 0) {
      let reason = '其他';
      if (m.indexOf('存量已有') >= 0) reason = '存量重复';
      else if (m.indexOf('ISO') >= 0) reason = 'ISO原盘';
      else if (m.indexOf('上传超') >= 0) reason = '上传超期';
      else if (m.indexOf('旧年份') >= 0) reason = '旧年份';
      else if (m.indexOf('小体积') >= 0) reason = '小体积';
      else if (m.indexOf('信息不全') >= 0) reason = '信息不全';
      else if (m.indexOf('无名') >= 0 || m.indexOf('文件名未包含') >= 0) reason = '无名';
      else if (m.indexOf('TS') >= 0) reason = 'TS视频';
      else if (m.indexOf('非视频') >= 0) reason = '非视频';
      skipReasons[reason] = (skipReasons[reason] || 0) + 1;
    }
  });
  const skipTotal = Object.values(skipReasons).reduce(function (a, b) { return a + b; }, 0);
  const ds = cfg.dailySummary || {};
  const atQq = String(ds.atQq || '');
  // 找 @目标 的 openid：优先用显式绑定，其次从 memberOpenids 猜（需对方发过言）
  const atOpenid = String(ds.atOpenid || '');
  const atHead = atQq ? '@' + atQq + ' ' : '';
  let text = '## 📊 每日转存汇总（' + (now.getMonth() + 1) + '/' + now.getDate() + '）\n\n';
  text += atHead + '\n\n';
  text += '✅ 转存成功 **' + okShares + '** 个分享 · ' + okFiles + ' 个文件 · ' + L115.fmtSize(okBytes) + '\n';
  text += '⏭️ 跳过 **' + skipTotal + '** 个';
  const rk = Object.keys(skipReasons).sort(function (a, b) { return skipReasons[b] - skipReasons[a]; });
  if (rk.length) text += '（' + rk.map(function (k) { return k + ' ' + skipReasons[k]; }).join('、') + '）';
  if (titles.length) {
    text += '\n\n📥 今日入库：\n';
    titles.slice(0, 12).forEach(function (t) { text += '- ' + t.slice(0, 40) + '\n'; });
    if (titles.length > 12) text += '- …另有 ' + (titles.length - 12) + ' 个';
  }
  return { text: text, atOpenid: atOpenid, okShares: okShares, skipTotal: skipTotal };
}

/* 发 Markdown 主动消息到群（msg_type=2），支持 <@openid> 真正 @ 人 */
async function pushMarkdownToGroups(content) {
  if (!cfg.appId || !cfg.secret || !cfg.on) return { sent: 0, reason: 'off' };
  const targets = pushTargets();
  if (!targets.length) return { sent: 0, reason: 'no_group' };
  await fetchToken().catch(function () {});
  let sent = 0;
  for (const gid of targets) {
    const path1 = '/v2/groups/' + encodeURIComponent(gid) + '/messages';
    const body = JSON.stringify({ content: String(content).slice(0, 4000), msg_type: 2 });
    try {
      let res = await raw(API + path1, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, body: body });
      if (res.status === 401 || res.status === 499) {
        await fetchToken(true);
        res = await raw(API + path1, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'QQBot ' + accessToken }, body: body });
      }
      if (res.status === 200 || res.status === 202) sent++;
      else log('error', '汇总Markdown发送失败 HTTP ' + res.status + '：' + res.text.slice(0, 120), gid);
    } catch (e) { log('error', '汇总Markdown异常：' + e.message, gid); }
    await new Promise(function (r) { setTimeout(r, 800); });
  }
  return { sent: sent };
}

async function sendDailySummary() {
  try {
    const s = buildDailySummary();
    const ds = cfg.dailySummary || {};
    let text = s.text;
    let privateSent = 0, groupSent = 0;
    /* 方式1（首选）：私聊发给主人 openid——不被群消息淹没 */
    if (ds.sendPrivate !== false && cfg.ownerOpenid) {
      // 私聊里不用 @（就发给本人），去掉独立的 @QQ 行（可能有尾部空格）
      let privateText = text.replace(/^@[^\n]*\n+/m, '').replace(/^@[^\n]+$/m, '').replace(/\n{3,}/g, '\n\n');
      const pr = await pushPrivate(privateText, cfg.ownerOpenid);
      privateSent = pr.sent;
    }
    /* 方式2（兜底）：发群里 + 文本@QQ（保证可搜索）+ 抓到openid则真@ */
    let groupText = text;
    if (s.atOpenid) groupText = text.replace('@' + String(ds.atQq || '') + ' ', '<@' + s.atOpenid + '> ');
    const gr = await pushMarkdownToGroups(groupText);
    groupSent = gr.sent;
    log('info', '每日汇总已发送（成功' + s.okShares + '/跳过' + s.skipTotal + '，私聊' + privateSent + '·群' + groupSent + '）' + (cfg.ownerOpenid ? ' 已私聊主人' : ' 未抓到主人openid(仅群发)'), '');
    return { ok: true, privateSent: privateSent, groupSent: groupSent, hasOwner: !!cfg.ownerOpenid, summary: s };
  } catch (e) {
    log('error', '每日汇总发送异常：' + e.message, '');
    return { ok: false, error: e.message };
  }
}

async function maybeDailySummary() {
  const ds = cfg.dailySummary || {};
  if (!ds.enabled || !cfg.on) return;
  const now = new Date();
  const todayKey = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
  if (ds.lastDate === todayKey) return;              // 今天已发
  if (now.getHours() < (Number(ds.hour) || 21)) return;  // 未到点
  ds.lastDate = todayKey;
  save();
  await sendDailySummary();
}

async function onMessage(type, d) {
  const isGroup = type !== 'C2C_MESSAGE_CREATE';
  const isBulk = type === 'GROUP_MESSAGE_CREATE';   // 全量群消息（平台开启「接收所有消息」后），无需 @
  /* 调试：记录所有入站消息的类型、发送者、原始内容（排查求片反馈来源） */
  const dbgAuthor = (d.author && (d.author.member_openid || d.author.user_openid || d.author.nickname)) || '';
  log('debug', '入站 ' + type + ' from=' + String(dbgAuthor).slice(0, 16) + ' content=' + JSON.stringify(String(d.content || '').slice(0, 80)), String(d.group_openid || '').slice(0, 10));
  const msgId = String(d.id || '');
  const chatId = isGroup ? String(d.group_openid || '') : String(d.user_openid || (d.author && d.author.user_openid) || '');
  const rawContent = String(d.content || '');
  const atBot = /<@!?[0-9a-fA-F]{8,}>/.test(rawContent) || /<@!?\d+>/.test(rawContent);  // 是否 @了机器人（openid 为十六进制）
  const text = rawContent.replace(/<@!?[0-9a-fA-F]+>/g, '').replace(/<@!?\d+>/g, '').trim();

  /* 记录群成员 member_openid（官方 API 的 @ 只能用 openid，不能用 QQ 号）。
   * 让需要被 @ 的人（如 153272457）先在群里发一条消息，这里就会记下它的 openid，
   * 之后每日汇总即可用 <@openid> @ 到它。 */
  if (isGroup && d.author) {
    const mo = String(d.author.member_openid || '');
    if (mo) {
      cfg.memberOpenids = cfg.memberOpenids || {};
      cfg.memberOpenids[mo] = Date.now();
      /* 记录昵称/QQ号（若事件下发）→ 便于按名字锁定要 @ 的人（如资源机器人「无声」） */
      const nick = String(d.author.nickname || d.author.nick || d.author.name || '');
      const qq = String(d.author.user_id || d.author.qq || '');
      if (nick || qq) {
        cfg.memberInfo = cfg.memberInfo || {};
        cfg.memberInfo[mo] = { nick: nick, qq: qq, at: Date.now() };
      }
    }
  }
  /* 捕获私聊（主人）openid：官方机器人私聊也要 openid，主人发一条私聊即可记下，
   * 之后每日汇总直接私聊发给主人，避免群消息刷屏看不到。 */
  if (!isGroup && d.author) {
    const uo = String(d.author.user_openid || d.user_openid || '');
    if (uo && uo !== cfg.ownerOpenid) {
      cfg.ownerOpenid = uo;
      log('info', '已捕获私聊主人 openid（每日汇总将私聊发送）', uo.slice(0, 12) + '...');
      save();
    }
  }

  /* 空文本探针：记录完整消息结构（卡片/合并转发/图片附件），用于定位链接藏在哪个字段。
   * 记录全部字段名 + 关键字段内容（url/content/attachments），脱敏掉 author 等无关项。 */
  if (!text) {
    const probe = {
      type: type,
      keys: Object.keys(d),
      content: d.content,
      message_type: d.message_type,
      attachments: (d.attachments || []).map(function (a) {
        return { content_type: a.content_type, filename: a.filename, url: a.url, size: a.size, width: a.width, height: a.height,
                 // 保留所有可能的 URL 字段
                 http_url: a.http_url, file_url: a.file_url };
      })
    };
    // 也记录其他可能含卡片数据的字段
    ['ark', 'embed', 'message_scene', 'message_ext'].forEach(function (k) { if (d[k] != null) probe[k] = d[k]; });
    log('info', '收到空文本/富媒体消息（完整结构探针）type=' + type + ' attach=' + (d.attachments ? d.attachments.length : 0),
      JSON.stringify(probe).slice(0, 2000));
  }

  if (msgId) {
    if (recent.has(msgId)) return;
    recent.set(msgId, Date.now());
    pruneRecent();
  }
  /* 记忆发过消息的群 openid：主动汇报（离线提交/最终状态）发给这些群 */
  if (isGroup && chatId) {
    cfg.activeGroups[chatId] = Date.now();
    const gk = Object.keys(cfg.activeGroups);
    if (gk.length > 50) {
      gk.sort(function (a, b) { return cfg.activeGroups[a] - cfg.activeGroups[b]; });
      gk.slice(0, gk.length - 50).forEach(function (k) { delete cfg.activeGroups[k]; });
    }
    save();
  }
  if (isGroup && cfg.groups.length && !cfg.groups.includes(String(d.group_openid))) return;

  const links = L115.parseShareLinks(text);
  if (!links.length) {
    /* 非 115 网盘链接（百度/夸克/阿里等）：友好提示一次，防刷屏（同群 60 秒内只提示一次） */
    const OTHER_DRIVE = /(pan\.baidu\.com\/s\/|aliyundrive\.com|alipan\.com|pan\.quark\.cn|pan\.xunlei\.com|cloud\.189\.cn|caiyun\.139\.com)/i;
    if (OTHER_DRIVE.test(text)) {
      const key = 'oth_' + chatId;
      const now = Date.now();
      otherDriveTip = otherDriveTip || {};
      if (!otherDriveTip[key] || now - otherDriveTip[key] > 60000) {
        otherDriveTip[key] = now;
        await mirrorToPushGroup('ℹ️ 检测到非 115 网盘的分享链接（如百度/夸克/阿里云盘），本机器人只支持 115 分享链接的自动转存，该链接已忽略。');
      }
      return;
    }
    if (isBulk && !atBot) return;                        // 全量群消息：没链接且没@机器人 → 静默
    /* 被 @ 但没有链接：把文本当剧名 → 查影库反馈真链接（只反馈不转存）。
     * 帮助/用法/菜单等保留原提示。求片限速：同群 20 秒内只处理一次，防刷屏。 */
    if (text && !/^帮助$|^用法$|^菜单$/.test(text)) {
      // 反馈/吐槽句识别：含"链接/无效/失效/分享的/全是"等词且文本较长 → 不是求片，忽略
      // 避免把"XX分享的是YY链接 全是无效链接"这类吐槽误当剧名求片
      const feedbackish = /链接|无效|失效|分享的|全是|不能用|打不开|过期|骗人|垃圾/.test(text);
      if (feedbackish && text.length > 15) {
        log('debug', '疑似反馈/吐槽，跳过求片：' + String(text).slice(0, 40), '');
        return;
      }
      // 是否明确要求磁力：文本含"磁力/magnet/bt种子/种子"等，才在有网盘时也提供磁力
      const wantMagnet = /磁力|magnet|bt种子|种子链接|要bt|要torrent/i.test(text);
      // 剔除求片指令词（整体优先，避免"磁力链接"只去掉"磁力"残留"链接"）
      const name = text.replace(/^(精确搜索|搜索|求片|找)\s*/i, '')
        .replace(/磁力链接|磁力|magnet|bt种子|种子链接|链接|要bt|要torrent/gi, '')
        .trim().slice(0, 40);
      if (name.length >= 2) {
        // 无限速：群友@求片立即反馈（反馈只发新群，不在原群刷屏）
        log('info', '求片查询: ' + name, isGroup ? '群消息' : '私聊');
        // 求片：不套任何规则，影库里有什么就提供什么（宽松匹配 + 全部版本）
        const info = await LYK.lookupLinks(name, { strict: true });   // 群内求片默认精确搜索：不认子串模糊，避免"镖人：风起大漠"误命中"镖人2023"
        const netdisk = [];    // 网盘类资源
        const magnets = [];    // 磁力类资源

        if (info && info.found && info.url) {
          const resList = info.resources || [{
            film: String(info.item && info.item.title || name), year: info.item && info.item.year || '',
            url: info.url, pin: info.pin, provider: info.provider, size: info.size,
            resolution: info.resolution, expiry: info.expiry
          }];
          resList.forEach(function (x) {
            const url = String(x.url || '').trim();
            // 影库里也有磁力链接（provider="磁力链接"），不能当网盘显示：转入磁力组
            if (/^magnet:/i.test(url)) {
              const title = (x.film || name) + (x.year ? '（' + x.year + '）' : '');
              magnets.push({
                title: x.title ? String(x.title).slice(0, 60) : title,
                meta: [x.size].filter(Boolean).join(' · '),
                size: x.size || '', url: url, pin: '', extra: '',
                date: '', grp: title + '〔影库收录〕'
              });
              return;
            }
            netdisk.push({
              title: (x.film || name) + (x.year ? '（' + x.year + '）' : ''),
              // 115 链接不重复标"115 网盘"；非115（夸克/百度等）才标来源，便于识别
              meta: [(/115/i.test(String(x.provider || '')) ? '' : x.provider), x.resolution, x.size].filter(Boolean).join(' · '),
              size: x.size, url: url, pin: x.pin,
              extra: [x.title ? String(x.title).slice(0, 28) : ''].filter(Boolean).join('\n')
            });
          });
        }
        // 扩充源：不太灵站点磁力（模糊搜索——搜出几部剧就推几部，每部按剧分组）
        // 本地库 + 在线库磁力全部查询（与网盘一起推送，由 searchMagnetsGrouped 聚合去重）
        let magnetQueried = false;
        async function queryMagnets() {
          if (magnetQueried) return;
          magnetQueried = true;
          try {
            const groups = await L115.searchMagnetsGrouped(name, 1000);
            groups.forEach(function (g) {
              g.magnets.forEach(function (m) {
                magnets.push({
                  title: m.name,
                  meta: [m.definition, m.size].filter(Boolean).join(' · '),
                  size: m.size, url: m.magnet, pin: '', extra: '', date: m.date || '', grp: g.title + (g.year ? '（' + g.year + '）' : '')
                });
              });
            });
          } catch (e) { /* 磁力补充失败静默 */ }
        }
        // 用户规则：本地库+在线库的网盘链接和磁力链接全部推送，无需带"磁力"二字
        await queryMagnets();

        // 扩充源：不太灵站点网盘链接（115/夸克/光鸭/迅雷等，全部取）
        try {
          const nets = await L115.searchNetdisks(name);
          nets.filter(function (x) { return /115/i.test(x.type || x.label); }).forEach(function (x) {   // 只显示115网盘链接
            netdisk.push({
              title: x.name,
              meta: x.label,
              size: '', url: x.url, pin: x.pin, extra: ''
            });
          });
        } catch (e) { /* 网盘补充失败静默 */ }

        // 补充源2：本地Excel索引（Grab4K + LGNB 合集）
        try {
          const locals = LYK.lookupLocalIndex(name, 30);   // 本地库多取
          locals.forEach(function (x) {
            netdisk.push({
              title: name,
              meta: '',                                   // 不显示来源分类（Grab4K 电影区等），已是115链接无需标注
              size: '', url: x.url, pin: x.pin, extra: ''
            });
          });
        } catch (e) { /* 本地索引失败静默 */ }

        // 补充源3：电影大包索引（104个大包/4.2万作品目录）
        try {
          const pkgs = LYK.lookupPkgIndex(name, 10);   // 大包多取
          pkgs.forEach(function (x) {
            netdisk.push({
              title: name,
              meta: '大包：' + String(x.pkg || '').slice(0, 30),   // 已是115链接，不再重复"115 网盘"
              size: '', url: x.url, pin: x.pin, extra: ''
            });
          });
        } catch (e) { /* 大包索引失败静默 */ }

        // 用户规则：网盘 + 磁力全部推送，不再丢弃任何一组
        // （wantMagnet 仅用于"未找到"分支的提示文案区分）
        const noNetdisk = netdisk.length === 0;

        // 用户规则：按年份降序，最新上映的排前面；同年份再按大小升序 / 更新时间降序
        const bySize = function (a, b) {
          const sa = sizeToBytes(a.size), sb = sizeToBytes(b.size);
          if (!sa && !sb) return 0;
          if (!sa) return 1;
          if (!sb) return -1;
          return sa - sb;
        };
        const byYearSize = function (a, b) {
          const ya = yearOfItem(a), yb = yearOfItem(b);
          if (ya !== yb) return yb - ya;      // 年份降序（新在前，无年份0排最后）
          return bySize(a, b);
        };
        const byYearDate = function (a, b) {
          const ya = yearOfItem(a), yb = yearOfItem(b);
          if (ya !== yb) return yb - ya;      // 年份降序
          return String(b.date || '').localeCompare(String(a.date || ''));   // 同年份按更新时间降序
        };
        // 磁力按 btih 去重：同一资源可能被影库和不太灵同时返回，只保留信息更全的一条
        // （不太灵带 date/画质/大小，优先；影库"QQ群收录"信息少，遇到重复时剔除）
        function btih(u) {
          const m = /^magnet:\?xt=urn:btih:([0-9a-f]{40})/i.exec(String(u || '').trim());
          return m ? m[1].toLowerCase() : null;
        }
        const seenHash = {};
        const dedupMagnets = [];
        // 先收有更新时间/画质的（不太灵），再收影库的，保证重复时前者胜出
        const orderedMagnets = magnets.slice().sort(function (a, b) {
          const ra = (a.date ? 1 : 0) + (a.meta && /GB|MB|TB|P/i.test(a.meta) ? 1 : 0);
          const rb = (b.date ? 1 : 0) + (b.meta && /GB|MB|TB|P/i.test(b.meta) ? 1 : 0);
          return rb - ra;
        });
        orderedMagnets.forEach(function (m) {
          const h = btih(m.url);
          if (h) { if (seenHash[h]) return; seenHash[h] = 1; }
          dedupMagnets.push(m);
        });
        magnets.length = 0;
        dedupMagnets.forEach(function (m) { magnets.push(m); });
        // 构建片名→年份统一映射（同名片同年份），供排序使用
        buildNameYear(netdisk.concat(magnets));
        netdisk.sort(byYearSize);
        magnets.sort(byYearDate);

        // 求片反馈：网盘（精确·大小升序）+ 磁力（模糊·按剧分组·每组更新时间降序），带序号
        const askGroup = cfg.askGroup || cfg.pushGroup;
        const groups = [];
        if (netdisk.length) {
          groups.push({ label: '### 📦 网盘链接 · ' + netdisk.length + ' 个', items: netdisk, type: 'netdisk' });
        }
        // 磁力按剧分组：每组一个标题，让人一眼看出搜出几部剧；组按年份降序（新剧在前）
        if (magnets.length) {
          const grpMap = {};
          magnets.forEach(function (m) { const k = m.grp || '其他'; (grpMap[k] = grpMap[k] || []).push(m); });
          const groupNames = Object.keys(grpMap).sort(function (a, b) {
            const ya = yearOfItem({ title: a }), yb = yearOfItem({ title: b });
            if (ya !== yb) return yb - ya;
            return grpMap[b].length - grpMap[a].length;   // 同年份按资源数降序
          });
          const totalG = groupNames.length;
          let gi = 0;
          for (const gname of groupNames) {
            gi++;
            groups.push({
              label: '### 🧲 ' + gname + ' · ' + grpMap[gname].length + ' 个〔剧 ' + gi + '/' + totalG + '〕',
              items: grpMap[gname], type: 'magnet'
            });
          }
        }
        if (groups.length) {
          let seq = 0;
          // 统一走「连续引用块」样式：所有条目都进引用块，竖线贯穿整卡
          const blocks = groups.map(function (g) {
            const isMagnet = g.type === 'magnet';
            const items = g.items.map(function (it) {
              seq++;
              const lines = [];
              lines.push((isMagnet ? '**' + seq + '. ' + it.title + '**' : seq + '. ' + it.title));
              if (it.meta) lines.push(it.meta);
              let u = String(it.url || '');
              if (it.pin && !/[?&]password=/i.test(u)) {
                u += (u.indexOf('?') >= 0 ? '&' : '?') + 'password=' + encodeURIComponent(it.pin);
              }
              if (u) lines.push((isMagnet ? '🧲 ' : '') + u);
              if (it.extra) lines.push(it.extra);
              return lines.join('\n');
            });
            return g.label + '\n\n' + items.join('\n\n');
          }).join('\n\n');
          // 整体转连续引用块：空行用「>」保持竖线不断
          const out = [];
          let prevQuote = false;
          blocks.split('\n').forEach(function (l) {
            if (l.trim() === '') { if (prevQuote) { out.push('>'); prevQuote = true; } return; }
            if (l.indexOf('### ') === 0) { out.push(l); prevQuote = false; return; }
            out.push('> ' + l); prevQuote = true;
          });
          while (out.length && out[out.length - 1] === '>') out.pop();
          // 顶部提示：搜出几部剧
          const magnetGroupCount = groups.filter(function (g) { return g.type === 'magnet'; }).length;
          const banner = magnetGroupCount > 1 ? '> 🔎 磁力模糊搜索：共找到 **' + magnetGroupCount + ' 部**相关剧集，已按剧分组↓\n\n' : '';
          const card = '## 🎬 求片反馈\n\n' + banner + out.join('\n');
          mirrorToPushGroup(card, null, null, true, askGroup, true, 90000);   // 求片反馈90秒后自动撤回
        } else {
          // 网盘和磁力都没找到
          const tip = '📚 未找到《' + name + '》的资源（网盘和磁力都没有）';
          mirrorToPushGroup(tip, '🎬 求片反馈', null, true, askGroup, false, 90000);   // 90秒后撤回
        }
      }
      return;
    }
    await mirrorToPushGroup('发送 115 分享链接（可带密码），我会自动转存到「' + shareFolderName() + '」文件夹；或 @我 + 剧名求片。');
    return;
  }

  /* 一条消息可能带多个链接：全部处理，已转存过的跳过。
   * 「要ISO」豁免：消息带「要ISO/要原盘」时，本次不过滤 ISO 且忽略已转存记录。
   * 防投毒规则：videoOnlyGroups 里的群只转存视频文件，其余自动剔除（无豁免，硬规则） */
  const forceIso = /要\s*iso|要原盘|收原盘/i.test(text);
  const videoOnly = isGroup && cfg.videoOnlyGroups.indexOf(chatId) >= 0;
  const maxShareSize = cfg.maxShareSize;
  const pending = links.filter(function (l) { return forceIso || !cfg.done[l.share_code]; });
  /* 立即占位 done：防同秒多条消息携带同一分享时重复入队重复处理（失败时回滚释放） */
  pending.forEach(function (l) { cfg.done[l.share_code] = Date.now(); });
  if (pending.length) { pruneDone(); save(); }
  const skipped = links.length - pending.length;
  if (!pending.length) {
    await mirrorToPushGroup('⏭️ 这条消息里的 ' + links.length + ' 个分享之前都已转存过。');
    return;
  }
  log('info', '收到 ' + pending.length + ' 个 115 分享' + (skipped ? '（跳过已存 ' + skipped + ' 个）' : '') + (pending.some(function (l) { return l.receive_code; }) ? '（带密码）' : ''), isGroup ? '群消息' : '私聊');

  /* 编号键帽 1️⃣~9️⃣，超 10 用 🔟/▪️（模块顶层定义，见 cap/friendlyErr） */

  queue = queue.then(async function () {
    /* 转存回馈优先走被动回复（msg_id，不占每日主动消息额度）；无 msg_id 或失败才走主动汇报 */
    const feedback = async function (txt) {
      let sent = 0;
      if (msgId) { try { sent = await replyMd(chatId, isGroup, msgId, txt) || 0; } catch (e) { sent = 0; } }
      if (!sent) await mirrorToPushGroup(txt);
    };
    const okList = [], skipList = [], failList = [];
    let hitThrottle = false;
    const waits = [60, 180, 300, 600];   /* 限流重试间隔 1min→3min→5min→10min */
    for (let i = 0; i < pending.length; i++) {
      const lk = pending[i];
      let r = null, failMsg = '';
      for (let t = 0; t <= waits.length; t++) {
        if (t > 0) {
          if (!hitThrottle) {
            hitThrottle = true;
            await mirrorToPushGroup('⏳ 115 临时限流，正在自动重试（最长约 20 分钟），完成后我会回复结果。');
          }
          log('warn', '115 限流，' + waits[t - 1] + 's 后自动重试（第 ' + t + '/' + waits.length + ' 次）', lk.share_code);
          await new Promise(function (rr) { setTimeout(rr, waits[t - 1] * 1000); });
        }
        try { r = await L115.saveShare({ share_code: lk.share_code, receive_code: lk.receive_code, skipIso: !forceIso && cfg.skipIso, skipTs: cfg.skipTs, skipNoTitle: cfg.skipNoTitle, minVideoSize: cfg.minVideoSize, minYear: cfg.minYear, movieDays: cfg.movieDays, tvDays: cfg.tvDays, videoOnly: videoOnly, maxShareSize: maxShareSize, autoRename: cfg.autoRename, stockDedup: cfg.stockDedup }); break; }
        catch (e) {
          failMsg = String(e.message);
          if (!/HTTP (40[35]|429|418)/.test(failMsg)) break;   /* 非限流错误不再重试 */
        }
      }
      if (r && (r.releaseRejected || r.doubanRejected)) {
        /* 严格规则：上映日期不符 / 不在豆瓣片单 → 整包跳过，记 done 防重复 */
        cfg.done[lk.share_code] = Date.now();
        pruneDone();
        save();
        const why = r.releaseRejected
          ? ('上映日期不符规则（' + (r.releaseReason || r.releaseDate || '超期') + '）')
          : ('不在豆瓣热门片单（' + (r.doubanReason || '') + '）');
        log('info', '严格规则跳过：' + why, r.title || lk.share_code);
        skipList.push('⏭️ ' + shortTitle(r.title || lk.share_code) + '\n　' + why + '，已按规则跳过');
      } else if (r && r.saved === 0 && r.oversize > 0) {
        /* 超大包：整个分享超过大小上限，跳过 */
        cfg.done[lk.share_code] = Date.now();
        pruneDone();
        save();
        log('info', '分享总大小超限，已跳过（' + L115.fmtSize(r.oversize) + ' > 上限 ' + L115.fmtSize(r.limitUsed) + '）', r.title || lk.share_code);
        skipList.push('⛔ ' + shortTitle(r.title || lk.share_code) + '\n　分享总大小 ' + L115.fmtSize(r.oversize) + ' 超过上限 ' + L115.fmtSize(r.limitUsed) + '，已按规则跳过');
      } else if (r && r.saved === 0 && r.noTitle > 0) {
        /* 全部文件名不含影视名称：记 done，群内公示跳过 */
        cfg.done[lk.share_code] = Date.now();
        pruneDone();
        save();
        log('info', '文件名全部不含影视名称，已跳过（' + r.noTitle + ' 个 · ' + L115.fmtSize(r.noTitleSize) + '）', r.title || lk.share_code);
        let nl = '⏭️ ' + shortTitle(r.title || lk.share_code) + '\n　文件名未包含影视名称（' + r.noTitle + ' 个视频 · ' + L115.fmtSize(r.noTitleSize) + '），无法归档，已按规则跳过';
        if (r.noTitleSample && r.noTitleSample.length) nl += '\n　　↳ ' + briefNames(r.noTitleSample, r.noTitle, 80);
        skipList.push(nl);
      } else if (r && r.saved === 0 && (r.skipped > 0 || r.tsSkipped > 0 || r.smallSkipped > 0 || r.videoOnly > 0 || r.fmtSkipped > 0 || r.yearSkipped > 0 || r.unfriendly > 0 || r.incomplete > 0 || r.stockDup > 0)) {
        /* 全部为 ISO 原盘 / TS 视频流 / 非视频文件：记 done 防重复处理，提示跳过（不记 fail） */
        cfg.done[lk.share_code] = Date.now();
        pruneDone();
        save();
        const parts = [];
        if (r.fmtSkipped > 0) parts.push('非 mkv/mp4 格式 ' + r.fmtSkipped + ' 个');
        if (r.skipped > 0) parts.push('ISO 原盘 ' + r.skipped + ' 个 · ' + L115.fmtSize(r.skippedSize));
        if (r.tsSkipped > 0) parts.push('TS 视频 ' + r.tsSkipped + ' 个 · ' + L115.fmtSize(r.tsSkippedSize));
        if (r.smallSkipped > 0) parts.push('小体积视频 ' + r.smallSkipped + ' 个 · ' + L115.fmtSize(r.smallSkippedSize));
        if (r.videoOnly > 0) parts.push('非视频 ' + r.videoOnly + ' 个 · ' + L115.fmtSize(r.videoOnlySize));
        if (r.yearSkipped > 0) parts.push((r.recencySkipped === r.yearSkipped ? (r.recencyIsTv ? '电视剧上传超' + (r.recencyTvDays || 365) + '天' : '电影上传超' + (r.recencyMovieDays || 365) + '天') : '旧年份视频') + ' ' + r.yearSkipped + ' 个 · ' + L115.fmtSize(r.yearSkippedSize) + (r.yearFound && r.yearFound.length ? '（检出 ' + r.yearFound.join('、') + '）' : ''));
        if (r.unfriendly > 0) parts.push('命名不规范 ' + r.unfriendly + ' 个 · ' + L115.fmtSize(r.unfriendlySize));
        if (r.incomplete > 0) parts.push('文件名信息不全 ' + r.incomplete + ' 个 · ' + L115.fmtSize(r.incompleteSize));
        if (r.stockDup > 0) parts.push('存量已有 ' + r.stockDup + ' 个 · ' + L115.fmtSize(r.stockDupSize));
        const skipReason = '全部被过滤（' + parts.join('，') + '），已按规则跳过';
        log('info', '已全部跳过：' + skipReason, r.title || lk.share_code);
        skipList.push('⏭️ ' + shortTitle(r.title || lk.share_code) + '\n　' + skipReason);
      } else if (r && r.saved > 0) {
        cfg.done[lk.share_code] = Date.now();
        pruneDone();
        save();
        log('ok', '转存成功 ' + r.files + ' 个文件 ' + L115.fmtSize(r.size) + (r.skipped ? '（剔除 ISO ' + r.skipped + ' 个 ' + L115.fmtSize(r.skippedSize) + '）' : ''), r.title || lk.share_code);
        /* 排版：编号键帽 + 标题行 / 💾 信息行 / 🗑 剔除行（条目间由汇总处加空行） */
        let line = cap(okList.length) + ' ' + shortTitle(r.title || lk.share_code);
        line += '\n　💾 ' + r.files + ' 个文件 · ' + L115.fmtSize(r.size);
        if (r.skipped > 0) {
          line += '\n　🗑 已剔除 ' + r.skipped + ' 个 ISO 原盘（' + L115.fmtSize(r.skippedSize) + '）';
          if (r.skippedNames && r.skippedNames.length) line += '\n　　↳ ' + briefNames(r.skippedNames, r.skipped);
        }
        if (r.tsSkipped > 0) {
          line += '\n　✂️ 已剔除 ' + r.tsSkipped + ' 个 TS 视频文件（' + L115.fmtSize(r.tsSkippedSize) + '）';
          if (r.tsSkippedNames && r.tsSkippedNames.length) line += '\n　　↳ ' + briefNames(r.tsSkippedNames, r.tsSkipped);
        }
        if (r.smallSkipped > 0) {
          line += '\n　📉 已剔除 ' + r.smallSkipped + ' 个小体积视频（' + L115.fmtSize(r.smallSkippedSize) + '，单文件 < ' + L115.fmtSize(r.minVidUsed) + '）';
          if (r.smallSkippedNames && r.smallSkippedNames.length) line += '\n　　↳ ' + briefNames(r.smallSkippedNames, r.smallSkipped);
        }
        if (r.videoOnly > 0) {
          line += '\n　🛡 已剔除 ' + r.videoOnly + ' 个非视频文件（' + L115.fmtSize(r.videoOnlySize) + '，防投毒规则）';
          if (r.videoOnlyNames && r.videoOnlyNames.length) line += '\n　　↳ ' + briefNames(r.videoOnlyNames, r.videoOnly);
        }
        if (r.yearSkipped > 0) {
          const yReason = (r.recencySkipped === r.yearSkipped)
            ? (r.recencyIsTv ? '电视剧上传超 ' + (r.recencyTvDays || 365) + ' 天' : '电影上传超 ' + (r.recencyMovieDays || 365) + ' 天')
            : ('年份早于 ' + (r.minYearUsed || 0) + (r.yearFound && r.yearFound.length ? '，检出 ' + r.yearFound.join('、') : ''));
          line += '\n　📅 已剔除 ' + r.yearSkipped + ' 个视频（' + yReason + ' · ' + L115.fmtSize(r.yearSkippedSize) + '）';
          if (r.yearSkippedNames && r.yearSkippedNames.length) line += '\n　　↳ ' + briefNames(r.yearSkippedNames, r.yearSkipped);
        }
        if (r.noTitle > 0) {
          line += '\n　🏷 已剔除 ' + r.noTitle + ' 个无名视频（' + L115.fmtSize(r.noTitleSize) + '，只有集数无片名）';
          if (r.noTitleSample && r.noTitleSample.length) line += '\n　　↳ ' + briefNames(r.noTitleSample, r.noTitle);
        }
        if (r.unfriendly > 0) {
          line += '\n　🚫 已剔除 ' + r.unfriendly + ' 个命名不规范视频（' + L115.fmtSize(r.unfriendlySize) + '，方括号堆砌无有效片名）';
          if (r.unfriendlySample && r.unfriendlySample.length) line += '\n　　↳ ' + briefNames(r.unfriendlySample, r.unfriendly);
        }
        if (r.incomplete > 0) {
          line += '\n　📛 已剔除 ' + r.incomplete + ' 个信息不全视频（' + L115.fmtSize(r.incompleteSize) + '，缺片名/年份/集季）';
          if (r.incompleteSample && r.incompleteSample.length) line += '\n　　↳ ' + briefNames(r.incompleteSample, r.incomplete);
        }
        if (r.stockDup > 0) {
          line += '\n　♻️ 已剔除 ' + r.stockDup + ' 个存量已有的集数（' + L115.fmtSize(r.stockDupSize) + '，12月1日前已入库）';
          if (r.stockDupSample && r.stockDupSample.length) line += '\n　　↳ ' + briefNames(r.stockDupSample, r.stockDup);
        }
        okList.push(line);
      } else if (r && r.saved === 0) {
        /* 兜底：saveShare 正常返回但 0 文件（如全部非 mkv/mp4 被格式过滤光）→ 跳过，不算成功、不算失败 */
        cfg.done[lk.share_code] = Date.now();
        pruneDone();
        save();
        let why = '';
        if (r.fmtSkipped > 0) why = '全部非 mkv/mp4 格式（' + r.fmtSkipped + ' 个已剔除）';
        else if (r.releaseReason) why = '上映日期不符规则（' + r.releaseReason + '）';
        log('info', '无可转存文件，已跳过：' + (why || '无符合条件的文件'), r.title || lk.share_code);
        skipList.push('⏭️ ' + shortTitle(r.title || lk.share_code) + '\n　' + (why || '没有符合规则的文件') + '，已按规则跳过');
      } else {
        delete cfg.done[lk.share_code];   /* 失败回滚占位：允许用户重发重试 */
        save();
        log('error', '转存失败：' + failMsg, lk.share_code);
        failList.push('❌ ' + lk.share_code + ' ' + friendlyErr(failMsg).slice(0, 80));
      }
      if (i < pending.length - 1) await new Promise(function (rr) { setTimeout(rr, 1500); });   /* 多链接间隔 1.5s */
    }
    if (okList.length) {
      /* 成功置顶+跳过折叠：成功项完整展示，跳过的压成一行分类汇总，避免刷屏淹没入库结果 */
      let msg = '✅ 已转存 ' + okList.length + ' 个分享 → 「' + shareFolderName() + '」\n\n' + okList.join('\n\n');
      if (skipList.length) {
        // 紧凑多行列表：每剧一行「• 剧名 — 原因」，不用 ⏭️（会被 markdown 渲染成小图标挤成一坨）
        const skipLines = compressSkips(skipList).split('\n\n').map(function (blk) {
          const ls = blk.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
          if (!ls.length) return '';
          const name = ls[0].replace(/^(⏭️|⛔)\s*/, '').trim();
          const reason = (ls[1] || '').replace(/，已跳过$/, '').trim();
          return '　· ' + name + (reason ? ' — ' + reason : '');
        }).filter(Boolean).slice(0, 8);   // 最多列8部，更多则汇总
        msg += '\n\n⏭️ 另跳过 ' + skipList.length + ' 个：\n' + skipLines.join('\n');
        if (skipList.length > 8) msg += '\n　· …等 ' + skipList.length + ' 个';
      }
      if (skipped && !forceIso) msg += '\n\n⏭️ 之前已转存 ' + skipped + ' 个，跳过';
      if (failList.length) msg += '\n\n' + failList.join('\n\n');
      if (msg.length > 7000) msg = msg.slice(0, 7000) + '\n…（内容过长已截断）';   /* Markdown 5 片 × 1500 容量 */
      // 转存状态反馈只发到反馈群（原群不回执，按用户要求）
      await feedback(msg);
    } else if (skipList.length) {
      /* 提示语按实际剔除原因动态生成——不再一律说"想收原盘带要ISO"（TS/年份/存量等场景会误导） */
      let tip = '';
      const allSkip = skipList.join(' ');
      if (/TS 视频/.test(allSkip) && !/ISO 原盘/.test(allSkip)) {
        tip = '💡 这批主要是 TS 视频流被剔除。TS 不便播放且体积大，如需保留请告诉我调整规则';
      } else if (/存量已有/.test(allSkip)) {
        tip = '💡 这批在 12月1日前的存量里已经有了，按去重规则跳过';
      } else if (/上传超|旧年份/.test(allSkip)) {
        tip = '💡 这批上映/上传日期超期（所有视频资源>365天），按时间窗口规则跳过';
      } else if (/小体积/.test(allSkip)) {
        tip = '💡 这批视频单文件小于 500MB，按小体积规则剔除';
      } else if (/ISO 原盘/.test(allSkip)) {
        tip = '💡 想收原盘的话，重新发链接并在消息里带上「要ISO」';
      } else if (/文件名信息不全|命名不规范|文件名未包含/.test(allSkip)) {
        tip = '💡 这批文件名缺少片名/年份/集季，刮削软件识别不了，按命名规则跳过';
      }
      let msg = '⏭️ ' + skipList.length + ' 个分享全部跳过\n\n' + compressSkips(skipList);
      if (tip) msg += '\n\n' + tip;
      if (skipped && !forceIso) msg += '\n\n之前已转存 ' + skipped + ' 个，跳过';
      if (failList.length) msg += '\n\n' + failList.join('\n\n');
      // 转存状态反馈只发到反馈群（原群不回执）
      await feedback(msg);
    } else if (failList.length && failList.every(function (f) { return /HTTP 40[35]/.test(f); })) {
      await feedback('❌ 转存失败：115 限流较久未解除（已自动重试 4 次）。稍后把链接再发一次即可，我会重新处理。');
    } else {
      await feedback('❌ 转存失败：' + failList.join('\n').slice(0, 200));
    }
  });
  await queue;
}

/* ---------------- 配置与状态 ---------------- */

/* 分享转存的目标目录名（与磁力离线的「待归档」分开，用户要求 2026-12-19） */
function shareFolderName() {
  try {
    const st = L115.status() || {};
    return String(st.shareFolder || '资源库转存');
  } catch (e) { return '资源库转存'; }
}

function mask(s) { s = String(s || ''); return s.length <= 6 ? s.replace(/.(?=.{2})/g, '*') : s.slice(0, 4) + '****' + s.slice(-4); }

function status() {
  return {
    on: cfg.on,
    hardDisabled: hardDisabled(),
    appId: mask(cfg.appId),
    botQq: cfg.botQq,
    groups: cfg.groups.length,
    connected: connected,
    skipIso: cfg.skipIso,
    skipTs: cfg.skipTs,
    skipNoTitle: cfg.skipNoTitle,
    minVideoSize: cfg.minVideoSize,
    minYear: cfg.minYear,
    movieDays: cfg.movieDays,
    tvDays: cfg.tvDays,
    autoRename: cfg.autoRename,
    stockDedup: cfg.stockDedup,
    dailySummary: cfg.dailySummary,
    ownerOpenid: cfg.ownerOpenid ? cfg.ownerOpenid.slice(0, 12) + '...' : '',
    memberOpenids: Object.keys(cfg.memberOpenids || {}).length,
    maxShareSize: cfg.maxShareSize,
    videoOnlyGroups: cfg.videoOnlyGroups.length,
    done: Object.keys(cfg.done).length,
    log: cfg.log.slice(0, 30)
  };
}

function setConfig(body) {
  body = body || {};
  if (body.appId != null) cfg.appId = String(body.appId).trim();
  if (body.secret != null && body.secret) cfg.secret = String(body.secret).trim();
  if (body.botQq != null) cfg.botQq = String(body.botQq).trim();
  if (Array.isArray(body.groups)) cfg.groups = body.groups.map(String).filter(Boolean).slice(0, 50);
  if (Array.isArray(body.videoOnlyGroups)) cfg.videoOnlyGroups = body.videoOnlyGroups.map(String).filter(Boolean).slice(0, 20);
  if (body.skipIso != null) cfg.skipIso = body.skipIso === true;
  if (body.skipTs != null) cfg.skipTs = body.skipTs === true;
  if (body.skipNoTitle != null) cfg.skipNoTitle = body.skipNoTitle === true;
  if (body.minVideoSize != null) cfg.minVideoSize = Number(body.minVideoSize) || 0;   // 0 = 不限
  if (body.minYear != null) cfg.minYear = Number(body.minYear) || 0;   // 0 = 不限
  if (body.movieDays != null) cfg.movieDays = Number(body.movieDays) || 0;   // 电影上传日期窗口天数，0=不限
  if (body.tvDays != null) cfg.tvDays = Number(body.tvDays) || 0;            // 电视剧上传/更新日期窗口天数，0=不限
  if (body.autoRename != null) cfg.autoRename = body.autoRename === true;    // 转存后自动规范化命名
  if (body.stockDedup != null) cfg.stockDedup = body.stockDedup === true;     // 存量去重开关
  if (body.dailySummary != null && typeof body.dailySummary === 'object') {
    const d = body.dailySummary;
    if (d.enabled != null) cfg.dailySummary.enabled = d.enabled === true;
    if (d.hour != null) cfg.dailySummary.hour = Math.min(23, Math.max(0, Number(d.hour) || 21));
    if (d.atQq != null) cfg.dailySummary.atQq = String(d.atQq || '');
    if (d.atOpenid != null) cfg.dailySummary.atOpenid = String(d.atOpenid || '');
    if (d.lastDate != null) cfg.dailySummary.lastDate = String(d.lastDate || '');
    if (d.sendPrivate != null) cfg.dailySummary.sendPrivate = d.sendPrivate === true;
  }
  if (body.ownerOpenid != null) cfg.ownerOpenid = String(body.ownerOpenid || '');   // 手动指定主人 openid（免抓私聊）
  /* 清除指定分享码的 done 记录，允许重发重试（规则修复后可重新处理） */
  if (Array.isArray(body.clearDone) && body.clearDone.length) {
    body.clearDone.forEach(function (sc) { delete cfg.done[String(sc)]; });
    log('info', '已清除 done 记录：' + body.clearDone.join(','), '');
  }
  if (body.maxShareSize != null) cfg.maxShareSize = Number(body.maxShareSize) || 0;   // 0 = 不限
  if (body.on != null && !hardDisabled()) cfg.on = body.on === true;   // 硬禁用时忽略开机请求
  save();
  if (cfg.on && !hardDisabled()) {
    retryDelay = 3000;
    /* 先关旧连接再连，避免旧 ws 未断时出现双连接、消息重复处理 */
    stopHeartbeat();
    if (ws) { try { ws.close(); } catch (e) { /* */ } ws = null; connected = false; }
    connect();
  }
  else { stopHeartbeat(); if (ws) { try { ws.close(); } catch (e) { /* */ } ws = null; connected = false; } }
  return status();
}

function start() {
  load();
  if (cfg.on && !hardDisabled()) connect();
  setInterval(function () { flushNotify().catch(function () {}); }, 60000);   // 每分钟看一眼：有事件且距上次推送 ≥3 分钟就发
  /* 每日汇总：每 10 分钟检查一次是否到点（默认21点），当天只发一次 */
  setInterval(function () { maybeDailySummary().catch(function () {}); }, 10 * 60000);
  setTimeout(function () { maybeDailySummary().catch(function () {}); }, 60000);  // 启动1分钟后也查一次
  /* token 定期自刷新（2h 有效，30 分钟刷一次） */
  setInterval(function () { if (cfg.on) fetchToken().catch(function () {}); }, 30 * 60000);
}

module.exports = { start: start, status: status, setConfig: setConfig, handleNotify: handleNotify, notifyTest: notifyTest, flushNotify: flushNotify, fmtNotify: fmtNotify, sendDailySummary: sendDailySummary, buildDailySummary: buildDailySummary };
