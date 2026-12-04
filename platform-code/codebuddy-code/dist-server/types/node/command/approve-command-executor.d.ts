import { SessionManager } from '../../vendor/cbc-core/node/index.js';
import { CommandExecuteContext, CommandExecutor } from './command-protocol';
/**
 * `/approve <id>`: record the user's approval of one recent auto-review denial
 * (Codex `/approve`). The TUI picks the denial in a panel; without an id this
 * lists them. Nothing runs and no turn starts: a running turn gets the approval
 * at its next model request, an idle conversation records it now.
 */
export declare class ApproveCommandExecutor implements CommandExecutor {
    name: string;
    autoGenerateHistory: boolean;
    protected readonly sessionManager: SessionManager;
    execute(ctx: CommandExecuteContext): Promise<void>;
}
