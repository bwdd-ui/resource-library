export { buildMcpToolName, isPluginMcpServerKey, mcpCallToolNames, mcpNameSegment, parsePluginMcpServerKey, pluginMcpServerKey, resolveMcpServerBySegment, } from '../../vendor/cbc-shared/node/tools/mcp-tool-names.js';
/** 规则匹配的归一化：与模型可见名的转换相同，只是保留 `*` 这个通配标记。 */
export declare function normalizeMcpToolName(name: string): string;
/** 末尾的 `(*)` 或 `()` 不限定参数：去掉后按不带括号的整工具规则匹配。 */
export declare function mcpWholeToolRule(rule: string): string;
/**
 * The SDK function name of a tool, without loading the SDK: `*` is a name
 * character here, not a rule wildcard, and the empty name fails as in the SDK.
 */
export declare function toModelToolName(name: string): string;
/**
 * MCP 工具名模式匹配（tools 白名单语义，与 CC 一致）：
 * - `mcp__server__tool` 精确匹配
 * - `mcp__server` / `mcp__server__*` 匹配该 server 下全部工具
 * - `mcp__*` 在白名单侧**不支持**（CC 同样不识别，落入 unresolvable）；
 *   全通配只在 disallowedTools（deny）侧有意义。
 *
 * pattern 与 toolName 两侧先按 normalizeMcpToolName 归一化再比较（连字符、点号等
 * 符号都按 `_` 处理），配置里写连字符或下划线都能命中。
 *
 * 本函数用于 agent 的 `tools` 清单，区分大小写，与 Claude Code 一致；权限规则由
 * permission-utils.matchMcpPermissionRules 匹配，allow / deny / ask 均不区分大小写。
 * 两种匹配都会归一化符号，服务键保留注册时的拼写。
 */
export declare function matchesMcpToolPattern(pattern: string, toolName: string, serverKey?: string): boolean;
