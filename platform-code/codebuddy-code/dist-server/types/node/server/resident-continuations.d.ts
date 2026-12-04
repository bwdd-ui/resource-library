import { type Session, type SessionContinuationMailbox } from '../../vendor/cbc-core/node/index.js';
import type { AgentInputItem } from '../../vendor/cbc-shared/node/index.js';
/**
 * One wake-up ticket per residency. The payload remains in the session mailbox,
 * so an active model step may consume it before this FIFO ticket starts. Queue
 * shutdown only discards the wake-up, never the accepted input. Returns the
 * wake-up for the owner that resumes input a Stop held.
 */
export declare function bindResidentContinuations(options: {
    session: Session;
    mailbox: SessionContinuationMailbox;
    isCurrent: () => boolean;
    enqueue: (execute: () => Promise<void>) => Promise<void>;
    execute: (input: AgentInputItem[]) => Promise<unknown>;
    observe: (promise: Promise<unknown>) => void;
    onError: (error: unknown) => void;
}): () => void;
