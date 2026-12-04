import type { AuthSession } from '@genie/authentication';
/** 登录会话只交给一个内存存储实例，退出登录后不能再次恢复旧身份。 */
export declare function takeHandedOverSession(): AuthSession | undefined;
/** API Key 仅由认证与模型构造读取，永不写回进程环境。 */
export declare function handedOverApiKey(): string | undefined;
/** 自定义令牌与 API Key 使用相同的进程内生命周期。 */
export declare function handedOverAuthToken(): string | undefined;
/** 给现有认证读取器提供局部视图，不改变工具子进程继承的环境。 */
export declare function withHandedOverCredentials(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv;
/** 失败状态不会包含认证值，也不会在启动时污染协议输出。 */
export declare function handoverFailure(): string | undefined;
