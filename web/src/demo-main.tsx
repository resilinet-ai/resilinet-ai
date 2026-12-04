// The click-through demo (demo.html): the real UI on the demo API (src/demo.ts), signed in
// already, with a bar that says what this is, lets a visitor view it as each role, and
// points to running RAI for real. Nothing leaves the browser; changes are refused.
import { createRoot } from "react-dom/client";
import { Api } from "./api";
import { App } from "./App";
import { DemoBar } from "./DemoBar";
import { DEMO_ROLES, demoFetch, type DemoRole } from "./demo";
import "./styles.css";
import "./demo.css";

const asked = new URLSearchParams(window.location.search).get("role");
const role: DemoRole = DEMO_ROLES.find((r) => r === asked) ?? "engineer";

createRoot(document.getElementById("demo-bar")!).render(<DemoBar role={role} />);
const api = new Api("", demoFetch(role));
const me = await api.login("demo@example.test", "demo");
const tenant = me.tenants[0]!;
api.tenantId = tenant.tenant_id;
createRoot(document.getElementById("root")!).render(<App api={api} initial={{ me, tenant }} />);
