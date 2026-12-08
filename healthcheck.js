#!/usr/bin/env node
/* ============================================================
 * 服务自检看门狗（纯脚本，不消耗任何 WorkBuddy 积分）
 * ------------------------------------------------------------
 * 每 CHECK_MS 毫秒检查一次：
 *   1) server.js 主进程是否存活
 *   2) 3000 端口 / 本地 API 是否响应
 *   3) QQ 机器人 WebSocket 是否连接（读取 qqbot.json 的连接日志 + status 文件）
 * 发现异常连续 N 次后，自动重启 server.js，并记录到 healthcheck.log。
 *
 * 用法：
 *   node healthcheck.js              # 常驻自检（建议后台常驻运行）
 *   node healthcheck.js --once       # 只检查一次，打印结果（供外部定时调用）
 *   node healthcheck.js --install    # 写入 systemd 用户服务（若可用）
 * ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { execFileSync, spawn } = require('child_process');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'server-data');
const QQBOT_CFG = path.join(DATA_DIR, 'qqbot.json');
const LOG_FILE = path.join(DATA_DIR, 'healthcheck.log');
const SERVER_SCRIPT = path.join(ROOT, 'server.js');
const PORT = Number(process.env.PORT) || 3000;

const CHECK_MS = 60 * 1000;     // 检查间隔：60 秒
const FAIL_THRESHOLD = 2;       // 连续失败 2 次才重启（约 2 分钟），避免抖动误判
const WS_STALE_MS = 30 * 60 * 1000; // 机器人连接日志参考阈值（连接成功后日志不再刷新，仅作提示）

const argv = process.argv.slice(2);
const ONCE = argv.includes('--once');

function now() { return new Date().toLocaleString('zh-CN', { hour12: false }); }
function log(msg) {
  const line = '[' + now() + '] ' + msg + '\n';
  try { fs.appendFileSync(LOG_FILE, line); } catch (e) {}
  if (ONCE || process.stdout.isTTY) process.stdout.write(line);
}

/* 读取 qqbot.json 里的连接状态：
 * - cfg.on：机器人是否开启
 * - 最近一条"机器人已连接"的时间
 * - 最近一条"连接断开"的时间（若有）
 * 返回 { on, lastConnectedAt, lastDisconnectAt } */
function readBotState() {
  try {
    const c = JSON.parse(fs.readFileSync(QQBOT_CFG, 'utf8'));
    let lastOk = 0, lastDisc = 0;
    (c.log || []).forEach(function (l) {
      if (/机器人已连接/.test(l.msg || '')) lastOk = Math.max(lastOk, l.at || 0);
      if (/连接断开|连接失败|WebSocket 错误/.test(l.msg || '')) lastDisc = Math.max(lastDisc, l.at || 0);
    });
    return { on: c.on !== false, lastConnectedAt: lastOk, lastDisconnectAt: lastDisc, hasLog: Array.isArray(c.log) };
  } catch (e) { return { on: null, lastConnectedAt: 0, lastDisconnectAt: 0, hasLog: false }; }
}

/* 本地 HTTP GET，返回 {status, body} 或 null */
function httpGet(pathname, timeoutMs) {
  return new Promise(function (resolve) {
    const req = http.get({ host: '127.0.0.1', port: PORT, path: pathname, timeout: timeoutMs || 5000 }, function (res) {
      const chunks = [];
      res.on('data', function (c) { chunks.push(c); });
      res.on('end', function () { resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }); });
    });
    req.on('timeout', function () { req.destroy(); resolve(null); });
    req.on('error', function () { resolve(null); });
  });
}

/* 读取 115 绑定码（用于调用需鉴权的本地接口） */
function resToken() {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, '115.json'), 'utf8')).token || ''; } catch (e) { return ''; }
}

/* 本地 HTTP POST */
function httpPost(pathname, timeoutMs) {
  return new Promise(function (resolve) {
    const req = http.request({ host: '127.0.0.1', port: PORT, path: pathname, method: 'POST', timeout: timeoutMs || 30000,
      headers: { 'Content-Type': 'application/json', 'x-res-token': resToken() } }, function (res) {
      const chunks = [];
      res.on('data', function (c) { chunks.push(c); });
      res.on('end', function () { resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }); });
    });
    req.on('timeout', function () { req.destroy(); resolve(null); });
    req.on('error', function () { resolve(null); });
    req.end('{}');
  });
}

/* 触发离线观察 + 待归档清理（删非视频+改名），作为 L115 内部定时器的补充/双保险 */
async function archiveTick() {
  // /api/115/watch = watchTick（离线降级观察）；/api/115/tick = tick（监控+清理走 start 内定时器）
  const w = await httpPost('/api/115/watch', 60000);
  let cleaned = 0, renamed = 0;
  try { if (w && w.body) { const j = JSON.parse(w.body); cleaned = (j.done || j.cleaned || 0); } } catch (e) {}
  log('🔄 离线观察触发 ' + (w ? 'HTTP' + w.status : '失败') + (cleaned ? ' 完成' + cleaned : ''));
}

