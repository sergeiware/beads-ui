# App sections

Whole page sections that several apps show from one source. `CurationReview` is the first.

## Use

```json
"@sergeiwallace/app-sections": "git+https://github.com/sergeiware/beads-ui.git#sections-v0.0.0"
```

Replace the tag with the newest `sections-v` tag of the repository. Commit your lock file: it pins the commit behind the tag. React 19 comes from your app.

```tsx
import { CurationReview, type CurationSource } from "@sergeiwallace/app-sections";
import "@sergeiwallace/app-sections/sections.css";
```

A section fetches nothing itself. Your app passes in one object, here a `CurationSource`, that reads the data and sends each decision. The package holds no data and no address.

## Look

The style sheet reads the board's `--bu-` variables. Each has a default at zero specificity, so a value your app sets wins:

```css
:root {
  color-scheme: light dark;
  --bu-accent: teal;
  --bu-surface-card: canvas;
}
```

The defaults have a light and a dark value. They follow `color-scheme`, so set it on your root.

## Versions

A change on the main branch that alters the package makes a new tag by itself. A `feat` commit raises the minor part, a breaking one the major part, anything else the patch part. An app moves to a new tag with its own pull request and its own tests.

Dependabot can open that pull request. It compares only tags with the same prefix, so the other tags of this repository do not matter:

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: daily
    allow:
      - dependency-name: "@sergeiwallace/app-sections"
```
