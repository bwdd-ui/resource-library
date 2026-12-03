# 不太灵网站接口对接文档

> 本资源库的全部影片信息、磁力链接、验证码、登录态均来自「不太灵」网站（0bt0.com 系）。
> 本文档逐个写清每个接口的地址、参数、响应、调用位置与坑，供二次开发或排查使用。

## 0. 通用接入规则（所有接口共用）

| 项 | 值 | 说明 |
|---|---|---|
| 主域名 | `https://www.0bt0.com` | 镜像池见下，同一套后端，token 通用 |
| 通用参数 | `app_id=83768d9ad4` | 取自原 APK 常量，所有接口都要带 |
| 通用参数 | `identity=23734adac0301bccdcb107c4aa21f96c` | 设备身份，同上 |
| 鉴权参数 | `access_token=<JWT>` | 登录后必带；游客态部分接口可用但网盘条目全锁 |
| 请求头 | `Referer: <域名>/` 与移动版 UA | **必带**，否则可能被拒 |
| 请求方式 | 全部 GET（除 `verifyMovieView` 为 POST JSON） | |
| 失败判定 | HTTP ≥500 或 404 → 该节点拉黑 5 分钟换下一个 | 前端 `api.js` 的 `request()` 自动处理 |
| 未登录判定 | 返回 `code:401/403`，或 `success:false` 且文案含「未登录/token/过期」 | 触发自动续登后重放一次 |
| 通用成功结构 | `{code:200, data:{...}}`（登录接口是 `success:true, data:{access_token}`） | |

**镜像池**（`js/api.js` 的 `MIRRORS`，前端失败自动切换）：
`www.0bt0.com`、`www.1bt0.com`、`www.2bt0.com`、`www.6bt0.com`、`www.3bt0.com`、`www.5bt0.com`、`www.9bt0.com`、`www.7bt0.com`、`www.8bt0.com`、`www.butai0.vip`、`www.butai0.one`、`www.butai0.club`、`www.butai0.com`、`www.butai0.xyz`、`www.butai0.dev`
（`butailing.com` 已改作发布页，不可用。）

---

## 1. 影片列表（电影 / 电视剧大全）

```
GET /prod/api/v1/getVideoMovieList?sa={1|2}&page={页码}&limit={每页条数}&app_id=...&identity=...
```

| 参数 | 含义 |
|---|---|
| `sa=1` | 电影大全 |
| `sa=2` | 电视剧大全 |
| `page` / `limit` | 分页，前端默认 25 条/页 |

**响应**：`{code:200, data:{total, page, list:[影片行]}}`
**调用位置**：`js/api.js` → `fetchMovies()` / `fetchTv()`，缓存 5 分钟。

## 2. 最新资源（首页更新流 + 服务端监控的数据源）

```
GET /prod/api/v1/getTList?sc={分类号}&page={页码}&limit={条数}&app_id=...&identity=...
```

| 参数 | 含义 |
|---|---|
| `sc` | 分类号 1~9（1 电影 / 2 剧集 / 3 综艺 / 4 动漫 …，与站点首页 tab 一致） |
| `page` / `limit` | 监控只扫第 1 页、取 25 条 |

**响应**：结构与接口 1 相同，但行内 `mv`/`aurl` 是 `/mv/数字` 编号。
**调用位置**：前端 `fetchSeeds()`（缓存 90 秒）；**服务端 `lib115.js` 的 `tick()` 每 10 分钟扫 `sc=1..5`**。
**注意**：监控首轮只建基线（`seeded` 标志）不转存，从第二轮起对比发现新片。

## 3. 搜索

```
GET /prod/api/v1/getVideoList?sb={URL编码关键词}&sk=all&page={页码}&limit={条数}&app_id=...&identity=...
```

**响应**：`{code:200, data:{total, data|list:[影片行]}}`
**调用位置**：`js/api.js` → `search()`，缓存 10 分钟。
**补充**：本地还有 `data/mag.bin` 索引（40.7 万条，`js/magnet.js` 解析）参与搜索合并，命中时显示「本地库」，不消耗站点配额。

