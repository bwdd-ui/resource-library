import type { AgentInputItem, NonStreamRunOptions } from '../../../cbc-shared/node/index.js';
type ErrorHandlers = NonNullable<NonStreamRunOptions<unknown>['errorHandlers']>;
export declare function isProviderRefusalResult(result: {
    rawResponses: {
        output: AgentInputItem[];
    }[];
}): boolean;
export declare function withProviderRefusalHandling<const Options extends object>(options: Options): Options & {
    errorHandlers: ErrorHandlers;
};
export declare function projectProviderRefusalMessage(item: AgentInputItem): AgentInputItem;
export {};
//# sourceMappingURL=provider-refusal.d.ts.map