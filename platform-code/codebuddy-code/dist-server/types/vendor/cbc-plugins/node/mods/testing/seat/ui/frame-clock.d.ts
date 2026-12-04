export declare const FRAME_MIN_MS = 16;
export declare const MAX_TICKS_PER_ADVANCE = 10000;
export interface FrameClock {
    every(ms: number, fn: () => void): () => void;
    advance(ms: number): Promise<void>;
    dispose(): void;
}
export declare function createFrameClock(): FrameClock;
//# sourceMappingURL=frame-clock.d.ts.map