import { AgentManager, Session, SessionManager } from '../../vendor/cbc-core/node/index.js';
import { Agent } from '@genie/product';
import { type GetAgentsResult, type MainAgentAcpDeps, type MainAgentDirectoryEntry, type SetAgentResult } from './main-agent-acp-protocol';
import { type ToolMode } from './tool-mode';
export { type GetAgentsResult, type MainAgentAcpDeps, type MainAgentDirectoryEntry, MainAgentNotEnabledError, type SetAgentResult } from './main-agent-acp-protocol';
export { isSessionBlank } from './main-agent-session';
/**
 * 主 Agent 选择的 ACP 处理（设计 v0.6 §3.5/§3.6/§3.7）。
 *
 * 独立文件承载业务逻辑，acp-agent.ts 的 extMethod dispatch 只做接线：
 * - `_codebuddy.ai/getAgents`：agents 目录（内置/自定义/插件，过滤内部编排 agent，
 *   默认 agent 单独放行，broken 逐条隔离）+ currentAgentName + sessionBlank；
 * - `session/set_agent`：校验链（会话类型 → opt-in/gate → agent 存在 → 仅空白会话）
 *   → 写 session.meta[mainAgent 键] + 同步 session.agentName + 显式 save()
 *   → 会话级模型联动（不落全局 settings）→ configChangeEvent。
 */
/**
 * 当前连接是否可以读取/改写该会话的 standing 主 agent。
 *
 * WorkBuddy（hostKind=unopted）一律不可见：Web `loadSession` / `renderConnection`
 * 会把 `meta.acpConnectionId` 改绑到自己，但不能因此放开 picker / set_agent。
 *
 * TUI native / 已 opt-in 的 Web 会话：磁盘上常残留上一次 Web 的
 * `acpConnectionId`（`renderConnection` 只改内存、未必 save）。新连接续接
 * 同一会话时必须放行，否则 `getAgents` 会被映射成 methodNotFound。
 *
 * 未盖章且 owner 对不上：无 gate 时 fail-closed；owner 仍是 live/remembered
 * unopted → 拒绝；owner 已不在连接表（getHostKind 回落 native）→ 视为过期
 * TUI/Web id，放行。WorkBuddy 遗留只认 rememberedUnopted / 已盖 hostKind，
 * 不会因为同进程有过 sidecar 就把所有未知 id 判成 unopted。
 */
export declare function isSessionVisibleToMainAgentRpc(session: Pick<Session, 'meta'> | undefined, connectionId: string | undefined): boolean;
/** Tool-only clients retain the same ownership checks without enabling persona RPCs. */
export declare function isSessionVisibleToToolModeRpc(session: Session | undefined, connectionId: string | undefined): boolean;
/**
 * 校验目标 session 是否属于当前 ACP 连接。
 *
 * 请求级 handler（getAgents/set_agent）不能只按“调用方连接”的 gate 放行，否则
 * opted-in 的 Web UI 连接可以读取/改写同进程 unopted WorkBuddy 会话的 standing
 * 主 agent。ACP 创建的 session 都有 meta.acpConnectionId；缺失时视为兼容旧会话，
 * 不额外拦截（避免 Web UI 对早期无 connectionId 的自身会话报 method not found）。
 */
export declare function assertSessionOwnedByConnection(session: Session, deps: MainAgentAcpDeps): void;
/**
 * set_agent / getAgents 优先用内存常驻实例（Web 续接 TUI 后 owner 已改绑），
 * 磁盘 `get()` 每次反序列化，可能仍是上一次 Web 的 acpConnectionId。
 */
export declare function resolveRuntimeSession(sessionId: string, disk: Session, deps: MainAgentAcpDeps): Session;
/**
 * 生效的默认主 agent 名（设计 v0.6 §3.6，设置页"设默认"接入展示面）。
 *
 * gate/opt-in 关闭 → 产品默认（零影响）；开启时 settings codebuddy.mainAgent.default
 * 存在且 agentManager.get() 命中 → 用配置值；否则产品默认。展示（getAgents/
 * configOptions/newSession/loadSession 的 defaultAgentName）与 run 解析链
 * （resolveMainAgentForSession Step 2.5）同源，杜绝"默认值展示/执行分叉"。
 */
export declare function resolveEffectiveDefaultAgentName(deps: MainAgentAcpDeps): Promise<string>;
/**
 * 构建 agents 目录（设计 v0.6 §3.6）。
 *
 * - 单一来源 agentManager.getAll()（agentMap 已含内置 + 自定义 + 插件）；
 * - 展示字段（description/tags/declaredModel）必须读 product config
 *   （agentManager.getAgentConfig）——getAll 返回的是 OpenAI 运行时 Agent 实例，
 *   不携带这些产品配置字段（否则内置全错归 built-in、菜单无描述）；
 * - 过滤内部编排 agent（isHiddenAgent(includeInternal=false) 语义），
 *   **默认 agent 单独放行**（DEFAULT_AGENT_TAG 会被 hidden，需保证"切回默认"有候选）；
 * - source 复用 classifyAgentSource 真值（'built-in' 带连字符）；
 * - modelId 只读显式声明（config.declaredModel），不调 getModel（避免 N 次阻塞解析）；
 * - 单 agent 解析失败记 broken，不整体失败。
 */
export declare function buildAgentDirectory(agentManager: Pick<AgentManager, 'getAllConfigs'>, options: {
    defaultAgentName: string;
    language?: string;
}): Promise<MainAgentDirectoryEntry[]>;
/**
 * 展示/目录用的轻量主 agent 名。选名走 `pickMainAgentName`（与 run 同一条链），
 * 只是存在性用 configNames，避免 chip 去等 `agentManager.get()` / MCP rebuild。
 */
