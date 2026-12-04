export interface RealmFrames {
    /** 记下测试 bundle 的脚本名、代码与输入文件（`bundle.inputs`，顺序即工厂顺序）。 */
    addBundle(script: string, code: string, inputs: readonly string[]): void;
    /** `kit.run()` 的结果文本：改写各 failure 末尾的 realm 帧；不是预期的形状时原样返回。 */
    rewrite(text: unknown): unknown;
}
export declare function createRealmFrames(): RealmFrames;
//# sourceMappingURL=realm-frames.d.ts.map