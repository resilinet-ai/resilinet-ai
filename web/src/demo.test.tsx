// The click-through demo (demo.html, src/demo.ts): every screen and every item a visitor
// can open answers from the sample data, for every role; changes are refused plainly.
import { render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { Api } from "./api";
import { App } from "./App";
import { DemoBar } from "./DemoBar";
import { DEMO_ROLES, demoFetch, READ_ONLY } from "./demo";
import { FINDINGS, RUN, RUN_MODEL } from "./fake";

// Every screen, and every item the sample data lists on it.
const PAGES = [
  "dashboard", "runs", `runs/${RUN.run_id}`, `runs/${RUN_MODEL.run_id}`,
  "scenarios", "scenarios/s-0", "scenarios/s-1",
  "contracts", "contracts/a-1", "contracts/a-2", "contracts/a-m",
  "approvals", ...FINDINGS.items.map((f) => `approvals/${f.finding_id}`),
  "evidence", `evidence/${RUN.run_id}`, `evidence/${RUN_MODEL.run_id}`,
  "environments", "environments/e-1", "environments/e-2", "environments/e-3",
  "recovery", "models",
];

beforeEach(() => {
  window.location.hash = "";
  window.localStorage.clear();
});

it("answers every request of every screen and item, for every role", async () => {
  const unanswered = new Set<string>();
  for (const role of DEMO_ROLES) {
    for (const page of PAGES) {
      window.location.hash = `#/${page}`;
      const inner = demoFetch(role);
      let calls = 0;
      const fetcher: typeof fetch = async (input, init) => {
        calls += 1;
        const reply = await inner(input, init);
        if (reply.status === 404) unanswered.add(`${role} ${page}: ${String(input)}`);
        return reply;
      };
      const api = new Api("", fetcher);
      const me = await api.login("demo@example.test", "demo");
      api.tenantId = me.tenants[0]!.tenant_id;
      const view = render(<App api={api} initial={{ me, tenant: me.tenants[0]! }} />);
      await waitFor(() => expect(calls).toBeGreaterThan(3));
      await new Promise((settle) => setTimeout(settle, 100));
      view.unmount();
    }
  }
  expect([...unanswered]).toEqual([]);
}, 120_000);

it("refuses every change plainly, but lets a visitor sign out and in", async () => {
  const fetcher = demoFetch("reviewer");
  for (const [method, path] of [["POST", "/v1/findings/f-1/waivers"], ["PATCH", "/v1/environments/e-1"],
    ["DELETE", "/v1/environments/e-1/targets/t-1"]] as const) {
    const reply = await fetcher(path, { method, body: "{}" });
    expect(reply.status).toBe(403);
    expect(await reply.json()).toEqual(READ_ONLY);
  }
  expect((await fetcher("/v1/auth/login", { method: "POST", body: "{}" })).status).toBe(200);
});

it("says what it is, switches roles and links to running RAI for real", async () => {
  const { container } = render(<DemoBar role="reviewer" />);
  expect(screen.getByText(/Nothing is saved/)).toBeInTheDocument();
  const roles = screen.getByLabelText("View as");
  expect(roles).toHaveValue("reviewer");
  expect([...roles.querySelectorAll("option")].map((o) => o.textContent)).toEqual([...DEMO_ROLES]);
  expect(screen.getByRole("link", { name: "Run it yourself" })).toHaveAttribute("href", "../quickstart/");
  expect(screen.getByRole("status")).toHaveTextContent(/approves or rejects scenarios, waivers and releases/);
  expect(screen.getByRole("link", { name: "Chaos scenarios" })).toHaveAttribute("href", "#/scenarios");
  const results = await axe.run(container);
  expect(results.violations).toEqual([]);
});
