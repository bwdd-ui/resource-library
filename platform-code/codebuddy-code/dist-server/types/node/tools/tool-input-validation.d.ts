import type { Options, ValidateFunction } from 'ajv';
/** Keep legacy schemas on Draft-07; newer MCP schemas declare their dialect. */
export declare function createToolInputAjv(schema: object, options: Options): Promise<import("ajv/dist/core").default>;
/** Same non-coercing JSON Schema validation for registration and folded input. */
export declare function compileToolInputValidator(schema: object): Promise<ValidateFunction>;
export declare function validateToolInput(name: string, schema: object, input: unknown): Promise<void>;
/**
 * Why a PreToolUse hook's rewritten input does not fit a JSON Schema, if it does not
 * (#167309). Keys the schema does not declare are not an error here.
 * No schema, or one that cannot be compiled, is not checked: the tool keeps its own
 * handling of its input.
 */
export declare function checkHookRewriteAgainstSchema(schema: unknown, input: unknown): Promise<string | undefined>;
/**
 * Why a PreToolUse hook's rewrite does not fit a tool's own schema, if it does not (#167309):
 * the tool's `parameters` as declared (a zod schema, one awaiting conversion, a dynamic one,
 * or JSON Schema). A tool without a usable schema is not checked. Unknown keys are not an error.
 */
export declare function checkHookRewriteForTool(tool: {
    parameters?: unknown;
    __pendingZodSchema?: unknown;
}, input: unknown): Promise<string | undefined>;
