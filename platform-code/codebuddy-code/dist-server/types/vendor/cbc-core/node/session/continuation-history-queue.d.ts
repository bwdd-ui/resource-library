import type { AgentInputItem } from '../../../cbc-shared/node/index.js';
import type { Session } from './session-protocol';
/**
 * Deferred visible-history writes for K1 staged input (#105631).
 *
 * The pre-turn boundary runs before the previous step's stream events are consumed, and `addHistory`
 * takes its lock slot at call time, so writing there would land the input before the preceding tool
 * result. The consumer writes when the SDK commits the `RunInputItem`. The SDK clones staged items,
 * hence matching by a `providerData` occurrence id (`__codebuddy*` keys never reach the wire).
 * On abort / early end, the safety net still writes steer and releases mail, so neither is lost.
 */
export declare const CONTINUATION_INPUT_ID_KEY = "__codebuddyContinuationId";
export declare function stampContinuationInput(items: AgentInputItem[], id: string): void;
export declare function getContinuationInputId(rawItem: unknown): string | undefined;
export declare function registerContinuationWrite(session: Session, id: string, write: () => Promise<void>, release?: () => void): void;
export declare function flushContinuationWriteFor(session: Session, id: string): Promise<boolean>;
/** Safety net for occurrences the consumer never saw (abort / early end / not committed). */
export declare function flushPendingContinuationWrites(session: Session): Promise<void>;
//# sourceMappingURL=continuation-history-queue.d.ts.map