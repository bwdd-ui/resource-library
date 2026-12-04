import { Mods } from '../../vendor/cbc-plugins/node/index.js';
/** Use the registered address and its owner when describing an MCP tool to Mods. */
export declare function modsToolProvider(name: string, runtime?: Partial<Pick<Mods.ModsRuntime, 'listMods'>>): Mods.Origin;
