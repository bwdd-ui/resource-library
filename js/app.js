/* 资源库 Web 版 —— 交互层
 * 布局与流程对照原 APK MainActivity.onCreate / fetch / openDetail / buildFilterBody
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var state = {
    tab: 0,          // 0 电影 1 剧集 2 最新资源
    page: 1,
    branch: 1,       // 最新资源分支：1..5
    keyword: '',
    items: [],
    total: 0,
    loading: false,
    pendingIdcode: '',   // 观看验证通过后要重新打开的详情
    pendingMagnet: null, // 观看验证通过后要补拿的磁力
    sel: { type: 0, region: 0, year: 0, quality: 0, tag: 0, sort: 0 }
  };

  var PAGE_SIZE = 25;
  function totalPages() { return Math.max(1, Math.ceil((state.total || 0) / PAGE_SIZE)); }
  function renderPager() {
    var pager = $('pager');
    if (!pager) return;
    var tp = totalPages();
    pager.hidden = false;
    $('pageInfo').textContent = state.page + ' / ' + tp;
    $('prevPage').disabled = state.page <= 1;
    $('nextPage').disabled = state.page >= tp;
  }

  var FILTERS = {
    type:   ['全部','喜剧','剧情','动作','爱情','科幻','动画','悬疑','犯罪','恐怖','战争','纪录片'],
    region: ['全部','大陆','美国','香港','日本','韩国','英国','法国','台湾'],
    year:   ['全部','2026','2025','2024','2023','2022','2021','2020'],
    quality:['全部','WEB-1080P','WEB-4K','1080P蓝光','4K蓝光','蓝光原盘'],
    tag:    ['全部','心理','冷门','人性','丧尸','搞笑','吸血鬼','温情','魔幻'],
    sort:   ['更新时间','添加时间','上映时间','评分最高','评分人数']
  };
  var BRANCHES = ['电影','电视剧','近日热门','本周热门','本月热门'];
  var SORTS_ID = ['1','3','4','5','6'];

  /* 网盘种类：展示顺序 + 标识色（沿用各家品牌色，弱化成一枚圆点） */
  var NET_ORDER = [
    ['115', '115网盘'], ['quark', '夸克网盘'], ['guangya', '光鸭云盘'],
    ['baidu', '百度网盘'], ['xunlei', '迅雷网盘'], ['ali', '阿里网盘'],
    ['uc', 'UC网盘'], ['tianyi', '天翼云盘'], ['pan123', '123网盘'], ['mobile', '移动网盘']
  ];
  var NET_COLOR = {
    '115': '#1D7FE0', quark: '#3D5AFE', guangya: '#FF7A2F', baidu: '#2E64F0',
    xunlei: '#00A0E9', ali: '#6C4BFF', uc: '#FF8A00', tianyi: '#0F72D8',
    pan123: '#2AA6FF', mobile: '#1E9BFF'
  };
  function netName(t) {
    for (var i = 0; i < NET_ORDER.length; i++) {
      if (NET_ORDER[i][0] === t) return NET_ORDER[i][1];
    }
    return t || '其他网盘';
  }
  function netRank(t) {
    for (var i = 0; i < NET_ORDER.length; i++) {
      if (NET_ORDER[i][0] === t) return i;
    }
    return NET_ORDER.length;
  }

  /* ---------------- 工具 ---------------- */
  var toastTimer;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1900);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtSize(s) { return s || ''; }

  /* ---------------- 视图切换 ---------------- */
  function showView(which) {
    ['viewList', 'viewDetail'].forEach(function (id) {
      $(id).classList.toggle('active', id === which);
    });
    $('backBtn').hidden = which !== 'viewDetail';
    // 详情/设置页进入沉浸模式：隐藏列表页专属的搜索区、筛选条、主标签、分类条、翻页条
    document.body.classList.toggle('plain-mode', which !== 'viewList');
  }

  /* ---------------- 列表渲染 ---------------- */
  function renderGrid(items) {
    var grid = $('grid');
    if (!items.length) {
      grid.innerHTML = '';
      renderEmpty('暂无数据，试试调整筛选');
      return;
    }
    $('listEmpty').hidden = true;
    grid.innerHTML = items.map(function (it, i) {
      var badge = it.rating ? '<span class="badge">★ ' + esc(it.rating) + '</span>' : '';
      var corner = it.year ? '<span class="corner">' + esc(it.year) + '</span>' : '';
      // 首屏 9 张立即加载，其余懒加载：避免线上图床慢导致首屏大面积空白
      var loadMode = i < 9 ? 'eager' : 'lazy';
      var prio = i < 6 ? ' fetchpriority="high"' : '';
      var imgTag = it.poster
        ? '<img loading="' + loadMode + '"' + prio + ' decoding="async" referrerpolicy="no-referrer" src="' + esc(API.thumb(it.poster)) + '"' +
          ' data-fb="' + esc(it.poster) + '" alt="" ' +
          'onload="this.classList.add(\'ok\')" ' +
          'onerror="var f=this.dataset.fb;if(f){this.dataset.fb=\'\';this.src=f}else{this.style.visibility=\'hidden\'}">'
        : '<div class="poster-ph"></div>';
      return '<div class="card" data-id="' + esc(it.idcode || it.id) + '">' +
        '<div class="poster">' +
        imgTag +
        corner + badge + '</div>' +
        '<div class="card-title">' + esc(it.title) + '</div>' +
        '</div>';
    }).join('');
    grid.querySelectorAll('.card').forEach(function (el) {
      el.addEventListener('click', function () { openDetail(el.dataset.id); });
    });
  }

  function renderRows(items) {
    var list = $('rowList');
    if (!items.length) {
      list.innerHTML = '';
      renderEmpty('暂无数据，试试调整筛选');
      return;
    }
    $('listEmpty').hidden = true;
    list.innerHTML = items.map(function (it, i) {
      return '<div class="row" data-i="' + i + '">' +
        (it.poster ? '<img class="row-thumb" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' + esc(it.poster) + '" alt="" onerror="this.style.visibility=\'hidden\'">' : '<div class="row-thumb row-thumb-ph"></div>') +
        '<div class="row-body">' +
        '<div class="row-title">' + esc(it.sub || it.title) + '</div>' +
        '<div class="row-meta">' +
        (it.title ? '<span class="tag">' + esc(it.title) + '</span>' : '') +
        (it.year ? '<span>' + esc(it.year) + '</span>' : '') +
        (it.region ? '<span>' + esc(it.region) + '</span>' : '') +
        (it.rating ? '<span>★ ' + esc(it.rating) + '</span>' : '') +
        '</div></div></div>';
    }).join('');
    list.querySelectorAll('.row').forEach(function (el) {
      el.addEventListener('click', function () {
        var it = items[+el.dataset.i];
        openDetail(it.idcode || it.id);
      });
    });
  }

  function renderEmpty(msg) {
    var e = $('listEmpty');
    e.hidden = false;
    e.innerHTML = esc(msg).replace(/\n/g, '<br>');
    var b = document.createElement('button');
    b.textContent = '点这里重试';
    b.onclick = function () { load(); };
    e.appendChild(document.createElement('br'));
    e.appendChild(b);
  }

  /* ---------------- 数据加载 ---------------- */
  function load() {
    if (state.loading) return;
    state.loading = true;
    $('listEmpty').hidden = true;
    $('listLoading').style.display = 'grid';
    $('grid').innerHTML = '';
    $('rowList').innerHTML = '';

    // 搜索结果统一用海报网格；"最新资源"tab 无关键词时用列表行。修复原版搜索与该tab冲突的bug
    var isSeedTab = state.tab === 2 && !state.keyword;
    $('grid').hidden = isSeedTab;
    $('rowList').hidden = !isSeedTab;

    var p;
    if (state.keyword) {
      p = API.search(state.keyword, state.page);
    } else if (state.tab === 0) {
      p = API.fetchMovies(state.page);
    } else if (state.tab === 1) {
      p = API.fetchTv(state.page);
    } else {
      p = API.fetchSeeds(state.branch, state.page);
    }

    p.then(function (res) {
      state.loading = false;
      $('listLoading').style.display = 'none';
      state.items = res.items || [];
      // 应用本地筛选（类型/地区/年份）——原版定义了 localFilter 却没调用，这里修复
      if (!state.keyword) state.items = localFilter(state.items);
      state.total = res.total || state.items.length;
      if (state.keyword && state.items.length === 0) {
        renderEmpty('没有搜到「' + state.keyword + '」');
        return;
      }
      if (isSeedTab) renderRows(state.items); else renderGrid(state.items);
      renderPager();
      if (res.error) renderEmpty(res.error);
      else if (res.stale) toast('网络不稳，先显示上次缓存的内容');
    }).catch(function (err) {
      state.loading = false;
      $('listLoading').style.display = 'none';
      renderEmpty('加载失败：' + (err && err.message ? err.message : '网络异常') +
        '\n可直接在浏览器打开站点查看：' + API.state.base);
    });
  }

  /* ---------------- 详情 ---------------- */
  /* 打开详情：先查本地增量库，命中就直接渲染、完全不请求站点（省配额）；
     没命中才去站点取，取回来顺手存进本地库。 */
  function openDetail(idcode, force) {
    if (!idcode) return;
    state.currentIdcode = idcode;
    state.currentDetail = null;
    showView('viewDetail');
    $('detailBody').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    ensureOCR();          // 后台预热识别模块，真碰上验证时就不用等下载

    var key = String(idcode);
    var pre = (!force && window.LocalLib)
      ? LocalLib.get(key).catch(function () { return null; })
      : Promise.resolve(null);

    pre.then(function (row) {
      if (state.currentIdcode !== idcode) return;          // 用户已经切走
      if (row && row.data) {
        var d = row.data;
        d.__fromLocal = true;
        d.__savedAt = row.savedAt;
        d.__idcode = key;
        mergeStoredMagnets(key, d).then(function () {
          if (state.currentIdcode !== idcode) return;
          renderDetail(d);
        });
        return;                                             // 不再请求站点
      }
      fetchDetail(idcode, force);
    });
  }

  /* 把已复制存下的磁力补进详情种子：详情被淘汰、或接口没给磁力时，照样能直接复制 */
  function mergeStoredMagnets(key, d) {
    if (!window.LocalLib || !LocalLib.magnetMap || !d) return Promise.resolve(d);
    return LocalLib.magnetMap(key).then(function (map) {
      if (d.seeds && map) {
        d.seeds.forEach(function (s) {
          var m = map[String(s.id)];
          if (m && !s.magnet) s.magnet = m;
        });
      }
      return d;
    }).catch(function () { return d; });
  }

  function fetchDetail(idcode, force) {
    var body = $('detailBody');
    var key = String(idcode);

    API.detail(idcode, force).then(function (d) {
      if (state.currentIdcode !== idcode) return;
      d.__idcode = key;
      mergeStoredMagnets(key, d).then(function () {
        if (state.currentIdcode !== idcode) return;
        renderDetail(d);
        if (d.__stale) toast('网络不稳，先显示上次缓存的内容');

        // 取回来的资源存进本地增量库，下次再看就是零请求
        if (window.LocalLib && !d.needLogin) LocalLib.save(key, d);
      });
    }).catch(function (err) {
      if (state.currentIdcode !== idcode) return;
      // 站点风控：浏览满额后要先过图形验证。全程后台静默处理，成功后自动重进详情
      if (err && err.needVerify) {
        state.pendingIdcode = idcode;
        ensureGate(err.viewLimit);
        return;
      }
      body.innerHTML =
        '<div class="empty">详情加载失败：' + esc(err.message || '未知错误') +
        '<br>可换镜像节点后重试，或直接在浏览器打开站点查看。' +
        '<br><a href="' + esc(API.state.base + '/mv/' + idcode) + '" target="_blank" rel="noopener"' +
        ' style="color:#FF6B35">在网页中打开</a></div>';
    });
  }

  /* "3 天前"这种相对时间，本地库角标用 */
  function fmtAgo(ts) {
    if (!ts) return '';
    var s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + ' 分钟前';
    if (s < 86400) return Math.round(s / 3600) + ' 小时前';
    if (s < 86400 * 30) return Math.round(s / 86400) + ' 天前';
    return Math.round(s / 86400 / 30) + ' 个月前';
  }

  function renderDetail(d) {
    state.currentDetail = d;
    // 合并本地资源库：按片名匹配出真实磁力/ED2K/115 链接，补上站点因VIP拿不到磁力的短板
    var siteSeeds = (d.seeds || []).filter(function (s) { return !s.local; });
    var localRows = [];
    if (window.LocalDB && d.title) {
      // 站点种子已经拿到同一磁力时不再重复列一条
      var siteHash = {};
      siteSeeds.forEach(function (s) {
        var mm = /btih:([a-z0-9]+)/i.exec(s.magnet || s.zlink || '');
        if (mm) siteHash[mm[1].toLowerCase()] = 1;
      });
      localRows = LocalDB.search(d.title, 400).filter(function (r) {
        return !(r.hash && siteHash[r.hash]);
      }).map(function (r) {
        return {
          id: 'local_' + r.i, name: r.name, size: r.size, quality: r.typeName,
          hash: r.hash || '',
          down: '', date: '', needVip: false, link: r.link, local: true, localType: r.typeName
        };
      });
    }
    var seeds = localRows.concat(siteSeeds);
    var nets = d.netdisk || [];
    var html = '';

    html += '<div class="hero">' +
      '<div class="hero-bg">' + (d.poster ? '<img src="' + esc(API.thumb(d.poster)) + '" alt="" referrerpolicy="no-referrer">' : '') + '</div>' +
      '<div class="hero-inner">' +
      (d.poster
        ? '<img class="hero-poster" src="' + esc(API.thumb(d.poster)) + '" data-fb="' + esc(d.poster) + '" alt="" referrerpolicy="no-referrer" ' +
          'onerror="var f=this.dataset.fb;if(f){this.dataset.fb=\'\';this.src=f}else{this.style.visibility=\'hidden\'}">'
        : '<div class="hero-poster hero-poster-ph"></div>') +
      '<div class="hero-info">' +
      '<h1 class="hero-title">' + esc(d.title || '') + '</h1>' +
      '<div class="hero-sub">' + esc(d.otitle || d.cls || '') + '</div>' +
      '<div class="hero-chips">' +
      (d.score ? '<span class="hchip hot">豆瓣 ' + esc(d.score) + '</span>' : '') +
      (d.imdb ? '<span class="hchip">IMDb ' + esc(d.imdb) + '</span>' : '') +
      (d.year ? '<span class="hchip">' + esc(d.year) + '</span>' : '') +
      (d.region ? '<span class="hchip">' + esc(d.region) + '</span>' : '') +
      (d.longTime ? '<span class="hchip">' + esc(d.longTime) + '</span>' : '') +
      '</div></div></div></div>';

    // 本地增量库命中：明确告诉用户"没走网络"，并给一个手动刷新入口
    if (d.__fromLocal) {
      html += '<div class="local-bar"><i class="lb-dot"></i>' +
        '本地库 · ' + esc(fmtAgo(d.__savedAt)) + '存入，本次未请求站点' +
        '<button id="refreshDetail">从站点刷新</button></div>';
    }

    if (d.abstract) {
      html += '<div class="sec"><h3><i class="dot"></i>剧情简介</h3>' +
        '<div class="synopsis clamp" id="syn">' + esc(d.abstract) + '</div>' +
        '<button class="more" id="synMore">展开全部</button></div>';
    }

    var infoRows = [
      ['导演', d.director], ['编剧', d.writers], ['主演', d.cast],
      ['类型', d.cls], ['地区', d.region], ['语言', d.language],
      ['上映', d.release], ['标签', d.tags]
    ].filter(function (r) { return r[1]; });
    if (infoRows.length) {
      html += '<div class="sec"><h3><i class="dot"></i>影片信息</h3><div class="info-grid">' +
        infoRows.map(function (r) {
          return '<div class="info-row"><span class="k">' + esc(r[0]) + '</span>' +
            '<span class="v">' + esc(r[1]) + '</span></div>';
        }).join('') + '</div></div>';
    }

    html += '<div class="sec" id="resSection">' +
      '<h3><i class="dot"></i>资源 <span style="color:#8A8A93;font-weight:400;font-size:12px">' +
      '（磁力 ' + seeds.length + ' · 网盘 ' + nets.length + '）' +
      (localRows.length ? '<br><span style="color:#1a9c6b;font-weight:400;font-size:11px">其中 ' + localRows.length + ' 条来自本地资源库，可直接复制</span>' : '') +
      '</span></h3>' +
      '<div class="seg">' +
      '<button class="' + (seeds.length ? 'active' : '') + '" id="segSeed">磁力/种子</button>' +
      '<button class="' + (!seeds.length && nets.length ? 'active' : '') + '" id="segNet">网盘</button>' +
      '</div>' +
      '<div class="quality-bar" id="qualityBar"></div>' +
      '<div id="resBody"></div></div>';

    $('detailBody').innerHTML = html;

    var refreshBtn = $('refreshDetail');
    if (refreshBtn) refreshBtn.onclick = function () {
      openDetail(state.currentIdcode, true);
    };

    var more = $('synMore');
    if (more) more.onclick = function () {
      var syn = $('syn');
      var open = syn.classList.toggle('clamp');
      more.textContent = open ? '展开全部' : '收起';
    };

    var segSeed = $('segSeed'), segNet = $('segNet');
    var qualityBar = $('qualityBar');
    var curQ = 'all';
    var curNet = 'all';
    var QUALITY = [['all', '全部'], ['4k', '4K'], ['dv', '杜比视界'], ['1080', '1080P'], ['720', '720P']];
    var qMatch = function (r, q) {
      if (q === 'all') return true;
      var s = String(r.name || '');
      if (q === '4k') return /2160p|4k|uhd/i.test(s);
      if (q === 'dv') return /dolby[.\s-]?vision|杜比视界|dovi/i.test(s);
      if (q === '1080') return /1080p/i.test(s);
      if (q === '720') return /720p/i.test(s);
      return true;
    };
    var paintQuality = function (rows) {
      if (!qualityBar) return;
      var counts = {};
      QUALITY.forEach(function (p) {
        counts[p[0]] = rows.filter(function (r) { return qMatch(r, p[0]); }).length;
      });
      qualityBar.innerHTML = QUALITY.map(function (p) {
        if (p[0] !== 'all' && !counts[p[0]]) return '';
        return '<button class="qchip' + (curQ === p[0] ? ' active' : '') + '" data-q="' + p[0] + '">' +
          p[1] + ' ' + counts[p[0]] + '</button>';
      }).join('');
      qualityBar.querySelectorAll('.qchip').forEach(function (b) {
        b.onclick = function () { curQ = b.dataset.q; paint('seed'); };
      });
    };

    /* 网盘种类：固定优先级（115 在前，站方主推转存），只展示有数据的；未知类型追加在末尾 */
    var paintNetTypes = function () {
      if (!qualityBar) return;
      if (!nets.length) { qualityBar.innerHTML = ''; return; }
      var counts = {};
      nets.forEach(function (n) {
        var t = n.type || 'other';
        counts[t] = (counts[t] || 0) + 1;
      });
      var chips = [['all', '全部', nets.length]];
      NET_ORDER.forEach(function (p) {
        if (counts[p[0]]) chips.push([p[0], p[1], counts[p[0]]]);
      });
      Object.keys(counts).forEach(function (t) {
        var known = NET_ORDER.some(function (p) { return p[0] === t; });
        if (!known) chips.push([t, netName(t), counts[t]]);
      });
      qualityBar.innerHTML = chips.map(function (c) {
        return '<button class="qchip' + (curNet === c[0] ? ' active' : '') + '" data-net="' + esc(c[0]) + '">' +
          c[1] + ' ' + c[2] + '</button>';
      }).join('');
      qualityBar.querySelectorAll('.qchip').forEach(function (b) {
        b.onclick = function () { curNet = b.dataset.net; paint('net'); };
      });
    };
    var paint = function (which) {
      segSeed.classList.toggle('active', which === 'seed');
      segNet.classList.toggle('active', which === 'net');
      if (which === 'seed') {
        paintQuality(seeds);
        renderRes(seeds.filter(function (r) { return qMatch(r, curQ); }), 'seed');
      } else {
        paintNetTypes();
        // 全部视图下按网盘种类聚拢，同类相邻，避免多种网盘混排
        var list = curNet === 'all'
          ? nets.slice().sort(function (a, b) { return netRank(a.type) - netRank(b.type); })
          : nets.filter(function (n) { return (n.type || 'other') === curNet; });
        renderRes(list, 'net');
      }
    };
    segSeed.onclick = function () { paint('seed'); };
    segNet.onclick = function () { paint('net'); };
    paint(seeds.length ? 'seed' : 'net');
  }

  function renderRes(rows, which) {
    var body = $('resBody');
    if (!rows || !rows.length) {
      body.innerHTML = '<div class="empty" style="padding:28px 0">这一类暂无资源，可切换另一类或换镜像节点</div>';
      return;
    }
    var tip = '';
    if (which === 'net') {
      var locked = rows.filter(function (r) { return !r.link; }).length;
      if (locked > 0 && locked >= rows.length * 0.5) {
        tip = '<div class="net-tip">共 ' + rows.length + ' 条，其中 ' + locked +
          ' 条要登录后才给直链 <button class="net-login" id="netRelogin">自动登录</button></div>';
      }
    }
    body.innerHTML = tip + rows.map(function (r, i) {
      if (which === 'seed') {
        var acts;
        if (r.local) {
          acts = '<div class="res-acts">' +
            '<button class="ract primary" data-act="mag">复制磁力</button></div>';
        } else if (r.down) {
          acts = '<div class="res-acts">' +
            '<button class="ract primary" data-act="mag">复制磁力</button>' +
            '<button class="ract" data-act="torrent" title="下载 .torrent 种子文件">种子</button>' +
            '</div>';
        } else {
          acts = '<div class="res-acts"><span class="ract off">' +
            (r.needVip ? '需 VIP' : '需登录') + '</span></div>';
        }
        return '<div class="res-card' + (r.down || r.link ? '' : ' nolink') + '" data-i="' + i + '">' +
          '<div class="res-main">' +
          '<div class="res-name">' + esc(r.name) + '</div>' +
          '<div class="res-meta">' +
          '<span class="tag">' + esc(r.quality || r.localType || '') + '</span>' +
          '<span>' + esc(fmtSize(r.size)) + '</span>' +
          (r.local ? '<span class="local-badge">本地库</span>' : '') +
          (!r.local && r.magnet ? '<span class="local-badge">磁力已存</span>' : '') +
          (r.needVip ? '<span class="vip">VIP 专享</span>' : '') +
          (r.date ? '<span>' + esc(r.date) + '</span>' : '') +
          '</div></div>' + acts + '</div>';
      }
      var typeName = netName(r.type);
      var color = NET_COLOR[r.type] || '#9A9AA3';
      var hasLink = !!r.link;
      return '<div class="res-card' + (hasLink ? '' : ' nolink') + '" data-i="' + i + '">' +
        '<div class="res-main">' +
        '<div class="net-kind"><i class="ndot" style="background:' + color + '"></i>' + esc(typeName) + '</div>' +
        '<div class="res-name">' + esc(r.name || '（未命名资源）') + '</div>' +
        '<div class="res-meta">' +
        (r.date ? '<span>更新 ' + esc(String(r.date).slice(0, 10)) + '</span>' : '') +
        (r.user ? '<span>' + esc(r.user) + '</span>' : '') +
        '</div></div>' +
        '<div class="res-acts">' +
        (hasLink
          ? '<button class="ract" data-act="copy">复制</button>' +
            '<button class="ract primary" data-act="open">打开</button>'
          : '<span class="ract off">' + (r.needVip ? '需 VIP' : '需登录') + '</span>') +
        '</div></div>';
    }).join('');

    var reloginBtn = $('netRelogin');
    if (reloginBtn) {
      reloginBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        reloginBtn.disabled = true;
        reloginBtn.textContent = '登录中…';
        API.relogin().then(function () {
          reloginBtn.disabled = false;
          reloginBtn.textContent = '自动登录';
        }).catch(function (err) {
          reloginBtn.disabled = false;
          reloginBtn.textContent = '自动登录';
          if (err && err.canceled) return;
          toast((err && err.message) || '登录失败');
        });
      });
    }

    body.querySelectorAll('.res-card').forEach(function (el) {
      var r = rows[+el.dataset.i];
      if (which === 'seed') {
        var magBtn = el.querySelector('[data-act="mag"]');
        var torBtn = el.querySelector('[data-act="torrent"]');
        if (magBtn) magBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          copyMagnet(r, magBtn);
        });
        if (torBtn) torBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          window.open(API.state.base + r.down, '_blank', 'noopener');
        });
        el.addEventListener('click', function () {
          if (r.local) { copyText(r.link); return; }
          if (!r.down) {
            toast(r.needVip ? '这条是 VIP 专享，需在站方登录后查看' : '这条没有可用直链（需站内登录）');
            return;
          }
          copyMagnet(r, magBtn);
        });
        return;
      }
      // 网盘：单独给复制/打开按钮，点卡片空白处等同于打开
      el.querySelectorAll('[data-act]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (!r.link) { toast('这条没有公开链接（需站内登录）'); return; }
          if (btn.dataset.act === 'copy') copyText(r.link, '已复制' + netName(r.type) + '链接');
          else window.open(r.link, '_blank', 'noopener');
        });
      });
      el.addEventListener('click', function () {
        if (!r.link) {
          toast(r.needVip ? '这条是 VIP 专享，登录也拿不到，需站方会员' : '这条没有公开直链，点上方「自动登录」试试');
          return;
        }
        window.open(r.link, '_blank', 'noopener');
      });
    });
  }

  /* 磁力拿到后：写进独立的永久磁力表 + 回写详情，并同步到云端（多设备共用） */
  function rememberMagnet(seed, m) {
    if (!m || !seed || seed.local || !window.LocalLib) return;
    var d = state.currentDetail;
    var key = (d && d.__idcode) || state.currentIdcode;
    var sid = seed.id == null ? '' : String(seed.id);
    var item = {
      key: String(key || '') + ':' + sid,
      idcode: String(key || ''),
      seedId: sid,
      title: (d && d.title) || '',
      seedName: seed.name || '',
      size: seed.size || '',
      quality: seed.quality || '',
      magnet: m,
      savedAt: Date.now()
    };
    LocalLib.saveMagnet(item);
    if (key) LocalLib.setSeedMagnet(key, seed.id, m);
    if (window.ResSync) ResSync.pushItem(item);
  }

  /* 云端同步回来的磁力：并入本地资源索引，当前详情正好是这部片就即时补上 */
  function applySyncedMagnets(items) {
    if (!items || !items.length) return;
    if (window.LocalDB && LocalDB.addExtra) {
      LocalDB.addExtra(items.map(function (it) {
        return { title: it.title, seedName: it.seedName, size: it.size, link: it.magnet, hash: it.hash };
      }));
    }
    var d = state.currentDetail;
    if (!d || !d.__idcode || !d.seeds) return;
    var id = String(d.__idcode);
    var map = {};
    items.forEach(function (it) {
      if (String(it.idcode) === id && it.seedId) map[String(it.seedId)] = it.magnet;
    });
    if (!Object.keys(map).length) return;
    var changed = false;
    d.seeds.forEach(function (s) {
      var m = map[String(s.id)];
      if (m && !s.magnet) { s.magnet = m; changed = true; }
    });
    if (!changed) return;
    var y = window.scrollY;
    renderDetail(d);          // 重新渲染，让种子行出现「磁力已存」
    window.scrollTo(0, y);
  }

  /* 复制磁力：本地库直接复制；站点种子现场下载 .torrent 算 infohash 再拼 magnet */
  function copyMagnet(seed, btn) {
    if (!seed) return;
    if (seed.local) {
      if (seed.link) copyText(seed.link);
      else toast('这条没有可复制的链接');
      return;
    }
    if (!window.Magnet) { toast('磁力模块未加载'); return; }
    var old = btn ? btn.textContent : '';
    if (seed.magnet) { copyText(seed.magnet); return; }
    var hit = Magnet.cached(seed);
    if (hit) { rememberMagnet(seed, hit); copyText(hit); return; }
    if (!btn) return;
    if (btn.dataset.busy === '1') return;
    btn.dataset.busy = '1';
    btn.textContent = '获取中';
    btn.classList.add('busy');

    Magnet.get(seed, API.state.base).then(function (m) {
      rememberMagnet(seed, m);
      copyText(m);
      btn.textContent = '已复制';
      btn.dataset.busy = '';
      btn.classList.remove('busy');
      setTimeout(function () { btn.textContent = old; }, 1400);
    }).catch(function (err) {
      btn.textContent = old;
      btn.dataset.busy = '';
      btn.classList.remove('busy');
      // 配额用尽：后台静默过验证，通过后自动把这条磁力补上
      if (err && err.needVerify) {
        state.pendingMagnet = seed;
        ensureGate(err.viewLimit);
        return;
      }
      var msg = String((err && err.message) || err || '');
      if (/不是 bencode|过期/.test(msg)) toast('这条链接已过期，退出详情重进再试');
      else if (/HTTP|Failed|fetch/i.test(msg)) toast('种子读取失败，可点「种子」直接下载');
      else toast(msg || '磁力解析失败');
    });
  }

  /* 复制文本到剪贴板（本地库磁力链接用） */
  function copyText(text, msg) {
    if (!text) { toast('没有可复制的内容'); return; }
    var ok = msg || '已复制磁力链接';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(ok); })
        .catch(function () { fallbackCopy(text, ok); });
    } else fallbackCopy(text, ok);
  }
  function fallbackCopy(text, msg) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(msg || '已复制磁力链接'); }
    catch (e) { toast('复制失败，请手动选择'); }
    document.body.removeChild(ta);
  }

  /* 本地库晚于详情加载完成时，重新合并资源并刷新详情 */
  /* 本地索引晚于详情就绪时，重渲染一次让新资源进来（检索与去重都在 renderDetail 里做） */
  function mergeLocalResources(d) {
    if (!d || !$('viewDetail').classList.contains('active')) return;
    renderDetail(d);
  }

  /* ---------------- 筛选 ---------------- */
  function buildFilterSheet() {
    var body = $('filterBody');
    var groups = [
      ['影视类型', 'type'], ['制片地区', 'region'], ['上映年份', 'year'],
      ['资源画质', 'quality'], ['影视标签', 'tag'], ['排序方式', 'sort']
    ];
    body.innerHTML = groups.map(function (g) {
      var key = g[1];
      var opts = FILTERS[key];
      return '<div class="fgroup"><div class="ft">' + esc(g[0]) + '</div>' +
        '<div class="fopts" data-key="' + key + '">' +
        opts.map(function (o, i) {
          return '<button class="fopt' + (state.sel[key] === i ? ' active' : '') +
            '" data-i="' + i + '">' + esc(o) + '</button>';
        }).join('') + '</div></div>';
    }).join('');

    body.querySelectorAll('.fopts').forEach(function (wrap) {
      wrap.addEventListener('click', function (e) {
        var b = e.target.closest('.fopt');
        if (!b) return;
        state.sel[wrap.dataset.key] = +b.dataset.i;
        wrap.querySelectorAll('.fopt').forEach(function (x) {
          x.classList.toggle('active', x === b);
        });
      });
    });
  }

  function openSheet() {
    buildFilterSheet();
    $('sheetMask').classList.add('show');
    $('filterSheet').classList.add('show');
  }
  function closeSheet() {
    $('sheetMask').classList.remove('show');
    $('filterSheet').classList.remove('show');
  }

  /* 站点筛选接口未公开参数名，这里用关键字+画质本地过滤，保证筛选按钮有实效 */
  function localFilter(items) {
    var q = FILTERS.quality[state.sel.quality];
    var t = FILTERS.type[state.sel.type];
    var r = FILTERS.region[state.sel.region];
    var y = FILTERS.year[state.sel.year];
    return items.filter(function (it) {
      if (t !== '全部' && (it.cls || '').indexOf(t) < 0) return false;
      if (r !== '全部' && (it.region || '').indexOf(r) < 0) return false;
      if (y !== '全部' && String(it.year || '').indexOf(y) < 0) return false;
      return true;
    });
  }

  /* ---------------- 事件绑定 ---------------- */
  function bind() {
    // 主 Tab
    $('tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab');
      if (!b) return;
      document.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('active', x === b); });
      state.tab = +b.dataset.tab;
      state.page = 1;
      state.keyword = '';
      $('searchInput').value = '';
      $('catRow').hidden = state.tab !== 2;
      if (state.tab === 2) renderBranches();
      load();
    });

    // 搜索
    $('searchInput').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var kw = this.value.trim();
      this.blur();
      if (!kw) { state.keyword = ''; load(); return; }
      state.keyword = kw;
      state.page = 1;
      showView('viewList');
      toast('搜索：' + kw);
      load();
    });

    // 筛选
    $('filterBtn').onclick = openSheet;
    $('sheetMask').onclick = closeSheet;
    $('filterCancel').onclick = closeSheet;
    $('filterApply').onclick = function () {
      closeSheet();
      state.page = 1;
      var keep = state.items.slice();
      load();
      toast('已应用筛选');
    };

    // 翻页
    if ($('prevPage')) $('prevPage').onclick = function () {
      if (state.page > 1) { state.page--; window.scrollTo(0, 0); load(); }
    };
    if ($('nextPage')) $('nextPage').onclick = function () {
      if (state.page < totalPages()) { state.page++; window.scrollTo(0, 0); load(); }
    };

    // 返回
    $('backBtn').onclick = function () { showView('viewList'); };

    // 导出：把当前列表存成 CSV（原 APK 有 XlsxWriter，Web 版落地为 CSV）
    $('exportBtn').onclick = function () { exportCsv(); };

    // 自动续登弹层
    $('loginMask').onclick = cancelLogin;
    $('lgCancel').onclick = cancelLogin;
    $('lgSubmit').onclick = submitLogin;
    $('lgCapImg').onclick = loadLgCaptcha;
    $('gateMask').onclick = closeGate;
    $('gateCancel').onclick = closeGate;
    $('gateSubmit').onclick = submitGate;
    $('gateCapImg').onclick = loadGateCaptcha;
    $('lgCode').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') submitLogin();
    });
    $('lgPass').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') submitLogin();
    });
    $('lgUser').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') submitLogin();
    });
  }

  function renderBranches() {
    var catRow = $('catRow');
    catRow.hidden = false;
    catRow.innerHTML = BRANCHES.map(function (b, i) {
      return '<button class="cat' + (state.branch === i + 1 ? ' active' : '') +
        '" data-branch="' + (i + 1) + '">' + b + '</button>';
    }).join('');
    catRow.querySelectorAll('.cat').forEach(function (b) {
      b.onclick = function () {
        state.branch = +b.dataset.branch;
        state.page = 1;
        renderBranches();
        load();
      };
    });
  }

  function exportCsv() {
    var rows = state.items;
    if (!rows.length) { toast('当前没有可导出的数据'); return; }
    var head = ['标题', '编号', '年份', '地区', '类型', '评分', '海报'];
    var lines = [head.join(',')].concat(rows.map(function (r) {
      return [r.title, r.idcode || r.id, r.year, r.region, r.cls, r.rating, r.poster]
        .map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; })
        .join(',');
    }));
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '资源库-' + state.tab + '-' + Date.now() + '.csv';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  /* ---------------- 观看验证（站点风控） ---------------- */
  var gateKey = '';
  var gateBusy = false;
  var gateToken = 0;            // 每次开弹层/静默流程递增，用于作废过期回调
  var gateTry = 0;
  var gateRunning = false;
  var gateVisible = false;      // 弹层是否真的显示着（静默流程全程为 false）
  var gateLimit = 0;
  var GATE_MAX_TRY = 4;
  var ocrPromise = null;

  /* 按需加载识别模块（约 38KB，只有真的要过验证时才下载） */
  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { reject(new Error('脚本加载失败')); };
      document.head.appendChild(s);
    });
  }

  function ensureOCR() {
    if (window.GateOCR && GateOCR.ready()) return Promise.resolve(true);
    if (ocrPromise) return ocrPromise;
    var ref = document.querySelector('script[src*="app.js"]');
    var m = ref && ref.src.match(/[?&]v=([^&]+)/);
    var q = m ? ('?v=' + m[1]) : '';
    ocrPromise = loadScriptOnce('js/gateocr.js' + q)
      .then(function () { return loadScriptOnce('js/gateocr-data.js' + q); })
      .then(function () {
        if (!window.GateOCR || !window.GATE_TPL) throw new Error('识别模块缺失');
        GateOCR.load(GATE_TPL.data, GATE_TPL.labels);
        return true;
      })
      .catch(function () { ocrPromise = null; return false; });
    return ocrPromise;
  }

  function loadImg(src) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('图片加载失败')); };
      im.src = src;
    });
  }

  function gateShowAuto(on) {
    $('gateAuto').hidden = !on;
    $('gateManual').hidden = on;
    $('gateActions').hidden = on;
  }

  function gateTipText(limit) {
    return limit
      ? '站点限制：每浏览 ' + limit + ' 个详情要过一次验证，输入图中 5 个字符即可。'
      : '站点限制，连续浏览一定数量后会要求验证，输入图中 5 个字符即可。';
  }

  /* 只负责把弹层显示出来，不启动任何自动流程 */
  function showGateUI(limit) {
    gateVisible = true;
    if (limit) gateLimit = limit;
    $('gateMask').classList.add('show');
    $('gateSheet').classList.add('show');
    $('gateTip').textContent = gateTipText(gateLimit);
  }

  /* 用户主动点「去验证」：显示弹层，同时仍先自动试一轮 */
  function openGate(limit) {
    gateToken++;
    var tk = gateToken;
    gateTry = 0;
    gateRunning = false;
    $('gateErr').hidden = true;
    $('gateCode').value = '';
    $('gateTitle').textContent = '观看验证';
    $('gateAutoTxt').textContent = '正在自动识别验证码…';
    $('gateAutoSub').textContent = '无需操作，通过后自动继续';
    gateShowAuto(true);
    showGateUI(limit);
    runGateAuto(tk);
  }

  /* 静默过验证：不弹任何界面，后台取图识别提交；彻底失败才落回手动框 */
  function ensureGate(limit) {
    gateToken++;
    var tk = gateToken;
    gateTry = 0;
    gateRunning = false;
    gateLimit = limit || 0;
    runGateAuto(tk);
  }

  function closeGate() {
    var wasVisible = gateVisible;
    gateToken++;                    // 作废进行中的自动流程
    gateRunning = false;
    gateVisible = false;
    $('gateMask').classList.remove('show');
    $('gateSheet').classList.remove('show');

    // 用户取消了验证：详情区不能一直转圈，补一个可再次触发的入口
    if (wasVisible && state.pendingIdcode) {
      var id = state.pendingIdcode;
      state.pendingIdcode = '';
      var body = $('detailBody');
      if (body && $('viewDetail').classList.contains('active')) {
        body.innerHTML = '<div class="empty">站点要求先完成验证才能查看详情' +
          '<br><button class="chip-btn" id="gateRetry">重新验证</button></div>';
        $('gateRetry').onclick = function () {
          state.pendingIdcode = id;
          openGate();
        };
      }
    }
  }

  /* 自动识别 -> 提交 -> 失败换图重试；多次不成才降级到手动输入 */
  function runGateAuto(tk) {
    if (tk !== gateToken || gateRunning) return;
    gateRunning = true;
    gateTry++;

    var done = function () { gateRunning = false; };
    var stopper = function (msg) {
      if (tk !== gateToken) { done(); return; }
      done();
      gateFallback(msg);
    };

    if (gateTry > GATE_MAX_TRY) { stopper('自动识别没成功，手动输一次就行'); return; }

    if (gateTry > 1 && gateVisible) {
      $('gateAutoSub').textContent = '第 ' + gateTry + ' 次尝试，换一张图再识别…';
    }

    ensureOCR().then(function (ok) {
      if (tk !== gateToken) { done(); return; }
      if (!ok) { stopper('识别模块没加载成功，手动输一次就行'); return; }

      return API.getViewGateCaptcha().then(function (d) {
        if (tk !== gateToken) return null;
        gateKey = d.key;
        return loadImg(d.img).then(function (im) {
          var r;
          try { r = GateOCR.recognizeImage(im); } catch (e) { r = null; }
          if (!r || !r.code || r.code.indexOf('?') >= 0) throw new Error('识别不出字符');
          if (tk !== gateToken) return null;
          if (gateVisible) $('gateAutoTxt').textContent = '识别为 ' + r.code + '，正在验证…';
          return API.verifyMovieView(r.code, gateKey);
        });
      });
    }).then(function (res) {
      if (tk !== gateToken || res === null) { done(); return; }
      done();
      gatePass();
    }).catch(function (e) {
      if (tk !== gateToken) { done(); return; }
      done();
      var msg = String((e && e.message) || '');
      // 网络层出错没必要反复空转，直接交给手动
      if (/网络|超时|请求失败|失败:|Failed|加载失败|模块/.test(msg) && !/验证码/.test(msg)) {
        gateFallback('网络不太稳，手动输一次就行');
        return;
      }
      setTimeout(function () { runGateAuto(tk); }, 350);
    });
  }

  function gateFallback(msg) {
    if (!gateVisible) {           // 静默失败：这时才让弹层露面
      // 用户已经离开详情页，就别再弹窗打扰了
      if (!$('viewDetail').classList.contains('active')) {
        state.pendingIdcode = '';
        state.pendingMagnet = null;
        return;
      }
      $('gateErr').hidden = true;
      $('gateCode').value = '';
      $('gateTitle').textContent = '观看验证';
      showGateUI();
    }
    $('gateTitle').textContent = '观看验证';
    $('gateErr').textContent = msg;
    $('gateErr').hidden = false;
    gateShowAuto(false);
    loadGateCaptcha();
  }

  function gatePass() {
    var back = state.pendingIdcode;
    var pm = state.pendingMagnet;
    state.pendingIdcode = '';
    state.pendingMagnet = null;
    closeGate();
    if (back) {
      // 用户还停在详情页才自动重进，已经退出就不打扰
      if (state.currentIdcode === back && $('viewDetail').classList.contains('active')) openDetail(back);
    } else if (pm) {
      Magnet.get(pm, API.state.base).then(function (m) {
        rememberMagnet(pm, m);
        copyText(m);
      }).catch(function (e) {
        toast((e && e.message) || '磁力获取失败');
      });
    }
  }

  function loadGateCaptcha() {
    if (gateBusy) return;
    gateBusy = true;
    var img = $('gateCapImg');
    img.style.opacity = '.35';
    API.getViewGateCaptcha().then(function (d) {
      gateKey = d.key;
      img.src = d.img;
      img.style.opacity = '1';
    }).catch(function (e) {
      gateKey = '';
      img.style.opacity = '.35';
      $('gateErr').textContent = '验证码加载失败：' + e.message;
      $('gateErr').hidden = false;
    }).then(function () { gateBusy = false; });
  }

  function submitGate() {
    var code = $('gateCode').value.trim();
    var err = $('gateErr');
    var fail = function (m) { err.textContent = m; err.hidden = false; };
    if (!code) return fail('请输入验证码');
    if (!gateKey) return fail('验证码已失效，点图片刷新');

    var btn = $('gateSubmit');
    btn.disabled = true;
    btn.textContent = '验证中…';
    err.hidden = true;
    API.verifyMovieView(code, gateKey).then(function () {
      gatePass();
    }).catch(function (e) {
      fail(e.message || '验证失败');
      loadGateCaptcha();
    }).then(function () {
      btn.disabled = false;
      btn.textContent = '验证';
    });
  }

  /* ---------------- 自动续登（账号密码内置，用户只填算式） ---------------- */
  var lgKey = '';
  var lgResolve = null;      // 正在等用户输入的回调（由 API 层挂起）
  var lgBusy = false;

  function lgShowErr(m) {
    var e = $('lgErr');
    e.textContent = m;
    e.hidden = false;
  }

  /* 由 API 层调用：展示一张新验证码，等用户填结果后 resolve({code,key}) */
  function askCaptcha(cap, tries) {
    return new Promise(function (resolve) {
      // 极端情况下旧回调还没结束，先按取消处理，避免挂死
      if (lgResolve) { try { lgResolve(null); } catch (e) {} }
      lgResolve = resolve;
      lgKey = cap.key;

      var sheet = $('loginSheet');
      var wasOpen = sheet.classList.contains('show');
      $('loginMask').classList.add('show');
      sheet.classList.add('show');

      $('lgTitle').textContent = tries > 0 ? '验证码不对，换一张再试' : '登录已过期，正在自动续登';
      $('lgTip').textContent = '账号密码已内置，只需填一下下面算式的结果。';
      $('lgHint').hidden = false;
      $('lgErr').hidden = true;
      $('lgCode').value = '';
      $('lgCode').disabled = false;
      $('lgUser').disabled = false;
      $('lgPass').disabled = false;

      var img = $('lgCapImg');
      img.src = cap.img;
      img.style.opacity = '1';

      var btn = $('lgSubmit');
      btn.disabled = false;
      btn.textContent = '登录';

      setTimeout(function () {
        try { $('lgCode').focus(); } catch (e) {}
      }, wasOpen ? 80 : 300);
    });
  }

  function closeLogin() {
    $('loginMask').classList.remove('show');
    $('loginSheet').classList.remove('show');
    lgResolve = null;
  }

  /* 用户点「稍后」：通知 API 层取消，相关请求会带着"已取消"退出 */
  function cancelLogin() {
    var r = lgResolve;
    lgResolve = null;
    $('loginMask').classList.remove('show');
    $('loginSheet').classList.remove('show');
    if (r) r(null);
  }

  function loadLgCaptcha() {
    if (lgBusy) return;
    lgBusy = true;
    var img = $('lgCapImg');
    img.style.opacity = '.35';
    API.getCaptcha().then(function (cap) {
      lgKey = cap.key;
      img.src = cap.img;
      img.style.opacity = '1';
    }).catch(function (e) {
      img.style.opacity = '.35';
      lgShowErr('验证码加载失败：' + e.message);
    }).then(function () { lgBusy = false; });
  }

  function submitLogin() {
    var code = $('lgCode').value.trim();
    if (!code) { lgShowErr('请填一下算式结果'); return; }

    // 用户自己填了密码才走手动登录；否则仍用内置账号重试
    if (!$('lgManual').hidden && $('lgPass').value) { manualLogin(); return; }

    // 自动流程已经结束（上次失败/超时），用户点「重试」：拿当前这张码直接提交
    if (!lgResolve) { retryCurrent(); return; }

    var r = lgResolve;
    lgResolve = null;
    $('lgErr').hidden = true;
    $('lgCode').disabled = true;
    var btn = $('lgSubmit');
    btn.disabled = true;
    btn.textContent = '登录中…';
    r({ code: code, key: lgKey });
  }

  /* 自动流程失败后留在弹层里的重试：不再走整轮续登，直接用当前验证码登录 */
  function retryCurrent() {
    var code = $('lgCode').value.trim();
    if (!lgKey) { lgShowErr('验证码已失效，点图片刷新'); return; }
    var btn = $('lgSubmit');
    btn.disabled = true;
    btn.textContent = '登录中…';
    $('lgErr').hidden = true;
    API.loginWith(code, lgKey).then(function () {
      $('lgCode').value = '';
      closeLogin();
      toast('登录成功，直链已解锁');
      afterLogin();
    }).catch(function (e) {
      lgShowErr((e && e.message) || '登录失败');
      loadLgCaptcha();
    }).then(function () {
      btn.disabled = false;
      btn.textContent = '登录';
    });
  }

  function manualLogin() {
    var u = $('lgUser').value.trim();
    var p = $('lgPass').value;
    var c = $('lgCode').value.trim();
    if (!u) { lgShowErr('请输入账号'); return; }
    if (!p) { lgShowErr('请输入密码'); return; }
    if (!c) { lgShowErr('请填一下算式结果'); return; }
    if (!lgKey) { lgShowErr('验证码已失效，点图片刷新'); return; }

    var btn = $('lgSubmit');
    btn.disabled = true;
    btn.textContent = '登录中…';
    $('lgErr').hidden = true;
    API.login(u, p, c, lgKey).then(function (tok) {
      API.setToken(tok);
      $('lgPass').value = '';
      closeLogin();
      toast('登录成功，直链已解锁');
      afterLogin();
    }).catch(function (e) {
      lgShowErr(e.message || '登录失败');
      loadLgCaptcha();
    }).then(function () {
      btn.disabled = false;
      btn.textContent = '登录';
    });
  }

  /* 登录成功后：详情页若还是"需登录"状态，静默重取一次，把直链补上 */
  function afterLogin() {
    var d = state.currentDetail;
    if (!d) return;
    var hasLink = (d.netdisk || []).some(function (n) { return n.link; });
    if (hasLink) return;
    if ($('viewDetail').classList.contains('active') && state.currentIdcode) {
      openDetail(state.currentIdcode);
    }
  }

  API.setAuthHooks({
    captcha: askCaptcha,
    onLogin: function () {
      closeLogin();
      toast('已自动登录');
      afterLogin();
      /* 新 token 立即同步服务端，监控身份随之续期 */
      try { if (global.Api115 && Api115.boot) Api115.boot(); } catch (e) {}
    },
    onLoginFail: function (err) {
      if (!err || err.canceled) { closeLogin(); return; }
      // 自动登录没走通：留在弹层里说明原因，并展开账号密码兜底
      $('lgTitle').textContent = '自动登录没成功';
      lgShowErr(err.message || '登录失败');
      $('lgManual').hidden = false;
      $('lgHint').hidden = true;
      $('lgCode').disabled = false;
      if (!$('lgUser').value) $('lgUser').value = (window.APP_CONFIG && APP_CONFIG.account) || '';
      var btn = $('lgSubmit');
      btn.disabled = false;
      btn.textContent = '重试';
    }
  });

  /* ---------------- 启动 ---------------- */
  API.init();
  bind();
  load();

  /* 首屏之后再测速：并发探 4 个候选节点，谁快用谁。
     站点域名经常换，这一步能让「打不开」自愈，不用用户手动切镜像。 */
  setTimeout(function () {
    if (!API.autoPick) return;
    API.autoPick().catch(function () {});
  }, 1600);

  /* token 失效自动续登：先让首屏正常出来，再弹一次算式验证码，输完即恢复。
     token 还有效时这一步什么都不会发生。 */
  setTimeout(function () {
    if (!API.ensureLogin) return;
    API.ensureLogin().catch(function (e) {
      if (e && e.canceled) return;
      console.warn('自动续登未完成：', (e && e.message) || e);
    });
  }, 1200);

  /* 服务端登录态临期检查：48h 内到期时引导用户填一次算式验证码，
     登录成功后新 token 会立即同步服务端（onLogin → Api115.boot）。 */
  setTimeout(function () {
    fetch('/api/115/site-exp').then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.exp) return;
      if (j.exp - Date.now() / 1000 < 172800) {
        API.ensureLogin(true).catch(function (e) {
          if (e && e.canceled) return;
          console.warn('服务端续登未完成：', (e && e.message) || e);
        });
      }
    }).catch(function () {});
  }, 2600);

  /* 后台加载本地 40 万条资源库，用于给详情页补充真实磁力/ED2K/115 链接。
     原版因未登录时 down 字段为空拿不到磁力，这里用本地库补齐（本应用独有能力）。 */
  if (window.LocalDB) {
    LocalDB.load().then(function (n) {
      state.localReady = true;
      loadStoredMagnetsToIndex();
      if (state.currentDetail) mergeLocalResources(state.currentDetail);
    }).catch(function (e) {
      console.warn('本地资源库加载失败，详情页仍可用站点数据：', e.message);
      loadStoredMagnetsToIndex();       // 大库没下来，已存磁力仍可检索
    });
  }

  /* 把本机已存/云端同步来的磁力挂进本地资源索引，和 mag.bin 的条目一起按片名匹配 */
  function loadStoredMagnetsToIndex() {
    if (!window.LocalDB || !LocalDB.addExtra || !window.LocalLib) return;
    LocalLib.listMagnets(20000).then(function (rows) {
      var n = LocalDB.addExtra((rows || []).map(function (r) {
        return { title: r.title, seedName: r.seedName, size: r.size, link: r.magnet, hash: r.hash };
      }));
      if (n && state.currentDetail) mergeLocalResources(state.currentDetail);
    }).catch(function () {});
  }

  // 浏览器返回键先退详情
  window.addEventListener('popstate', function () {
    if ($('viewDetail').classList.contains('active')) showView('viewList');
  });

  /* 打包成 App 后接管安卓物理返回键：详情页先回列表，列表页才退出。
     纯网页里没有 window.Capacitor，这段不会执行，不影响托管版本。 */
  (function () {
    var cap = window.Capacitor;
    if (!cap || !cap.Plugins || !cap.Plugins.App) return;
    cap.Plugins.App.addListener('backButton', function () {
      if ($('viewDetail').classList.contains('active')) { showView('viewList'); return; }
      cap.Plugins.App.exitApp();
    });
  })();

  // 便于控制台排查问题
  /* 连点顶栏标题 5 次：查看本地留存条数（不占界面，不打扰日常使用） */
  (function () {
    var n = 0, last = 0;
    var brand = $('brand');
    if (!brand) return;
    brand.addEventListener('click', function () {
      var now = Date.now();
      if (now - last > 1500) n = 0;
      last = now;
      if (++n < 5) return;
      n = 0;
      if (!window.LocalLib) { toast('本地库不可用'); return; }
      // 连点时顺手补传一次，确保看到的是补传后的真实数字
      var ahead = (window.ResSync && ResSync.resync)
        ? ResSync.resync().catch(function () {}).then(function () {
            return ResSync.pullOnce().catch(function () {});
          })
        : Promise.resolve();
      ahead.then(function () {
        return Promise.all([LocalLib.count(), LocalLib.countMagnets()]);
      }).then(function (r) {
        var extra = '';
        if (window.ResSync) {
          var s = ResSync.status();
          if (s.on) {
            extra = ' · 云端 ' + (s.cloud >= 0 ? s.cloud : '?') + ' 条';
            if (s.pending) extra += ' · 待传 ' + s.pending + ' 条';
          } else extra = ' · 云端同步未开';
        }
        var idx = '';
        if (window.LocalDB && LocalDB.ready) {
          idx = ' · 索引 ' + (LocalDB.n + (LocalDB.extraCount || 0)) + ' 条';
        }
        toast('本地库 ' + r[0] + ' 部 · 已存磁力 ' + r[1] + ' 条' + idx + extra);
      }).catch(function () { toast('读取本地库失败'); });
    });
  })();

  /* 多设备磁力同步：同一分享链接下复制的内容互相汇总到本地 */
  if (window.ResSync) ResSync.start();

  /* 115 离线转存：打开页面时把站点登录 token 同步给服务端，供后台监控用 */
  if (window.Api115) Api115.boot();

  window.App = {
    openDetail: openDetail, showView: showView, state: state, openGate: openGate,
    applySyncedMagnets: applySyncedMagnets
  };
})();
