const pages = {
  start: {
    title: "Connect your calendar",
    heading: "Connect your <em>calendar.</em>",
    intro: "JulioStrength Booking connects the coach’s Google Calendar to the consultation schedule. Choose the coaching account and review the permissions before you approve.",
    content: `<section>
      <h2>What Google asks for</h2>
      <p>Permission to verify your email address, see your availability, and view, create, edit and delete events on calendars you own.</p>
      <h2>How JulioStrength will use access</h2>
      <p>When Google bookings are enabled, the site can check for openings and add private consultation invitations with Google Meet links, even when you’re signed out. Your authorization is encrypted on the server.</p>
    </section>
    <form method='post' action='/connect-calendar'>
      <button type="submit" class="action">Continue to Google <span aria-hidden="true">↗</span></button>
      <a href="/">Cancel</a>
    </form>`,
    note: "Only the coaching account can connect. You can cancel on Google’s consent screen.",
  },
  success: {
    title: "Calendar connected",
    heading: "Calendar <em>connected.</em>",
    intro: "Your coaching Google account is connected. This step doesn’t launch Google bookings or send invitations.",
    content: `<section>
      <h2>What happens next</h2>
      <p>You can close this page. Your booking settings haven’t changed. If Google access expires or you revoke it, return here to reconnect.</p>
    </section>
    <a class="action" href="/">Return to JulioStrength <span aria-hidden="true">→</span></a>`,
    note: "Your authorization is stored encrypted on the server.",
  },
  privacy: {
    title: "JulioStrength Booking privacy policy",
    heading: "Calendar <em>privacy.</em>",
    intro: "This policy covers the coach’s Google account connection to JulioStrength Booking. Clients don’t need to connect their calendars.",
    content: `<section>
      <h2>What we access</h2>
      <p>We check the Google account’s verified email to make sure it belongs to the coach. Only the designated account can be connected. Google’s permissions cover availability and viewing, creating, editing and deleting events on calendars the account owns.</p>
      <h2>How scheduling works</h2>
      <p>When Google bookings are enabled, we use busy times to show openings and create private consultation events with Google Meet. Visitors see available times. An invited guest receives the details of their own meeting through Google.</p>
      <h2>Storage and sharing</h2>
      <p>We encrypt the coach’s authorization and store it privately on Vercel so the site can work while the coach is offline. A new connection replaces the previous one. We don’t store a copy of the calendar, sell Google data or use it for advertising.</p>
      <h2>Removing access</h2>
      <p>Revoking access in Google stops the connection. The encrypted credential stays in storage until replaced or deleted. To request deletion or ask a question, <a href="mailto:diazmoses99@gmail.com">email JulioStrength</a>.</p>
    </section>
    <a class="action" href="/connect-calendar">Back to setup <span aria-hidden="true">→</span></a>`,
    note: "",
  },
  failed: {
    title: "Connection incomplete",
    heading: "Connection <em>incomplete.</em>",
    intro: "We couldn’t confirm the connection. If you want to continue, choose your coaching Google account and review all requested permissions.",
    content: `<a class="action" href="/connect-calendar">Try again <span aria-hidden="true">→</span></a>`,
    note: "If you meant to cancel, you can close this page.",
  },
  unavailable: {
    title: "Setup unavailable",
    heading: "Setup <em>unavailable.</em>",
    intro: "Calendar setup is unavailable right now. Contact the site administrator to check the connection settings.",
    content: `<a class="action" href="/">Return to JulioStrength <span aria-hidden="true">→</span></a>`,
    note: "",
  },
} as const;

