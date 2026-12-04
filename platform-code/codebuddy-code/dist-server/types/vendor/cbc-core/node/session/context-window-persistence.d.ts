import type { ModelCallContextWindow } from '../context/context-window';
export interface ContextWindowRecord extends ModelCallContextWindow {
    messageId: string;
}
export declare function readContextWindowRecord(value: unknown, sessionId: string): ContextWindowRecord | undefined;
//# sourceMappingURL=context-window-persistence.d.ts.map