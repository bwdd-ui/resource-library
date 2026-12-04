/** 记录本次调用的 PermissionRequest hook 已经派发过（由派发方在真正执行 hook 后调用）。 */
export declare function markPermissionRequestHookDispatched(session: object, callId?: string): void;
/** 本次调用的 PermissionRequest hook 是否已经派发过。无 callId 时一律视为未派发。 */
export declare function wasPermissionRequestHookDispatched(session: object, callId?: string): boolean;
