import type { Session } from '../../vendor/cbc-core/node/index.js';
import { Scope } from 'effect';
/** Attach a detached catalog's native reads to its shutdown Scope. */
export declare function bindSessionReadScope(session: Session, scope: Scope.Scope): void;
/** Only detached catalog sessions have this owner; execution sessions retain full plugin loading. */
export declare function isCatalogReadSession(session: Session): boolean;
/** Keep native continuations owned after interruption; ordinary query reads are unchanged. */
export declare function trackSessionRead<A>(session: Session, read: () => Promise<A>): Promise<A>;
