/**
 * Cross-process connection lock for channel bots (WeCom AI Bot / WeChat ClawBot).
 *
 * A bot credential only tolerates ONE active subscriber: a second WeCom
 * subscribe makes the server kick the first one (`disconnected_event`), and two
 * WeChat pollers on the same token starve each other.
 *
 * Because the per-instance `autoConnect` flag lives in the shared
 * `~/.codebuddy/channels/<channel>/instances.json`, every CBC process that starts
 * on the same machine (daemon, TUI, `--print` jobs spawned by the daemon) would
 * otherwise auto-connect and stomp on a bot another live process is serving.
 * This lock makes ownership explicit:
 *
 *   - an explicit manual connect may force-take-over,
 *   - the daemon (`--serve` with session kind daemon) outranks an automatic
 *     connection held by a non-daemon process — the daemon is the preferred
 *     long-lived host for channels,
 *   - any other automatic connect yields to a live foreign holder,
 *   - a stale holder (dead pid / different host) is reclaimed.
 */
export type ChannelLockChannel = 'wecom' | 'wechat';
export type ChannelLockRole = 'daemon' | 'session';
export type ChannelConnectionLockAcquireResult = 'acquired' | 'held-by-live-other';
export interface ChannelConnectionLockDeps {
    homeDir?: string;
    now?: () => number;
    pid?: number;
    host?: string;
    role?: ChannelLockRole;
    /** Override for tests; defaults to a `process.kill(pid, 0)` probe. */
    isPidAlive?: (pid: number) => boolean;
}
/** The long-lived daemon process (`codebuddy --serve` started as daemon), which hosts channels preferentially. */
export declare function isDaemonServeProcess(env?: NodeJS.ProcessEnv, argv?: readonly string[]): boolean;
export declare class ChannelConnectionLock {
    private readonly holderId;
    private readonly pid;
    private readonly host;
    private readonly role;
    private readonly now;
    private readonly isPidAlive;
    private readonly filePath;
    constructor(channel: ChannelLockChannel, instanceId: string, deps?: ChannelConnectionLockDeps);
    /**
     * Claim ownership of the connection.
     *
     * @param force - True for an explicit user action; it takes over even when a
     *   live foreign process currently holds the lock.
     */
    acquire(force?: boolean): ChannelConnectionLockAcquireResult;
    /** Release the lock, but only if this instance is still the recorded holder. */
    release(): void;
    /** Whether this instance still owns the lock file. */
    isHolder(): boolean;
    /** Whether another holder has overwritten our record (a missing lock file is not a takeover). */
    isTakenOver(): boolean;
    /**
     * The live local process that currently holds the lock, if it is not us.
     * Used to tell "a local process took it over" (it will leave, so waiting and
     * reconnecting is safe) from "someone elsewhere took it" (we cannot know
     * when it leaves, so stay down).
     */
    foreignLiveHolder(): {
        pid: number;
    } | undefined;
    private outranks;
    private read;
    private write;
    /**
     * A foreign holder is only considered live when the lock came from this host
     * and its pid is still running. Records from another host cannot be probed
     * locally, so they are treated as reclaimable.
     */
    private isForeignHolderAlive;
}
