export { MOD_EXTERNALS } from './mod-compiler-graph';
/** Compiler identity is available without initializing jiti/Babel on cache hits. */
export declare function modCompilerVersion(): string;
export interface ModBundle {
    code: string;
    inputs: string[];
    inputHashes?: Readonly<Record<string, string>>;
}
export interface ModCompilerFileSystem {
    readText(path: string): Promise<string>;
    /** Native readers supply canonical paths for module metadata; mounts keep their own path identities. */
    realPath?(path: string): Promise<string>;
    resolve(specifier: string, importer?: string): Promise<string>;
}
/** The classic JSX factory module embedded in a graph: its ESM source and the names it exports. */
export interface JsxShim {
    readonly source: string;
    readonly bindings: readonly string[];
}
export interface ModCompileOptions {
    target?: 'host' | 'browser';
    externals?: readonly string[];
    literalImportsOnly?: boolean;
    /**
     * Replaces the JSX bindings a host-target graph declares (`JSX_SHIM_SOURCE`, whose `h` / `Fragment` are its own).
     * A graph that runs in a realm with the hooks environment leaves `h` / `Fragment` to the realm's globals
     * (`REALM_JSX_SHIM`; plugin test files declare none, `TEST_JSX_SHIM`), so JSX reads them when it runs.
     */
    jsxShim?: JsxShim;
    /** Locates the on-disk transform cache, as `env` does for `./bundle-cache.ts` (`CODEBUDDY_CONFIG_DIR`); defaults to `process.env`. */
    env?: NodeJS.ProcessEnv;
    /**
     * Lets a module of the graph await at its top level, as an ES module does (plugin test files and hooks modules;
     * Node compiler only). When one does, the graph evaluates in ES order: a module's imports first, in import
     * order, and its body only once those that await have finished; a body whose last such import finishes runs in
     * that same job. The graph's `module.evaluation` then settles in the job where the entry finishes, and rejects
     * with the first failure on its path; an import that fails after the synchronous pass also leaves its rejection
     * unhandled, as Bun does. A graph where nothing awaits at its top level loads as before and sets no `evaluation`.
     * `'entry'` allows it in the entry alone (hooks modules: CC links only the entry as an async module); another
     * module of the graph that awaits at its top level stays a plain factory, which fails to parse when the graph runs.
     */
    topLevelAwait?: boolean | 'entry';
    /**
     * Checks the graph's links once it is read, as linking an ES module does (Node compiler only): every name a
     * module imports or re-exports must be exported by the module it names, else the compile rejects with a
     * `SyntaxError` carrying CC's text (`./module-links.ts`). `externals` gives the export names of the externals
     * to check against (`claude-code`); an import from any other external is not checked.
     */
    checkLinks?: {
        readonly externals: Readonly<Record<string, readonly string[]>>;
    };
}
/** Resolution only, never jiti.import/evalModule: package build cannot execute author code. */
export declare function createModDependencyResolver(entry: string, target: 'host' | 'browser'): Promise<(specifier: string, importer: string) => string>;
/**
 * Jiti anchor for mounted compilation. It only seeds jiti's internal `pathToFileURL`; mounted
 * files are read and resolved through `files`. It must NOT derive from `process.cwd()`: on
 * Windows a WebDAV/UNC cwd (`\\\\192.168.1.1@8080\\DavWWWRoot`) makes Node's native
 * `pathToFileURL` abort the whole process (node_url.cc `set_hostname` assertion, exit 134).
 */
export declare function mountedCompilerAnchor(): string;
/**
 * Compile only: execution remains in the caller's hardened realm or explicit host channel.
 * jiti 2.7's import/evalModule APIs evaluate in the host (vm.runInThisContext), so
 * they cannot implement isolated mods. Its public transform/resolve APIs supply
 * the compiler and resolver; the small CJS graph below owns realm-local execution.
 */
export declare function bundleMod(entry: string, files?: ModCompilerFileSystem, options?: ModCompileOptions): Promise<ModBundle>;
/** Host execution uses the same compiled graph, with require anchored to the mod. */
export declare function asHostModule(code: string, entry: string): string;
//# sourceMappingURL=mod-compiler.d.ts.map