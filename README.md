# ⚡ Ola Charge Tracker

A full-stack, multi-vehicle electric scooter (EV) charging and electricity cost tracker built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, **Recharts**, and **Firebase (Auth & Cloud Firestore with offline persistence)**.

Built for Ola Electric riders (S1 Pro, S1 Air, S1 X, Roadster) and other EV two-wheeler owners to measure wall-to-battery energy consumption, real electricity costs across home/office/public chargers, battery-health habits, monthly charging budgets, and EV-vs-petrol savings.

---

## Key Features

- **Private Multi-User & Multi-Vehicle Garage**: Isolated Firebase Authentication and Cloud Firestore storage with owner-only security rules (`firestore.rules`), multiple scooters per account, instant garage switcher, an aggregated **All Vehicles** view, and full account/data deletion.
- **Wall-to-Battery Telemetry Engine**:
  - Accounts for AC/DC converter and thermal charging loss (default `10%`).
  - Core formulas:
    $$\text{Battery Stored (kWh)} = \frac{\text{End \%} - \text{Start \%}}{100} \times \text{Battery Capacity}$$
    $$\text{Grid Units (kWh)} = \frac{\text{Battery Stored}}{1 - \frac{\text{Charging Loss \%}}{100}}$$
    $$\text{Charging Cost} = \text{Grid Units} \times \text{Electricity Rate}$$
- **Public Charge Cost Calculator (`/calculator`) & Live Demo (`/demo`)**: Try the interactive charge cost, real electricity bill, state tariff slab, and EV-vs-petrol calculator or explore the sample-data dashboard without signing up.
- **Quick Log, Repeat Last Charge & Undo Delete**: Log sessions directly from the Dashboard with inline validation, repeat the previous charge in one tap, switch between Tariff Presets (*Home Plug*, *Office Free*, *Hypercharger*), and undo accidental deletions.
- **Interactive Charging Calendar (`/calendar`)**: Monthly calendar grid showing daily charge logs, energy used, and cost totals with inline add/edit/delete per date.
- **Analytics, Battery Health & Petrol Economics (`/analytics`)**: Timeframe trends, efficiency (`km/kWh`), equivalent full charge cycles, full-charge (`100%`) / deep-discharge (`≤15%`) / public-charger breakdowns, monthly budget progress, and configurable EV-vs-petrol savings (`petrolPrice` / `petrolMileage`).
- **Real Electricity Bill Mode & State Slab Presets**: Derive your effective home rate directly from your last electricity bill (`billAmount / billUnits`) or inspect indicative state domestic tariff slabs in Settings and Calculator.
- **Full History, Bulk Actions & Data Portability (`/history`)**: Search, sort, custom date-range filtering, inline edit/delete, multi-select bulk delete, **CSV Import**, and 1-click **CSV / Excel (`.xlsx`) Export**.
- **5 Built-in App Themes (Zero Flash)**: *Midnight Cobalt* (default), *iOS Porcelain*, *Titanium Amber*, *Alpine Mint*, and *Track Rosso*.
- **PWA & Offline Support**: Installable on iOS Safari & Android (`manifest.json`, `sw.js`, `/offline` fallback) with Firestore multi-tab offline persistence and hardened HTTP security headers.

---

## Project Structure

```text
ola-charge-tracker/
├── app/                              # Next.js App Router pages, layouts & metadata routes
│   ├── (auth)/                       # Login, registration & password reset
│   ├── (dashboard)/                  # Protected workspace shell & core views
│   │   ├── add-session/              # Detailed charging logger with presets & odometer
│   │   ├── analytics/                # Trends, efficiency, battery health & petrol savings
│   │   ├── calendar/                 # Interactive monthly charging calendar & day logger
│   │   ├── dashboard/                # Quick Log, repeat last charge, budget & KPIs
│   │   ├── history/                  # Search, filter, edit, bulk delete, CSV/XLSX import & export
│   │   ├── settings/                 # Garage, tariff presets, bill rate, currency, themes & account
│   │   └── layout.tsx                # Authenticated shell, sidebar & mobile bottom navigation
│   ├── calculator/                   # Public charge cost & tariff slab calculator
│   ├── demo/                         # Interactive public demo with sample charging data
│   ├── offline/                      # Offline PWA fallback page
│   ├── onboarding/                   # First-run scooter & tariff setup
│   ├── privacy/                      # Privacy policy page
│   ├── terms/                        # Terms of use page
│   ├── error.tsx                     # App-wide runtime error boundary
│   ├── globals.css                   # Theme tokens, Tailwind layers & base styles
│   ├── layout.tsx                    # Root metadata, pre-paint theme script & providers
│   ├── not-found.tsx                 # Custom 404 page
│   ├── opengraph-image.tsx           # Dynamic OpenGraph social preview image
│   ├── page.tsx                      # Public landing page
│   ├── robots.ts                     # Robots rules
│   └── sitemap.ts                    # XML sitemap
├── components/
│   ├── ev/                           # EV domain components (analytics-charts, charging-calendar)
│   ├── shared/                       # Theme switcher & shared UI primitives (uiverse)
│   └── ui/                           # shadcn/ui design-system primitives
├── lib/
│   ├── ev/                           # Pure EV domain modules (tested under node --test)
│   │   ├── calculations.ts           # Telemetry, stats, battery health & EV-vs-petrol engine
│   │   ├── calendar.ts               # Calendar grid & daily/monthly session aggregators
│   │   ├── csv.ts                    # CSV/Excel export & flexible CSV import parser
│   │   ├── locations.ts              # Canonical location bucketing (Home/Office/Public Charger)
│   │   ├── tariff.ts                 # Real-bill rate & telescopic state slab calculations
│   │   ├── types.ts                  # Shared TypeScript interfaces & scooter/preset defaults
│   │   └── validation.ts             # Pure form validation for charging sessions
│   ├── firebase/
│   │   ├── client.ts                 # Firebase app, Auth & persistent Firestore initialization
│   │   └── firestore.ts              # Typed Firestore CRUD, batch import & account cleanup
│   ├── site.ts                       # Site URL, SEO metadata & support link constants
│   └── utils.ts                      # Formatting, local date parsing & input sanitizers
├── providers/                        # React Context providers (Auth, Scooter, Theme)
├── public/                           # Web app manifest, service worker & PWA icons
├── tests/                            # Automated unit tests (`node --test`)
├── .github/                          # Issue & pull request templates
├── firestore.rules                   # Firebase owner-only & numeric bounds security rules
└── next.config.mjs                   # Next.js config, security headers & SW cache policy
```

---

## Development & Verification

```bash
npm install        # Install dependencies
npm run dev        # Start local Next.js dev server (http://localhost:3000)
npm run lint       # Run ESLint (next/core-web-vitals)
npm run typecheck  # Run TypeScript compiler checks
npm test           # Run automated unit tests (node --test)
npm run build      # Create production bundle
```

---

## Environment Variables & Deployment

1. Copy `.env.example` to `.env.local` and configure your Firebase Web SDK keys:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=your-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
NEXT_PUBLIC_FIREBASE_APP_ID=your-app-id
```

2. Deploy `firestore.rules` in Firebase Console to enforce authenticated per-user access and numeric range checks.
3. Push to GitHub and import into **Vercel** with the same `NEXT_PUBLIC_FIREBASE_*` environment variables set in Project Settings.

---

## Community & Policies

- [Contributing Guide](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security Policy](SECURITY.md)
- [Accessibility Statement](ACCESSIBILITY.md)
- [License](LICENSE)
