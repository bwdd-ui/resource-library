import type { TelemetryClientInfo } from '../../vendor/cbc-core/node/index.js';
/** Shared attribution for telemetry events and LLM request headers. */
export declare function resolveFeatureModule(clientInfo: Pick<TelemetryClientInfo, 'featureModule' | 'ideType' | 'ideName'>): string | undefined;
