import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { readTheme, saveTheme, type Theme } from "./theme-preference.ts";

function NineDots() {
  const points = [4, 12, 20];
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="currentColor">
      {points.flatMap((y) => points.map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" />))}
    </svg>
  );
}

export type LauncherApp = { id: string; title: string; path: string; kind: string };

const APPS_URL = "/api/apps";

export function orderApps(apps: readonly LauncherApp[]): LauncherApp[] {
  const home = apps.filter((app) => app.kind === "portal");
  const rest = apps.filter((app) => app.kind !== "portal");
  return [...home, ...rest];
}

export function isCurrent(app: LauncherApp, pathname: string): boolean {
  if (app.path === "/") return pathname === "/";
  const base = app.path.replace(/\/$/, "");
  return pathname === base || pathname.startsWith(`${base}/`);
}

function asApps(body: unknown): LauncherApp[] {
  if (!Array.isArray(body)) return [];
  return body.flatMap((row: unknown) => {
    if (typeof row !== "object" || row === null) return [];
    const { id, title, path, kind } = row as Record<string, unknown>;
    if (typeof id !== "string" || typeof title !== "string" || typeof path !== "string") return [];
    return [{ id, title, path, kind: typeof kind === "string" ? kind : "" }];
  });
}

export function useLauncherApps(): LauncherApp[] {
  const [apps, setApps] = useState<LauncherApp[]>([]);
  useEffect(() => {
    let live = true;
    const load = () =>
      fetch(APPS_URL, { headers: { accept: "application/json" }, redirect: "manual" })
        .then((response) => (response.ok ? response.json() : []))
        .then((body: unknown) => {
          if (live) setApps(orderApps(asApps(body)));
        })
        .catch(() => undefined);
    void load();
    const again = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("pageshow", again);
    window.addEventListener("online", again);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("pageshow", again);
      window.removeEventListener("online", again);
    };
  }, []);
  return apps;
}

export function AppLauncher({ apps }: { apps: readonly LauncherApp[] }) {
  const pathname = typeof window === "undefined" ? "/" : window.location.pathname;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Apps"
            className="shrink-0 pointer-coarse:size-11"
          />
        }
      >
        <NineDots />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" aria-label="Apps" className="w-auto min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Apps</DropdownMenuLabel>
          {apps.map((app) => (
            <DropdownMenuItem
              key={app.id}
              render={<a href={app.path} />}
              aria-current={isCurrent(app, pathname) ? "page" : undefined}
              data-current={isCurrent(app, pathname) ? "true" : undefined}
              className="data-[current=true]:font-semibold"
            >
              {app.title}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function useThemeChoice(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(readTheme);
  return {
    theme,
    toggle: () => {
      const next: Theme = theme === "dark" ? "light" : "dark";
      saveTheme(next);
      setTheme(next);
    },
  };
}

export function ThemeButton({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className="hidden shrink-0 @3xl/bar:inline-flex"
      onClick={onToggle}
    >
      <Icon aria-hidden="true" />
    </Button>
  );
}
