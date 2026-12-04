import type { SensitiveApprovalRoutePayload, SensitiveApprovalRouteResult } from '@genie/sandbox-cli/center-host/sensitive-approval-callback-server';
/** Native Open waits for this response inside an active tool; never enqueue a turn or activate a session. */
export declare function requestNativeSensitiveApproval(request: SensitiveApprovalRoutePayload, options?: {
    signal?: AbortSignal;
}): Promise<SensitiveApprovalRouteResult>;
