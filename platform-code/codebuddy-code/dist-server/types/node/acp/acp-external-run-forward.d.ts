import { type Session } from '../../vendor/cbc-core/node/index.js';
/**
 * Attach ACP streaming to a run started outside an ACP prompt, such as a
 * channel message or scheduled task. The broadcast lease follows the physical
 * run and is released when that run returns to idle.
 */
export declare function ensureExternalTurnAcpStream(session: Session): void;
