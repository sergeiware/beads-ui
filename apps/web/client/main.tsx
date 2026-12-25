import "./trusted-types.ts";
import "./shell.css";
import "@sergeiwallace/beads-ui-web-ui/theme.css";
import "@sergeiwallace/beads-ui-web-ui/web-ui.css";
import "@sergeiwallace/app-sections/sections.css";
import "./app.css";
import "./palette-previews.css";
import { ToastProvider } from "@sergeiwallace/beads-ui-web-ui";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { TooltipProvider } from "@/components/ui/tooltip";
import { App } from "./App.tsx";
import { applyPalette, readPalette } from "./palette-preference.ts";
import { startReturnRefresh } from "./return-refresh.ts";
import { applyTheme, readTheme } from "./theme-preference.ts";

applyPalette(readPalette());
applyTheme(readTheme());
startReturnRefresh();
const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root");
createRoot(root).render(
  <StrictMode>
    <ToastProvider>
      <TooltipProvider>
        <App />
      </TooltipProvider>
    </ToastProvider>
  </StrictMode>,
);
