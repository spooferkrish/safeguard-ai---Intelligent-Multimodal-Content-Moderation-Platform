import Image from "next/image";
import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className={compact ? "wordmark wordmark-compact" : "wordmark"}
      aria-label="SafeGuard AI home"
    >
      <Image
        src="/wordmark.png"
        width={360}
        height={188}
        sizes="110px"
        alt=""
      />
    </Link>
  );
}
