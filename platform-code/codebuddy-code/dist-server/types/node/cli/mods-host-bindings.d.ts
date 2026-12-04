import { type Session } from '../../vendor/cbc-core/node/index.js';
import type { Mods } from '../../vendor/cbc-plugins/node/index.js';
type Bindings = Pick<Mods.HostBindings, 'model' | 'messages' | 'turns' | 'repo' | 'surface' | 'surfaces' | 'settings' | 'abortTurn' | 'version' | 'copy' | 'mcpCall' | 'mcpConnect' | 'modelComplete' | 'modelFork' | 'authorize' | 'composeSections' | 'composeInput' | 'append' | 'send' | 'notify'>;
/** Official `SessionVersion` of a version string. */
export declare function sessionVersionOf(version: string, builtAt?: string): {
    version: string;
    base?: string;
    builtAt?: string;
};
/** `cwd` is where the repo is looked up: the process's by default, the owning session's for a host that serves several. */
export declare function createModsHostBindings(getSession: () => Session, isInteractive: () => boolean, cwd?: () => string): Bindings;
export {};
