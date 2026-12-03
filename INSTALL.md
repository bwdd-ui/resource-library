# 资源库 App · 一键安装手册（给 WorkBuddy AI 执行）

> 你（AI）收到这个包后，按本文档**逐步执行**即可在新环境中完整复刻「资源库」应用。
> 预计耗时 5 分钟。全部完成后向用户汇报：新链接、绑定码保管提醒、功能清单。
>
> 配套文档：`docs/API接口对接文档.md`（站点接口逐个说明）、`使用说明.md`（给用户的功能手册）。

## 包内容一览

| 路径 | 内容 |
|---|---|
| `server.js` | Node 服务：静态页面 + 磁力同步 API + 115 管理代理 |
| `lib115.js` | 115 自动离线监控（绑定/选目录/转存/限流自愈/容错换源/ISO 与防投毒过滤/站点登录保活） |
| `qqbot.js` | QQ 官方机器人（WebSocket 接入/免 @ 全量监听/群播报/串行转存队列/消息分片） |
| `libgate.js` + `js/gateocr-data.js` | 观看验证码（GIF 数字）服务端 OCR |
| `libeq.js` + `js/eqtpl-data.js` | 登录算式验证码识别（自动续登用） |
| `js/`、`css/`、`assets/`、`index.html` | 前端页面（搜索/详情/复制磁力/跨设备同步/本地库） |
| `tools/set-account.js` | 站点账号配置工具（写入 `js/config.js`，包内**不内置账号密码**） |
| `data/mag.bin` + `data/ver.txt` | **本地索引 40.7 万条**（15MB，离线搜索数据源） |
| `vendor/omggif.js` | GIF 解码依赖 |
| `node_modules/`、`package.json` | 运行依赖（jpeg-js、pngjs），**已随包带好，通常无需 npm install** |
| `seed/sync-bucket.json` | 历史磁力池快照（115 条），用于新链接初始化 |
| `seed/migrate-bucket.js` | 磁力池迁移脚本 |
| `docs/资料/` | 讲解视频（93 秒带语音）、字幕源文件、四份说明文档 |
| `make-eqtpl.js` | 开发工具（重新生成算式模板），非必需 |

**包里没有也不该有**：115 Cookie、绑定码、站点 token、QQ 机器人 AppSecret、**站点账号密码**（前四者在 `server-data/`，每套环境独立生成；账号密码由用户在第 6 步自行配置写入 `js/config.js`）。

**本包为 2026-12-03 版**，较旧版新增：QQ 机器人免 @ 全量监听与群播报、一条消息多链接转存、115 限流自愈、离线容错自动换源（超时 6 小时触发降级）、ISO 原盘文件级过滤、防投毒视频白名单（按群）、转存回复排版升级、若干 P0 级稳定性修复（配置原子写/异常 URL 防崩/双连接防护）。账号鉴权机制已改为「现读 js/config.js」，代码中无任何内置凭据。

---

## AI 执行协议（收到本包的 AI 必读）

1. **先通读本手册全文（含附录 A）再动手**，按顺序执行第 1~15 步，每步用文档中的验证命令自验，失败先查「故障排查表」；
2. 第 0 步读完后，**立即向用户一次性收集下表 4 样凭据**（用给出的模板发问，不要分多次反复索要）；
3. 可选步骤（第 6/12/13/14 步）用户未提供凭据时跳过并告知影响，其余步骤必须完成；
4. 全部完成后：跑「功能一致性对照表」逐项验收，输出**部署报告**——应用链接、绑定码（提醒妥善保管）、QQ 机器人状态、已开通功能清单、待用户完成项（如拉群、开群主权限）；
5. 本包无任何密钥，你收集到的凭据只写入 `server-data/` 与 `js/config.js`（服务端本地），不写进任何会外发的文件。

### 第 0 步：环境要求与准备

**运行环境：**

| 项 | 要求 |
|---|---|
| 运行时 | Node.js ≥16（WorkBuddy 云电脑自带，`node -v` 确认） |
| 网络 | 可访问 www.0bt0.com（资源站）、115.com / webapi.115.com（网盘）、q.qq.com / api.sgroup.qq.com（机器人） |
| 端口 | 3000（发布器自动注入 PORT 环境变量，无需手改） |
| 磁盘 | ≥60MB（代码 + mag.bin 索引 + 运行数据） |
| 依赖 | node_modules 已随包带好（jpeg-js、pngjs），通常无需 npm install |

