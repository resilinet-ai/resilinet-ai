# The web UI, screen by screen

Every screen of RAI's web UI, in the default Midnight theme. Each one is the wireframe of the same number in [the wireframe set](design/rai-wireframes.md), as built. The synthetic-data banner is on every screen and cannot be dismissed.

To click through these screens yourself, as any role, open [the demo](https://resilinet-ai.github.io/resilinet-ai/demo/): the same UI on the same sample data, in your browser, with nothing saved.

These pictures are taken from the real UI running against the web tests' fixtures (`web/src/demo.ts`), not a live server. The data is made up and the same every time, so the pictures change only when the UI does. To retake them, follow [`scripts/capture_ui.py`](../scripts/capture_ui.py).

## W01. Dashboard

The landing screen: every number with its denominator, its window and its definition, the recovery-time chart against one RTO objective, and what the newest model checks found.

![Dashboard](ui/dashboard.png)

## W02. Runs

The project's runs, newest first, with one open: its failing rules, the release gate and the evidence download.

![Runs, with a run open](ui/runs.png)

## W03. Chaos scenarios

A version under review, seen by a reviewer who did not write it: its blast radius, its faults in order and its recovery plan, with what changed since the last approved version.

![A chaos scenario under review](ui/scenarios.png)

## W04. Contracts & data

An asset's contract, column by column, and what the newest batch that checked it found, including schema drift.

![Contracts & data](ui/contracts.png)

## W05. Approvals & gates

The findings behind the release gate, one of them open, with a waiver waiting for a reviewer's decision.

![Approvals & gates](ui/approvals.png)

## W06. Evidence

Exporting a run's evidence bundle, and the server's public key to check its signature with `rai verify`.

![Evidence](ui/evidence.png)

## W07. Environments

Where faults may run, and on what, as an admin sees it: the target allow-list and the forms to change it.

![Environments, as an admin](ui/environments.png)

## W08. Recovery

RTO, RPO and post-recovery consistency, each against its scenario's objective, run by run.

![Recovery](ui/recovery.png)

## W09. Models & drift

The newest model evaluation, drift check and robustness test, each estimate with its sample size.

![Models & drift](ui/models.png)

## W10. Sign-in

![Sign-in](ui/signin.png)
