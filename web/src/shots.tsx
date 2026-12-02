// The UI on the demo API, for screenshots (scripts/capture_ui.py). Query parameters:
// theme (a theme id), role (the signed-in role) and signin=1 to stay on sign-in. The
// screen is the usual hash route. Built only by vite.shots.config.ts.
import { createRoot } from "react-dom/client";
import { Api } from "./api";
import { App } from "./App";
import { demoRoutes, type DemoRole } from "./demo";
import { fakeFetch } from "./fake";
import { THEMES } from "./theme";
import "./styles.css";

const params = new URLSearchParams(window.location.search);
const theme = params.get("theme");
if (theme && THEMES.some((t) => t.id === theme)) window.localStorage.setItem("rai-theme", theme);
const role = (params.get("role") ?? "engineer") as DemoRole;

const api = new Api("", fakeFetch(demoRoutes(role)).fetcher);
const root = createRoot(document.getElementById("root")!);
if (params.get("signin")) {
  root.render(<App api={api} />);
} else {
  const me = await api.login("ada@example.test", "demo");
  const tenant = me.tenants[0]!;
  api.tenantId = tenant.tenant_id;
  root.render(<App api={api} initial={{ me, tenant }} />);
}
