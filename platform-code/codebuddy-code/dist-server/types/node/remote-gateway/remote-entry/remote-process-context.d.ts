/**
 * Private target-side context for the `_remote/process` entry.
 *
 * The values are injected by the owned gateway launcher from the validated
 * serve handshake. They are deliberately environment-only: an HTTP request
 * can never supply or override the target host or process policy.
 */
import { type ServeTargetProcessPolicy } from '../remote-ensure/serve-protocol';
export declare const REMOTE_TARGET_HOST_ID_ENV = "CODEBUDDY_REMOTE_TARGET_HOST_ID";
export declare const REMOTE_PROCESS_POLICY_ENV = "CODEBUDDY_REMOTE_PROCESS_POLICY";
/**
 * A small, side-effect-free identity model for the several Node processes
 * which can coexist on a remote host.  The target host id is trusted only
 * when it was injected by the serve handshake; argv is used only to
 * distinguish the controller entry points for diagnostics.
 */
export type RemoteProcessRole = 'target-daemon' | 'remote-serve-controller' | 'serve-controller' | 'cli';
export interface RemoteProcessIdentity {
    readonly role: RemoteProcessRole;
    readonly label: string;
    readonly pid: number;
    readonly hostId?: string;
}
export declare function remoteProcessIdentity(argv?: readonly string[], env?: Readonly<Record<string, string | undefined>>, pid?: number): RemoteProcessIdentity;
/**
 * OS-level title for a long-lived serve process.
 *
 * On Linux/macOS `process.title` overwrites the argv area, so `/proc/<pid>/cmdline`
 * and `ps` would otherwise show only the label and external `pgrep -f "codebuddy --serve"`
 * style monitors silently stop matching after an upgrade. The label stays first (Linux
 * `comm` keeps its first 15 bytes, so `pgrep -x "CodeBuddy Serve"` keeps working) and the
 * original invocation follows it; when the title outgrows the argv area the kernel-side
 * truncation only drops trailing arguments. Windows only changes the console title.
 */
export declare function remoteProcessTitle(identity: Pick<RemoteProcessIdentity, 'label'>, argv?: readonly string[], platform?: NodeJS.Platform): string;
/**
 * Give long-lived serve processes an inspectable OS-level name.  Interactive
 * CLI/TUI sessions keep their normal terminal title, which is managed by the
 * terminal-title service and is intentionally not overwritten here.
 */
export declare function applyRemoteProcessIdentity(argv?: readonly string[], env?: Readonly<Record<string, string | undefined>>): RemoteProcessIdentity;
export interface RemoteProcessTrustedContext {
    readonly targetHostId: string;
    readonly targetProcessPolicy: ServeTargetProcessPolicy;
}
export declare function parseRemoteProcessTrustedContext(env: Readonly<Record<string, string | undefined>>): RemoteProcessTrustedContext | undefined;
