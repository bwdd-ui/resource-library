import type { SandboxApprovalKey } from '../../vendor/cbc-core/node/index.js';
import type { SecurityCenterCommandRule } from '@genie/sandbox-cli/rule-config';
import type { CenterCommandRule } from './sandbox-center-policy-resolver';
import type { SandboxOrchestratorParams } from './sandbox-orchestrator-protocol';
/** Scope a Center ask grant to one rule or to the entire approved script. */
export declare function buildCommandSafetyAskApprovalKey(params: SandboxOrchestratorParams, rule: CenterCommandRule, cwd: string, orderedRules: readonly SecurityCenterCommandRule[] | undefined): SandboxApprovalKey;
