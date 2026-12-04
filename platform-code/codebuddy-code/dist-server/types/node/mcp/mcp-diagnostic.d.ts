/** Bounded local diagnostics: no URL credentials/query, control characters or known secrets. */
export declare function mcpDiagnosticText(value: unknown): string;
/** Keep errno/cause information without serializing SDK request/response objects or stacks. */
export declare function mcpDiagnosticError(error: unknown): Array<{
    message: string;
    name?: string;
    code?: string | number;
}>;
