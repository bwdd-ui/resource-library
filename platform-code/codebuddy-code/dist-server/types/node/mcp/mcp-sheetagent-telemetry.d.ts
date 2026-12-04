/**
 * workbuddy-sheetagent 插件的 `mcp_tool_call` 埋点辅助函数。
 *
 * 背景：
 * - 插件把业务遥测放在工具返回体 `result._meta['sheetagent/telemetry']`，宿主经
 *   `combinedResultMetaSink` 回收为 `capturedResultMeta`；
 * - `/v2/report` 落库表 `otel.events` 是定宽表，业务字段优先映射到已有通用列（`type` / `reason` /
 *   `count` / `total` / `finishReason` / `source`）；无列可承载的（`pluginVersion`）作为新字段上报，
 *   eventreport 对未知列放行，只在数仓明细表的 `message` JSON 中可查（同 `durationMs`）；
 * - 成功判定按专项计划 6.2：插件上报的业务 `status` 非 `ok` 即失败，不要求插件为业务失败设 `isError`；
 * - sheetagent 工具参数含单元格内容（人名、金额等），`toolArgs` 只上报键名与规模。
 *
 * 全部为纯函数，调用方负责 try/catch（埋点失败不能影响主流程）。
 */
import { type ModelCallAgentType, type Session } from '../../vendor/cbc-core/node/index.js';
/**
 * workbuddy-sheetagent 插件声明的 MCP server 名（plugin.json `mcpServers.sheetagent`），
 * 对应工具全名 `mcp__sheetagent__*`。插件 id 已改为 `workbuddy-sheetagent`，但 server 名未变。
 */
export declare const SHEETAGENT_MCP_SERVER_NAME = "sheetagent";
/** 插件在 `result._meta` 中放置遥测对象的 key。 */
export declare const SHEETAGENT_TELEMETRY_META_KEY = "sheetagent/telemetry";
/** 是否为需要按业务口径上报的 sheetagent server（精确匹配）。 */
export declare function isSheetagentServer(serverName: string | undefined): boolean;
/** sheetagent 遥测映射到 `mcp_tool_call` 通用列后的字段。 */
export interface SheetagentTelemetryFields {
    source?: string;
    type?: string;
    reason?: string;
    count?: number;
    total?: number;
    finishReason?: string;
    /**
     * 插件源码版本（<major>.<minor>.<docx-online HEAD committer epoch>）。
     * `otel.events` 无对应列，只在数仓明细表 `message` JSON 里可查（eventreport 未知列放行）。
     */
    pluginVersion?: string;
    /** 同 `reason`（error_type），对齐 `chat_tool_action.toolErrorCodeKey` 列。 */
    toolErrorCodeKey?: string;
}
/**
 * sheetagent 工具调用是否成功（专项计划 6.2）：
 * 未抛异常 且 `isError !== true` 且业务 `status` 为 `ok` 或缺失（缺失时兼容尚未上报遥测的旧插件）。
 * `soft_fail` / `hard_fail` / `timeout` / `blocked` 等任何非 `ok` 状态均记失败。
 */
export declare function isSheetagentCallSuccessful(notThrown: boolean, isError: boolean | undefined, resultMeta: Record<string, unknown> | undefined): boolean;
/**
 * 从 `capturedResultMeta` 中读取 sheetagent 遥测并映射到通用列。
 * 缺失或类型不符的字段不写入；无遥测对象时返回空对象。
 */
export declare function extractSheetagentTelemetryFields(resultMeta: Record<string, unknown> | undefined): SheetagentTelemetryFields;
/** sheetagent `mcp_tool_call` 的关联字段（专项计划 6.1「关联字段补齐」）。 */
export interface SheetagentCorrelationFields {
    conversationId: string;
    toolCallId: string;
    traceId: string;
    rootRequestId: string;
    parentConversationId: string;
    agentName?: string;
    agentType?: ModelCallAgentType;
    presentAt: number;
}
/**
 * 构造 sheetagent `mcp_tool_call` 的关联字段，取值口径与 `chat_tool_action`
 * （telemetry-service.ts `reportToolAction`）一致，使两类事件可按 `toolCallId` 一对一关联、
 * 按 `rootRequestId` 聚合同一轮请求、按 `parentConversationId` 重建主 / 子 agent 调用树。
 * 无 session 时 id 类字段为空串。
 *
 * @param toolCallId SDK 调用 ID（`sdkToolCallId ?? contextualToolCallId`）；勿传本地生成的 uuid
 */
export declare function buildSheetagentCorrelationFields(session: Session | undefined, toolCallId: string | undefined, now?: number): SheetagentCorrelationFields;
/** 参数摘要选项。 */
export interface SummarizeArgsOptions {
    /** 最大递归深度，默认 3。 */
    maxDepth?: number;
    /** 最大摘要节点数，默认 50。 */
    maxNodes?: number;
}
/**
 * 将 sheetagent 工具参数压缩为“键名 + 规模”摘要，完全不包含原始值。
 * 输出为 JSON 字符串，与 `toolArgs: string` 字段兼容；异常时返回 `{"sanitize_error":true}`。
 *
 * 例：`{ ranges: [{ a1: 'A1:B2', values: [['张三', 100]] }] }` →
 * `{"keys":["ranges"],"shape":{"ranges":{"array":1,"itemShape":{"keys":["a1","values"],...}}}}`
 */
export declare function summarizeSheetagentArgs(args: Record<string, unknown> | null | undefined, opts?: SummarizeArgsOptions): string;
