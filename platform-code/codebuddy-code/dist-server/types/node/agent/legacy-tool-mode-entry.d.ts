interface AgentConfigurationRef {
    name?: string;
    tags?: readonly string[];
}
interface AgentConfigurationReader {
    getDefaultAgentName(): string;
    getAgentConfig?(name: string): Promise<AgentConfigurationRef | undefined>;
    getAllConfigs(): Promise<AgentConfigurationRef[]>;
}
/** 真实同名角色优先；只有带可信 main-mode 标记的旧派生配置才退休。 */
export declare function isRealAgentConfiguration(config: AgentConfigurationRef | undefined, productDefault: string): boolean;
export declare function isRealAgentName(reader: AgentConfigurationReader, name: string): Promise<boolean>;
export {};
