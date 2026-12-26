"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu, X } from "lucide-react";
import Brand from "./Brand";
import styles from "./Header.module.css";

const links = [
  ["coaching", "Coaching"],
  ["results", "Client stories"],
  ["about", "About Julio"],
  ["programs", "Pricing"],
  ["faq", "FAQ"],
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    const desktop = window.matchMedia("(min-width: 900px)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <header ref={header} className={styles.header} onClick={(event) => {
      if ((event.target as Element).closest("a")) setOpen(false);
    }}>
      <div className={`wrap ${styles.bar}`}>
        <Brand />
        <button type="button" ref={toggle} className={styles.menu} aria-expanded={open}
          aria-controls="site-links" aria-label={open ? "Close menu":"Open menu"}
          onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <nav id="site-links" aria-label="Main" className={styles.navigation} data-open={open}>
          {links.map(([id, label]) => <Link key={id} href={`/#${id}`}>{label}</Link>)}
          <Link className={styles.mobileCall} href="/#contact">Book a free call</Link>
        </nav>
        <Link href="/#contact" className={styles.book}>
          Book a free call <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
