import { useEffect } from 'react';
import { X } from 'lucide-react';

type NoticeDialogProps = {
  title: string;
  message: string;
  tone?: 'success' | 'alert';
  actionLabel?: string;
  onClose: () => void;
};

export function NoticeDialog({ title, message, tone = 'success', actionLabel = 'Got it', onClose }: NoticeDialogProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="notice-scrim" role="presentation" onMouseDown={onClose}>
      <div
        className={`notice-dialog ${tone}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notice-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="notice-close" onClick={onClose} aria-label="Close notification"><X size={18} /></button>
        <h2 id="notice-title">{title}</h2>
        <p>{message}</p>
        <button className="notice-action" onClick={onClose}>{actionLabel}</button>
      </div>
    </div>
  );
}
