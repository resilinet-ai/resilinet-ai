import { DEMO_ROLES, type DemoRole } from "./demo";

// The demo's top bar: what this is, a role switch (a new role reloads the demo as that
// person, keeping the screen), and where to run RAI for real. Links are relative to the
// docs site, where the demo lives under demo/.
export function DemoBar({ role }: { role: DemoRole }) {
  const view = (next: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("role", next);
    window.location.assign(url.toString());
  };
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
    </aside>
  );
}
