import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

export function AdminSearch({
  value,
  onChange,
  placeholder,
  title = 'Search',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  if (!open) {
    return (
      <button type="button" className="admin-search-toggle" onClick={() => setOpen(true)} aria-label={title} title={title}>
        <Search size={17} />
      </button>
    );
  }

  return (
    <div className="admin-search-widget">
      <Search size={16} />
      <input
        ref={input}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={title}
      />
      <button
        type="button"
        onClick={() => {
          onChange('');
          setOpen(false);
        }}
        aria-label="Close search"
      >
        <X size={15} />
      </button>
    </div>
  );
}
