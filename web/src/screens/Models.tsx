import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ApiError, type Api, type Asset, type Observation, type Page, type Project, type Run } from "../api";
import { short } from "./Evidence";
import { shortId } from "./Runs";

// W09: models and drift (FR-09.1, FR-09.2, FR-09.3). What the project's newest model
// checks found: a classifier's metrics with their intervals and counts, drift between a
// reference and a current dataset, and how the metrics hold up under perturbed inputs.
// The checks are test cases of a plan, so their results are a run's observations: this
// screen reads them, and needs no API of its own. No number without its n (NFR-USE-1).

const RUNS_SEARCHED = 10;
const PAGES_PER_RUN = 10;

export type Family = "tevv" | "drift" | "robustness";
const FAMILIES: Family[] = ["tevv", "drift", "robustness"];

export interface Found {
  run: Run;
  steps: [string, Observation[]][]; // by step, in plan order
}

type Results = Record<Family, Found | null>;

function message(caught: unknown): string {
  return caught instanceof ApiError ? caught.message : "The RAI API cannot be reached.";
}

export function familyOf(rule: string): Family | null {
  const prefix = rule.split(".", 1)[0];
  return FAMILIES.find((f) => f === prefix) ?? null;
}

/** For each kind of model check, the newest finished run of the project that has one. */
export async function newestChecks(api: Api, projectId: string, runId: string | null): Promise<Results> {
  const found: Results = { tevv: null, drift: null, robustness: null };
  const runs = await api.get<Page<Run>>(`/v1/assurance/runs?project_id=${projectId}&limit=50`);
  let finished = runs.items.filter((r) => r.finished_at !== null);
  if (runId) finished = finished.filter((r) => r.run_id === runId);
  for (const run of finished.slice(0, RUNS_SEARCHED)) {
    const wanted = FAMILIES.filter((f) => found[f] === null);
    if (!wanted.length) break;
    const seen: Record<Family, Map<string, Observation[]>> = { tevv: new Map(), drift: new Map(), robustness: new Map() };
    let cursor: string | null = null;
    for (let n = 0; n < PAGES_PER_RUN; n += 1) {
      const query: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
      const page: Page<Observation> = await api.get<Page<Observation>>(
        `/v1/assurance/runs/${run.run_id}/observations?limit=200${query}`);
      for (const o of page.items) {
        const family = o.kind === "metric" ? familyOf(o.rule) : null;
        if (!family || !wanted.includes(family)) continue;
        const list = seen[family].get(o.step_key) ?? [];
        list.push(o);
        seen[family].set(o.step_key, list);
      }
      cursor = page.next_cursor;
      if (!cursor) break;
    }
    for (const f of wanted) {
      if (seen[f].size) {
        found[f] = { run, steps: [...seen[f].entries()].sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })) };
      }
    }
  }
  return found;
}

/** Two decimals, or three below 0.1, so a small PSI or drop is not shown as 0.00. */
export function num(value: unknown): string {
  if (typeof value !== "number") return "—";
  return Math.abs(value) < 0.1 && value !== 0 ? value.toFixed(3) : value.toFixed(2);
}

function count(value: unknown): string {
  return typeof value === "number" ? value.toLocaleString("en-US") : "—";
}

function label(rule: string): string {
  return rule.slice(rule.indexOf(".") + 1).replaceAll("_", " ");
}

function Verdict({ o, pass = "✓ met", fail = "✕ missed" }: { o: Observation; pass?: string; fail?: string }) {
  if (o.outcome === "pass") return <span className="pill pass">{pass}</span>;
  if (o.outcome === "fail") return <span className="pill fail">{fail}</span>;
  if (o.outcome === "error") return <span className="pill warn">▲ not judged</span>;
  return <span className="pill neutral">⊘ skipped</span>;
}

function RunLine({ run, children }: { run: Run; children?: ReactNode }) {
  return (
    <p className="small">
      Run <a href={`#/runs/${run.run_id}`}>{shortId(run.run_id)}</a>
      {run.finished_at && ` · finished ${run.finished_at.slice(0, 16).replace("T", " ")} UTC`}
      {children}
    </p>
  );
}

