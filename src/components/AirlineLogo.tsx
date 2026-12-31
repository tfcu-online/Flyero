import { useState } from 'react';

type AirlineLogoProps = { code: string; className?: string; style?: React.CSSProperties; wide?: boolean };

export function AirlineLogo({ code, className, style, wide }: AirlineLogoProps) {
  const [failed, setFailed] = useState(false);
  const normalized = code.trim().toUpperCase();

  if (failed || normalized.length < 2) {
    return <span className={className} style={style}>{normalized}</span>;
  }

  return (
    <span className={`${className ?? ''} airline-logo-image`} style={{ ...style, background: '#fff' }}>
      <img src={`https://pics.avs.io/${wide ? '240/90' : '200/200'}/${normalized}.png`} alt={`${normalized} airline logo`} loading="lazy" onError={() => setFailed(true)} style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '12%' }} />
    </span>
  );
}
