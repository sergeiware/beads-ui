import { attachPullToRefresh } from "@tailnet-app-kit/core/pull";
import { REFRESH_EVENT } from "./shell.tsx";

export interface ReturnRefreshOptions {
  doc?: Document;
  win?: Window;
  windowMs?: number;
  now?: () => number;
}

/**
 * Refetches every view once when the user comes back to the app (tab shown, restored from the
 * back-forward cache, network back, window focused), and when the installed app is pulled down
 * from the top. Views listen for REFRESH_EVENT and keep their own scroll position and open items.
 */
export function startReturnRefresh({
  doc = document,
  win = window,
  windowMs = 1_500,
  now = Date.now,
}: ReturnRefreshOptions = {}): () => void {
  let last = Number.NEGATIVE_INFINITY;
  const announce = () => win.dispatchEvent(new Event(REFRESH_EVENT));
  const returned = () => {
    if (now() - last < windowMs) return;
    last = now();
    announce();
  };
  const onVisible = () => {
    if (doc.visibilityState === "visible") returned();
  };
  const onPageShow = (event: Event) => {
    if ((event as PageTransitionEvent).persisted) returned();
  };
  doc.addEventListener("visibilitychange", onVisible);
  win.addEventListener("pageshow", onPageShow);
  win.addEventListener("online", returned);
  win.addEventListener("focus", returned);
  const detachPull = attachPullToRefresh({ refresh: announce, doc, win });
  return () => {
    doc.removeEventListener("visibilitychange", onVisible);
    win.removeEventListener("pageshow", onPageShow);
    win.removeEventListener("online", returned);
    win.removeEventListener("focus", returned);
    detachPull();
  };
}
