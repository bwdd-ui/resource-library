import { type LookupFunction } from '../utils/network-address-utils';
/** Use the same policy before a request and for the actual socket's DNS lookup. */
export declare function createMediaImageLookup(url: URL, resolve?: LookupFunction): LookupFunction;
/** Download image bytes without forwarding model API credentials to the storage host. */
export declare function downloadMediaImage(url: string, signal?: AbortSignal): Promise<{
    buffer: Buffer;
    contentType: string | undefined;
}>;
