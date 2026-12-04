/**
 * Terminal Title User Prompt Hook
 *
 * Internal Hook implementation that triggers session title generation
 * when user submits a prompt. Delegates to SessionTitleService for
 * count=1 / count=3 limited-run AI title generation.
 */
import { HookEvent, HookExecutionResult } from '../../vendor/cbc-shared/node/index.js';
import { Logger } from '@genie/telemetry';
import { Hook, HookInput, HookPriority } from '../hooks/hook-protocol';
export declare class TerminalTitleUserPromptHook implements Hook {
    readonly event = HookEvent.USER_PROMPT_SUBMIT;
    readonly priority = HookPriority.Lowest;
    protected readonly sessionTitleService: InstanceType<typeof import('../session-title/session-title-service.js').SessionTitleServiceImpl>;
    protected readonly logger: Logger;
    execute(input: HookInput): Promise<HookExecutionResult | undefined>;
}
/**
 * 用户 `/skill` / 自定义命令展开时触发标题生成，标题来源是用户原文（`/skill 参数`）。
 *
 * WorkBuddy 把隐藏上下文与 `<user_query>/skill</user_query>` 放在同一个块里；展开后块以
 * `<system-reminder>` 开头、不再含 `<user_query>`，cbc-core 判它为纯隐藏上下文，
 * 这一轮不派发 UserPromptSubmit，上面的 hook 收不到；即便收到，展开后的正文也不是
 * 标题来源。UserPromptExpansion 在展开前由命令拦截器触发、携带用户原文，因此在这里补一个入口。
 *
 * 只发起、不等待也不改变展开（返回 undefined = 放行）。子会话不生成标题，与
 * UserPromptSubmit 跳过子会话一致。两个入口都到达时由 SessionTitleService 的
 * 幂等闩锁与 pending 合并保证只生成一次。
 */
export declare class SessionTitlePromptExpansionHook implements Hook {
    readonly event = HookEvent.USER_PROMPT_EXPANSION;
    readonly priority = HookPriority.Lowest;
    protected readonly sessionTitleService: InstanceType<typeof import('../session-title/session-title-service.js').SessionTitleServiceImpl>;
    protected readonly logger: Logger;
    execute(input: HookInput): Promise<HookExecutionResult | undefined>;
}
