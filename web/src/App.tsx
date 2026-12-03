import { useCallback, useEffect, useMemo, useState } from "react";
import { Api, type Me, type Page, type Project, type Tenant } from "./api";
import { Banner } from "./components/Banner";
import { Shell } from "./components/Shell";
import { ThemePicker } from "./components/ThemePicker";
import { SCREENS, useRoute } from "./routes";
import { Approvals } from "./screens/Approvals";
import { Dashboard } from "./screens/Dashboard";
import { Contracts } from "./screens/Contracts";
import { Models } from "./screens/Models";
import { Environments } from "./screens/Environments";
import { Evidence } from "./screens/Evidence";
import { Planned } from "./screens/Planned";
import { Recovery } from "./screens/Recovery";
import { Runs } from "./screens/Runs";
import { Scenarios } from "./screens/Scenarios";
import { SignIn } from "./screens/SignIn";
import { applyTheme, savedTheme, type ThemeId } from "./theme";

export interface Session {
  me: Me;
  tenant: Tenant;
}

// `initial` starts signed in; only the screenshot build (src/shots.tsx) passes it.
export function App({ api: given, initial }: { api?: Api; initial?: Session }) {
  const api = useMemo(() => given ?? new Api(), [given]);
  const [theme, setTheme] = useState<ThemeId>(savedTheme);
  const [session, setSession] = useState<Session | null>(initial ?? null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const route = useRoute();

  useEffect(() => applyTheme(theme), [theme]);

  // WCAG 2.4.2: each screen has its own page title.
  const label = session ? (SCREENS.find((s) => s.id === route.screen) ?? SCREENS[0]!).label : "Sign in";
  useEffect(() => {
    document.title = `${label} · Resilinet-AI`;
  }, [label]);

  const signedIn = useCallback(
    (me: Me, tenant: Tenant) => {
      api.tenantId = tenant.tenant_id;
      setSession({ me, tenant });
    },
    [api],
  );

  useEffect(() => {
    if (!session) return;
    let live = true;
    api
      .get<Page<Project>>("/v1/projects?limit=200")
      .then((page) => {
        if (!live) return;
        const active = page.items.filter((p) => p.status === "active");
        setProjects(active);
        setProjectId((current) => current ?? active[0]?.project_id ?? null);
      })
      .catch(() => live && setProjects([]));
    return () => {
      live = false;
    };
  }, [api, session]);

  async function signOut() {
    await api.logout();
    setSession(null);
    setProjects([]);
    setProjectId(null);
  }

  if (!session) {
    return (
      <div className="center">
        <Banner />
        <div className="signin">
          <SignIn api={api} onSignedIn={signedIn} />
        </div>
        <div className="signin-foot">
          <ThemePicker theme={theme} onChange={setTheme} />
        </div>
      </div>
    );
  }

  const project = projects.find((p) => p.project_id === projectId) ?? null;
  const screen = SCREENS.find((s) => s.id === route.screen) ?? SCREENS[0]!;
  return (
    <Shell me={session.me} tenant={session.tenant} route={route} projects={projects} project={project}
      onProject={setProjectId} theme={theme} onTheme={setTheme} onSignOut={() => void signOut()}>
      {screen.id === "dashboard" ? (
        <Dashboard api={api} project={project} />
      ) : screen.id === "runs" ? (
        <Runs api={api} project={project} runId={route.id} />
      ) : screen.id === "scenarios" ? (
        <Scenarios api={api} project={project} userId={session.me.user_id} role={session.tenant.role}
          scenarioId={route.id} />
      ) : screen.id === "contracts" ? (
        <Contracts api={api} project={project} role={session.tenant.role} assetId={route.id} />
      ) : screen.id === "approvals" ? (
        <Approvals api={api} project={project} userId={session.me.user_id} role={session.tenant.role}
          findingId={route.id} />
      ) : screen.id === "environments" ? (
        <Environments api={api} role={session.tenant.role} environmentId={route.id} />
      ) : screen.id === "evidence" ? (
        <Evidence api={api} project={project} runId={route.id} />
      ) : screen.id === "models" ? (
        <Models api={api} project={project} runId={route.id} />
      ) : screen.id === "recovery" ? (
        <Recovery api={api} project={project} />
      ) : (
        <Planned screen={screen} />
      )}
    </Shell>
  );
}
