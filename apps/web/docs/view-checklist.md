# apps/web View Checklist

Every view routed by `apps/web/src/page-routes.ts` that the page tester must check on desktop (`1280px`) and phone (`390px`) in both light and dark themes.

## Global Checks (every view)

- Response headers on HTML and `/api/*` include `content-security-policy` (`default-src 'self'; base-uri 'self'; frame-ancestors 'self'; object-src 'none'`), `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, and `cache-control: no-store`.
- No horizontal overflow at `390px` or `1280px`.
- Theme toggle (light and dark) switches surfaces, borders, and text contrast cleanly without unreadable labels.
- Sidebar / navigation trigger opens cleanly on phone and shows active route on desktop.
- Zero uncaught console errors or failed `/api/*` requests during normal navigation.

## Project Views

### Projects (`/projects`, view `projects`)
- Lists every open repository store with health and item counts.
- Clicking a project narrows subsequent views with `?store=<repo>`.

### Board (`/`, view `board`)
- Renders status columns (`open`, `in_progress`, `blocked`, `closed`) with issue cards and counts.
- Drag/drop or status change sends a same-origin write with `X-Magist` and updates the board.
- Empty store state displays a clear empty notice instead of a blank frame.

### Backlog (`/backlog`, view `backlog`)
- Renders prioritized list with priority and status badges, filterable by store.
- Priority edits persist and re-order cleanly.

### Sprints (`/sprints`, view `sprints`)
- Renders sprint selector (`?sprint=...`) and scoped sprint items.
- Switching sprints updates URL query and item list without full page reload.

### Roadmap (`/roadmap`, view `roadmap`)
- Renders epic/milestone hierarchy and progress indicators.
- Expanding/collapsing groups stays aligned at both `1280px` and `390px`.

### Analytics (`/analytics`, view `analytics`)
- Renders summary metrics and charts with legible labels in both light and dark themes.

## Work Coordination Views

### Review (`/review`, view `review`)
- Filter box and review queue use full width when no item is selected on `1280px` desktop (no empty half-page gap).
- Selecting an item opens its detail pane cleanly; clearing selection restores full-width layout.
- Curation section below aligns with the review section in both light and dark themes at `1280px` and `390px`.

### Queue (`/queue`, view `queue`)
- Renders filterable work queue (`?blocked=...` and filter state preserved in URL query).
- Filter changes update rows immediately without layout shift.

### Sessions (`/sessions`, view `sessions`)
- Lists active/recent sessions and hosted session status cleanly at both `1280px` and `390px`.

### Digest (`/digest`, view `digest`)
- Opens from Work coordination under the app's base path.
- Shows the document in the selected theme, with a single scrolling area and links that open in new tabs.
- Explains an unset path or missing file, and shows the file date with a stale notice when it is older than 36 hours.

## Detail Routes

### Issue Detail (`/issues/:id`, pattern `issues/<id>`)
- Displays full issue title, status, priority, description, dependencies, and comments.
- Inline field edits and comments require same-origin write headers and reflect immediately.

### Held Document Detail (`/held`, path `held?path=...` or `held?id=...`)
- Renders held decision/review document content cleanly with readable typography in light and dark themes.
- Missing or invalid document path returns a clear in-page error state.
