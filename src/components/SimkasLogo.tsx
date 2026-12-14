'use client';

export function SimkasLogo({ className = 'w-7 h-7', idSuffix = 'head' }: { className?: string; idSuffix?: string }) {
  const gradId = `simkasShield_${idSuffix}`;
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M20 3L34 9.5V19.5C34 28.2 28 34.8 20 37.5C12 34.8 6 28.2 6 19.5V9.5L20 3Z"
        fill={`url(#${gradId})`}
        stroke="#FBBF24"
        strokeWidth="1.6"
      />
      <rect x="12.5" y="21" width="3" height="6.5" rx="1" fill="#FFFFFF" />
      <rect x="18.5" y="16.5" width="3" height="11" rx="1" fill="#FBBF24" />
      <rect x="24.5" y="12.5" width="3" height="15" rx="1" fill="#FFFFFF" />
      <path d="M12 14.5L19.5 11L27 9" stroke="#38BDF8" strokeWidth="1.7" strokeLinecap="round" />
      <defs>
        <linearGradient id={gradId} x1="6" y1="3" x2="34" y2="37.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1D4ED8" />
          <stop offset="1" stopColor="#07182E" />
        </linearGradient>
      </defs>
    </svg>
  );
}
