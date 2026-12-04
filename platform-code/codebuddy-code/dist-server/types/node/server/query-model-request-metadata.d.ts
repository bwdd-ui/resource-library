import { Effect } from 'effect';
import { Settings } from './services';
/** Resolve the host's allowlist in the activated query's settings/root scope. */
export declare const queryModelRequestMetadata: (meta: Record<string, unknown> | null | undefined) => Effect.Effect<import("../../vendor/cbc-core/node/index.js").TurnModelRequestMetadata, never, Settings>;
