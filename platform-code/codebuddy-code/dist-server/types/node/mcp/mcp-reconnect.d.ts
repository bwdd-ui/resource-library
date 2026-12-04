import type { MCPServer } from './mcp-protocol';
/**
 * Result of one host-requested reconnect. The CLI only reports whether the
 * connection came up; credentials and authorization belong to the host.
 */
export interface McpReconnectResult {
    status: 'connected' | 'failed' | 'not_found' | 'not_reconnectable';
    toolsReady: boolean;
}
/** Fetch the authoritative directory; an empty directory is a valid result. */
export declare function readReconnectedMcpTools(server: MCPServer): Promise<void>;
