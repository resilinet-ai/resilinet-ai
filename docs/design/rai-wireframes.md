# Resilinet-AI (RAI): MVP Wireframes

| | |
| --- | --- |
| **Version** | v0.2 (reconstructed draft), 2026-11-17; screens redrawn 2026-11-18 from the recovered v0.1 screen 01 |
| **Status** | Draft. **Pending review and approval by the author of record**, Trevor Kauyu (ADR-007) |
| **Baseline** | This document (decision DESIGN-V03). The other v0.1 screens, found on 2026-11-20, are not adopted; the release decision on W05 comes from them (B-42) |

> **How this document was made.** The v0.1 wireframes were made on 2026-11-13 in a visual design tool and were never exported to this repository. One of them, *01 Executive dashboard (FR-11)*, was recovered on 2026-11-18 and is kept unchanged in [`wireframes/v0.1/`](wireframes/v0.1/). The other screens here were drawn on 2026-11-18 by an AI assistant (Claude Code) in the design language of that screen. Their content comes from the requirements in `docs/traceability.csv`, the platform modules M01–M14 (Spec section 3), and the data the API already returns. They are **not the v0.1 designs**. Field names follow the API and the SandboxBank contracts. **All values are illustrative and synthetic.**

## 1. The recovered v0.1 screen

![v0.1 screen 01, Executive dashboard (FR-11), 2026-11-13](wireframes/png/v0.1-01-executive-dashboard.png)

*v0.1 screen 01, Executive dashboard, as made on 2026-11-13* (file [`wireframes/v0.1/2026-11-13-01-executive-dashboard.html`](wireframes/v0.1/2026-11-13-01-executive-dashboard.html), SHA-256 `8589a5689ec5c030…`, a standalone page from the design tool). It sets the design language for the other screens:
- a left navigation: Dashboard, Runs, Chaos scenarios, Contracts & data, Approvals & gates, Evidence, Environments;
- a project header with tenant, project, environment and role;
- the synthetic-data banner;
- cards with an uppercase label and a requirement tag;
- tables of runs with verdict pills;
- every metric with its numerator, denominator and window.

## 2. Rules for every screen

- **Persistent synthetic-data banner (FR-11.2)** on every page. It cannot be dismissed and reads *SYNTHETIC DATA · SandboxBank reference system · Not a production result* (v0.1 wording). An `authorized_snapshot` project reads *AUTHORISED SNAPSHOT · sandbox only*. Before a tenant is chosen, the banner states the operating boundary instead.
- **Every metric shows its definition, n and window (NFR-USE-1).** A number never appears without its denominator and period. Composite scores without a denominator (a single "resilience score", for example) are deliberately left out for that reason.
- **Requirement tags.** Each card carries the requirement it serves, as v0.1 does, so a reviewer can trace a screen to `docs/traceability.csv`.
- **Themes (D10).** Midnight (dark, default), Clarity, Evergreen and High contrast are switchable in the header. Clarity keeps the v0.1 palette. All four meet **WCAG 2.2 AA** (NFR-USE-2): text contrast, keyboard operation, visible focus. No information is carried by colour alone: every status pill has a word *and* an icon, missed bars are marked ✕, and a selected row is outlined as well as shaded.
- **Read-only by role.** Controls a role cannot use are hidden. A control that is unavailable for a reason, such as reviewing your own scenario, is shown disabled with the reason. Finished runs, observations and approvals are append-only (NFR-AUD-1), so their screens have no edit controls.
- **Planned features are marked.** Screens or panels that wait on an API not built yet carry a *planned* badge and name the backlog item.

## 3. Screens

The wireframe set is one self-contained page, [`wireframes/rai-wireframes.html`](wireframes/rai-wireframes.html): open it in a browser, use the navigation, and switch theme in the header. The images below are rendered from it by `scripts/render_wireframes.py`.

