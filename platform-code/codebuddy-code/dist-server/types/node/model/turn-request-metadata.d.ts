import { type Session, type TurnModelRequestMetadata } from '../../vendor/cbc-core/node/index.js';
/** Apply the existing deploy-owned prefix policy before a turn captures the payload. */
export declare function resolveTurnModelRequestMetadata(meta: Record<string, unknown> | null | undefined, prefixEnvValue?: string): TurnModelRequestMetadata;
/** Read the executing owner, never the latest turn published on a mutable Session. */
export declare function currentModelRequestMetadata(session: Session): TurnModelRequestMetadata;
/** Autonomous notifications start a new turn and must not replay a human prompt's payload. */
export declare function withoutTurnModelRequestMetadata(meta?: Record<string, unknown> | null): Record<string, unknown>;
