/**
 * ui 动作的五张宿主 schema，形状逐项照 CC 2.1.316。
 */
import type { KitMountedAct } from '../../kit-host-contract';
import type { Check } from './act-schema';
/** `$.ui.press(target)`。 */
export declare const PRESS_TARGET_SCHEMA: Check;
/** `$.ui.input(target)`。 */
export declare const INPUT_TARGET_SCHEMA: Check;
/** `$.ui.select(target)`。 */
export declare const SELECT_TARGET_SCHEMA: Check;
/** `$.ui.mount(target)`。 */
export declare const MOUNT_TARGET_SCHEMA: Check;
/** 挂载句柄上每个动作的参数（`act` 本身由调用方单独传）。 */
export declare const MOUNTED_ACT_SCHEMA: Readonly<Record<KitMountedAct, Check>>;
//# sourceMappingURL=act-schemas.d.ts.map