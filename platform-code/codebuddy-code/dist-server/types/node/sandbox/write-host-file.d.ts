/**
 * Empty string or zero-length view. Node's writeFile('') always issues
 * write(fd, NULL, 0). Standard kernels return 0; some hardened kernels
 * (Kylin V10 KYSEC) return EFAULT and fail the caller.
 */
export declare function isEmptyFilePayload(data: string | Uint8Array): boolean;
/**
 * Create, truncate, or overwrite a host file. Empty payloads use open('w')
 * and close: that is O_CREAT|O_TRUNC and does not issue a zero-length write.
 * Non-empty payloads keep fs.writeFile. The caller creates missing parents.
 */
export declare function writeHostFile(filePath: string, data: string | Uint8Array): Promise<void>;
