import { type SensitiveApprovalChoice, type SensitiveApprovalPort } from './sensitive-content-protocol';
export interface SensitiveOpenApprovalResult {
    choice: SensitiveApprovalChoice;
    reason?: string;
}
/** Shared native Open policy and approval UI; transports own cancellation and session identity. */
export declare function requestSensitiveOpenApproval(params: Record<string, unknown>, options: {
    approvalPort: SensitiveApprovalPort;
    grantSessionId?: string;
    signal?: AbortSignal;
    logger?: {
        warn?(message: string): void;
        info?(message: string): void;
    };
}): Promise<SensitiveOpenApprovalResult>;
