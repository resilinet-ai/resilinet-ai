// One fake API for every screen, from the tests' fixtures: the UI screenshots in
// docs/ui are taken against it (scripts/capture_ui.py), so they are reproducible and
// need no server. Never part of the production build: only shots.html imports it.
import { ASSETS, BATCH_OBSERVATIONS, CONTRACT_V2, CONTRACTS, ENVIRONMENTS, fakeFetch, FINDINGS, json, ME, MEMBERS,
  MODEL_OBSERVATIONS, PROJECT, PUBLIC_KEY, RECOVERY, RELEASES, RUN, RUN_MODEL, SCENARIO_DETAILS, SCENARIOS, SUMMARY,
  TARGETS, WAIVER } from "./fake";

export type DemoRole = "viewer" | "engineer" | "reviewer" | "admin";

const GATE = {
  verdict: "blocked", blocking_count: 1, waived_count: 0, waived: [],
  blocking: [{ finding_id: "f-1", title: "Duplicate txn_id in the feed", waiver_expires_at: null }],
};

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
    "GET /v1/projects/p-1/gate": json(GATE),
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
    "GET /v1/assets/a-1/inputs": json({ items: [], next_cursor: null }),
    [`GET /v1/assurance/runs/${RUN.run_id}`]: json({
      ...RUN,
      steps: [{ step_key: "item-1", plan_position: 1, state: "done", verdict: "fail", error: null }],
      observations: { fail: 2, pass: 4 },
    }),
    [`GET /v1/assurance/runs/${RUN.run_id}/observations`]: json(BATCH_OBSERVATIONS),
    // the run detail asks for each failing outcome on its own
    ...Object.fromEntries(["fail", "error"].map((outcome) => [
      `GET /v1/assurance/runs/${RUN.run_id}/observations?outcome=${outcome}&limit=50`,
      json({ items: BATCH_OBSERVATIONS.items.filter((o) => o.outcome === outcome), next_cursor: null }),
    ])),
    [`GET /v1/assurance/runs/${RUN_MODEL.run_id}/observations`]: json(MODEL_OBSERVATIONS),
  };
}
