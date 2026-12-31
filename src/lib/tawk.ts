import { TAWK_PROPERTY_ID, TAWK_WIDGET_ID } from '@/config';

type TawkApi = {
  maximize?: () => void;
  minimize?: () => void;
  showWidget?: () => void;
  hideWidget?: () => void;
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
