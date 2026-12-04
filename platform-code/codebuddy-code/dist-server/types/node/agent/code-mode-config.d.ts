export declare const CODE_MODE_META_KEY = "codebuddy.ai/codeMode";
export declare const CODE_MODE_CONFIG_OPTION_ID = "codeMode";
export declare const CODE_MODE_CONFIG_CATEGORY = "_codebuddy.ai/codeMode";
export declare const CODE_MODE_NEW_SESSION_META_KEY = "codebuddy.ai/codeMode";
export declare const CODE_MODE_VALUES: readonly ["off", "all"];
export type CodeModeValue = (typeof CODE_MODE_VALUES)[number];
interface SessionMetaRef {
    meta?: Record<string, unknown>;
    agentName?: string;
}
export declare function isCodeModeValue(value: unknown): value is CodeModeValue;
/** 两态旧协议只映射同一工具模式，不再改角色身份或作为宿主门控豁免。 */
export declare function codeModeMarkerOf(session?: SessionMetaRef): 'all' | undefined;
export declare function codeModeValueOf(session?: SessionMetaRef): CodeModeValue;
export declare function writeCodeModeToSession(session: SessionMetaRef, value: CodeModeValue): void;
export declare function mirrorCodeModeOntoLiveSessions(stamped: SessionMetaRef & {
    id: string;
}, live: ReadonlyArray<(SessionMetaRef & {
    id: string;
}) | undefined>): void;
/** 仅旧请求/存储边界消费，已经有新模式时不覆盖。 */
export declare function normalizeLegacyCodeMode(session: SessionMetaRef): boolean;
export {};
