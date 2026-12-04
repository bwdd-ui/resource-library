/**
 * 鸿蒙宿主经 `--mcp-config <临时文件路径>` 拉起 CLI，mcpConfig 是路径；技能子进程只认 JSON，
 * 直接下传会让 tencentdocs.py json.loads 失败、退化成 no_token。
 */
export declare function resolveOhosMcpConfigForChildEnv(value: string | undefined, env: Readonly<Record<string, string | undefined>>, platform: string): string | undefined;
