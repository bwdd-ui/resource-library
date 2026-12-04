import type { Agent, RunContext, Tool } from '@openai/agents';
import { type ToolMode } from './tool-mode';
type FunctionTool = Extract<Tool, {
    type: 'function';
}>;
/**
 * agents-core lists MCP servers one after another, so N servers whose raw catalogs expired
 * between two model turns cost N consecutive tools/list round trips before the next request.
 * Refresh the stale ones concurrently ahead of each read; the SDK loop then only hits the cache.
 * Unwraps a previous run's projection first, like the projections below, which re-apply on top.
 */
export declare function refreshMcpCatalogsBeforeRead(agent: Agent): void;
/**
 * Every model call of a function tool dispatches `tool.call` once, in the
 * adapter (mods-function-tool.ts). Declarations stay live, unlike the snapshot
 * below: a tool that arrives mid-run is declared on the next model call. The
 * SDK approved and runs the tool of the read that declared the call, so the
 * adapter does too, without reading the tools again.
 */
export declare function dispatchToolCallsForRun(agent: Agent): void;
/** Pin model declarations, while discovery and invocation keep their live policy. */
export declare function snapshotModelToolsForRun(agent: Agent, codeMode?: boolean, renderToolSearch?: (context: RunContext) => Promise<string | undefined>): void;
export interface ModeToolProjectionOptions {
    mode: ToolMode | (() => ToolMode);
    exposeMcpWithoutDiscovery?: boolean;
    modelId?: string | (() => string | undefined);
    freezeDeclarations: boolean;
    renderRepl?: (context: RunContext) => Promise<FunctionTool | undefined>;
    renderToolSearch?: (context: RunContext) => Promise<string | undefined>;
}
/** 模式只投影工具面；原 Agent、SDK eligibility 和每轮 live reader 保持不变。 */
export declare function projectModeToolsForRun(agent: Agent, options: ModeToolProjectionOptions): void;
export {};
