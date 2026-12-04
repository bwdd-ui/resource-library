import type { AgentInputItem } from '../../../cbc-shared/node/index.js';
import type { SessionContinuationOptions } from './continuation-dispatch';
import type { Session, SessionManager } from './session-protocol';
export interface ContinuationDelivery {
    readonly input: AgentInputItem[];
    /** Call only after the input has reached the session's durable history. */
    commit(): Promise<void>;
    /** An interrupted activation did not consume this delivery. */
    release(): void;
}
/**
 * Session-owned agent input, independent of the foreground steer buffer.
 * The resident owner retains this object across unload/resume. A turn may claim
 * input at a model boundary or at idle wake-up; only history insertion consumes it.
 * It never keeps a final answer alive and never knows about team product policy.
 */
export declare class SessionContinuationMailbox {
    private readonly deliveries;
    private paused;
    /** Accepted input this owner retains, including input a Stop holds. */
    get hasWork(): boolean;
    /** Input that still needs an execution; while a Stop holds the mailbox, only claimed input does. */
    get hasPendingWork(): boolean;
    admit(input: AgentInputItem[], options?: SessionContinuationOptions): void;
    /**
     * A user Stop holds accepted and later input: it starts no turn and joins no model
     * step until the next explicit human turn resumes the mailbox, then runs after that turn.
     */
    pause(): void;
    resume(): void;
    hasDeliverable(session: Session): boolean;
    claim(session: Session, boundary?: 'model' | 'idle'): ContinuationDelivery | undefined;
    private deliverable;
}
/** Product-owned producers can still be preparing results after a child ends. */
export declare function registerSessionContinuationWork(session: Session, hasWork: () => boolean): () => void;
export declare function hasSessionContinuationWork(session: Session | undefined): boolean;
/** Bind a residency to its owner's mailbox; closing a residency does not erase mail. */
export declare function bindSessionContinuationMailbox(session: Session, mailbox: SessionContinuationMailbox): void;
/** Claim mail at the K1 pre-turn boundary; history is written when the SDK commits it. */
export declare function takeSessionContinuationInput(session: Session, manager: SessionManager): Promise<AgentInputItem[]>;
//# sourceMappingURL=continuation-mailbox.d.ts.map