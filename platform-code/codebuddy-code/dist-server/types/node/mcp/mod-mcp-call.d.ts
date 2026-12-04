import { type Session } from '../../vendor/cbc-core/node/index.js';
import { type McpToolCallResult } from './mcp-call-result';
/**
 * Native `$.mcp.call`: a plugin calls the owning session's MCP connection.
 * The Mods runtime dispatches `mcp.call` hooks before this binding. This is not
 * a synthetic Agent tool execution. User permission rules still apply, whether
 * or not managed model review is enabled. The connection retains its hooks and
 * egress policies; the business server may request elicitation while pending.
 */
export declare function callModMcpTool(session: Session, serverName: string, toolName: string, args: Record<string, unknown>, signal: AbortSignal): Promise<McpToolCallResult>;
