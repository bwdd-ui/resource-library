import type { ResendForkNoticeItem } from '../../../cbc-shared/node/index.js';
import type { Session } from './session-protocol';
/** Run-local intent, never inherited by an autonomous continuation. */
export interface SessionReplacement {
    before: string;
    files?: boolean;
}
export declare function replacementNotice(session: Session, replacement: SessionReplacement): ResendForkNoticeItem;
/** Unfinished file preparation on the selected branch must never silently reach a model. */
export declare function pendingReplacementFiles(session: Session): ResendForkNoticeItem | undefined;
export declare function assertReplacementFilesReady(session: Session): void;
//# sourceMappingURL=session-replacement.d.ts.map