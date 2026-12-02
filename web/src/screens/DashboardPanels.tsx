import type { Measurement, Observation, Recovery } from "../api";
import { type Family, type Found } from "./Models";
import { duration } from "./Recovery";
import { shortId } from "./Runs";

// W01's recovery-time chart (FR-08.1) and model panel (FR-09.1–09.3). The chart draws
// only measurements that share one RTO objective, so every bar is read against the same
// target; each bar carries its value and run, and a miss is marked ✕ as well as by
// colour. The bars are SVG sized by attributes: the CSP allows no inline style.

const BARS = 12;

export interface RtoSeries {
  objective: number;
  bars: Measurement[];
  total: number; // measurements with this objective
  others: number; // measurements in the window with another objective or none
}

/** The measurements of the most common RTO objective (ties: the newest's), newest first. */
export function rtoSeries(items: Measurement[]): RtoSeries | null {
  const counts = new Map<number, number>();
  for (const m of items) {
    if (m.rto_objective_seconds !== null) {
      counts.set(m.rto_objective_seconds, (counts.get(m.rto_objective_seconds) ?? 0) + 1);
    }
  }
  if (!counts.size) return null;
  let objective = -1;
  for (const [value, n] of counts) {
    if (objective < 0 || n > counts.get(objective)!) objective = value; // Map keeps first-seen (newest) order
  }
  const shared = items.filter((m) => m.rto_objective_seconds === objective);
  return { objective, bars: shared.slice(0, BARS), total: shared.length, others: items.length - shared.length };
}

export function RtoChart({ recovery }: { recovery: Recovery | null | "error" }) {
  const series = recovery && recovery !== "error" ? rtoSeries(recovery.items) : null;
  const values = series?.bars.filter((m) => m.restored_at !== null).map((m) => Number(m.rto_seconds)) ?? [];
  const scale = series ? Math.max(series.objective * 1.25, ...values) : 1;
  const pct = (seconds: number) => `${((100 * seconds) / scale).toFixed(1)}%`;
  return (
    <article className="card" aria-labelledby="rto-h">
      <div className="row"><h2 id="rto-h">Recovery time per run</h2><span className="tag">FR-08.1</span></div>
      {recovery === null ? (
        <p className="note" role="status">Loading…</p>
      ) : recovery === "error" ? (
        <p className="note">Recovery measurements cannot be read now. See the <a href="#/recovery">Recovery</a> screen.</p>
      ) : !series ? (
        <p className="note">No recovery measured with an RTO objective in the window.</p>
      ) : (
        <>
          <p className="small">Target {duration(series.objective)} · the line on each bar · newest first</p>
          <ul className="plain rto" aria-label={`Recovery time against the ${duration(series.objective)} objective`}>
            {series.bars.map((m) => {
              const restored = m.restored_at !== null;
              const seconds = Number(m.rto_seconds);
              const missed = !restored || m.rto_met === false;
              return (
                <li key={m.measurement_id} className="rto-row">
                  <span className="rto-name">
                    {m.scenario_name}@{m.scenario_version} · <a className="mono" href={`#/runs/${m.run_id}`}
                      title={m.run_id}>{shortId(m.run_id)}</a>
                  </span>
                  <svg className="rto-track" width="100%" height="12" aria-hidden="true" focusable="false">
                    <rect className="rto-bg" x="0" y="1" width="100%" height="10" rx="5" />
                    {restored && <rect className={missed ? "rto-fill miss" : "rto-fill"} x="0" y="1"
                      width={pct(seconds)} height="10" rx="5" />}
                    <line className="rto-target" x1={pct(series.objective)} x2={pct(series.objective)} y1="0" y2="12" />
                  </svg>
                  <span className={missed ? "n bad" : "n"}>
                    {restored ? `${missed ? "✕" : "✓"} ${duration(seconds)}` : "✕ not restored"}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="small">
            n = {series.bars.length} {series.bars.length === 1 ? "recovery" : "recoveries"}
            {series.total > series.bars.length && `, the newest of ${series.total} with this objective`}
            {series.others > 0 && ` · ${series.others} with another objective or none are left out`}
            {recovery.truncated && " · the window has more than were read"}
            {" "}· <a href="#/recovery">Recovery</a>
          </p>
        </>
      )}
    </article>
  );
}

export interface Tally {
  run: Found["run"];
  n: number;
  failed: number;
  notJudged: number;
}

/** Outcomes of one kind of model check, without its sample and baseline observations. */
export function tally(found: Found | null): Tally | null {
  if (!found) return null;
  const obs: Observation[] = found.steps.flatMap(([, list]) => list)
    .filter((o) => !["tevv.sample", "robustness.sample", "robustness.clean"].includes(o.rule));
  return {
    run: found.run,
    n: obs.length,
    failed: obs.filter((o) => o.outcome === "fail").length,
    notJudged: obs.filter((o) => o.outcome !== "pass" && o.outcome !== "fail").length,
  };
}

const LINES: { family: Family; label: string; tag: string; unit: [string, string]; failed: string;
  none: string }[] = [
  { family: "tevv", label: "Evaluation", tag: "FR-09.1", unit: ["metric", "metrics"], failed: "missed its target",
    none: "No model evaluation" },
  { family: "drift", label: "Drift", tag: "FR-09.2", unit: ["column", "columns"], failed: "drifted",
    none: "No drift check" },
  { family: "robustness", label: "Robustness", tag: "FR-09.3", unit: ["perturbation", "perturbations"],
    failed: "degraded beyond its allowed drop", none: "No robustness test" },
];

export function ModelPanel({ results }: { results: Record<Family, Found | null> | null | "error" }) {
  const tallies = results && results !== "error"
    ? LINES.map((line) => ({ line, t: tally(results[line.family]) })) : [];
  const bad = tallies.some(({ t }) => t && t.failed > 0);
  return (
    <article className={bad ? "card alert" : "card"} aria-labelledby="models-panel-h">
      <div className="row"><h2 id="models-panel-h">Models &amp; drift</h2><span className="tag">FR-09</span></div>
      {results === null ? (
        <p className="note" role="status">Looking for model checks…</p>
      ) : results === "error" ? (
        <p className="note">Model checks cannot be read now. See the <a href="#/models">Models &amp; drift</a> screen.</p>
      ) : (
        <dl className="kv">
          {tallies.map(({ line, t }) => (
            <div key={line.family}>
              <dt>{line.label} <span className="tag">{line.tag}</span></dt>
              <dd>
                {!t ? line.none : (
                  <>
                    <span className={t.failed ? "bad" : undefined}>
                      {t.failed} of {t.n} {t.n === 1 ? line.unit[0] : line.unit[1]} {line.failed}
                    </span>
                    {t.notJudged > 0 && ` · ${t.notJudged} not judged`}
                    {" "}· run <a className="mono" href={`#/runs/${t.run.run_id}`} title={t.run.run_id}>
                      {shortId(t.run.run_id)}</a>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="small">
        The newest check of each kind in the project's last finished runs, whatever the window ·{" "}
        <a href="#/models">Models &amp; drift</a>
      </p>
    </article>
  );
}
