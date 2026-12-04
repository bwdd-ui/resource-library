/**
 * What a hook threw, as the engine reports it: the official `errorKind`, and the text that `errorChars`
 * counts and the skip reason shows (API-ALIGNMENT: the `.catch` 答了的抛错 row).
 */
export interface ThrownReport {
    readonly kind: string;
    readonly text: string;
}
/**
 * The report of what a hook threw. `viaBypass`: it reached the engine back through the `next` of an
 * earlier registration of the same plugin that its matcher passed by. Official: that `next` hands the
 * failure into the plugin's realm, and the matcher passes on that realm's `Error` as it is, so the engine
 * sees no `Error` of its own (`unknown`) and reads the error's whole text (`${name}: ${message}`, the name
 * as it was thrown, whatever its spelling).
 */
export declare function thrownReportOf(value: unknown, viaBypass: boolean): ThrownReport;
//# sourceMappingURL=thrown-report.d.ts.map