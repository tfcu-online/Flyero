import { useEffect, useState } from 'react';

type AirlineLogoProps = { code: string; className?: string; style?: React.CSSProperties };

// Only this CDN is used: the kiwi.com fallback answers 200 with a generic grey plane for codes it
// does not know, which hides missing logos instead of letting the monogram show.
const logoUrl = (code: string) => `https://pics.avs.io/240/90/${code}.png`;

export function AirlineLogo({ code, className, style }: AirlineLogoProps) {
  const normalized = code.trim().toUpperCase();
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [normalized]);

  if (normalized.length < 2 || failed) {
    return (
      <span className={`${className ?? ''} airline-logo-mono`} style={style}>
        {normalized.slice(0, 2) || '·'}
      </span>
    );
  }

  return (
    <span className={`${className ?? ''} airline-logo-image`} style={{ ...style, background: '#fff' }}>
      <img
        src={logoUrl(normalized)}
        alt={`${normalized} airline logo`}
        loading="lazy"
        onError={() => setFailed(true)}
        style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '6%' }}
      />
    </span>
  );
}
