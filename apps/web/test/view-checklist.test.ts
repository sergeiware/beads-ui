import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { HELD_PATH, VIEWS } from "../src/page-routes.ts";

describe("the page tester view checklist", () => {
  it("should document every routed view plus issue and held detail routes", async () => {
    const checklist = await readFile(new URL("../docs/view-checklist.md", import.meta.url), "utf8");
    for (const entry of VIEWS) {
      expect(checklist).toContain(`view \`${entry.view}\``);
      const expectedPath = entry.path === "" ? "`/`" : `\`/${entry.path}\``;
      expect(checklist).toContain(expectedPath);
    }
    expect(checklist).toContain("/issues/:id");
    expect(checklist).toContain(`\`/${HELD_PATH}\``);
  });
});
