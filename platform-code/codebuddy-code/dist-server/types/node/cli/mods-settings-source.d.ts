import { SettingsScope } from '../settings/settings-protocol';
/**
 * The settings source of a Mod's `$.settings.read({ source })` (official `SettingsSource`: `user`,
 * `project`, `local`, `flag`, `policy`) as cbc's scope.
 *
 * `policy` is the organization's managed settings, which cbc has no file for: a source with no file
 * answers `{}`, so it maps to `null`. cbc's own scope names stay accepted. `undefined` is the merge of
 * every source; any other name is rejected.
 */
export declare function modSettingsScope(source: string | undefined): SettingsScope | null | undefined;
