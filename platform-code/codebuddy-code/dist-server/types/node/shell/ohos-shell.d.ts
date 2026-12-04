/** 鸿蒙没有 /bin/bash、/bin/sh，bash 随 HAP 预置在应用沙箱内的固定路径。 */
export declare const OHOS_BUNDLED_BASH = "/data/storage/el1/bundle/libs/arm64/bash/bin/bash";
/** 鸿蒙上返回内置 bash，三端原样返回传入的 shell。 */
export declare function resolveOhosShell<T>(posixShell: T): T | string;
/**
 * 鸿蒙的 pip 源：C 扩展包（numpy / lxml 等）的 ohos_aarch64 wheel 只在 OpenHarmonyPCDeveloper 社区源上有，
 * 清华 / 腾讯云镜像兜底纯 Python 包。与 workbuddy-server `ohos-python-pip-env.ts` 保持一致。
 */
export declare const OHOS_PIP_ENV: Readonly<Record<'PIP_INDEX_URL' | 'PIP_EXTRA_INDEX_URL' | 'PIP_TRUSTED_HOST', string>>;
/** agent 经 shell 执行 `python3 -m pip`，鸿蒙上补 pip 源；调用方或宿主已配置的键不覆盖。三端返回空对象。 */
export declare function ohosPipEnv(baseEnv: Record<string, string> | undefined): Record<string, string>;
/**
 * 鸿蒙 hmdfs 目录不支持 getcwd()，bash 每次启动都会打印 shell-init / chdir 报错，被 agent 误读后多跑轮次。
 * bash 启动时 $PWD 与 "." 指向同一目录就跳过 getcwd，所以 PWD 必须与 spawn 的 cwd 同串。三端不改动 env。
 */
export declare function applyOhosShellPwd(env: Record<string, string | undefined>, cwd: string | undefined): void;
