import type { BookingMode } from "./consultation";
import { calendarConfigured } from "./google-calendar";

// Preview never writes appointments, even if credentials are present.
export function bookingMode(): BookingMode {
  if (process.env.VERCEL_ENV === "preview") return "preview";
  if (process.env.BOOKING_MODE === "google" && calendarConfigured()) return "google";
  if (process.env.VERCEL_ENV !== "production" &&
      (process.env.BOOKING_MODE === "preview" ||
        (process.env.NODE_ENV === "development" && !process.env.BOOKING_MODE))) return "preview";
  return "calendly";
}
