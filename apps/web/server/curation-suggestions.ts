import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { type CurationSuggestion, parseSuggestions, parseToml } from "@beads-ui/core";
import { readUserConfig } from "./config.ts";
import type { ApiContext } from "./routes.ts";

/** The `beads-ui.toml` table that names where other tools leave their suggestions. */
export const CURATION_TABLE = "curation";

/** What one read of a store's suggestion file gave. */
export interface SuggestionRead {
  suggestions: CurationSuggestion[];
  /** Why the file, or a line of it, was not read. */
  problems: string[];
}

const NOTHING: SuggestionRead = { suggestions: [], problems: [] };

/** `[curation] suggestions`: a folder, absolute or under `~`; unset reads no file. */
function folderOf(text: string, home: string): { folder?: string; problem?: string } {
  const parsed = parseToml(text);
  if (!parsed.ok) return {};
  const table = parsed.value[CURATION_TABLE];
  if (typeof table !== "object" || table === null || !("suggestions" in table)) return {};
  const { suggestions } = table;
  if (typeof suggestions === "string") {
    const folder = suggestions.replace(/^~(?=\/)/, home);
    if (isAbsolute(folder)) return { folder };
  }
  return { problem: "curation.suggestions must be a folder, absolute or starting with ~/" };
}

/**
 * The suggestions another tool left for a store, in `<store name>.jsonl` of the folder the user's
 * own `beads-ui.toml` names. Read at every call, and never written.
 */
export async function readSuggestions(
  context: Pick<ApiContext, "dispatches">,
  repository: string,
): Promise<SuggestionRead> {
  const env = context.dispatches.configEnv;
  const user = await readUserConfig(env);
  if (user.kind !== "file") return NOTHING;
  const { folder, problem } = folderOf(user.text, env.home ?? homedir());
  if (problem !== undefined) return { suggestions: [], problems: [problem] };
  if (folder === undefined) return NOTHING;
  const name = repository.split("/").pop() ?? repository;
  try {
    return parseSuggestions(await readFile(join(folder, `${name}.jsonl`), "utf8"));
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    return code === "ENOENT" ? NOTHING : { suggestions: [], problems: [String(code ?? error)] };
  }
}
