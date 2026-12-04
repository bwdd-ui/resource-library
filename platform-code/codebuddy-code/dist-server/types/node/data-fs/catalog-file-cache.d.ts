import type { DataFs } from './index';
type TrackRead = <A>(read: () => Promise<A>) => Promise<A>;
/** Bounded raw-file reuse; loaders still project current Product, options and account state on every call. */
export declare class CatalogFileCache {
    private readonly filesystems;
    private nextFilesystem;
    private readonly cache;
    /** Each query gets fresh metadata and resolves links through the selected provider. */
    view(filesystem: DataFs, forceReload: boolean, signal?: AbortSignal, track?: TrackRead): DataFs;
    close(): void;
}
export {};
