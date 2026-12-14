import Link from "next/link";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Patungan, beranda">
      <span className="brand-mark" aria-hidden="true"><i /><i /></span>
      patungan<span className="brand-dot" aria-hidden="true">.</span>
    </Link>
  );
}
