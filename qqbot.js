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

const DATA_DIR = process.env.SYNC_DIR || path.join(__dirname, 'server-data');
const CFG_FILE = path.join(DATA_DIR, 'qqbot.json');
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
  cfg.log = cfg.log || [];
  cfg.activeGroups = cfg.activeGroups || {};   // 记住发过消息的群 openid（主动汇报目标）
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
    fs.writeFileSync(tmp, JSON.stringify(cfg));
    fs.renameSync(tmp, CFG_FILE);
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
  if (!cfg.on) return;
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
  if (!cfg.on || !cfg.appId || !cfg.secret) return;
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
  const keys = Object.keys(cfg.done);
  if (keys.length <= MAX_DONE) return;
  keys.sort(function (a, b) { return cfg.done[a] - cfg.done[b]; });
  keys.slice(0, keys.length - MAX_DONE).forEach(function (k) { delete cfg.done[k]; });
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
}

/* ---------------- 主动汇报（机器人 → 群） ----------------
 * 转存回馈走被动回复（带 msg_id，不占主动消息额度）；
 * 磁力离线提交与最终离线状态走主动消息。
 * 平台对主动消息有频控：事件先进缓冲，合并后每 3 分钟最多推 1 条。 */

let notifyBuf = [];
let lastPush = 0;
let flushing = false;

