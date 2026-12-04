import { BehaviorSubject } from 'rxjs';
/** One review in progress, as the interactive UI shows it. */
export interface AutoReviewActivityEntry {
    id: number;
    /**
     * One line describing the action. Shown as plain text
     * by the local UI only; never sent to telemetry.
     */
    summary: string;
    startedAt: number;
}
export declare const AutoReviewActivity: unique symbol;
/** The reviews in progress, so the TUI can show what auto mode is checking. */
export interface AutoReviewActivity {
    /** Reviews in progress, oldest first. */
    readonly active: BehaviorSubject<readonly AutoReviewActivityEntry[]>;
    /** Record a review as started; the returned function records it as finished. */
    begin(summary: string): () => void;
}
export declare class AutoReviewActivityImpl implements AutoReviewActivity {
    readonly active: BehaviorSubject<readonly AutoReviewActivityEntry[]>;
    private lastId;
    begin(summary: string): () => void;
}