## 4. 影片详情（最重接口）

```
GET /prod/api/v1/getVideoDetail?id={id或idcode}&app_id=...&identity=...&access_token=...
```

`id` 兼容数字编号与 `idcode` 两种。

**响应 `data` 关键字段**：

| 字段 | 含义 |
|---|---|
| `title` / `otitle` / `image` / `doub_score` / `IMDB_score` / `years` / `release` / `class` / `production_area` / `long_time` / `language` / `director` / `edit` / `performer` / `abstract` / `quality` / `tags` | 基础信息 |
| `all_seeds[]` | **全部种子**：`id`(种子编号，取磁力用)、`zname`(文件名)、`zsize`(如 "2.4 GB")、`zqxd`(清晰度)、`down`(下载页)、`zlink`(有登录态时可能直接给磁力)、`need_vip`、`ezt`(发布时间) |
| `movies_online_seed` | 网盘分享 `{115:[...], ali:[...], quark:[...], baidu:[...], ...}`，每项含 `seed_name/link/code/nickname/need_vip` |
| `wp_free` / `wp_locked` | 登录态指标：登录后放开的条数 / 被锁条数；`wp_locked>0 && wp_free=0` 即游客态 |
| `znum` | 种子总数 |
| **`need_view_verify`** | **风控标志**：浏览满 `view_limit` 个详情后要求过图形验证，验证前不返回任何内容 |

**调用位置**：前端 `js/api.js` → `detail()`（缓存 30 分钟，按登录态分 key）；服务端 `lib115.js` → `processItem()`（经 `siteApiGated()` 包装）。

## 5. 取磁力链接

```
GET /prod/api/v1/recordMagnetView?id={种子id}&grant=&app_id=...&identity=...&access_token=...
```

**响应**：`{code:200, data:{zlink:"magnet:?xt=urn:btih:..."}}`；同样可能回 `need_view_verify`。
**调用位置**：前端 `magnetLink()`（用户点「复制磁力」）；服务端 `lib115.js` 转存时（第 396 行附近）。
**注意**：与详情共用浏览配额；`grant` 参数留空即可。

## 6. 观看验证（风控过码）

**6a. 取验证码**
```
GET /prod/api/v1/getViewGateCaptcha?app_id=...&identity=...&access_token=...
```
响应 `{code:200, data:{key, img:"data:image/gif;base64,...", ttl, length}}`。
**验证码是 GIF 数字图**，4~5 位，字体固定——服务端 `libgate.js`（模板 `js/gateocr-data.js`，97% 准确率）自动识别，前端 `js/gateocr.js` 同款模板兜底。

**6b. 提交答案**
```
POST /prod/api/v1/verifyMovieView?app_id=...&identity=...&access_token=...
Content-Type: application/json
Body: {"code":"识别出的数字","key":"6a返回的key"}
```
响应 `code:200` 即过码；游客态过码会下发新 `data.access_token`（前端自动换取）。
**调用位置**：服务端 `lib115.js` → `passGate()`（自动，最多 4 次）；前端 `verifyMovieView()`。

## 7. 登录（换站点 access_token）

**7a. 取算式验证码**
```
GET /prod/api/v1/getCaptcha?app_id=...&identity=...&_=时间戳
```
响应 `{code:200, data:{key, img:"data:image/jpeg;base64,..."}}`——**JPEG 算式图**（如 `25+6=`），字符颜色随机、带干扰线。

