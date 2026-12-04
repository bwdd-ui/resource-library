/**
 * API Response Utilities
 *
 * 统一的 HTTP API 响应格式和错误码，用于所有 `/api/v1/*` 公开端点。
 *
 * 两种使用方式：
 *   1. 框架自动序列化 — Controller 方法 `return success({ ... })` 或 `return error(...)`
 *   2. 手动控制响应 — 调用 `sendData(ctx, ...)` 或 `sendError(ctx, ...)`（用于需要提前终止请求的场景）
 */
import type { Context } from '@celljs/web/lib/node';
/**
 * 标准成功响应信封。
 * 所有 `/api/v1/*` 端点的成功响应统一使用此格式。
 */
export interface ApiSuccessResponse<T = unknown> {
    data: T;
    meta?: ApiResponseMeta;
}
/**
 * 分页元信息。
 */
export interface ApiResponseMeta {
    page?: number;
    pageSize?: number;
    total?: number;
}
/**
 * 标准错误响应信封。
 * 所有 `/api/v1/*` 端点的错误响应统一使用此格式。
 */
export interface ApiErrorResponse {
    error: {
        /** 机器可读错误码（大写 SNAKE_CASE），如 "AUTH_REQUIRED" */
        code: string;
        /** 人类可读描述 */
        message: string;
        /** 可选附加详情 */
        details?: unknown;
    };
}
/**
 * 结构化错误码。
 * 开发者可以通过 error.code 做 switch/case 程序化处理。
 */
export declare const ApiErrorCode: {
    readonly AUTH_REQUIRED: "AUTH_REQUIRED";
    readonly AUTH_INVALID: "AUTH_INVALID";
    readonly AUTH_RATE_LIMITED: "AUTH_RATE_LIMITED";
    readonly FORBIDDEN: "FORBIDDEN";
    readonly NOT_FOUND: "NOT_FOUND";
    readonly BAD_REQUEST: "BAD_REQUEST";
    readonly RATE_LIMITED: "RATE_LIMITED";
    readonly INTERNAL_ERROR: "INTERNAL_ERROR";
    /** 服务暂时不可用（可重试）：例如 Agent Home 目录锁忙，什么都没写。 */
    readonly SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE";
    readonly PLUGIN_MANAGEMENT_DISABLED: "PLUGIN_MANAGEMENT_DISABLED";
    readonly PLUGIN_RECONCILE_TIMEOUT: "PLUGIN_RECONCILE_TIMEOUT";
    readonly PLUGIN_RECONCILE_FAILED: "PLUGIN_RECONCILE_FAILED";
    readonly PLUGIN_RUNTIME_APPLY_FAILED: "PLUGIN_RUNTIME_APPLY_FAILED";
    readonly SESSION_NOT_FOUND: "SESSION_NOT_FOUND";
    readonly SESSION_DELETE_CURRENT: "SESSION_DELETE_CURRENT";
    readonly INSTANCE_NOT_FOUND: "INSTANCE_NOT_FOUND";
    readonly TERMINAL_NOT_FOUND: "TERMINAL_NOT_FOUND";
    readonly RUN_NOT_FOUND: "RUN_NOT_FOUND";
    readonly RUN_ALREADY_COMPLETED: "RUN_ALREADY_COMPLETED";
    readonly PLATFORM_UNSUPPORTED: "PLATFORM_UNSUPPORTED";
    readonly SIGNATURE_INVALID: "SIGNATURE_INVALID";
    readonly PATH_REQUIRED: "PATH_REQUIRED";
    readonly PATH_NOT_ABSOLUTE: "PATH_NOT_ABSOLUTE";
    readonly PATH_NOT_DIRECTORY: "PATH_NOT_DIRECTORY";
    readonly JOB_WORKSPACE_UNAVAILABLE: "JOB_WORKSPACE_UNAVAILABLE";
    readonly FILE_TYPE_FORBIDDEN: "FILE_TYPE_FORBIDDEN";
    readonly CONNECTION_LIMIT: "CONNECTION_LIMIT";
    readonly WORKER_NOT_FOUND: "WORKER_NOT_FOUND";
    readonly WORKER_NO_LOGS: "WORKER_NO_LOGS";
    readonly DAEMON_NOT_RUNNING: "DAEMON_NOT_RUNNING";
    readonly DAEMON_ALREADY_RUNNING: "DAEMON_ALREADY_RUNNING";
    readonly DAEMON_RESTART_REFUSED: "DAEMON_RESTART_REFUSED";
    readonly DAEMON_WORKSPACE_INVALID: "DAEMON_WORKSPACE_INVALID";
    readonly HOST_NOT_FOUND: "HOST_NOT_FOUND";
    readonly LOCAL_HOST_NOT_REMOVABLE: "LOCAL_HOST_NOT_REMOVABLE";
    readonly INVALID_LOCAL_HOST_UPDATE: "INVALID_LOCAL_HOST_UPDATE";
    readonly HOST_KEY_UNCONFIRMED: "HOST_KEY_UNCONFIRMED";
    readonly HOST_KEY_CHANGED: "HOST_KEY_CHANGED";
    readonly SSH_ALREADY_CONNECTED: "SSH_ALREADY_CONNECTED";
    readonly SSH_NOT_CONNECTED: "SSH_NOT_CONNECTED";
    readonly SSH_CONNECTION_FAILED: "SSH_CONNECTION_FAILED";
};
export type ApiErrorCodeValue = typeof ApiErrorCode[keyof typeof ApiErrorCode];
/**
 * 构建成功响应对象。用于 Controller 方法直接 return。
 * 框架会自动 JSON 序列化返回值。
 *
 * @example
 * ```typescript
 * @Get('sessions')
 * async list(): Promise<ApiSuccessResponse> {
 *     const sessions = await this.getAll();
 *     return success({ sessions });
 * }
 * ```
 */
