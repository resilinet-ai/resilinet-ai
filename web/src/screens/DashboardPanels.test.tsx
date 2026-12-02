import { render, screen, within } from "@testing-library/react";
import type { Measurement, Observation, Run } from "../api";
import { RECOVERY, RUN } from "../fake";
import { ModelPanel, RtoChart, rtoSeries, tally } from "./DashboardPanels";

const items = RECOVERY.items as Measurement[];

function measured(id: string, objective: number | null): Measurement {
  return { ...items[0]!, measurement_id: id, rto_objective_seconds: objective };
}

function obs(rule: string, outcome: string): Observation {
  return { observation_id: rule, step_key: "item-1", rule, outcome, kind: "metric" } as Observation;
}

describe("RTO chart (FR-08.1)", () => {
  it("draws only the measurements that share the most common objective", () => {
    const mixed = [measured("a", 600), measured("b", 1800), measured("c", 1800), measured("d", null)];
    const series = rtoSeries(mixed)!;
    expect(series.objective).toBe(1800);
    expect(series.bars.map((m) => m.measurement_id)).toEqual(["b", "c"]);
    expect(series.others).toBe(2);
    // a tie goes to the newest measurement's objective
    expect(rtoSeries([measured("a", 600), measured("b", 1800)])!.objective).toBe(600);
    expect(rtoSeries([measured("a", null)])).toBeNull();
  });

  it("labels each bar with its value and run, and marks a miss with ✕", () => {
    render(<RtoChart recovery={RECOVERY as never} />);
    const bars = within(screen.getByRole("list", { name: /30.0 min objective/ })).getAllByRole("listitem");
    expect(bars).toHaveLength(3);
    expect(bars[0]).toHaveTextContent("ledger-resilience@3");
    expect(bars[0]).toHaveTextContent("✓ 24.2 min");
    expect(within(bars[0]!).getByRole("link")).toHaveAttribute("href", `#/runs/${RUN.run_id}`);
    expect(bars[1]).toHaveTextContent("✕ 34.6 min");
    expect(bars[2]).toHaveTextContent("✕ not restored");
    expect(screen.getByText(/n = 3 recoveries/)).toBeInTheDocument();
  });

  it("says when nothing has an objective, or the API fails", () => {
    const { unmount } = render(<RtoChart recovery={{ ...RECOVERY, items: [] } as never} />);
    expect(screen.getByText("No recovery measured with an RTO objective in the window.")).toBeInTheDocument();
    unmount();
    render(<RtoChart recovery="error" />);
    expect(screen.getByText(/cannot be read now/)).toBeInTheDocument();
  });
});

describe("model panel (FR-09.1–09.3)", () => {
  const run = RUN as Run;

  it("counts outcomes without the sample and baseline observations", () => {
    const t = tally({ run, steps: [["item-1", [obs("tevv.sample", "pass"), obs("tevv.recall", "pass"),
      obs("tevv.precision", "fail"), obs("tevv.f1", "error")]]] })!;
    expect(t).toMatchObject({ n: 3, failed: 1, notJudged: 1 });
    expect(tally({ run, steps: [["item-3", [obs("robustness.sample", "pass"), obs("robustness.clean", "pass"),
      obs("robustness.noise", "pass")]]] })).toMatchObject({ n: 1, failed: 0 });
    expect(tally(null)).toBeNull();
  });

  it("shows each kind of check, or that there is none", () => {
    render(<ModelPanel results={{
      tevv: { run, steps: [["item-1", [obs("tevv.recall", "pass"), obs("tevv.precision", "fail")]]] },
      drift: null,
      robustness: { run, steps: [["item-3", [obs("robustness.noise", "pass")]]] },
    }} />);
    const panel = screen.getByRole("article", { name: "Models & drift" });
    expect(panel).toHaveClass("alert");
    expect(panel).toHaveTextContent("1 of 2 metrics missed its target");
    expect(panel).toHaveTextContent("No drift check");
    expect(panel).toHaveTextContent("0 of 1 perturbation degraded beyond its allowed drop");
  });
});