**7b. 提交登录**
```
GET /prod/api/v1/login?app_id=...&identity=...&code={算式答案}&key={验证码key}&username={账号}&password={密码}&_=时间戳
```
响应 `{success:true, data:{access_token:"JWT"}}`；JWT 有效期 **7 天**。
**接入位置**：
- 前端：`js/api.js` → `login()` / `relogin()` / `ensureLogin()`；账号密码在 `js/config.js`（`account` / `secret`，密码是 XOR 0x5A + base64 混淆）——**安装包为干净版，账号密码不内置**，由 `tools/set-account.js` 写入（写入即生效，服务端每次登录现读该文件）；
- 服务端：`lib115.js` → `loginSite()`，账号通过 `accPair()` 现读 `js/config.js` 并解密（未配置时明确报「未配置站点账号」），站点 JWT 由页面每次打开经 `/api/115/site-token` 上报最新值。

**三层续期机制**：① 服务端 OCR（`libeq.js` + `js/eqtpl-data.js` 真字模板）临期 24h 自动试；② AI 看图兜底（`GET /api/115/ai-captcha` 拉图 → 看图算答案 → `POST /api/115/ai-login`）；③ 用户打开网页时若临期 48h 弹层填一次。

## 8. 海报加速（非站点接口）

```
GET https://images.weserv.nl/?url={原图去协议}&w=300&output=webp&q=72&we
```
站方图床慢（2–4 秒/张），前端 `js/api.js` → `thumb()` 统一走该代理，失败 `onerror` 回退原图。

---

## 9. 字段映射速查（站点字段 → 应用字段）

`js/api.js` → `mapMovie()` / `normalizeDetail()`：

| 站点字段 | 应用字段 | 说明 |
|---|---|---|
| `idcode` / `doub_id` / `mv`·`aurl` 里的 `/mv/(\d+)` | `idcode` | 影片唯一编号，详情接口入参 |
| `zname` / `title` | `title` / `sub` | 标题 |
| `image` / `epic` / `pica` | `poster` | 海报（`nopic` 置空走灰底） |
| `edbf` / `doub_score` | `rating` / `score` | 评分 |
| `niandai` / `years` | `year` | 年份 |
| `production_area` | `region` | 地区 |
| `class` | `cls` | 分类 |
| `seed_num` / `znum` | `seedNum` | 种子数 |
| `ecca`（对象分组） | `all_seeds` | 旧结构种子，前端有摊平兜底 |

## 10. 服务端调用差异（`lib115.js`）

| 项 | 说明 |
|---|---|
| 站点常量 | `SITE`/`APP_ID`/`IDENTITY` 定义在 `lib115.js` 头部，与前端一致 |
| HTTP 封装 | `raw()` 原始请求 / `siteApi()` 自动拼参数+token / `siteApiGated()` 自动过观看验证 |
| **大数安全** | `parseJson()` 把 16 位以上整数转字符串——站点/115 的 ID 超 JS 安全范围，普通 `JSON.parse` 会改写末尾（曾因此 115 目录落错） |
| token 存储 | 站点 JWT 存 `server-data/115.json` 的 `siteToken`，**锁定 uid**（只认首次绑定的账号）且 **exp 不回退**（页面旧 token 覆盖不掉新续期的） |
| 绑定码 | 服务端 115 管理接口全走 `X-Res-Token` 头（首次 `/api/115/config` 除外） |

## 11. 已知坑（务必保持修复在位）

1. **大数精度**：所有含 19 位 ID 的 JSON 必须经大数安全解析（`lib115.js` 的 `parseJson` 已内置）。
2. **115 离线接口**：目标目录参数是 `wp_path_id`（`pid`/`cid` 均无效），且需先 `GET https://115.com/?ct=offline&ac=space` 取 `sign`+`time` 配对提交——已封装在 `addTask()`。
3. **115 目录列表**：`webapi.115.com/files` 的目录参数是 `cid`（不是 `pid`），否则永远返回根目录。
4. **风控配额**：详情/磁力浏览满 `view_limit` 触发观看验证——前端弹层 + 服务端 OCR 双通道；应用内两层缓存（内存 + localStorage）降低配额消耗。
5. **网盘直链**：游客态 `wp_locked` 全锁，只有登录态能看到 115/夸克等直链——搜索可用但详情偏瘦，属于正常现象。
