/**
 * Agent Home 与「已连接电脑」（ConnectedComputerRegistry）之间唯一的接缝。
 *
 * 电脑注册表 / 租约 / 远程操作历史是 CodeBuddy 独有能力：只有 CodeBuddy 入口
 * （index-shared）通过 `computer/agent-home-computers-binding` 绑定实现。
 * WorkBuddy 的 lite-wb sidecar 与 server.cjs harness 从不加载那个模块，这里拿到
 * undefined，于是目录快照 / SSE / 任务板 / ChannelTasks 全部保持 main 上的形态
 * （没有 `computers` 字段、没有 computerId 参数、不碰 computers.json）。
 * WorkBuddy 宿主（CODEBUDDY_HOST=workbuddy-desktop，含 lite-wb 缺失时回落 headless
 * bundle 的情形）即使绑定了也一律视为关闭。
 *
 * 本文件不得 import 注册表实现（只允许类型），否则会把它拖进 WorkBuddy bundle。
 */
export interface AgentHomeComputerTarget {
    computerId: string;
    status: string;
}
export interface AgentHomeComputers {
    /** 浏览器安全的电脑投影（无锁快照）。 */
    list(): Promise<unknown[]>;
    /** 注册表落盘文件：SSE 用它的变化戳决定要不要推。 */
    stateFile(homeDir: string): string;
    /** 读取一台电脑；不存在时抛错。 */
    get(computerId: string): Promise<AgentHomeComputerTarget>;
    /** 删除 Agent 后：吊销它持有的电脑并取消它发起的请求。 */
    onAgentDeleted(agentId: string): Promise<void>;
    /** 频道解散 / 删除后释放该频道范围内的租约。 */
    releaseChannel(channelId: string): Promise<void>;
}
/** 只由 CodeBuddy 入口调用（以及测试）。传 undefined 解绑。 */
export declare function bindAgentHomeComputers(next: AgentHomeComputers | undefined): void;
/** 当前进程可用的电脑能力；WorkBuddy（未绑定或 WB 宿主）返回 undefined。 */
export declare function agentHomeComputers(): AgentHomeComputers | undefined;
/** 任务指派目标电脑必须在线（connected / busy）。 */
export declare function isAssignableComputerStatus(status: string): boolean;
