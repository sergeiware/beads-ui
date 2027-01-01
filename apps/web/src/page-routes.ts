export const VIEWS = [
  { view: "projects", label: "Projects", path: "projects", group: "Projects" },
  { view: "board", label: "Board", path: "", group: "Project views" },
  { view: "backlog", label: "Backlog", path: "backlog", group: "Project views" },
  { view: "sprints", label: "Sprints", path: "sprints", group: "Project views" },
  { view: "roadmap", label: "Roadmap", path: "roadmap", group: "Project views" },
  { view: "analytics", label: "Analytics", path: "analytics", group: "Project views" },
  { view: "review", label: "Review", path: "review", group: "Work coordination" },
  { view: "queue", label: "Queue", path: "queue", group: "Work coordination" },
  { view: "sessions", label: "Sessions", path: "sessions", group: "Work coordination" },
  { view: "digest", label: "Digest", path: "digest", group: "Work coordination" },
] as const;

export const DIGEST_DOCUMENT_PATH = "api/digest";
export const ISSUE_PATH = /^issues\/[^/]+$/;
export const HELD_PATH = "held";

export function isPagePath(pathname: string): boolean {
  const path = pathname.replace(/^\//, "").replace(/\/$/, "");
  return VIEWS.some((entry) => entry.path === path) || path === HELD_PATH || ISSUE_PATH.test(path);
}
