interface BrandMarkProps {
  compact?: boolean;
  className?: string;
}

export function BrandMark({ compact = false, className = "" }: BrandMarkProps) {
  return (
    <span className={`br-brand ${className}`.trim()}>
      <svg
        className="br-brand__cube"
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M14 2.5L24.5 8.5V19.5L14 25.5L3.5 19.5V8.5L14 2.5Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M14 14L24.5 8.5M14 14L3.5 8.5M14 14V25.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.72"
        />
        <circle cx="14" cy="14" r="2.2" className="br-brand__core" />
      </svg>
      {!compact && <span className="br-brand__wordmark">BriefReady</span>}
    </span>
  );
}
