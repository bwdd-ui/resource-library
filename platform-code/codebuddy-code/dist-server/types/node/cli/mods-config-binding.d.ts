import { type Session } from '../../vendor/cbc-core/node/index.js';
import type { Mods } from '../../vendor/cbc-plugins/node/index.js';
/**
 * `$.config.set` core: the `/config set` writer, for a value the hooks already settled.
 * A key no row has is rejected; a value of the wrong kind for the row is a `{ deny }`.
 */
export declare function createModsConfigBinding(getSession: () => Session): NonNullable<Mods.HostBindings['setConfig']>;