export declare function success<T>(data: T, meta?: ApiResponseMeta): ApiSuccessResponse<T>;
/**
 * 构建错误响应对象。用于 Controller 方法直接 return。
 *
 * 注意：调用方需自行设置 ctx.response.statusCode，因为框架
 * 不会从返回值推断 HTTP 状态码。
 *
 * @example
 * ```typescript
 * ctx.response.statusCode = 404;
 * return error(ApiErrorCode.SESSION_NOT_FOUND, 'Session not found');
 * ```
 */
export declare function error(code: string, message: string, details?: unknown): ApiErrorResponse;
/**
 * 发送成功 JSON 响应并结束请求。
 * 用于需要手动控制响应的场景（如认证检查失败后提前终止）。
 */
export declare function sendData(ctx: Context, data: unknown, meta?: ApiResponseMeta): void;
/**
 * 发送 201 Created 响应。
 */
export declare function sendCreated(ctx: Context, data: unknown): void;
/**
 * 发送 202 Accepted 响应（异步操作已接受）。
 */
export declare function sendAccepted(ctx: Context, data: unknown): void;
/**
 * 发送 204 No Content 响应。
 */
export declare function sendNoContent(ctx: Context): void;
/**
 * 发送错误 JSON 响应并结束请求。
 */
export declare function sendError(ctx: Context, statusCode: number, code: string, message: string, details?: unknown): void;
/**
 * 长连接（SSE / 流式）响应在客户端断开时回调，最多调用一次。
 *
 * 不能监听 `ctx.request` 的 'close'：Node 16+ 中请求体读完后 IncomingMessage
 * 就已 destroyed，它的 'close' 在进入 handler 前早已触发，之后注册的监听永远
 * 不会被调用，断开后定时器、订阅和文件 watcher 会一直泄漏。ServerResponse 的
 * 'close' 在底层连接关闭（或响应结束）时触发，才是连接生命周期的正确信号。
 */
export declare function onResponseClose(ctx: Context, callback: () => void): void;
/**
 * 可丢弃事件流（如文件监听）的单连接写缓冲上限：1MB。
 * 单条 fs_event 约 400B，1MB 约 2600 条，是一个节流批次（500 条）的 5 倍以上，正常消费的
 * 客户端不会触达；超过即说明对端已落后数秒，丢弃明细后补一次 resync 比继续积压更便宜。
 */
