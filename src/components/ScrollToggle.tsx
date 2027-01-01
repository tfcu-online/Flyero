import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export default function ScrollToggle() {
  const [visible, setVisible] = useState(false);
  const [atBottom, setAtBottom] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      setAtBottom(window.scrollY + window.innerHeight >= doc.scrollHeight - 40);
      setVisible(window.scrollY > 120);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setVisible(false), 1800);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const jump = () => {
    window.scrollTo({ top: atBottom ? 0 : document.documentElement.scrollHeight, behavior: 'smooth' });
  };

  return (
    <button
      type="button"
      className={`scroll-toggle${visible ? ' is-visible' : ''}`}
      onClick={jump}
      aria-label={atBottom ? 'Scroll back to top' : 'Scroll to bottom'}
    >
      {atBottom ? <ChevronUp size={26} strokeWidth={2} /> : <ChevronDown size={26} strokeWidth={2} />}
    </button>
  );
}
