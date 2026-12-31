import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, KeyRound, Lock, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  ADMIN_TITLES, PERMISSIONS, findTravellerAccount, isSuper, listAdmins, removeAdmin,
  saveAdmin, setAdminActive, startTotpEnrolment,
  type AdminProfile, type Permission,
} from '@/lib/admin';

type Props = { me: AdminProfile };

export function AdminTeam({ me }: Props) {
  const [admins, setAdmins] = useState<AdminProfile[]>([]);
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState('');
  const [found, setFound] = useState<{ id: string; email: string; full_name: string | null } | null>(null);
  const [title, setTitle] = useState(ADMIN_TITLES[1]);
  const [permissions, setPermissions] = useState<Permission[]>(['flights', 'bookings']);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setAdmins(await listAdmins());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const lookup = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setFound(null);
    setMessage('');
    const account = await findTravellerAccount(email);
    if (!account) {
      setError('No Flyero account uses that email yet. Ask them to create one on the sign-in page, then add them here.');
      return;
    }
    if (admins.some((admin) => admin.user_id === account.id)) {
      setError('That person is already an administrator.');
      return;
    }
    setFound(account);
  };

  const invite = async () => {
    if (!found) return;
    setBusy(true);
    setError('');
    const failure = await saveAdmin({
      user_id: found.id,
      email: found.email,
      full_name: found.full_name,
      admin_role: 'sub',
      title,
      permissions,
    });
    setBusy(false);
    if (failure) {
      setError(failure);
      return;
    }
    setMessage(`${found.email} can now sign in and open the console as ${title}.`);
    setAdding(false);
    setEmail('');
    setFound(null);
    await refresh();
  };

  const togglePermission = (permission: Permission) => {
    setPermissions((current) => current.includes(permission)
      ? current.filter((item) => item !== permission)
      : [...current, permission]);
  };

  const updateAdmin = async (admin: AdminProfile, patch: Partial<AdminProfile>) => {
    const next = { ...admin, ...patch };
    const failure = await saveAdmin({
      user_id: next.user_id,
      email: next.email,
      full_name: next.full_name,
      admin_role: next.admin_role,
      title: next.title,
      permissions: next.permissions,
      active: next.active,
    });
    if (failure) setError(failure);
    await refresh();
  };

  const drop = async (admin: AdminProfile) => {
    const failure = await removeAdmin(admin.user_id);
    if (failure) setError(failure);
    await refresh();
  };

  return (
    <section className="panel full-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow coral"><span /> Team</span>
          <h2>Administrators</h2>
          <p>Give a teammate access, choose their title and tick only the areas they need.</p>
        </div>
        <button className="primary-button small-button" onClick={() => { setAdding((open) => !open); setError(''); setMessage(''); }}>
          <UserPlus size={17} /> Add administrator
        </button>
      </div>

      {message && <div className="form-success"><Check size={15} /> {message}</div>}
      {error && <div className="form-error">{error}</div>}

      {adding && (
        <div className="team-invite">
          <form onSubmit={lookup} className="team-invite-lookup">
            <label>Email of an existing Flyero account
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@company.com" required />
            </label>
            <button className="ghost-button" type="submit">Find account</button>
          </form>

          {found && (
            <div className="team-invite-details">
              <p><Users size={16} /> {found.full_name || found.email} · {found.email}</p>
              <label>Title
                <select value={title} onChange={(event) => setTitle(event.target.value)}>
                  {ADMIN_TITLES.filter((option) => option !== 'Super Admin').map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <div className="perm-grid">
                {PERMISSIONS.filter((permission) => permission.id !== 'team').map((permission) => (
                  <label key={permission.id} className={`perm-chip ${permissions.includes(permission.id) ? 'is-on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={permissions.includes(permission.id)}
                      onChange={() => togglePermission(permission.id)}
                    />
                    <span>{permission.label}</span>
                    <small>{permission.hint}</small>
                  </label>
                ))}
              </div>
              <button className="primary-button small-button" onClick={() => void invite()} disabled={busy || permissions.length === 0}>
                {busy ? 'Saving…' : 'Create sub admin'}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="team-list">
        {admins.map((admin) => (
          <article className={`team-card ${admin.active ? '' : 'is-off'}`} key={admin.user_id}>
            <span className="avatar">{admin.email.slice(0, 1).toUpperCase()}</span>
            <div className="team-card-main">
              <strong>{admin.full_name || admin.email}</strong>
              <small>{admin.email}</small>
              <span className="team-chips">
                <b className={admin.admin_role === 'super' ? 'role-super' : 'role-sub'}>
                  {admin.admin_role === 'super' ? <ShieldCheck size={12} /> : <Users size={12} />}
                  {admin.admin_role === 'super' ? 'Super admin' : 'Sub admin'}
                </b>
                {admin.permissions.map((permission) => <i key={permission}>{permission}</i>)}
                {!admin.active && <i className="is-muted">paused</i>}
              </span>
            </div>
            {admin.admin_role === 'sub' ? (
              <div className="team-card-actions">
                <select value={admin.title} onChange={(event) => void updateAdmin(admin, { title: event.target.value })}>
                  {ADMIN_TITLES.filter((option) => option !== 'Super Admin').map((option) => <option key={option}>{option}</option>)}
                </select>
                <button className="ghost-button" onClick={() => void updateAdmin(admin, { active: !admin.active })}>
                  {admin.active ? 'Pause' : 'Restore'}
                </button>
                <button className="icon-button danger" onClick={() => void drop(admin)} aria-label="Remove administrator"><Trash2 size={15} /></button>
              </div>
            ) : (
              <span className="team-owner">Owner account</span>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function AdminSecurity({ me }: { me: AdminProfile }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (password.length < 8) {
      setError('Use at least eight characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    const { error: failure } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failure) {
      setError(failure.message);
      return;
    }
    setPassword('');
    setConfirm('');
    setMessage('Password updated. Use it the next time you sign in.');
  };

  const resetTotp = async () => {
    setError('');
    setMessage('');
    const secret = await startTotpEnrolment(true);
    if (!secret) {
      setError('Could not reset two-factor. Try again.');
      return;
    }
    setMessage('Two-factor reset. Sign out and back in to scan a fresh QR code.');
  };

  return (
    <section className="panel full-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow coral"><span /> Security</span>
          <h2>Your sign-in</h2>
          <p>Change your password and re-issue the authenticator secret for {me.email}.</p>
        </div>
      </div>
      {message && <div className="form-success"><Check size={15} /> {message}</div>}
      {error && <div className="form-error">{error}</div>}
      <div className="security-grid">
        <form className="security-card" onSubmit={changePassword}>
          <h3><Lock size={17} /> Change password</h3>
          <label>New password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} autoComplete="new-password" required /></label>
          <label>Repeat password<input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} minLength={8} autoComplete="new-password" required /></label>
          <button className="primary-button small-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
        </form>
        <div className="security-card">
          <h3><KeyRound size={17} /> Two-factor authentication</h3>
          <p>Your console asks for a six digit code from your authenticator app every time you sign in.</p>
          <span className={`status-chip ${me.totp_enabled ? 'on' : 'off'}`}>{me.totp_enabled ? 'Active' : 'Not set up'}</span>
          <button className="ghost-button" onClick={() => void resetTotp()}>Reset authenticator</button>
        </div>
      </div>
    </section>
  );
}

export const superOnly = isSuper;
