import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="wordmark" aria-label="SafeGuard AI home">
      <svg
        width="30"
        height="34"
        viewBox="0 0 32 36"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M16 2 29 7v10c0 8-6 13-13 17C9 30 3 25 3 17V7L16 2Z"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="m10 17 4 4 8-9"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span>
          SafeGuard <strong>AI</strong>
        </span>
      )}
    </Link>
  );
}