// Only fixed copy belongs here. OAuth callback parameters never enter the page.
export function renderConnection(status: keyof typeof pages): string {
  const page = pages[status];
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow,noarchive">
  <meta name="theme-color" content="#0b0c0c">
  <title>${page.title} | JulioStrength</title>
  <style>
    :root { color-scheme:dark; --ink:#0b0c0c; --paper:#f8f8f3; --lime:#d5fe48; --muted:#bec1c1; --line:#323435 }
    * { box-sizing:border-box }
    body { margin:0; color:var(--paper); background:var(--ink); font:1rem/1.5 system-ui,sans-serif; -webkit-font-smoothing:antialiased }
    header,main,footer { width:min(35rem, 88%); margin-inline:auto }
    header { padding-block:12px; border-bottom:1px solid var(--line) }
    h1,h2,p { margin:0 }
    a { color:inherit; text-underline-offset:4px }
    a:hover { color:var(--lime) }
    :focus-visible { outline:2px solid var(--lime); outline-offset:5px }
    .brand,h1 { font-family:Impact,Haettenschweiler,"Arial Narrow",system-ui,sans-serif; font-weight:900; text-transform:uppercase }
    .brand { display:inline-flex; gap:10px; align-items:center; min-height:44px; font-size:1.28rem; letter-spacing:-.035em; text-decoration:none }
    .brand svg { fill:var(--lime); width:39px; height:auto }
    .brand span,h1 em { transform:skewX(-8deg); transform-origin:bottom left }
    main { padding-block:clamp(28px,5.5vh,55px) 24px }
    .label { display:flex; align-items:center; gap:11px; font-size:.73rem; font-weight:750; letter-spacing:.14em; text-transform:uppercase; color:var(--lime) }
    .label::before { content:""; width:26px; height:2px; background:currentColor }
    h1 { margin:12px 0 18px; font-size:clamp(1.8rem,9vw,3.75rem); line-height:1.02; letter-spacing:-.04em; overflow-wrap:anywhere }
    h1 em { display:block; width:fit-content; font-style:normal; color:var(--lime) }
    .intro { font-size:clamp(1rem,3.6vw,1.14rem); text-wrap:pretty }
    section { margin-top:24px; padding-block:20px; border-block:1px solid var(--line) }
    h2 { font-size:1rem; line-height:1.25; letter-spacing:-.015em }
    section p { margin-top:5px; font-size:.96rem; color:var(--muted) }
    section p+h2 { margin-top:18px }
    form { display:flex; flex-wrap:wrap; gap:6px 24px; align-items:center; margin-top:22px }
    form a,footer a { display:inline-flex; min-height:44px; align-items:center }
    .action { display:inline-flex; align-items:center; justify-content:center; gap:1rem; min-height:52px; padding:12px 19px; border:0; border-radius:5px; color:var(--ink); background:var(--lime); font:inherit; font-weight:750; letter-spacing:-.015em; text-decoration:none; cursor:pointer }
    .action:hover { background:#e1ff80; color:var(--ink) }
    .action span { font-size:1.2rem; line-height:1 }
    main>.action { margin-top:24px }
    .note,footer { color:var(--muted); font-size:.88rem }
    .note { margin-top:18px }
    footer { display:flex; flex-wrap:wrap; gap:0 20px; padding-block:8px 22px; border-top:1px solid var(--line) }
    @media(max-width:430px) {
      .action { width:100%; gap:10px; padding-inline:12px }
      form { justify-content:center }
      form a { justify-content:center; min-width:100px }
    }
  </style>
</head>
<body>
  <header>
    <a class="brand" href="/" aria-label="JulioStrength home">
      <svg viewBox="0 0 63 36" width="43" height="26" aria-hidden="true">
        <path d="M11 1h21l-7 26-10 8H0l2.6-9H14l3-2.4L21 10H8.5ZM40 1h23l-2.6 9H42l-1 3.5h18L55 28l-9 7H23l2.5-9h19l1-4H27.7l4-14Z"/>
      </svg>
      <span>JulioStrength</span>
    </a>
  </header>
  <main>
    <p class="label">Coach setup</p>
    <h1>${page.heading}</h1>
    <p class="intro">${page.intro}</p>
    ${page.content}
    <p class="note">${page.note} You can revoke access at any time in <a href="https://myaccount.google.com/connections" rel="noreferrer">Google Account connections</a>.</p>
  </main>
  <footer>
    ${status === "privacy" ? "" : '<a href="/connect-calendar/privacy">Calendar privacy policy</a>'}
    <a href="/privacy">Website privacy policy</a>
    <a href="/terms">Terms of service</a>
  </footer>
</body>
</html>`;
}
