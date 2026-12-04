import { type Session } from '../../vendor/cbc-core/node/index.js';
import { Effect } from 'effect';
import { AgentOptionError } from './errors';
import { AgentManager } from './services';
/** 宿主每轮重放工具策略；团队队长不因此失去主会话身份。 */
export declare const applySessionToolMode: (session: Session, mode: "minimal" | "cli" | "ptc" | "create" | null) => Effect.Effect<undefined, AgentOptionError | import("./kernel-effects").KernelOperationError, AgentManager>;
