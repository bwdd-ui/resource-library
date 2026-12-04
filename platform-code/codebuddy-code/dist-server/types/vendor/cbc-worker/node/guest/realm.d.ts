import { type Context } from 'node:vm';
export interface RealmOptions {
    /** `vm.createContext` name, visible in inspector and stack traces. */
    name: string;
    /** Globals the realm starts with: functions, plain objects (converted deeply, see `define`) and primitives. */
    endowments?: Record<string, unknown>;
}
export interface RunOptions {
    filename?: string;
    /** Synchronous execution budget; see `vm.Script.runInContext`. */
    timeout?: number;
}
export interface Realm {
    readonly context: Context;
    /** The contextified global object; assign to it to define globals (prefer `define`). */
    readonly sandbox: Record<string, unknown>;
    /** Host value → realm value, rebuilt from JSON by the realm's own JSON.parse. Primitives pass through. */
    intoRealm(value: unknown): any;
    /** Realm value → host value, extracted by the realm's own JSON.stringify. */
    fromRealm(value: unknown): unknown;
    /** A realm Promise that settles with `intoRealm(value)` (or the raw value when `convert` is false) or a realm Error. */
    adopt(hostPromise: Promise<unknown>, convert?: boolean): Promise<any>;
    /** A realm Error carrying the host error's name and message. */
    makeError(error: unknown): Error;
    /** `Object.create(null)` made by the realm. */
    nullObject(): Record<string, unknown>;
    /** Compiles and runs `code` in the realm. */
    run(code: string, options?: RunOptions): unknown;
    /**
     * Defines a global. Host functions become realm functions over them (see {@link Realm.callable}),
     * host plain objects become realm null-prototype objects whose members are converted the same way,
     * realm values and primitives stay, other host objects are refused.
     */
    define(name: string, value: unknown): void;
    /**
     * A function made inside the realm that calls `fn` with the realm arguments (read into a host
     * array) and an undefined `this`: anonymous, `length` 0 unless given, not constructible, a null
     * [[Prototype]] unless `withPrototype`. What `fn` returns comes back unchanged; what it throws is
     * thrown in the realm, a host error as a realm error with the same name and message. `fn` itself
     * stays out of reach of realm code.
     */
    callable(fn: (...args: any[]) => unknown, options?: CallableOptions): (...args: unknown[]) => unknown;
}
export interface CallableOptions {
    /** The realm function's `length`. */
    length?: number;
    /** Keep the realm's Function.prototype as its [[Prototype]] (`call`, `apply`, `bind` available). */
    withPrototype?: boolean;
}
/**
 * Cuts every host prototype chain a function carries into a realm: its own [[Prototype]], the
 * [[Prototype]] of its `prototype` object (function declarations, classes) and the function
 * members of that object (class methods and accessors). [[Call]] and [[Construct]] still work.
 * Generator functions are refused (they return host iterators). A bound function is replaced
 * by a plain wrapper: its [[Construct]] would build instances on the target's host `prototype`.
 */
export declare function harden<T>(fn: T): T;
/**
 * A null-prototype copy of `obj`: functions hardened, nested plain objects copied the same way,
 * primitives and realm values kept. Any other host object is refused, its chain is the host's.
 */
export declare function hardenObject(obj: Record<string, unknown>, path?: string): Record<string, unknown>;
export declare function createHardenedContext(options: RealmOptions): Realm;
//# sourceMappingURL=realm.d.ts.map