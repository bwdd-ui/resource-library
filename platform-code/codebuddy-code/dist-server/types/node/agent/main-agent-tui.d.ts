import { Session } from '../../vendor/cbc-core/node/index.js';
import { type MainAgentAcpDeps } from './main-agent-acp-handler';
import { type ToolMode } from './tool-mode';
export declare const TUI_MODE_DISABLED_MESSAGE = "Tool mode switching is disabled. Set codebuddy.mainAgent.enabled=true, or CODEBUDDY_MAIN_AGENT_ENABLED=1.";
export declare const TUI_MODE_UNOPTED_MESSAGE = "This session belongs to a host that does not support tool mode switching.";
export declare const TUI_MODE_LOCKED_MESSAGE = "Tool mode cannot be changed while the session is running or awaiting approval. Wait for it to become idle, then /agent-mode.";
export declare function formatTuiModeHelpHint(): string;
export interface ToolModeEntry {
    name: ToolMode;
    displayName: string;
    description?: string;
}
export interface NativeToolModeSnapshot {
    enabled: boolean;
    sessionBlank: boolean;
    switchLocked: boolean;
    currentToolMode: ToolMode;
    displayName: string;
    modes: ToolModeEntry[];
    error?: string;
}
export type TuiModeCommandResult = {
    kind: 'panel';
} | {
    kind: 'message';
    text: string;
};
/** 同一会话的任意宿主写入都刷新TUI，不只监听本地命令。 */
export declare function subscribeMainAgentDisplayChange(listener: (sessionId: string) => void): () => void;
/** 工具策略的默认值由会话初始化负责；此处只保留真实角色的默认/上次选择。 */
export declare function stampLastUsedOnNativeSession(session: Session, options?: {
    isAcp?: boolean;
    deps?: MainAgentAcpDeps;
    processAgentName?: string;
    tuiFallbackName?: string;
}): Promise<void>;
export declare function createNativeMainAgentDeps(overrides?: Partial<MainAgentAcpDeps>): MainAgentAcpDeps;
export declare function isMainAgentSwitchLocked(session: Session): boolean;
export declare function isToolModeSwitchLocked(session: Session): boolean;
export declare function formatToolModeList(snapshot: NativeToolModeSnapshot, locked?: boolean): string;
export declare function formatSetToolModeError(error: unknown): string;
export declare function loadNativeToolModeSnapshot(session: Session, deps?: MainAgentAcpDeps): Promise<NativeToolModeSnapshot>;
export declare function runTuiModeCommand(input: {
    args: string[];
    session: Session;
}, deps?: MainAgentAcpDeps): Promise<TuiModeCommandResult>;