export function Models({ api, project, runId }: { api: Api; project: Project | null; runId: string | null }) {
  const [results, setResults] = useState<Results | null>(null);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!project) return;
    setError(null);
    setResults(null);
    api.get<Page<Asset>>(`/v1/projects/${project.project_id}/assets?limit=200`)
      .then((page) => setNames(new Map(page.items.map((a) => [a.asset_id, a.name]))), () => undefined);
    try {
      setResults(await newestChecks(api, project.project_id, runId));
    } catch (caught) {
      setError(message(caught));
    }
  }, [api, project, runId]);

  useEffect(() => {
    void load();
  }, [load]);

  const asset = (obs: Observation[]) => names.get(obs[0]?.asset_id ?? "") ?? "the target asset";
  const none = results && FAMILIES.every((f) => results[f] === null);
  return (
    <section className="screen" aria-labelledby="models-h">
      <div className="head">
        <div>
          <h1 id="models-h">Models &amp; drift</h1>
          <p className="sub">
            {runId ? <>Model checks of run {shortId(runId)} · <a href="#/models">newest of each kind</a></>
              : `The newest model checks of each kind, from the project's last ${RUNS_SEARCHED} finished runs.`}
          </p>
        </div>
        <button type="button" className="btn sm" onClick={() => void load()} disabled={!project}>Refresh</button>
      </div>
      {error && <div className="box alert" role="alert">{error}</div>}
      {!project ? (
        <p className="note">Choose a project to see its model checks.</p>
      ) : results === null ? (
        !error && <p className="note" role="status">Looking for model checks…</p>
      ) : (
        <div className="vstack">
          {none && (
            <article className="card">
              <p className="note">
                {runId ? "This run has no model check." : `None of the project's last ${RUNS_SEARCHED} finished runs has a model check.`}{" "}
                Model checks are test cases of a plan: <code>tevv_metric</code> (FR-09.1), <code>drift_check</code>{" "}
                (FR-09.2) and <code>robustness_check</code> (FR-09.3); see <code>docs/api.md</code>.
              </p>
            </article>
          )}
          {results.tevv?.steps.map(([step, obs]) => (
            <Evaluation key={step} run={results.tevv!.run} asset={asset(obs)} obs={obs} />
          ))}
          {results.drift?.steps.map(([step, obs]) => (
            <Drift key={step} run={results.drift!.run} asset={asset(obs)} obs={obs} />
          ))}
          {results.robustness?.steps.map(([step, obs]) => (
            <RobustnessCard key={step} run={results.robustness!.run} asset={asset(obs)} obs={obs} />
          ))}
          {!none && (
            <p className="small">
              {FAMILIES.filter((f) => results[f] === null).map((f) => ({
                tevv: "No model evaluation (FR-09.1)", drift: "No drift check (FR-09.2)",
                robustness: "No robustness test (FR-09.3)" }[f])).join(" · ")}
              {FAMILIES.some((f) => results[f] === null) && (runId ? " in this run." : " in the runs searched.")}
              {" "}Every estimate shows its sample size; a check with too few rows is reported as not judged, never as a pass.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function hasTarget(x: Record<string, unknown>): boolean {
  return typeof x.at_least === "number" || typeof x.at_most === "number";
}

function Evaluation({ run, asset, obs }: { run: Run; asset: string; obs: Observation[] }) {
  const sample = obs.find((o) => o.rule === "tevv.sample");
  const s = sample?.observed_value ?? {};
  const e = sample?.expected ?? {};
  const metrics = obs.filter((o) => o !== sample);
  return (
    <article className="card vstack" aria-label={`Model evaluation of ${asset}`}>
      <div className="row"><h2>{asset} · model evaluation</h2><span className="tag">FR-09.1</span></div>
      <RunLine run={run}>
        {typeof e.threshold === "number" && ` · flagged at score ≥ ${e.threshold}`}
        {` · ${count(s.rows_used)} of ${count(s.rows_read)} rows used`}
        {` · ${count(s.positives)} positives, ${count(s.negatives)} negatives`}
      </RunLine>
      {typeof s.error === "string" && s.error && <div className="box alert" role="alert">{s.error}</div>}
      <div className="grid g4">
        {metrics.map((o) => {
          const v = o.observed_value;
          const x = o.expected;
          const target = typeof x.at_least === "number" ? `target at least ${x.at_least}`
            : typeof x.at_most === "number" ? `target at most ${x.at_most}` : "reported, no target";
          return (
            <div key={o.observation_id} className="box vstack" role="group" aria-label={label(o.rule)}>
              <div className="row"><span className="lbl">{label(o.rule)}</span>
                <Verdict o={o} pass={hasTarget(x) ? "✓ met" : "✓ reported"} /></div>
              <div className="big">{num(v.value)}</div>
              <p className="small">
                {typeof v.low === "number" && typeof v.high === "number"
                  ? `${Math.round(Number(v.confidence ?? 0.95) * 100)}% CI ${num(v.low)}–${num(v.high)} · ` : "no interval · "}
                {typeof v.denominator === "number" ? `${count(v.numerator)} / ${count(v.denominator)}` : `n = ${count(o.row_count)}`}
                {typeof v.counts === "string" && ` (${v.counts})`}
              </p>
              <p className="small">{target}{x.judge_on === "confidence_bound" && ", judged on the interval's bound"}</p>
              {typeof (v.error ?? v.problem) === "string" && <p className="small">{String(v.error ?? v.problem)}</p>}
            </div>
          );
        })}
      </div>
    </article>
  );
}

function Drift({ run, asset, obs }: { run: Run; asset: string; obs: Observation[] }) {
  const first = obs[0]?.observed_value ?? {};
  const reference = obs[0]?.expected.reference_asset;
  return (
    <article className="card vstack" aria-label={`Drift of ${asset}`}>
      <div className="row"><h2>{asset} · drift</h2><span className="tag">FR-09.2</span></div>
      <RunLine run={run}>
        {typeof reference === "string" && ` · reference ${reference} (n = ${count(first.reference_rows)})`}
        {` · current n = ${count(first.current_rows)}`}
      </RunLine>
      <div className="scroll">
        <table className="tbl wrap">
          <caption className="sr-only">Drift by column</caption>
          <thead><tr><th scope="col">Column</th><th scope="col">PSI</th><th scope="col">KS D (p)</th>
            <th scope="col">Alert at</th><th scope="col">n reference / current</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {obs.map((o) => {
              const v = o.observed_value;
              const x = o.expected;
              const alerts = Array.isArray(v.alerts) ? (v.alerts as string[]) : [];
              return (
                <tr key={o.observation_id}>
                  <td><code>{label(o.rule)}</code> <span className="small">{String(v.kind ?? "")}</span></td>
                  <td>{num(v.psi)}{typeof v.band === "string" && <span className="small block">{v.band}</span>}</td>
                  <td>{v.ks_statistic === null || v.ks_statistic === undefined ? "—"
                    : `${num(v.ks_statistic)} (${num(v.ks_p_value)})`}</td>
                  <td>PSI {num(x.psi_alert)}{typeof x.ks_alert === "number" && ` · KS ${num(x.ks_alert)}`}</td>
                  <td>{count(v.reference_rows)} / {count(v.current_rows)}</td>
                  <td>
                    <Verdict o={o} pass="✓ stable" fail="▲ drift" />
                    {(alerts.length > 0 || typeof v.error === "string") && (
                      <span className="small block">{typeof v.error === "string" ? v.error : alerts.join("; ")}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small">PSI below 0.10 is stable, below 0.25 a moderate shift, above that significant. Nulls are left out of both sides.</p>
    </article>
  );
}

interface Perturbation { kind: string; columns: string[]; share: number; scale?: number | null }
interface Drop { value: number | null; degradation: number | null; max_drop: number | null; denominator: number | null }

export function perturbed(p: Perturbation | null | undefined): string {
  if (!p) return "nothing: the clean table";
  const where = `${p.columns.join(", ")}${p.share < 1 ? ` in ${Math.round(p.share * 100)}% of rows` : ""}`;
  if (p.kind === "noise") return `noise ±${Math.round((p.scale ?? 0) * 100)}% on ${where}`;
  if (p.kind === "missing") return `${where} left empty`;
  return `${where} set to an unseen category`;
}

function RobustnessCard({ run, asset, obs }: { run: Run; asset: string; obs: Observation[] }) {
  const sample = obs.find((o) => o.rule === "robustness.sample");
  const s = sample?.observed_value ?? {};
  const e = sample?.expected ?? {};
  const variants = obs.filter((o) => o !== sample);
  const model = s.model && typeof s.model === "object" ? Object.entries(s.model as Record<string, unknown>)
    .map(([k, v]) => `${k} ${String(v)}`).join(" · ") : null;
  return (
    <article className="card vstack" aria-label={`Robustness of ${asset}`}>
      <div className="row"><h2>{asset} · robustness</h2><span className="tag">FR-09.3</span></div>
      <RunLine run={run}>
        {typeof e.scorer === "string" && ` · scored by ${e.scorer}`}
        {model && ` (${model})`}
        {` · ${count(s.rows_used)} of ${count(s.rows_read)} rows used`}
        {typeof s.table_digest === "string" && ` · table sha256 ${short(s.table_digest)}`}
        {e.seed !== undefined && ` · seed ${String(e.seed)}`}
      </RunLine>
      {typeof s.error === "string" && s.error && <div className="box alert" role="alert">{s.error}</div>}
      <div className="scroll">
        <table className="tbl wrap">
          <caption className="sr-only">Metrics under each perturbation</caption>
          <thead><tr><th scope="col">Variant</th><th scope="col">What changed</th><th scope="col">Rows changed</th>
            <th scope="col">Metrics (drop, at most)</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {variants.map((o) => {
              const v = o.observed_value;
              const drops = (v.degradations ?? {}) as Record<string, Drop>;
              const metrics = (v.metrics ?? {}) as Record<string, { value: number | null; denominator: number | null }>;
              return (
                <tr key={o.observation_id}>
                  <td><code>{label(o.rule)}</code></td>
                  <td>{perturbed(v.perturbation as Perturbation | null)}</td>
                  <td>{count(v.rows_perturbed)} of {count(v.rows)}</td>
                  <td>
                    {Object.entries(metrics).map(([name, m]) => {
                      const d = drops[name];
                      return (
                        <span key={name} className="block">
                          {name.replaceAll("_", " ")} {num(m.value)} (n = {count(m.denominator)})
                          {d && d.degradation !== null && ` · −${num(d.degradation)}, at most ${num(d.max_drop)}`}
                        </span>
                      );
                    })}
                  </td>
                  <td>
                    <Verdict o={o} pass="✓ held" fail="✕ degraded" />
                    {typeof v.error === "string" && <span className="small block">{v.error}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small">RAI perturbs the table and the system under test's model scores each variant; RAI never runs the model.</p>
    </article>
  );
}
