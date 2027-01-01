import { constants } from "node:fs";
import { open } from "node:fs/promises";
import type { ServerResponse } from "node:http";

const STALE_AFTER_MS = 36 * 60 * 60 * 1000;
const BODY_TAG = /<body\b(?:[^>"']|"[^"]*"|'[^']*')*>|$/i;

function notice(message: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Digest</title></head><body style="color-scheme: light dark; font: 1rem/1.5 system-ui; margin: 0; padding: 1.5rem; background: Canvas; color: CanvasText"><h1 style="font-size: 1.5rem; margin: 0 0 .5rem">Digest</h1><p style="margin: 0">${message}</p></body></html>`;
}

async function documentHtml(path: string | undefined, now: number): Promise<string> {
  if (path === undefined) return notice("Digest file path is not configured.");
  try {
    const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      const info = await file.stat();
      if (!info.isFile()) return notice("Digest file could not be read.");
      const html = await file.readFile("utf8");
      if (now - info.mtimeMs <= STALE_AFTER_MS) return html;
      const updated = info.mtime.toISOString();
      const warning = `<p role="note" style="font: 1rem/1.5 system-ui; color-scheme: light dark; background: Canvas; color: CanvasText; border: 1px solid GrayText; border-radius: .5rem; margin: 1rem; padding: .75rem">Stale digest · Updated <time datetime="${updated}">${updated.slice(0, 16).replace("T", " ")} UTC</time></p>`;
      return html.replace(BODY_TAG, (body) => body + warning);
    } finally {
      await file.close();
    }
  } catch (error) {
    return notice(
      (error as NodeJS.ErrnoException).code === "ENOENT"
        ? "Digest file is missing."
        : "Digest file could not be read.",
    );
  }
}

function themed(html: string, theme: string | null): string {
  if (theme !== "light" && theme !== "dark") return html;
  const rules = html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (sheet) =>
    sheet.replace(/\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)/gi, (_, wanted: string) =>
      wanted.toLowerCase() === theme ? "(min-width: 0px)" : "(max-width: 0px)",
    ),
  );
  const scheme = `<style>:root, body { color-scheme: ${theme} !important }</style>`;
  return rules.replace(/<\/head>|<body\b|$/i, (found) => scheme + found);
}

export async function sendDigest(
  response: ServerResponse,
  path: string | undefined,
  now: number,
  theme: string | null,
): Promise<void> {
  const document = themed(await documentHtml(path, now), theme);
  const html = document.replace(/<\/body\s*>/gi, "");
  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "content-length": Buffer.byteLength(html),
    "content-security-policy":
      "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; sandbox allow-same-origin allow-popups allow-popups-to-escape-sandbox",
    "referrer-policy": "no-referrer",
    "cache-control": "no-store",
  });
  response.end(html);
}
