import type { CoreAnswers, CoreHandler } from '../../engine/hooks-registry';
import type { EventInput } from '../../types';
import type { StateBottom } from './state-bottom';
export interface TestCoreContext {
    readonly state: StateBottom;
    /** `session.append` 的原始（未被 hook 改写的）入参，按 uuid；见 `SeatRegistry.raisedAppend`。 */
    readonly raisedAppend: (uuid: string) => EventInput | undefined;
    /**
     * `ui.invalidate` 到达 core 时调用。入参是该 op 的入参，另带 `origin`（发起的 plugin，
     * `{ plugin, tier }`），seat 据此只把那个 plugin 的绘制标脏。
     */
    readonly invalidate: (input: EventInput) => void;
    /** `session.append` 还原说明等 warning 的出口（进 told）；缺省丢弃。 */
    readonly warn?: (text: string) => void;
}
/** 文本同 CC：`no implementation for ${event}`；plugin 的 `$` 原样转交，不加 `${plugin}: `。 */
export declare function noImplementation(event: string): Error;
export declare function createTestCore(context: TestCoreContext): CoreHandler & {
    readonly answers: CoreAnswers;
};
//# sourceMappingURL=test-core.d.ts.map