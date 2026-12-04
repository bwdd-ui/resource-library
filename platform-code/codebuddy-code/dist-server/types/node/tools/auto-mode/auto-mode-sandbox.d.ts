import type { Session } from '../../../vendor/cbc-core/node/index.js';
import type { Logger, SandboxTurnDisabledReason } from '@genie/telemetry';
import { type SettingsManager, type StoredSetting } from '../../settings';
/** How auto mode settles a turn's workspace sandbox; see {@link resolveAutoModeSandbox}. */
export type AutoModeSandboxDecision = 
/** Auto mode turns the sandbox on. */
{
    kind: 'auto-default';
}
/** A settings layer stores `sandbox.enabled`, and auto mode keeps it. */
 | {
    kind: 'configured';
    setting: StoredSetting;
}
/** Not auto mode, or something other than settings decides the sandbox. */
 | {
    kind: 'not-applicable';
};
/**
 * How auto mode settles the workspace sandbox for a session's turn (Codex:
 * auto review runs commands in a workspace-write sandbox, and only what leaves
 * the sandbox is reviewed). Auto mode turns it on — directly, or in plan mode
 * entered from it — unless something else decides the sandbox:
 *
 * - a settings layer that stores `sandbox.enabled` itself. The merged value
 *   cannot tell: it carries the built-in `false`, which settings writes also
 *   drop from the files, so only a stored value counts;
 * - a managed policy that turns the sandbox off or forces it on;
 * - a host with its own sandbox switch: an ACP client (its `sandbox` session
 *   option) or a server (`sandboxEnabled` per query). These hosts run several
 *   sessions on the process-wide sandbox switch, which one session's mode must
 *   not flip under the others.
 *
 * A settings layer that cannot be read leaves the sandbox as configured; the
 * reviewer is unavailable then anyway (`isAutoModeAvailable`).
 */
export declare function resolveAutoModeSandbox(settingsManager: SettingsManager, session: Session, logger: Logger): Promise<AutoModeSandboxDecision>;
/** Whether auto mode turns the workspace sandbox on for a session's turn; see {@link resolveAutoModeSandbox}. */
export declare function isAutoModeSandboxDefault(settingsManager: SettingsManager, session: Session, logger: Logger): Promise<boolean>;
/** A notice for the user. Notices with the same `key` say the same thing. */
export interface AutoModeSandboxNotice {
    key: string;
    message: string;
}
/**
 * What to tell the user when a turn in auto mode runs without the sandbox: a
 * setting turns it off — the user's own, or the project's shared settings,
 * worded so that it is clear the user did not set it — or the sandbox is
 * wanted but cannot run. `undefined` when the sandbox runs, or when something
 * other than settings turned it off (a managed policy, a host).
 */
export declare function autoModeSandboxNotice(decision: AutoModeSandboxDecision, turn: {
    effectiveEnabled: boolean;
    disabledReason?: SandboxTurnDisabledReason;
}): AutoModeSandboxNotice | undefined;
