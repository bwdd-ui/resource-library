import { AgentInputItemProcessor, type AgentRunRequest, type Session } from '../../../vendor/cbc-core/node/index.js';
import type { AgentInputItem } from '../../../vendor/cbc-shared/node/index.js';
/** 仅在活跃历史确认模式变化时纠偏；新会话与稳定模式的说明由系统提示词负责。 */
export declare function injectToolModeReminder(request: AgentRunRequest, transform: (text: string) => Promise<string | undefined>): Promise<void>;
/** 随模型输出落盘记录实际冻结模式，恢复会话不依赖进程缓存或用户偏好。 */
export declare class ToolModeHistoryInputItemProcessor implements AgentInputItemProcessor {
    priority: number;
    process(item: AgentInputItem, session: Session): Promise<void>;
}
