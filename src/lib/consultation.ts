export const questions = {
  goal: ["Build muscle", "Lose body fat", "Get stronger", "Feel fitter"],
  challenge: ["Consistency", "Nutrition", "Finding time", "Knowing what to do", "Accountability", "Something else"],
  days: ["1–2", "3", "4", "5+"],
  gym: ["Yes", "Planning to join", "No"],
  start: ["Right away", "Within a month", "Just exploring"],
} as const;

export type Answers = Record<keyof typeof questions, string>;
export type Consultation = Answers & {
  slot: string;
  name: string;
  email: string;
  adult: boolean;
  months?: number;
};
export type BookingMode = "preview" | "google" | "calendly";

export function validContact(name: string, email: string) {
  return name.trim().length >= 1 && name.length <= 80 &&
    /^[\p{L}\p{M} .'’\-]+$/u.test(name) && /\p{L}/u.test(name) &&
    email.length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email);
}

export function validConsultation(value: unknown): value is Consultation {
  if (!value || typeof value !== "object") return false;
  const fields = value as Partial<Consultation>;
  return typeof fields.name === "string" && typeof fields.email === "string" &&
    validContact(fields.name, fields.email) && fields.adult === true &&
    typeof fields.slot === "string" && fields.slot.length === 24 &&
    [undefined, 3, 6, 12].includes(fields.months) &&
    Object.entries(questions).every(([key, options]) =>
      (options as readonly string[]).includes(fields[key as keyof Answers] ?? ""));
}

export function bookingNotes(data: Consultation) {
  return [
    "Your coaching call with Julio Diaz Jr.",
    "",
    "Main goal — " + data.goal,
    "Biggest challenge — " + data.challenge,
    "Training days per week — " + data.days,
    "Gym access — " + data.gym,
    "Ready to start — " + data.start,
    "Plan to discuss — " + (data.months ? data.months + " months" : "Still deciding"),
  ].join("\n");
}
