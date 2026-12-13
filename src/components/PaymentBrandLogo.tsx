interface PaymentBrandLogoProps {
  id: string;
  shortCode: string;
  name: string;
  compact?: boolean;
}

export function maskAccountInfo(accountInfo: string): string {
  const trimmed = accountInfo.trim();
  if (!trimmed) return '••••••••';
  // Mask phone numbers or email/account strings while keeping only last 3 chars visible
  if (trimmed.length <= 4) return '••••';
  const suffix = trimmed.slice(-3);
  return `•••••••• ${suffix}`;
}

export function PaymentBrandLogo({
  id,
  shortCode,
  name,
  compact = false,
}: PaymentBrandLogoProps) {
  const key = id.toLowerCase();
  const sizeClass = compact ? 'h-7 w-14' : 'h-11 w-24 sm:h-12 sm:w-28';

  if (key.includes('mpesa')) {
    return (
      <svg
        viewBox="0 0 120 48"
        className={sizeClass}
        role="img"
        aria-label={name}
      >
        <rect width="120" height="48" rx="10" fill="#4BA82E" />
        <path
          d="M14 31C22 20 34 15 47 22C38 25 27 29 14 31Z"
          fill="#E11919"
        />
        <text
          x="68"
          y="29"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="14.5"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="-0.4"
        >
          M-PESA
        </text>
      </svg>
    );
  }

  if (key.includes('illico')) {
    return (
      <svg
        viewBox="0 0 120 48"
        className={sizeClass}
        role="img"
        aria-label={name}
      >
        <rect width="120" height="48" rx="10" fill="#0B2E59" />
        <path d="M18 33L26 14H33L25 33H18Z" fill="#00C4F0" />
        <circle cx="30.5" cy="11.5" r="2.6" fill="#F4B41A" />
        <text
          x="74"
          y="28.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="12.5"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          illico<tspan fill="#F4B41A">cash</tspan>
        </text>
      </svg>
    );
  }

  if (key.includes('airtel')) {
    return (
      <svg
        viewBox="0 0 120 48"
        className={sizeClass}
        role="img"
        aria-label={name}
      >
        <rect width="120" height="48" rx="10" fill="#E40000" />
        <path
          d="M27 14C20 14 16 20 18 27C20 32 27 34 32 30C35 27 35 21 31 19C27 17 23 21 24 25"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <text
          x="74"
          y="29"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="15"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="-0.3"
        >
          airtel
        </text>
      </svg>
    );
  }

  if (key.includes('orange')) {
    return (
      <svg
        viewBox="0 0 120 48"
        className={sizeClass}
        role="img"
        aria-label={name}
      >
        <rect width="120" height="48" rx="10" fill="#161616" />
        <rect x="11" y="10" width="28" height="28" rx="4" fill="#FF6600" />
        <path d="M17 20H32L28 16M33 28H18L22 32" fill="none" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <text
          x="78"
          y="23"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="10.5"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          Orange
        </text>
        <text
          x="78"
          y="34"
          textAnchor="middle"
          fill="#FF6600"
          fontSize="10.5"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          Money
        </text>
      </svg>
    );
  }

  if (key.includes('afri')) {
    return (
      <svg
        viewBox="0 0 120 48"
        className={sizeClass}
        role="img"
        aria-label={name}
      >
        <rect width="120" height="48" rx="10" fill="#182C73" />
        <circle cx="24" cy="24" r="10" fill="#FF2D6D" />
        <path d="M19 29L24 17L29 29M21 25.5H27" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <text
          x="76"
          y="28"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="12"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          afri<tspan fill="#FFD037">money</tspan>
        </text>
      </svg>
    );
  }

  if (key.includes('visa')) {
    return (
      <svg
        viewBox="0 0 120 48"
        className={sizeClass}
        role="img"
        aria-label={name}
      >
        <rect width="120" height="48" rx="10" fill="#FFFFFF" stroke="#D7DCE8" strokeWidth="1.5" />
        <path d="M22 16H31L26 22L22 16Z" fill="#F7A600" />
        <text
          x="63"
          y="31.5"
          textAnchor="middle"
          fill="#1A1F71"
          fontSize="22"
          fontWeight="900"
          fontStyle="italic"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="-0.5"
        >
          VISA
        </text>
      </svg>
    );
  }

  if (key.includes('master')) {
    return (
      <svg
        viewBox="0 0 120 48"
        className={sizeClass}
        role="img"
        aria-label={name}
      >
        <rect width="120" height="48" rx="10" fill="#1F1F24" />
        <circle cx="50" cy="24" r="13" fill="#EB001B" />
        <circle cx="70" cy="24" r="13" fill="#F79E1B" fillOpacity="0.9" />
        <path
          d="M60 13.7A13 13 0 0 1 60 34.3A13 13 0 0 1 60 13.7Z"
          fill="#FF5F00"
        />
      </svg>
    );
  }

  if (key.includes('paypal')) {
    return (
      <svg
        viewBox="0 0 120 48"
        className={sizeClass}
        role="img"
        aria-label={name}
      >
        <rect width="120" height="48" rx="10" fill="#FFFFFF" stroke="#D7DCE8" strokeWidth="1.5" />
        <path
          d="M21 33L24.5 14H32C36 14 38 16 37.3 19.6C36.6 23.5 33.8 25.4 29.7 25.4H26.7L25.4 33H21Z"
          fill="#003087"
        />
        <path
          d="M27.5 35L30.6 18.5H37.1C40.5 18.5 42.3 20.3 41.7 23.4C41.1 26.8 38.6 28.4 35 28.4H32.4L31.2 35H27.5Z"
          fill="#0079C1"
          fillOpacity="0.9"
        />
        <text
          x="77"
          y="29"
          textAnchor="middle"
          fill="#003087"
          fontSize="14.5"
          fontWeight="800"
          fontStyle="italic"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          Pay<tspan fill="#0079C1">Pal</tspan>
        </text>
      </svg>
    );
  }

  // Fallback badge for custom admin-added payment methods
  return (
    <div
      className={`${sizeClass} rounded-lg bg-[#113B2B] text-[#D4A537] border border-[#D4A537]/50 flex items-center justify-center font-display font-bold text-xs px-2`}
      aria-label={name}
    >
      {shortCode}
    </div>
  );
}
