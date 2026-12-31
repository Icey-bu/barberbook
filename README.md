# BarberBook v2 — a simpler booking experience

A mobile-first booking and business workspace for independent barbers. One workspace = one independent business/booking chair in this MVP. Guest clients do not need an account.

## Preview in VS Code (no keys, no paid database)

Install Node.js 22+ and Git. Open a terminal:

```bash
git clone --branch develop https://github.com/Icey-bu/barberbook.git barberbook-v2
cd barberbook-v2
code .
npm ci
npm run dev -- --port 3100
```

If `code .` is unavailable, use VS Code > File > Open Folder and choose barberbook-v2. Open **http://127.0.0.1:3100** (or the local URL shown in the terminal).

The application initializes a **new local PostgreSQL-compatible demo database** using PGlite, with fictional businesses and services. No Supabase connection, Docker, login, card, or email account is needed. It persists in `.barberbook-demo/`, excluded from Git. The first data request takes a few seconds. Keep the dev server bound to loopback. **Only use fictional information in the demo.** It is unavailable on production builds.

- Customer: /b/studio-north (choose service → date/time → contact details → confirm).
- Barber: /dashboard (appointments, cancellation, completed/no-show, clients, service pricing, working hours, public profile).
- Platform owner: /admin (businesses and counts, create an isolated workspace assigned to an existing fictional account; use Booking link / QR to copy the public link and download a PNG). Draft links do not accept bookings yet; loopback links and QR codes are only for local testing. Hosted QR codes use BARBERBOOK_APP_ORIGIN; set it to the intended HTTPS booking origin. Do not change a distributed slug or domain without keeping its old URL working.

Use a new folder for v2; don't reuse an old .env.local with legacy Supabase credentials. To reset demo data, stop the server and rename .barberbook-demo to .barberbook-demo-old, then restart.

## Branch policy

- `main`: protected production/release branch by workflow. Never push development directly to it.
- `develop`: integration and ongoing work. Feature branches may target develop.
- Review changes, run all checks, and create a develop-to-main pull request. Merge only after the owner approves release. The previous implementation remains in main until an approved release.
- Branch protection is not configured by this change. Set GitHub rulesets/required status checks before going live, subject to repository plan and permissions.

## Real database integration (next step, not required for local preview)

The fresh baseline in `supabase/migrations/001_initial.sql` is for a **new isolated BarberBook v2 Supabase project**. Do not apply to Medi Move or the legacy BarberBook database. No hosted schema changes have been made.

1. Verify a dedicated clean project and that it fits the free allowance before making it.
2. Apply the baseline migration to that project only. Do not apply `supabase/demo_seed.sql` to a hosted project.
3. In Supabase Auth, create the administrator and barber accounts. Use the SQL Editor with the verified Auth user UUID to assign the first platform admin:
   `insert into barberbook.platform_admins (user_id) values ('VERIFIED_ADMIN_USER_UUID');`
4. Copy `.env.example` to `.env.local`, and fill the dedicated project URL and publishable key, not a service-role key. For hosting, set `BARBERBOOK_APP_ORIGIN` to the exact HTTPS origin (no trailing slash).
5. Launch the dev server, sign in to /login?next=admin, create a business linked to the verified barber's existing account, then sign in as the barber, set up services/hours and publish the booking page.
6. Test cross-workspace access, authenticated role enforcement, simultaneous booking attempts in real Postgres, login expiry/sign-out, anti-abuse controls and privacy before launch.

Private business tables aren't exposed through the Data API and have RLS enabled. Narrow RPC functions enforce ownership and platform administration via verified Auth user IDs. Guest booking uses a shop row lock and validates exact server-side availability, then snapshots service and price. The local demo uses the same SQL baseline with synthetic Auth identities; it does not verify hosted Supabase Auth.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Run the dev server at 3101 and, in a second terminal, run `node tests/http-smoke.mjs` to exercise the local API and five main pages. Use a fresh demo database and fictional contact info. The smoke test creates then cancels a fictional booking.

## Roadmap

1. Validate the core booking flow, workspace management and database isolation.
2. Add secure guest appointment management (reschedule/cancel), abuse protection and reliable emails through Resend. Do not claim emails have been sent until confirmed.
3. Stripe deposits and verified webhooks in test mode, then reporting.
4. Pilot with a small number of barbers. Add SMS/WhatsApp, richer CRM and additional staff only when validated.
5. Review dependencies, accessibility, privacy/retention, backups, anti-spam, load/concurrency and production deployment with owner approval.
