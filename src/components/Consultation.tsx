"use client";

import { useRef, useState, type FormEvent } from "react";
import { Activity, ArrowLeft, ArrowRight, BicepsFlexed, CalendarCheck, Check, Dumbbell, Flame, Video } from "lucide-react";
import { questions, validContact, type Answers } from "@/lib/consultation";
import { getSlots, TIME_ZONE } from "@/lib/schedule";
import plans, { formatPrice, type Plan } from "@/data/plans";
import coach from "@/data/coach";
import ConsultationTimes, { defaultTimeZone, describeSlot } from "./ConsultationTimes";
import s from "./Consultation.module.css";

const steps = ["Goals", "Training", "Time", "Confirm"];
const goalIcons = [BicepsFlexed, Flame, Dumbbell, Activity];
const emptyAnswers = { goal: "", challenge: "", days: "", gym: "", start: "" };
const emptyContact = { name: "", email: "", adult: false };

function Choices({ field, title, value, onChange }: {
  field: keyof Answers; title: string; value: string; onChange: (field: keyof Answers, value: string) => void;
}) {
  return (
    <fieldset className={s.question}>
      <legend>{title}</legend>
      <div className={s.options} data-field={field}>
        {questions[field].map((option, i) => {
          const Icon = field === "goal" ? goalIcons[i] : undefined;
          return (
            <label key={option}>
              <input type="radio" name={field} required value={option} checked={value === option}
                onChange={() => onChange(field, option)} />
              {Icon && <Icon size={21} aria-hidden />}
              <span>{option}</span>
              {Icon && <i aria-hidden>{value === option && <Check size={12} strokeWidth={3} />}</i>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function Consultation({ preview, plan }: { preview: boolean; plan?: Plan }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>(emptyAnswers);
  const [contact, setContact] = useState(emptyContact);
  const [times, setTimes] = useState<string[]>();
  const [slot, setSlot] = useState("");
  const [zone, setZone] = useState(TIME_ZONE);
  const [sending, setSending] = useState(false);
  const [calendarError, setCalendarError] = useState("");
  const [error, setError] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const submission = useRef(false);
  const availability = useRef<AbortController | null>(null);

  function go(next: number) {
    availability.current?.abort();
    setError("");
    setStep(next);
    // Never take focus when the page first opens.
    requestAnimationFrame(() => {
      const panel = container.current;
      panel?.focus({ preventScroll: true });
      if (panel && (panel.getBoundingClientRect().top < 72 ||
          panel.getBoundingClientRect().bottom > window.innerHeight)) {
        panel.scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
  }

  function update(field: keyof Answers, value: string) {
    setAnswers({ ...answers, [field]: value });
  }

  async function loadTimes(conflict = false) {
    go(2);
    setCalendarError("");
    setTimes(undefined);
    const controller = new AbortController();
    availability.current = controller;
    try {
      let slots: string[];
      if (preview) slots = getSlots(new Date());
      else {
        const response = await fetch("/api/consultations", { cache: "no-store", signal: controller.signal });
        if (response.status === 429) {
          if (controller.signal.aborted) return;
          setTimes([]);
          setError("Too many requests. Try again in a few minutes or email Julio.");
          return;
        }
        if (!response.ok) throw new Error();
        slots = (await response.json()).slots;
        if (!Array.isArray(slots)) throw new Error();
      }
      if (controller.signal.aborted) return;
      if (conflict || (slot && !slots.includes(slot))) {
        slots = slots.filter(value => value !== slot);
        setSlot("");
        setError("That time is no longer available. Please choose another.");
      }
      setTimes(slots);
    } catch {
      if (controller.signal.aborted) return;
      setTimes([]);
      setCalendarError(conflict
        ? "That time is no longer available. We couldn’t load new times. Please try again or use another option."
        : "We couldn’t load Julio’s calendar. Please try again or use another option.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submission.current) return;
    if (step === 0) return go(1);
    if (step === 1) {
      if (!slot) setZone(defaultTimeZone());
      return loadTimes();
    }
    if (!slot || !times?.includes(slot)) {
      setError("Choose a start time to continue.");
      return;
    }
    if (step === 2) return go(3);
    if (!validContact(contact.name, contact.email)) {
      setError("Check your name and email address.");
      return;
    }
    if (preview) return go(4);
    submission.current = true;
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...answers, ...contact, slot, months: plan?.months }),
      });
      if (response.status === 409) return loadTimes(true);
      if (response.status === 429) return setError("Too many attempts. Try again in a few minutes or email Julio.");
      if (response.status === 400) return setError("Check your answers, name and email address, then try again.");
      const result = await response.json();
      if (response.status === 503 && result?.attempted === false) {
        // No event was submitted. Keep the answers and contact details for a safe retry.
        go(2);
        setTimes([]);
        setCalendarError("We couldn’t check that time. No appointment was booked. Refresh the times or use another option.");
        return;
      }
      if (!response.ok || result?.confirmed !== true) throw new Error();
      go(4);
    } catch {
      // A lost response can still mean success. Don't send the guest into a second booking flow.
      go(5);
    } finally {
      setSending(false);
      submission.current = false;
    }
  }

  function restart() {
    setAnswers(emptyAnswers);
    setContact(emptyContact);
    setSlot("");
    setTimes(undefined);
    setCalendarError("");
    go(0);
  }

  const titles = ["What’s your main goal?", "Your training week", "Pick a time", "Confirm your call"];
  return (
    <div className={s.panel} ref={container} tabIndex={-1} role="region" aria-labelledby="booking-step">
      {preview && <p className={s.preview}>Preview only · No bookings or emails</p>}
      {step === 5 ? (
        <div className={s.success} role="alert">
          <h3 id="booking-step">Let’s check your booking</h3>
          <strong>{describeSlot(slot, zone)}</strong>
          <p>We lost confirmation from the calendar. Check <strong>{contact.email}</strong> for an invitation, including your spam folder.</p>
          <p>If it hasn’t arrived, ask Julio to check before booking again.</p>
          <a className="text-link" href={`mailto:${coach.email}?subject=Check%20my%20coaching%20call`}>Email Julio to check</a>
        </div>
      ) : step === 4 ? (
        <div className={s.success} role="status">
          <CalendarCheck size={38} aria-hidden />
          <h3 id="booking-step">{preview ? "Preview complete" : "You’re booked!"}</h3>
          <strong>{describeSlot(slot, zone)}</strong>
          <p>{preview ? "Preview email" : "Look for your Google Meet invitation at"} <strong>{contact.email}</strong></p>
          {preview && <p>This was a practice booking. Nothing was saved and no invitation was sent.</p>}
          {preview ? <button type="button" className="btn-primary" onClick={restart}>Start over</button> :
            <a className="text-link" href={`mailto:${coach.email}`}>Wrong email or need a change? Email Julio</a>}
        </div>
      ) : (
        <>
          <ol className={s.steps} aria-label="Booking progress">
            {steps.map((label, i) => (
              <li key={label} aria-current={step === i ? "step" : undefined} data-past={step > i}>
                {step > i ? <><Check size={14} aria-hidden /><span className={s.srOnly}>Completed </span></> :
                  <span aria-hidden>0{i + 1}</span>}{label}
              </li>
            ))}
          </ol>
          <form onSubmit={submit}>
            <div key={step} className={s.content}>
              <h3 id="booking-step">{titles[step]}</h3>
              {step === 0 && (
                <>
                  <Choices field="goal" title="Choose one goal" value={answers.goal} onChange={update} />
                  <Choices field="challenge" title="What gets in the way most often?" value={answers.challenge} onChange={update} />
                </>
              )}
              {step === 1 && (
                <>
                  <Choices field="days" title="How many days a week can you train?" value={answers.days} onChange={update} />
                  <Choices field="gym" title="Do you have access to a gym?" value={answers.gym} onChange={update} />
                  <Choices field="start" title="When would you like to start?" value={answers.start} onChange={update} />
                  <p className={s.note}>Coaching starts at {formatPrice(plans[0].price)} for three months. The call is free, even if you’re still deciding.</p>
                </>
              )}
              {step === 2 && (!times ? <p role="status">Checking availability…</p> : times.length ? (
                <ConsultationTimes key={zone} slots={times} slot={slot} zone={zone}
                  onSlot={time => { setSlot(time); setError(""); }} onZone={setZone} />
              ) : (
                <div className={s.unavailable}>
                  {calendarError && <p className={s.error} role="alert">{calendarError}</p>}
                  {!error && !calendarError && <p>No open times right now. Email Julio to find another day.</p>}
                  {calendarError && !preview && (
                    <p><a className="text-link" href={coach.calendly} rel="noopener noreferrer" target="_blank">
                      Book through Calendly instead
                    </a></p>
                  )}
                  <button type="button" className="text-link" onClick={() => loadTimes()}>Refresh times</button>
                  <a className="text-link" href={`mailto:${coach.email}`}>Email Julio</a>
                </div>
              ))}
              {step === 3 && (
                <>
                  <div className={s.summary}>
                    <Video size={21} aria-hidden />
                    <div><strong>{describeSlot(slot, zone)}</strong><p>15 minutes · Google Meet</p></div>
                    <button disabled={sending} type="button" onClick={() => loadTimes()}>Edit</button>
                  </div>
                  <label className={s.input}>Full name
                    <input readOnly={sending} autoComplete={preview ? "off" : "name"} required maxLength={80} value={contact.name}
                      placeholder={preview ? "Alex Rivera" : "Your full name"}
                      onChange={e => setContact({ ...contact, name: e.target.value })} />
                  </label>
                  <label className={s.input}>Email address
                    <input readOnly={sending} type="email" autoComplete={preview ? "off" : "email"} required maxLength={254}
                      placeholder={preview ? "alex@example.com" : "you@example.com"} value={contact.email}
                      onChange={e => setContact({ ...contact, email: e.target.value.trim() })} />
                  </label>
                  <label className={s.adult}>
                    <input type="checkbox" disabled={sending} required checked={contact.adult}
                      onChange={e => setContact({ ...contact, adult: e.target.checked })} />
                    I’m at least 18 years old.
                  </label>
                  <p className={s.note}>{preview ? "Use sample details to try this step. Nothing will be sent." :
                    "Your answers will be in the Google Calendar invitation shared with you and Julio."}</p>
                </>
              )}
            </div>
            {error && <p className={s.error} role="alert">{error}</p>}
            <div className={s.actions}>
              {step ? (
                <button type="button" className="text-link" disabled={sending}
                  onClick={() => step === 3 ? loadTimes() : go(step - 1)}>
                  <ArrowLeft size={16} aria-hidden />Back
                </button>
              ) : <span>5 quick questions</span>}
              <button type="submit" className="btn-primary" disabled={sending || (step === 2 && !times?.includes(slot))}>
                {sending ? "Booking…" : step === 3 ? (preview ? "Finish preview" : "Book free call") :
                  step === 1 ? "See available times" : "Continue"}
                <ArrowRight size={18} aria-hidden />
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
