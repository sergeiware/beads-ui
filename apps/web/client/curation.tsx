import { CurationRefusal, CurationReview, type CurationSource } from "@sergeiwallace/app-sections";
import { ApiFailure, api } from "./api.ts";

export const curationSource: CurationSource = {
  list: async () => {
    const read = await api.curation();
    return {
      rows: read.tasks,
      problems: read.failures.map(
        ({ source, detail }) => `${source} could not be read${detail ? `: ${detail}` : ""}`,
      ),
    };
  },
  read: async (repo, id) => (await api.curationIssue({ id, repository: repo })).issue,
  decide: async (repo, id, decision) => {
    try {
      await api.curate({ id, repository: repo }, decision);
    } catch (error) {
      if (!(error instanceof ApiFailure)) throw error;
      const { kind } = error.error;
      if (kind !== "stale" && kind !== "invalid") throw error;
      throw new CurationRefusal(error.message, kind === "stale");
    }
  },
};

/** The curation suggestions as this app shows them; a page mounts it with this one element. */
export function CurationSection({
  issueHref,
}: {
  issueHref(task: { task: string; repo: string }): string | undefined;
}) {
  return (
    <CurationReview
      source={curationSource}
      issueHref={({ repo, issue }) => issueHref({ task: issue.id, repo })}
    />
  );
}
