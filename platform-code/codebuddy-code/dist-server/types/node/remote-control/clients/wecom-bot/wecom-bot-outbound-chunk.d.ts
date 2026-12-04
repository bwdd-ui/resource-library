/**
 * Split text into proactive WeCom markdown messages (aibot_send_msg).
 *
 * Each chunk is at most `maxBytes` UTF-8 bytes. Same contract as the daemon's WeCom
 * AI Bot outbound path: chunks end on whole lines, a line longer than a chunk is cut
 * on a code-point boundary, and the text itself is not rewritten. A chunk boundary
 * also never leaves Markdown structure half open: a fenced code block it cuts is
 * closed at the end of the chunk and reopened with the same fence line in the next,
 * and a table it cuts repeats its header rows. Nor does a boundary leave a block empty:
 * a table header stays with its first row however wide it is, and a closing fence stays
 * with the code before it. Within the last few hundred bytes of a full chunk, boundaries
 * prefer a paragraph break, then a line that starts a block.
 */
/**
 * Split `text` into chunks of at most `maxBytes` UTF-8 bytes. Text that fits is returned
 * as is; blank text yields no chunk.
 */
export declare function chunkWecomMarkdown(text: string, maxBytes?: number): string[];
