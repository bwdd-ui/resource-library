/* 115 转存后自动规范化命名（供 symedia 等刮削软件识别）
 *
 * 目标格式：
 *   电视剧：剧名 (年份) - S01E02.mkv
 *   电影：  片名 (年份).mkv
 *
 * 从混乱的发布命名里提取「片名 / 年份 / 集号」，去掉广告/字幕组/技术标记。
 * 提取失败的宁可保持原名（不改名），绝不瞎改——重命名不可逆。
 * 批量改名走 115 接口 POST /files/batch_rename，表单 files_new_name[fid]=新名。
 */
'use strict';

const https = require('https');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';

/* 技术标记词（大小写不敏感）：从片名里剥掉 */
const TECH = /\b(2160p|1080p|720p|480p|4k|8k|hdr10?\+?|dovi|dv|sdr|10bit|12bit|hevc|h264|h265|x264|x265|avc|aac|flac|dts|truehd|atmos|ddp?5?\.?[01]?|ac3|web[-.]?dl|webrip|blu[-.]?ray|remux|hdtv|uhd|nf|dsnp|amzn|itunes|iT|max|hulu|peacock|appletv|2audios?|multi|60fps|30fps|24fps|50fps|ch[se]|eng|chs|cht|zh|h[26465]|x26[45]| WEB | NL | 高码|源码|国语|粤语|中字|字幕|杜比|全景声|修复|纯净版|内封|外挂|封装|小组|影视|发布|压制|精选|独家)\b/gi;
/* 常见发布组后缀（如 -LG、-CHDWEB、-MWEB、-FLUX 等） */
const GROUP = /(?:^|[\s.\-])[A-Z][A-Z0-9]{2,12}$/;

function httpsPost(url, form, cookie) {
  return new Promise(function (resolve, reject) {
    const req = https.request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': UA, 'Referer': 'https://115.com/', 'Cookie': cookie
      },
      timeout: 15000
    }, function (res) {
      let buf = '';
      res.on('data', function (c) { buf += c; });
      res.on('end', function () { resolve({ status: res.statusCode, text: buf }); });
    });
    req.on('timeout', function () { req.destroy(new Error('请求超时')); });
    req.on('error', reject);
    req.write(form);
    req.end();
  });
}

/* 从文件名提取 {title, year, season, episode, ext}；提取不到返回 null（不改名）。
 * 核心思路：立足现有文件名做减法——「年份之前 = 片名，年份之后 = 技术标记全丢」，
 *   集号 SxxExx 从年份之后的尾段找回。不重排词序、不猜片名，最稳妥。 */
