import { useEffect, useState } from 'react';
import { Bell, Check, Send, Trash2 } from 'lucide-react';
import {
  deleteNotification,
  listAllNotifications,
  listTravellers,
  sendNotification,
  type AppNotification,
  type Traveller,
} from '@/lib/site';

export function AdminNotifications({ adminId }: { adminId?: string }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'all' | 'selected'>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [people, setPeople] = useState<Traveller[]>([]);
  const [sent, setSent] = useState<AppNotification[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => setSent(await listAllNotifications());

  useEffect(() => {
    void load();
    void listTravellers().then(setPeople);
  }, []);

  const submit = async () => {
    if (!title.trim() || !body.trim()) {
      setStatus('Add a title and a message first.');
      return;
    }
    if (audience === 'selected' && selected.length === 0) {
      setStatus('Pick at least one traveller, or send it to everyone.');
      return;
    }
    setBusy(true);
    const error = await sendNotification({ title, body, audience, userIds: selected, createdBy: adminId });
    setBusy(false);
    if (error) {
      setStatus(error);
      return;
    }
    setTitle('');
    setBody('');
    setSelected([]);
    setStatus('Notification sent.');
    await load();
    window.setTimeout(() => setStatus(''), 4000);
  };

  return (
    <>
      <section className="panel full-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow coral"><span /> Messages</span>
            <h2>Send a notification</h2>
            <p>Broadcast an update to every traveller, or send it to selected accounts only.</p>
          </div>
        </div>
        <div className="admin-form-grid">
          <label className="wide-field">
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Schedule change for flight BA249" />
          </label>
          <label className="wide-field">
            Message
            <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={4} placeholder="Write the update travellers should see." />
          </label>
          <label>
            Audience
            <select value={audience} onChange={(event) => setAudience(event.target.value as 'all' | 'selected')}>
              <option value="all">Everyone</option>
              <option value="selected">Selected travellers</option>
            </select>
          </label>
        </div>
        {audience === 'selected' && (
          <div className="pick-list">
            {people.map((person) => (
              <label key={person.id} className="pick-row">
                <input
                  type="checkbox"
                  checked={selected.includes(person.id)}
                  onChange={(event) =>
                    setSelected((current) =>
                      event.target.checked ? [...current, person.id] : current.filter((id) => id !== person.id),
                    )
                  }
                />
                <span>{person.full_name || person.email || person.id}</span>
              </label>
            ))}
            {people.length === 0 && <p className="empty-small">No traveller accounts yet.</p>}
          </div>
        )}
        {status && <div className="admin-save-note"><Check size={15} /> {status}</div>}
        <button className="primary-button small-button" onClick={() => void submit()} disabled={busy}>
          <Send size={16} /> {busy ? 'Sending…' : 'Send notification'}
        </button>
      </section>

      <section className="panel full-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow coral"><span /> History</span>
            <h2>Sent notifications</h2>
          </div>
        </div>
        {sent.length === 0 ? (
          <p className="empty-small">Nothing sent yet.</p>
        ) : (
          <div className="notification-list">
            {sent.map((item) => (
              <div className="notification-row" key={item.id}>
                <Bell size={16} />
                <div>
                  <strong>{item.title}</strong>
                  <small>{item.body}</small>
                  <small>{item.audience === 'all' ? 'Everyone' : 'Selected travellers'} · {new Date(item.created_at).toLocaleString()}</small>
                </div>
                <button
                  className="icon-button"
                  onClick={() => void deleteNotification(item.id).then(load)}
                  aria-label="Delete notification"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
