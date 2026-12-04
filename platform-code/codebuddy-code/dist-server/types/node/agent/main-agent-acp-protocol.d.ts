import type { AgentManager, Session, SessionManager } from '../../vendor/cbc-core/node/index.js';
import type { ToolMode, ToolModeConfig } from './tool-mode';
/** 目录条目（ACP 响应面，source 复用 AgentDisplaySource 真值） */
export interface MainAgentDirectoryEntry {
    name: string;
    displayName: string;
    description?: string;
    source: 'user' | 'project' | 'managed' | 'plugin' | 'cli-arg' | 'built-in';
    custom: boolean;
    /** 仅 agent 显式声明 model 时返回；未声明省略（避免误导"每 agent 有独立模型"） */
    modelId?: string;
    /** 未声明 model → 继承全局（shouldInheritDefaultAgentSelection 语义） */
    modelInherited?: boolean;
    /** 解析失败原因（broken 语义：逐条隔离，不整体失败） */
    broken?: string;
}
/** getAgents 响应 */
export interface GetAgentsResult {
    defaultAgentName: string;
    currentAgentName?: string;
    sessionBlank?: boolean;
    agents: MainAgentDirectoryEntry[];
}
/** set_agent 响应（模型目录为权威刷新源） */
export interface SetAgentResult {
    agentName: string;
    models: unknown[];
    currentModelId: string;
    sessionBlank: boolean;
}
/** handler 依赖面（由 acp-agent 注入，避免反向依赖） */
export interface MainAgentAcpDeps {
    agentManager: AgentManager;
    sessionManager: SessionManager;
    /** 进程级 gate 同步布尔（MainAgentGateProvider.isEnabled()） */
    gateEnabled(): boolean;
    /** 调用能力域的连接 opt-in：角色使用 mainAgentSupport，工具策略使用 toolModeSupport。 */
    optIn(): boolean;
    /** 当前 ACP 连接 ID；用于校验目标 session 是否属于本连接。 */
    connectionId?: string;
    getLiveSession?(sessionId: string): Session | undefined;
    logger?: {
        warn?: (msg: string, ...args: any[]) => void;
        info?: (msg: string, ...args: any[]) => void;
    };
    /** 模型目录快照（set_agent 响应权威刷新源；由 acp-agent 提供现有 getModelsInfo 结果） */
    resolveModels(session: Session): Promise<{
        models: unknown[];
        currentModelId: string;
    }>;
    /** thinking 联动（后端评审 P1-5）：模型实际变化后清理会话级思考覆盖（对齐 set_model） */
    reconcileThinking(session: Session): Promise<void>;
    /** 触发 config 广播（configChangeEvent + acp-view 重算 configOptions） */
    notifyConfigChanged(sessionId: string, configId: string, value: string): void;
    /** settings 配置的默认主 agent（codebuddy.mainAgent.default，设置页"设默认"） */
    getConfiguredDefaultName(): Promise<string | undefined>;
    /** 上次 chip 选择（codebuddy.mainAgent.lastUsed）；不是「设为默认」 */
    getLastUsedName?(): Promise<string | undefined>;
    /** 用户显式选主 agent 后写入 lastUsed（不碰 default） */
    persistLastUsedName?(name: string): Promise<void> | void;
    /** 工具模式选择单独记忆，不写真实角色偏好。 */
    persistToolModeLastUsed?(mode: ToolMode): Promise<void> | void;
    /** 仅已通过宿主门控的新会话读取独立模式偏好。 */
    getToolModePreference?(): Promise<ToolMode | undefined>;
    /** 按实际模型计算 UI 和显式选择校验使用的生效模式。 */
    getToolModeConfig?(session: Session): Promise<ToolModeConfig>;
    /**
     * ACP / Web UI locale for shipped-mode overlay.
     * Omit / undefined → English. Only zh* / 中文 / chinese use Chinese.
     * TUI must return undefined (`/language` is model reply language, not UI locale).
     * Custom agents (including shipped-id homonyms like ptc.md) are not overlaid.
     */
    getLanguage?(): Promise<string | undefined>;
}
/** gate/opt-in 未满足时的统一拒绝错误（由 acp-agent 映射为 methodNotFound） */
export declare class MainAgentNotEnabledError extends Error {
    constructor();
}
