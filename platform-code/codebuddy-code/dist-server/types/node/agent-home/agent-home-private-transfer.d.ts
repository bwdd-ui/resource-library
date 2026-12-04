import type { Session } from '../../vendor/cbc-core/node/index.js';
export declare function agentHomePrivateDataMeta(session: {
    meta?: Record<string, unknown>;
} | undefined): {
    privateData?: true;
};
/** Keep private content out of the receiving model until its sticky lock is durable. */
export declare function persistAgentHomePrivateData(session: Session, privateData: unknown, save: (session: Session) => Promise<unknown>): Promise<void>;
