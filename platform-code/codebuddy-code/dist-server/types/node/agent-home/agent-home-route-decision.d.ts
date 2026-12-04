/**
 * DSH router decision surface for Agent Home.
 *
 * A trigger is stored once. A human message that a live ticket already owns
 * does not enter a new evaluation; the router may only stop that work.
 * accept / attach / ignore / stop each commit or refuse on their own.
 * accept is idempotent by trigger id and does not rewrite the original
 * title or acknowledgement. A handed-back trigger cannot be attached back
 * to the ticket that returned it, and a ticket a person stopped does not resume.
 */
import type { AgentHomeDirectoryFile } from './agent-home-directory';
import { type AgentHomePolicyChannel, type AgentHomePolicyFacts } from './agent-home-policy';
import type { AgentHomeRouteActor } from './agent-home-route-intent';
export declare const ROUTE_BATCH_MAX = 20;
export declare const ROUTE_NOTE_WORD_MAX = 30;
export declare const ROUTE_TITLE_MAX = 200;
export type AgentHomeRouteDecisionKind = 'accept' | 'attach' | 'ignore' | 'stop';
export type AgentHomeRouteDecisionCode = 'UNKNOWN_TRIGGER' | 'BATCH_LIMIT' | 'ROUTE_INPUT_INVALID' | 'ALREADY_DECIDED_IN_BATCH' | 'ALREADY_SETTLED' | 'OWNED_FOLLOWUP' | 'NOT_EXPLICIT_TARGET' | 'HANDED_BACK_HERE' | 'HANDED_BACK' | 'TICKET_STOPPED' | 'TICKET_NOT_FOUND' | 'MANDATE_REVOKED' | 'ACTOR_NOT_MEMBER' | 'LEAD_REQUIRED' | 'STALE_GENERATION' | 'RESULT_ACTOR_MISMATCH' | 'CHANNEL_NOT_ACTIVE' | 'CHANNEL_NOT_FOUND' | 'NOTE_TOO_LONG' | 'NOT_REACHED' | 'NOT_EXPLICIT' | 'EVAL_BUSY';
export interface AgentHomeRouteTrigger {
    id: string;
    human: boolean;
    channelId: string;
    text: string;
    /** Ticket ids the message itself names. Attach requires the target to be here. */
    pointsAt?: readonly string[];
    /** Tickets that receive the message as context only: no ownership, no resume. */
    contextTicketIds?: readonly string[];
    /** Human messages are explicit unless a source says otherwise. Bot messages are inferred. */
    strength?: 'explicit' | 'inferred';
    /**
     * Channel speech stores the event without taking the single eval slot.
     * A route intake leaves this unset and joins the one-at-a-time eval.
     */
    forDecision?: boolean;
    recordedAt?: number;
}
export interface AgentHomeRouteTicket {
    id: string;
    triggerId: string;
    channelId: string;
    title: string;
    acknowledgement: string;
    ended?: {
        by: 'human' | 'work';
        at: number;
    };
    mandateRevoked?: boolean;
    /** Written once at accept. Later accepts of the same trigger do not rewrite it. */
    mandate?: {
        strength: 'explicit' | 'inferred';
        policyVersion: string;
        scope: string;
        actorId: string;
        /** Rules that admitted an inferred accept. Later actions re-check them; they are not a capability. */
        rules?: string[];
        /** Channel generation at accept. A later action fails when the live generation has moved. */
        generation?: number;
    };
    /** Channel member who executes this ticket. Follow-up wakes go here, not to the whole room. */
    executorAgentId?: string;
    ownedTriggerIds: string[];
}
export interface AgentHomeRouteHandback {
    ticketId: string;
    reason: string;
    at: number;
}
export interface AgentHomeRouteDisposition {
    fanout: string[];
    context: string[];
    handbacks: AgentHomeRouteHandback[];
    decisionIds: string[];
    evaluating: boolean;
    /** Waiting behind the one open eval on this channel. */
    queued?: boolean;
    requeued?: boolean;
}
export interface AgentHomeRouteRecord {
    id: string;
    triggerId: string;
    kind: AgentHomeRouteDecisionKind;
    ticketId?: string;
    title?: string;
    acknowledgement?: string;
    reason: string;
    at: number;
}
export interface AgentHomeRouteLedger {
    version: 1;
    triggers: Record<string, {
        id: string;
        human: boolean;
        channelId: string;
        text: string;
        pointsAt: string[];
        strength: 'explicit' | 'inferred';
        recordedAt: number;
    }>;
    tickets: Record<string, AgentHomeRouteTicket>;
    dispositions: Record<string, AgentHomeRouteDisposition>;
    decisions: Record<string, AgentHomeRouteRecord>;
    acceptedByTrigger: Record<string, string>;
    /** Inferred accepts are recorded only in auto, and only when rules matched. */
    acceptMode?: 'off' | 'observe' | 'auto';
    policyVersion?: string;
}
export interface AgentHomeRouteItem {
    triggerId: string;
    kind: AgentHomeRouteDecisionKind;
    ticketId?: string;
    title?: string;
    acknowledgement?: string;
    note?: string;
    reason?: string;
    /** The caller asserts the message explicitly points at ticketId. The ledger still requires pointsAt. */
    explicitTarget?: boolean;
    /** Rules an inferred assessment matched. Required to accept an inferred trigger in auto mode. */
    rules?: readonly string[];
    executorAgentId?: string;
    actorId?: string;
}
export type AgentHomeRoutedItem = {
    ok: true;
    triggerId: string;
    kind: AgentHomeRouteDecisionKind;
    decision: AgentHomeRouteDecisionKind;
    ticketId?: string;
    title?: string;
    acknowledgement?: string;
    reason: string;
    idempotent?: boolean;
    /** True only after this result is the committed authorization to deliver work. */
    deliver: boolean;
    /** Set when the ledger committed but the channel task could not be created. */
    deliveryError?: string;
} | {
    ok: false;
    triggerId: string;
    kind: AgentHomeRouteDecisionKind;
    error: AgentHomeRouteDecisionCode;
    deliver: false;
};
export interface AgentHomeRouteBatch {
    ledger: AgentHomeRouteLedger;
    results: AgentHomeRoutedItem[];
    /** Set when the batch itself is refused and no decision was applied. */
    batchError?: 'BATCH_LIMIT' | 'ROUTE_INPUT_INVALID';
}
export declare function emptyAgentHomeRouteLedger(): AgentHomeRouteLedger;
/** CJK characters count as one word each. A Latin or number run counts as one word. */
export declare function routingNoteWords(text: string): number;
export declare function receiveRouteTrigger(ledger: AgentHomeRouteLedger, trigger: AgentHomeRouteTrigger, now?: number): {
    ledger: AgentHomeRouteLedger;
    status: 'stored' | 'duplicate' | 'filtered';
};
export declare function handBackRouteTrigger(ledger: AgentHomeRouteLedger, input: {
    ticketId: string;
    triggerId: string;
    reason: string;
}, now?: number): {
    ledger: AgentHomeRouteLedger;
    result: AgentHomeRoutedItem | {
        ok: true;
        queued: boolean;
    };
};
/** Live facts for a later route action. A stored policyVersion is not enough. */
export interface AgentHomeRoutePolicy {
    actor?: AgentHomeRouteActor;
    acceptMode?: AgentHomePolicyFacts['acceptMode'];
    /** `undefined` keeps the admitted rules. An empty list means they were cleared. */
    rules?: readonly string[];
    channel?: AgentHomePolicyChannel;
    /** When set, each decision re-reads this channel instead of a cached snapshot. */
    directory?: AgentHomeDirectoryFile;
    expectedGeneration?: number;
}
export declare function routeAgentHomeDecisions(ledger: AgentHomeRouteLedger, items: readonly AgentHomeRouteItem[], now?: number, policy?: AgentHomeRoutePolicy): AgentHomeRouteBatch;
export declare function followupOwners(ledger: AgentHomeRouteLedger, triggerId: string): string[];
export declare const ROUTE_IDLE_TRIGGER_KEEP = 200;
/**
 * Drop old channel-speech rows that never entered a decision, a ticket, or a
 * hand-back. The ledger is rewritten on the directory lock; keeping every
 * chat line makes that rewrite grow without a bound.
 */
export declare function compactRouteLedger(ledger: AgentHomeRouteLedger, keep?: number): AgentHomeRouteLedger;
