/* 115 离线自动转存（纯后台，页面无任何入口）
 * 唯一职责：打开页面时把当前站点登录 token 静默同步给服务端，
 * 保证服务端监控一直能拿到磁力接口的授权。不渲染任何 UI。
 */
(function (global) {
  'use strict';

  function boot() {
    try {
      var t = global.API && API.state && API.state.token;
      if (!t) return;
      fetch('/api/115/site-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: t })
      }).catch(function () {});
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  global.Api115 = { boot: boot };
})(window);
