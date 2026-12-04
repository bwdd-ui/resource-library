/**
 * Channel governance command port. Tools, HTTP, and lifecycle adapters call
 * this module. They do not write the governance file themselves.
 */
export { applyPersistedChannelGovernanceCommand } from './agent-home-channel-governance-store';
