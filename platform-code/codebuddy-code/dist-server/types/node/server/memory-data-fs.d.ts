import { type DataFs } from '../data-fs';
/** 该 fs 是否为进程内存兜底实现（served 未配 fs 时的缺省）。 */
export declare function isMemoryDataFs(fs: DataFs | undefined): boolean;
export declare function createMemoryDataFs(): DataFs;
