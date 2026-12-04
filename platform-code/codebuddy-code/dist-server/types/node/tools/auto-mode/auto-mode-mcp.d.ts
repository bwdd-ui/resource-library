import type { AutoModeMcpAction, McpApprovalHints } from './auto-mode-protocol';
/** The approval hints an MCP tool declares; a hint that is not a boolean counts as missing. */
export declare function mcpApprovalHints(annotations: unknown): McpApprovalHints | undefined;
/**
 * Whether an MCP tool call needs approval in auto mode, by the annotations its
 * server declares (Codex `requires_mcp_tool_approval`): a destructive tool
 * does; otherwise a read-only one does not; otherwise only a tool declared
 * neither destructive nor open-world does not. A missing hint counts against
 * the tool. The hints are the server's own, untrusted claims: they can only
 * spare a review, and only after deny and ask rules had their say.
 */
export declare function requiresMcpToolApproval(annotations: unknown): boolean;
/**
 * The MCP side of a reviewed call, as the server declares the tool: the title
 * is the tool's own `title` (Codex `tool_info.tool.title`). `undefined` for a
 * name that is not `mcp__<server>__<tool>`.
 */
export declare function autoModeMcpAction(tool: {
    name: string;
    title?: unknown;
    annotations?: unknown;
}): AutoModeMcpAction | undefined;
