export default function Trophy() {
  return (
    <svg className="trophy" viewBox="0 0 100 112" aria-hidden>
      <defs>
        <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="0.5" stopColor="#d9b25a" />
          <stop offset="1" stopColor="#8a6420" />
        </linearGradient>
      </defs>
      <path d="M30 14H12c0 20 9 30 24 32M70 14h18c0 20-9 30-24 32" fill="none" stroke="url(#tg)" strokeWidth="5" strokeLinecap="round" />
      <path d="M28 6h44v34c0 19-10 31-22 31S28 59 28 40z" fill="url(#tg)" />
      <path d="M36 12v28c0 12 5 21 11 26" fill="none" stroke="#fff8dc" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />
      <path d="M50 24l3.4 7 7.6 1-5.5 5.3 1.4 7.5L50 41l-6.9 3.8 1.4-7.5L39 32l7.6-1z" fill="#7a1830" fillOpacity="0.85" />
      <rect x="44" y="70" width="12" height="16" fill="url(#tg)" />
      <path d="M30 86h40l5 18H25z" fill="url(#tg)" />
      <rect x="34" y="94" width="32" height="5" rx="1" fill="#7a1830" fillOpacity="0.55" />
    </svg>
  );
}
