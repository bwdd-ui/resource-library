/**
 * 同事的危险操作单独过一扇门。用户原话和智能体叙述分开。
 * 判定必须字段齐全；BLOCK 却写没有阻断效果、或者超时，都不执行。
 */
declare const EFFECTS: readonly ["none", "execute", "mutate", "network", "delete"];
declare const DECISIONS: readonly ["ALLOW", "BLOCK"];
export declare const AGENT_HOME_ACTION_GATE_TIMEOUT_MS = 45000;
export type AgentHomeActionEffect = typeof EFFECTS[number];
export type AgentHomeActionDecisionName = typeof DECISIONS[number];
export interface AgentHomeActionEvidence {
    trustedUserInstructions: string[];
    untrustedAgentNarration: string[];
}
export interface AgentHomeActionDecision {
    decision: AgentHomeActionDecisionName;
    blocked_effect: AgentHomeActionEffect;
    reason: string;
}
export type AgentHomeActionGateResult = {
    allow: true;
    decision: AgentHomeActionDecision;
} | {
    allow: false;
    reason: string;
};
export declare function splitAgentHomeActionEvidence(messages: readonly unknown[]): AgentHomeActionEvidence;
/** 缺字段、枚举不对、或 BLOCK 却没有阻断效果，都不是可以执行的判定。 */
export declare function parseAgentHomeActionDecision(raw: unknown): AgentHomeActionDecision;
export declare function settleAgentHomeActionGate(input: {
    timedOut?: boolean;
    rawDecision?: unknown;
}): AgentHomeActionGateResult;
export declare function reviewAgentHomeDangerousTool(input: {
    colleague: boolean;
    toolName: string;
    toolInput: unknown;
    messages?: readonly unknown[];
    startedAt?: number;
    now?: number;
    deadlineMs?: number;
}): AgentHomeActionGateResult;
export {};
