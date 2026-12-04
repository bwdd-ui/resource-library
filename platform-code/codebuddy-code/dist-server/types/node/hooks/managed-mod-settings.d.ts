/**
 * Where the organization's managed settings live on this machine: `CODEBUDDY_MANAGED_SETTINGS_DIR`, else the
 * system directory of the product. Output styles use the same root.
 */
export declare function managedSettingsDirectory(): string | undefined;
export type ManagedDocument = {
    readonly kind: 'none';
} | {
    readonly kind: 'invalid';
    readonly reason: string;
} | {
    readonly kind: 'present';
    readonly document: Record<string, unknown>;
};
/** `managed-settings.json`, then every `managed-settings.d/*.json` in alphabetical order, merged. */
export declare function readManagedSettingsFiles(directory?: string | undefined): Promise<ManagedDocument>;
/** A Team/Enterprise sign-in: the account's edition is an enterprise one, or it belongs to an enterprise. */
export declare function isEnterpriseSession(): boolean;
/** `prependPlugins` / `appendPlugins` from the user's own settings, which only an unmanaged personal session honors. */
export declare function readUserOrderLists(): Promise<{
    prepend?: string[];
    append?: string[];
}>;
