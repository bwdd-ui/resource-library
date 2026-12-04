import type { EventInput, EventResult } from '../../types';
/**
 * @param finalInput 链底收到的入参。
 * @param raised 引擎发起时的原始入参（`SeatRegistry.raisedAppend(uuid)`）；找不到时按 `finalInput` 判定。
 * @param warn 写进 told 的 warning 出口。
 */
export declare function sessionAppendFloor(finalInput: EventInput, raised: EventInput | undefined, warn: (text: string) => void): EventResult;
//# sourceMappingURL=session-append-floor.d.ts.map