/* get-cookie.js —— 115 扫码获取 Cookie 工具（不需要 F12 抓包）
 *
 * 用法：
 *   node get-cookie.js [--qr /tmp/115-qr.png] [--out /tmp/115-cookie.txt] [--timeout 240]
 *
 * 流程：调 115 官方扫码登录接口 → 生成二维码 PNG（用 115 手机 App 扫一扫）
 *   → 用户在手机上确认 → 自动拿回 Cookie 写入 --out 文件
 * AI 部署用法：把 --qr 的 PNG 展示给用户扫码 → 轮询结束后读 --out 文件内容 →
 *   POST /api/115/config {"cookie":"<文件内容>"} 完成绑定。
 */
'use strict';

const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131';

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i].startsWith('--')) args[process.argv[i].slice(2)] = process.argv[i + 1] || '';
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(url, opt) {
  const r = await fetch(url, Object.assign({ headers: { 'User-Agent': UA } }, opt || {}));
  return JSON.parse(await r.text());
}

(async () => {
  const QR_PATH = args['qr'] || '115-qr.png';
  const OUT_PATH = args['out'] || '115-cookie.txt';
  const TIMEOUT = (Number(args['timeout']) || 240) * 1000;

  /* 1. 取二维码 token */
  const j1 = await api('https://qrcodeapi.115.com/api/1.0/web/1.0/token/');
  if (!j1.data || !j1.data.uid) { console.error('获取二维码失败：' + JSON.stringify(j1).slice(0, 150)); process.exit(1); }
  const { uid, time, sign, qrcode } = j1.data;

  /* 2. 下载二维码 PNG */
  const img = await fetch('https://qrcodeapi.115.com/api/1.0/mac/1.0/qrcode?data=' + encodeURIComponent(qrcode));
  fs.writeFileSync(QR_PATH, Buffer.from(await img.arrayBuffer()));
  console.log('✓ 二维码已生成: ' + QR_PATH);
  console.log('  请用 115 手机 App 的「扫一扫」扫描该二维码，并在手机上确认登录（' + Math.round(TIMEOUT / 1000) + ' 秒内有效）');

  /* 3. 轮询状态：-1 过期 / 0 未扫 / 1 已扫待确认 / 2 已确认 */
  const deadline = Date.now() + TIMEOUT;
  let confirmed = false, lastSt = -9;
  while (Date.now() < deadline) {
    await sleep(2500);
    let j;
    try {
      j = await api('https://qrcodeapi.115.com/get/status/?uid=' + encodeURIComponent(uid) + '&time=' + time + '&sign=' + encodeURIComponent(sign));
    } catch (e) { continue; }
    const st = Number(j.status);
    if (st !== lastSt) { lastSt = st; }
    if (st === 1) { console.log('· 已扫码，请在手机上点「确认登录」…'); continue; }
    if (st === 2) { confirmed = true; break; }
    if (st === -1) { console.error('二维码已过期，请重新运行本工具'); process.exit(2); }
  }
  if (!confirmed) { console.error('等待超时，请重新运行'); process.exit(3); }
  console.log('✓ 手机已确认，正在换取 Cookie…');

  /* 4. 换取 Cookie */
  const body = 'account=' + encodeURIComponent(uid) + '&app=web';
  const r = await fetch('https://passportapi.115.com/app/1.0/web/1.0/login/qrcode/', {
    method: 'POST',
    headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body
  });
  const j = JSON.parse(await r.text());
  if (!j.data || !j.data.cookie) { console.error('换取 Cookie 失败：' + JSON.stringify(j).slice(0, 200)); process.exit(4); }
  const c = j.data.cookie;
  const cookieStr = 'UID=' + c.uid + '; CID=' + c.cid + '; SEID=' + c.seid + (c.kid ? '; KID=' + c.kid : '');
  fs.writeFileSync(OUT_PATH, cookieStr);
  console.log('✓ Cookie 获取成功，已写入 ' + OUT_PATH + '（' + cookieStr.length + ' 字符，含 UID/CID/SEID）');
  console.log('  下一步：把该文件内容作为 cookie 字段 POST /api/115/config 即完成绑定');
})().catch(e => { console.error('ERR ' + e.message); process.exit(1); });
