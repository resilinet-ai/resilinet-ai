import { render, screen, within } from "@testing-library/react";
import { Api, type Project } from "../api";
import { fakeFetch, json, MODEL_OBSERVATIONS, PROJECT, RUN, RUN_MODEL } from "../fake";
import { familyOf, Models, num, perturbed } from "./Models";

const project = PROJECT as Project;
const RUNNING = { ...RUN, run_id: "0193a5b0-0000-7000-8000-0000000000aa", state: "running", finished_at: null };
const ASSETS = { items: [
  { asset_id: "a-m", project_id: "p-1", kind: "model", name: "fraud_scores", locator: null, schema_version: null,
    created_at: "2026-11-01T09:00:00Z" },
  { asset_id: "a-1", project_id: "p-1", kind: "source", name: "transactions_oct", locator: null, schema_version: null,
    created_at: "2026-11-01T09:00:00Z" },
], next_cursor: null };

type Routes = Parameters<typeof fakeFetch>[0];

function api(overrides: Routes = {}) {
  const fake = fakeFetch({
    "POST /v1/auth/login": json({ access_token: "a", refresh_token: "r" }),
    "GET /v1/me": json({}),
    "GET /v1/projects/p-1/assets": json(ASSETS),
    "GET /v1/assurance/runs": json({ items: [RUNNING, RUN_MODEL, RUN], next_cursor: null }),
    [`GET /v1/assurance/runs/${RUN_MODEL.run_id}/observations`]: json(MODEL_OBSERVATIONS),
    [`GET /v1/assurance/runs/${RUN.run_id}/observations`]: json({ items: [], next_cursor: null }),
    ...overrides,
  });
  const client = new Api("", fake.fetcher);
  return { client, sent: fake.sent, ready: client.login("ada@example.test", "pw") };
}

describe("Models & drift (FR-09.1, FR-09.2, FR-09.3)", () => {
  it("shows each metric with its interval, counts and target", async () => {
    const { client, ready } = api();
    await ready;
    render(<Models api={client} project={project} runId={null} />);
    const card = await screen.findByRole("article", { name: "Model evaluation of fraud_scores" });
    expect(within(card).getByText(/flagged at score ≥ 0.5 · 1,240 of 1,300 rows used · 310 positives, 930 negatives/))
      .toBeInTheDocument();
    const recall = within(card).getByRole("group", { name: "recall" });
    expect(within(recall).getByText("0.81")).toBeInTheDocument();
    expect(within(recall).getByText("95% CI 0.77–0.85 · 252 / 310 (true positives of all positives)")).toBeInTheDocument();
    expect(within(recall).getByText("✓ met")).toBeInTheDocument();
    const precision = within(card).getByRole("group", { name: "precision" });
    expect(within(precision).getByText("✕ missed")).toBeInTheDocument();
    expect(within(precision).getByText("target at least 0.7")).toBeInTheDocument();
    expect(within(card).queryByRole("group", { name: "sample" })).toBeNull();
    expect(within(card).getByRole("link", { name: "000000cc" })).toHaveAttribute("href", `#/runs/${RUN_MODEL.run_id}`);
  });

  it("shows drift by column with PSI, KS, the alert limits and both sample sizes", async () => {
    const { client, ready } = api();
    await ready;
    render(<Models api={client} project={project} runId={null} />);
    const card = await screen.findByRole("article", { name: "Drift of transactions_oct" });
    expect(within(card).getByText(/reference transactions_aug \(n = 52,000\) · current n = 48,000/)).toBeInTheDocument();
    const rows = within(card).getAllByRole("row").slice(1) as HTMLTableRowElement[];
    expect(rows.map((r) => r.cells[0]!.querySelector("code")!.textContent)).toEqual(["amount", "channel"]);
    expect(rows[0]!.cells[2]!.textContent).toBe("0.038 (0.21)");
    expect(within(rows[0]!).getByText("✓ stable")).toBeInTheDocument();
    expect(rows[1]!.cells[2]!.textContent).toBe("—");
    expect(within(rows[1]!).getByText("▲ drift")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("PSI 0.1200 >= 0.1")).toBeInTheDocument();
    expect(rows[1]!.cells[4]!.textContent).toBe("52,000 / 48,000");
  });

  it("shows what each robustness variant perturbed and how far each metric dropped", async () => {
    const { client, ready } = api();
    await ready;
    render(<Models api={client} project={project} runId={null} />);
    const card = await screen.findByRole("article", { name: "Robustness of fraud_scores" });
    expect(within(card).getByText(/scored by model-api \(version fraud-gb-1.3\) · 1,000 of 1,000 rows used · table sha256 9f8e7d…b1a0 · seed 7/))
      .toBeInTheDocument();
    const rows = within(card).getAllByRole("row").slice(1) as HTMLTableRowElement[];
    expect(rows.map((r) => r.cells[1]!.textContent)).toEqual(
      ["nothing: the clean table", "noise ±10% on amount in 50% of rows"]);
    expect(rows[1]!.cells[3]!.textContent).toBe("recall 0.74 (n = 250) · −0.070, at most 0.050");
    expect(within(rows[1]!).getByText("✕ degraded")).toBeInTheDocument();
  });

  it("reads one run when the address names it, and says what it lacks", async () => {
    const { client, sent, ready } = api();
    await ready;
    render(<Models api={client} project={project} runId={RUN.run_id} />);
    expect(await screen.findByText(/This run has no model check/)).toBeInTheDocument();
    expect(sent.some((s) => s.path.startsWith(`/v1/assurance/runs/${RUN_MODEL.run_id}/`))).toBe(false);
    expect(screen.getByRole("link", { name: "newest of each kind" })).toHaveAttribute("href", "#/models");
  });

  it("shows the API's refusal", async () => {
    const { client, ready } = api({ "GET /v1/assurance/runs": json({ title: "Too many requests", code: "rate.limited" }, 429) });
    await ready;
    render(<Models api={client} project={project} runId={null} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests");
  });

  it("names model checks by rule and formats small numbers", () => {
    expect(["tevv.recall", "drift.amount", "robustness.clean", "recovery.rpo_truth", "schema"].map(familyOf))
      .toEqual(["tevv", "drift", "robustness", null, null]);
    expect([num(0.812903), num(0.041), num(0), num(null)]).toEqual(["0.81", "0.041", "0.00", "—"]);
    expect(perturbed({ kind: "missing", columns: ["channel"], share: 1 })).toBe("channel left empty");
    expect(perturbed({ kind: "unknown_category", columns: ["channel"], share: 0.2 }))
      .toBe("channel in 20% of rows set to an unseen category");
  });
});
