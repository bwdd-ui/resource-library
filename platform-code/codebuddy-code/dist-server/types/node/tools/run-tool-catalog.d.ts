import type { FunctionTool, RunContext } from '@openai/agents';
import type { ToolInputParameters, ToolResult } from './tool-protocol';
import type { DeferredToolInfo } from './tool-search-protocol';
/** The existing model snapshot owns this view; no process-wide tool registration. */
export interface RunToolCatalog {
    readonly session: unknown;
    /** 本轮实际模型身份，不能读下一轮的session选择意图。 */
    readonly modelId?: string;
    list(): Promise<DeferredToolInfo[]>;
    /** REPL 使用同轮全部合格工具，不受 direct/deferred placement 限制。 */
    listForRepl?(): Promise<RunToolCatalogEntry[]>;
    /** 每次解析重新检查 SDK eligibility，调用方仍走原有授权和执行管线。 */
    resolve?(name: string, context?: RunContext): Promise<RunToolCatalogEntry | undefined>;
    /** 只包装SDK schema/guardrails，实际调用仍由broker原管线提供。 */
    aroundReplCall?(name: string, input: unknown, context: RunContext, details: Parameters<FunctionTool['invoke']>[2], run: () => Promise<ToolResult>, approve?: () => Promise<boolean>): Promise<ToolResult>;
    invoke(name: string, input: unknown, context: RunContext, details: Parameters<FunctionTool['invoke']>[2]): Promise<ToolResult>;
}
export interface RunToolCatalogEntry extends DeferredToolInfo {
    /** SDK 声明名与目录 canonical 名可能不同。 */
    functionName: string;
    runtime?: boolean;
}
/** 宿主已将审批接入broker原管线；不重新执行SDK适配器里的同一权限链。 */
export declare function markBrokerToolApproval<T extends object>(approval: T): T;
export declare function isBrokerToolApproval(approval: object | undefined): boolean;
/** Metadata from the MCP filter, before the SDK drops it during conversion. */
export interface McpDiscoveryMetadata {
    /** 原始 MCP 执行约束；SDK 为模型声明放宽的 schema 不能替代它。 */
    inputSchema?: ToolInputParameters;
    summary?: string;
    sensitiveResultPolicy?: string;
    serverName?: string;
    rawToolName?: string;
    isBare?: boolean;
    annotations?: Record<string, unknown>;
    ambiguous?: boolean;
}
export type McpDiscoveryRecord = Map<string, McpDiscoveryMetadata>;
export declare function setToolDiscoveryMetadata(tool: object, metadata: McpDiscoveryMetadata): void;
export declare function getToolDiscoveryMetadata(tool: object): McpDiscoveryMetadata | undefined;
/** Internal presentation metadata; never changes SDK eligibility or invocation. */
export declare function setToolDiscoverySummary(tool: object, summary: string | undefined): void;
export declare function getToolDiscoverySummary(tool: object): string | undefined;
/**
 * The MCP index name of an SDK-converted declaration. ToolSearch lists this
 * name, as the process index does; the SDK function name may differ by
 * toFunctionToolName normalization (for example hyphens become underscores).
 */
export declare function setToolDiscoveryName(tool: object, name: string | undefined): void;
export declare function getToolDiscoveryName(tool: object): string | undefined;
/** Collect from the SDK's actual MCP toolFilter call, before it renames the tool and discards _meta. */
export declare function recordMcpDiscovery(context: unknown, name: string, summary?: unknown, sensitiveResultPolicy?: string, metadata?: Omit<McpDiscoveryMetadata, 'summary' | 'sensitiveResultPolicy'>): void;
export declare function currentRunToolCatalog(session?: unknown): RunToolCatalog | undefined;
export declare function withRunToolCatalog<T>(catalog: RunToolCatalog, run: () => T): T;
/** Bypass placement only. Availability, mode and permission filters still run. */
export declare function includingDeferredTools(context: RunContext, discovered?: McpDiscoveryRecord): RunContext;
export declare function includesDeferredTools(context: unknown): boolean;
