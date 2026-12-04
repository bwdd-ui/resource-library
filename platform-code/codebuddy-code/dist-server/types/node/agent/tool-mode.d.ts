import type { LanguageModel } from '@genie/product';
export declare const TOOL_MODE_VALUES: readonly ["cli", "ptc", "minimal", "create"];
export type ToolMode = (typeof TOOL_MODE_VALUES)[number];
export type ToolModeSource = 'user' | 'default' | 'assignment' | 'model' | 'legacy';
export declare const TOOL_MODE_META_KEY = "codebuddy.ai/toolMode";
export declare const TOOL_MODE_SOURCE_KEY = "codebuddy.ai/toolModeSource";
export declare const TOOL_MODE_CONFIG_OPTION_ID = "toolMode";
export declare const TOOL_MODE_HOST_KIND_KEY = "codebuddy.ai/toolModeHostKind";
/** 只读取工具策略偏好，真实角色的default/lastUsed由角色解析链单独消费。 */
export declare function modePreferenceOf(codebuddy: unknown): ToolMode | undefined;
export interface ToolModeSessionRef {
    meta?: Record<string, unknown>;
    options?: object;
}
export declare function isToolMode(value: unknown): value is ToolMode;
export declare function toolModeSourceOf(session?: ToolModeSessionRef): ToolModeSource | undefined;
export declare function bindToolModeGate(gate?: (session?: ToolModeSessionRef) => boolean): void;
export declare function bindCodeModeHostEligibility(gate?: (session?: ToolModeSessionRef) => boolean): void;
export declare function isCodeModeHostEligible(session?: ToolModeSessionRef): boolean;
export declare function isToolModeEnabled(session?: ToolModeSessionRef): boolean;
export declare function isCodeModeFamilyEnabled(session?: ToolModeSessionRef): boolean;
export declare function isModelCodeModeSupported(modelToolMode: unknown): boolean;
export declare function availableToolModes(session?: ToolModeSessionRef, modelToolMode?: LanguageModel['toolMode']): readonly ToolMode[];
export interface ToolModeConfig {
    mode: ToolMode;
    modelToolMode?: LanguageModel['toolMode'];
}
interface ToolModeInput {
    sessionMode?: ToolMode;
    source?: ToolModeSource;
    modelToolMode?: LanguageModel['toolMode'];
    hostEligible: boolean;
    toolModeEnabled: boolean;
    env?: string;
}
/** 用户和指派决定候选模式；模型支持度与总闸共同约束 PTC/极简，不影响创造模式。 */
export declare function resolveToolModeDecision(input: ToolModeInput): {
    candidate: "minimal" | "cli" | "ptc" | "create";
    mode: "minimal" | "cli" | "ptc" | "create";
    reason: string;
};
export declare function resolveToolMode(input: ToolModeInput): ToolMode;
export declare function toolModeDecisionOf(session?: ToolModeSessionRef, modelToolMode?: LanguageModel['toolMode']): {
    candidate: "minimal" | "cli" | "ptc" | "create";
    mode: "minimal" | "cli" | "ptc" | "create";
    reason: string;
};
export declare function effectiveToolModeOf(session?: ToolModeSessionRef, modelToolMode?: LanguageModel['toolMode']): ToolMode;
/** 读取持久选择，不把缺省标准模式当作用户显式选择。 */
export declare function toolModeOf(session?: ToolModeSessionRef): ToolMode;
export declare function writeToolModeToSession(session: ToolModeSessionRef, toolMode: ToolMode, source?: ToolModeSource): void;
/** 一轮内固定模式，审批恢复与异步工具调用不会读到后来写入的会话偏好。 */
export declare function withRunToolMode<T>(session: ToolModeSessionRef, mode: ToolMode, run: () => T): T;
export declare function currentRunToolMode(session?: ToolModeSessionRef): ToolMode;
export declare function mirrorToolModeOntoLiveSessions(stamped: ToolModeSessionRef & {
    id: string;
}, live: ReadonlyArray<(ToolModeSessionRef & {
    id: string;
}) | undefined>): void;
export declare function subscribeToolModeChange(listener: (sessionId: string, mode: ToolMode, source: ToolModeSource) => void): () => void;
export declare function notifyToolModeChange(sessionId: string, mode: ToolMode, source?: ToolModeSource): void;
export {};
