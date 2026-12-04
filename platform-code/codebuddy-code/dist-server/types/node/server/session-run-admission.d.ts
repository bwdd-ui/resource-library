import { Effect } from 'effect';
import { type StoreContext } from './live-session-manager';
import { SessionManager, Telemetry } from './services';
import type { QueryOptions, QueryResult } from './types';
/** 激活失败尚无消息归属；按本轮票据记录原因，不借用上轮的会话 requestId。 */
export declare const activateForRun: (sessionId: string, options: QueryOptions, storeCtx: StoreContext, runId: string) => Effect.Effect<{
    session: import("../../vendor/cbc-core/node/index.js").Session;
    sessionManager: import("./services").SessionManagerApi;
}, unknown, import("./services").ComponentResolver | import("./services").AgentManager | import("./services").Product | import("./services").Settings | import("./services").ToolPermission | import("./services").AgentScopedMcp | SessionManager | Telemetry | import("./services").SkillScanner | import("./services").AgentScanner>;
/** 已知配置错误使用稳定语义码；原始错误只留在票据和本地日志。 */
export declare function queryFailureResult(error: unknown, options: QueryOptions, cancelled?: boolean): Omit<QueryResult, 'runId'>;
