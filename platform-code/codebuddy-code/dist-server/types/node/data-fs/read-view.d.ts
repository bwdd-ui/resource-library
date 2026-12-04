import type { DataFs } from './index';
/** Decorate discovery reads only; the mounted filesystem remains the settings/write identity. */
export declare function withDataFsReadView<A>(source: DataFs, view: DataFs, read: () => A): A;
/** Nested work in a different session must resolve its own provider, never the outer view. */
export declare function dataFsReadView(source: DataFs): DataFs;
