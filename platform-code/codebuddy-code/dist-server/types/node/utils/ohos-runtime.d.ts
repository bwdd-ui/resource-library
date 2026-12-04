/** 子进程里 platform 会退化为 'linux'，靠上游下传的 WORKBUDDY_OHOS=1 识别。 */
export declare function isOhosRuntime(env?: NodeJS.ProcessEnv, platform?: string): boolean;
