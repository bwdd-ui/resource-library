import type { ReplPresentationCall, ReplPresentationJsonValue, ReplSubagentIdentity } from '@genie/agent-client-protocol';
import { type Session } from '../../../vendor/cbc-core/node/index.js';
import { type SensitiveUserInputReview as Review } from '../../sensitive-content/sensitive-content-protocol';
import type { ToolResult } from '../tool-protocol';
/** 内置工具只保留关键参数；MCP/Mod 的未知 schema 使用同一有界安全 JSON 出口。 */
export declare function projectReplInput(params: Record<string, unknown>, session: Session, callId: string, toolName?: string): Promise<ReplPresentationJsonValue | undefined>;
/** Keep the short Agent card identity even when its much larger prompt is omitted from the display input. */
export declare function projectReplSubagentIdentity(params: Record<string, unknown>, safeInput: unknown, session: Session, callId: string): Promise<ReplSubagentIdentity | undefined>;
export declare function replResultError(toolName: string, result: ToolResult): string | undefined;
export declare function projectReplResult(toolName: string, result: ToolResult, session: Session, callId: string): Promise<Pick<ReplPresentationCall, 'error' | 'rawOutput' | 'rawResponse' | 'toolMetaData' | 'subAgent'>>;
/** 检查失败仅省略展示；不改变沙箱 reply、权限或实际动作。 */
export declare function protectDisplay(value: unknown, session: Session, callId: string, review?: Review): Promise<ReplPresentationJsonValue | undefined>;
