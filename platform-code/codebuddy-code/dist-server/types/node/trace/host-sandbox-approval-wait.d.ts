import type { Session } from '../../vendor/cbc-core/node/index.js';
import { type UserInputWait } from '../ask/ask-protoctol';
/** Observe manual host presentation only; the queue and reviewer retain approval ownership. */
export declare function startHostSandboxApprovalWait(session: Session, callId: string | undefined): UserInputWait | undefined;
