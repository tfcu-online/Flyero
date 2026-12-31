export const BRAND_NAME = 'Flyero';

// Support chat. Property ID comes from tawk.to → Administration → Channels → Chat widget
// ("Direct chat link" looks like https://tawk.to/chat/<property id>/<widget id>).
export const TAWK_PROPERTY_ID = (import.meta.env.VITE_TAWK_PROPERTY_ID as string | undefined)?.trim() || '6b36d1ad8331e403d2e6b855';
export const TAWK_WIDGET_ID = (import.meta.env.VITE_TAWK_WIDGET_ID as string | undefined)?.trim() || 'default';