**需要用户提供的 4 样凭据（一次性收集，模板如下）：**

| # | 凭据 | 获取方式 | 用于 |
|---|---|---|---|
| 1 | 不太灵网站账号 + 密码 | 用户自己的站点账号 | 第 6 步写入 js/config.js（站点登录/磁力接口/token 续登） |
| 2 | 115 网盘 Cookie（整串） | 115.com 网页登录 → F12 → Network 任意请求的 Cookie 头，或按《使用说明.md》§4；需含 UID、USERSESSIONID | 第 8 步绑定（离线下载/分享转存） |
| 3 | QQ 机器人 AppID + AppSecret | 没有就按「附录 A」带用户在 q.qq.com 注册（10 分钟） | 第 12 步（群机器人） |
| 4 | 一个 QQ 群（用户为群主或管理员） | 手机 QQ 建群或用现有群 | 第 12 步拉机器人、群监听与播报 |

**凭据收集模板（复制发给用户）：**

```
部署「资源库」系统需要你提供以下 4 项信息：
① 不太灵网站账号：______ 密码：______
② 115 网盘 Cookie（网页登录后整串复制，需含 UID=）：______
③ QQ 机器人 AppID：______ AppSecret：______（还没有的话我带你 10 分钟申请）
④ 测试用 QQ 群群号：______（你是群主/管理员；稍后把机器人拉进群）
```

---

## 安装步骤

### 第 1 步：解压

把压缩包完整解压到 `/workspace/resource-app`（目录名可自定，下文以此为例）：

```bash
mkdir -p /workspace/resource-app && cd /workspace/resource-app
# 按你的解压方式把包内容放进来，确保 index.html、server.js、data/mag.bin 都在
ls data/mag.bin server.js index.html   # 应三者都存在
```

### 第 2 步：依赖自检（通常跳过）

```bash
cd /workspace/resource-app && node -e "require('jpeg-js');console.log('依赖OK')"
```
报错才需要 `npm install --production`。再跑语法检查：`node --check server.js && node --check lib115.js`。

### 第 3 步：发布为云应用

用 WorkBuddy 标准发布脚本（若该路径不存在，先 `ls /root/.codebuddy/skills/sites/scripts/` 确认实际位置）：

```bash
node /root/.codebuddy/skills/sites/scripts/publish.js \
  --dir /workspace/resource-app \
  --language node \
  --start-cmd "node server.js" \
  --install-cmd ""
```

- 服务监听 `process.env.PORT || 3000`，发布器会自动注入端口与域名。
- 发布成功后你会得到形如 `https://xxxxxxxx.app.workbuddy.host/` 的链接。

### 第 4 步：验证服务

```bash
curl -s "http://127.0.0.1:3000/api/sync/stats?bucket=probe1"
# 期望 {"total":0,"now":...}。若发布器用了其他端口，用 ss -tlnp 查 node 进程实际端口。
curl -sI "https://<你的新域名>/" | head -1     # 期望 HTTP 200
```

### 第 5 步：把新链接发给用户

```
https://<你的新域名>/?sharecode=<8位大写码>
```
**务必提醒用户**：把打开后的完整地址（含 `?sharecode=`）发回来，第 6 步要用；且**链接只发给自己**（知情者可读写其磁力池）。

### 第 6 步：配置站点账号（用户提供，包内不内置）

本包**不内置任何不太灵网站的账号密码**（干净版）。向用户索要其站点账号与密码，执行：

```bash
cd /workspace/resource-app && node tools/set-account.js "用户账号" "用户密码"
```

- 工具会把密码混淆后写入 `js/config.js` 并回读校验（成功输出 ✓）；
- **无需重启服务**（服务端每次登录现读该文件）；用户刷新页面即自动登录；
- 若用户暂不提供：跳过本步，应用以游客态运行（搜索/详情/复制磁力可用，网盘直链锁定，token 到期后无法自动续登）——第 9 步的三层续期依赖本步骤；
- 配置完成后，用户首次打开页面会自动登录并把站点 token 同步给服务端（cloud115.js 静默上报）。

