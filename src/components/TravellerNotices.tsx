import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, Check, X } from 'lucide-react';
import { listTravellerNotices, markNotice, type TravellerNotice } from '@/lib/site';

/** Loads the notices aimed at this traveller and keeps them in step with the bell and the banner. */
export function useTravellerNotices(userId?: string) {
  const [items, setItems] = useState<TravellerNotice[]>([]);

  const refresh = useCallback(async () => {
    if (!userId) { setItems([]); return; }
    setItems(await listTravellerNotices(userId));
  }, [userId]);

  useEffect(() => { void refresh(); }, [refresh]);

  // A traveller who leaves the tab open still sees an approval that lands while they wait.
  useEffect(() => {
    if (!userId) return;
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh, userId]);

  const dismiss = useCallback(
    async (id: string) => {
      setItems((current) => current.map((item) => (item.id === id ? { ...item, read: true, dismissed: true } : item)));
      if (userId) await markNotice(userId, id, true);
    },
    [userId],
  );

  const markRead = useCallback(
    async (id: string) => {
      setItems((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)));
      if (userId) await markNotice(userId, id, false);
    },
    [userId],
  );

  return {
    items,
    refresh,
    dismiss,
    markRead,
    unread: items.filter((item) => !item.read).length,
    banner: items.find((item) => !item.dismissed) ?? null,
  };
}

export function NoticeBell({
  items,
  unread,
  onDismiss,
  onOpen,
  onPriceAlerts,
}: {
  items: TravellerNotice[];
  unread: number;
  onDismiss: (id: string) => void;
  onOpen: () => void;
  onPriceAlerts: () => void;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocumentClick = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('click', onDocumentClick);
    return () => document.removeEventListener('click', onDocumentClick);
  }, [open]);

  return (
    <div className="notice-bell" ref={wrap}>
      <button
        className="icon-button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
          if (!open) onOpen();
        }}
      >
        <Bell size={17} />
        {unread > 0 && <i className="notice-dot" />}
      </button>
      {open && (
        <div className="notice-panel">
          <div className="notice-panel-head">
            <strong>Notifications</strong>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications"><X size={15} /></button>
          </div>
          {items.length === 0
            ? <p className="notice-empty">Nothing yet. Payment approvals land here.</p>
            : items.map((item) => (
                <div className={`notice-row ${item.read ? '' : 'is-new'}`} key={item.id}>
                  <strong>{item.title}</strong>
                  <span>{item.body}</span>
                  <div className="notice-row-foot">
                    <small>{new Date(item.created_at).toLocaleDateString()}</small>
                    {!item.dismissed && (
                      <button type="button" onClick={() => onDismiss(item.id)}>Dismiss</button>
                    )}
                  </div>
                </div>
              ))}
          <button className="notice-panel-link" type="button" onClick={() => { setOpen(false); onPriceAlerts(); }}>
            Price alerts <ArrowRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * The temporary strip under the header. It clears on the X or on a tap anywhere outside it, and
 * both paths remember the dismissal so it does not come back on the next visit.
 */
export function NoticeBanner({ item, onDismiss }: { item: TravellerNotice | null; onDismiss: (id: string) => void }) {
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!item) return;
    const close = (id: string) => onDismiss(id);
    const onDocumentClick = (event: MouseEvent) => {
      if (!strip.current?.contains(event.target as Node)) close(item.id);
    };
    // Delay the listener so the tap that opened the page does not swallow the banner.
    const timer = window.setTimeout(() => document.addEventListener('click', onDocumentClick), 400);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('click', onDocumentClick);
    };
  }, [item, onDismiss]);

  if (!item) return null;

  return (
    <div className="notice-banner" ref={strip} role="status">
      <span className="notice-banner-mark"><Check size={16} /></span>
      <div className="notice-banner-copy">
        <strong>{item.title}</strong>
        <p>{item.body}</p>
      </div>
      <button className="notice-banner-close" type="button" onClick={() => onDismiss(item.id)} aria-label="Close notification">
        <X size={16} />
      </button>
    </div>
  );
}
