import type { Session } from '../../vendor/cbc-core/node/index.js';
/** Reuse the permission phase's identity and input once; JSON cannot forge this binding. */
export declare function modMcpCallContext(session: Session, callId: string): Record<symbol, object>;
export declare function readModMcpCallId(meta: object | null | undefined, session: Session | undefined): string | undefined;
