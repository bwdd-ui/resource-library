import type { AgentManager, Session, SessionManager } from '../../vendor/cbc-core/node/index.js';
import type { Agent } from '../../vendor/cbc-shared/node/index.js';
import type { LanguageModel } from '@genie/product';
import type { Logger } from '@genie/telemetry';
import { type ToolMode, type ToolModeConfig } from './tool-mode';
export interface RunModelSelection {
    model?: LanguageModel;
    mode: ToolMode;
    session?: Session;
}
export declare function getRunModelSelection(agent: Agent): RunModelSelection | undefined;
export declare function setRunModelSelection(agent: Agent, selection: RunModelSelection): void;
/** 复用模型配置的选择顺序；未知 id 不借用预算兜底模型的工具模式。 */
export declare function resolveRunModel(manager: Pick<AgentManager, 'resolveModel' | 'getModel'>, agentName: string, session?: Session, modelOverride?: string): Promise<LanguageModel>;
/** 切模型只收回本会话 PTC/极简，保留用户 lastUsed/default 和当前轮快照。 */
export declare function reconcileToolModeAfterModelChange(manager: Pick<SessionManager, 'save' | 'sessionSubject'>, session: Session, modelToolMode?: LanguageModel['toolMode'], options?: {
    logger?: Pick<Logger, 'info' | 'warn'>;
}): Promise<boolean>;
export declare function previewToolMode(manager: Pick<AgentManager, 'resolveModel' | 'getModel' | 'getDefaultAgentName'>, session: Session): Promise<ToolModeConfig>;
