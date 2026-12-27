// @vitest-environment node
import { readFileSync } from "node:fs";
import { TOKENS } from "@beads-ui/core";
import { describe, expect, it } from "vitest";
import { tokenProperty } from "../src/index.ts";

const css = readFileSync(new URL("../src/theme.css", import.meta.url), "utf8");
const OKLCH = String.raw`oklch\([^)]*\)`;

/** The WCAG relative luminance of `oklch(l c h)`, clipped to sRGB. */
function luminance([l, c, h]: readonly number[]): number {
  if (l === undefined || c === undefined || h === undefined) throw new Error("not an oklch value");
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (value: number) => Math.min(1, Math.max(0, value));
  return (
    0.2126 * clip(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short) +
    0.7152 * clip(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short) +
    0.0722 * clip(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short)
  );
}

/** A token's first declaration, as the luminance of its light and its dark value. */
function luminances(token: string): [number, number] {
  const found = new RegExp(
    `--bu-${token}:\\s*light-dark\\(oklch\\(([^)]*)\\), oklch\\(([^)]*)\\)\\)`,
  ).exec(css);
  const parts = (value: string | undefined) => (value ?? "").split(" ").map(Number);
  return [luminance(parts(found?.[1])), luminance(parts(found?.[2]))];
}

function contrast(one: number, other: number): number {
  return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
}

describe("theme.css", () => {
  it("should give every core token an oklch value for light and one for dark", () => {
    const missing = TOKENS.filter((token) => {
      const declaration = new RegExp(
        `${tokenProperty(token)}:\\s*light-dark\\(\\s*${OKLCH}\\s*,\\s*${OKLCH}\\s*\\)`,
      );
      return !declaration.test(css);
    });

    expect(missing).toEqual([]);
  });

  it.each(["text-default", "text-dim", "warning", "error", "control", "conflict"])(
    "should give %s the 4.5:1 of body text on every surface text sits on, light and dark",
    (token) => {
      const text = luminances(token);
      const low = ["page", "surface-card", "surface-header", "surface-hover"].flatMap((surface) => {
        const under = luminances(surface);
        return [0, 1].flatMap((scheme) => {
          const ratio = contrast(text[scheme] ?? 0, under[scheme] ?? 0);
          return ratio < 4.5 ? [`${surface} ${scheme === 0 ? "light" : "dark"} ${ratio}`] : [];
        });
      });

      expect(low).toEqual([]);
    },
  );

  it("should let the root pin light or dark, and raise contrast on request", () => {
    expect(css).toMatch(/:root\[data-theme="light"\]\s*\{\s*color-scheme:\s*light;/);
    expect(css).toMatch(/:root\[data-theme="dark"\]\s*\{\s*color-scheme:\s*dark;/);
    expect(css).toMatch(/@media \(prefers-contrast: more\)/);
    expect(css).toMatch(/:root\[data-contrast="more"\]/);
  });
});
