/* 资源库站点服务
 * 1) 提供网页静态文件（白名单，避免把同步数据目录暴露出去）
 * 2) 提供磁力同步接口：同一分享链接下的设备共用一个池，复制即上传、打开即拉取
 *
 * 数据落在 server-data/ 下的 JSON 文件，按分享码哈希分桶，重启后仍在。
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const L115 = require('./lib115');
const QQBOT = require('./qqbot');

const ROOT = __dirname;
const DATA_DIR = process.env.SYNC_DIR || path.join(ROOT, 'server-data');
const PORT = Number(process.env.PORT) || 3000;
const MAX_ITEMS_PER_PUSH = 500;
const MAX_PULL = 5000;
const MAX_BODY = 1024 * 1024;

fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------------- 同步存储 ---------------- */
const buckets = new Map(); // id -> { items: Map, timer }

function bucketFile(id) { return path.join(DATA_DIR, 'sync-' + id + '.json'); }

function bucketId(raw) {
  const s = String(raw || '').trim();
  if (s.length < 4 || s.length > 128) return '';
  if (!/^[A-Za-z0-9_-]+$/.test(s)) return '';
  return crypto.createHash('sha256').update('reslib:' + s).digest('hex').slice(0, 32);
}

function hashOf(magnet) {
  const m = /btih:([a-z0-9]+)/i.exec(String(magnet || ''));
  return m ? m[1].toLowerCase() : '';
}

function loadBucket(id) {
  if (buckets.has(id)) return buckets.get(id);
  const b = { items: new Map(), timer: null };
  let fixed = false;
  try {
    const obj = JSON.parse(fs.readFileSync(bucketFile(id), 'utf8'));
    if (obj && obj.items) {
      Object.keys(obj.items).forEach(k => {
        const it = obj.items[k];
        if (it && !it.hash && it.magnet && hashOf(it.magnet)) { it.hash = hashOf(it.magnet); fixed = true; }
        b.items.set(k, it);
      });
    }
  } catch (e) { /* 首次为空 */ }
  buckets.set(id, b);
  if (fixed) scheduleSave(id, b);
  return b;
}

function scheduleSave(id, b) {
  if (b.timer) return;
  b.timer = setTimeout(() => {
    b.timer = null;
    const obj = { items: {} };
    b.items.forEach((v, k) => { obj.items[k] = v; });
    try {
      const tmp = bucketFile(id) + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(obj));
      fs.renameSync(tmp, bucketFile(id));
    } catch (e) {
      console.error('[sync] 写盘失败', e.message);
    }
  }, 300);
}

function str(v, n) { return String(v == null ? '' : v).slice(0, n); }

