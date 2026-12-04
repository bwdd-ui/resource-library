import type { EventInput, EventResult, Origin } from '../../types';
export interface StateBottom {
    get(input: EventInput, origin: Origin): EventResult;
    set(input: EventInput, origin: Origin): EventResult;
}
export interface SeatStateBottomOptions {
    /** 本 seat 是否正在派发 `ui.render`（「drawing is pure」拒绝用）。 */
    readonly isRendering: () => boolean;
    /** 写成功之后（CC 随后让读过该值的绘制重绘）；参数是值的属主 plugin。 */
    readonly onChange?: (owner: string) => void;
    /** 地址 → 最后写出的版本；缺省本 bottom 自己一份。 */
    readonly versions?: Map<string, number>;
}
export declare function createSeatStateBottom(options: SeatStateBottomOptions): StateBottom;
export declare function createStateBottom(): StateBottom;
//# sourceMappingURL=state-bottom.d.ts.map