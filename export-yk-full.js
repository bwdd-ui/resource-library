#!/usr/bin/env node
/* 影库（movie.feiniunas.asia）全量片源数据导出
 * 导出：
 *   1) TMDB trending：movie/tv × week（20页上限，约各400条）
 *   2) discover：影库片源发现结果（最近365天剧/电影 + 更新中动漫）
 * 每类保存为独立原始 JSON 到 server-data/yk-export/。
 *
 * 用法：node export-yk-full.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const yk = require('./libyingku');

const OUT_DIR = path.join(__dirname, 'server-data', 'yk-export');
fs.mkdirSync(OUT_DIR, { recursive: true });

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

(async function () {
  const manifest = { exportedAt: new Date().toISOString(), source: '影库 movie.feiniunas.asia', files: [] };

  // 1) trending：movie/tv × week
  for (const mt of ['movie', 'tv']) {
    for (const win of ['week', 'month']) {
      process.stdout.write('拉取 trending ' + mt + ' / ' + win + ' … ');
      try {
        const rows = await yk.trending(mt, 20, win);
        const file = 'trending-' + mt + '-' + win + '.json';
        fs.writeFileSync(path.join(OUT_DIR, file), JSON.stringify({
          media_type: mt, window: win, exportedAt: new Date().toISOString(), count: rows.length, items: rows
        }, null, 2));
        console.log(rows.length + ' 条 → ' + file);
        manifest.files.push({ file: file, type: 'trending', media_type: mt, window: win, count: rows.length });
      } catch (e) { console.log('失败：' + e.message); }
      await sleep(400);
    }
  }

  // 2) discover 全量片源发现
  process.stdout.write('拉取 discover 片源发现 … ');
  try {
    const r = await yk.discover({ days: 365, pages: 8 });
    const file = 'discover-all.json';
    fs.writeFileSync(path.join(OUT_DIR, file), JSON.stringify(r, null, 2));
    const cnt = r.all ? r.all.length : 0;
    console.log(cnt + ' 条 → ' + file);
    manifest.files.push({ file: file, type: 'discover', count: cnt, meta: r.meta });
  } catch (e) { console.log('失败：' + e.message); }

  // 3) 本地已缓存的 catalog 资源索引（若存在）
  const cacheFile = path.join(__dirname, 'server-data', 'yingku-sources.json');
  if (fs.existsSync(cacheFile)) {
    const dst = 'catalog-cache.json';
    fs.copyFileSync(cacheFile, path.join(OUT_DIR, dst));
    const sz = fs.statSync(path.join(OUT_DIR, dst)).size;
    console.log('复制 catalog 缓存 → ' + dst + ' (' + sz + ' bytes)');
    manifest.files.push({ file: dst, type: 'catalog-cache', bytes: sz });
  }

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log('\n=== 影库导出完成 → ' + OUT_DIR + ' ===');
})().catch(function (e) { console.error('导出失败：', e); process.exit(1); });
