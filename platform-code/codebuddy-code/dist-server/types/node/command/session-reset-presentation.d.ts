import type { Session } from '../../vendor/cbc-core/node/index.js';
/** Keep existing terminal output when the TUI first switches to this fresh session. */
export declare function preserveTerminalOnSessionReset(session: Session): void;
/** Consume the hint so later /resume and ordinary redraws retain their usual behavior. */
export declare function consumePreservedTerminalOnSessionReset(session: Session): boolean;
