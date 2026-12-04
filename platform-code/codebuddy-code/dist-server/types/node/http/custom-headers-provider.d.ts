import { Logger } from '@celljs/core';
import { ProductManager } from '@genie/product';
import { SettingsManager } from '../settings';
/**
 * 允许接收推理放行凭证的集群内目标清单（逗号分隔的 `host` 或 `host:port`）。
 *
 * 默认空表示不向任何集群内地址注入凭证。必须显式配置为实际的推理入口，
 * 因为该凭证是 holder 凭证：服务端只校验 HMAC 与企业 ID、不绑定调用来源 Service，
 * 一旦发到非预期目标就可能被重放到 modelhub 绕过企业 IP 白名单。
 */
export declare const ENV_KEY_CODEBUDDY_INTERNAL_PROOF_HOSTS = "CODEBUDDY_INTERNAL_PROOF_HOSTS";
/**
 * 解析并注入 CODEBUDDY_CUSTOM_HEADERS。
 *
 * 仅对平台 endpoint 的出站请求写入；第三方 URL（COS、MCP、WebFetch 直连兜底等）不注入。
 * 写入规则：目标 header 缺失才写，且跳过认证 / hop-by-hop / 请求唯一 ID 黑名单。
 */
export declare class CustomHeadersProvider {
    protected readonly settingsManager: SettingsManager;
    protected readonly productManager: ProductManager;
    protected logger: Logger;
    /** 丢证留痕只打一次，避免高频请求刷屏。 */
    private originRejectReported;
    /**
     * 解析 `Name: Value` 列表。字面量 `\n` 优先于真实换行符。
     * 无冒号或 key/value 为空的行丢弃。
     */
    static parseCustomHeaders(customHeadersString?: string): Record<string, string>;
    protected getEnvironment(): NodeJS.ProcessEnv;
    resolve(): Promise<Record<string, string>>;
    isPlatformUrl(url: string): boolean;
    /**
     * 就地写入自定义 header。
     * 传了 `url` 时先做平台 origin 判定；工具调用点已知打的是平台接口，可省略。
     *
     * 例外：仅当目标命中 `CODEBUDDY_INTERNAL_PROOF_HOSTS` 允许清单时，额外补发推理放行凭证。
     * 生产 lamp-agent-pool 在 served 模式下直连 modelhub 内网地址，origin 与公网 endpoint
     * 不同；不补发的话 modelhub 只能回退企业 IP 白名单，Bot / A2A 等无出口 IP 的链路必然 403。
     *
     * 该例外只覆盖放行凭证三个头，且必须同时满足：集群内域名 + 显式允许清单命中。
     * 不做「任意 *.svc.cluster.local 都放行」——凭证不绑定来源 Service，发错目标即可被重放。
     */
    applyTo(headers: Record<string, string>, url?: string): Promise<void>;
    /** @param allHeaders 为 false 时只写推理放行凭证。 */
    private writeCustomHeaders;
    /** 判断是否为显式受信的集群内推理入口。默认清单为空，即不注入任何凭证。 */
    private isAllowedProofTarget;
    private collectAllowedProofHosts;
    /**
     * 判为第三方 URL 而放弃注入时，若待注入的头部里有推理放行凭证则留痕一次。
     *
     * 该凭证缺失时 modelhub 只能回退企业 IP 白名单，Bot / A2A 等没有用户出口 IP 的链路
     * 必然 403。没有这条日志，线上无法区分「没签发」和「签了但没发出去」。
     */
    private reportDroppedProof;
    private collectPlatformOrigins;
}
