export declare function isNodeHttpFetchFallbackActive(): boolean;
/**
 * 宿主未能经 NODE_OPTIONS 预装时（例如 env 被下游重建），按宿主下传的脚本路径补装一次。
 * 脚本自带门禁（jitless 且 JIT ACL 未授权），条件不满足时为 no-op。
 */
export declare function ensureNodeHttpFetchFallback(env?: NodeJS.ProcessEnv): boolean;
