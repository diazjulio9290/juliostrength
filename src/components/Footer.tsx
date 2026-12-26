import Link from "next/link";
import Brand from "./Brand";
import coach from "@/data/coach";

export default function Footer() {
  return (
    <footer className="border-t border-[var(--line)] py-12 text-sm">
      <div className="wrap">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
          <Brand />
          <nav aria-label="More information" className="footer-links">
            <Link href="/#about">About Julio</Link>
            <Link href="/#testimonials">Testimonials</Link>
            <Link href="/#contact">Contact</Link>
            <a href={`mailto:${coach.email}`}>Email Julio</a>
            <a href={coach.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
          </nav>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-[var(--line)] pt-5 text-[var(--muted)]">
          <p>© {new Date().getFullYear()} {coach.name} All rights reserved.</p>
          <nav aria-label="Legal" className="footer-links">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/disclaimer">Disclaimer</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