| ID | Screen | Modules | Requirements | API |
| --- | --- | --- | --- | --- |
| W01 | Executive dashboard (v0.1 screen 01, extended) | M11, M03, M04, M07, M08, M10 | FR-11.1, FR-11.2, FR-03, FR-04.1, FR-07, FR-08, FR-10.1 | runs and observations; findings planned |
| W02 | Runs: run detail | M06, M04 | FR-06.1, FR-06.2, FR-04.1, NFR-REP-1 | `GET /v1/assurance/runs/{id}`, `/observations`, `/lineage` |
| W03 | Chaos scenarios: definition and review | M07, M12 | FR-07.1, FR-07.2, NFR-SAF-1, NFR-AUD-1 | `GET /v1/scenarios/{id}`, `POST /v1/scenarios/{id}/approvals` |
| W04 | Contracts & data | M02, M03, M05 | FR-02.1, FR-02.3, FR-03.1–03.4, FR-05.1 | assets and contracts; connectors from operator configuration |
| W05 | Approvals & gates | M10, M12 | FR-10.1, FR-12.1, FR-12.2 | findings: `/v1/projects/{id}/findings`, `/v1/findings/{id}/retest`; waivers: `/v1/findings/{id}/waivers`, `/v1/waivers/{id}/decisions`; gate: `/v1/projects/{id}/gate` |
| W06 | Evidence | M13 | FR-13.1, FR-13.2, NFR-AUD-2 | `GET /v1/assurance/runs/{id}/evidence`, `GET /v1/evidence/public-key`; `rai verify` |
| W07 | Environments (admin) | M01, M07 | FR-07.2, NFR-SAF-1 | `/v1/environments`, `/v1/environments/{id}/targets` |
| W08 | Recovery | M08 | FR-08.1, FR-08.2, FR-08.3 | `GET /v1/assurance/recovery`; consistency from observations |
| W09 | Models & drift | M09 | FR-09.1, FR-09.2, FR-09.3 | a run's observations: `tevv.*`, `drift.*`, `robustness.*` (`/v1/assurance/runs/{id}/observations`) |
| W10 | Sign-in and tenant choice | M01 | FR-01.1, NFR-SEC-1 | `POST /v1/auth/login`, `GET /v1/me` |

**Built in the UI (`web/`):** W01 Dashboard (the landing screen; its benchmark panel is not built yet, since `rai-bench` scores it, not the API), W02 Runs, W03 Chaos scenarios, W04 Contracts & data, W05 Approvals & gates, W06 Evidence, W07 Environments, W08 Recovery, W09 Models & drift and W10 Sign-in: every screen, with the synthetic-data banner on each. A screen added later appears in the navigation marked *planned* until it is built. Screenshots of each, as built: [the screens](../screens.md) (`docs/ui/`).

W01–W07 follow the order of the v0.1 navigation. W08–W10 are added: v0.1 had no screen for recovery (M08) or model drift (M09) in its navigation, and sign-in sits outside it. **Module coverage:** every module M01–M13 has a screen. M14 (docs site, quick-start and playbooks) is documentation, not a screen.

### W01. Executive dashboard

![W01 Executive dashboard, Midnight theme](wireframes/png/dashboard.png)

v0.1 screen 01 is kept and extended with the panels the platform's executive summary calls for:
- data lineage and validation (the P1 and P2 pipeline, schema conformance, data-quality issues by rule);
- controlled chaos testing (latest scenarios and their results);
- a TEVV summary: seeded defects detected and false alarms on clean batches (Protocol section 6), and incidents by type.

The RTO chart now shows only runs of scenarios that share its 30-minute target, labels each bar with its value and run, and marks misses with ✕ as well as colour.

*Built*, except the TEVV summary of seeded defects and false alarms, which `rai-bench` scores and the API does not serve; the dashboard lists it as planned. The RTO chart takes the most common objective among the window's measurements rather than a fixed 30 minutes, and says how many it leaves out. A model panel counts what the newest evaluation, drift and robustness checks found failing, with their runs, and links to W09.

### W02. Runs: run detail

![W02 Run detail](wireframes/png/runs.png)

### W03. Chaos scenarios: definition and review

![W03 Chaos scenario review](wireframes/png/scenario.png)