function handleNotify(type, data) {
  if (type === 'magnet' || type === 'offline_done' || type === 'offline_degraded' || type === 'offline_giveup') {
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

function fmtNotify(list) {
  const m = [], d = [], g = [], v = [], rs = [];
  (list || []).forEach(function (n) {
    const dt = n.data || {};
    const title = String(dt.title || '').slice(0, 50);
    const nm = String(dt.name || '').replace(/^【[^】]*】/, '').slice(0, 45);
    if (n.type === 'magnet') m.push('📥 ' + (title || nm) + (nm && nm !== title ? ' · ' + nm : ''));
    else if (n.type === 'offline_done') d.push('✅ ' + (title || nm) + (nm && nm !== title ? ' · ' + nm : ''));
    else if (n.type === 'offline_degraded') g.push('⇄ ' + title + ' ' + String(dt.reason || '离线失败/超时') + '，已换备选重试（第 ' + (dt.round || 1) + ' 轮）');
    else if (n.type === 'offline_giveup') v.push('❌ ' + title + '（' + String(dt.reason || '备选已全部尝试') + '）');
    else if (n.type === 'release_skip') rs.push('🗓 ' + title + '（上映 ' + String(dt.date || '?') + '，' + (dt.ageDays != null ? dt.ageDays + '天前' : '超' + (dt.window || 365) + '天') + '，不离线）');
  });
  const parts = [];
  if (m.length) parts.push('📥 已提交 115 离线 ' + m.length + ' 个：\n' + brief(m, 5));
  if (d.length) parts.push('✅ 离线完成 ' + d.length + ' 个：\n' + brief(d, 5));
  if (g.length) parts.push('⇄ 离线换源 ' + g.length + ' 个：\n' + brief(g, 5));
  if (v.length) parts.push('❌ 换源放弃 ' + v.length + ' 个：\n' + brief(v, 5));
  if (rs.length) parts.push('🗓 上映超期跳过 ' + rs.length + ' 个：\n' + brief(rs, 5));
  return parts.join('\n\n');
}

function pushTargets() {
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

async function pushToGroups(content) {
  const targets = pushTargets();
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
  if (Date.now() - lastPush < 3 * 60000) {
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
    const text = fmtNotify(buf);
    if (!text) return;
    const r = await pushToGroups(text);
    lastPush = Date.now();
    if (r.sent) log('info', '已推送主动汇报（' + buf.length + ' 条事件 → ' + r.sent + ' 个群）', text.slice(0, 100));
    else if (r.reason !== 'no_group') notifyBuf = buf.concat(notifyBuf);   // 发送失败：放回缓冲下轮重试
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
  const msgId = String(d.id || '');
  const chatId = isGroup ? String(d.group_openid || '') : String(d.user_openid || (d.author && d.author.user_openid) || '');
  const text = String(d.content || '').replace(/<@!?\d+>/g, '').trim();

  /* 记录群成员 member_openid（官方 API 的 @ 只能用 openid，不能用 QQ 号）。
   * 让需要被 @ 的人（如 153272457）先在群里发一条消息，这里就会记下它的 openid，
   * 之后每日汇总即可用 <@openid> @ 到它。 */
  if (isGroup && d.author) {
    const mo = String(d.author.member_openid || '');
    if (mo) {
      cfg.memberOpenids = cfg.memberOpenids || {};
      cfg.memberOpenids[mo] = Date.now();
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

  /* 空文本探针：卡片/富媒体消息在官方 API 下 content 通常为空——记录特征字段辅助判断能否解析出链接 */
  if (!text && (d.attachments || d.content === '')) {
    log('info', '收到空文本消息（疑似卡片/富媒体）type=' + type + ' attach=' + (d.attachments ? d.attachments.length : 0) + ' keys=' + Object.keys(d).join(','),
      String(JSON.stringify(d.attachments || '')).slice(0, 100));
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
        if (msgId) await reply(chatId, isGroup, msgId, 'ℹ️ 检测到非 115 网盘的分享链接（如百度/夸克/阿里云盘），本机器人只支持 115 分享链接的自动转存，该链接已忽略。');
      }
      return;
    }
    if (isBulk) return;                                  // 全量群消息：没有链接一律静默
    /* 被 @ 但没有链接：给一句使用提示 */
    if (text && !/^帮助$|^用法$|^菜单$/.test(text)) return;
    await reply(chatId, isGroup, msgId, '发送 115 分享链接（可带密码），我会自动转存到「待归档」文件夹。');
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
    await reply(chatId, isGroup, msgId, '⏭️ 这条消息里的 ' + links.length + ' 个分享之前都已转存过。');
    return;
  }
  log('info', '收到 ' + pending.length + ' 个 115 分享' + (skipped ? '（跳过已存 ' + skipped + ' 个）' : '') + (pending.some(function (l) { return l.receive_code; }) ? '（带密码）' : ''), isGroup ? '群消息' : '私聊');

  /* 编号键帽 1️⃣~9️⃣，超 10 用 🔟/▪️（模块顶层定义，见 cap/friendlyErr） */

  queue = queue.then(async function () {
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
            await reply(chatId, isGroup, msgId, '⏳ 115 临时限流，正在自动重试（最长约 20 分钟），完成后我会回复结果。');
          }
          log('warn', '115 限流，' + waits[t - 1] + 's 后自动重试（第 ' + t + '/' + waits.length + ' 次）', lk.share_code);
          await new Promise(function (rr) { setTimeout(rr, waits[t - 1] * 1000); });
        }
        try { r = await L115.saveShare({ share_code: lk.share_code, receive_code: lk.receive_code, skipIso: !forceIso && cfg.skipIso, skipTs: cfg.skipTs, skipNoTitle: cfg.skipNoTitle, minVideoSize: cfg.minVideoSize, minYear: cfg.minYear, movieDays: cfg.movieDays, tvDays: cfg.tvDays, videoOnly: videoOnly, maxShareSize: maxShareSize, autoRename: cfg.autoRename, stockDedup: cfg.stockDedup }); break; }
        catch (e) {
          failMsg = String(e.message);
          if (!/HTTP 40[35]/.test(failMsg)) break;   /* 非限流错误不再重试 */
        }
      }
      if (r && r.saved === 0 && r.oversize > 0) {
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
      } else if (r && r.saved === 0 && (r.skipped > 0 || r.tsSkipped > 0 || r.smallSkipped > 0 || r.videoOnly > 0 || r.yearSkipped > 0 || r.unfriendly > 0 || r.incomplete > 0 || r.stockDup > 0)) {
        /* 全部为 ISO 原盘 / TS 视频流 / 非视频文件：记 done 防重复处理，提示跳过（不记 fail） */
        cfg.done[lk.share_code] = Date.now();
        pruneDone();
        save();
        const parts = [];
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
      } else if (r) {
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
      let msg = '✅ 已转存 ' + okList.length + ' 个分享 → 「待归档」\n\n' + okList.join('\n\n');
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
      await replyMd(chatId, isGroup, msgId, msg);   // 转存回执走 Markdown，排版清爽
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
      await replyMd(chatId, isGroup, msgId, msg);
    } else if (failList.length && failList.every(function (f) { return /HTTP 40[35]/.test(f); })) {
      await reply(chatId, isGroup, msgId, '❌ 转存失败：115 限流较久未解除（已自动重试 4 次）。稍后把链接再发一次即可，我会重新处理。');
    } else {
      await reply(chatId, isGroup, msgId, '❌ 转存失败：' + failList.join('\n').slice(0, 200));
    }
  });
  await queue;
}

/* ---------------- 配置与状态 ---------------- */

function mask(s) { s = String(s || ''); return s.length <= 6 ? s.replace(/.(?=.{2})/g, '*') : s.slice(0, 4) + '****' + s.slice(-4); }

function status() {
  return {
    on: cfg.on,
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
  if (body.on != null) cfg.on = body.on === true;
  save();
  if (cfg.on) {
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
  if (cfg.on) connect();
  setInterval(function () { flushNotify().catch(function () {}); }, 60000);   // 每分钟看一眼：有事件且距上次推送 ≥3 分钟就发
  /* 每日汇总：每 10 分钟检查一次是否到点（默认21点），当天只发一次 */
  setInterval(function () { maybeDailySummary().catch(function () {}); }, 10 * 60000);
  setTimeout(function () { maybeDailySummary().catch(function () {}); }, 60000);  // 启动1分钟后也查一次
  /* token 定期自刷新（2h 有效，30 分钟刷一次） */
  setInterval(function () { if (cfg.on) fetchToken().catch(function () {}); }, 30 * 60000);
}

module.exports = { start: start, status: status, setConfig: setConfig, handleNotify: handleNotify, notifyTest: notifyTest, sendDailySummary: sendDailySummary, buildDailySummary: buildDailySummary };
