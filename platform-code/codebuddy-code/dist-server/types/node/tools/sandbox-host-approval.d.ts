import type { InterruptionService, Session } from '../../vendor/cbc-core/node/index.js';
import type { RunToolApprovalItem } from '../../vendor/cbc-shared/node/index.js';
type Choice = 'allow_once' | 'allow_session' | 'deny';
interface HostChoice {
    choice: Choice;
    responderVersion?: number;
    source?: 'user' | 'auto';
}
/** Adapt host permission transport to the existing sandbox queue and its AIReview lifecycle. */
export declare function requestHostSandboxApproval(options: {
    session: Session;
    service?: InterruptionService;
    signal: AbortSignal;
    buildItem: (resolve: (choice: Choice, source?: 'auto') => void) => RunToolApprovalItem;
    metadata: Record<string, unknown>;
    request: (metadata: Record<string, unknown>, signal: AbortSignal) => Promise<HostChoice | undefined>;
}): Promise<HostChoice & {
    source: 'user' | 'auto';
}>;
export {};
