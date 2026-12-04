import type { KitHelperSpec } from '../kit-host-contract';
/** 认得的写法返回模块文本（同 CC，一律改写成 `export [async ]function register(...) {...}`），否则 `undefined`。 */
export declare function registerModuleText(source: string): string | undefined;
/** 把函数源码改写成一个 ES 模块文本（同 CC）；认不出的写法抛错。 */
export declare function registerSourceAsModule(source: string): string;
/** 在 `dir` 下落一个 inline plugin，返回它的根目录（绝对路径）。 */
export declare function materializeInlinePlugin(dir: string, helper: KitHelperSpec): Promise<string>;
/** 同上，模块文本已由 {@link registerSourceAsModule} 得出（`validateSeatSpec` 校验时已转好）。 */
export declare function writeInlinePlugin(dir: string, name: string, moduleText: string): Promise<string>;
//# sourceMappingURL=inline-plugins.d.ts.map