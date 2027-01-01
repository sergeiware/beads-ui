import { randomBytes } from "node:crypto";
import { mkdir, readFile, utimes, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { Duplex } from "node:stream";
import { securityHeaders } from "@tailnet-app-kit/core/member";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { type App, createApp } from "../server/app.ts";
import { AuthLayer, loadAuth, replaceCredential, sha256Hex } from "../server/auth.ts";
import { readWebConfig } from "../server/config.ts";
import { type ApiContext, ROUTES } from "../server/routes.ts";
import { VIEWS } from "../src/page-routes.ts";
import { type HostEnv, hostConfig, hostEnv } from "./auth-env.ts";

const OK = 200;
const INVALID = 400;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const FAILED = 500;
const GATEWAY_HOST = "gateway.example.ts.net";
const PUBLIC_ORIGIN = "https://apps.example.test";
const IDENTITY = "operator@example.test";
const AUTH_PROBE = "/api/auth/write";
const WRITES = ROUTES.filter((route) => route.method === "POST");
const remoteHeaders = {
  host: GATEWAY_HOST,
  origin: PUBLIC_ORIGIN,
  "tailscale-user-login": IDENTITY,
  "x-magist": "1",
  "content-type": "application/json",
};
const INITIAL_PRIORITY = 3;
const CHANGED_PRIORITY = 1;
const NO_CONTENT = 204;
let priority = INITIAL_PRIORITY;
let reportedGoals = 0;
const now = Date.parse("2026-01-03T00:00:00Z");
const context = {
  config: () => readWebConfig(env.configHome, env.configEnv),
  now: () => new Date(now).toISOString(),
  allowlist: async () => ({ ok: true }),
  stores: {
    read: async () => ({ open: [{}] }),
    open: async () => [
      {
        repository: "example",
        bd: {
          update: async (_id: string, change: { priority: number }) => {
            priority = change.priority;
            return { kind: "ok" };
          },
        },
      },
    ],
  },
  ladder: {
    reportGoal: async () => {
      reportedGoals += 1;
    },
  },
  dispatches: { expireDue: async () => {} },
  outcomes: {
    read: async () => {
      throw new Error("fixture failure");
    },
  },
} as unknown as ApiContext;
let env: HostEnv;
let app: App;
const server = createServer((request, response) => app.handle(request, response));
const send = async (
  path: string,
  options: { method?: string; headers?: Record<string, string>; body?: string } = {},
) => {
  const chunks: Buffer[] = [];
  const body = options.body ?? "";
  const headers = {
    host: "127.0.0.1",
    connection: "close",
    "content-length": String(Buffer.byteLength(body)),
    ...options.headers,
  };
  const wire = `${options.method ?? "GET"} ${path} HTTP/1.1\r\n${Object.entries(headers)
    .map(([name, value]) => `${name}: ${value}`)
    .join("\r\n")}\r\n\r\n${body}`;
  const text = await new Promise<string>((resolve, reject) => {
    let sent = false;
    const socket = new Duplex({
      read() {
        if (!sent) {
          sent = true;
          this.push(wire);
        }
      },
      write(chunk, _encoding, done) {
        chunks.push(Buffer.from(chunk));
        done();
      },
      final(done) {
        resolve(Buffer.concat(chunks).toString());
        done();
      },
    });
    socket.on("error", reject);
    server.emit("connection", socket);
  });
  const [head = "", content = ""] = text.split("\r\n\r\n");
  return {
    status: Number(head.split(" ")[1]),
    text: content,
    headers: Object.fromEntries(
      head
        .split("\r\n")
        .slice(1)
        .map((line) => {
          const separator = line.indexOf(":");
          return [line.slice(0, separator).toLowerCase(), line.slice(separator + 1).trim()];
        }),
    ),
    json: () => JSON.parse(content),
  };
};

beforeAll(async () => {
  env = await hostEnv(
    hostConfig({
      auth: {
        hosts: ["127.0.0.1", "localhost", GATEWAY_HOST, "apps.example.test"],
        origins: [PUBLIC_ORIGIN],
        dispatch_identities: [IDENTITY],
      },
    }),
  );
  const clientDir = join(env.configHome, "client");
  await mkdir(clientDir);
  await writeFile(
    join(clientDir, "index.html"),
    '<!doctype html><head><title>Tasks</title><script src="/beads/app.js"></script></head>',
  );
  await writeFile(join(clientDir, "app.js"), "document.title = 'Tasks';");
  app = createApp({
    auth: new AuthLayer(await loadAuth(env.configEnv), Date.now, true),
    clientDir,
    basePath: "/beads/",
    context,
  });
});

afterAll(async () => {
  app.closeStreams();

  await app.settled();
  await env.remove();
});

it.each(WRITES.filter((route) => !/^\/api\/(receiver|mcp)\//.test(route.path)))(
  "should refuse missing gateway identity before parsing $path",
  async (route) => {
    const { "tailscale-user-login": _identity, ...headers } = remoteHeaders;
    const reply = await send(route.path.replace(/:[^/]+/g, "example"), {
      method: route.method,
      headers,
      body: "{",
    });
    expect(reply.status).toBe(FORBIDDEN);
  },
);

it.each(WRITES)("should refuse a foreign Origin before parsing $path", async (route) => {
  const reply = await send(route.path.replace(/:[^/]+/g, "example"), {
    method: route.method,
    headers: {
      ...remoteHeaders,
      origin: "https://foreign.invalid",
      "sec-fetch-site": "same-origin",
    },
    body: "{",
  });
  expect(reply.status).toBe(FORBIDDEN);
});

it("should admit gateway reads and writes with a rewritten Host and a distinct public Origin", async () => {
  expect((await send("/beads/", { headers: { host: GATEWAY_HOST } })).status).toBe(OK);
  expect((await send(AUTH_PROBE, { headers: remoteHeaders })).status).toBe(OK);
  const reply = await send("/api/issues/example/priority", {
    method: "POST",
    headers: remoteHeaders,
    body: "{",
  });
  expect(reply.status).toBe(INVALID);
  const written = await send("/api/issues/example/priority", {
    method: "POST",
    headers: remoteHeaders,
    body: JSON.stringify({ priority: CHANGED_PRIORITY, shown: "open" }),
  });
  expect(written.status).toBe(OK);
  expect(priority).toBe(CHANGED_PRIORITY);
});

it.each([undefined, []])(
  "should refuse startup without dispatch identities (%s)",
  async (value) => {
    const other = await hostEnv(hostConfig({ auth: { dispatch_identities: value } }));
    try {
      await expect(loadAuth(other.configEnv)).rejects.toThrow(
        /\[auth\] dispatch_identities is (missing|empty)/,
      );
    } finally {
      await other.remove();
    }
  },
);

it("should refuse an unlisted identity before reading a prompt body", async () => {
  const reply = await send("/api/dispatch/prompt", {
    method: "POST",
    headers: { ...remoteHeaders, "tailscale-user-login": "other@example.test" },
    body: "{",
  });
  expect(reply.status).toBe(FORBIDDEN);
});

it("should explain the origins setting when the gateway rewrites Host", async () => {
  const other = await hostEnv(
    hostConfig({
      auth: {
        hosts: [GATEWAY_HOST],
        origins: [`https://${GATEWAY_HOST}`],
        dispatch_identities: [IDENTITY],
      },
    }),
  );
  const previous = app;
  try {
    app = createApp({
      auth: new AuthLayer(await loadAuth(other.configEnv), Date.now, true),
      clientDir: join(env.configHome, "client"),
      context,
    });
    const reply = await send("/api/issues/example/priority", {
      method: "POST",
      headers: { ...remoteHeaders, "sec-fetch-site": "same-origin" },
      body: "{",
    });
    expect(reply.status).toBe(FORBIDDEN);
    expect(reply.json().error.message).toBe(
      "the request Origin is refused; add this Origin to [auth] origins",
    );
    expect(reply.json().error.message).not.toContain(PUBLIC_ORIGIN);
  } finally {
    app = previous;
    await other.remove();
  }
});

it("should preserve cookie-free loopback browser writes without tailnet identity", async () => {
  const reply = await send("/api/issues/example/priority", {
    method: "POST",
    headers: {
      "x-magist": "1",
      "sec-fetch-site": "same-origin",
      "content-type": "application/json",
    },
    body: "{",
  });
  expect(reply.status).toBe(INVALID);
});

it.each(["x-forwarded-for", "x-forwarded-proto", "forwarded"])(
  "should not take a proxied request with a loopback Host as local (%s)",
  async (name) => {
    for (const path of ["/api/issues/example/priority", "/api/dispatch/prompt"]) {
      const reply = await send(path, {
        method: "POST",
        headers: {
          [name]: "192.0.2.1",
          "x-magist": "1",
          "sec-fetch-site": "same-origin",
          "content-type": "application/json",
        },
        body: "{",
      });
      expect(reply.status).toBe(FORBIDDEN);
    }
  },
);

it("should admit a loopback write only from the exact address the page was served at", async () => {
  const from = async (host: string, headers: Record<string, string>) =>
    (
      await send("/api/issues/example/priority", {
        method: "POST",
        headers: {
          host,
          "x-magist": "1",
          "content-type": "application/json",
          "sec-fetch-site": "same-origin",
          ...headers,
        },
        body: "{",
      })
    ).status;
  const page = "http://127.0.0.1:43119";
  expect(await from("127.0.0.1:43119", { origin: page })).not.toBe(FORBIDDEN);
  expect(await from("127.0.0.1:43119", { origin: "http://127.0.0.1:43120" })).toBe(FORBIDDEN);
  expect(await from("127.0.0.1:43119", { origin: "http://attacker.example" })).toBe(FORBIDDEN);
  expect(await from("127.0.0.1:43119", { origin: page, "x-forwarded-for": "100.64.0.9" })).toBe(
    FORBIDDEN,
  );
  expect(await from("apps.example.test", { origin: "http://apps.example.test" })).toBe(FORBIDDEN);
});

it("should preserve remote MCP and receiver credentials without gateway identity or Origin", async () => {
  const settings = await loadAuth(env.configEnv);
  const mcp = (await readFile(settings.mcpToken, "utf8")).trim();
  const receiver = randomBytes(32).toString("base64url");
  await replaceCredential(
    settings.receiverToken,
    JSON.stringify({ version: 1, tokens: { example: sha256Hex(receiver) } }),
  );
  for (const route of WRITES.filter(
    (route) => route.path.startsWith("/api/mcp/") || route.path.startsWith("/api/receiver/"),
  )) {
    const isReceiver = route.path.startsWith("/api/receiver/");
    const reply = await send(route.path.replace(/:[^/]+/g, "example"), {
      method: "POST",
      headers: {
        host: GATEWAY_HOST,
        authorization: `Bearer ${isReceiver ? receiver : mcp}`,
        "content-type": "application/json",
      },
      body: "{",
    });
    expect(reply.status).toBe(isReceiver ? NOT_FOUND : INVALID);
    const foreign = await send(route.path.replace(/:[^/]+/g, "example"), {
      method: "POST",
      headers: {
        host: GATEWAY_HOST,
        authorization: `Bearer ${isReceiver ? receiver : mcp}`,
        origin: "https://foreign.invalid",
        "content-type": "application/json",
      },
      body: "{",
    });
    expect(foreign.status).toBe(FORBIDDEN);
    for (const authorization of [undefined, "Bearer invalid"]) {
      const refused = await send(route.path.replace(/:[^/]+/g, "example"), {
        method: "POST",
        headers: {
          host: GATEWAY_HOST,
          ...(authorization === undefined ? {} : { authorization }),
          "content-type": "application/json",
          "content-length": "1",
        },
      });
      expect([401, FORBIDDEN]).toContain(refused.status);
    }
  }
  const reported = await send("/api/receiver/v1/sessions/goal", {
    method: "POST",
    headers: {
      host: GATEWAY_HOST,
      authorization: `Bearer ${receiver}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ session: "example", state: "none" }),
  });
  expect(reported.status).toBe(NO_CONTENT);
  expect(reportedGoals).toBe(1);
  const queued = await send("/api/mcp/v1/drafts", {
    method: "POST",
    headers: {
      host: GATEWAY_HOST,
      authorization: `Bearer ${mcp}`,
      "content-type": "application/json",
    },
    body: "{",
  });
  expect(queued.status).toBe(INVALID);
});

it("should expose read-only authorization and the exact mutation registry", async () => {
  const { "tailscale-user-login": _identity, ...headers } = remoteHeaders;
  expect((await send(AUTH_PROBE, { headers })).status).toBe(FORBIDDEN);
  const schema = await send("/openapi.json", { headers: remoteHeaders });
  expect(schema.status).toBe(OK);
  const paths = (schema.json() as { paths: Record<string, unknown> }).paths;
  expect(Object.keys(paths).sort()).toEqual(
    WRITES.map((route) => route.path.replace(/:([^/]+)/g, "{$1}")).sort(),
  );
});

it.each([...VIEWS.map((view) => `/${view.path}`), "/issues/example", "/held"])(
  "should preserve the existing page route %s without sign-in",
  async (path) => {
    expect((await send(path, { headers: { host: GATEWAY_HOST } })).status).toBe(OK);
  },
);

describe("the mounted Digest view", () => {
  const endpoint = "/beads/api/digest";
  const html = "<!doctype html><head><title>Sample</title></head><body>Sample document</body>";
  const freshnessLimit = now - 36 * 60 * 60 * 1000;
  const configure = (path?: string) =>
    env.write(
      hostConfig({
        ...(path === undefined ? {} : { extra: `[digest]\nhtml_path = ${JSON.stringify(path)}` }),
      }),
    );

  it("should serve the shell under the configured base path", async () => {
    const reply = await send("/beads/digest");
    expect(reply.status).toBe(OK);
    expect(reply.text).toContain('<base href="/beads/"');
  });

  it("should explain when the file path is unset", async () => {
    await configure();
    await writeFile(
      join(env.configHome, "magist.toml"),
      `[digest]\nhtml_path = ${JSON.stringify(join(env.configHome, "client", "index.html"))}`,
    );
    const reply = await send(endpoint);
    expect(reply.status).toBe(OK);
    expect(reply.text).toContain("Digest file path is not configured.");
  });

  it.each([
    ["missing.html", "Digest file is missing."],
    ["client", "Digest file could not be read."],
  ])("should report the state of an unavailable path %s", async (path, message) => {
    await configure(join(env.configHome, path));
    const reply = await send(endpoint);
    expect(reply.status).toBe(OK);
    expect(reply.text).toContain(message);
    expect(reply.text).not.toContain(env.configHome);
  });

  it.each([false, true])("should show the configured file when stale is %s", async (stale) => {
    const path = join(env.configHome, "latest.html");
    const mtime = new Date(freshnessLimit - (stale ? 1000 : 0));
    await configure(path);
    await writeFile(path, html);
    await utimes(path, mtime, mtime);
    const reply = await send(endpoint);
    expect(reply.status).toBe(OK);
    expect(reply.headers["content-type"]).toBe("text/html; charset=utf-8");
    expect(reply.headers["cache-control"]).toBe("no-store");
    expect(reply.headers["content-security-policy"]).toContain("style-src 'unsafe-inline'");
    expect(reply.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(reply.headers["content-security-policy"]).toContain("sandbox");
    expect(reply.headers["content-security-policy"]).not.toContain("allow-scripts");
    if (stale) {
      expect(reply.text).toContain("Sample document");
      expect(reply.text).toContain("Stale digest");
      expect(reply.text).toContain("2026-01-01 11:59 UTC");
    } else {
      expect(reply.text).toBe(html.replace("</body>", ""));
    }
  });

  it("should leave a gateway no closing body tag to add a script before", async () => {
    const path = join(env.configHome, "latest.html");
    await configure(path);
    await writeFile(path, "<!doctype html><body>Sample document</BODY ></html>");
    const reply = await send(endpoint);
    expect(reply.text).toContain("Sample document");
    expect(reply.text).not.toMatch(/<\/body/i);
  });

  it("should enforce the gateway credential for the page and document when configured", async () => {
    const keyFile = join(env.configHome, "gateway-key");
    const path = join(env.configHome, "latest.html");
    await writeFile(keyFile, "fixture");
    await configure(path);
    await writeFile(path, html);
    vi.stubEnv("AIH_GATEWAY_KEY_FILE", keyFile);
    try {
      for (const url of ["/beads/digest", endpoint, "/api/digest"]) {
        const refused = await send(url);
        expect(refused.status).toBe(FORBIDDEN);
        expect(refused.text).not.toContain("Sample document");
      }
      const admitted = await send(endpoint, { headers: { "x-aih-gateway": "fixture" } });
      expect(admitted.status).toBe(OK);
      expect(admitted.text).toContain("Sample document");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

it.each([
  ["/", OK],
  ["/backlog", OK],
  ["/app.js", OK],
  ["/healthz", OK],
  ["/__onboarding_missing__", NOT_FOUND],
  ["/missing.js", NOT_FOUND],
  ["/api/outcomes", FAILED],
])("should carry member headers on %s", async (path, status) => {
  const reply = await send(path as string, { headers: { host: GATEWAY_HOST } });
  expect(reply.status).toBe(status);
  for (const [name, value] of Object.entries(securityHeaders("html"))) {
    expect(reply.headers[name.toLowerCase()]).toBe(value);
  }
  if (path === "/api/outcomes")
    expect(reply.json()).toMatchObject({ error: { message: "internal server error" } });
});

it.each(ROUTES)(
  "should carry member headers on a Host refusal for $method $path",
  async (route) => {
    const reply = await send(route.path.replace(/:[^/]+/g, "example"), {
      method: route.method,
      headers: { ...remoteHeaders, host: "foreign.invalid" },
    });
    expect([FORBIDDEN, NOT_FOUND]).toContain(reply.status);
    for (const [name, value] of Object.entries(securityHeaders("error"))) {
      expect(reply.headers[name.toLowerCase()]).toBe(value);
    }
  },
);

it.each(["/", "/healthz", "/.well-known/tailnet-app-kit/receipts.json", "/api/state"])(
  "should refuse a foreign Host at %s",
  async (path) => {
    const reply = await send(path, {
      headers: { ...remoteHeaders, host: "foreign.invalid" },
    });
    expect(reply.status).toBe(FORBIDDEN);
    for (const [name, value] of Object.entries(securityHeaders("error"))) {
      expect(reply.headers[name.toLowerCase()]).toBe(value);
    }
  },
);
