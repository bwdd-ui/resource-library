import { type ManifestDir } from './manifest-dir';
/** manifest 读取失败的类别（与 CC 相同）。 */
export type PluginManifestErrorClass = 'manifest_read_failed' | 'manifest_json_invalid' | 'manifest_schema_invalid' | 'manifest_containment_refused';
export declare class PluginManifestError extends Error {
    readonly errorClass: PluginManifestErrorClass;
    readonly manifestPath: string;
    /** `path: message` 形式的逐条问题（schema 失败时）。 */
    readonly problems: readonly string[];
    constructor(message: string, errorClass: PluginManifestErrorClass, manifestPath: string, 
    /** `path: message` 形式的逐条问题（schema 失败时）。 */
    problems?: readonly string[]);
}
/** userConfig 的一项。 */
export interface UserConfigField {
    readonly type: 'string' | 'number' | 'boolean' | 'directory' | 'file';
    readonly title: string;
    readonly description: string;
    readonly required?: boolean;
    readonly default?: string | number | boolean | readonly string[];
    readonly multiple?: boolean;
    readonly sensitive?: boolean;
    readonly min?: number;
    readonly max?: number;
    readonly options?: readonly string[];
}
/** 校验后（strip 模式：未知顶层键已去掉）的 manifest。 */
export interface ValidatedPluginManifest {
    readonly name: string;
    readonly version?: string;
    readonly description?: string;
    readonly userConfig?: Readonly<Record<string, UserConfigField>>;
    /** 其余已校验字段（保持 schema 字段顺序）。 */
    readonly [field: string]: unknown;
}
export interface PluginManifestRead {
    readonly manifest: ValidatedPluginManifest;
    /** 命中的目录；存根时为 undefined。 */
    readonly dir: ManifestDir | undefined;
    /** 命中的文件；存根时为 undefined。 */
    readonly path: string | undefined;
    readonly isStub: boolean;
}
/**
 * @param dir plugin 根目录（调用方已 `path.resolve`）。
 * @param nameForErrors 报错里的名字（`basename(dir)`）。
 * @param sourceLabel 存根的 description 来源（`sourceIdOf(brand, basename)`）。
 * @throws PluginManifestError
 */
export declare function readPluginManifest(dir: string, nameForErrors: string, sourceLabel: string): Promise<PluginManifestRead>;
/**
 * 把 Node/V8 的 `JSON.parse` 报错改写成 Bun 的措辞（CC 的 `JSON Parse error: Expected '}'` /
 * `JSON Parse error: Unexpected EOF` 等）。认不出的原样返回。
 */
export declare function bunJsonParseMessage(text: string, error: unknown): string;
//# sourceMappingURL=plugin-manifest.d.ts.map