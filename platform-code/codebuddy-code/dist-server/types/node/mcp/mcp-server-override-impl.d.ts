import { type CallToolResult, type MCPCallToolOptions, type MCPListResourcesParams, type MCPListResourcesResult, type MCPListResourceTemplatesResult, MCPServerSSE, MCPServerStdio, MCPServerStreamableHttp } from '@openai/agents';
import { MCPServerSSE as UnderlyingMCPServerSSE, MCPServerStdio as UnderlyingMCPServerStdio, MCPServerStreamableHttp as UnderlyingMCPServerStreamableHttp } from '@openai/agents-core/_shims';
import { ChannelManager } from '../channel';
import { CallToolResultContent, GetPromptResult, McpPrompt, McpResource, McpResourceTemplate, MCPServer, ReadResourceResult } from './mcp-protocol';
import { extractMcpCallSideband } from './mcp-tool-result-sideband';
/**
 * Register channel notification handlers on MCP Client session.
 * Wake-up pattern mirrors startTeamLeadInboxPolling() in team-create-tool.ts.
 *
 * 导出仅供单测驱动 channel 唤醒（模块内由 registerChannelIfApplicable 调用）。
 */
export declare function registerChannelNotificationHandlers(mcpSession: any, serverName: string, channelManager: ChannelManager): void;
/**
 * MCP progress callback and result-sideband contracts. The shared extractor is
 * used by every transport so wire metadata stays open while all local `__*`
 * fields are removed before serialization.
 */
export type { McpResultMetaSink, McpToolProgressCallback } from './mcp-tool-result-sideband';
/**
 * The MCP SDK's Client.callTool, when handed `RequestOptions.onprogress`, automatically:
 *   1. assigns a JSON-RPC messageId as `progressToken` in `_meta`
 *   2. registers the callback in its `_progressHandlers` map
 *   3. routes incoming `notifications/progress` by `progressToken` to the callback
 *   4. cleans up after the request settles
 */
declare const extractProgressCallback: typeof extractMcpCallSideband;
export { extractProgressCallback };
/**
 * Override MCPServerStdio to set stderr: 'ignore' when creating StdioClientTransport
 */
