This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Free consultation booking

The site supports three booking modes. The home page is built statically, so rebuild after a mode change.

- Local development and Vercel Preview show a practice flow. To build a local practice version, set `BOOKING_MODE=preview` for both build and start. Times come from the schedule alone. The form sends no answers, invitations or event requests. Vercel Preview always disables live bookings.
- Production uses Calendly unless `BOOKING_MODE=google` and the Google and storage configuration are present during the build and at runtime. Connecting the coach’s account does not switch providers. To roll back, set `BOOKING_MODE=calendly` and rebuild. Existing appointments remain in their original calendar.
- For a read-only production check, set `BOOKING_MODE=check` and deploy. The homepage keeps Calendly and the booking API refuses submissions. A GET to `/api/consultations` checks the stored Google authorization and returns only an availability flag. A 503 means the connection needs attention.
- Google mode uses the custom form, checks the coach’s busy times and invites the visitor to a private calendar event. The visitor and coach can read the five answers and selected plan in the invitation. The booking page has no application approval or budget filter. The Google Meet link is requested when creating the event. If Google fails to load times before submitting, visitors can still open Calendly. An uncertain submission directs visitors to check their inbox first.

### Connect the coach’s calendar

1. Confirm the calendar the coach owns and uses for bookings. Keep existing appointments marked busy on this same calendar. This integration checks only one calendar.
2. Enable the Google Calendar API for the project. Use the coach’s own [OAuth authorization with offline access](https://developers.google.com/identity/protocols/oauth2/web-server) for [free/busy](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query) and [events on owned calendars](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert). Request `https://www.googleapis.com/auth/calendar.freebusy` and `https://www.googleapis.com/auth/calendar.events.owned`.
3. Use a private Vercel Blob store with `BLOB_STORE_ID` and OIDC. Set `GOOGLE_CALENDAR_ID` to the verified owner email, configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and set `GOOGLE_TOKEN_ENCRYPTION_KEY` to 32 random bytes encoded as unpadded base64url. Keep these settings server-side and production-only. Use the exact redirect URI `https://www.juliostrength.com/api/calendar/callback`. The coach opens [Connect your calendar](https://www.juliostrength.com/connect-calendar) to approve email verification and both Calendar permissions. The server encrypts the refresh token and verifies it can read it back. Never copy OAuth tokens into chat, logs, source code or environment variables. [Google testing grants expire after seven days](https://developers.google.com/identity/protocols/oauth2#expiration). Move the app out of testing and reconnect before enabling ongoing bookings.
4. Before switching public traffic, test with an authorized Google account in an isolated environment. Verify an existing busy period disappears, all five answers reach the invitation, the guest receives the email and a working Meet link, and cancelling the event restores availability. Apply a rate limit at the hosting edge to `/api/consultations`, especially POST. The in-process limit does not coordinate across server instances.
5. Keep Calendly available until the live invitation test passes. A failed Google lookup does not return simulated times. The website offers email contact if booking fails.

Schedule settings live in `src/lib/schedule.ts`. Calls last 15 minutes, beginning every half hour from 8 a.m. to 7:30 p.m. Pacific every day, with one hour of notice and 35 Pacific calendar days including today. If hours change, update the visitor-facing copy in Contact.tsx too.

Run `node --test tests/*.test.mjs` with Node 24 for simulated Google requests, booking validation, conflicts, time boundaries and DST. Run `npm run lint` and `npm run build` for the site.
