export function HarborEmblemSvg() {
  return (
    <svg
      viewBox="0 0 360 88"
      className="w-[310px] sm:w-[360px] h-auto"
      role="img"
      aria-label="Harborblock City"
    >
      {/* Architectural lighthouse crest mark */}
      <g transform="translate(8, 10)">
        <rect x="0" y="0" width="64" height="64" rx="12" fill="#132238" stroke="#f59e0b" strokeWidth="2.5" />
        {/* Horizon sea band */}
        <path d="M4 48 Q18 43 32 48 T60 48 L60 60 Q60 62 58 62 L6 62 Q4 62 4 60 Z" fill="#0d9488" />
        {/* Lighthouse silhouette */}
        <polygon points="27,48 37,48 34,20 30,20" fill="#f8fafc" />
        <rect x="29.4" y="28" width="5.2" height="6" fill="#dc2626" />
        <rect x="28.4" y="39" width="7.2" height="6" fill="#dc2626" />
        {/* Lantern glow & roof */}
        <rect x="28.5" y="15" width="7" height="5" fill="#fde047" />
        <polygon points="26,15 38,15 32,9" fill="#b91c1c" />
        {/* Sweeping beacon beams */}
        <polygon points="35,17 58,11 58,23" fill="#fef08a" fillOpacity="0.34" />
        <polygon points="29,17 6,11 6,23" fill="#fef08a" fillOpacity="0.34" />
      </g>
      {/* Display wordmark */}
      <text
        x="86"
        y="44"
        fill="#f8fafc"
        stroke="#0b1220"
        strokeWidth="4"
        paintOrder="stroke fill"
        fontFamily="'Bricolage Grotesque', sans-serif"
        fontWeight="800"
        fontSize="31"
        letterSpacing="-0.5"
      >
        HARBORBLOCK
      </text>
      <text
        x="88"
        y="68"
        fill="#fbbf24"
        stroke="#0b1220"
        strokeWidth="3"
        paintOrder="stroke fill"
        fontFamily="'Bricolage Grotesque', sans-serif"
        fontWeight="700"
        fontSize="13.5"
        letterSpacing="2.4"
      >
        COMMONWEALTH OF SIGNALS
      </text>
    </svg>
  );
}

export function CoinIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 20.5 L8.5 18.2 C5 15.8 3.2 12.2 4.2 8.6 C5.1 5.4 8.3 3.5 12 3.5 C15.7 3.5 18.9 5.4 19.8 8.6 C20.8 12.2 19 15.8 15.5 18.2 Z"
        fill="#0f766e"
      />
      <path
        d="M12 19.2 L9.2 17.2 C6.2 15.1 4.8 12 5.7 9 C6.5 6.4 9.1 4.9 12 4.9 C14.9 4.9 17.5 6.4 18.3 9 C19.2 12 17.8 15.1 14.8 17.2 Z"
        fill="#5eead4"
      />
      <path d="M12 18 L12 5.2 M12 18 L7.5 7.4 M12 18 L16.5 7.4" stroke="#f0fdfa" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="12" cy="12.5" r="2.6" fill="#fef3c7" stroke="#0d9488" strokeWidth="0.9" />
    </svg>
  );
}

export function CashIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="3" fill="#064e3b" />
      <rect x="3.5" y="6.5" width="17" height="11" rx="2" fill="#10b981" />
      <circle cx="12" cy="12" r="3.4" fill="#d1fae5" />
    </svg>
  );
}

export function PlumbobIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="12,1.5 19.5,12 12,22.5 4.5,12" fill="#14532d" />
      <polygon points="12,3.5 17.8,12 12,20.5 6.2,12" fill="#22c55e" />
      <polygon points="12,3.5 14.5,12 12,20.5 9.5,12" fill="#86efac" fillOpacity="0.65" />
    </svg>
  );
}

export function ShopIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="3" y="10" width="18" height="11" rx="1.5" fill="#1e293b" />
      <rect x="4.5" y="11" width="15" height="8.5" fill="#fde68a" />
      <path d="M2 10 L5 4 H19 L22 10 Z" fill="#0d9488" />
      <rect x="9.5" y="13.5" width="5" height="6" fill="#0f766e" />
    </svg>
  );
}
