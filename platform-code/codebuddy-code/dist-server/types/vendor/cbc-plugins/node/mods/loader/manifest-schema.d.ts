import type { UserConfigField, ValidatedPluginManifest } from './plugin-manifest';
export interface ManifestIssue {
    /** `issue.path.join('.')`；空串表示整个文档。 */
    readonly path: string;
    readonly message: string;
}
export type ManifestValidation = {
    readonly ok: true;
    readonly manifest: ValidatedPluginManifest;
} | {
    readonly ok: false;
    /** `${header}\n\nValidation errors: ${issues}`。 */
    readonly error: string;
    readonly issues: readonly ManifestIssue[];
    readonly unloadableGuard: boolean;
};
/** 守卫问题文本的后缀。 */
export declare const UNLOADABLE_GUARD_SUFFIX = "a PreToolUse/PermissionRequest hook that cannot be loaded may be what guards the permissions declared beside it, so nothing it sits in is applied until the entry is fixed or removed";
export declare function validatePluginManifest(doc: unknown, context: {
    readonly pluginName: string;
    readonly manifestPath: string;
}): ManifestValidation;
/** 只校验一个插件的 userConfig 声明，不合法时抛出校验器的错误文本。 */
export declare function checkPluginUserConfig(name: string, userConfig: unknown, manifestPath: string): Record<string, UserConfigField>;
//# sourceMappingURL=manifest-schema.d.ts.map