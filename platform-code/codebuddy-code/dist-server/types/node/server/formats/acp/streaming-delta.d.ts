import type { AgentModelEvent, SessionSourceEvent } from '../../types';
/** One model response of one agent or member; the ACP formatter keys tool inputs by it. */
export declare function modelResponseLane(source: AgentModelEvent): string;
/**
 * What a raw model event carries for ACP: `delta` when every update is a message, thought or
 * tool-argument fragment, `empty` when it projects to nothing, `undefined` when it carries
 * anything else (a tool start, final arguments, provider metadata). `response_done` closes
 * its lane and is always `undefined`.
 */
export declare function modelEventContent(source: AgentModelEvent): 'delta' | 'empty' | undefined;
/**
 * Model responses that lost a delta. Each one ends where the ACP formatter ends its lane: on
 * its `response_done`, on its root run's completion, or when its member stops running.
 */
export declare class DroppedResponses {
    private readonly lanes;
    has(source: AgentModelEvent): boolean;
    add(source: AgentModelEvent): void;
    end(source: SessionSourceEvent): void;
}
