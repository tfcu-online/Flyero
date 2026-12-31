import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import VerifyPage from './components/VerifyPage.tsx';
import PolicyPage from './components/PolicyPage.tsx';
import { isSupabaseConfigured } from './lib/supabase';
import { loadTawkChat } from './lib/tawk';
import './index.css';

const missingConfigNotice = (
  <div
    style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: '2rem',
      background: '#050b1c',
      color: '#f8fafc',
      fontFamily: 'system-ui, sans-serif',
    }}
  >
    <div style={{ maxWidth: '34rem', lineHeight: 1.6 }}>
      <h1 style={{ fontSize: '1.4rem', marginBottom: '0.75rem' }}>Flyero needs its Supabase settings</h1>
      <p style={{ marginBottom: '1rem', color: '#94a3b8' }}>
        Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then rebuild. Locally these
        live in <code>.env</code>; on Cloudflare they are build-time variables.
      </p>
      <p style={{ color: '#94a3b8' }}>
        See <code>README.md</code> for the full setup.
      </p>
    </div>
  </div>
);

function Root() {
  const path = window.location.pathname;
  if (path.startsWith('/verify')) return <VerifyPage />;
  if (path.startsWith('/policies')) return <PolicyPage />;
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isSupabaseConfigured ? <Root /> : missingConfigNotice}</StrictMode>
);

loadTawkChat();