function parseName(rawName) {
  let name = String(rawName || '').split('/').pop().trim();
  const extMatch = name.match(/\.([a-z0-9]{2,4})$/i);
  if (!extMatch) return null;
  const ext = extMatch[1];
  name = name.slice(0, name.length - ext.length - 1);

  // 去方括号内容（广告/字幕组/技术标记）
  name = name.replace(/[\[\]【】［］][^\[\]【】［］]*[\]】］]/g, ' ');
  // 找第一个合理年份；无年份时以集号 SxxExx 为切分点
  const ym = name.match(/\b(19[6-9]\d|20[0-4]\d)\b/);
  const seAny = name.match(/\bS(\d{1,2})\s*E(\d{1,3})\b/i);
  let year = 0, title, tail;
  if (ym) {
    year = parseInt(ym[1], 10);
    title = name.slice(0, ym.index);
    tail = name.slice(ym.index + ym[0].length);
  } else if (seAny) {
    // 无年份但有集号：集号前 = 片名，集号后 = 技术标记丢弃
    title = name.slice(0, seAny.index);
    tail = name.slice(seAny.index + seAny[0].length);
  } else {
    // 无年份无集号：整个当片名段，后面剥技术标记
    title = name; tail = '';
  }
  // 集号：先在片名段找，再在尾段找；找到后从片名里剥掉
  let season = 0, episode = 0;
  const seInTitle = title.match(/\bS(\d{1,2})\s*E(\d{1,3})\b/i);
  const se = seInTitle || (ym ? tail.match(/\bS(\d{1,2})\s*E(\d{1,3})\b/i) : seAny);
  if (se) { season = parseInt(se[1], 10); episode = parseInt(se[2], 10); }
  if (seInTitle) title = title.replace(/\bS\d{1,2}\s*E\d{1,3}\b/i, ' ');
  // 技术标记段：年份之后，去掉集号（SxxExx / 第N集），保留 2160p/HDR/编码等——Symedia 归档时信息更全
  let tech = tail.replace(/\bS\d{1,2}\s*E\d{1,3}\b/i, ' ');
  tech = tech.replace(/第\s*\d+\s*[集话期]/g, ' ');
  tech = tech.replace(/^[\s._\-—]+/, '').replace(/[\s._\-—]+$/, '').replace(/\s+/g, '.');
  tech = tech.replace(/\.{2,}/g, '.');
  // 片名清理：分隔符合一、去残留括号、去发布组后缀
  title = title.replace(/[\s._\-—·,，:：;；!！?？'"+&（）()「」《》\{\}]+/g, ' ');
  title = title.replace(GROUP, ' ');
  /* 剥技术标记词（无年份时片名段可能混着 2160p/WEB-DL/HDR 等，必须去掉只留片名）。
   * 用 token 级过滤：命中标记词的 token 丢弃，其余保留。 */
  const TECH_TOKENS = /^(2160p|1080p|720p|480p|4k|8k|hdr10?\+?|dovi|dv|sdr|10bit|12bit|hevc|h264|h265|x264|x265|avc|aac|flac|dts|truehd|atmos|ddp?5?\.?[01]?|ac3|web|dl|webrip|bluray|remux|hdtv|uhd|nf|dsnp|amzn|itunes|atvp|apple|tv|plus|hulu|peacock|2audios?|multi|60fps|30fps|24fps|50fps|chs|eng|cht|zh|h|good|proper|repack|internal|限|国语|中字|字幕|高码|60帧|30帧)$/i;
  title = title.split(/\s+/).filter(function (tok) { return tok && !TECH_TOKENS.test(tok); }).join(' ');
  title = title.replace(/\s+/g, ' ').trim();
  /* 有中文片名时，去掉附带的英文片名（如「可能的爱.Possible.Love」→「可能的爱」）。
   * 判定：片名含中文汉字 → 过滤掉纯英文 token，保留中文 token 和数字（数字如「三体2」）。 */
  if (/[\u4e00-\u9fff]/.test(title)) {
    const kept = title.split(/\s+/).filter(function (tok) {
      if (/^[A-Za-z][A-Za-z\s]*$/.test(tok)) return false;   // 纯英文 token 丢弃
      return true;
    });
    title = kept.join(' ').trim();
  }
  if (!title || title.length < 2) return null;
  return { title: title, year: year, season: season, episode: episode, tech: tech, ext: ext };
}

/* 生成规范名。返回 null 表示不该改名（信息不足或已是标准格式）。
 * 若同名目标已存在（多版本），追加版本标记避免冲突（见 normalizeWithDedup）。 */
function normalize(rawName) {
  const p = parseName(rawName);
  if (!p) return null;
  // 点号分隔，只保留有片名+（年份）+（集季）。无年份时保留片名+集季（有多少留多少）。
  const title = p.title.replace(/\s+/g, '.');
  let out = title;
  if (p.year) out += '.' + p.year;
  if (p.season > 0 && p.episode > 0) out += '.S' + pad2(p.season) + 'E' + pad2(p.episode);
  return out + '.' + p.ext;
}

/* 从原文件名里提取版本标记（DV/HDR/2160p/1080p 等），用于同名去重 */
function versionTag(rawName) {
  const n = String(rawName || '');
  if (/\bDV\b/i.test(n)) return 'DV';
  if (/\bHDR10\+?\b/i.test(n)) return 'HDR10';
  if (/\bHDR\b/i.test(n)) return 'HDR';
  if (/\b2160p\b/i.test(n)) return '4K';
  if (/\b1080p\b/i.test(n)) return '1080p';
  if (/\b720p\b/i.test(n)) return '720p';
  return '';
}

/* 去重版规范化：传入同批所有文件，自动为冲突名加版本后缀 */
function normalizeWithDedup(files) {
  const result = [];   // {fid, oldName, newName}
  const used = {};     // newName → count
  files.forEach(function (f) {
    const base = normalize(f.n);
    if (!base || base === f.n) return;
    let finalName = base;
    if (used[base]) {
      // 同名冲突：加版本标记 + 序号
      const tag = versionTag(f.n);
      const dot = base.lastIndexOf('.');
      const stem = base.slice(0, dot), ext = base.slice(dot);
      finalName = stem + ' [' + (tag || ('v' + (used[base] + 1))) + ']' + ext;
      // 极端情况再撞名就加序号
      let k = 2;
      while (used[finalName]) {
        finalName = stem + ' [' + (tag || 'v') + '-' + k + ']' + ext;
        k++;
      }
    }
    used[finalName] = (used[finalName] || 0) + 1;
    result.push({ fid: f.fid, oldName: f.n, newName: finalName });
  });
  return result;
}

function pad2(n) { return n < 10 ? '0' + n : String(n); }

/* 批量改名：items = [{fid, newName}]，返回 {ok, failed, detail} */
async function batchRename(items, cookie) {
  if (!items || !items.length) return { ok: 0, failed: 0, detail: [] };
  const pairs = [];
  items.forEach(function (it) {
    pairs.push(encodeURIComponent('files_new_name[' + it.fid + ']') + '=' + encodeURIComponent(it.newName));
  });
  // 分批，每批 30 个，防风控
  let ok = 0, failed = 0;
  const detail = [];
  for (let i = 0; i < pairs.length; i += 30) {
    const batch = pairs.slice(i, i + 30);
    try {
      const r = await httpsPost('https://webapi.115.com/files/batch_rename', batch.join('&'), cookie);
      let j = null;
      try { j = JSON.parse(r.text); } catch (e) {}
      if (r.status === 200 && j && j.state === true) {
        ok += batch.length;
      } else {
        failed += batch.length;
        detail.push('批 ' + (i / 30 + 1) + ' 失败 HTTP' + r.status + ' ' + r.text.slice(0, 100));
      }
    } catch (e) {
      failed += batch.length;
      detail.push('批 ' + (i / 30 + 1) + ' 异常 ' + e.message);
    }
    if (i + 30 < pairs.length) await new Promise(function (r) { setTimeout(r, 1000); });
  }
  return { ok: ok, failed: failed, detail: detail };
}

module.exports = { parseName: parseName, normalize: normalize, normalizeWithDedup: normalizeWithDedup, batchRename: batchRename };
