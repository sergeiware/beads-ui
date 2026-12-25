import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer as createSocket } from "node:net";
import { tmpdir, userInfo } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createServer } from "vite";

const USAGE = `usage: node apps/web/dev/start.mjs [-p|--port <n>] [-s|--store <dir>]
  -p, --port   the page's port (default 5317)
  -s, --store  serve the Beads store of <dir> with your own beads-ui.toml;
               without it, a throwaway demo store under the temp directory`;

const { values } = parseArgs({
  options: {
    port: { type: "string", short: "p", default: "5317" },
    store: { type: "string", short: "s" },
    help: { type: "boolean", short: "h" },
  },
});
if (values.help) {
  process.stdout.write(`${USAGE}\n`);
  process.exit(0);
}
const port = Number(values.port);
const webDir = fileURLToPath(new URL("..", import.meta.url));

function demoStore() {
  const root = join(tmpdir(), `beads-ui-dev-${userInfo().username}`);
  const dir = join(root, "beads-ui-demo");
  const home = join(root, "home");
  const config = join(root, "config");
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^(BEADS|BD|GIT|TAILNET_APP)_/.test(name)),
  );
  Object.assign(env, {
    HOME: home,
    XDG_CONFIG_HOME: config,
    XDG_STATE_HOME: join(root, "state"),
  });
  for (const path of [dir, home, join(config, "beads-ui")]) mkdirSync(path, { recursive: true });
  const bd = (...args) => execFileSync("bd", args, { cwd: dir, env, stdio: "ignore" });
  if (!existsSync(join(dir, ".beads"))) {
    bd("init", "--non-interactive", "--skip-hooks", "-p", "demo");
    bd("create", "Ship the faster dev loop", "-p", "1");
    bd("create", "Write the release notes", "-p", "2");
    bd("create", "Polish the empty states", "-p", "3");
  }
  const origins = [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
  writeFileSync(
    join(config, "beads-ui", "beads-ui.toml"),
    `[hosts]
allow_repos = ["${basename(dir)}"]

[auth]
hosts = ["127.0.0.1", "localhost"]
origins = ${JSON.stringify(origins)}
dispatch_identities = ["dev@example.com"]
receiver_token = "state:receiver-tokens.json"
mcp_token = "state:mcp-token"
configured_user = "dev"
signing_key = "state:dispatch-signing-key"
signing_key_id = "dev-20260101"
trusted_keys = "state:trusted-dispatch-keys.json"
`,
  );
  return { cwd: dir, env };
}

const freePort = () =>
  new Promise((done, fail) => {
    const socket = createSocket().once("error", fail);
    socket.listen(0, "127.0.0.1", () => {
      const found = socket.address().port;
      socket.close(() => done(found));
    });
  });

const store = values.store ? { cwd: resolve(values.store), env: process.env } : demoStore();
const apiPort = await freePort();
const api = spawn(
  process.execPath,
  ["--watch", "--watch-preserve-output", join(webDir, "dev", "api.mjs")],
  {
    cwd: store.cwd,
    env: { ...store.env, BEADS_UI_DEV_API_PORT: String(apiPort) },
    stdio: "inherit",
  },
);

const proxy = { target: `http://127.0.0.1:${apiPort}` };
const vite = await createServer({
  configFile: join(webDir, "vite.config.ts"),
  root: join(webDir, "client"),
  base: "/",
  publicDir: join(webDir, "icons"),
  plugins: [
    {
      name: "beads-ui:dev-without-csp",
      transformIndexHtml: {
        order: "pre",
        handler: (html) => html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ""),
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    proxy: { "^/api/": proxy, "^/healthz$": proxy },
  },
});

const stop = async (code) => {
  api.kill("SIGTERM");
  await vite.close();
  process.exit(code);
};
process.once("SIGINT", () => stop(0));
process.once("SIGTERM", () => stop(0));
api.once("exit", (code) => stop(code ?? 1));
await vite.listen();
process.stdout.write(`beads-ui dev: http://127.0.0.1:${port}/ (store ${store.cwd})\n`);