### 第 7 步：初始化磁力池（历史 115 条）

等用户发回带 `?sharecode=` 的链接后：

```bash
cd /workspace/resource-app && node seed/migrate-bucket.js "<用户发回的完整链接>"
```

脚本会把 `seed/sync-bucket.json` 的 115 条历史磁力推送到新链接对应的池子，并输出最终条数。
（如果用户不想要历史数据，跳过即可，不影响其他功能。）

### 第 8 步：绑定 115 网盘

**方式 A（推荐，无需抓包）：扫码获取 Cookie**

```bash
cd /workspace/resource-app && node tools/get-cookie.js --qr /tmp/115-qr.png --out /tmp/115-cookie.txt
```

- 工具会生成二维码图片 `/tmp/115-qr.png`——**把该图片展示给用户**（保存成文件发出去即可），
  用户用 115 手机 App「扫一扫」扫码并在手机上确认登录；
- 轮询结束后 Cookie 自动写入 `/tmp/115-cookie.txt`；
- 读取该文件内容执行绑定（服务未配置过时无需绑定码；端口按实际）：

```bash
COOKIE=$(cat /tmp/115-cookie.txt)
curl -s -X POST "http://127.0.0.1:3000/api/115/config" \
  -H "Content-Type: application/json" \
  -d "{\"cookie\":\"$COOKIE\"}"
```

**方式 B（手动）：用户自己抓 Cookie 粘贴**

向用户要 115 网盘 Cookie（获取方法见《使用说明.md》§4，需含 UID、USERSESSIONID 等，整串提供），执行：

```bash
curl -s -X POST "http://127.0.0.1:3000/api/115/config" \
  -H "Content-Type: application/json" \
  -d '{"cookie":"<用户粘贴的完整Cookie串>"}'
```

返回 `{"ok":true,"token":"<32位绑定码>","user":{...}}`：
- **这个 token 就是绑定码**，后续所有 `/api/115/*` 接口都要带请求头 `X-Res-Token: <绑定码>`；
- 把绑定码保存到 `/tmp/t115tok_live` 并**告知用户妥善保管**（丢了就要解绑重来）。
- Cookie 只存服务端 `server-data/115.json`，任何接口都不回传——这是设计好的安全边界。

### 第 9 步：选择转存目录

```bash
TOK=<绑定码>
# 列根目录（大数安全，cid 是字符串）
curl -s "http://127.0.0.1:3000/api/115/folders?pid=0" -H "X-Res-Token: $TOK"
# 从返回里找目标文件夹（默认推荐「待归档」，没有就让用户先在 115 App 里建一个）
curl -s -X POST "http://127.0.0.1:3000/api/115/folder" -H "X-Res-Token: $TOK" \
  -H "Content-Type: application/json" \
  -d '{"pid":"<目标文件夹cid字符串>","folder":"待归档"}'
```

⚠️ `pid` 必须**原样传字符串**（19 位数字，JS Number 会丢精度——服务端已做防护，但别在外层破坏它）。

### 第 10 步：开启自动监控

```bash
curl -s -X POST "http://127.0.0.1:3000/api/115/monitor" -H "X-Res-Token: $TOK" \
  -H "Content-Type: application/json" \
  -d '{"on":true,"branches":[1,2,3,4,5],"everyMin":10,"maxPerRun":5,"seeds":"first"}'
```

参数含义：扫 1~5 分类、每 10 分钟一轮、每轮最多转存 5 部、每部只挑 1 个最优版本。
（挑选规则：剔 ISO 原盘优先 MKV → 组内比体积取最大；剧集按「集」分组，每集各收最优版。详见《使用说明.md》§3。）

### 第 11 步：验收

```bash
curl -s "http://127.0.0.1:3000/api/115/status" -H "X-Res-Token: $TOK"
# 核对：monitor.on=true、pid/folder 正确、cookie 已存（响应里不含 cookie 明文）
curl -s -X POST "http://127.0.0.1:3000/api/115/tick" -H "X-Res-Token: $TOK" --max-time 150
# 手动跑一轮监控：首轮只建基线（submitted=0 属正常），之后每轮自动发现新片转存
```

