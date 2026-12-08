interface SmirkLogoProps {
  size?: number;
  className?: string;
}

export default function SmirkLogo({ size = 40, className = '' }: SmirkLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="17" cy="20" r="1.8" fill="currentColor" />
      <circle cx="31" cy="20" r="1.8" fill="currentColor" />
      <path
        d="M17 29c4 3.5 10.5 3 14-1.5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