function cleanItem(o) {
  if (!o || typeof o !== 'object') return null;
  const magnet = str(o.magnet, 2048);
  if (!/^magnet:\?/i.test(magnet)) return null;
  const key = str(o.key, 200).trim();
  if (!key) return null;
  const hash = str(o.hash, 80) || hashOf(magnet);
  return {
    key,
    hash,
    idcode: str(o.idcode, 40),
    seedId: str(o.seedId, 40),
    title: str(o.title, 200),
    seedName: str(o.seedName, 300),
    size: str(o.size, 40),
    quality: str(o.quality, 40),
    magnet,
    savedAt: Number(o.savedAt) || Date.now()
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch (e) { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

/* ---------------- 115 离线转存接口 ---------------- */

async function handle115(req, res, url) {
  const p = url.pathname;
  const tok = String(req.headers['x-res-token'] || '');
  const configured = !!L115.token();
  const authed = configured && tok === L115.token();

  /* 首次绑定：服务器还没配过 Cookie 时，允许不带 token 配置 */
  if (p === '/api/115/config' && req.method === 'POST') {
    if (configured && !authed) return sendJson(res, 403, { error: '需要绑定码' });
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    try {
      const r = await L115.setConfig(body.cookie);
      return sendJson(res, 200, { ok: true, token: r.token, user: r.user });
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }

  /* 115 二维码登录：用户不用提供 Cookie，手机 115 App 扫码即可自动绑定（首次免 token） */
  if (p === '/api/115/qrlogin/token' && req.method === 'GET') {
    try { return sendJson(res, 200, { ok: true, qr: await L115.qrLoginToken() }); }
    catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  if (p === '/api/115/qrlogin/status' && req.method === 'GET') {
    try {
      const u = url.searchParams.get('uid'), t = url.searchParams.get('time'), s = url.searchParams.get('sign');
      if (!u || !t || !s) return sendJson(res, 400, { error: '缺少 uid/time/sign' });
      return sendJson(res, 200, Object.assign({ ok: true }, await L115.qrLoginStatus(u, t, s)));
    } catch (e) { return sendJson(res, 400, { error: e.message }); }
  }
  if (p === '/api/115/qrlogin/confirm' && req.method === 'POST') {
    if (configured && !authed) return sendJson(res, 403, { error: '需要绑定码' });
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    try {
      const r = await L115.qrLoginConfirm(body.uid);
      const bound = await L115.setConfig(r.cookie);   // 复用现有校验+保存+生成绑定码
      return sendJson(res, 200, { ok: true, uid: r.uid, token: bound.token, user: bound.user });
    } catch (e) { return sendJson(res, 400, { error: e.message }); }
  }

  /* 未配置时 status 放行，让页面显示引导 */
  if (p === '/api/115/status' && req.method === 'GET') {
    if (configured && !authed) return sendJson(res, 403, { error: '需要绑定码', needToken: true });
    return sendJson(res, 200, L115.status());
  }

  /* 页面打开时静默续传站点登录 token：不要求绑定码，
   * 但 lib115 会校验 JWT 结构与 app_id，防止乱写破坏监控 */
  if (p === '/api/115/site-token' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    return sendJson(res, 200, { ok: L115.setSiteToken(body.token) });
  }

  /* 站点登录态到期时间（公开只读，页面据此引导续登） */
  if (p === '/api/115/site-exp' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, exp: L115.siteExp() });
  }

  if (!authed) return sendJson(res, 403, { error: '需要绑定码' });

  /* AI 兜底续登：拉一张登录算式验证码（图 base64 直接返回） */
  if (p === '/api/115/ai-captcha' && req.method === 'GET') {
    try {
      const cap = await L115.fetchLoginCaptcha();
      return sendJson(res, 200, { ok: true, key: cap.key, mime: cap.mime, img: cap.img.toString('base64') });
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }
  /* AI 兜底续登：提交算式答案，成功后 token 立即生效（进程内热更新） */
  if (p === '/api/115/ai-login' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    try {
      const r = await L115.loginSite(body.key, body.code);
      if (!r.ok) return sendJson(res, 400, { error: r.error || '登录失败（验证码可能不对，重新拉码再试）' });
      return sendJson(res, 200, r);
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }


  if (p === '/api/115/qqbot' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, status: QQBOT.status() });
  }
  if (p === '/api/115/qqbot' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    return sendJson(res, 200, { ok: true, status: QQBOT.setConfig(body) });
  }

  if (p === '/api/115/qqbot/notify-sim' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { body = {}; }
    QQBOT.handleNotify(String((body && body.type) || 'magnet'), body || {});
    return sendJson(res, 200, { ok: true, queued: true });
  }
  if (p === '/api/115/qqbot/notify-test' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { body = {}; }
    const r = await QQBOT.notifyTest(body && body.text);
    return sendJson(res, 200, { ok: true, r: r });
  }
  if (p === '/api/115/folders' && req.method === 'GET') {
    try {
      const list = await L115.dirList(url.searchParams.get('pid') || 0);
      return sendJson(res, 200, { ok: true, list: list });
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }
  if (p === '/api/115/folder' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    /* share:true → 设置分享链接转存目录；否则设置磁力离线目录 */
    if (body && body.share === true) {
      return sendJson(res, 200, { ok: true, saved: L115.setShareFolder(body.sharePid || body.pid, body.folder) });
    }
    return sendJson(res, 200, { ok: true, saved: L115.setFolder(body.pid, body.folder) });
  }
  if (p === '/api/115/monitor' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    return sendJson(res, 200, { ok: true, set: L115.setMonitor(body) });
  }
  if (p === '/api/115/tick' && req.method === 'POST') {
    const r = await L115.tick(true, url.searchParams.get('rescan') === '1');
    return sendJson(res, 200, r);
  }
  if (p === '/api/115/watch' && req.method === 'POST') {
    const r = await L115.watchTick(true);
    return sendJson(res, 200, r);
  }
  if (p === '/api/115/watch/register' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const w = L115.watchRegister(body || {});
    return sendJson(res, 200, { ok: true, key: w.code + '|' + w.ep, hashes: w.hashes.length, submitAt: w.submitAt });
  }
  if (p === '/api/115/unbind' && req.method === 'POST') {
    L115.unbind();
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/115/test' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    try {
      const r = await L115.addTask(String(body.magnet || ''), L115.status().pid);
      return sendJson(res, 200, { ok: true, info: r.info || null });
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }
  return sendJson(res, 404, { error: 'not found' });
}

async function handleApi(req, res, url) {
  const p = url.pathname;

  if (p === '/api/sync/pull' && req.method === 'GET') {
    const id = bucketId(url.searchParams.get('bucket'));
    if (!id) return sendJson(res, 400, { error: 'bad bucket' });
    const since = Number(url.searchParams.get('since')) || 0;
    const b = loadBucket(id);
    const out = [];
    b.items.forEach(v => { if (v.savedAt > since) out.push(v); });
    out.sort((a, c) => a.savedAt - c.savedAt);
    return sendJson(res, 200, { now: Date.now(), total: b.items.size, items: out.slice(0, MAX_PULL) });
  }

  if (p === '/api/sync/push' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); }
    catch (e) { return sendJson(res, 400, { error: e.message }); }
    const id = bucketId(body.bucket);
    if (!id) return sendJson(res, 400, { error: 'bad bucket' });
    const list = Array.isArray(body.items) ? body.items.slice(0, MAX_ITEMS_PER_PUSH) : [];
    const b = loadBucket(id);
    let changed = 0;
    list.forEach(raw => {
      const it = cleanItem(raw);
      if (!it) return;
      const old = b.items.get(it.key);
      if (!old || it.savedAt >= old.savedAt) {
        b.items.set(it.key, it);
        changed++;
      }
    });
    if (changed) scheduleSave(id, b);
    return sendJson(res, 200, { ok: true, changed, total: b.items.size });
  }

  if (p === '/api/sync/stats' && req.method === 'GET') {
    const id = bucketId(url.searchParams.get('bucket'));
    if (!id) return sendJson(res, 400, { error: 'bad bucket' });
    const b = loadBucket(id);
    return sendJson(res, 200, { total: b.items.size, now: Date.now() });
  }

  return sendJson(res, 404, { error: 'not found' });
}

/* ---------------- 静态文件（白名单） ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.bin': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8'
};

const ALLOW = [
  /^\/$/,
  /^\/index\.html$/,
  /^\/manifest\.webmanifest$/,
  /^\/js\/[A-Za-z0-9._-]+\.js$/,
  /^\/css\/[A-Za-z0-9._-]+\.css$/,
  /^\/assets\/[A-Za-z0-9._-]+\.(png|jpg|jpeg|svg|ico)$/,
  /^\/data\/(mag\.bin|ver\.txt)$/
];

function serveStatic(req, res, url) {
  let p;
  try { p = decodeURIComponent(url.pathname); }
  catch (e) {  /* 非法编码（如 /%%）在同步回调里抛异常会崩掉整个进程 */
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }
  if (p === '/') p = '/index.html';
  if (!ALLOW.some(re => re.test(p))) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  const file = path.join(ROOT, p);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const isHtml = ext === '.html';
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': isHtml ? 'no-store' : 'public, max-age=86400'
    });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); }
  catch (e) { res.writeHead(400); res.end('Bad Request'); return; }

  if (url.pathname.startsWith('/api/sync/')) {
    handleApi(req, res, url).catch(e => {
      console.error('[api]', e);
      sendJson(res, 500, { error: 'server error' });
    });
    return;
  }
  if (url.pathname.startsWith('/api/115/')) {
    handle115(req, res, url).catch(e => {
      console.error('[115]', e);
      sendJson(res, 500, { error: 'server error' });
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405); res.end('Method Not Allowed'); return;
  }
  serveStatic(req, res, url);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('资源库服务已启动，端口 ' + PORT + '，数据目录 ' + DATA_DIR);
  /* 监控事件 → QQ 机器人主动汇报（离线提交/最终状态推送到群） */
  L115.setNotify(function (type, data) { QQBOT.handleNotify(type, data); });
  L115.start();
  QQBOT.start();
});
