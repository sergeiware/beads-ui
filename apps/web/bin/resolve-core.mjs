const CORE = new URL("../../../plugins/magist/core/src/", import.meta.url);

export async function resolve(specifier, context, next) {
  if (specifier === "@magist/core") return next(new URL("index.ts", CORE).href, context);
  if (specifier.startsWith("@magist/core/")) {
    return next(new URL(specifier.slice("@magist/core/".length), CORE).href, context);
  }
  if (
    context.parentURL?.startsWith(CORE.href) &&
    /^\.\.?\//.test(specifier) &&
    specifier.endsWith(".js")
  ) {
    return next(new URL(`${specifier.slice(0, -3)}.ts`, context.parentURL).href, context);
  }
  return next(specifier, context);
}
