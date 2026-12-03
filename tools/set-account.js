/* 站点账号配置工具：把不太灵网站的账号密码写入 js/config.js（XOR 混淆）
 *
 * 用法：
 *   node tools/set-account.js "你的账号" "你的密码"
 *
 * 特性：
 *   - 自动生成混淆 secret（每字符 XOR secretKey 后 base64）写回 js/config.js；
 *   - 同时清空内置 token（旧 token 属于上一个账号，避免串号）；
 *   - 写入后自动回读、解密、与原文比对校验（与服务端 lib115.js 同一套解密逻辑）；
 *   - 写完无需重启服务（服务端每次登录现读该文件）；页面刷新一次即可自动登录。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const CFG = path.join(__dirname, '..', 'js', 'config.js');

const [acc, pass] = process.argv.slice(2);
if (!acc || !pass) {
  console.error('用法: node tools/set-account.js "你的账号" "你的密码"');
  console.error('示例: node tools/set-account.js "13800000000@qq.com" "mypassword"');
  process.exit(1);
}

/* 1. 读原文件 */
let text = fs.readFileSync(CFG, 'utf8');

/* 2. 生成混淆 secret（XOR key 取文件里的 secretKey，默认 0x5A） */
const keyMatch = /'secretKey'\s*:\s*(0x[0-9a-fA-F]+|\d+)/.exec(text);
const KEY = keyMatch ? Number(keyMatch[1]) : 0x5a;
let buf = Buffer.from(pass, 'utf8');
/* XOR 逐字符（与页面 secretPass 的 String.fromCharCode 逻辑一致，按字节处理） */
const raw = Buffer.from(pass, 'binary');
const out = Buffer.alloc(raw.length);
for (let i = 0; i < raw.length; i++) out[i] = raw[i] ^ KEY;
const secret = out.toString('base64');
buf = null;

/* 3. 替换 account / secret，并清空内置 token */
text = text
  .replace(/'?account'?\s*:\s*'[^']*'/, "'account': '" + acc.replace(/'/g, "\\'") + "'")
  .replace(/'?secret'?\s*:\s*'[^']*'/, "'secret': '" + secret + "'")
  .replace(/'?token'?\s*:\s*'[^']*'/, "'token': ''")
  .replace(/'?tokenExp'?\s*:\s*[^,]*,/, "'tokenExp': 0,")
  .replace(/'?tokenExpText'?\s*:\s*'[^']*'/, "'tokenExpText': ''");

fs.writeFileSync(CFG, text);

/* 4. 回读校验：与服务端 accPair() 相同的解密流程 */
const back = fs.readFileSync(CFG, 'utf8');
const acc2 = (/'?account'?\s*:\s*'([^']*)'/.exec(back) || ['', ''])[1];
const sec2 = (/'?secret'?\s*:\s*'([^']*)'/.exec(back) || ['', ''])[1];
const raw2 = Buffer.from(sec2, 'base64').toString('binary');
let pass2 = '';
for (let i = 0; i < raw2.length; i++) pass2 += String.fromCharCode(raw2.charCodeAt(i) ^ KEY);

console.log('账号已写入 js/config.js');
console.log('  account: ' + acc2 + (acc2 === acc ? '  ✓' : '  ✗ 不一致!'));
console.log('  secret : ' + sec2.slice(0, 20) + '... (已混淆)');
console.log('  回读解密: ' + (pass2 === pass ? '✓ 与原密码一致，链路正确' : '✗ 不一致! 请检查 secretKey'));
console.log('\n后续：刷新页面即自动登录；服务端自动续登立即生效（无需重启）。');
if (acc2 !== acc || pass2 !== pass) process.exit(2);
