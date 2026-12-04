/**
 * kit 与宿主的连接状态。
 *
 * 宿主先 `prepare(binaryName)`（品牌词进入 realm 只走这一处），再 `install(host, eventsText)`。
 * 没 prepare 就拼不出品牌化的「未安装」报错，所以次序错了报的是内部不变量的文本。
 */
import type { KitHost } from '../kit-host-contract';
import type { KitInstalled } from './contracts';
/** 记下命令名；装好之后不再接受。装好之前可以重记，以最后一次为准。 */
export declare function prepareKit(name: string): void;
/** 装上宿主与事件表：先解析事件表，再看能不能装（第二次装抛 `the kit is installed once`）。 */
export declare function installKit(host: KitHost, eventsText: string): void;
/** 已装好的内容；还没装时抛 `kitNotInstalledText(binaryName)`（`../protocol`）。 */
export declare function installed(): KitInstalled;
//# sourceMappingURL=installed.d.ts.map