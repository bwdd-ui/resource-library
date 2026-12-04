import type { Session } from '../../vendor/cbc-core/node/index.js';
/** Catalog and execution use the same parser inputs while keeping each operation's metadata fresh. */
export declare function withCatalogReadFiles<A>(session: Session, read: () => Promise<A>): Promise<A>;
/** Called after the runtime's native read and execution owners have drained. */
export declare function clearCatalogReadFiles(): void;
