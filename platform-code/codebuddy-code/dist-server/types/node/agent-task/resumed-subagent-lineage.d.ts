import type { Session } from '../../vendor/cbc-core/node/index.js';
/** Restore the latest recorded Agent call for a cold member with no current call. */
export declare function resolveResumedParentToolCallId(parent: Pick<Session, 'id' | 'storeId' | 'meta' | 'history'>, child: Pick<Session, 'id' | 'storeId' | 'meta'>): string | undefined;
