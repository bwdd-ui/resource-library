import { NotificationType } from '../../vendor/cbc-shared/node/index.js';
import { Session } from '../../vendor/cbc-core/node/index.js';
import { ProgressState } from '../utils/osc-protocol-utils';
export declare const TerminalNotificationService: unique symbol;
export interface TerminalNotificationService {
    sendNotification(message: string, title?: string, notificationType?: NotificationType, session?: Session): Promise<void>;
    /**
     * Tool-triggered notification (model calling PushNotificationTool).
     * Bypasses the hooks-only NotificationType whitelist in sendNotification.
     */
    sendToolNotification(message: string, title?: string, session?: Session): Promise<void>;
    /**
     * A Mod's `$.ui.notify`: the same channel the person's `preferredNotifChannel` names, answered as the
     * official `UiNotifyResult`. Rejects when the write fails (no bell fallback: the Mod is told).
     */
    notifyForMod(message: string, title: string): Promise<ModNotifyResult>;
}
export type ModNotifyResult = {
    isSent: true;
    channel: 'iterm2' | 'iterm2_with_bell' | 'kitty' | 'ghostty' | 'terminal_bell';
} | {
    isSent: false;
    reason: 'disabled' | 'no-channel' | 'no-surface' | 'refused';
};
export declare const ProgressSyncService: unique symbol;
export interface ProgressSyncService {
    start(session: Session): Promise<void>;
    stop(sessionId: string): void;
    updateProgress(state: ProgressState, percentage?: number): void;
    clearProgress(): void;
}
