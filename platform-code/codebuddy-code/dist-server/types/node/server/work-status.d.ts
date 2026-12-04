import type { SessionEventBacklog } from './types';
/** Read the existing execution owner's state without activating or queueing a run. */
export declare function hasSessionWork(sessionId: string): boolean;
/** Process-level projection for host idle maintenance; does not change any owner state. */
export declare function hasAgentWork(): boolean;
/** Event frames each session's subscriptions have not delivered yet, largest first; reading changes no delivery. */
export declare function sessionEventBacklog(): SessionEventBacklog[];
/** Detect work that started and finished between a host's idle samples. */
export declare function agentWorkRevision(): number;