站点登录 token 无需手工配置：用户首次打开页面时，若第 6 步已配置账号，页面会自动登录并把 JWT 同步给服务端（并锁定账号）；游客态打开则只同步空 token，配置账号后刷新页面即补上。

### 第 12 步：QQ 机器人接入（可选，按需执行）

1. **申请机器人**：按「附录 A」流程在 q.qq.com 注册创建（个人主体即可）。
3. **可用范围**：审核通过前用**沙箱模式**——机器人管理 → 沙箱配置 → 把目标测试群加入沙箱，仅该群可用；正式发布审核通过后所有群可用。**回调配置（Webhook）留空**——本系统走 WebSocket 长连接，网页端无需任何事件勾选。
4. **面板配置并启动**（绑定码头同前）：

```bash
curl -s -X POST "http://127.0.0.1:3000/api/115/qqbot" -H "X-Res-Token: $TOK" \
  -H "Content-Type: application/json" \
  -d '{"appId":"<AppID>","secret":"<AppSecret>","on":true}'
# 返回 connected:true 即 WebSocket 已连上（token 自动每 30 分钟刷新，断线 3s 起指数退避重连）
```

5. **拉机器人进群**：群设置 → 群机器人 → 添加 → 选你的机器人。
6. **群主开两个权限**（手机 QQ，按群逐个设置）：
   - 群聊 → 点机器人头像 → 设置 → 「机器人可获取的群聊消息范围」→ **获取群内全部消息**（免 @ 监听的关键开关）；
   - 同页打开「**机器人主动在群聊内发言**」（否则转存结果回复不了）。
7. **群记忆与验证**：在群里随便发一条消息 → 机器人自动记住群 openid（`server-data/qqbot.json` 的 activeGroups）→ 发条 115 链接测试转存 → 群里应收到排版回复（编号键帽 + 文件数/体积/剔除明细）。

### 第 13 步：群规则配置（可选）

| 规则 | 配置方法 | 默认 |
|---|---|---|
| ISO 原盘过滤 | `POST /api/115/qqbot {"skipIso": false}` 关闭 | **开**：剔除 .iso 与 BDMV 结构，全原盘分享跳过并公示，「要ISO」消息可豁免 |
| 防投毒（仅收视频） | 先在目标群发一条消息（机器人记住群 openid），再 `POST /api/115/qqbot {"videoOnlyGroups":["<openid>"]}` | 空（所有群只做 ISO 过滤） |
| 群白名单 | `POST /api/115/qqbot {"groups":["<openid>"]}` | 空（监听所有群） |

openid 是机器人维度的加密群 ID（非群号），从 `server-data/qqbot.json` 的 activeGroups 里查。

### 第 14 步：磁力离线容错参数（可选）

```bash
curl -s -X POST "http://127.0.0.1:3000/api/115/monitor" -H "X-Res-Token: $TOK" \
  -H "Content-Type: application/json" -d '{"watchMin":360}'
# 含义：磁力任务失败立即换源；进度不到一半超 6 小时换源；过半宽限 3 倍（18h）；
# 换源 = 同一集的下一个备选磁力（剔 ISO、体积降序），循环直至完成或候选耗尽
```

### 第 15 步：完整验收清单

```bash
# ① 磁力监控：手动跑一轮（首轮建基线，之后自动转存新片）
curl -s -X POST "http://127.0.0.1:3000/api/115/tick" -H "X-Res-Token: $TOK" --max-time 150
# ② 离线降级检查（观察表登记的卡住任务）
curl -s -X POST "http://127.0.0.1:3000/api/115/watch" -H "X-Res-Token: $TOK"
# ③ QQ 群播报链路自检（应 sent:1，群里收到测试消息）
curl -s -X POST "http://127.0.0.1:3000/api/115/qqbot/notify-test" -H "X-Res-Token: $TOK" \
  -H "Content-Type: application/json" -d '{"text":"📡 链路自检"}'
# ④ 群里发 115 分享链接 → 秒回排版结果；发 ISO 分享 → 拦截公示；发压缩包 → 防投毒拦截
# ⑤ 磁力事件群播报（等 3 分钟合并窗口或用诊断端点注入）
curl -s -X POST "http://127.0.0.1:3000/api/115/qqbot/notify-sim" -H "X-Res-Token: $TOK" \
  -H "Content-Type: application/json" -d '{"type":"magnet","title":"验收测试","name":"Demo.2026.1080p"}'
```

