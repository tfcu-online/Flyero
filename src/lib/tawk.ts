import { TAWK_PROPERTY_ID, TAWK_WIDGET_ID } from '@/config';

type TawkApi = {
  maximize?: () => void;
  minimize?: () => void;
  showWidget?: () => void;
  hideWidget?: () => void;
  isChatMaximized?: () => boolean;
  onChatMaximized?: () => void;
  onChatMinimized?: () => void;
  onChatHidden?: () => void;
};

declare global {
  interface Window {
    Tawk_API?: TawkApi;
    Tawk_LoadStart?: Date;
  }
}

export const hasSupportChat = Boolean(TAWK_PROPERTY_ID);

export function openSupportChat() {
  const api = window.Tawk_API;
  if (!api?.maximize) return false;
  api.maximize();
  return true;
}

/** Runs `listener` whenever the tawk window opens or closes so callers can hide their own launcher. */
export function watchSupportChat(listener: (open: boolean) => void) {
  if (!TAWK_PROPERTY_ID) return () => {};
  let stopped = false;

  const attach = () => {
    const api = window.Tawk_API;
    if (!api || stopped) return false;
    api.onChatMaximized = () => listener(true);
    api.onChatMinimized = () => {
      listener(false);
      api.hideWidget?.();
    };
    api.onChatHidden = () => listener(false);
    return true;
  };

  if (!attach()) {
    let attempts = 0;
    const id = window.setInterval(() => {
      if (attach() || ++attempts > 60) window.clearInterval(id);
    }, 250);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }

  return () => {
    stopped = true;
  };
}

export function loadTawkChat() {
  if (!TAWK_PROPERTY_ID || document.getElementById('tawk-script')) return;
  window.Tawk_API = window.Tawk_API ?? {};
  window.Tawk_LoadStart = new Date();

  const script = document.createElement('script');
  script.id = 'tawk-script';
  script.async = true;
  script.src = `https://embed.tawk.to/${TAWK_PROPERTY_ID}/${TAWK_WIDGET_ID}`;
  script.charset = 'UTF-8';
  script.setAttribute('crossorigin', '*');
  document.head.appendChild(script);
}
