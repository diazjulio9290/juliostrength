import Link from "next/link";

export default function Brand() {
  return (
    <Link href="/#top" className="brand" aria-label="JulioStrength home">
      <svg viewBox="0 0 63 36" aria-hidden="true" width="43" height="26">
        <path d="M11 1h21l-7 26-10 8H0l2.6-9H14l3-2.4L21 10H8.5ZM40 1h23l-2.6 9H42l-1 3.5h18L55 28l-9 7H23l2.5-9h19l1-4H27.7l4-14Z" />
      </svg>
      <span>JulioStrength</span>
    </Link>
  );
}
