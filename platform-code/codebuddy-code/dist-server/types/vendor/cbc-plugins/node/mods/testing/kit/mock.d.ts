/** `mock.clock(on, { now })` 返回的时钟（hold 模型：`clock.sleep/after/every` 的 hook 挂起到时钟走到）。 */
export interface KitMockClock {
    now(): number;
    advance(ms: unknown): Promise<void>;
    set(ms: unknown): Promise<void>;
    settle(): Promise<void>;
    sleep(ms: unknown): Promise<void>;
}
/** `mock.session(on)`。 */
export interface KitMockSession {
    appended(): readonly unknown[];
}
export interface KitMock {
    readonly clock: (on: unknown, options?: unknown) => KitMockClock;
    readonly store: (on: unknown, entries?: unknown) => void;
    readonly env: (on: unknown, variables: unknown) => void;
    readonly session: (on: unknown) => KitMockSession;
}
/** 造 `mock`（每个 realm 一份，冻结）。 */
export declare function createMock(): KitMock;
//# sourceMappingURL=mock.d.ts.map