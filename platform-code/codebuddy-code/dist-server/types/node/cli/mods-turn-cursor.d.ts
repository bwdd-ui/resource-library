/**
 * 每个会话「当前这一轮」的游标：`turn.start` / `turn.step` / `turn.complete` 共用的 turnId、
 * step 序号，以及这一轮各次真实模型请求累加出的 usage（官方 `TurnCompleteInput.usage`）。
 *
 * 从 `mods-turn-step` 拆出，是为了让 `hooks/functional-hooks`（Server / Harness 的 turn 包装）
 * 也能开关一轮、取用量，而不与 `mods-turn-step` → `functional-hooks` 的既有依赖成环。
 */
/** `TurnUsage`：一轮（或一次请求）的四项 token 计数与应答的模型。 */
export interface StepUsage {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens: number;
    cache_creation_input_tokens: number;
    model: string;
}
export interface TurnCursor {
    turnId: string;
    index: number;
    /** The turn's real requests' usage, summed (official `TurnCompleteInput.usage`). */
    usage?: StepUsage;
    /** `turn.start` not yet fired: it waits until the prompt is in history. */
    start?: () => Promise<unknown>;
    started?: Promise<unknown>;
}
/** 会话当前这一轮的游标；没有开着的一轮时为 undefined。 */
export declare function currentModsTurn(sessionId: string): TurnCursor | undefined;
/**
 * 记下一轮的开始。`turn.start` 的 `text` 是这轮的输入，而运行态进入 PREPARING
 * 时输入还没写进历史（prompt.submit 的折叠在 run 里跑），所以 `start` 推迟到这轮
 * 第一次模型请求前（或没有请求、直接收尾前）才发。
 */
export declare function beginModsTurn(sessionId: string, turnId: string, start?: () => Promise<unknown>): void;
/** 发出这一轮尚未发出的 `turn.start`；已发过则等它那一次。 */
export declare function startModsTurn(sessionId: string): Promise<unknown>;
/**
 * 收掉这一轮。返回它的 `turn.start`（若发过）；没发过说明这轮从未请求模型 ——
 * 本地斜杠命令（`/flightdeck layout …`）也会走一轮运行态，但官方语义里它们
 * 「run at once, with no Claude turn」，不该有 turn 事件。
 */
export declare function endModsTurn(sessionId: string): Promise<unknown> | undefined;
/** What the turn that just ended cost (its requests summed, the last model); taken once. */
export declare function takeModsTurnUsage(sessionId: string): StepUsage | undefined;
/** 把一次真实请求的用量加进这一轮：计数求和，模型取最后一次的。 */
export declare function addModsTurnUsage(cursor: TurnCursor | undefined, usage: StepUsage | null): void;
