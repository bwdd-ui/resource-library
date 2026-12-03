/* 历史磁力池迁移脚本
 * 把 seed/sync-bucket.json（历史磁力快照）推送到新链接对应的磁力池。
 *
 * 用法：
 *   node seed/migrate-bucket.js "<完整新链接>"          # 服务地址自动取链接域名
 *   node seed/migrate-bucket.js "<sharecode>" http://127.0.0.1:3000
 *
 * 示例：
 *   node seed/migrate-bucket.js "https://xxxx.app.workbuddy.host/?sharecode=J25EYYFRKI"
 *
 * 说明：走 /api/sync/push 接口（与服务端 loadBucket 缓存兼容），每批 400 条。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const seedFile = path.join(__dirname, 'sync-bucket.json');

function parseSharecode(arg) {
  const s = String(arg || '').trim();
  let m = /[?&]sharecode=([A-Za-z0-9_-]+)/.exec(s);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{4,128}$/.test(s)) return s;
  return '';
}

(async () => {
  const arg = process.argv[2];
  const sc = parseSharecode(arg);
  if (!sc) {
    console.error('用法: node seed/migrate-bucket.js "<完整新链接或sharecode>" [服务地址]');
    process.exit(1);
  }
  let seed;
  try {
    seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
  } catch (e) {
    console.error('读不到 seed/sync-bucket.json:', e.message);
    process.exit(1);
  }
  /* seed 导出可能是数组，也可能是 {hash: item} 对象（服务端 Map 序列化），两种都兼容 */
  const items = Array.isArray(seed.items)
    ? seed.items
    : (seed.items && typeof seed.items === 'object' ? Object.values(seed.items) : []);
  if (!items.length) {
    console.log('种子数据为空，无需迁移');
    process.exit(0);
  }

  const base = process.argv[3]
    ? String(process.argv[3]).replace(/\/+$/, '')
    : (() => {
        const m = /^(https?:\/\/[^/?#]+)/.exec(String(arg));
        if (!m) { console.error('无法从链接推断服务地址，请补第二个参数'); process.exit(1); }
        return m[1];
      })();

  console.log('目标服务:', base, '| sharecode:', sc, '| 待迁移:', items.length, '条');

  let done = 0;
  for (let i = 0; i < items.length; i += 400) {
    const batch = items.slice(i, i + 400);
    const r = await fetch(base + '/api/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bucket: sc, items: batch })
    });
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) {
      console.error('第 ' + (i / 400 + 1) + ' 批推送失败:', JSON.stringify(j || r.status));
      process.exit(1);
    }
    done += batch.length;
    console.log('  已推送 ' + done + '/' + items.length);
  }

  const st = await (await fetch(base + '/api/sync/stats?bucket=' + encodeURIComponent(sc))).json();
  console.log('完成。云端池现有 ' + st.total + ' 条（目标 ' + items.length + ' 条，含设备已推的其他记录）。');
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
