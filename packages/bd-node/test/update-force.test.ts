import { afterEach, describe, expect, it } from "vitest";
import { createBdClient } from "../src/index.ts";
import { type StubBd, stubBd } from "./stub.ts";

const stubs: StubBd[] = [];
afterEach(async () => {
  for (const stub of stubs.splice(0)) await stub.remove();
});

describe("a forced update through a stub bd", () => {
  it("should pass --force after the status guard when the update releases an abandoned claim", async () => {
    const stub = await stubBd({});
    stubs.push(stub);
    const client = createBdClient({ cwd: stub.dir, env: stub.env });
    const result = await client.update(
      "BU-abc",
      { assignee: "", status: "open" },
      { ifStatus: "in_progress", force: true },
    );
    expect(result).toEqual({ kind: "ok", value: undefined });
    expect(await stub.calls()).toEqual([
      "update BU-abc --status open --assignee= --if-status in_progress --force --json",
    ]);
  });

  it("should refuse before running bd when --force is asked for beside the assignee guard", async () => {
    const stub = await stubBd({});
    stubs.push(stub);
    const client = createBdClient({ cwd: stub.dir, env: stub.env });
    expect(() =>
      client.update("BU-abc", { assignee: "" }, { ifAssignee: "holder", force: true }),
    ).toThrow(RangeError);
    expect(await stub.calls()).toEqual([]);
  });
});

describe("an update held to one revision through a stub bd", () => {
  it("should pass the parent, the metadata object and the revision guard", async () => {
    const stub = await stubBd({});
    stubs.push(stub);
    const client = createBdClient({ cwd: stub.dir, env: stub.env });
    await client.update(
      "BU-abc",
      { parent: "BU-def", metadata: { note: { seen: 1 } } },
      { ifRevision: "42" },
    );
    await client.update("BU-abc", { parent: "" }, { ifRevision: "43" });
    await client.relate("BU-abc", "BU-def");
    expect(await stub.calls()).toEqual([
      'update BU-abc --parent=BU-def --metadata={"note":{"seen":1}} --if-revision=42 --json',
      "update BU-abc --parent= --if-revision=43 --json",
      "dep add BU-abc BU-def --type=relates-to --json",
    ]);
  });

  it("should refuse a revision that is not a number before running bd", async () => {
    const stub = await stubBd({});
    stubs.push(stub);
    const client = createBdClient({ cwd: stub.dir, env: stub.env });
    expect(() => client.update("BU-abc", { parent: "" }, { ifRevision: "--force" })).toThrow(
      RangeError,
    );
    expect(await stub.calls()).toEqual([]);
  });
});
