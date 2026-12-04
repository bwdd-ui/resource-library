import type { Session } from '../../vendor/cbc-core/node/index.js';
import type { ActiveGoal, GoalService } from '@genie/cbc-goal';
import type { GoalSnapshot } from './types';
/**
 * The goal service lives in the kernel container; the server only observes it. Loaded lazily:
 * a static value import of the goal package would pull it into the server bundle's cycle.
 */
export declare function resolveGoalService(): Promise<GoalService | undefined>;
export declare function goalSnapshotOf(goal: ActiveGoal, lastReason?: string): GoalSnapshot;
/** Idempotent per goal service instance: every state change reaches the session's subscribers. */
export declare function ensureGoalPublisher(): Promise<GoalService | undefined>;
/** Process exit: every running goal becomes paused and durable, so a later resume does not continue by itself. */
export declare function suspendGoalsForShutdown(): Promise<void>;
/** The goal as a session currently holds it, without touching history. */
export declare function residentGoal(service: GoalService, session: Session): GoalSnapshot | null;
