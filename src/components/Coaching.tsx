"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { coaching } from "@/data/coaching";
import styles from "./Coaching.module.css";

type Service = (typeof coaching)[number];

export default function Coaching() {
  const [current, setCurrent] = useState<Service>(coaching[0]);

  useEffect(() => {
    function followLink() {
      const service = coaching.find(({ id }) => id === window.location.hash.slice(1));
      if (service) setCurrent(service);
    }

    followLink();
    window.addEventListener("hashchange", followLink);
    return () => window.removeEventListener("hashchange", followLink);
  }, []);

  function select(service: Service) {
    setCurrent(service);
    // Keep the deep link in sync without scrolling back to the section heading.
    window.history.replaceState(null, "", `#${service.id}`);
  }

  return (
    <section id="coaching" className={`content-section ${styles.section}`} aria-labelledby="coaching-title">
      {coaching.map(({ id }) => (
        <span key={id} id={id} className={styles.anchor} aria-hidden="true" />
      ))}
      <div className="wrap">
        <p className="eyebrow">Behind the plan</p>
        <h2 className="display-title" id="coaching-title">
          A week with <em>Julio.</em>
        </h2>
        <div className={styles.layout}>
          <div className={styles.options} role="group" aria-label="Coaching examples">
            {coaching.map((service, index) => (
              <button
                key={service.id}
                type="button"
                onClick={() => select(service)}
                aria-pressed={current.id === service.id}
                aria-controls="coaching-example"
              >
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                {service.title}
                <ArrowRight size={20} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className={styles.note} id="coaching-example" aria-live="polite" aria-atomic="true">
            <div key={current.id}>
              <p className={styles.label}>Sample coaching scenario</p>
              <h3>{current.situation}</h3>
              <p className={styles.response}>{current.response}</p>
            </div>
          </div>
        </div>
        <div className="actions">
          <a href="#results" className="btn-primary">
            See client stories <ArrowRight size={18} aria-hidden="true" />
          </a>
          <a href="#programs" className="text-link">
            Compare plans <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
