import { type Session } from '../../vendor/cbc-core/node/index.js';
import { Mods } from '../../vendor/cbc-plugins/node/index.js';
export interface FunctionalHookBindingContext {
    getSession(): Session;
    cwd(): string;
    report(message: string): void;
    pluginRoots?: readonly string[];
    /** `config.describe` through the hooks that answer it: a row's label / description / visibility. */
    describeConfig?(input: {
        key: string;
        label: string;
        isHidden: boolean;
        provider: {
            plugin: string;
            tier: string;
        };
    }): Promise<{
        label?: string;
        description?: string;
        isHidden?: boolean;
    } | undefined>;
}
/** Server bindings resolve the owning session at invocation time, never getCurrent(). */
export declare function createFunctionalHookBindings(host: FunctionalHookBindingContext): Mods.HostBindings;
