import type { Session } from '../../../vendor/cbc-core/node/index.js';
/** The tool retains validation, policy and execution hooks; API does not dispatch arbitrary events. */
export declare function invokeRegisteredModTool(session: Session, name: string, input: Record<string, unknown>, signal: AbortSignal): Promise<Record<string, unknown>>;
