import type { GoalContextMessage } from '@genie/cbc-goal';
import type { PromptRequest } from './acp-protocol';
/** Goal uses the content types consumed by the ordinary ACP user-input codec. */
export declare function validateGoalAttachments(value: unknown): Promise<void>;
export declare function goalContextFromAttachments(sessionId: string, attachments: PromptRequest['prompt'], meta?: PromptRequest['_meta']): Promise<GoalContextMessage | undefined>;
/** Review prior to Goal state/history side effects; carry protection to history admission. */
export declare function reviewGoalContext(session: import('../../vendor/cbc-core/node/index.js').Session, context: GoalContextMessage): Promise<void>;
