import type { LiteModelResetNotificationParams } from '@genie/agent-client-protocol';
export type LiteModelResetEvent = LiteModelResetNotificationParams;
export declare const onLiteModelReset: (listener: (event: LiteModelResetEvent) => void) => import("@celljs/core").Disposable;
export declare const emitLiteModelReset: (event: LiteModelResetEvent) => void;
