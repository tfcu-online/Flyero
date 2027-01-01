import { useEffect, useState } from 'react';
import { Check, Image as ImageIcon, Save } from 'lucide-react';
import { DEFAULT_SITE, fetchSiteSettings, saveSiteSettings, type SiteSettings } from '@/lib/site';

export function AdminSite() {
  const [site, setSite] = useState<SiteSettings>(DEFAULT_SITE);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetchSiteSettings().then(setSite);
  }, []);

  const save = async () => {
    setBusy(true);
    const error = await saveSiteSettings(site);
    setBusy(false);
    setStatus(error ?? 'Saved. The header, footer and contact links now use these details.');
    window.setTimeout(() => setStatus(''), 4000);
  };

  const field = (key: keyof SiteSettings, label: string, hint?: string) => (
    <label>
      {label}
      <input
        value={String(site[key] ?? '')}
        onChange={(event) => setSite({ ...site, [key]: event.target.value })}
        placeholder={hint}
      />
    </label>
  );

  return (
    <section className="panel full-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow coral"><span /> Brand and contact</span>
          <h2>Site settings</h2>
          <p>Change the name travellers see, the logo, and the contact details across the site.</p>
        </div>
      </div>
      <div className="admin-form-grid">
        {field('site_name', 'Website name', 'Flyero')}
        {field('support_email', 'Support email', 'support@example.com')}
        {field('support_phone', 'Support phone', '+1 (800) 555-0142')}
        {field('tagline', 'Short tagline', 'Fly anywhere. Book in minutes.')}
        <label className="wide-field">
          Logo image URL
          <input
            value={site.logo_url}
            onChange={(event) => setSite({ ...site, logo_url: event.target.value })}
            placeholder="/flyero-mark.png or https://..."
          />
        </label>
      </div>
      <div className="logo-preview">
        <ImageIcon size={18} />
        <img src={site.logo_url || DEFAULT_SITE.logo_url} alt="Logo preview" />
        <span>{site.site_name}<b>.</b></span>
      </div>
      {status && <div className="admin-save-note"><Check size={15} /> {status}</div>}
      <button className="primary-button small-button" onClick={() => void save()} disabled={busy}>
        <Save size={16} /> {busy ? 'Saving…' : 'Save site settings'}
      </button>
    </section>
  );
}
