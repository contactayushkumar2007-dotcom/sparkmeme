interface LogoProps {
  size?: number;
  className?: string;
}

export default function Logo({ size = 40, className = '' }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="160" height="160" rx="40" fill="#000" />
      <path d="M50 45L54 55L64 59L54 63L50 73L46 63L36 59L46 55Z" fill="#fff" />
      <path d="M92 58L116 53" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M42 92Q80 114 118 86" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M98 98L98 114Q98 126 106 126Q114 126 114 114L114 91Z" fill="#fff" />
      <path d="M106 104L106 115" stroke="#000" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
