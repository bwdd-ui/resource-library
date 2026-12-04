import type { EventInput, EventResult } from '../../types';
/** CC 2.1.316 的经典事件名，顺序即 kit 事件表里 `classic` 的顺序。 */
export declare const CLASSIC_TEST_EVENTS: readonly string[];
/** 经典 hook 入参的信封：`hook_event_name` 恒为调用的事件，其余三项测试可覆盖。 */
export declare function stampClassicInput(name: string, input: unknown): EventInput;
/** 把测试给的经典 hook 入参补成引擎形状（`hook_event_name` 等由事件名推出）；未知事件抛 CC 文本。 */
export declare function classicInputOf(event: string, input: unknown): EventInput;
export declare function raiseClassic(dispatch: (event: string, input: EventInput) => Promise<EventResult>, event: string, input: unknown): Promise<EventResult>;
//# sourceMappingURL=classic.d.ts.map