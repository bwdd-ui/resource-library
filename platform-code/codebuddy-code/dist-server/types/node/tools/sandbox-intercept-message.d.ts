import type { ShellResult } from '../shell';
type SandboxInterceptResult = Pick<ShellResult, 'fileBlockRecords' | 'networkBlockRecords'>;
/** 组合普通文件/网络拦截与程序黑名单提示，保持各安全域实现相互独立。 */
export declare function formatSandboxInterceptMessage(result: SandboxInterceptResult): string;
/** 仅组合必须阻止模型继续重试的程序黑名单与网络安全提示。 */
export declare function formatBlockingSandboxInterceptMessage(result: SandboxInterceptResult): string;
/**
 * `ShellResult.denialMessage` 已逐条给出终局拒绝原因时的补充提示。
 *
 * 与 {@link formatBlockingSandboxInterceptMessage} 只差一处：排除普通网络拦截记录。
 * 那些记录已被 denialMessage 涵盖，再经 `formatSandboxNetworkInterceptMessage` 标一遍
 * `Sandbox Intercept Info (non-blocking)` 会与权威口径矛盾。恶意网站库命中与程序
 * 黑名单超出 denialMessage 的表达范围（前者要给白名单指引，后者要阻止换 shell 重试），
 * 必须保留。
 *
 * 网络严格模式的拦截（genie/genie#122764）同属必须保留类：它不是「命中某条规则」，
 * 而是「程序绕过了代理」——denialMessage 表达不了这层成因，须由本函数陈述该事实。
 */
export declare function formatCriticalSandboxInterceptMessage(result: SandboxInterceptResult): string;
interface BackgroundOutputBuffer {
    push(chunk: string): void;
}
/** What the model may do after a sandboxed failure with no recorded block (ShellResult.suspectedSandboxBlock). */
export declare const SUSPECTED_SANDBOX_BLOCK_HINT: string;
/** What the model may do after auto mode returned a blocked command unretried (ShellResult.sandboxEscalationDeferred). */
export declare const SANDBOX_ESCALATION_DEFERRED_HINT: string;
/** The hint that the model may ask to leave the sandbox, when the result carries one. */
export declare function formatSandboxEscalationHint(result: Pick<ShellResult, 'suspectedSandboxBlock' | 'sandboxEscalationDeferred'>): string | undefined;
/** The reviewer owns its instructions; other denials retain the existing no-retry hint. */
export declare function formatSandboxDenialMessage(result: Pick<ShellResult, 'denialMessage' | 'denialSource'>): string;
/** 将拒绝原因及必须阻止模型重试的沙箱提示写入后台任务输出。 */
export declare function pushBlockingSandboxInterceptToBackgroundOutput(buffer: BackgroundOutputBuffer, result: SandboxInterceptResult & Pick<ShellResult, 'denialMessage' | 'denialSource'>): void;
export {};