/* server.js 进程是否存活 —— 用端口 HTTP 探测作为权威判据，
 * 不再用 pgrep -f 'node server.js'（路径/参数不同会误判，且会误杀无关 shell）。 */
const PID_FILE = path.join(DATA_DIR, 'server.pid');
function serverAlive() { return false; }   // 由 check() 的 httpOk 判定，保留占位兼容

function readServerPid() {
  try { const n = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10); return n > 1 ? n : 0; } catch (e) { return 0; }
}
function killServer() {
  const pid = readServerPid();
  if (!pid) return;
  try { process.kill(pid, 0); process.kill(pid, 'SIGTERM'); log('已停旧 server pid=' + pid); } catch (e) {}
}

/* 重启 server.js：精确 kill（PID 文件），detached 拉起，写回 PID，确认端口就绪 */
function restartServer() {
  if (restarting) return;
  restarting = true;
  log('⚠️ 触发重启 server.js …');
  killServer();
  setTimeout(async function () {
    try {
      const logFd = fs.openSync(path.join(DATA_DIR, 'server.out'), 'a');
      const child = spawn(process.execPath, [SERVER_SCRIPT], {
        cwd: ROOT, detached: true, stdio: ['ignore', logFd, logFd], env: process.env
      });
      child.unref();
      fs.writeFileSync(PID_FILE, String(child.pid));
      log('✅ 已重新拉起 server.js，pid=' + child.pid);
      // 等端口就绪（最多 15 秒），确认真正启动成功再清零计数
      for (let i = 0; i < 15; i++) {
        await new Promise(function (r) { setTimeout(r, 1000); });
        const resp = await httpGet('/', 3000);
        if (resp && resp.status === 200) { log('✅ server 端口已就绪'); failCount = 0; restarting = false; return; }
      }
      log('❌ 重启后端口迟迟未就绪，下轮继续观察');
      restarting = false;
    } catch (e) { log('❌ 重启失败：' + e.message); restarting = false; }
  }, 1500);
}
let restarting = false;

let failCount = 0;

async function check() {
  const resp = await httpGet('/', 5000);
  const httpOk = !!(resp && (resp.status === 200));
  const bot = readBotState();
  const age = bot.lastConnectedAt ? (Date.now() - bot.lastConnectedAt) : Infinity;
  // 健康判据 = HTTP 200（端口就绪即视为服务存活，不再依赖 pgrep 进程名匹配）。
  // WebSocket 断开时机器人代码自身会重连，不作为重启依据。
  const botTag = bot.on === false ? '已关闭' :
                 (bot.lastConnectedAt ? '最后连接' + Math.round(age / 60000) + '分钟前' : '无连接记录');
  const detail = 'HTTP=' + (httpOk ? 'OK' : 'FAIL') +
                 ' | 机器人=' + botTag + ' | cfg.on=' + bot.on;

  if (httpOk) {
    if (failCount > 0) log('✅ 服务恢复正常（连续失败计数已清零）');
    failCount = 0;
    if (ONCE) { console.log('HEALTHY ' + detail); return true; }
    log('✅ 自检正常 ' + detail);
    return true;
  }

  failCount++;
  log('⚠️ 自检异常（第 ' + failCount + '/' + FAIL_THRESHOLD + ' 次）' + detail);
  if (ONCE) { console.log('UNHEALTHY ' + detail); return false; }

  if (failCount >= FAIL_THRESHOLD && !restarting) {
    restartServer();   // 计数由 restartServer 在端口就绪后清零，避免反复重启死循环
  }
  return false;
}

if (ONCE) {
  check().then(function (ok) { process.exit(ok ? 0 : 1); });
} else {
  log('🚀 自检看门狗启动：间隔 ' + (CHECK_MS / 1000) + 's，连续失败 ' + FAIL_THRESHOLD + ' 次触发重启');
  setTimeout(function () { check().catch(function (e) { log('检查异常：' + e.message); }); }, 3000);
  setInterval(function () { check().catch(function (e) { log('检查异常：' + e.message); }); }, CHECK_MS);
  // 每2分钟触发离线观察+待归档清理（配合批量离线转存，完成后尽快删非视频+改名）
  setTimeout(function () { archiveTick().catch(function (e) { log('离线触发异常：' + e.message); }); }, 8000);
  setInterval(function () { archiveTick().catch(function (e) { log('离线触发异常：' + e.message); }); }, 2 * 60000);
}
