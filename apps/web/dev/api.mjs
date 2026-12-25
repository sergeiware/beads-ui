import { register } from "node:module";

register("../bin/resolve-core.mjs", import.meta.url);
const { startServer } = await import("../server/server.ts");

const running = await startServer({
  repoRoot: process.cwd(),
  port: Number(process.env.BEADS_UI_DEV_API_PORT),
  clientDir: import.meta.dirname,
  configEnv: {
    xdgConfigHome: process.env.XDG_CONFIG_HOME,
    xdgStateHome: process.env.XDG_STATE_HOME,
    home: process.env.HOME,
  },
});
process.stdout.write(`dev api: ${running.stores.join(", ") || "no store open"}\n`);
const stop = () => {
  running.close().finally(() => process.exit(0));
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
