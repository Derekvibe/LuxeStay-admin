# Admin: the console and staff dashboard

One web app with one sign-in page and two experiences:

- **The management console** for the **owner** and **managers**: operations, bookings, food orders, the lounge, rooms, menu, team, reports and settings.
- **The staff dashboard** (`/staff`) for **staff**. Each person sees only the screens their duties need, and they start and end their shift here.

Guests can't sign in here. The API refuses guest accounts on the console.

| | |
|---|---|
| Framework | Next.js 16 (App Router), React 19, strict TypeScript |
| UI | Tailwind CSS 3, shadcn/ui (Radix), lucide-react, Recharts |
| Data | TanStack React Query 5 |
| Dev URL | http://localhost:5174 |
| Talks to | `/api/admin` (owner and managers) and `/api/staff` (staff) on the [API](../backend) |

> Next.js 16 differs from older versions. Before writing Next-specific code, read the docs that ship with it in `node_modules/next/dist/docs/` (see `AGENTS.md`).

## Contents

- [Quick start](#quick-start)
- [Scripts](#scripts)
- [Environment variables](#environment-variables)
- [Who sees what](#who-sees-what)
- [Console pages](#console-pages)
- [Staff dashboard pages](#staff-dashboard-pages)
- [Lounge: running reservations and table bills](#lounge-running-reservations-and-table-bills)
- [Folder layout](#folder-layout)
- [How it fits together](#how-it-fits-together)
- [Adding a page](#adding-a-page)
- [Deploying](#deploying)
- [Troubleshooting](#troubleshooting)

## Quick start

```bash
# the API must be running (cd ../backend && npm run dev)
cd admin
npm install
cp .env.example .env.local   # the defaults work for local development
npm run dev                  # http://localhost:5174
```

Sign in as the owner with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `backend/.env`. Then add managers and staff from **Team**. Each new person gets a temporary password, shown once, and must choose their own the first time they sign in.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 5174 |
| `npm run build` | Production build (also typechecks) |
| `npm start` | Serves the production build on port 5174 |
| `npm run lint` | ESLint (`eslint-config-next`, React hooks rules, including `react-hooks/purity`) |
| `npm run typecheck` | `tsc --noEmit` |

## Environment variables

| Variable | Default | What it does |
|---|---|---|
| `API_URL` | `http://localhost:4000` | Where this app's **server** reaches the API (for the hotel name and colours on the first paint) and the target of the `/api` proxy |
| `NEXT_PUBLIC_API_URL` | empty | Leave **empty** so the browser calls `/api` here and the sign-in cookie stays first-party. Or set it to the API's address and add this origin to the API's `CORS_ORIGINS` |
| `NEXT_PUBLIC_WEBSITE_URL` | `http://localhost:8080` | "View website" link in the sidebar |

## Who sees what

The API enforces every rule; the screens only hide what someone can't use.

| | Owner | Manager | Staff |
|---|---|---|---|
| Lands on | Console dashboard | Console dashboard | Their first staff screen |
| Branches | All. Pick one in the top bar, or view all at once | Their own | Their own |
| Reports (money), Branches, Brand & payments | ✓ | | |
| Branch details | ✓ (all fields) | ✓ (not name, currency, time zone or open/closed) | |
| Bookings, front desk, orders, lounge, rooms, menu, lounge spaces, team, guests, activity | ✓ | ✓ (own branch) | By duty, on the staff dashboard |
| Approve or decline private hire; close a lounge bill or check out with money owed; mark payments refunded | ✓ | ✓ | |

When the owner has "All branches" selected, pages that edit one branch (Rooms, Menu, Lounge spaces, Team) ask them to pick a branch first.

## Console pages

| Path | Page |
|---|---|
| `/` | **Dashboard**. Today's arrivals, departures, in-house guests and occupancy. Open orders and unclaimed alerts. Lounge reservations, guests, requests to approve and parties seated. Refunds due. Revenue chart for the owner; who's on duty for managers |
| `/front-desk` | Arrivals, in-house and departures for today in the branch's time zone, plus the **room board** |
| `/bookings`, `/bookings/[id]` | Every booking with filters. A booking's bill, payments (record cash, card or transfer; mark refunded), check-in with a room number, check-out |
| `/orders` | Every food order, to rooms and to lounge tables. Change status, assign a waiter, cancel with a reason. Table orders link to their reservation |
| `/lounge`, `/lounge/[id]` | **Lounge reservations** (see below) |
| `/team`, `/team/[id]` | People, roles, duties, job titles. Add, disable, reset a password, move branch (owner). On-duty list, shifts (end a forgotten one), performance for today, 7 or 30 days |
| `/rooms` | Room types (price, capacity, photos, features) and numbered rooms (one at a time or a range such as 301–310) |
| `/menu` | Menu sections and dishes, photos, prices, sold out |
| `/lounge-spaces` | **Lounge spaces**: tables or private hire, opening hours, party sizes, sitting length, pricing (free, deposit per person, or hire fee), terms, photo, on/off |
| `/guests` | Guest accounts and how many bookings each has made |
| `/activity` | The activity log: who did what, when, where, from which IP. Filter by area (Lounge included) |
| `/reports` (owner) | Money collected by branch and month (rooms, dining including the lounge), occupancy, lounge guests and no-shows, refunds due |
| `/branches` | Owner: every branch, open new ones. Manager: their branch's details. **Location:** choose the country, then the state (Nigeria lists all 36 states and the FCT, each with its capital), then the city or area. The city list starts with the capital, and any place can be typed (capitals don't matter). For a new branch, choosing the country fills in its currency and time zone |
| `/settings` (owner) | Brand: name, tagline, logo, hero photo, colours, facilities, social links, and which payment options are on |
| `/account` | Your profile and password |

## Staff dashboard pages

| Path | Duties | What it does |
|---|---|---|
| `/staff/orders` | Room service, kitchen, front desk | Live orders board, refreshed every 10 s. A new order plays a chime, flashes the tab and can show a notification. Waiters claim and deliver; the kitchen prepares; the front desk can cancel |
| `/staff/lounge`, `/staff/lounge/[id]` | Lounge host, front desk, room service | Hosts and the front desk: the whole reservation board. Waiters: only seated parties, without contact details or bills, and they can add orders to a table |
| `/staff/desk`, `/staff/desk/[id]` | Front desk | Arrivals, in-house, departures, check-in/out, desk payments |
| `/staff/rooms` | Front desk, housekeeping | Room board. Housekeeping sees no guest names and marks rooms clean |
| `/staff/menu` | Kitchen | Mark dishes sold out or back |
| `/staff/me` | Everyone | My stats: time on shift, orders delivered, cooked, check-ins, payments, rooms cleaned, lounge parties seated |
| `/staff/account` | Everyone | Profile and password |

Staff can look around while off shift, but every action needs **Start shift** first.

## Lounge: running reservations and table bills

Set up spaces first under **Lounge spaces**. For example:

| Space | Setup |
|---|---|
| "The Lounge" | Tables, 40 seats, free |
| "Rooftop" | Tables, deposit per person, open 17:00–01:00 |
| "Private Dining Room" | Private hire, 6–14 guests, hire fee |

A closing time earlier than the opening time means the space is open past midnight.

The **Lounge** board (`components/lounge/ReservationBoard.tsx`) has these tabs:
- **Today**
- **Requests**: private hire waiting for approval
- **Upcoming**
- **Seated now**
- **All**

It also has a date filter and a search box (name, phone, reference). Two buttons add reservations:
- **Walk-in**: a party at the door. Switch on "They're here now" to seat them at a table straight away.
- **Booking**: a phone booking for later.

Neither needs a guest account. If the email matches one, the reservation shows up in that guest's app.

A reservation page (`components/lounge/ReservationDetail.tsx`) has these actions:
- **Approve / Decline** a private-hire request (managers and the owner). If a fee or deposit is due, the guest gets 48 hours to pay online.
- **Seat**, from an hour before the start time. Tables need a table label.
- **No-show**, after the start time. **Cancel** before then.
- **Add order** (`TableOrderDialog.tsx`): pick dishes from the branch menu. The order goes to the kitchen board and onto the table bill.
- **Take payment**: cash, card or transfer against the table bill.
- **Close bill**: available once every order is delivered and nothing is owed. Managers can close with money still owed.
- **Refund**: managers mark payments refunded after returning the money.

The bill shows the hire fee, every order, payments (deposits included), the balance or credit, and whether a refund is due.

## Folder layout

```
src/
├─ app/
│  ├─ (console)/        management console routes, sharing the sidebar layout (AdminLayout)
│  ├─ staff/            staff dashboard routes, sharing StaffLayout (shift bar, duty tabs)
│  ├─ login/ · change-password/
│  └─ layout.tsx        brand colours from the API on the server, providers
├─ views/               page bodies: Dashboard, FrontDesk, Bookings, BookingDetail, Orders, Lounge,
│                       LoungeSpaces, Rooms, Menu, Team, Person, Guests, AuditLog, Reports,
│                       Branches, Settings, Account, Login, ChangePassword
│  └─ staff/            StaffLayout, StaffOrders, StaffLounge, StaffDesk, StaffRooms, StaffMenu,
│                       StaffStats, StaffAccount
├─ components/
│  ├─ lounge/           ReservationBoard, ReservationDetail, NewReservationDialog, TableOrderDialog
│  │                    (used by both the console and the staff dashboard through an `apiBase` prop)
│  ├─ team/             team and performance widgets
│  └─ Combobox (type-to-search picker), AdminLayout, OrderTicket, RoomBoard, RevenueChart, ImageUpload, StatusBadge, Pager, …
└─ lib/
   ├─ api.ts            fetch wrapper (token in memory, refresh on 401, X-Branch-Id for the owner)
   ├─ types.ts          API response types (duties, reservations, reports…)
   ├─ activity.ts       labels, colours and filters for the activity log
   ├─ alerts.ts         new-order chime, tab flash and notifications
   ├─ places.ts         country, state and city lists from /api/places (cached for the session)
   └─ format.ts · images.ts · errors.ts · nav.tsx · server.ts · brand.ts
```

## How it fits together

- **Pages are thin.** Each `app/**/page.tsx` wraps a view from `src/views` in `<Suspense>`. Views fetch with React Query and call the API through `lib/api.ts`.
- **Branch scope.** The owner's branch choice is stored and sent as `X-Branch-Id` on every request. Managers and staff are locked to their branch by the API.
- **Shared lounge components.** The console passes `apiBase="/api/admin"` and the staff dashboard passes `"/api/staff"`. The API decides what each person may do, and the components hide buttons to match.
- **Render purity.** The lint rule `react-hooks/purity` forbids `Date.now()` during render. For "now", use a query's `dataUpdatedAt` (see `ReservationDetail.tsx`).

## Adding a page

1. Create `src/app/(console)/<path>/page.tsx` (or under `staff/`) that renders a view inside `<Suspense>`.
2. Put the UI in `src/views/<Name>.tsx` with `'use client'`.
3. Add types to `lib/types.ts` to match the API's serializers.
4. Add the link to the sidebar in `components/AdminLayout.tsx` (use `ownerOnly` / `managerOnly`), or to the duty tabs in `views/staff/StaffLayout.tsx`.
5. Log new actions on the API side, and add their labels to `lib/activity.ts` so the activity log reads well.
6. Run `npm run lint && npm run typecheck`.

## Deploying

Runs on Vercel or any Node host (`npm run build && npm start`).

- Root directory: `admin`
- Environment: `API_URL`, `NEXT_PUBLIC_WEBSITE_URL`. Leave `NEXT_PUBLIC_API_URL` empty.
- On the API: add this origin to `CORS_ORIGINS` and count this proxy in `TRUST_PROXY`.
- The console is marked `noindex` for search engines.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| "This account does not have access to the hotel console" | It's a guest account. Create staff or managers from **Team** |
| "This branch has been closed" | The owner switched the branch off in **Branches** |
| Asked to change password on every sign-in | The temporary password hasn't been replaced yet. Finish the change-password form |
| Buttons greyed out on the staff dashboard | Not on shift. Press **Start shift** |
| No sound for new orders | Browsers only play sound after a click. Press **Start shift** or **Turn on alerts** |
| Lounge tab missing for a staff member | Give them the **Lounge host**, **Front desk** or **Room service** duty |
| Page says "Choose a branch" | The owner is viewing all branches. Pick one in the top bar |
