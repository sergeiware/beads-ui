import type { NavEntry } from "./nav.js";
/** The two terminal surfaces a view draws on: the band above the prompt and the pane. */
export declare const SURFACE_IDS: readonly ["band", "pane"];
export type SurfaceId = (typeof SURFACE_IDS)[number];
/** A view's surfaces: both (the default), or one of them alone. */
export declare const SURFACE_SETTINGS: readonly ["both", "band", "pane"];
export type SurfaceSetting = (typeof SURFACE_SETTINGS)[number];
export declare const SURFACE_LABELS: Readonly<Record<SurfaceSetting, string>>;
/** `[surfaces]` and the Settings changes over it: one setting per view id. */
export type SurfaceOverrides = Readonly<Record<string, SurfaceSetting>>;
export declare const isSurfaceSetting: (value: unknown) => value is SurfaceSetting;
/** A view's setting: the override for its id, else its entry's own, else both. */
export declare const surfaceOf: (entry: NavEntry, overrides: SurfaceOverrides) => SurfaceSetting;
export declare const drawsOn: (setting: SurfaceSetting, surface: SurfaceId) => boolean;
/** The entries `surface` draws, in their order. */
export declare const entriesOn: <E extends NavEntry>(entries: readonly E[], surface: SurfaceId, overrides: SurfaceOverrides) => E[];
/** Reads the stored Settings changes, dropping any value that is not a surface setting. */
export declare function surfaceOverridesOf(value: unknown): Record<string, SurfaceSetting>;
