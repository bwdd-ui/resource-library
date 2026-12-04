import type { SessionGoalState, SessionGoalUpdate } from '@genie/cbc-goal';
import type { QueryOptions, ReadSessionOptions } from './types';
export type { SessionGoalState, SessionGoalUpdate } from '@genie/cbc-goal';
/** A read never activates a session or starts a turn. */
export declare function readSessionGoal(sessionId: string, options?: ReadSessionOptions): Promise<SessionGoalState | null>;
/** Save first; the Harness applies run effects after its public response commits. */
export declare function updateSessionGoal(sessionId: string, update: SessionGoalUpdate | null, options: QueryOptions): Promise<{
    goal: SessionGoalState | null;
    changed: boolean;
}>;
export declare function applySessionGoal(sessionId: string, expected: Pick<SessionGoalState, 'id' | 'updatedAt'>, options: QueryOptions): Promise<void>;
