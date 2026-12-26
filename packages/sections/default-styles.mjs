import postcss from "postcss";

/** The board's basic classes the sections use, and so bring along. */
export const BORROWED = ["bu-button", "bu-dim", "bu-id", "bu-read-error"];

const named = (text) => [...text.matchAll(/var\((--bu-[a-z0-9-]+)/g)].map(([, name]) => name);

const borrowed = (selector) =>
  BORROWED.some((name) => new RegExp(`^\\.${name}(?![\\w-])[^\\s]*$`).test(selector));

/**
 * The part of `shared` that `sections` needs, at zero specificity: the borrowed classes, and each
 * token either of them reads. Whatever the app sets itself wins.
 */
export function defaultStyles(sections, shared) {
  const sheets = shared.map((text) => postcss.parse(text));
  const rules = [];
  for (const sheet of sheets) {
    sheet.each((node) => {
      if (node.type !== "rule") return;
      const own = node.selectors.filter(borrowed);
      if (own.length === 0) return;
      rules.push(node.clone({ selectors: own.map((one) => `:where(${one})`) }));
    });
  }
  const values = new Map();
  for (const sheet of sheets) {
    sheet.walkDecls(/^--bu-/, (decl) => {
      values.set(decl.prop, [...(values.get(decl.prop) ?? []), decl.value]);
    });
  }
  const needed = new Set();
  const visit = (name) => {
    if (needed.has(name)) return;
    if (!values.has(name)) throw new Error(`no style sheet sets ${name}`);
    needed.add(name);
    for (const value of values.get(name)) named(value).forEach(visit);
  };
  named([sections, ...rules.map(String)].join("\n")).forEach(visit);

  const tokens = sheets.flatMap((sheet) => {
    const kept = sheet.clone();
    kept.walkComments((comment) => comment.remove());
    kept.walkDecls((decl) => {
      if (!needed.has(decl.prop)) decl.remove();
    });
    kept.walkRules((rule) => {
      if (rule.nodes.length === 0) rule.remove();
      else rule.selector = `:where(${rule.selector})`;
    });
    kept.walkAtRules((rule) => {
      if (!rule.nodes?.length) rule.remove();
    });
    return kept.nodes.map(String);
  });
  return [...tokens, ...rules.map(String)].map((rule) => rule.trim()).join("\n\n");
}
