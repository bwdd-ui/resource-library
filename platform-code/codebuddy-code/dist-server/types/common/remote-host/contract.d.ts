/** Stable host identity and target execution environment shared by the gateway. */
/** Stable identifier of the logical local host. */
export declare const LOCAL_HOST_ID: "local";
export type HostId = string;
export interface LocalHost {
    readonly kind: 'local';
    readonly hostId: HostId;
    readonly displayName?: string;
}
export interface SshHost {
    readonly kind: 'ssh';
    readonly hostId: HostId;
    readonly displayName?: string;
    readonly ssh?: {
        readonly alias?: string;
        readonly hostname?: string;
        readonly port?: number;
        readonly username?: string;
    };
}
/**
 * A logical execution target.
 *
 * hostId is the stable identity. Connection state, reachability and
 * authentication state are runtime facts and do not belong here.
 */
export type Host = LocalHost | SshHost;
export interface WslExecutionEnvironment {
    readonly kind: 'wsl';
    /** WSL distribution name. It is part of resource identity. */
    readonly distro: string;
}
export type ExecutionEnvironment = {
    readonly kind: 'posix';
} | {
    readonly kind: 'windows';
} | WslExecutionEnvironment;
