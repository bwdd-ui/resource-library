import type { EventInput, EventName } from '../types';
/**
 * hook 看到的路径是相对会话 cwd 解析过的绝对路径：`$` 调用进入时解析一次，hook 经 `next(e)` 改写时再解析一次，
 * 否则按 `e.path` 划范围的 hook 会被一个相对路径绕过。非字符串和空字符串留给下层判断。
 * core 没带工作目录时不解析：路径交给 core 自己按会话解析，绝不用进程目录代替，服务端进程的 cwd 不是会话的。
 */
export declare const raisedInput: (event: EventName, input: EventInput, workingDirectory: (() => string) | undefined) => EventInput;
//# sourceMappingURL=path-raise.d.ts.map