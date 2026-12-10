import { DEMO_ROLES, type DemoRole } from "./demo";

// What each role changes, and on which screens. Most screens read the same for everyone, so
// without this a visitor who switches role on the dashboard sees nothing change.
const ROLE_NOTES: Record<DemoRole, { text: string; screens: [string, string][] }> = {
  viewer: { text: "A viewer reads every screen and changes nothing: no buttons anywhere.", screens: [] },
  engineer: {
    text: "An engineer records fixes and retests for findings, and publishes contract versions.",
    screens: [["approvals", "Approvals & gates"], ["contracts", "Contracts & data"]],
  },
  reviewer: {
    text: "A reviewer (Grace, not Ada, who wrote the work) approves or rejects scenarios, waivers and releases.",
    screens: [["approvals", "Approvals & gates"], ["scenarios", "Chaos scenarios"]],
  },
  admin: {
    text: "An admin decides like a reviewer, and also registers, changes and retires environments.",
    screens: [["environments", "Environments"], ["approvals", "Approvals & gates"]],
  },
};

// The demo's top bar: what this is, a role switch (a new role reloads the demo as that
// person, keeping the screen), what that role can do and where to see it, and where to run
// RAI for real. Links are relative to the docs site, where the demo lives under demo/.
export function DemoBar({ role }: { role: DemoRole }) {
  const view = (next: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("role", next);
    window.location.assign(url.toString());
  };
  const note = ROLE_NOTES[role];
  return (
    <aside className="demo-bar" aria-label="About this demo">
      <p>
        <strong>Demo</strong>: the real RAI web UI on built-in sample data. Nothing is saved, and nothing
        leaves your browser.
      </p>
      <label>
        View as{" "}
        <select value={role} onChange={(e) => view(e.target.value)}>
          {DEMO_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <nav aria-label="Demo links">
        <a href="../quickstart/">Run it yourself</a>
        <a href="../">Docs</a>
        <a href="https://github.com/resilinet-ai/resilinet-ai">Source</a>
      </nav>
      <p className="demo-role" role="status">
        {note.text}
        {note.screens.length > 0 && <> See it on{" "}
          {note.screens.map(([id, label], i) => (
            <span key={id}>{i > 0 && " and "}<a href={`#/${id}`}>{label}</a></span>
          ))}. Other screens are the same for every role.</>}
      </p>
    </aside>
  );
}
