/**
 * 进程是否仍然存在。`process.kill(pid, 0)` 不发信号，只做存在性探测。
 *
 * 失败原因必须分开看：
 * - `ESRCH` —— 进程确实不在了。
 * - `EPERM` —— 进程在，只是当前用户无权给它发信号（换 uid 的 sudo 子进程等）。
 *
 * 旧实现把两者都当成"已退出"，代价有两个：`kill()` 会对一个还活着的进程提前放弃，
 * 而存活对账会把它误判成终态并给模型发一条假的完成通知。因此除 `ESRCH` 之外的
 * 任何错误都按"存在"处理——宁可多等一轮，也不要误报终态。
 *
 * 注意 `!pid` 这道守卫是承重的：pid 0 在 POSIX 里指"调用者自己的进程组"，
 * `process.kill(0, 0)` 会成功，后续的 `process.kill(-pid, ...)` 会把信号发给我们自己。
 */
export declare function processExists(pid: number): boolean;
/**
 * 进程是否已终止：不存在（`ESRCH`），或存在但已是僵尸。
 *
 * 这是"还有没有终止事件可等"的判据，供 `settleIfProcessExited` 与后台任务的
 * 存活对账使用。它与 `isAlive` 刻意分开：`isAlive` 服务于"该不该发信号"，
 * 把僵尸语义塞进去会波及 grep 等既有调用方。
 */
export declare function isProcessTerminated(pid: number): boolean;