### 功能一致性对照表（逐项验证，全部通过 = 与原版完全一致）

| # | 功能 | 验证方法 | 期望结果 |
|---|---|---|---|
| 1 | 网页搜索（40.7 万本地索引） | 打开应用域名搜一部影片 | 秒出结果，详情页可开 |
| 2 | 复制磁力 / 磁力池跨设备同步 | 详情页复制；同 sharecode 在另一设备打开 | 磁力互通 |
| 3 | 站点新片自动监控 | 第 10 步开启后等一轮或手动 tick | 站点上新自动提交 115 离线，落「待归档」 |
| 4 | 剔 ISO 选优 | 出现同集多版本新片 | 自动提交非 ISO 的最大体积版 |
| 5 | 离线容错换源 | 磁力失败或卡住 | 失败立即换源；超 6 小时换源；循环直至完成，群里播报 |
| 6 | 群链接转存（免 @/多链接/密码） | 群里发链接（可多条、带密码、不 @） | 排版回复：编号+文件数+体积+剔除明细 |
| 7 | ISO 原盘拦截与豁免 | 发全 ISO 分享；再发一次带「要ISO」 | 默认拦截公示；带豁免则照收 |
| 8 | 防投毒（绑定群后） | 发含压缩包/exe 的分享 | 只收视频，非视频剔除并公示 |
| 9 | 磁力事件群播报 | notify-sim 注入 + 真实事件 | 3 分钟内合并推送到群 |
| 10 | 115 限流自愈 | 高频转存触发 405 后观察 | 自动重试 4 次（1/3/5/10 分钟），群里播报进度 |
| 11 | 报错人话 | 发失效/密码错的链接 | 回复「分享链接已失效…」等可读文案 |
| 12 | 全事件日志可查 | 看 server-data/115.json 与 qqbot.json 的 log | 每步操作有据可查 |

---

## 运维须知

### 站点 token 自动续期（三层，无需用户操作；前提：第 6 步已配置账号）

站点 JWT 7 天到期，到期后磁力/网盘直链会失效。续期机制已内建：
1. **服务端 OCR 自动登录**：监控 tick 时发现临期 24h 内，用内置账号 + 算式识别自动续（`libeq.js`）；
2. **AI 兜底**：OCR 连续失败时由你执行——
   ```bash
   curl -s "http://127.0.0.1:3000/api/115/ai-captcha" -H "X-Res-Token: $TOK"   # 返回 {key, img(base64 JPEG)}
   # 把 img 解码存成 jpeg，用看图能力读出算式答案（如 15+1= → 16）
   curl -s -X POST "http://127.0.0.1:3000/api/115/ai-login" -H "X-Res-Token: $TOK" \
     -H "Content-Type: application/json" -d '{"key":"<上一步key>","code":"16"}'
   ```
   答案错就重新拉码再试，最多 4 次；成功即时生效（无需重启）。
3. **页面引导**：用户打开网页且临期 48h 时自动弹层填一次算式，提交后同步服务端。

### QQ 群播报机制

磁力离线四类事件（📥 提交 / ✅ 完成 / ⇄ 换源 / ❌ 放弃）走主动消息推送：事件先进缓冲，**每 3 分钟合并推送 1 条**（官方主动消息有频控）；发送失败自动放回缓冲下轮重试。推送目标 = 群白名单，未配置时用「发过消息的群」记忆表（7 天有效）。
诊断三件套：`notify-sim` 注入测试事件、`notify-test` 直发测试文本、`server-data/qqbot.json` 的 log 数组（事件入队/推送结果都有记录）。

### 账号密码

