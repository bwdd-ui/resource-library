/**
 * Auto mode's allow-rule coverage check.
 *
 * Dangerous broad rules are stripped separately (auto-mode-allow-filter). A
 * NARROW command rule that remains must still not vouch for a command the
 * matcher cannot fully see. The matcher splits compound commands (`&&`, `;`,
 * `|`, newlines) and requires every part to match, but it does not look inside command
 * substitution, process substitution or PowerShell subexpressions/script
 * blocks — so `git:*` would otherwise approve `git log $(rm -rf ~)`. It also
 * splits PowerShell commands with bash syntax, so quoting that PowerShell
 * reads differently can hide where one command ends and the next begins. In
 * auto mode such a command skips narrow rules and is sent to the reviewer
 * instead. Other modes keep their existing behaviour.
 */
export type ShellDialect = 'bash' | 'powershell';
/**
 * Whether a shell command contains a construct that runs another command the
 * rule matcher cannot see, or quoting the matcher may read differently from
 * the shell. Text inside single quotes is literal and ignored.
 *
 * - bash: `$(…)`, backticks, process substitution `<(…)` / `>(…)`, and ANSI-C
 *   quoting `$'…'` (its escaped quote can end the string elsewhere for the
 *   matcher);
 * - powershell: subexpressions `$(…)` / `@(…)`, grouping `(…)`, script blocks
 *   `{…}`, the call operator `&`, the backtick escape, here-strings, block
 *   comments, typographic quotes, and a backslash before a quote, separator or
 *   line break (an escape for the bash-syntax matcher, literal in PowerShell).
 */
export declare function hasHiddenCommandExecution(command: string, dialect?: ShellDialect): boolean;
/** Whether a permission rule grants the whole tool (`Bash`, `Bash(*)`) rather than specific arguments. */
export declare function isWholeToolRule(permission: string): boolean;
