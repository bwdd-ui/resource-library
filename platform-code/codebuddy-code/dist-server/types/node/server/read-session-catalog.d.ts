import type { ReadSessionCatalogOptions, SessionCatalog } from './types';
export declare function catalogReadRevision(): number;
/** Includes cancelled readers whose non-interruptible native cleanup is still pending. */
export declare function hasPendingCatalogReads(): boolean;
/** Read available commands and skills without admitting a query or persisting a session. */
export declare function readSessionCatalog(options?: ReadSessionCatalogOptions): Promise<SessionCatalog>;
