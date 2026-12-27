"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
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

export default function Calendly({ url }: { url: string }) {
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
