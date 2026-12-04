import type { Settings } from '../settings/settings-protocol';
/**
 * Settings keys that are safe to expose via /config get/set and `$.config.list()`.
 * Excludes sensitive keys like apiKeyHelper, gateway.password, etc.
 */
export declare const CONFIGURABLE_KEYS: (keyof Settings)[];