export declare function resolveDisplayMainAgentName(session: Session | undefined, deps: MainAgentAcpDeps, configNames: Set<string>, defaultAgentName: string): Promise<string>;
/**
 * `_codebuddy.ai/getAgents` 处理。
 */
export declare function handleGetAgents(params: {
    sessionId?: string;
}, deps: MainAgentAcpDeps): Promise<GetAgentsResult>;
/**
 * Chip / getAgents / set_agent / 新会话盖章只认四套 shipped + 带
 * `mainAgent: true`（加载后 `main-agent-preset`）的自定义 agent。
 * 普通自定义 .md / Explore / Plan 等子代理不能当站立主 Agent。
 */
export declare function isUserSettableMainAgent(agent: Agent, defaultAgentName: string): boolean;
/**
 * 空白会话上应用 `--agent` / session/new `_meta` 指定的主 agent。
 * 只用于**新建**空白会话：任意 user-settable 名（不限于 shipped standing）。
 * 已有站立键或已有历史的会话不盖，除非 `overwriteExisting`（显式 `_meta`）。
 * TUI native 在 `stampLastUsedOnNativeSession` 里先走这里盖进程 `--agent`
 * （含 `mainAgent: true` 自定义），再盖 lastUsed。
 * 存在性只读 `getAllConfigs()`（configReady），不 `get()`，以免 session/new
 * 卡在 rebuild / MCP。
 */
export declare function applyUserSettableMainAgentIfBlank(session: Session, agentName: string | undefined, deps: MainAgentAcpDeps, options?: {
    overwriteExisting?: boolean;
}): Promise<boolean>;
/**
 * 应用主 agent 到会话（写持久键 + 镜像 + 落盘 + 模型联动）。
 *
 * set_agent 与 session/new `_meta['codebuddy.ai/agent']` 共用同一应用路径
 * （终审 P1 对齐）：写 session.meta[MAIN_AGENT_META_KEY] + 同步 agentName +
 * 显式 save + 会话级模型联动（声明模型时二次 save + reconcileThinking）。
 */
export declare function applyMainAgentToSession(session: Session, agent: Agent, deps: MainAgentAcpDeps): Promise<void>;
/**
 * 新**空白**会话在未显式选 agent 时，把 settings 默认或 lastUsed 盖成站立键。
 * WorkBuddy：isEnabled() 为 false（未 opt-in）→ 不盖章。
 * 已有 mainKey（请求带了 `_meta['codebuddy.ai/agent']`）→ 不覆盖。
 * 已有历史 → 不盖（禁止把 lastUsed 写进 resume 会话）。
 * 「设为默认」优先于 lastUsed。
 * 存在性只读 `getAllConfigs()`（configReady），不得等待 runtime agent / MCP settle。
 */
export declare function maybeStampConfiguredDefaultOnNewSession(session: Session, deps: MainAgentAcpDeps): Promise<void>;
/**
 * `session/set_agent` 处理（校验链 + 应用，设计 v0.6 §3.5/§3.7）。
 *
 * 校验顺序：会话类型（subagent/团队/后台拒绝）→ opt-in/gate → agent 存在
 * → 仅空白会话可换（agent_switch_locked 语义由错误码承载）。
 *
 * 应用：
 * 1. 写 session.meta[MAIN_AGENT_META_KEY] + 同步 session.agentName（镜像一致，@agent 语义配套）
 *    + 显式 sessionManager.save(session)（.meta.json 落盘，P0-2）；
 * 2. 模型联动（纯会话级）：无显式覆盖且 agent 显式声明 model → 写
 *    requestOptions/options.model + setOverrideModel（**不调 cliSettingsProvider.set**）；
 * 3. configChangeEvent（configId='agent'）触发 getConfigOptions 重算；
 * 4. 响应带 models/currentModelId/sessionBlank（权威刷新源）。
 */
export declare function handleSetAgent(params: {
    sessionId: string;
    agentName: string;
}, deps: MainAgentAcpDeps): Promise<SetAgentResult>;
/**
 * 是否为「用户显式选择」——只有 user 级 override 才算。
 * materialized（Web UI 装配期钉住）/ declared（Agent 声明模型）都允许被后续意图覆盖。
 */
export declare function hasUserExplicitOverride(session: Session, sessionManager: Pick<SessionManager, 'getOverrideModel' | 'getOverrideModelSource'>): boolean;
export interface SetToolModeResult {
    toolMode: ToolMode;
    agentName: string;
    sessionBlank: boolean;
}
/** 模式切换只更新独立投影状态，不触发模型、thinking 或角色偏好联动。 */
export declare function handleSetToolMode(params: {
    sessionId: string;
    toolMode: unknown;
}, deps: MainAgentAcpDeps): Promise<SetToolModeResult>;
/** CBC新会话模式来源与真实角色独立，初始化不记忆选择、不触发模型/权限联动。 */
export declare function maybeStampToolModePreferenceOnNewSession(session: Session, deps: MainAgentAcpDeps, options?: {
    explicitToolMode?: ToolMode;
    explicitAgentName?: string;
}): Promise<boolean>;
/** 恢复先迁已有可信旧选择，不读取新偏好或进程模式，复用真实角色解析链归一身份。 */
export declare function maybeRestoreLegacyToolModeOnSession(session: Session, deps: MainAgentAcpDeps): Promise<boolean>;
