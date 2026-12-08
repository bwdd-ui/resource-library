#!/usr/bin/env node
/* 不太灵（资源库站 0bt0）全量数据导出
 * 下载电影大全(sa=1) + 电视剧大全(sa=2) + 最新资源(getTList sc=1..5) 的原始列表数据。
 * 每页原始 JSON 落盘到 server-data/bt-export/，最后可打包。
 * 断点续跑：已存在的页文件跳过；并发控制 + 失败重试 + 限流退避。
 *
 * 用法：
 *   node export-bt-full.js              # 全量下载
 *   node export-bt-full.js --test       # 只测前3页
 *   node export-bt-full.js --resume     # 断点续跑（默认行为）
 */
'use strict';

const fs = require('fs');
const path = require('path');
const L115 = require('./lib115');
L115.load();

const OUT_DIR = path.join(__dirname, 'server-data', 'bt-export');
fs.mkdirSync(OUT_DIR, { recursive: true });
const argv = process.argv.slice(2);
const TEST = argv.includes('--test');

const CONCURRENCY = 5;   // 并发页数
const RETRY = 4;         // 单页重试次数
const PAGE_LIMIT = 25;   // 服务端固定每页25

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

async function fetchPage(ep, file) {
  const fp = path.join(OUT_DIR, file);
  if (fs.existsSync(fp) && fs.statSync(fp).size > 20) return { cached: true, file: file };
  let lastErr = '';
  for (let t = 0; t <= RETRY; t++) {
    try {
      const j = await L115.siteApiGated(ep);
      if (j && j.code === 200 && j.data) {
        fs.writeFileSync(fp, JSON.stringify(j));   // 保存完整原始响应
        return { ok: true, file: file, total: j.data.total };
      }
      lastErr = 'code=' + (j && j.code);
    } catch (e) { lastErr = e.message; }
    await sleep(500 * Math.pow(2, t));             // 退避 0.5s→1s→2s→4s→8s
  }
  return { fail: true, file: file, err: lastErr };
}

async function downloadSet(name, epFn, knownTotal) {
  let total = knownTotal;
  if (!total) {
    const j = await L115.siteApiGated(epFn(1));
    total = (j && j.data && j.data.total) || 0;
  }
  const pages = Math.ceil(total / PAGE_LIMIT);
  console.log('[' + name + '] total=' + total + ' pages=' + pages);
  const targetPages = TEST ? Math.min(3, pages) : pages;

  // 生成待下载页任务
  const tasks = [];
  for (let p = 1; p <= targetPages; p++) {
    tasks.push({ ep: epFn(p), file: name + '-p' + String(p).padStart(5, '0') + '.json' });
  }

  let done = 0, cached = 0, failed = 0;
  const failedList = [];
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const task = tasks[idx++];
      const r = await fetchPage(task.ep, task.file);
      if (r.cached) cached++;
      else if (r.ok) done++;
      else { failed++; failedList.push(task); }
      const n = done + cached + failed;
      if (n % 100 === 0 || n === tasks.length) {
        console.log('  [' + name + '] ' + n + '/' + tasks.length + ' (新' + done + ' 缓存' + cached + ' 失败' + failed + ')');
      }
    }
  }
  const workers = [];
  for (let i = 0; i < CONCURRENCY; i++) workers.push(worker());
  await Promise.all(workers);
  console.log('[' + name + '] 完成：新' + done + ' 缓存' + cached + ' 失败' + failed);
  return { name, total, pages: targetPages, done, cached, failed, failedList };
}

(async function () {
  const results = [];
  results.push(await downloadSet('电影大全', function (p) { return '/prod/api/v1/getVideoMovieList?sa=1&page=' + p + '&limit=' + PAGE_LIMIT; }, 0));
  results.push(await downloadSet('电视剧大全', function (p) { return '/prod/api/v1/getVideoMovieList?sa=2&page=' + p + '&limit=' + PAGE_LIMIT; }, 0));
  for (let sc = 1; sc <= 5; sc++) {
    results.push(await downloadSet('最新资源-sc' + sc, function (p) { return '/prod/api/v1/getTList?sc=' + sc + '&page=' + p + '&limit=20'; }, 0));
  }
  // 写导出清单
  const manifest = {
    exportedAt: new Date().toISOString(),
    source: '不太灵 0bt0.com / 资源库站',
    note: '每页一个JSON文件，内容为站点原始响应（含 data.list）。',
    sets: results.map(function (r) { return { name: r.name, total: r.total, pages: r.pages, done: r.done, cached: r.cached, failed: r.failed }; })
  };
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  const totalFail = results.reduce(function (s, r) { return s + r.failed; }, 0);
  console.log('\n=== 全部完成，失败页合计 ' + totalFail + ' ===');
  console.log('输出目录：' + OUT_DIR);
  if (totalFail) {
    const fl = [];
    results.forEach(function (r) { r.failedList.forEach(function (t) { fl.push(t.file + ' ' + t.ep); }); });
    fs.writeFileSync(path.join(OUT_DIR, 'failed.txt'), fl.join('\n'));
    console.log('失败页清单：' + path.join(OUT_DIR, 'failed.txt'));
  }
})().catch(function (e) { console.error('导出失败：', e); process.exit(1); });
