export interface AsymmetricProbe {
    /** 失败文本里的显示，如 `Any<Number>`、`StringContaining "x"`。 */
    readonly text: string;
    test(value: unknown): boolean;
}
/** `expect.any/anything/stringContaining/stringMatching/objectContaining/arrayContaining`。 */
export interface AsymmetricFactories {
    any(constructor: unknown): AsymmetricProbe;
    anything(): AsymmetricProbe;
    stringContaining(text: unknown): AsymmetricProbe;
    stringMatching(pattern: unknown): AsymmetricProbe;
    objectContaining(shape: unknown): AsymmetricProbe;
    arrayContaining(items: unknown): AsymmetricProbe;
}
/** 是否由本模块造出（登记判定，长得像的对象不算）。 */
export declare function isAsymmetric(value: unknown): value is AsymmetricProbe;
/** 六个工厂。 */
export declare function asymmetricFactories(): AsymmetricFactories;
//# sourceMappingURL=asymmetric.d.ts.map