/**
 * Direct and system wakes use the same session snapshot the router already
 * checks. Channel fan-out stays a channel route; this gate is the 1:1 path.
 */
import type { AgentHomeDirectoryFile } from './agent-home-directory';
import { type AgentHomeRouteRefusal, type AgentHomeRouteSession } from './agent-home-route-intent';
export declare function sessionsFromDirectory(directory: AgentHomeDirectoryFile): Record<string, AgentHomeRouteSession>;
export declare function admitDirectWake(input: {
    directory: AgentHomeDirectoryFile | undefined;
    fromAgentId?: string;
    targetAgentId: string;
}): {
    ok: true;
} | {
    ok: false;
    error: AgentHomeRouteRefusal | 'DIRECTORY_UNAVAILABLE';
};
