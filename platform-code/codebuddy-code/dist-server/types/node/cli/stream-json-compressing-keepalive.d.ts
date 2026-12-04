/**
 * 与 StreamJsonView 正式推流心跳共用的开关。未设置、空串、非数字或 ≤0 都表示关闭。
 * 沙箱由 sandbox-proxy 设为 60000。
 */
export declare const STREAM_JSON_KEEPALIVE_INTERVAL_ENV = "CODEBUDDY_STREAM_KEEPALIVE_INTERVAL_MS";
export interface StreamJsonKeepaliveFrame {
    type: 'system';
    subtype: 'keepalive';
    uuid: string;
    session_id: string;
}
export declare function resolveStreamJsonKeepaliveIntervalMs(env?: NodeJS.ProcessEnv): number;
/**
 * 发消息前压缩发生在正式推流之前，StreamJsonView 的计时器还没启动。
 * 这里用同一个间隔、同一帧格式，只在 `isCompressing()` 为真时写出。
 * 本地工程压缩通常几毫秒结束，赶不上第一拍，因此不会发帧。
 * 计时器挂在事件循环上：同步卡死时回调不会跑，真卡死仍然不会被心跳掩盖。
 */
export declare function startCompressingKeepalive(options: {
    intervalMs: number;
    sessionId: string;
    isCompressing: () => boolean;
    write: (frame: StreamJsonKeepaliveFrame) => void;
    createUuid?: () => string;
}): () => void;
