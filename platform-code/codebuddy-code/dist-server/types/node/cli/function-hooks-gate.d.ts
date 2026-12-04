export type FunctionHooksVerdict = {
    readonly allowed: true;
} | {
    readonly allowed: false;
    readonly reason: 'library-runtime';
} | {
    readonly allowed: false;
    readonly reason: 'env-off';
    readonly name: string;
    readonly value: string;
} | {
    readonly allowed: false;
    readonly reason: 'host-veto';
    readonly host: string;
};
/** `CODEBUDDY_HOST` 未设或为 `web-ui` / `cli`，且是完整构建、非 library runtime（= `isModAuthoringHostAllowed`）。 */
export declare function isModHostAllowed(env?: NodeJS.ProcessEnv): boolean;
export declare function functionHooksVerdict(env?: NodeJS.ProcessEnv): FunctionHooksVerdict;
/** 拒绝文本（按 CC 的语气，文本是本产品的）；`allowed` 时 undefined。 */
export declare function functionHooksRefusalText(verdict: FunctionHooksVerdict): string | undefined;
