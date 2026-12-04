import { type Realm } from '../../../../cbc-worker/node/guest/index.js';
/** 装好环境后交给宿主的东西（realm 的值；不是全局，plugin 代码拿不到）。 */
export interface HooksEnvironment {
    /** 造一个 realm 的 `AbortSignal` 与中止它的函数（与 `new AbortController()` 同一套实现）。 */
    makeSignal(): {
        readonly signal: object;
        abort(reason: unknown): void;
    };
}
/** 在 `realm` 里装上 plugin 环境的全局（见文件头）；每个 realm 调一次，先于任何 plugin 代码。 */
export declare function installHooksEnvironment(realm: Realm): HooksEnvironment;
//# sourceMappingURL=hooks-environment.d.ts.map