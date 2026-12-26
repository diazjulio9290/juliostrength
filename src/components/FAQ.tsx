import { ArrowRight, ArrowUpRight } from "lucide-react";
import faqs from "@/data/faqs";
import styles from "./FAQ.module.css";

export default function FAQ() {
  return (
    <section id="faq" className="content-section" aria-labelledby="faq-title">
      <div className="wrap">
        <p className="eyebrow">Coaching FAQ</p>
        <h2 id="faq-title" className="display-title">
          Before you <em>start.</em>
        </h2>
        <div className={styles.questions}>
          {faqs.map(({ q, a }, index) => (
            <details key={q} open={index === 0}>
              <summary>
                {q} <span className={styles.toggle} aria-hidden="true" />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <div className="actions">
          <a href="#contact" className="btn-primary">
            Book a free 15-min call <ArrowUpRight size={18} aria-hidden="true" />
          </a>
          <a href="#programs" className="text-link">
            See pricing <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
