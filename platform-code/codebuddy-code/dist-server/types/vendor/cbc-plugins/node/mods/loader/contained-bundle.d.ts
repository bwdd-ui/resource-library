import { type PlatformPath } from 'node:path';
import { type ModBundle } from './mod-compiler';
/** Path operations the contained resolver needs; a mounted filesystem may supply win32 or posix semantics. */
export type ContainedPaths = Pick<PlatformPath, 'resolve' | 'relative' | 'dirname' | 'join' | 'isAbsolute'>;
export interface ContainedSourceFileSystem {
    readText(path: string): Promise<string>;
    /** Canonical native filename used by import.meta; virtual mounts retain their own paths. */
    realPath?(path: string): Promise<string>;
    paths: ContainedPaths;
}
/** True when a `paths.relative(root, target)` result leaves the root. */
export declare function isOutsideRelative(paths: Pick<PlatformPath, 'isAbsolute'>, relativePath: string): boolean;
/** Host cache bookkeeping at the package root; excluded from the source hash, so never executable. */
export declare const MOD_SOURCE_RUNTIME_ENTRIES: readonly ['.in_use', '.orphaned_at', '.codebuddy-directory-source.json'];
/**
 * True when a root-relative path lies in a subtree the source fingerprint does not hash:
 * `node_modules` or `.git` at any depth, or a runtime bookkeeping entry at the root.
 * Code there would run without being covered by the content identity, so it is not importable.
 */
export declare function isUnhashedRelative(relativePath: string): boolean;
/** Throws if `path` leaves `root` or enters an unhashed subtree (lexical check; use with a mount's `paths`). */
export declare function assertContainedEntry(paths: Pick<PlatformPath, 'isAbsolute'>, _root: string, path: string, relativePath: string): void;
/** Lexical containment for native paths. */
export declare function isInsideRoot(root: string, path: string): boolean;
/** Native reader: follows symlinks, but refuses any file whose realpath leaves the root or enters an unhashed subtree. */
export declare function createContainedReader(root: string): (path: string) => Promise<string>;
/** True when every recorded compiler input still resolves inside the root; guards compiled-graph cache hits. */
export declare function inputsStayInRoot(root: string, inputs: readonly string[]): Promise<boolean>;
/**
 * Compile an entry reading and resolving only through `fs`: relative/absolute specifiers must stay
 * under `root`; node builtins and bare packages are rejected; the only non-file imports are the
 * cbc-jsx shim and the `claude-code` runtime (`MOD_RUNTIME_MODULES`). As in CC, a hooks module that imports
 * `claude-code/testing` is refused like any other bare specifier: that module exists for test files only.
 * Nothing here evaluates author code.
 * `env` locates the compiler's transform cache (`ModCompileOptions.env`). As in CC, the graph is linked like ES
 * modules once it is read: an imported or re-exported name the module it names does not export (a type imported
 * without `type`, a name `claude-code` does not have) rejects with CC's `SyntaxError` (`ModCompileOptions.checkLinks`);
 * `checkLinks: false` leaves that to a later compile of the same graph.
 * The graph runs in a realm with the hooks environment, so its JSX and bare `h` / `Fragment` read that realm's
 * globals, and it declares no element names: a tag comes from `$.ui.resolve(e)` or the module (`REALM_JSX_SHIM`). As in CC, the entry may await at its top level: the compiled code then sets
 * `module.evaluation`, which settles once the entry has finished (`ModCompileOptions.topLevelAwait`, `'entry'`);
 * an entry with no top-level `await` compiles as before, and a file the entry imports may not await at its top level.
 */
export declare function bundleContainedMod(fs: ContainedSourceFileSystem, entry: string, root: string, env?: NodeJS.ProcessEnv, { checkLinks }?: {
    readonly checkLinks?: boolean;
}): Promise<ModBundle>;
/** Native filesystem view of a package root, for `bundleContainedMod`. */
export declare function nativeContainedFileSystem(root: string): ContainedSourceFileSystem;
//# sourceMappingURL=contained-bundle.d.ts.map