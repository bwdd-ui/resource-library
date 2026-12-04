/**
 * Serial aibot_respond_msg per callback req_id.
 *
 * Official SDK: send one frame, wait for errcode, then send the next.
 * Same stream.id coalesces to the latest full replace. finish=true seals that
 * stream.id only — a new stream.id on the same req_id is a new chat bubble.
 *
 * A frame the server rejects (errcode != 0) rejects its waiters. An intermediate
 * frame that is not acked in time is assumed shown and the queue moves on; a finish
 * frame locks the bubble, so it waits longer and fails when no ack comes.
 *
 * Acks carry only the req_id and come back one per frame, in send order (the official
 * SDK's serial queue relies on this), so a frame that timed out still owes the next
 * ack: each such ack is absorbed before a later frame can be completed by one.
 */
import { type WecomBotWsFrame, type WecomBotWsResponse } from './wecom-bot-types';
export interface WecomRespondJob {
    reqId: string;
    streamId: string;
    content: string;
    finish: boolean;
}
export declare class WecomRespondQueue {
    private readonly send;
    private readonly timeoutMs;
    private readonly logger?;
    private readonly finishTimeoutMs;
    private seq;
    private readonly inFlight;
    private readonly queues;
    /** Acks still owed per req_id by frames that timed out; they must not complete a later frame. */
    private readonly staleAcks;
    /** finish=true seals one stream.id, not the whole req_id. */
    private readonly sealed;
    constructor(send: (frame: WecomBotWsFrame) => void, timeoutMs?: number, logger?: {
        warn(msg: string): void;
    } | undefined, finishTimeoutMs?: number);
    enqueue(job: WecomRespondJob): Promise<void>;
    handleAck(reqId: string, response: WecomBotWsResponse): boolean;
    dispose(): void;
    private pump;
}