**不在包内**。由用户通过第 6 步的 `node tools/set-account.js "账号" "密码"` 写入 `js/config.js`（`account` / `secret` 字段，密码为 XOR 混淆存储）。服务端每次登录现读该文件——换账号、改密码**无需重启服务**，页面刷新一次即生效。改完后重新打包源码时记得排除 `js/config.js` 或告知接收方含账号信息。

### 安全红线

- `server-data/` 目录含 Cookie/绑定码/token，**重新打包源码时必须排除**：
  `zip -r 包.zip . -x "*/server-data/*" -x "server-data/*"`
- 分享链接 = 磁力池读写权（bucket 就是 sharecode），只发给用户本人设备。
- 绑定码等同 115 管理权，仅存 `/tmp/t115tok_live` 并告知用户；不要写进任何会外发的文件。

### 故障排查

| 症状 | 处理 |
|---|---|
| 磁力落到 115「云下载」而非目标目录 | 检查 `server-data/115.json` 的 `pid` 是否 19 位完整字符串；确认 `addTask()` 走 `wp_path_id` + sign 流程（本文档 §11 已列） |
| 详情/磁力报「观看验证」 | 服务端 OCR 失败率会随站点字体变化，等下一轮自动重试；或让用户开一次页面手动过码 |
| token 401/403 | 站点 JWT 过期 → 走上面三层续期；确认 `siteUid` 与用户账号一致 |
| `/api/115/*` 全部 403「需要绑定码」 | 请求头少了 `X-Res-Token` 或绑定码不对（服务重启不丢绑定码，数据在 server-data） |
| 列表/搜索空 | 站点节点抽风，前端会自动换镜像；服务端看 `server-data/115.json` 的 log 数组 |
| 115 转存/列目录 HTTP 405 或 403 | 115 风控（高频转存触发），自动重试 4 次（1→3→5→10 分钟）后仍失败则让群友重发链接；Cookie 登录态不受影响 |
| QQ 机器人 4004 鉴权失败 | Identify token 必须是字符串 `QQBot <AccessToken>`（已内置正确实现）；AppSecret 填错也会 4004 |
| 机器人 4009 Session timed out | 会话超时，3 秒自动重连（指数退避），无需干预 |
| 群里发链接机器人没反应 | ① 群主没开「获取群内全部消息」→ 群主在手机 QQ 机器人设置里开；② 机器人掉线 → 查 `/api/115/qqbot` 的 connected；③ 机器人不知道群 → 群里先发一条任意消息 |
| 磁力离线事件没推送到群 | 走 notify-sim 注入测试事件验证；看 qqbot.json log 的「事件入队/已推送主动汇报」；确认群在 7 天内发过消息或配了白名单 |
| 全 ISO 分享被跳过想收原盘 | 群里重新发链接并带「要ISO」即可豁免 |
| 重复安装/换目录 | `server-data/` 整个目录拷走即完成数据迁移（含绑定码、监控配置、磁力池） |


---

## 附录 A：QQ 机器人申请流程（q.qq.com，约 10 分钟）

1. 用 QQ 扫码登录 [q.qq.com](https://q.qq.com)（QQ 开放平台，机器人管理）。
2. 「创建机器人」→ 选择**个人主体**（无需企业资质）→ 填名称（如「资源库机器人」）、头像、简介 → 提交（名称审核通常几分钟）。
3. 进入机器人管理 → 「开发设置」页 → 记下 **AppID**（明文显示）→ 点 **AppSecret 的「生成」/「重置」**拿到密钥（只显示一次，立即保存）。
4. 「沙箱配置」页 → 把准备好的测试**群加入沙箱**（审核通过前仅沙箱群可用）。**回调配置（Webhook）保持为空**——本系统走 WebSocket 长连接，网页端无需勾选任何事件。
5. 「发布」→ 提交审核（描述写清用途即可）。审核通过前用沙箱模式完全够用；通过后所有群可用。
6. 手机 QQ → 群设置 → 群机器人 → 添加机器人 → 搜索刚创建的名称 → 添加进群。
7. 回到第 12 步：面板填 AppID/Secret 启动 → 群主开两个权限（获取群内全部消息 + 主动发言）→ 群里发条消息完成群记忆 → 发链接测试。
