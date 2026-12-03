/* 资源库 Web 版 —— 站点 API 客户端
 * 还原自 com.webapp.app.MainActivity 的 httpGet / fetchListApi / fetchResources
 * 站点：0bt0.com（镜像 butailing.com）
 * 接口常量取自原 APK：
 *   API_APP_ID  = 83768d9ad4
 *   API_IDENTITY= 23734adac0301bccdcb107c4aa21f96c
 */
(function (global) {
  'use strict';

  var API_APP_ID = '83768d9ad4';
  var API_IDENTITY = '23734adac0301bccdcb107c4aa21f96c';

  /* 镜像池：取自站点官方「网址发布页」的入口列表。
   * 这些域名共用同一套后端，账号 token 通用；任一域名打不开时自动切换。
   * butailing.com 已改作发布页（API 返回 404），不再作为镜像。
   */
  var MIRRORS = [
    'https://www.0bt0.com',
    'https://www.1bt0.com',
    'https://www.2bt0.com',
    'https://www.6bt0.com',
    'https://www.3bt0.com',
    'https://www.5bt0.com',
    'https://www.9bt0.com',
    'https://www.7bt0.com',
    'https://www.8bt0.com',
    'https://www.butai0.vip',
    'https://www.butai0.one',
    'https://www.butai0.club',
    'https://www.butai0.com',
    'https://www.butai0.xyz',
    'https://www.butai0.dev'
  ];
  var DOWN_TTL = 5 * 60000;      // 失败节点冷却 5 分钟后再试
  var downAt = {};               // 节点 → 失败时间戳

  var UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36';

  var state = {
    mirror: 0,
    token: '',            // 站点 access_token（原 APK 存在 SharedPreferences cfg/siteToken）
    tokenSrc: '',         // 'builtin' = 页面内置；'local' = 本机登录
    tokenExp: 0,          // 内置 token 的过期时间戳（秒）
    base: MIRRORS[0],

    /* ── 自动续登 ──
     * captchaUI: 由 UI 层注入，签名 (captcha, tries) => Promise<{code,key}|null>
     * onLogin / onLoginFail: 登录成功、失败（含用户取消）时的回调
     * reloginP: 正在进行的登录流程，多个并发请求共用，避免弹多次验证码
     */
    captchaUI: null,
    onLogin: null,
    onLoginFail: null,
    reloginP: null,
    lastLoginAt: 0             // 上次登录成功时间，用于避免对"登录也解不开"的内容反复弹窗
  };

  /* 解密内置密码（异或 + base64，仅防明文直读，不是真加密） */
  function secretPass() {
    var cfg = global.APP_CONFIG || {};
    if (!cfg.secret) return '';
    try {
      var raw = atob(cfg.secret);
      var k = cfg.secretKey || 0x5a;
      var out = '';
      for (var i = 0; i < raw.length; i++) out += String.fromCharCode(raw.charCodeAt(i) ^ k);
      return out;
    } catch (e) { return ''; }
  }

  function store(k, v) {
    try { localStorage.setItem('reslib.' + k, v); } catch (e) {}
  }
  function load(k, d) {
    try {
      var v = localStorage.getItem('reslib.' + k);
      return v === null ? d : v;
    } catch (e) { return d; }
  }

  function init() {
    // 恢复上次可用的节点；旧版本存的是索引（可能指向已废弃的 butailing），改用域名判断
    var savedBase = load('baseOk', '');
    var idx = MIRRORS.indexOf(savedBase);
    applyMirror(idx >= 0 ? idx : 0);
    // 登录态优先级：本机登录 > 页面内置 token > 未登录
    var cfg = global.APP_CONFIG || {};
    var localTok = load('token', '');
    // 丢弃上一版遗留的过期 token，否则会一直停在游客态拿不到直链
    if (localTok && jwtExp(localTok) && Date.now() / 1000 > jwtExp(localTok)) {
      try { localStorage.removeItem('reslib.token'); } catch (e) {}
      localTok = '';
    }
    if (localTok) {
      state.token = localTok;
      state.tokenSrc = 'local';
      state.tokenExp = jwtExp(localTok);
    } else if (cfg.token) {
      state.token = cfg.token;
      state.tokenSrc = 'builtin';
      state.tokenExp = cfg.tokenExp || jwtExp(cfg.token);
    }
    applyMirror(state.mirror);
    // 清理旧版本遗留的备用源设置
    try { localStorage.removeItem('reslib.source'); localStorage.removeItem('reslib.qwMirror'); } catch (e) {}
  }

  /* 当前登录态：来源、过期时间、是否过期 */
  function tokenInfo() {
    var exp = state.tokenExp || 0;
    return {
      has: !!state.token,
      src: state.tokenSrc || '',
      exp: exp,
      expired: !!(exp && Date.now() / 1000 > exp)
    };
  }

  /* 解析内置 JWT 的过期时间（本地登录后用于判断新 token 的生命周期） */
  function jwtExp(t) {
    try {
      var p = String(t).split('.')[1];
      p = p.replace(/-/g, '+').replace(/_/g, '/');
      var s = atob(p);
      var o = JSON.parse(decodeURIComponent(escape(s)));
      return o.exp || 0;
    } catch (e) { return 0; }
  }

  function setToken(t) {
    state.token = t || '';
    state.tokenSrc = t ? 'local' : '';
    state.tokenExp = t ? jwtExp(t) : 0;
    if (t) store('token', t);
    else { try { localStorage.removeItem('reslib.token'); } catch (e) {} }
    return state.token;
  }

  /* ---------------- 登录（账号密码 + 图形验证码） ---------------- */

  function getCaptcha() {
    return json('/prod/api/v1/getCaptcha').then(function (j) {
      if (!j || j.code !== 200 || !j.data) throw new Error((j && j.message) || '验证码获取失败');
      return j.data;                       // { key, img(base64) }
    });
  }

  /* 登录成功后返回 access_token；密码仅在本次请求中使用，不做任何存储 */
  function login(username, password, code, key) {
    var base = state.base;
    var q = '/prod/api/v1/login?app_id=' + API_APP_ID + '&identity=' + API_IDENTITY +
      '&code=' + encodeURIComponent(code) +
      '&key=' + encodeURIComponent(key) +
      '&username=' + encodeURIComponent(username) +
      '&password=' + encodeURIComponent(password);
    return fetch(base + q, {
      method: 'GET',
      credentials: 'omit',
      headers: { 'User-Agent': UA, 'Referer': base + '/' }
    }).then(function (r) {
      if (r.status >= 500) {
        var he = new Error('HTTP ' + r.status);
        he.network = true;
        throw he;
      }
      return r.text();
    }).then(function (t) {
      var j;
      try { j = JSON.parse(t); } catch (e) {
        var pe = new Error('返回不是合法 JSON');
        pe.network = true;
        throw pe;
      }
      if (!j.success || !j.data || !j.data.access_token) {
        var err = new Error(j.message || '登录失败');
        err.rejected = true;          // 站方明确拒绝（验证码/密码错），换节点无意义
        throw err;
      }
      return j.data.access_token;
    }).catch(function (err) {
      if (err && err.network) {
        markDown(base);
        var next = pickMirror([base]);
        if (next) switchTo(next);
      }
      throw err;
    });
  }

  /* ---------------- token 失效自动续登 ---------------- */

  /* 站方判定"未登录/凭证过期"的几种返回形态 */
  function needAuth(j) {
    if (!j) return false;
    if (j.code === 401 || j.code === 403) return true;
    if (j.success === false) {
      var m = String(j.message || j.msg || '');
      return /未登录|请登录|登录(已)?(失效|过期)|token|令牌|授权|expired|unauthor/i.test(m);
    }
    return false;
  }

  /* 由 UI 层注册回调：captcha 弹层、登录成功、登录失败 */
  function setAuthHooks(h) {
    h = h || {};
    state.captchaUI = h.captcha || null;
    state.onLogin = h.onLogin || null;
    state.onLoginFail = h.onLoginFail || null;
  }

  /* 走一遍「取算式验证码 → 用户在弹层填结果 → 后台提交账号密码」
   * 并发调用共用同一个 Promise，只会弹一次。
   */
  function relogin() {
    if (state.reloginP) return state.reloginP;

    var cfg = global.APP_CONFIG || {};
    var pass = secretPass();
    if (!cfg.account || !pass) {
      return Promise.reject(new Error('未配置账号密码，无法自动登录'));
    }
    if (!state.captchaUI) {
      return Promise.reject(new Error('登录界面未就绪'));
    }

    var tries = 0;
    var curKey = '';

    function once() {
      return getCaptcha().then(function (cap) {
        curKey = cap.key;
        return state.captchaUI(cap, tries).then(function (ans) {
          if (!ans || !ans.code) {
            var ce = new Error('已取消自动登录');
            ce.canceled = true;
            throw ce;
          }
          curKey = ans.key || curKey;
          return login(cfg.account, pass, ans.code, curKey);
        });
      });
    }

    function retryable(err) {
      if (!err || err.canceled) return false;
      var msg = String(err.message || '');
      // 账号/密码本身有问题，再填多少次验证码都没用，不再重试
      if (/密码|账号|用户名|不存在|禁|封/i.test(msg)) return false;
      if (err.network) return true;                          // 节点抽风，换节点重来
      return /验证码|图形码|算式|错误|过期/i.test(msg);        // 验证码填错/超时
    }

    state.reloginP = once().catch(function (err) {
      if (tries < 2 && retryable(err)) {
        tries++;
        return once();
      }
      throw err;
    }).then(function (tok) {
      setToken(tok);
      state.lastLoginAt = Date.now();
      state.reloginP = null;
      if (state.onLogin) { try { state.onLogin(); } catch (e) {} }
      return tok;
    }, function (err) {
      state.reloginP = null;
      if (state.onLoginFail) { try { state.onLoginFail(err); } catch (e) {} }
      throw err;
    });

    return state.reloginP;
  }

  /* 用当前这张验证码直接登录一次（不经过自动重试循环）。
   * 用于自动流程失败后，用户留在弹层里手动重试的场景。
   */
  function loginWith(code, key) {
    var cfg = global.APP_CONFIG || {};
    var pass = secretPass();
    if (!cfg.account || !pass) return Promise.reject(new Error('未配置账号密码，无法自动登录'));
    return login(cfg.account, pass, code, key).then(function (tok) {
      setToken(tok);
      state.lastLoginAt = Date.now();
      return tok;
    });
  }

  /* 启动时调用：token 缺省或已过期就静默续登；未过期直接放行。
   * force=true：服务端登录态临期（48h 内），也走一遍续登（弹一次算式验证码） */
  function ensureLogin(force) {
    if (state.reloginP) return state.reloginP;
    var ti = tokenInfo();
    if (!force && ti.has && ti.exp && Date.now() / 1000 < ti.exp - 60) {
      return Promise.resolve(state.token);
    }
    var cfg = global.APP_CONFIG || {};
    if (!cfg.account || !secretPass()) return Promise.resolve(state.token);
    return relogin();
  }

  function applyMirror(i) {
    if (i < 0 || i >= MIRRORS.length) i = 0;
    state.mirror = i;
    state.base = MIRRORS[i];
    store('mirror', String(i));
    return state.base;
  }

  /* 与原 APK httpGet 一致：拼 app_id / identity / access_token，带 Referer */
  function withAuth(url) {
    var sep = url.indexOf('?') >= 0 ? '&' : '?';
    var out = url + sep + 'app_id=' + API_APP_ID + '&identity=' + API_IDENTITY;
    if (state.token && out.indexOf('access_token=') < 0) {
      out += '&access_token=' + encodeURIComponent(state.token);
    }
    return out;
  }

  function request(url, opts, tried) {
    opts = opts || {};
    tried = tried || [];
    var base = opts.base || state.base;
    var real = opts.absolute ? url : base + url;
    return fetch(withAuth(real), {
      method: 'GET',
      credentials: 'omit',
      headers: {
        'User-Agent': UA,
        'Referer': base + '/',
        'Accept': 'application/json, text/plain, */*'
      }
    }).then(function (r) {
      // 5xx / 404 视为该节点不可用，交给下面的 catch 换节点
      if (r.status >= 500 || r.status === 404) {
        var err = new Error('HTTP ' + r.status);
        err.httpStatus = r.status;
        throw err;
      }
      return r.text().then(function (t) {
        return { status: r.status, body: t };
      });
    }).catch(function (err) {
      markDown(base);
      var next = tried.concat([base]).length < 3 ? pickMirror(tried.concat([base])) : '';
      if (!next) throw err;
      switchTo(next);
      return request(url, opts, tried.concat([base]));
    });
  }

  /* 选一个还在冷却期外的节点，优先保持域名系列一致（bt0 系列数据更全） */
  function pickMirror(exclude) {
    var now = Date.now();
    var cand = MIRRORS.filter(function (m) {
      if (exclude.indexOf(m) >= 0) return false;
      var t = downAt[m];
      return !t || now - t > DOWN_TTL;
    });
    return cand[0] || '';
  }

  function markDown(base) {
    downAt[base] = Date.now();
  }

  function switchTo(base) {
    var i = MIRRORS.indexOf(base);
    if (i < 0) return;
    state.base = base;
    state.mirror = i;
    store('mirror', String(i));
    store('baseOk', base);
  }

  /* 节点健康状态，供设置页展示 */
  function mirrorInfo() {
    var now = Date.now();
    var down = Object.keys(downAt).filter(function (m) {
      return now - downAt[m] <= DOWN_TTL;
    });
    return { base: state.base, down: down, total: MIRRORS.length };
  }

  /* 启动时测速选最快节点：并发探测 3 个候选，谁先回谁用 */
  function autoPick(count) {
    var saved = load('baseOk', '');
    var cands = [saved].concat(MIRRORS).filter(function (m, i, a) {
      return m && a.indexOf(m) === i;
    }).slice(0, count || 4);

    return Promise.all(cands.map(function (m) {
      var t0 = Date.now();
      return fetch(m + '/prod/api/v1/getVideoMovieList?sa=1&page=1&limit=1&app_id=' +
        API_APP_ID + '&identity=' + API_IDENTITY, {
        credentials: 'omit',
        headers: { 'Referer': m + '/' }
      }).then(function (r) {
        if (!r.ok) throw new Error('bad');
        return r.text();
      }).then(function (t) {
        if (t.indexOf('"success":true') < 0 && t.indexOf('"code":200') < 0) throw new Error('bad');
        return { base: m, ms: Date.now() - t0 };
      }).catch(function () {
        markDown(m);
        return { base: m, ms: 1e9 };
      });
    })).then(function (rs) {
      rs.sort(function (a, b) { return a.ms - b.ms; });
      var best = rs[0];
      if (best && best.ms < 1e9 && best.base !== state.base) {
        switchTo(best.base);
      }
      return state.base;
    });
  }

  /* 统一出口：解析 JSON，并在站方判定"未登录/凭证过期"时自动续登后重放一次 */
  function json(url, opts) {
    opts = opts || {};
    return request(url, opts).then(function (res) {
      var j;
      try { j = JSON.parse(res.body); }
      catch (e) { throw new Error('返回不是合法 JSON: ' + res.body.slice(0, 120)); }

      if (!opts.noAuthRetry && needAuth(j)) {
        return relogin().then(function () {
          return json(url, { base: opts.base, absolute: opts.absolute, noAuthRetry: true });
        });
      }
      return j;
    });
  }

  /* ---------------- 缓存包装 ----------------
   * 站方对详情浏览/磁力查看有配额，重复请求既慢又费配额。
   * 这里做两层缓存（内存 + localStorage），并把同一 URL 的并发请求合并成一次。
   */
  var inflight = {};

  /* 登录态会改变返回内容（网盘直链数量），拼进 key 避免游客态数据串给已登录 */
  function authTag() {
    return state.token ? state.token.slice(-12) : 'anon';
  }

  function shallowCopy(o) {
    var c = {};
    for (var k in o) {
      if (Object.prototype.hasOwnProperty.call(o, k)) c[k] = o[k];
    }
    return c;
  }

  /* 带缓存取 JSON：命中直接返回；未命中发请求并落盘。
   * 列表/搜索结果与登录态无关，key 只用 URL（token 刷新后不用重拉）。
   */
  function cached(url, ttl) {
    var key = url;
    var hit = global.ResCache && global.ResCache.get(key);
    if (hit) return Promise.resolve(hit);
    if (inflight[key]) return inflight[key];

    inflight[key] = json(url).then(function (j) {
      delete inflight[key];
      // "要验证/未登录"这类临时态不落盘，否则验完还是旧结果
      var ok = j && j.code === 200 && !(j.data && j.data.need_view_verify);
      if (ok && global.ResCache) global.ResCache.set(key, j, ttl);
      return j;
    }, function (err) {
      delete inflight[key];
      // 节点抽风时先用过期缓存顶一下，页面不至于空着
      var stale = global.ResCache && global.ResCache.getStale(key);
      if (stale && stale.code === 200) {
        var copy = shallowCopy(stale);
        copy.__stale = true;
        return copy;
      }
      throw err;
    });
    return inflight[key];
  }

  /* ---------------- 列表 ---------------- */

  // tab: 0 电影大全(sa=1) / 1 电视剧大全(sa=2) / 2 最新资源(getTList)
  function fetchMovies(page, limit) {
    return cached('/prod/api/v1/getVideoMovieList?sa=1&page=' + (page || 1) + '&limit=' + (limit || 25), 5 * 60000)
      .then(normalizeList);
  }
  function fetchTv(page, limit) {
    return cached('/prod/api/v1/getVideoMovieList?sa=2&page=' + (page || 1) + '&limit=' + (limit || 25), 5 * 60000)
      .then(normalizeList);
  }
  function fetchSeeds(branch, page, limit) {
    return cached('/prod/api/v1/getTList?sc=' + (branch || 1) + '&page=' + (page || 1) + '&limit=' + (limit || 25), 90 * 1000)
      .then(normalizeList);
  }
  function search(keyword, page, limit) {
    return cached('/prod/api/v1/getVideoList?sb=' + encodeURIComponent(keyword) +
      '&sk=all&page=' + (page || 1) + '&limit=' + (limit || 50), 10 * 60000)
      .then(function (j) {
        var d = (j && j.data) || {};
        var rows = d.data || d.list || [];
        return {
          total: d.total || rows.length,
          stale: !!j.__stale,
          items: rows.map(mapMovie).filter(Boolean)
        };
      });
  }

  /* 统一成 {id, idcode, title, poster, rating, year, region, cls, seedNum, href} */
  function mapMovie(o) {
    if (!o) return null;
    // 种子行的编号只在 mv / aurl 里（如 /mv/3001114），与原 APK firstMatch 逻辑一致
    var code = o.idcode || o.doub_id;
    if (!code) {
      var m = String(o.mv || o.aurl || '').match(/\/mv\/(\d+)/);
      code = m ? m[1] : o.id;
    }
    return {
      id: o.id || o.doub_id,
      idcode: code,
      title: o.title || o.zname || '',
      poster: httpsify(o.image || o.epic || o.pica || ''),
      rating: o.edbf || o.doub_score || '',
      year: o.niandai || o.years || '',
      region: o.production_area || '',
      cls: o['class'] || '',
      seedNum: o.seed_num,
      href: o.aurl || o.mv || '',
      sub: o.zname || ''
    };
  }

  function normalizeList(j) {
    if (!j || j.code !== 200 || !j.data) {
      return { total: 0, items: [], error: (j && j.message) || '接口无数据' };
    }
    var d = j.data;
    var rows = d.list || d.data || [];
    return {
      total: d.total || rows.length,
      page: d.page || 1,
      stale: !!j.__stale,
      items: rows.map(mapMovie).filter(Boolean)
    };
  }

  /* 活跃登录态探针：详情接口会回 wp_locked / wp_free
   * 未登录时所有网盘都算 locked（wp_free=0），登录后 locked 归零。
   * 比 JWT 的 exp 更准 —— 站点提前作废 token 时也能发现。
   */
  function probeAuth() {
    if (state.reloginP) return;                                  // 已经在登录中
    if (Date.now() - state.lastLoginAt < 30 * 60000) return;      // 刚登录过还锁着，多半是 VIP 内容，别再打扰
    setTimeout(function () {
      relogin().catch(function () {});
    }, 600);                                                     // 让详情先渲染出来，别让用户干等
  }

  /* ---------------- 详情 ---------------- */

  /* 站点详情接口 id 参数兼容 id 与 idcode 两种编号，任一可用。
   * 详情是重接口（一半以上流量），缓存 30 分钟；游客态（网盘全锁）不缓存。
   */
  function detail(idOrCode, force) {
    var ck = 'detail:' + idOrCode + '@' + authTag();
    if (!force) {
      var hit = global.ResCache && global.ResCache.get(ck);
      if (hit) return Promise.resolve(hit);
    }

    return json('/prod/api/v1/getVideoDetail?id=' + encodeURIComponent(idOrCode))
      .then(function (j) {
        if (!j || j.code !== 200 || !j.data) {
          throw new Error((j && j.message) || '详情接口无数据');
        }
        // 站点风控：浏览满 view_limit 个详情后要求过图形验证，验证前不返回任何内容
        if (j.data.need_view_verify) {
          var err = new Error('站点要求观看验证');
          err.needVerify = true;
          err.viewLimit = j.data.view_limit || 0;
          throw err;
        }
        var d = normalizeDetail(j.data);
        // 整页网盘都被锁 → 当前其实是游客态，后台补一次登录
        if (d.needLogin) {
          probeAuth();
        } else if (global.ResCache) {
          global.ResCache.set(ck, d, 30 * 60000);
        }
        return d;
      })
      .catch(function (err) {
        // 观看验证要弹层，不能拿旧数据糊弄过去
        if (err && err.needVerify) throw err;
        var stale = global.ResCache && global.ResCache.getStale(ck);
        if (stale) {
          var copy = shallowCopy(stale);
          copy.__stale = true;
          return copy;
        }
        throw err;
      });
  }

  /* 站点官方磁力：recordMagnetView 直接返回 zlink，与详情浏览共用查看配额 */
  function magnetLink(seedId) {
    if (!seedId) return Promise.reject(new Error('缺少种子编号'));
    return json('/prod/api/v1/recordMagnetView?id=' + encodeURIComponent(seedId) + '&grant=')
      .then(function (j) {
        if (!j || j.code !== 200) throw new Error((j && j.message) || '磁力接口无返回');
        if (j.data && j.data.need_view_verify) {
          var err = new Error('站点要求观看验证');
          err.needVerify = true;
          err.viewLimit = j.data.view_limit || 0;
          throw err;
        }
        var z = (j.data && j.data.zlink) || '';
        if (!z) throw new Error('站方未提供磁力链接');
        return z;
      });
  }

  /* 观看验证：站点按 IP 计数，浏览 N 个详情后弹图形码，过码后才能继续 */
  function getViewGateCaptcha() {
    return json('/prod/api/v1/getViewGateCaptcha').then(function (j) {
      if (!j || j.code !== 200 || !j.data) throw new Error((j && j.message) || '验证码获取失败');
      return j.data;                     // { key, img, ttl, length }
    });
  }

  function verifyMovieView(code, key) {
    var q = '/prod/api/v1/verifyMovieView?app_id=' + API_APP_ID + '&identity=' + API_IDENTITY +
      (state.token ? '&access_token=' + encodeURIComponent(state.token) : '');
    return fetch(state.base + q, {
      method: 'POST',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': UA,
        'Referer': state.base + '/'
      },
      body: JSON.stringify({ code: code, key: key })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || j.code !== 200) throw new Error((j && j.message) || '验证失败');
      // 游客态验证成功会下发新 token
      if (j.data && j.data.access_token) setToken(j.data.access_token);
      return j;
    });
  }

  function normalizeDetail(d) {
    var seeds = d.all_seeds || flattenEcca(d.ecca) || [];
    var netdisk = [];
    var src = d.movies_online_seed || {};
    Object.keys(src).forEach(function (k) {
      (src[k] || []).forEach(function (s) {
        netdisk.push({
          type: s.type || k,
          label: NETDISK_LABEL[s.type || k] || (s.type || k),
          name: s.seed_name || '',
          link: s.link || '',
          code: s.code || '',
          user: s.nickname || '',
          date: s.created_at || s.updated_at || '',
          needVip: s.need_vip === 1
        });
      });
    });
    return {
      title: d.title || '',
      otitle: d.otitle || '',
      poster: httpsify(d.image || ''),
      score: d.doub_score || '',
      imdb: d.IMDB_score || '',
      year: d.years || '',
      release: d.release || '',
      cls: d['class'] || '',
      region: d.production_area || '',
      longTime: d.long_time || '',
      language: d.language || '',
      tags: d.tags || '',
      director: d.director || '',
      writers: d.edit || '',
      cast: d.performer || '',
      abstract: d.abstract || '',
      quality: (d.quality || '').split(',').filter(Boolean),
      seedNum: d.znum || seeds.length,
      seeds: seeds.map(function (s) {
        return {
          id: s.id,
          name: s.zname || '',
          size: s.zsize || '',
          quality: s.zqxd || '',
          down: s.down || '',
          zlink: s.zlink || '',
          needVip: s.need_vip === 1,
          date: s.ezt || ''
        };
      }),
      netdisk: netdisk,
      // 登录态指标：wp_free 是登录后才放开的条数，wp_locked 是当前被锁的条数
      needLogin: !!(d.wp_locked > 0 && !d.wp_free),
      wpFree: d.wp_free || 0,
      wpLocked: d.wp_locked || 0
    };
  }

  function flattenEcca(ecca) {
    if (!ecca) return [];
    var out = [];
    Object.keys(ecca).forEach(function (k) {
      (ecca[k] || []).forEach(function (s) { out.push(s); });
    });
    return out;
  }

  var NETDISK_LABEL = {
    baidu: '百度网盘', ali: '阿里网盘', aliyundrive: '阿里网盘', quark: '夸克网盘',
    xunlei: '迅雷网盘', guangya: '光鸭云盘', '115': '115网盘', pan123: '123网盘',
    uc: 'UC网盘', tianyi: '天翼云盘', mobile: '移动云盘'
  };

  function httpsify(u) {
    if (!u) return '';
    // 站点对无海报的影片返回相对占位图 /images/nopic.png（本身 404），统一置空走前端灰底
    if (u.indexOf('nopic') >= 0) return '';
    if (u.indexOf('//') === 0) return 'https:' + u;
    if (u.indexOf('http://') === 0) return 'https://' + u.slice(7);
    if (u.charAt(0) === '/') return state.base + u;
    return u;
  }

  /* 海报缩略图：原图床单张 2–4 秒，走公共图片代理转 300px webp，命中缓存后 0.2 秒。
   * 代理挂了由调用方 onerror 回退原图，不影响可用性。 */
  function thumb(u) {
    var src = httpsify(u);
    if (!src || src.indexOf('images.weserv.nl') >= 0) return src;
    var bare = src.replace(/^https?:\/\//, '');
    return 'https://images.weserv.nl/?url=' + encodeURIComponent(bare) +
      '&w=300&output=webp&q=72&we';
  }

  global.API = {
    init: init,
    state: state,
    MIRRORS: MIRRORS,
    applyMirror: applyMirror,
    autoPick: autoPick,
    mirrorInfo: mirrorInfo,
    thumb: thumb,
    setToken: setToken,
    tokenInfo: tokenInfo,
    getCaptcha: getCaptcha,
    login: login,
    relogin: relogin,
    ensureLogin: ensureLogin,
    loginWith: loginWith,
    setAuthHooks: setAuthHooks,
    fetchMovies: fetchMovies,
    fetchTv: fetchTv,
    fetchSeeds: fetchSeeds,
    search: search,
    detail: detail,
    getViewGateCaptcha: getViewGateCaptcha,
    verifyMovieView: verifyMovieView,
    magnetLink: magnetLink
  };
})(window);
