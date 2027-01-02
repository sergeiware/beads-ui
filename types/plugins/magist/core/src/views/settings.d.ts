import type { BandSettings } from "./band.js";
import { type PanelSettings } from "./panel.js";
import { type SurfaceSetting } from "./surfaces.js";
export interface SettingOption {
    value: string;
    label: string;
}
export type SettingRow = {
    key: string;
    label: string;
    kind: "number";
    value: string;
    hint: string;
} | {
    key: string;
    label: string;
    kind: "choice";
    value: string;
    options: SettingOption[];
    hint: string;
};
export interface SettingsView {
    rows: SettingRow[];
}
/** A view whose surfaces Settings sets (D-35): its id, its name and its setting now. */
export interface SurfaceRow {
    view: string;
    label: string;
    setting: SurfaceSetting;
}
/** The key of a view's surfaces row; the view's id follows it. */
export declare const SURFACE_ROW_PREFIX = "settings:surfaces:";
/** A row indicator Settings switches (D-41): its legend line and whether it is on. */
export interface IndicatorRow {
    id: string;
    glyph: string;
    ascii: string;
    label: string;
    on: boolean;
}
/** The key of an indicator's switch row; the indicator's id follows it. */
export declare const INDICATOR_ROW_PREFIX = "settings:indicator:";
/**
 * The rows at a width: `width` bounds every option label, so a `Select` and its label fit the
 * view. The band's parts and order are drawn by the band settings' own rows beside these.
 */
export declare function settingsView(panel: PanelSettings, band: BandSettings, width: number, surfaces?: readonly SurfaceRow[], indicators?: readonly IndicatorRow[]): SettingsView;
