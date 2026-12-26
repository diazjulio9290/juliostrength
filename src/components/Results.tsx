"use client";

import Image from "next/image";
import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Expand, X } from "lucide-react";
import testimonials from "@/data/testimonials";
import styles from "./Results.module.css";

const count = testimonials.length;

export default function Results() {
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const story = testimonials[index];
  const fullQuote = [story.leadIn, story.excerpt, story.closing].filter(Boolean).join(" ");

  function move(direction: number) {
    setIndex((current) => (current + direction + count) % count);
    setExpanded(false);
  }

  function onArrow(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  }

  const controls = (
    <div className={styles.controls}>
      <span aria-hidden="true">
        {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
      </span>
      <button type="button" onClick={() => move(-1)} aria-label="Previous story">
        <ArrowLeft size={20} aria-hidden />
      </button>
      <button type="button" onClick={() => move(1)} aria-label="Next story">
        <ArrowRight size={20} aria-hidden />
      </button>
    </div>
  );

  return (
    <section id="results" className="content-section" aria-label="Client stories" onKeyDown={onArrow}>
      <div className="wrap" id="testimonials">
        <div className={styles.heading}>
          <div>
            <p className="eyebrow">Client stories</p>
            <h2 className={`display-title ${styles.name}`}>{story.name}</h2>
          </div>
          {controls}
        </div>
        <div className={styles.story}>
          <button
            type="button"
            ref={opener}
            className={styles.photo}
            aria-haspopup="dialog"
            aria-label={`Enlarge ${story.name}’s progress photos`}
            onClick={() => dialog.current?.showModal()}
          >
            <Image
              key={story.image}
              src={story.image}
              alt={story.alt}
              fill
              sizes="(max-width: 720px) 92vw, (max-width: 1400px) 47vw, 650px"
            />
            <span><Expand size={17} aria-hidden /></span>
          </button>
          <div className={styles.copy}>
            <div aria-live="polite" aria-atomic="true">
              <p className={styles.location}>{story.location}</p>
              <blockquote
                id="client-quote"
                key={story.name}
                className={expanded ? styles.full : undefined}
              >
                “{expanded ? fullQuote : story.excerpt}”
              </blockquote>
              <p>{story.name} after {story.duration} of coaching</p>
            </div>
            <button
              type="button"
              className={styles.read}
              aria-expanded={expanded}
              aria-controls="client-quote"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Show excerpt" : "Read full testimonial"}
            </button>
            <p className={styles.note}>Individual results vary.</p>
          </div>
        </div>
        <div className="actions">
          <a className="btn-primary" href="#contact">
            Book a free 15-min call <ArrowUpRight size={18} aria-hidden />
          </a>
          <a className="text-link" href="#programs">
            See pricing <ArrowRight size={18} aria-hidden />
          </a>
        </div>
      </div>
      <dialog
        ref={dialog}
        className={styles.lightbox}
        aria-label="Client progress photos"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        onClose={() => opener.current?.focus({ preventScroll: true })}
      >
        <div className={styles.toolbar}>
          <strong aria-live="polite">{story.name}</strong>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close photos">
            <X size={22} aria-hidden />
          </button>
        </div>
        <div className={styles.enlarged}>
          <Image key={story.image} src={story.image} alt={story.alt} fill sizes="100vw" />
        </div>
        {controls}
      </dialog>
    </section>
  );
}
