import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { hasSupportChat, watchSupportChat } from '@/lib/tawk';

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
    // tawk.to draws its own launcher; hide it so this smaller one is the only entry point.
    let attempts = 0;
    const id = window.setInterval(() => {
      const api = window.Tawk_API;
      if (api?.hideWidget) {
        api.hideWidget();
        window.clearInterval(id);
        return;
      }
      if (++attempts > 40) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, []);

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
    const api = window.Tawk_API;
    api?.showWidget?.();
    api?.maximize?.();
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
