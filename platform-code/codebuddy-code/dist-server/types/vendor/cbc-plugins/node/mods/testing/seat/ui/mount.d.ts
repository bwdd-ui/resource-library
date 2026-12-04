import type { KitMountedAct } from '../../kit-host-contract';
import type { DrawnTree } from './element-lookup';
import type { SeatMount, SeatUiContext } from './seat-ui';
import type { TestSurface } from './surfaces';
export interface MountTarget {
    readonly plugin: string;
    readonly surface: TestSurface;
    readonly component: string;
    readonly props: Readonly<Record<string, unknown>>;
    readonly requestId: string;
    readonly viewport?: {
        readonly columns: number;
        readonly rows: number;
        readonly isFullscreen?: boolean;
    };
}
/** `$.ui.mount()` 的宿主校验（标签 `$.ui.mount()`）。 */
export declare function validateMountTarget(target: unknown, mountIndex: number): MountTarget;
/** Client 离开 loading 的上限（同 CC）。 */
export declare const CLIENT_DRAW_TIMEOUT_MS = 2000;
export interface MountedDrawing extends SeatMount {
    readonly target: MountTarget;
    isStale(): boolean;
    markStale(): void;
    /** 重绘（stale 时）。 */
    refresh(): Promise<void>;
    release(): Promise<void>;
}
/** seat 侧额外读的：这次挂载当前画出的树（供引擎层 `$.ui.press` 查找）。 */
export interface HostedMount extends MountedDrawing {
    /** 当前画出的树；被拒或已卸载时 undefined。 */
    hosted(): DrawnTree | undefined;
    isUnmounted(): boolean;
    /** 画第一帧；被拒时以拒绝文本报错。 */
    raise(): Promise<void>;
}
/** CC 的重复挂载判定：同一 `(surface, component, requestId)` 还挂着。 */
export declare function assertNotMounted(live: Iterable<{
    readonly target: MountTarget;
}>, target: MountTarget): void;
/** 一个挂载；`onDrawn` 在每次（重）画后告诉 seat 当前的树（被拒或卸载时为 undefined）。 */
export declare function createMount(context: SeatUiContext, id: number, first: MountTarget, hooks: {
    readonly onDrawn: (mount: HostedMount) => void;
    readonly rendering: <T>(work: () => Promise<T>) => Promise<T>;
}): HostedMount;
/**
 * 挂载并画第一帧（计数与重复判定在 `./seat-ui.ts`）：失败时卸下（还挂着的话），
 * 引擎错误加 `$.ui.mount: ` 前缀；画完时 seat 已关（或挂载已被放掉）报 the test ended。
 */
export declare function raiseMount(context: SeatUiContext, mount: HostedMount, isLive: () => boolean): Promise<void>;
export declare function mountDrawing(context: SeatUiContext, id: number, target: MountTarget): Promise<MountedDrawing>;
/** mounted 动作的参数校验（标签 `a mounted drawing`）。 */
export declare function validateMountedArgs(act: KitMountedAct, args: unknown): unknown;
//# sourceMappingURL=mount.d.ts.map