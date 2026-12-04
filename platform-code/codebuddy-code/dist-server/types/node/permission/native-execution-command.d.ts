/** Match the macOS osascript exception in a single, literal POSIX command. */
export declare function matchNativeExecutionCommand(command: string, platform: NodeJS.Platform): {
    programName: 'osascript';
} | undefined;