*Built*, with a list of every version in front of it. Three differences from the image: a scenario is not bound to an environment, so the header names none and the faults table has no *Ceiling* column (the agent enforces each environment's ceiling when it runs); an approval carries the expiry the reviewer chooses (B-43, default 30 days, at most 90); and the review panel says what changed from the previous version. The viewer is a reviewer who did not write the scenario, so the decision buttons are enabled. The author sees them disabled, with the reason, and the database refuses self-approval too.

### W04. Contracts & data

![W04 Contracts and data](wireframes/png/contracts.png)

Rules, severities and limits are those of `contracts/sandboxbank/transactions_raw.yaml`.

*Built.* Differences from the image: the connector cards are replaced by a description, because connectors, their paths and credentials come from the operator's configuration and no tenant API lists them. The contract card shows each column's checks as the contract states them; the rule results sit in a separate *Last batch* card, from the newest of the project's last five finished runs that checked the asset, with schema drift beneath. A *Derived from* card lists the asset's declared inputs (FR-04.1). Engineers publish a new version in a disclosure under the contract, not from a header button.

### W05. Approvals & gates

![W05 Approvals and gates](wireframes/png/approvals.png)

*Built.* Two differences from the image: a waiver names no approver when it is asked for, since any reviewer other than its requester and the finding's owner may decide it (FR-12.1); and the findings count has no "in all" total, which the API does not return. Under the gate, a **release decision** panel (B-42). The reviewer names the release (for example `v1.4`) and chooses approve or reject with a justification. Approve is disabled, with the reason, while the gate is blocked, and the decision records the gate's state at that moment in the audit chain.

### W06. Evidence

![W06 Evidence export](wireframes/png/evidence.png)

*Built*, on the evidence API (B-34, B-35), so the *planned* badge is gone. Three differences from the image. The screen does not show a `rai verify` result: it gives the command to run, with the server's public key, because a check run by the server whose bundles are being checked would prove nothing. The scope is a finished run, the only scope the API exports. After an export, the screen reads `bundle.json` from the saved file and shows the anchor, the counts and the bundle's own limitations statement (B-45).

### W07. Environments

![W07 Environments and the target allow-list](wireframes/png/environments.png)

*Built.* Differences from the image: every role can open it read-only, as the API allows, and only admins see the controls; the allow-list shows each container's pinned image (B-45) and an http target's scoring URL (FR-09.3); and an admin can change the fault ceiling and retire or reactivate an environment, with the revision read (`If-Match`). Removing a target and retiring an environment each take a second click. The ceiling is set in seconds, as the API stores it.

### W08. Recovery

![W08 Recovery](wireframes/png/recovery.png)

### W09. Models & drift

![W09 Models and drift](wireframes/png/models.png)

*Built*, so the *Planned API* badge is gone: model checks are test cases of a plan (`tevv_metric`, `drift_check`, `robustness_check`), and their results are a run's observations, so the screen needs no API of its own. For each kind it shows the newest of the project's last ten finished runs that has one, or a single run named in the address (`#/models/<run>`), linked to the run. Differences from the image: the headline cards become one card per metric, each with its interval, numerator and denominator and its target; the drift table adds KS with its p-value, the PSI band and both sample sizes; robustness (FR-09.3, built since the image was drawn) gets its own table of variants, what each perturbed and how far each metric dropped. There is no *Model card* button: the model card is `sandboxbank/MODEL_CARD.md`, a document of the reference system, not something the API serves.

### W10. Sign-in and tenant choice

![W10 Sign-in](wireframes/png/signin.png)

## 4. Themes

The same dashboard in the three other themes (Midnight is above):

| Clarity (the v0.1 palette) | Evergreen | High contrast |
| --- | --- | --- |
| ![Clarity](wireframes/png/dashboard-clarity.png) | ![Evergreen](wireframes/png/dashboard-evergreen.png) | ![High contrast](wireframes/png/dashboard-contrast.png) |

## 5. Differences from v0.1 screen 01

- **Theme switcher and Midnight default** (D10). v0.1 is drawn in the light palette, which is kept as Clarity.
- **Status pills gain an icon** (✓ ✕ ⊘ ◷ ▲) beside the word, and missed bars are marked ✕, so status never depends on colour (NFR-USE-2).
- **The RPO card's method link** reads "seeding-log ground truth" instead of "recovery-1.0", because RPO is now checked against the seeding log (B-30).
- **Two navigation items added:** Recovery and Models & drift.
- **The RTO chart** restricted to one target, as above.

## 6. Traceability

Every requirement cited here is in `docs/traceability.csv`. No requirement is marked as satisfied by these wireframes: the matrix credits the tests of the built UI, not the designs. The UI (`rai-web`, ADR-004) has sign-in, the shell with the synthetic-data banner, Runs, the Dashboard, Chaos scenarios, Approvals & gates, Evidence, Environments, Contracts & data, Recovery and Models & drift built (B-37, FR-11.1, FR-03, FR-04.1, FR-07, FR-10, FR-12, FR-13, FR-08, FR-09, NFR-SAF-1). The Dashboard's benchmark and model-drift panels are not built yet, and these wireframes remain their design input.
