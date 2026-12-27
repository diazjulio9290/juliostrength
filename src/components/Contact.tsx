"use client";

import Link from "next/link";
import { ArrowUpRight, CalendarDays, Mail, Video } from "lucide-react";
import coach from "@/data/coach";
import { formatPrice, type Plan } from "@/data/plans";
import type { BookingMode } from "@/lib/consultation";
import Calendly from "./Calendly";
import Consultation from "./Consultation";
import styles from "./Contact.module.css";

export default function Contact({ plan, mode }: { plan?: Plan; mode: BookingMode }) {
  const legacy = mode === "calendly";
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
          <p className={styles.intro}>
            {legacy ? "Tell me what you want to change and what a typical week looks like. We’ll talk through a realistic training schedule and see if coaching fits."
              : "Tell me what you’re working toward, then pick a time. We’ll talk through a training plan that fits your week."}
          </p>
          {!legacy && (
            <ul className={styles.details}>
              <li><Video size={19} aria-hidden />1:1 with Julio on Google Meet</li>
              <li><CalendarDays size={19} aria-hidden />Daily, 8 a.m. to 8 p.m. Pacific</li>
            </ul>
          )}
          <div className={styles.selection}>
            <p>Plan to discuss</p>
            <strong aria-live="polite">
              {plan ? `${plan.months} months · ${formatPrice(plan.price)}` : "Still deciding"}
            </strong>
            <a href="#programs" className="text-link">Change</a>
          </div>
          {legacy && <a className={`text-link ${styles.direct}`} href={url.href} target="_blank" rel="noopener noreferrer">
            Open Calendly in a new tab <ArrowUpRight size={18} aria-hidden />
          </a>}
        </div>
        {legacy ? <Calendly url={url.href} /> :
          <div className={styles.booking}><Consultation preview={mode === "preview"} plan={plan} /></div>}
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
