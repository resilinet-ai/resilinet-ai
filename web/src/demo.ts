// One fake API for every screen, from the tests' fixtures. The UI screenshots in docs/ui
// are taken against it (scripts/capture_ui.py), and the click-through demo on the docs
// site runs on it (demo.html), so both need no server and show the same made-up data.
// Never part of the production build: only shots.html and demo.html import it.
import { ASSETS, BATCH_OBSERVATIONS, bundleZip, CONTRACT_V2, CONTRACTS, ENVIRONMENTS, fakeFetch, FINDINGS, GATE_BLOCKED, json, ME,
  MEMBERS, MODEL_OBSERVATIONS, PROJECT, PUBLIC_KEY, RECOVERY, RELEASES, RUN, RUN_MODEL, SCENARIO_DETAILS, SCENARIOS,
  SUMMARY, TARGETS, WAIVER } from "./fake";

export type DemoRole = "viewer" | "engineer" | "reviewer" | "admin";
export const DEMO_ROLES: DemoRole[] = ["viewer", "engineer", "reviewer", "admin"];

/** What the demo answers to any change: it keeps nothing, so it refuses plainly. */
export const READ_ONLY = {
  title: "The demo saves nothing",
  code: "demo.read_only",
  detail: "this is sample data in your browser; run RAI yourself to try changes (docs: Quick start)",
};
const AUTH = new Set(["/v1/auth/login", "/v1/auth/logout", "/v1/auth/refresh"]);

type Observations = { items: { step_key: string; outcome: string }[] };

/** A run's detail and its per-outcome observation lists, as the Runs screen asks. */
function runRoutes(run: typeof RUN, observations: Observations) {
  const counts: Record<string, number> = {};
  for (const o of observations.items) counts[o.outcome] = (counts[o.outcome] ?? 0) + 1;
  const keys = [...new Set(observations.items.map((o) => o.step_key))];
  return {
    [`GET /v1/assurance/runs/${run.run_id}`]: json({
      ...run,
      steps: keys.map((key, i) => ({ step_key: key, plan_position: i + 1, state: "done", verdict: run.verdict,
        error: null })),
      observations: counts,
    }),
    [`GET /v1/assurance/runs/${run.run_id}/observations`]: json(observations),
    ...Object.fromEntries(["fail", "error"].map((outcome) => [
      `GET /v1/assurance/runs/${run.run_id}/observations?outcome=${outcome}&limit=50`,
      json({ items: observations.items.filter((o) => o.outcome === outcome), next_cursor: null }),
    ])),
    [`GET /v1/assurance/runs/${run.run_id}/evidence`]: { status: 200, body: bundleZip(), headers: {
      "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="rai-evidence-${run.run_id}.zip"`,
      "X-RAI-Manifest-SHA256": "3e7a90c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8d0",
      "X-RAI-Signature-Key-Id": PUBLIC_KEY.key_id } },
  };
}

const NONE = { items: [], next_cursor: null };


export function demoRoutes(role: DemoRole = "engineer"): Parameters<typeof fakeFetch>[0] {
  // A reviewer is Grace, not Ada, who wrote the scenario and asked for the waiver: so the
  // pictures show decisions a reviewer can take, not ones refused for separation of duties.
  const who = role === "reviewer" ? { user_id: "u-2", email: "grace@example.test", display_name: "Grace Hopper" } : {};
  const me = { ...ME, ...who, tenants: [{ ...ME.tenants[0]!, role }] };
  return {
    "POST /v1/auth/login": json({ access_token: "a", refresh_token: "r" }),
    "GET /v1/me": json(me),
    "GET /v1/projects": json({ items: [PROJECT], next_cursor: null }),
    "GET /v1/assurance/runs": json({ items: [RUN_MODEL, RUN], next_cursor: null }),
    "GET /v1/projects/p-1/gate": json(GATE_BLOCKED),
    "GET /v1/assurance/summary": json(SUMMARY),
    "GET /v1/assurance/recovery": json(RECOVERY),
    "GET /v1/projects/p-1/scenarios": json(SCENARIOS),
    "GET /v1/members": json(MEMBERS),
    "GET /v1/scenarios/s-1": json(SCENARIO_DETAILS["s-1"]),
    "GET /v1/scenarios/s-0": json(SCENARIO_DETAILS["s-0"]),
    "GET /v1/projects/p-1/findings": json(FINDINGS),
    "GET /v1/projects/p-1/releases": json(RELEASES),
    "GET /v1/findings/f-1": json(FINDINGS.items[0]),
    "GET /v1/findings/f-1/waivers": json([WAIVER]),
    "GET /v1/evidence/public-key": json(PUBLIC_KEY),
    "GET /v1/environments": json(ENVIRONMENTS),
    "GET /v1/environments/e-1/targets": json(TARGETS),
    // the model checks' asset too, so the Models & drift cards are titled by name
    "GET /v1/projects/p-1/assets": json({ ...ASSETS, items: [...ASSETS.items,
      { ...ASSETS.items[0]!, asset_id: "a-m", kind: "feature_set", name: "fraud_features", locator: "postgres:features.scored" }] }),
    "GET /v1/assets/a-1/contracts": json(CONTRACTS),
    "GET /v1/assets/a-1/contracts/2": json(CONTRACT_V2),
    "GET /v1/assets/a-1/inputs": json(NONE),
    "GET /v1/assets/a-2/contracts": json(NONE),
    "GET /v1/assets/a-2/inputs": json({ items: [{ input_id: "i-1", input_asset_id: "a-1", input_name: "transactions_raw",
      input_kind: "source", transform_ref: "etl-job@4f2a9c1" }], next_cursor: null }),
    "GET /v1/assets/a-m/contracts": json(NONE),
    "GET /v1/assets/a-m/inputs": json({ items: [{ input_id: "i-2", input_asset_id: "a-2", input_name: "transactions_clean",
      input_kind: "transform", transform_ref: "feature-job@9c1e0b7" }], next_cursor: null }),
    "GET /v1/environments/e-2/targets": json(NONE),
    "GET /v1/environments/e-3/targets": json(NONE),
    ...Object.fromEntries(FINDINGS.items.slice(1).flatMap((finding) => [
      [`GET /v1/findings/${finding.finding_id}`, json(finding)],
      [`GET /v1/findings/${finding.finding_id}/waivers`, json(finding.finding_id === "f-2"
        ? [{ ...WAIVER, waiver_id: "w-2", finding_id: "f-2", reason: "Objective under review with the ETL owner",
          status: "approved", in_force: true, decisions: [] }]
        : [])],
    ])),
    ...runRoutes(RUN, BATCH_OBSERVATIONS),
    ...runRoutes(RUN_MODEL, MODEL_OBSERVATIONS),
  };
}

/** The demo's fetch: the routes above, and a plain refusal for every change. */
export function demoFetch(role: DemoRole = "engineer"): typeof fetch {
  const { fetcher } = fakeFetch(demoRoutes(role));
  return async (input, init = {}) => {
    const path = new URL(String(input), "http://rai.test").pathname;
    if ((init.method ?? "GET") !== "GET" && !AUTH.has(path)) {
      return new Response(JSON.stringify(READ_ONLY), { status: 403,
        headers: { "Content-Type": "application/problem+json" } });
    }
    return fetcher(input, init);
  };
}
