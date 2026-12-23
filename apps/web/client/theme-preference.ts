export type Theme = "dark" | "light";

const STORAGE_KEY = "sw-theme";

export function themeOf(value: unknown): Theme {
  return value === "light" ? "light" : "dark";
}

export function readTheme(): Theme {
  try {
    return themeOf(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return "dark";
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function saveTheme(theme: Theme): void {
  applyTheme(theme);
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    return;
  }
}
