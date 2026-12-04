/**
 * Screen Recording follows the process macOS holds responsible for this one,
 * on this machine. A remote host's daemon reports its own process; granting
 * Terminal or Cua Driver here does not change that machine.
 */
export interface ScreenRecordingStatus {
    granted: boolean;
    responsibleProcess: string;
}
/** The `.app` macOS shows in Screen Recording, otherwise the executable name. */
export declare function responsibleProcessLabel(command: string): string;
export declare function accessibilityDeniedMessage(responsibleProcess: string): string;
export declare function screenRecordingDeniedMessage(responsibleProcess: string): string;
export type AutomationConsent = 'granted' | 'denied' | 'consent' | 'unavailable';
/** `0` granted, `-1743` denied, `-1744` needs a dialog. Anything else is not a decision. */
export declare function automationDecision(status: number): AutomationConsent;
/** The app a `tell application` script controls, plus a bundle id when we can preflight it. */
export declare function appleEventTarget(script: string): {
    app: string;
    bundleId?: string;
};
/** Apple Event denial (`-1743`). Keystroke / assistive-access denials stay on the Accessibility path. */
export declare function isAppleEventDenied(raw: string): boolean;
/**
 * macOS Automation hint. Windows UI Automation and a Linux host have no
 * equivalent dialog; callers must not use this text there.
 */
export declare function automationPermissionMessage(responsibleProcess: string, targetApp: string, state: 'consent' | 'denied'): string;
export declare function readScreenRecordingStatus(): ScreenRecordingStatus;
export declare function __resetScreenRecordingStatusForTest(): void;
/** Logical points of the main display. Does not send an Apple Event and does not prompt. */
export declare function readMainDisplayPoints(): {
    w: number;
    h: number;
} | null;
/**
 * Asks macOS whether this process may automate `bundleId`, without showing a dialog.
 * `ask` stays 0: `AEDeterminePermissionToAutomateTarget` blocks until the user answers
 * when asked, and a decoded AEDesc handle passed back through koffi crashes.
 */
export declare function readAutomationConsent(bundleId: string): AutomationConsent;
