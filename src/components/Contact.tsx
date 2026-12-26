"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { ArrowUpRight, Mail } from "lucide-react";
import coach from "@/data/coach";
import { formatPrice, type Plan } from "@/data/plans";
import styles from "./Contact.module.css";

declare global {
  interface Window {
    Calendly?: {
      initInlineWidget: (options: {
        url: string;
        parentElement: HTMLElement;
        resize: boolean;
      }) => void;
    };
  }
}

function Calendar({ url }: { url: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = container.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) {
      setNearby(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setNearby(true);
      }
    }, { rootMargin: "500px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = container.current;
    if (!node || !ready || !window.Calendly) return;

    // Use the original event. The embed gets display options, the direct link stays clean.
    const embed = new URL(url);
    embed.searchParams.set("hide_event_type_details", "1");
    embed.searchParams.set("background_color", "17191a");
    embed.searchParams.set("text_color", "f8f8f3");
    embed.searchParams.set("primary_color", "d5fe48");

    try {
      window.Calendly.initInlineWidget({ url: embed.href, parentElement: node, resize: true });
    } catch {
      setFailed(true);
    }
    return () => node.replaceChildren();
  }, [ready, url]);

  return (
    <div className={styles.calendar}>
      {nearby && (
        <Script
          src="https://assets.calendly.com/assets/external/widget.js"
          strategy="afterInteractive"
          onReady={() => window.Calendly ? setReady(true) : setFailed(true)}
          onError={() => setFailed(true)}
        />
      )}
      {failed ? (
        <p role="status" className={styles.error}>
          The calendar couldn’t load. <a href={url} target="_blank" rel="noopener noreferrer">Choose a time on Calendly</a>
        </p>
      ) : (
        <div className={styles.widget} ref={container} data-auto-load="false">
          {!ready && <p className={styles.loading} role="status">Loading available times…</p>}
        </div>
      )}
    </div>
  );
}

export default function Contact({ plan }: { plan?: Plan }) {
  // The term is optional. No client data or form answers go into the URL.
  const url = new URL(coach.calendly);
  if (plan) {
    url.searchParams.set("utm_source", "juliostrength");
    url.searchParams.set("utm_medium", "website");
    url.searchParams.set("utm_content", `${plan.months}-months`);
  }

  return (
    <section id="contact" className="content-section" aria-labelledby="book-title">
      <div className={`wrap ${styles.layout}`}>
        <div>
          <p className="eyebrow">Free 15-minute consultation</p>
          <h2 id="book-title" className="display-title">Let’s <em>talk.</em></h2>
          <p className={styles.intro}>Tell me what you want to change and what a typical week looks like.
            We’ll talk through a realistic training schedule and see if coaching fits.</p>
          <div className={styles.selection}>
            <p>Plan to discuss</p>
            <strong aria-live="polite">
              {plan ? `${plan.months} months · ${formatPrice(plan.price)}` : "Still deciding"}
            </strong>
            <a href="#programs" className="text-link">Change</a>
          </div>
          <a className={`text-link ${styles.direct}`} href={url.href} target="_blank" rel="noopener noreferrer">
            Open Calendly in a new tab <ArrowUpRight size={18} aria-hidden />
          </a>
        </div>
        <Calendar url={url.href} />
        <div className={styles.alternatives}>
          <div className="flex flex-wrap gap-x-7">
            <a href={`mailto:${coach.email}`} className="text-link"><Mail size={17} aria-hidden /> Email Julio</a>
            <a href={coach.instagram} target="_blank" rel="noopener noreferrer" className="text-link">
              Instagram <ArrowUpRight size={17} aria-hidden />
            </a>
          </div>
          <p>I reply to emails within 24 to 48 hours.</p>
          <p>Read our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
        </div>
      </div>
    </section>
  );
}
