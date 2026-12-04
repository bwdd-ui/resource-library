import { type AgentHomeChannelMessage } from './agent-home-directory';
export declare const CHANNEL_PAGE_BYTES: number;
export interface ChannelTranscriptPage {
    messages: AgentHomeChannelMessage[];
    before: string | null;
    after: string;
    hasMore: boolean;
    reset: boolean;
}
export declare function readChannelTranscriptPage(file: string, options?: {
    before?: string;
    after?: string;
}): Promise<ChannelTranscriptPage>;
