import { Logger } from '@genie/telemetry';
import { MemoryManager } from '../../memory';
import { DirectoryTrustService } from '../../permission/permission-protocol';
export declare const AutoModeProjectInstructionsResolver: unique symbol;
/**
 * Resolves the CODEBUDDY.md instruction layer the auto reviewer treats as
 * trusted user configuration (Codex trusts `AGENTS.md` the same way).
 *
 * Sources: USER memory always; PROJECT memory only when the user trusted the
 * working directory, because a checked-in CODEBUDDY.md from an untrusted
 * repository must not be able to authorize actions on the user's behalf. The
 * auto-memory directory and PROJECT_LOCAL are not part of this layer.
 *
 * Only always-applied memories count. A conditional rule (`paths:`) speaks
 * only for its paths; listed here it would lose that scope and read as a
 * project-wide instruction. Once injected for a matching path it reaches the
 * reviewer through the transcript like any other untrusted evidence.
 */
export interface AutoModeProjectInstructionsResolver {
    /** Combined instruction text, or an empty string when none applies. */
    resolve(): Promise<string>;
}
export declare class AutoModeProjectInstructionsResolverImpl implements AutoModeProjectInstructionsResolver {
    protected readonly memoryManager?: MemoryManager;
    protected readonly directoryTrustService?: DirectoryTrustService;
    protected readonly logger: Logger;
    resolve(): Promise<string>;
}
