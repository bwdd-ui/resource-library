/**
 * HostedGalileoLogChannel — Harness 托管运行时（进程内 kernel）的 Galileo 日志通道。
 *
 * 为什么单独一条通道（#174865）：
 * - 托管 kernel 跑在宿主进程（WorkBuddy daemon）里，一个进程只有一个 kernel，账号 / Product
 *   变化不重建它；进程级 Product 为空，真实配置随每个 query 传入。
 * - 子进程模式的 `SetupGalileo` 会注册全局 Tracer/MeterProvider、开启 http/fetch 自动插桩，
 *   并改写 `https.request` 做代理——在宿主进程里这些都会改到宿主自己的行为，且无法撤销。
 *
 * 所以这里只创建 SDK 的 `Logger`（自带 LoggerProvider，不注册任何全局对象），并且：
 * - 每条日志按「当前 query 的 Product」判定是否发送、发往哪里（与托管 trace 按 query 判定一致），
 *   Product 关闭 galileo（如企业版）即不发；不在任何 query 内的日志沿用最近一次 query 内的判定；
 * - SDK Logger 按目标指纹缓存、只建一次，不随 query 切换重建：SDK 每次构造 Logger 都会新建一个
 *   带 30s 定时上报的自监控 MeterProvider 且不暴露引用，重建会持续泄漏。不同目标数有上限。
 *
 * 不负责：指标（托管模式下仍为 noop，另行跟进）、代理补丁、进程退出前 flush（宿主无退出钩子）。
 */
import { type ProductConfiguration, type ResolvedGalileoConfig } from '@genie/product';
import type { Logger } from '@genie/telemetry';
/** SDK Logger 中本通道用到的部分。 */
export interface GalileoSdkLogger {
    info(message: string, attributes?: Record<string, string>): void;
    error(message: string, attributes?: Record<string, string>): void;
}
export type GalileoSdkLoggerCtor = new (options: Record<string, unknown>) => GalileoSdkLogger;
/** 一次判定得到的日志目标；`patchName` / `envName` 作为全局属性写入每条日志。 */
export interface HostedGalileoRoute {
    readonly enabled: boolean;
    readonly fingerprint: string;
    readonly resolved?: ResolvedGalileoConfig;
    readonly patchName?: string;
    readonly envName?: string;
}
export interface HostedGalileoLogChannelOptions {
    readonly logger: Pick<Logger, 'info' | 'warn'>;
    /** 当前 query 的 Product；不在 query 内时返回 undefined。 */
    readonly readQueryProduct: () => ProductConfiguration | undefined;
    readonly loadLoggerCtor: () => Promise<GalileoSdkLoggerCtor>;
    /** 每个 SDK Logger 的静态属性（机器 / 产品维度）。 */
    readonly buildStaticAttributes: () => Record<string, string>;
    /** 找到 SDK Logger 内可 forceFlush / shutdown 的句柄；找不到返回 null。 */
    readonly resolveFlushHandle: (logger: GalileoSdkLogger) => FlushHandle | null;
    readonly env?: NodeJS.ProcessEnv;
}
interface FlushHandle {
    forceFlush(): Promise<unknown>;
    shutdown?(): Promise<unknown>;
}
/** 同一进程内不同 Galileo 目标的上限（实际通常 1~2 个）；超出后新目标不发送，避免无界创建。 */
export declare const MAX_HOSTED_GALILEO_TARGETS = 4;
export declare class HostedGalileoLogChannel {
    private readonly options;
    private ctor;
    private loadFailed;
    private loadStarted;
    private pending;
    /** 最近一次 query 内判定的目标，供 query 外的日志（如聚合定时器）沿用。 */
    private lastQueryRoute;
    private readonly sdkLoggers;
    /** 最近一次解析的输入：同一 query 内 Product 对象不变，避免每条日志重复解析。 */
    private lastInput;
    private lastResolved;
    private readonly warnedKeys;
    private closed;
    private shutdownPromise;
    constructor(options: HostedGalileoLogChannelOptions);
    private get env();
    /** 预加载 SDK 模块；不创建 Logger、不发网络请求。 */
    start(): void;
    /** 当前上下文（当前 query 的 Product）是否会发送日志。 */
    isEnabled(): boolean;
    /**
     * 写一条日志。`buildAttributes` 在调用栈内同步执行，保证 turn baggage 等 ALS 上下文
     * 取自本条日志所在的 query。
     */
    emit(level: 'info' | 'error', message: string, buildAttributes: (route: HostedGalileoRoute) => Record<string, string>): void;
    forceFlush(timeoutMs: number): Promise<void>;
    /**
     * 关闭全部 Logger；之后不再发送。幂等：重复调用返回首次的 promise，
     * 保证任何一方 await 返回时关闭都已结束（onStop 与退出钩子是两条独立路径）。
     */
    shutdown(timeoutMs: number): Promise<void>;
    /** 当前 query 的目标；不在 query 内时沿用最近一次 query 内的判定。无副作用（除记录该判定）。 */
    private currentRoute;
    private readQueryProductSafely;
    private resolveRoute;
    private write;
    private createSdkLogger;
    private drainPending;
    private warnOnce;
}
export {};
