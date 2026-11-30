import { useEffect, useState } from 'react';

type ApiStatus = 'checking' | 'online' | 'offline';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1';

function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${apiBaseUrl}/health/live`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('API unavailable');
        setApiStatus('online');
      })
      .catch(() => {
        if (!controller.signal.aborted) setApiStatus('offline');
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="PortIQ home">
          <span className="brand-mark">P</span>
          <span>PORT<span className="brand-accent">IQ</span></span>
        </a>
        <span className="environment">PLATFORM FOUNDATION · 0.1.0</span>
      </nav>

      <section className="hero">
        <div className="eyebrow"><span className="eyebrow-line" /> PORT OPERATIONS INTELLIGENCE</div>
        <h1>One operational picture.<br /><em>Every port movement.</em></h1>
        <p className="intro">
          A unified operations workspace for port authorities, terminal operators and logistics teams.
          Coordinate vessels, berths, containers and cargo through accountable workflows.
        </p>
        <div className="hero-actions">
          <a className="primary-link" href="#modules">Explore platform <span aria-hidden="true">↗</span></a>
          <span className="status">
            <span className={`status-dot ${apiStatus}`} />
            {apiStatus === 'checking' ? 'Checking API' : apiStatus === 'online' ? 'API connected' : 'API unavailable'}
          </span>
        </div>
      </section>

      <section className="metrics" aria-label="Platform principles">
        <div><strong>01</strong><span>Tenant-isolated<br />workspaces</span></div>
        <div><strong>02</strong><span>Auditable<br />operations</span></div>
        <div><strong>03</strong><span>Validated<br />workflows</span></div>
        <div><strong>04</strong><span>Operational<br />visibility</span></div>
      </section>

      <section className="modules" id="modules">
        <div className="section-heading">
          <div><span className="eyebrow">PLATFORM CAPABILITIES</span><h2>Built around the port.</h2></div>
          <span className="section-note">FOUNDATION RELEASE</span>
        </div>
        <div className="module-grid">
          <article><span className="module-number">01 / ASSETS</span><h3>Port & terminal registry</h3><p>Organize terminals, berths, facilities and operational locations.</p></article>
          <article><span className="module-number">02 / MARITIME</span><h3>Vessel operations</h3><p>Manage vessel profiles, calls, schedules and berth allocation workflows.</p></article>
          <article><span className="module-number">03 / YARD</span><h3>Container movements</h3><p>Track container records, yard positions, gate events and movement history.</p></article>
          <article><span className="module-number">04 / CARGO</span><h3>Cargo & checkpoints</h3><p>Coordinate manifests, shipment milestones and accountable inspections.</p></article>
        </div>
      </section>

      <footer><span>PORT<span className="brand-accent">IQ</span></span><span>Operational clarity for complex port ecosystems.</span><span>© 2026 PORTIQ</span></footer>
    </main>
  );
}

export default App;
