/*
 * Web UI 的浏览器级通知：由 vite-plugin-pwa 生成的 sw.js 通过 importScripts 加载。
 *
 * 为什么放在 Service Worker 里而不是页面里 new Notification：
 * - 页面 `new Notification` 只在该文档存活时有效，标签切后台被节流、PWA 窗口失焦、
 *   标签被关掉后就再也弹不出来；SW 的通知由浏览器直接托管，这几类场景都还能可靠送达。
 * - 通知权限绑定 origin（协议 + 主机 + 端口），SW 注册后该 origin 的授权与订阅是持久的；
 *   配合 PWA 安装，通知归属应用而不是某个标签页。
 * - `notificationclick` 统一收敛：把已有窗口拉回前台并导航到对应会话，不再依赖原页面对象。
 *
 * 该文件是纯 JS、不经打包，保持零依赖，避免 Workbox 版本差异影响。
 */

/* eslint-env serviceworker */

/** 页面 → SW 的消息类型：请求弹一条通知。 */
const CB_SHOW_NOTIFICATION = 'codebuddy:show-notification';

/**
 * 展示通知。字段都从页面透传，这里只做保守清洗与截断。
 * @param {{ title?: string, body?: string, tag?: string, url?: string }} payload
 */
function showNotification(payload) {
    const title = typeof payload.title === 'string' && payload.title.trim()
        ? payload.title.trim().slice(0, 120)
        : 'CodeBuddy Code';
    const body = typeof payload.body === 'string' ? payload.body.slice(0, 300) : '';
    const tag = typeof payload.tag === 'string' && payload.tag ? payload.tag : undefined;
    const url = typeof payload.url === 'string' && payload.url ? payload.url : '/';
    return self.registration.showNotification(title, {
        body,
        tag,
        // 同 tag 的通知顶掉上一条，避免同一会话重复堆积。
        renotify: false,
        icon: '/pwa-icon.svg',
        badge: '/pwa-icon.svg',
        data: { url },
    });
}

self.addEventListener('message', event => {
    const data = event.data;
    if (!data || data.type !== CB_SHOW_NOTIFICATION) {
        return;
    }
    event.waitUntil(showNotification(data.payload || {}));
});

/**
 * 点击通知：优先复用已打开的 Web UI 窗口（聚焦 + 导航），没有就新开一个。
 * 用 URL 的 host 判断，避免把跨源窗口拉错。
 */
self.addEventListener('notificationclick', event => {
    event.notification.close();
    const data = event.notification.data || {};
    const targetUrl = typeof data.url === 'string' && data.url ? data.url : '/';

    event.waitUntil((async () => {
        const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const target = new URL(targetUrl, self.location.origin);
        for (const client of allClients) {
            let clientUrl;
            try {
                clientUrl = new URL(client.url);
            } catch {
                continue;
            }
            if (clientUrl.origin !== target.origin) {
                continue;
            }
            // 已经在这个应用里：聚焦并把 hash 切到目标会话。
            await client.focus();
            if ('navigate' in client) {
                await client.navigate(target.href);
            }
            return;
        }
        await self.clients.openWindow(target.href);
    })());
});

/**
 * 预留 Web Push 通道：当前没有 push 服务时不会触发；一旦后端接入 VAPID + 订阅投递，
 * 这里即可零改动收消息弹通知（载荷结构与页面通道一致）。
 */
self.addEventListener('push', event => {
    let payload = {};
    if (event.data) {
        try {
            payload = event.data.json();
        } catch {
            payload = { title: 'CodeBuddy Code', body: event.data.text() };
        }
    }
    event.waitUntil(showNotification(payload));
});
