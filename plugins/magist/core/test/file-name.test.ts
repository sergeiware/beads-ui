import { describe, expect, test } from "claude-code/testing";
import { boardFileName, sessionFileName } from "../src/index.js";

describe("registry and board file names", () => {
  const deep = `/home/user/${"projects-".repeat(14)}/myproject/.worktrees`;

  test("keeps a short id as it is", () => {
    expect(sessionFileName("session-1")).toBe("session-1.json");
  });

  test("gives two long paths that differ only past the cut their own files", () => {
    const names = ["session-1", "session-2"].map((tree) => boardFileName(`${deep}/${tree}`));
    expect(new Set(names).size).toBe(2);
    for (const name of names) expect(name.length).toBeLessThanOrEqual(125);
  });
});
