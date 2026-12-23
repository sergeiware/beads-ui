// @vitest-environment jsdom
import { clauses } from "@tailnet-app-kit/core/vitest-reporter";
import { expect, it, vi } from "vitest";
import { startReturnRefresh } from "../client/return-refresh.ts";
import { REFRESH_EVENT } from "../client/shell.tsx";

function setup() {
  let clock = 1_000_000;
  const refreshed = vi.fn();
  window.addEventListener(REFRESH_EVENT, refreshed);
  const stop = startReturnRefresh({ now: () => clock });
  return {
    refreshed,
    advance: (ms: number) => (clock += ms),
    stop: () => {
      stop();
      window.removeEventListener(REFRESH_EVENT, refreshed);
    },
  };
}

it("refetches once when the user comes back, however many signals arrive", clauses("WA-15"), () => {
  const page = setup();
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("focus"));
  window.dispatchEvent(new Event("online"));
  expect(page.refreshed).toHaveBeenCalledTimes(1);

  page.advance(5_000);
  window.dispatchEvent(new Event("online"));
  expect(page.refreshed).toHaveBeenCalledTimes(2);
  page.stop();
});

it(
  "ignores a hidden page and a page shown fresh rather than restored from the cache",
  clauses("WA-15"),
  () => {
    const page = setup();
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }));
    expect(page.refreshed).not.toHaveBeenCalled();

    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    expect(page.refreshed).toHaveBeenCalledTimes(1);
    page.stop();
  },
);

it("pulls down to refetch in the installed app only, without a button", clauses("WA-14"), () => {
  const touch = (type: string, y: number) => {
    const event = new Event(type, { bubbles: true });
    Object.defineProperty(event, "touches", { value: [{ clientY: y }] });
    Object.defineProperty(event, "changedTouches", { value: [{ clientY: y }] });
    document.dispatchEvent(event);
  };
  const pull = async () => {
    touch("touchstart", 10);
    touch("touchmove", 120);
    touch("touchend", 120);
    await Promise.resolve();
  };

  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const browser = setup();
  return pull().then(async () => {
    expect(browser.refreshed).not.toHaveBeenCalled();
    browser.stop();

    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const installed = setup();
    await pull();
    expect(installed.refreshed).toHaveBeenCalledTimes(1);
    expect(document.querySelector("[aria-label*='efresh' i]")).toBeNull();
    installed.stop();
    vi.unstubAllGlobals();
  });
});
