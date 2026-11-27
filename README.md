# Autopay — Billing & Autopay Manager

A clean, modern billing dashboard for managing scheduled automatic payments:
subscriptions, rent, utilities, and more. Built as an original rebuild inspired
by a Code & Chill Facebook reel titled **"Autopay Dashboard"**.

## Honest caveat

This is a **title-only build**. Facebook's login wall blocked watching the
original reel — only its title ("Autopay Dashboard") was visible. Everything
here is our own faithful interpretation of what a billing/autopay manager
dashboard should be: an original design and original code, not a frame-by-frame
copy of the video and not a copy of anyone else's source code.

## Features

- **Header** — greeting, current date, EN/AR language toggle (full RTL support), demo-data badge, reset demo data.
- **Scheduled autopayments** — 10 demo services (Netflix, Spotify, Apple Music, rent, electricity, internet, mobile, water, gym, cloud storage), each with icon, amount, and next charge date. Working on/off toggle per service, persisted to localStorage; turning one off removes it from the monthly total.
- **Live monthly total** — computed from enabled autopayments, shown prominently with an active-autopay count.
- **Upcoming charges timeline** — next 14 days of charges, sorted by date, with Today / Tomorrow / "in N days" labels.
- **Payment methods** — masked cards (Visa •••• 4242, Mastercard •••• 5555, Amex •••• 1005), set-as-default, delete, and a working "add a card" form (demo only — no real payment; validates cardholder name, 16-digit number, future MM/YY expiry, and 3–4 digit CVC, with brand detection).
- **Payment history** — Paid / Failed statuses; a working **Retry** button on a failed payment marks it Paid.
- **Filters** — by category (Streaming / Utilities / Housing / Fitness / Other) and by status (All / Active / Paused).
- **Stats** — monthly autopay total, amount due this week, active autopays, failed payments count.
- **Persistence** — toggles, cards, and history live in localStorage under `autopay-state-v1`; language under `autopay-lang`.

## Tech

React 19 + TypeScript + Vite + Tailwind CSS v4, `@phosphor-icons/react`,
Manrope font, EN/AR locale files with exact key parity (`locales/en/common.json`,
`locales/ar/common.json`).

## Run

```bash
npm run dev      # development server
npm run build    # type-check + production build (outputs dist/)
npm run preview  # preview the production build
```

All data is demo data stored locally in the browser. No real payments are
processed and no card details leave the device.
