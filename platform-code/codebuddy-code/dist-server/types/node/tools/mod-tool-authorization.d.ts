import { type Session } from '../../vendor/cbc-core/node/index.js';
import type { Tool } from './tool-protocol';
type CallableModTool<TResult> = Pick<Tool<any, Session>, 'parameters' | 'needsApproval'> & {
    execute: (...args: Parameters<Tool<any, Session>['execute']>) => TResult | Promise<TResult>;
};
export declare function invokeApprovedModTool<TResult>(session: Session, name: string, input: Record<string, unknown>, signal: AbortSignal, tool: CallableModTool<TResult>): Promise<{
    result: TResult;
}>;
export {};