export declare const SSE_MAX_BUFFERED_BYTES: number;
/**
 * 不可丢弃事件流（终端输出、进程 stdout/stderr、任务消息）开始检查是否停读的写缓冲阈值：8MB。
 * 这类数据丢不得，超过阈值也照常写出；只有在 {@link SSE_STALL_TIMEOUT_MS} 内一个字节都没被
 * 对端取走，才判定对端已停读并断开。慢速链路（远程主机、代理）上的大段输出会积压到阈值以上，
 * 但只要还在被读取就不能断——按缓冲大小直接断开会截断终端输出（#164286 回归）。
 */
export declare const SSE_MAX_STREAM_BUFFERED_BYTES: number;
/**
 * 写缓冲超过阈值后，对端持续不取走任何字节的上限：60s，即 4 个 keepalive 周期（15s）。
 * 容忍后台标签页节流、短时网络抖动；超过则视为对端已停止消费（挂起的标签页、半开的
 * 代理连接），主动断开以释放订阅和 watcher。
 */
export declare const SSE_STALL_TIMEOUT_MS = 60000;
export interface SseStallStats {
    /** 断开时 Socket 写缓冲中积压的字节数。 */
    bufferedBytes: number;
    /** 拥塞期间丢弃的事件数。 */
    droppedEvents: number;
    /** 对端连续没有取走任何字节的时长。 */
    congestedMs: number;
}
export interface SseWriterOptions {
    /**
     * 写缓冲超过阈值后的策略：
     * - `drop`：丢弃可丢弃事件，排空后补发 recoveryEvent。
     * - `keep`：数据不可丢弃，照常写出。
     * 两种策略都只在「超过阈值，且 stallTimeoutMs 内对端没有取走任何字节」时断开。
     */
    overflow?: 'drop' | 'keep';
    maxBufferedBytes?: number;
    stallTimeoutMs?: number;
    /** `drop` 策略下丢弃过事件、缓冲排空时补发的事件名，通知客户端全量重新同步。 */
    recoveryEvent?: string;
    /** 因对端不消费而主动断开前回调，用于记录日志。 */
    onStalled?: (stats: SseStallStats) => void;
    now?: () => number;
}
export interface SseWriter {
    /**
     * 写出一条 SSE 事件，返回是否写出。`drop` 策略下 `droppable` 事件在写缓冲超限时被丢弃；
     * 不可丢弃的事件（如 start、exit）始终写出。
     */
    send(event: string, data: unknown, droppable?: boolean): boolean;
}
/**
 * 带背压的 SSE 写出器。
 *
 * `response.write()` 在对端不读（标签页挂起、代理半开连接）时不会报错，数据只会积压在
 * Socket 写缓冲里；keepalive 又让连接永不超时，`close` 永远不触发。这里按 Node Writable
 * 的背压约定，用 `writableLength` 判断积压量，超过阈值后按 overflow 策略丢弃或照常写出。
 *
 * 是否断开看的是「进展」而不是「积压多少」：已交给内核的字节数 = 累计写入 − writableLength。
 * 这个值在对端读取时增长，停读时不再增长（`socket.bytesWritten` 把仍在缓冲的数据也算在内，
 * 停读时照样增长，不能用）。超过阈值后持续 stallTimeoutMs 没有任何进展才断开。
 *
 * 断开用 `destroy()` 而不是 `end()`：`end()` 要等缓冲刷完才关闭，对端不读时永远刷不完，
 * 积压的内存也就不会释放。`destroy()` 丢弃缓冲并触发 `close`，由 {@link onResponseClose}
 * 回收订阅。
 */
export declare function createSseWriter(ctx: Pick<Context, 'response'>, options?: SseWriterOptions): SseWriter;
/**
 * 不可丢弃 SSE 流（终端输出、进程输出、任务消息）的写出入口：按 response 复用一个
 * `keep` 策略的 {@link createSseWriter}。数据照常写出；写缓冲超过
 * {@link SSE_MAX_STREAM_BUFFERED_BYTES} 且对端持续 {@link SSE_STALL_TIMEOUT_MS} 不取走任何字节
 * 时才断开，慢但仍在读取的客户端不受影响。
 */
export declare function writeSseStreamEvent(ctx: Pick<Context, 'response'>, event: string, data: unknown, onStalled?: (stats: SseStallStats) => void): boolean;
