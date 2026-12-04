/**
 * directory.json 跨进程锁。控制器 withLock 和 SpeakInChannel 共用。
 * 进程内排队 + mkdir 锁目录。
 *
 * 约定：
 * - 没拿到锁不要在 finally 里 rm 别人的锁目录。
 * - 过期只在持有者 pid 已死时拆；不靠 mtime 抢活锁。
 * - mkdir 成功但 pid 文件还没写 / 还是空的：等，不要当无主拆。
 * - 可重入只限当前异步上下文（AsyncLocalStorage），并发 withLock 必须排队。
 * - 释放时只删自己 pid 的锁。
 */
/**
 * 抢不到目录锁（预算内没等到）。**抛这个错时什么都没写**，所以调用方可以放心重试：
 * HTTP 层映射成 503 + Retry-After，前端只对这一类失败自动重试。
 */
export declare class AgentHomeDirectoryBusyError extends Error {
    readonly lockDir: string;
    constructor(lockDir: string);
}
/** 进程还活着吗。EPERM 表示进程在，只是当前用户不能给它发信号。 */
export declare function pidLooksLive(pid: number): boolean;
/**
 * Create the pid file exclusively, then confirm it still names this process.
 * A non-exclusive write after an empty-pid steal can land on the new owner's file.
 * O_EXCL plus a read-back refuses that clobber: if the pid is not ours, we do not own the lock.
 */
export declare function claimAgentHomeDirectoryLockPid(lockDir: string): Promise<boolean>;
export declare function withAgentHomeDirectoryLock<T>(homeDir: string, task: () => Promise<T>): Promise<T>;
