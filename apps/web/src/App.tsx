import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { apiRequest, type OrganizationSummary, type PublicUser } from './lib/api';
import { OperationsWorkspace } from './OperationsWorkspace';

type AuthMode = 'login' | 'register';
type Session = { accessToken: string; user: PublicUser };

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [booting, setBooting] = useState(true);
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [organizationName, setOrganizationName] = useState('');
  const [organizationSlug, setOrganizationSlug] = useState('');
  const [activeOrganization, setActiveOrganization] = useState<OrganizationSummary | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<{ accessToken: string; user: PublicUser }>('/auth/refresh', { method: 'POST' })
      .then((data) => { if (active) setSession({ accessToken: data.accessToken, user: data.user }); })
      .catch(() => { /* A signed-out visitor is expected to receive 401 here. */ })
      .finally(() => { if (active) setBooting(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!session) { setOrganizations([]); return; }
    apiRequest<{ organizations: OrganizationSummary[] }>('/organizations', {}, session.accessToken)
      .then((data) => setOrganizations(data.organizations))
      .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not load organizations'));
  }, [session]);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const path = mode === 'login' ? '/auth/login' : '/auth/register';
      const body = mode === 'login' ? { email, password } : { email, password, displayName };
      const data = await apiRequest<{ accessToken: string; user: PublicUser }>(path, { method: 'POST', body: JSON.stringify(body) });
      setSession({ accessToken: data.accessToken, user: data.user });
      setPassword('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Authentication failed');
    } finally { setBusy(false); }
  }

  async function createOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setBusy(true);
    setMessage('');
    try {
      await apiRequest('/organizations', {
        method: 'POST',
        body: JSON.stringify({ name: organizationName, slug: organizationSlug }),
      }, session.accessToken);
      const data = await apiRequest<{ organizations: OrganizationSummary[] }>('/organizations', {}, session.accessToken);
      setOrganizations(data.organizations);
      setOrganizationName('');
      setOrganizationSlug('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not create organization');
    } finally { setBusy(false); }
  }

  async function logout() {
    try { await apiRequest('/auth/logout', { method: 'POST' }); }
    finally { setSession(null); setMessage('You have signed out.'); }
  }

  if (booting) return <main className="auth-shell"><p className="eyebrow">PORTIQ SECURE WORKSPACE</p><h1>Restoring your session…</h1></main>;

  if (!session) return (
    <main className="auth-shell">
      <a className="brand" href="/"><span className="brand-mark">P</span><span>PORT<span className="brand-accent">IQ</span></span></a>
      <section className="auth-card">
        <p className="eyebrow">PORT OPERATIONS INTELLIGENCE</p>
        <h1>{mode === 'login' ? 'Welcome back.' : 'Create your account.'}</h1>
        <p className="auth-copy">Secure access for port authorities, terminal operators and logistics teams.</p>
        <form onSubmit={submitAuth}>
          {mode === 'register' && <label>Full name<input autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} maxLength={100} required /></label>}
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === 'register' ? 12 : 1} maxLength={128} required /></label>
          {message && <p className="form-message" role="alert">{message}</p>}
          <button type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
        <p className="auth-switch">{mode === 'login' ? 'New to PortIQ?' : 'Already registered?'} <button className="text-button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage(''); }}>{mode === 'login' ? 'Create an account' : 'Sign in instead'}</button></p>
      </section>
      <footer><span>PORT<span className="brand-accent">IQ</span></span><span>Identity & organization access · Milestone 2</span></footer>
    </main>
  );

  if (activeOrganization) return <OperationsWorkspace organization={activeOrganization} token={session.accessToken} onBack={() => setActiveOrganization(null)} />;

  return (
    <main className="workspace-shell">
      <nav className="topbar">
        <a className="brand" href="/"><span className="brand-mark">P</span><span>PORT<span className="brand-accent">IQ</span></span></a>
        <div className="user-menu"><span>{session.user.displayName}</span><button className="secondary-button" onClick={logout}>Sign out</button></div>
      </nav>
      <section className="workspace-hero">
        <p className="eyebrow">SECURE ORGANIZATION WORKSPACE</p>
        <h1>Good to see you,<br /><em>{session.user.displayName}.</em></h1>
        <p className="auth-copy">Your identity is verified. Select an organization or create a workspace to begin.</p>
      </section>
      {message && <p className="form-message" role="alert">{message}</p>}
      <section className="workspace-grid">
        <div className="workspace-panel">
          <p className="eyebrow">YOUR WORKSPACES</p>
          <h2>Organizations</h2>
          {organizations.length === 0 ? <p className="empty-state">No organization memberships yet. Create a workspace to get started.</p> : organizations.map((organization) => (
            <article className="organization-row" key={organization.id}>
              <div><strong>{organization.name}</strong><span>{organization.slug}</span></div>
              <div className="organization-actions"><span className="role-pill">{organization.role.replaceAll('_', ' ')}</span><button className="secondary-button" onClick={() => setActiveOrganization(organization)}>Open workspace</button></div>
            </article>
          ))}
        </div>
        <div className="workspace-panel">
          <p className="eyebrow">NEW WORKSPACE</p>
          <h2>Create an organization</h2>
          <form onSubmit={createOrganization}>
            <label>Organization name<input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} minLength={2} maxLength={120} required /></label>
            <label>Unique workspace slug<input value={organizationSlug} onChange={(event) => setOrganizationSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={80} required /><span className="field-hint">Lowercase letters, numbers and hyphens only.</span></label>
            <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create workspace'}</button>
          </form>
        </div>
      </section>
      <footer><span>PORT<span className="brand-accent">IQ</span></span><span>Access is scoped to your active organization memberships.</span><span>© 2026 PORTIQ</span></footer>
    </main>
  );
}

export default App;