export declare class OverriddenUnderlyingMCPServerStdio extends UnderlyingMCPServerStdio implements MCPServer {
    private _name;
    private activeTransport;
    onToolsListChanged?: () => void;
    connect(signal?: AbortSignal): Promise<void>;
    close(): Promise<void>;
    /** Timestamp of the last listTools failure. Used to skip retries for a cooldown period. */
    private _lastListToolsFailure;
    /**
     * True when the last `listTools()` call took the degraded path (timeout /
     * transport error) and returned a fallback (cached or empty) instead of a
     * fresh authoritative list. Read by the defer-index path to distinguish
     * "server truly has 0 tools" from "we failed to fetch and made something up".
     * See issue #106255.
     */
    private _listToolsDegraded;
    wasListToolsDegraded(): boolean;
    resetListToolsCooldown(): void;
    listToolsForHost(): Promise<import('@modelcontextprotocol/sdk/types.js').Tool[]>;
    listTools(): ReturnType<MCPServer['listTools']>;
    callTool(toolName: string, args: Record<string, unknown> | null, meta?: Record<string, unknown> | null, options?: MCPCallToolOptions): Promise<CallToolResultContent>;
    callToolResult(toolName: string, args: Record<string, unknown> | null, meta?: Record<string, unknown> | null, options?: MCPCallToolOptions): Promise<CallToolResult>;
    listPrompts(): Promise<McpPrompt[]>;
    /**
     * Capability declared at `initialize` and cached by the MCP client, so this
     * is a memory read that cannot time out — see MCPServer.supportsResources.
     */
    supportsResources(): boolean;
    listResources(): Promise<McpResource[]>;
    listResources(params: MCPListResourcesParams): Promise<MCPListResourcesResult>;
    listResourceTemplates(): Promise<McpResourceTemplate[]>;
    listResourceTemplates(params: MCPListResourcesParams): Promise<MCPListResourceTemplatesResult>;
    getPrompt(promptName: string, args?: Record<string, string>): Promise<GetPromptResult['messages']>;
    readResource(request: {
        uri: string;
    }): Promise<ReadResourceResult['contents']>;
    readResource(uri: string): Promise<ReadResourceResult>;
}
export declare class OverriddenMCPServerStdio extends MCPServerStdio implements MCPServer {
    protected underlying: OverriddenUnderlyingMCPServerStdio;
    constructor(params: ConstructorParameters<typeof MCPServerStdio>[0]);
    get onToolsListChanged(): (() => void) | undefined;
    set onToolsListChanged(callback: (() => void) | undefined);
    connect(signal?: AbortSignal): Promise<void>;
    listToolsForHost(): Promise<import('@modelcontextprotocol/sdk/types.js').Tool[]>;
    listTools(): ReturnType<MCPServer['listTools']>;
    wasListToolsDegraded(): boolean;
    resetListToolsCooldown(): void;
    listPrompts(): Promise<McpPrompt[]>;
    supportsResources(): boolean;
    listResources(): Promise<McpResource[]>;
    listResources(params: MCPListResourcesParams): Promise<MCPListResourcesResult>;
    listResourceTemplates(): Promise<McpResourceTemplate[]>;
    listResourceTemplates(params: MCPListResourcesParams): Promise<MCPListResourceTemplatesResult>;
    getPrompt(promptName: string, args?: Record<string, string>): Promise<GetPromptResult['messages']>;
    readResource(request: {
        uri: string;
    }): Promise<ReadResourceResult['contents']>;
    readResource(uri: string): Promise<ReadResourceResult>;
}
export declare class OverriddenUnderlyingMCPServerSSE extends UnderlyingMCPServerSSE implements MCPServer {
    private _name;
    private transport;
    onToolsListChanged?: () => void;
    connect(): Promise<void>;
    /** Timestamp of the last listTools failure. Used to skip retries for a cooldown period. */
    private _lastListToolsFailure;
    /**
     * True when the last `listTools()` call took the degraded path (timeout /
     * transport error) and returned a fallback (cached or empty) instead of a
     * fresh authoritative list. Read by the defer-index path to distinguish
     * "server truly has 0 tools" from "we failed to fetch and made something up".
     * See issue #106255.
     */
    private _listToolsDegraded;
    wasListToolsDegraded(): boolean;
    resetListToolsCooldown(): void;
    listToolsForHost(): Promise<import('@modelcontextprotocol/sdk/types.js').Tool[]>;
    listTools(): ReturnType<MCPServer['listTools']>;
    callTool(toolName: string, args: Record<string, unknown> | null, meta?: Record<string, unknown> | null, options?: MCPCallToolOptions): Promise<CallToolResultContent>;
    callToolResult(toolName: string, args: Record<string, unknown> | null, meta?: Record<string, unknown> | null, options?: MCPCallToolOptions): Promise<CallToolResult>;
    listPrompts(): Promise<McpPrompt[]>;
    /**
     * Capability declared at `initialize` and cached by the MCP client, so this
     * is a memory read that cannot time out — see MCPServer.supportsResources.
     */
    supportsResources(): boolean;
    listResources(): Promise<McpResource[]>;
    listResources(params: MCPListResourcesParams): Promise<MCPListResourcesResult>;
    listResourceTemplates(): Promise<McpResourceTemplate[]>;
    listResourceTemplates(params: MCPListResourcesParams): Promise<MCPListResourceTemplatesResult>;
    getPrompt(promptName: string, args?: Record<string, string>): Promise<GetPromptResult['messages']>;
    readResource(request: {
        uri: string;
    }): Promise<ReadResourceResult['contents']>;
    readResource(uri: string): Promise<ReadResourceResult>;
}
export declare class OverriddenMCPServerSSE extends MCPServerSSE implements MCPServer {
    protected underlying: OverriddenUnderlyingMCPServerSSE;
    constructor(params: ConstructorParameters<typeof MCPServerSSE>[0]);
    get onToolsListChanged(): (() => void) | undefined;
    set onToolsListChanged(callback: (() => void) | undefined);
    connect(): Promise<void>;
    listToolsForHost(): Promise<import('@modelcontextprotocol/sdk/types.js').Tool[]>;
    listTools(): ReturnType<MCPServer['listTools']>;
    wasListToolsDegraded(): boolean;
    resetListToolsCooldown(): void;
    listPrompts(): Promise<McpPrompt[]>;
    supportsResources(): boolean;
    listResources(): Promise<McpResource[]>;
    listResources(params: MCPListResourcesParams): Promise<MCPListResourcesResult>;
    listResourceTemplates(): Promise<McpResourceTemplate[]>;
    listResourceTemplates(params: MCPListResourcesParams): Promise<MCPListResourceTemplatesResult>;
    getPrompt(promptName: string, args?: Record<string, string>): Promise<GetPromptResult['messages']>;
    readResource(request: {
        uri: string;
    }): Promise<ReadResourceResult['contents']>;
    readResource(uri: string): Promise<ReadResourceResult>;
}
export declare class OverriddenUnderlyingMCPServerStreamableHttp extends UnderlyingMCPServerStreamableHttp implements MCPServer {
    private _name;
    private transport;
    private unregisterExitTerminator?;
    onToolsListChanged?: () => void;
    /**
     * 对应基类的 `connectionStateVersion`：发布新会话、close() 时 +1。
     * 跨 await 的握手/重建在发布前核对它，变了就只关自己建的那份，不碰共享状态。
     */
    private connectionEpoch;
    connect(): Promise<void>;
    /** 本地构建 → 核对代次 → 发布。握手期间不暴露半成品，失败只清理自己建的连接。 */
    private connectSession;
    private establishConnection;
    /** 发布连接，并在后台退役被取代的旧连接。 */
    private publishConnection;
    /**
     * 关闭传入的这一份连接（不读共享状态），并按规范 SHOULD 发 DELETE 终止会话。
     * 与基类 shouldTerminateTransportSession 一致：会话与当前活动会话相同时不终止。
     */
    private discardConnection;
    close(): Promise<void>;
    /** Timestamp of the last listTools failure. Used to skip retries for a cooldown period. */
    private _lastListToolsFailure;
    /**
     * True when the last `listTools()` call took the degraded path (timeout /
     * transport error) and returned a fallback (cached or empty) instead of a
     * fresh authoritative list. Read by the defer-index path to distinguish
     * "server truly has 0 tools" from "we failed to fetch and made something up".
     * See issue #106255.
     */
    private _listToolsDegraded;
    wasListToolsDegraded(): boolean;
    resetListToolsCooldown(): void;
    /** 单飞重建，键为 (失效的 client, 代次)，同基类 `reconnectingClientTarget`。 */
    private sessionReconnect;
    /** 握手出不带旧 session ID 的新连接并发布，与 connect()/close() 共用代次校验。 */
    private reconnectAfterSessionLoss;
    /** 会话失效（HTTP 404）时重建会话并重试一次，仍失败则原样抛出。 */
    private withSessionReconnect;
    listToolsForHost(): Promise<import('@modelcontextprotocol/sdk/types.js').Tool[]>;
    listTools(): ReturnType<MCPServer['listTools']>;
    callTool(toolName: string, args: Record<string, unknown> | null, meta?: Record<string, unknown> | null, options?: MCPCallToolOptions): Promise<CallToolResultContent>;
    callToolResult(toolName: string, args: Record<string, unknown> | null, meta?: Record<string, unknown> | null, options?: MCPCallToolOptions): Promise<CallToolResult>;
    listPrompts(): Promise<McpPrompt[]>;
    /**
     * Capability declared at `initialize` and cached by the MCP client, so this
     * is a memory read that cannot time out — see MCPServer.supportsResources.
     */
    supportsResources(): boolean;
    listResources(): Promise<McpResource[]>;
    listResources(params: MCPListResourcesParams): Promise<MCPListResourcesResult>;
    listResourceTemplates(): Promise<McpResourceTemplate[]>;
    listResourceTemplates(params: MCPListResourcesParams): Promise<MCPListResourceTemplatesResult>;
    getPrompt(promptName: string, args?: Record<string, string>): Promise<GetPromptResult['messages']>;
    readResource(request: {
        uri: string;
    }): Promise<ReadResourceResult['contents']>;
    readResource(uri: string): Promise<ReadResourceResult>;
}
export declare class OverriddenMCPServerStreamableHttp extends MCPServerStreamableHttp implements MCPServer {
    protected underlying: OverriddenUnderlyingMCPServerStreamableHttp;
    constructor(params: ConstructorParameters<typeof MCPServerStreamableHttp>[0]);
    get onToolsListChanged(): (() => void) | undefined;
    set onToolsListChanged(callback: (() => void) | undefined);
    connect(): Promise<void>;
    listToolsForHost(): Promise<import('@modelcontextprotocol/sdk/types.js').Tool[]>;
    listTools(): ReturnType<MCPServer['listTools']>;
    wasListToolsDegraded(): boolean;
    resetListToolsCooldown(): void;
    listPrompts(): Promise<McpPrompt[]>;
    supportsResources(): boolean;
    listResources(): Promise<McpResource[]>;
    listResources(params: MCPListResourcesParams): Promise<MCPListResourcesResult>;
    listResourceTemplates(): Promise<McpResourceTemplate[]>;
    listResourceTemplates(params: MCPListResourcesParams): Promise<MCPListResourceTemplatesResult>;
    getPrompt(promptName: string, args?: Record<string, string>): Promise<GetPromptResult['messages']>;
    readResource(request: {
        uri: string;
    }): Promise<ReadResourceResult['contents']>;
    readResource(uri: string): Promise<ReadResourceResult>;
}
