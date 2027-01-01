import { useEffect, useRef, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { ArrowRight, KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { checkTotpCode, otpauthUrl, startTotpEnrolment, type AdminProfile } from '@/lib/admin';
import { ADMIN_SESSION_MINUTES } from '@/lib/adminSession';

type Props = {
  profile: AdminProfile;
  mode: 'challenge' | 'enrol';
  onUnlocked: () => void;
  onExit: () => void;
};

export function AdminGate({ profile, mode, onUnlocked, onExit }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState('');
  const [qr, setQr] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [mode]);

  useEffect(() => {
    if (mode !== 'enrol' || secret) return;
    let cancelled = false;
    void (async () => {
      const generated = await startTotpEnrolment();
      if (cancelled) return;
      if (!generated) {
        setError('Could not create an authenticator secret. Sign out and try again.');
        return;
      }
      setSecret(generated);
      const url = await QRCode.toDataURL(otpauthUrl(generated, profile.email), { margin: 1, width: 220 });
      if (!cancelled) setQr(url);
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, profile.email, secret]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (code.trim().length !== 6) {
      setError('Enter the six digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    setError('');
    const result = await checkTotpCode(code.trim());
    setBusy(false);
    if (result.ok) {
      onUnlocked();
      return;
    }
    setCode('');
    setError(result.error
      ? `Could not check the code: ${result.error}`
      : 'That code is not valid. Codes change every 30 seconds, so try the current one.');
  };

  return (
    <main className="admin-gate">
      <div className="gate-card">
        <div className="gate-icon"><ShieldCheck size={26} /></div>
        <span className="eyebrow coral"><span /> {profile.title} access</span>
        <h1>{mode === 'enrol' ? 'Set up two-factor.' : 'Enter your code.'}</h1>
        <p className="gate-copy">
          {mode === 'enrol'
            ? 'Scan the code with Google Authenticator, Authy or any TOTP app, then type the six digits it shows.'
            : `Signed in as ${profile.email}. Open your authenticator app and type the six digit code for Flyero. Once unlocked the console stays open for ${ADMIN_SESSION_MINUTES} minutes, even if you browse the rest of the site.`}
        </p>

        {mode === 'enrol' && (
          <div className="gate-enrol">
            <div className="qr-box">
              {qr ? <img src={qr} alt="Authenticator setup QR code" /> : <span className="qr-loading">Preparing…</span>}
            </div>
            <div className="gate-secret">
              <span><KeyRound size={15} /> Or type this key</span>
              <code>{secret || '…'}</code>
              <small><Smartphone size={14} /> Time-based, 6 digits, 30 second refresh.</small>
            </div>
          </div>
        )}

        <form onSubmit={submit} className="gate-form">
          <label>
            Six digit code
            <input
              ref={inputRef}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              maxLength={6}
              required
            />
          </label>
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Checking…' : mode === 'enrol' ? 'Turn on two-factor' : 'Unlock console'} <ArrowRight size={17} />
          </button>
        </form>
        {mode === 'challenge' && <p className="gate-hint">Signing out of your account clears this unlock immediately.</p>}
        <button type="button" className="account-switch" onClick={onExit}>Back to the site</button>
      </div>
    </main>
  );
}
