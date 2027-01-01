import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export type MenuItem = { label: string; icon?: ReactNode; onSelect: () => void };

export function ActionMenu({
  label,
  icon,
  items,
  tone = 'default',
  align = 'end',
  title,
  iconOnly = false,
}: {
  label: string;
  icon?: ReactNode;
  items: MenuItem[];
  tone?: 'default' | 'primary';
  align?: 'start' | 'end';
  title?: string;
  iconOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`action-menu ${open ? 'is-open' : ''}`} ref={wrap}>
      <button
        type="button"
        className={`action-menu-trigger ${tone === 'primary' ? 'is-primary' : ''} ${iconOnly ? 'is-icon' : ''}`}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={title ?? label}
      >
        {icon}
        {!iconOnly && <span>{label}</span>}
        {!iconOnly && <ChevronDown size={14} className="action-menu-caret" />}
      </button>
      {open && (
        <div className={`action-menu-list align-${align}`} role="menu">
          {items.map((item) => (
            <button
              type="button"
              role="menuitem"
              key={item.label}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
