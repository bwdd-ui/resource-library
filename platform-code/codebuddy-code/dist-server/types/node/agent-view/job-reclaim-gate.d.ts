export interface JobGateEntry {
    /** 进入 gate 的时间（ms） */
    at: number;
    /** 谁进的：run-pipeline / run-default / http GET /api/... / job-inbox-drain …，排查泄漏用 */
    label: string;
}
export declare class JobReclaimGate {
    /**
     * 每次 enter 记一条，release 删掉自己那条。以前是裸计数：漏掉一次 release，
     * active 就永久大于 0，日志里也只有 gate-active，看不出是谁没放、放了多久。
     * 这里只做诊断、不做按时间清零：长任务合法地长期占着 gate，清零等于拆掉活动保护。
     */
    private readonly entries;
    private revision;
    private draining;
    private committed;
    enter(label?: string, now?: number): () => void;
    get activeCount(): number;
    prepare(): number | undefined;
    /**
     * prepare() 返回 undefined 时卡在哪一态。
     *
     * 只笼统打一个 gate-busy 时，"有请求在跑"和"已 commit 但进程没退成功"在日志里
     * 长得一模一样，而后者是永久不可恢复的——committed 之后 prepare() 再也不会成功。
     * 返回值保持稳定，拒绝日志按它降频；细节见 describeActive。
     */
    describeBusy(): 'gate-committed' | 'gate-active' | 'gate-draining' | 'gate-free';
    /** gate-active 时的诊断细节：条数、最老一条的年龄和来源，例如 `n=2 oldest=3821s(run-pipeline)`。 */
    describeActive(now?: number): string | undefined;
    isPrepared(revision: number): boolean;
    commit(revision: number): boolean;
    cancel(revision: number): void;
    private oldestEntry;
}
export declare const jobReclaimGate: JobReclaimGate;
export declare function enterJobActivity(label?: string): () => void;
