import type { SerializedElement } from '../../../host/render-registry';
import type { SeatUiContext } from './seat-ui';
export interface ClientSpec {
    readonly plugin: string;
    readonly key: string;
    readonly module: string;
    readonly props: unknown;
    readonly columns: number;
    readonly rows: number;
    readonly surface: string;
    readonly component: string;
    readonly requestId: string;
}
type Snapshot = {
    readonly status: 'loading';
} | {
    readonly status: 'drawn';
    readonly tree: SerializedElement;
} | {
    readonly status: 'failed';
    readonly text: string;
};
export interface MountedClient {
    readonly plugin: string;
    readonly key: string;
    readonly module: string;
    snapshot(): Snapshot;
    /** 等实例离开 loading；超时报 CC 的文本，失败报它的失败文本。 */
    drawnWithin(ms: number): Promise<void>;
    setProps(props: unknown): void;
    resize(columns: number, rows: number): void;
    /** cbc 的 Client 运行时没有 `onKey` / `onPointer`：动作到这里为止。 */
    pressKey(event: unknown): void;
    pointer(event: unknown): void;
    post(data: unknown): Promise<void>;
    release(): void;
}
export declare function acquireClient(context: SeatUiContext, spec: ClientSpec): MountedClient;
/** Client 画出的树；失败报失败文本，还没画报 has drawn nothing。 */
export declare function clientTreeOf(client: MountedClient): SerializedElement;
export {};
//# sourceMappingURL=clients.d.ts.map