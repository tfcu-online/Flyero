import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { hasSupportChat, openSupportChat, watchSupportChat } from '@/lib/tawk';

const IDLE_MS = 5000;

export function SupportLauncher() {
  const [visible, setVisible] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const hideTimer = useRef<number | undefined>(undefined);
  const hovering = useRef(false);

  const scheduleHide = useCallback(() => {
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (!hovering.current) setVisible(false);
    }, IDLE_MS);
  }, []);

  const reveal = useCallback(() => {
    setVisible(true);
    scheduleHide();
  }, [scheduleHide]);

  useEffect(() => {
    if (!hasSupportChat) return;
    return watchSupportChat((open) => setChatOpen(open));
  }, []);

  useEffect(() => {
    if (!hasSupportChat) return;
    const onScroll = () => reveal();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(hideTimer.current);
    };
  }, [reveal]);

  if (!hasSupportChat || chatOpen) return null;

  const open = () => {
    openSupportChat();
    reveal();
  };

  return (
    <>
      <div className="support-hover-zone" onMouseEnter={reveal} onTouchStart={reveal} aria-hidden="true" />
      <button
        type="button"
        className={`support-launcher ${visible ? 'is-visible' : 'is-hidden'}`}
        onClick={open}
        onMouseEnter={() => {
          hovering.current = true;
          reveal();
        }}
        onMouseLeave={() => {
          hovering.current = false;
          scheduleHide();
        }}
        onFocus={reveal}
        aria-label="Chat with Flyero support"
      >
        <MessageCircle size={19} />
        <span className="support-launcher-label">Chat</span>
      </button>
    </>
  );
}
