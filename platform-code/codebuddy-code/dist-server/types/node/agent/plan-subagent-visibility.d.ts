/**
 * Built-in Plan subagent as declared in cli-saas product.json.
 *
 * CBC keeps this type standing (`asTool: true`) so the model can spawn it
 * without entering plan mode. WorkBuddy does not: issue #164123 requires the
 * catalog to omit Plan unless the session is already in plan mode.
 */
export declare const BUILTIN_PLAN_SUBAGENT_NAME = "Plan";
export interface PlanSubagentOfferAgent {
    name?: string;
    tags?: readonly string[];
}
export interface PlanSubagentOfferSession {
    permissionModeSubject?: {
        value?: string;
    };
}
/**
 * Whether this agent type should appear in the Agent tool catalog (and be
 * spawnable by name) for the given session.
 *
 * Custom / plugin agents that reuse the name `Plan` stay offered — same
 * override precedence as {@link isBuiltinDisableableAgent}.
 */
export declare function isPlanSubagentOfferedForSession(agent: PlanSubagentOfferAgent, session?: PlanSubagentOfferSession): boolean;
/**
 * Session-view fingerprint fragment so switching into / out of plan mode
 * rebuilds the Agent tool description. Empty on CBC and on WorkBuddy sessions
 * that are not in plan mode (those keep the process catalog, which already
 * omits Plan).
 */
export declare function workbuddyPlanSubagentCatalogFingerprint(session: PlanSubagentOfferSession): string;
