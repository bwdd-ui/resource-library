import { Mods } from '../../vendor/cbc-plugins/node/index.js';
type Candidate = NonNullable<Mods.BootstrapResult['optionCandidates']>[number];
/** Compare public options per known module, including candidates that failed before registration. */
export declare function watchModUserConfig(input: {
    subscribe(listener: () => void): {
        dispose(): void;
    };
    current(): Mods.BootstrapResult | undefined;
    read(mod: Candidate): Promise<Readonly<Record<string, unknown>>>;
    reload(names: string[]): Promise<Mods.BootstrapResult | undefined>;
    report(name: string, text: string): void;
    logError?(text: string): void;
}): () => void;
export {};
