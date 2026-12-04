import { type ToolMode, type ToolModeSessionRef } from '../agent/tool-mode';
/** 子代理保持真实预设身份，只继承父轮工具模式，不拼接主模式 Agent。 */
export declare function resolveSubagentRunAgentName(input: {
    subagentType: string;
    mainAgentName?: string;
    toolMode?: ToolMode;
    mainSession?: ToolModeSessionRef;
}): {
    agentName: string;
    fromLeaderMode: false;
    toolMode: ToolMode;
};
