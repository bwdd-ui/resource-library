import type { ModBundle, ModCompileOptions, ModCompilerFileSystem } from './mod-compiler';
export declare const MOD_EXTERNALS: string[];
/** Normalize static template imports before jiti introduces a computed-import wrapper. */
export declare function staticTemplateImports(): {
    visitor: {
        Program(program: {
            traverse: (visitors: unknown) => void;
        }): void;
    };
};
/** Find literal imports after Babel has converted ESM to CJS, without executing source. */
export declare function importsOf(code: string, literalOnly?: boolean): Promise<string[]>;
/** Builds the realm-local factories and the single owner of their evaluation state. */
export declare function compileModuleGraph(sources: string[], dependencies: Array<Array<[string, number]>>, entryId: number, options: ModCompileOptions): Promise<string>;
/** The module metadata fields exposed by the hooks and testing realms. */
export declare function moduleMetadataValues(filename: string): {
    url: string;
    dir: string;
    file: string;
};
/** Native Bun graph compilation, with source reads confined to the caller filesystem. */
export declare function bundleWithBun(entry: string, files: ModCompilerFileSystem | undefined, options: ModCompileOptions): Promise<ModBundle>;
//# sourceMappingURL=mod-compiler-graph.d.ts.map