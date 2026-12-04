import { type Session } from '../../../vendor/cbc-core/node/index.js';
import { type RunToolApprovalItem } from '../../../vendor/cbc-shared/node/index.js';
import type { ReplNestedInteractionDeps } from './repl-nested-interaction';
/** 只改变 PTC 问答；非法配置不交给 Node，避免溢出后 1ms 即超时。 */
export declare function resolvePtcQuestionTimeoutMs(): number;
/** 答案和裁决共用一个预算，等人默认不限时；收口只撤回本次交互。 */
export declare function waitForPtcQuestion(deps: ReplNestedInteractionDeps, session: Session, params: Record<string, unknown>, item: RunToolApprovalItem, cellSignal?: AbortSignal): Promise<Record<string, unknown>>;
