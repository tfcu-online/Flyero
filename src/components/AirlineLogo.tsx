import { useEffect, useState } from 'react';

type AirlineLogoProps = { code: string; className?: string; style?: React.CSSProperties; wide?: boolean };

const sources = (code: string, wide: boolean) => [
  `https://pics.avs.io/${wide ? '240/90' : '400/400'}/${code}.png`,
  `https://images.kiwi.com/airlines/${wide ? '128' : '64'}/${code}.png`,
];

export function AirlineLogo({ code, className, style, wide }: AirlineLogoProps) {
  const normalized = code.trim().toUpperCase();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => setAttempt(0), [normalized]);

  if (normalized.length < 2) {
    return <span className={className} style={style}>{normalized}</span>;
  }

  const list = sources(normalized, Boolean(wide));
  if (attempt >= list.length) {
    return <span className={className} style={style}>{normalized}</span>;
  }

  return (
    <span className={`${className ?? ''} airline-logo-image`} style={{ ...style, background: '#fff' }}>
      <img
        key={list[attempt]}
        src={list[attempt]}
        alt={`${normalized} airline logo`}
        loading="lazy"
        onError={() => setAttempt((value) => value + 1)}
        style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '6%' }}
      />
    </span>
  );
}
