/**
 * 从宿主进 realm：`body` 在不带宿主 store 的作用域里跑，带一个新号，号记下此刻的宿主上下文。
 * 已经在 realm 的作用域里（realm 调宿主、宿主又同步调回 realm 之外的情形）时直接跑。
 */
export declare function enterRealm<T>(body: () => T): T;
/** realm 调回宿主：回到这次进 realm 时记下的宿主上下文跑 `body`；不在 realm 的作用域里时原地跑。 */
export declare function inHostContext<T>(body: () => T): T;
/**
 * 一个在宿主上下文里建的 realm Promise（如 `Realm.adopt` 造的）交给 realm 代码之前：去掉它身上值为对象或函数的
 * symbol 成员（宿主的 store），数字的 async id 留着。realm 代码对它 `then` / `await` 时新建的 Promise 带的是 realm 的作用域，
 * 后续在哪个上下文里跑由那些 Promise 决定，不受影响。
 */
export declare function withoutHostStores(promise: object): void;
//# sourceMappingURL=realm-context.d.ts.map