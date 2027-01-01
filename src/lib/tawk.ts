import { TAWK_PROPERTY_ID, TAWK_WIDGET_ID } from '@/config';

type TawkApi = {
  maximize?: () => void;
  minimize?: () => void;
  showWidget?: () => void;
  hideWidget?: () => void;
  isChatMaximized?: () => boolean;
  onLoad?: () => void;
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

const listeners = new Set<(open: boolean) => void>();
let requested = false;
let watchdogStarted = false;

/** The chat opens only when a real tap calls this. */
export function openSupportChat() {
  const api = window.Tawk_API;
  if (!api?.maximize) return false;
  requested = true;
  api.showWidget?.();
  api.maximize();
  return true;
}

export function resetSupportChatRequest() {
  requested = false;
}

function attachHandlers(api: TawkApi) {
  api.onChatMaximized = () => listeners.forEach((listener) => listener(true));
  api.onChatMinimized = () => {
    requested = false;
    api.hideWidget?.();
    listeners.forEach((listener) => listener(false));
  };
  api.onChatHidden = () => {
    requested = false;
    listeners.forEach((listener) => listener(false));
  };
}

/**
 * tawk.to can open itself: auto-open, greeting and attention prompts, and it
 * re-shows its own launcher after a minimize. Until the visitor taps our
 * launcher, keep the widget closed and hidden.
 */
function startWatchdog() {
  if (watchdogStarted) return;
  watchdogStarted = true;
  window.setInterval(() => {
    const api = window.Tawk_API;
    if (!api) return;
    attachHandlers(api);
    if (requested) return;
    api.hideWidget?.();
    if (api.isChatMaximized?.()) api.minimize?.();
  }, 600);
}

/** Runs `listener` whenever the tawk window opens or closes so callers can hide their own launcher. */
export function watchSupportChat(listener: (open: boolean) => void) {
  if (!TAWK_PROPERTY_ID) return () => {};
  listeners.add(listener);

  const attach = () => {
    const api = window.Tawk_API;
    if (!api) return false;
    attachHandlers(api);
    return true;
  };

  if (!attach()) {
    let attempts = 0;
    const id = window.setInterval(() => {
      if (attach() || ++attempts > 120) window.clearInterval(id);
    }, 250);
    return () => {
      listeners.delete(listener);
      window.clearInterval(id);
    };
  }

  return () => {
    listeners.delete(listener);
  };
}

export function loadTawkChat() {
  if (!TAWK_PROPERTY_ID || document.getElementById('tawk-script')) return;
  window.Tawk_API = window.Tawk_API ?? {};
  window.Tawk_LoadStart = new Date();

  window.Tawk_API.onLoad = () => {
    const api = window.Tawk_API;
    api?.hideWidget?.();
    api?.minimize?.();
    startWatchdog();
  };

  const script = document.createElement('script');
  script.id = 'tawk-script';
  script.async = true;
  script.src = `https://embed.tawk.to/${TAWK_PROPERTY_ID}/${TAWK_WIDGET_ID}`;
  script.charset = 'UTF-8';
  script.setAttribute('crossorigin', '*');
  document.head.appendChild(script);
  startWatchdog();
}
