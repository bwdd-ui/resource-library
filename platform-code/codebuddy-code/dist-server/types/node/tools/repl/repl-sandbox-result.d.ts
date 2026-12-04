/**
 * Unwrap human-formatted tool `content` into a value the REPL sandbox can use
 * as data. Direct LLM tool results stay as display text; only this boundary
 * (broker.callTool → worker) should reshape them.
 *
 * The live failure this exists for: models write `const r = await Bash(...)`
 * then read `r.stdout`, get undefined, and burn turns writing a regex parser
 * for `Command:` / `Stdout:` / `Stderr:` blocks (and for Read's `   1→` prefix).
 */
import type { BridgeImage, ReplDeniedCall, ReplToolCallReply, ReplToolFailureSummary } from './repl-protocol';
export interface SandboxShellResult {
    stdout: string;
    stderr: string;
    exitCode: number | null;
    signal: string | null;
    /** Present when a permission or sandbox decision refused the command: the authoritative reason. */
    denied?: string;
    /** Auto mode: the failure may come from a sandbox restriction, and how to ask to leave the sandbox. */
    sandboxHint?: string;
}
/** 骨架目录里写在 `Name(params)` 后面的返回值，不被 SUMMARY_MAX_CHARS 截断。 */
export declare function sandboxReturnAnnotation(toolName: string): string | undefined;
export declare function toSandboxToolResult(toolName: string, toolResult: {
    content?: unknown;
    rawResponse?: unknown;
    renderer?: {
        type?: string;
        value?: unknown;
    };
    context?: readonly string[];
}): unknown;
/**
 * Broker → worker 的回包。TaskOutput 在「任务不存在」时仍带 `error`，
 * 但不能因此丢掉 `status`：worker 对非 Agent 错误原样 `{ error }`，
 * 模型会写 `r.status || "done"` 把 unknown 当成完成。
 */
export declare function sandboxToolCallReply(toolName: string, toolResult: {
    content?: unknown;
    error?: string;
    rawResponse?: unknown;
    renderer?: {
        type?: string;
        value?: unknown;
    };
    context?: readonly string[];
}): Pick<ReplToolCallReply, 'result' | 'error' | 'denied'>;
/**
 * The refused inner calls as text, for a model-facing result that no longer carries the JSON payload
 * in full (an externalized output keeps only its head).
 */
export declare function formatReplDeniedCalls(out: {
    deniedCalls?: ReplDeniedCall[];
    deniedCallsOmitted?: number;
}): string;
/** Read 图的 content：`[{ type:"image_url", image_url:{ url:"data:image/..." } }]`。 */
export declare function parseImageToolContent(content: string): unknown | undefined;
export declare function splitCellImages(value: unknown): {
    result: unknown;
    images: BridgeImage[];
};
export declare function formatReplToolFailures(out: {
    toolFailures?: ReplToolFailureSummary;
}): string;
export declare function buildReplDisplayText(out: {
    result?: unknown;
    resultTruncated?: boolean;
    stdout: string;
    stderr: string;
    error?: string;
    toolFailures?: ReplToolFailureSummary;
}): string;
/**
 * 把 REPL 返回值压成文本，供模型面截断判定与落盘复用。
 *
 * - string 原样返回；
 * - 其余（多为结构化 JSON）压成**紧凑**序列化文本——模型面要控制 token，
 *   与 `buildReplDisplayText` 的 pretty JSON（人面）刻意不同。
 * - JSON.stringify 失败（如 cyclic）时退化为 String(result)。
 *
 * 截断只发生在主线程的模型面组装（buildReplToolContent）；沙箱内模型代码拿到的
 * 仍是完整返回值，人面展示也走完整 result，互不影响。
 */
export declare function replResultToText(result: unknown): string;
/**
 * REPL 出参。有图则走 read-tool 同款 image_url 数组，避免把 base64 再塞进 result 文本。
 */
export declare function buildReplToolContent(out: {
    result?: unknown;
    resultTruncated?: boolean;
    stdout: string;
    stderr: string;
    error?: string;
    images: BridgeImage[];
    toolFailures?: ReplToolFailureSummary;
    deniedCalls?: ReplDeniedCall[];
    deniedCallsOmitted?: number;
}): string;
export interface SandboxBackgroundShellStart {
    status: 'running';
    taskId: string;
    id: string;
    /** 转后台原因（Auto-backgrounded... / Launched directly in background...）。 */
    reason?: string;
    /** 转后台那一刻的部分输出（'(no output yet)' 原样保留）。 */
    output: string;
}
/**
 * 转后台（run_in_background / 自动转后台 / Ctrl+B）的同步回执 → 可索引数据。
 *
 * 人读文本是 `Status: Running in background with task_id: <id>` 开头的多行块；不解析的话
 * 沙箱只能拿到整段字符串，模型展开/枚举得到数字键 array-like，taskId 字段不存在。
 */
export declare function parseBackgroundShellStart(content: string): SandboxBackgroundShellStart | undefined;
export declare function parseShellFormatted(content: string, rawResponse?: unknown): SandboxShellResult | undefined;
export declare function stripReadLineNumbers(content: string): string;
export interface SandboxAgentSpawnResult {
    taskId: string;
    id: string;
    name?: string;
    agentId?: string;
}
/** Background Agent() returns labeled text to the LLM; sandbox wants `r.taskId`. */
export declare function parseAgentSpawn(content: string): SandboxAgentSpawnResult | undefined;
/**
 * 同步 Agent() 的回复末尾带 `[Agent ID: <id>]`（agent-task 的 trailer，供 LLM 侧 resume / 审计解析）。
 * 沙箱里模型把它当数据用：子代理回 JSON 时 `JSON.parse(subText)` 会在 JSON 结尾报
 * "Unexpected non-whitespace character after JSON"，模型要多绕几轮 REPL 甚至重派子代理。
 * 只在沙箱边界剥掉；直接返回给 LLM 的工具结果保持原样。
 */
export declare function stripAgentIdTrailer(content: string): string;
export interface SandboxTaskOutputResult {
    status: string;
    taskId?: string;
    content: string;
    result?: unknown;
    error?: string;
}
/**
 * TaskOutput 对人读是 `Status: running` 文本；沙箱要的是 `r.status`。
 * 缺这个字段时模型会写 `r.status || "done"`，把还在跑的 teammate 当成完成。
 */
export declare function parseTaskOutput(content: string, renderer?: {
    type?: string;
    value?: unknown;
}): SandboxTaskOutputResult;
