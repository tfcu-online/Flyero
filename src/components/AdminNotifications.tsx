import { useEffect, useState } from 'react';
import { Bell, Check, Pencil, Send, Trash2, X } from 'lucide-react';
import {
  deleteNotification,
  listAllNotifications,
  listTravellers,
  notificationsSupportScheduling,
  sendNotification,
  updateNotification,
  type AppNotification,
  type Traveller,
} from '@/lib/site';

const toInputValue = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export function AdminNotifications({ adminId }: { adminId?: string }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'all' | 'selected'>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [people, setPeople] = useState<Traveller[]>([]);
  const [sent, setSent] = useState<AppNotification[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<AppNotification | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editAudience, setEditAudience] = useState<'all' | 'selected'>('all');
  const [editWhen, setEditWhen] = useState('');
  const [canSchedule, setCanSchedule] = useState(false);

  const load = async () => setSent(await listAllNotifications());

  useEffect(() => {
    void load();
    void listTravellers().then(setPeople);
    void notificationsSupportScheduling().then(setCanSchedule);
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

  const openEditor = (item: AppNotification) => {
    setEditing(item);
    setEditTitle(item.title);
    setEditBody(item.body);
    setEditAudience(item.audience === 'selected' ? 'selected' : 'all');
    setEditWhen(toInputValue(item.scheduled_at ?? item.created_at));
  };

  const saveEdit = async (scheduled: boolean) => {
    if (!editing) return;
    if (!editTitle.trim() || !editBody.trim()) {
      setStatus('A notification needs a title and a message.');
      return;
    }
    const error = await updateNotification(editing.id, {
      title: editTitle,
      body: editBody,
      audience: editAudience,
      scheduledAt: editWhen ? new Date(editWhen).toISOString() : null,
      scheduled,
    });
    setStatus(error ?? (scheduled ? 'Send date updated.' : 'Notification updated and marked as sent now.'));
    setEditing(null);
    await load();
    window.setTimeout(() => setStatus(''), 5000);
  };

  return (
    <>
      <section className="panel full-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow coral"><span /> Messages</span>
            <h2 className="notification-heading">Send a notification</h2>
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
            <h2 className="notification-heading">Sent notifications</h2>
            <p>Edit a past notification, move its date, or reschedule it for later.</p>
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
                  <small>
                    {item.audience === 'all' ? 'Everyone' : 'Selected travellers'} · {new Date(item.created_at).toLocaleString()}
                    {item.scheduled_at ? ` · scheduled for ${new Date(item.scheduled_at).toLocaleString()}` : ''}
                  </small>
                </div>
                <div className="notification-actions">
                  <button className="icon-button" onClick={() => openEditor(item)} aria-label={`Edit ${item.title}`}>
                    <Pencil size={15} />
                  </button>
                  <button
                    className="icon-button"
                    onClick={() => void deleteNotification(item.id).then(load)}
                    aria-label="Delete notification"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {editing && (
        <div className="modal-backdrop" onMouseDown={() => setEditing(null)}>
          <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <span className="eyebrow coral"><span /> Edit notification</span>
                <h2>Update this message</h2>
              </div>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close"><X /></button>
            </div>
            <div className="form-grid">
              <label className="wide-field">Title<input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} /></label>
              <label className="wide-field">Message<textarea rows={4} value={editBody} onChange={(event) => setEditBody(event.target.value)} /></label>
              <label>
                Audience
                <select value={editAudience} onChange={(event) => setEditAudience(event.target.value as 'all' | 'selected')}>
                  <option value="all">Everyone (broadcast)</option>
                  <option value="selected">Individual traveller</option>
                </select>
              </label>
              <label>
                Date
                <input type="datetime-local" value={editWhen} onChange={(event) => setEditWhen(event.target.value)} />
              </label>
            </div>
            {editAudience === 'selected' && (
              <p className="form-note">
                The travellers already attached to this notification stay attached. To reach a different person, send a
                new notification from the form above.
              </p>
            )}
            {!canSchedule && <p className="form-note">This database cannot store a send date yet, so the date is saved as the shown date only.</p>}
            <div className="modal-actions">
              <button className="outline-button" type="button" onClick={() => void saveEdit(false)}><Send size={15} /> Send now</button>
              <button className="primary-button" type="button" onClick={() => void saveEdit(true)}>Save and schedule</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
