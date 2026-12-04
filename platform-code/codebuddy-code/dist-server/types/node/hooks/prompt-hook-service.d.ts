import { AgentManager, HookInput, Session } from '../../vendor/cbc-core/node/index.js';
import { OriginalAgentInputItem, PromptHookResult } from '../../vendor/cbc-shared/node/index.js';
import { type LanguageModel } from '@genie/product';
import { Logger } from '@genie/telemetry';
import { PromptHookDefinition, PromptHookExecuteOptions, PromptHookService } from './hook-protocol';
interface EvaluatorContextPlan {
    modelId: string;
    /** lite 容量判断的日志摘要。 */
    summary: string;
    /** Set only when the lite evaluator could not fit and the main model replaced it. */
    fallbackFromModelId?: string;
    /** 非空表示无法发送：lite 放不下且没有可用的主模型。 */
    fatalReason?: string;
}
/**
 * PromptHookService 实现
 *
 * 负责执行基于 LLM 的 Prompt Hook。
 *
 * 两种执行模式：
 * 1. 普通模式（PreToolUse 等）：使用 AgentService.runOneTime
 * 2. 带历史模式（Stop/SubagentStop）：直接使用 runner.run + RunState，
 *    避免消息显示到 UI，同时保留完整的对话历史（包括 function call）
 *
 * 注意：使用 ContainerUtil.get 动态获取依赖，避免循环依赖：
 * AgentService -> ToolManager -> ToolHookManager -> HookManager -> PromptHookService -> AgentService
 */
export declare class PromptHookServiceImpl implements PromptHookService {
    protected readonly logger: Logger;
    /**
     * 执行 Prompt Hook
     */
    execute(hook: PromptHookDefinition, input: HookInput, options?: PromptHookExecuteOptions): Promise<PromptHookResult>;
    /** The embedded Agent binds execution ownership; ordinary CLI calls keep their original path. */
    protected runOneTime(agentName: string, input: string): Promise<string>;
    /**
     * 使用 RunState 方式执行，包含完整对话历史
     *
     * 参考 PromptSuggestionService 实现：
     * - 复用 session.state 保证与主对话上下文一致
     * - 直接使用 runner.run 而不经过 interceptor，避免消息显示到 UI
     * - 保留原始历史数据（包括 function call 等）
     *
     * Stop / SubagentStop 路径：clone evaluator agent 后不修改单例的 model 字段，
     * 避免与并发的普通 prompt hook 调用产生 race（普通 prompt hook 直接走
     * runOneTime，不需要这种 clone 隔离）。
     *
     * 历史上这里曾通过 `outputType=PROMPT_HOOK_OUTPUT_SCHEMA` 让 SDK 在 OpenAI
     * 网关上把 schema 翻译成 `response_format=json_schema`，强约束模型输出。
     * 但很多模型 / 网关（deepseek、Anthropic、自建网关）并不支持该协议，
     * 模型仍会按 markdown 习惯吐 ```json ...``` 代码块包裹，触发 SDK 在
     * `getSchemaAndParserFromInputType` 阶段抛 `Invalid output type`。
     *
     * 现在统一走 text 输出，由 `parsePromptHookResponse` 在 service 这一侧
     * 解析（已支持裸 JSON / markdown 包裹 / 文本嵌入三态）。Schema 强约束
     * 的能力由 prompt 本身（buildStopConditionPrompt）承担——它已经显式要求
     * 模型输出符合三态契约的 JSON。
     */
    private runWithHistory;
    /**
     * 选择评估模型，始终发送完整历史：
     * - lite 放得下完整历史时用 lite；
     * - 否则用会话主模型。主会话每次请求前都按主模型窗口检查压缩，Stop 时的历史必然放得下；
     * - 主模型不可用时拒绝发送注定超出 lite 窗口的请求。
     */
    protected planEvaluatorContext(agentManager: AgentManager, session: Session, history: readonly OriginalAgentInputItem[], systemInstructions: string | undefined, userMessage: string): Promise<EvaluatorContextPlan>;
    protected resolvePrimaryModel(agentManager: AgentManager, session: Session): Promise<LanguageModel | undefined>;
    /**
     * 解析 Stop / SubagentStop 评估模型：遵循 promptHookEvaluator 的模型规则（product.json 声明 `lite`），
     * 并以当前会话模型为基准解析场景变体，与 `AgentService.runOneTime` 路径一致。
     *
     * `agentManager.getModel` 不带 session，只读 env `CODEBUDDY_MODEL` 与全局 settings.model，
     * 看不到 ACP / IDE 的会话级模型选择，全局模型不可达时评估会一直失败（Issue #168973）。
     */
    protected resolveEvaluatorModelId(agentManager: AgentManager, session: Session): Promise<string>;
    /**
     * 构建发送给 LLM 的用户消息
     *
     * 如果 prompt 中包含 $ARGUMENTS 占位符，则替换它；
     * 否则将 arguments JSON 追加到 prompt 末尾。
     *
     * 注意：Stop/SubagentStop 事件的对话历史通过 context: session 传入，
     * 不再需要手动拼接 history 文本。
     */
    private buildUserMessage;
    /**
     * 基于 baseAgent 派生一个用于 Stop/SubagentStop 评估的 evaluator agent。
     *
     * 不复用原 agent 实例的原因：
     *   - SDK 内部会把 `model` 等字段惰性绑定到 agent 单例，并发调用时
     *     如果直接修改 baseAgent.model 会有 race；
     *   - SDK 的 RunState 与 runner.run 接受任何 Agent 实例，clone 不会破坏
     *     上下文继承（state._context 由调用侧传入，与 agent 解耦）。
     *
     * 复制的字段集合参考 `prompt-suggestion-service.ts:createSilentAgent`。
     * tools 必为空（INTERNAL_GENERATOR_AGENTS 约束）。
     *
     * 不再附加 `outputType` schema：见 `runWithHistory` 头部说明，由 service
     * 自己解析裸文本，能兼容更多网关。
     */
    private cloneEvaluator;
}
export {};
