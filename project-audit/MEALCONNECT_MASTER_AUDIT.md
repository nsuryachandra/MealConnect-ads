# MealConnect — Master Project Audit & Technical Documentation

**Academic Title:** Surplus Food Redistribution Using Advanced Data Structures

## Table of Contents

1. **Part 1: Project Overview & Architecture**
2. **Part 2: Complete Project Inventory & File-by-File Audit**
3. **Part 3: Complete C++ Backend Deep Dive**
4. **Part 4: Advanced Data Structures — Complete Academic Audit**
5. **Part 5: Feature-by-Feature & Application Workflow Audit**
6. **Part 6: Complete API & SQLite Database Reference**
7. **Part 7: Technology Stack, Dependencies & Execution Guide**
8. **Part 8: Build Verification, Live Testing & Code Quality Audit**
9. **Part 9: Academic Project Report**
10. **Part 10: Viva Preparation Question Bank (55 Q&As)**
11. **Part 11: Consolidated Master Quick Reference**

---

## Part 1: Project Overview & Architecture

## 1. Project Identity

- **Project Name:** MealConnect
- **Academic Title:** Surplus Food Redistribution Using Advanced Data Structures
- **Project Domain:** Surplus food redistribution web application (two-sided platform: Food Providers and NGOs / Community Kitchens)
- **Nature of Project:** Academic B.Tech (2nd Year, Term-2, Advanced Data Structures) software engineering project running locally in a Windows MSYS2/C++17 + React/Vite environment. It does **not** connect to real-world payment, logistics, mapping dispatch, or verified third-party food safety registries; metrics shown in the local database (`45` completed portions across `3` completed collections at the time of this audit) come from local development database entries.

---

## 2. Verified Technology Stack Summary

| Layer | Technology Actually Used | Verified Source Evidence |
|---|---|---|
| **Frontend UI** | React `18.3.1` with JavaScript & JSX (no TypeScript) | `frontend/package.json`, `frontend/package-lock.json`, `frontend/src/**/*.jsx` |
| **Routing** | `react-router-dom` `6.30.6` | `frontend/package.json`, `frontend/src/App.jsx` |
| **Animations** | `motion` (`motion/react`) `12.43.0` + `gsap` `3.15.1` (`ScrollTrigger` isolated to `Landing.jsx`) | `frontend/package.json`, `frontend/src/components/Motion.jsx`, `frontend/src/pages/Landing.jsx` |
| **Icons & Styling** | `lucide-react` `0.469.0` + custom CSS variables (`Inter`, `Plus Jakarta Sans`, `JetBrains Mono`) | `frontend/index.html`, `frontend/src/styles/*.css` |
| **Frontend Build / Dev** | Vite `6.4.6` (`@vitejs/plugin-react` `4.3.4`), dev proxy on `:5173` -> `127.0.0.1:8080` | `frontend/vite.config.js` |
| **Backend Language** | C++17 compiled with `g++ 16.2.0` (MSYS2 64-bit) | `backend/*.h`, `backend/*.cpp`, `mealconnect.exe` |
| **HTTP Server** | `cpp-httplib` `v0.18.3` (header-only) | `backend/third_party/httplib.h`, `backend/main.cpp` |
| **JSON Serialization** | `nlohmann/json` `v3.11.3` (header-only) | `backend/third_party/json.hpp`, `backend/main.cpp` |
| **Cryptography / Auth** | `libsodium` (`sodium.h`: Argon2id `crypto_pwhash_str`, `randombytes_buf`, `sodium_bin2hex`) | `backend/mealconnect.cpp`, `backend/main.cpp` |
| **Database** | SQLite `3.53.4` (`sqlite3.h`, WAL mode, `PRAGMA foreign_keys = ON`) | `backend/database.h`, `backend/database.cpp`, `backend/data/mealconnect.db` |

---

## 3. High-Level System Architecture

```text
+-------------------------------------------------------------------------+
|                         BROWSER / CLIENT UI                             |
|  React 18 SPA (JSX) — Landing, AuthLayout (Login/Register), AppShell    |
|  Provider Pages: Overview, Donate, Donations, Requests, Collections,    |
|                  Expiry, Impact, Settings                               |
|  NGO Pages     : Overview, Discover, FoodDetails, Requests, Collections,|
|                  History, Impact, Settings                              |
|  UI & Motion   : ui.jsx, charts.jsx, Motion.jsx, Art.jsx, ToastContext  |
+------------------------------------+------------------------------------+
                                     |
                                     | HTTP fetch('/api/v1/...')
                                     | Header: X-Requested-With: MealConnect
                                     | Cookie: mc_session (HttpOnly)
                                     v
+-------------------------------------------------------------------------+
|            DEV PROXY (Vite :5173) OR STATIC HOST (C++ :8080)            |
|  - frontend/vite.config.js proxies /api and /uploads -> 127.0.0.1:8080  |
|  - Production build (frontend/dist/) can be served directly by main.cpp |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                BACKEND HTTP & API LAYER (backend/main.cpp)              |
|  cpp-httplib Server (0.0.0.0:8080) guarded by global gMutex             |
|  - Pre-routing security headers & CSRF header check (POST/PUT /api/*)   |
|  - Route groups: Auth/Account, Donations/Market/Stats, Requests,        |
|                  Collections, Dashboard/Expiry/History/Analytics/Act.   |
|  - Multipart image upload handler (/uploads/*)                          |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|      CORE BUSINESS LOGIC & IN-MEMORY ADS LAYER                          |
|      (backend/mealconnect.h, backend/mealconnect.cpp — AppState gState) |
|  1. Hash Maps (`unordered_map`): users, emailToId, donations,           |
|                                  requests, collections                  |
|  2. Min-Heap (`priority_queue` + `HeapCmp`): expiryHeap (deadlineAt)    |
|  3. Priority Queue (`priority_queue` + `RequestCmp`): urgency triage    |
|  4. FIFO Queues (`unordered_map<int, queue<int>>`): collectionQueues    |
|  5. Singly Linked List (`HistoryNode* historyHead / historyTail`)       |
+------------------------------------+------------------------------------+
                                     |
                                     | Transactional SQL (BEGIN IMMEDIATE /
                                     | COMMIT / ROLLBACK) + Prepared Stmts
                                     v
+-------------------------------------------------------------------------+
|             PERSISTENCE LAYER (backend/database.h, database.cpp)        |
|  SQLite Database: backend/data/mealconnect.db (WAL + Foreign Keys ON)   |
|  Tables: users, sessions, donations, requests, collections              |
|  On startup (`dbLoadAll`): populates all 5 in-memory ADS containers     |
+-------------------------------------------------------------------------+
```

---

## 4. Communication & Data Flow Across Layers

1. **Startup Hydration (`main()` -> `rebuildMemory` -> `dbLoadAll` -> `refreshExpirations`):**
   - `main.cpp` initializes `libsodium`, creates `data/` and `uploads/`, opens `backend/data/mealconnect.db`, runs `dbInit` (`CREATE TABLE IF NOT EXISTS ...`), purges expired login sessions, and executes `rebuildMemory(gState)`.
   - `dbLoadAll` queries SQLite tables and hydrates `AppState` in memory:
     - `users` and `emailToId` hash maps.
     - `donations` hash map + pushes active donations into `expiryHeap` (Min-Heap).
     - `requests` hash map.
     - `collections` hash map + pushes `"pending"` collections per `providerId` into `collectionQueues` (FIFO Queue).
     - Rebuilds the singly linked list (`historyHead`/`historyTail`) from `collections WHERE status='completed' ORDER BY completed_at ASC, id ASC`.
   - Immediately calls `refreshExpirations(gState)` so any listings whose deadlines passed while the server was offline are expired atomically.

2. **Request Handling Lifecycle (`main.cpp`):**
   - Every incoming request passes through `svr.set_pre_routing_handler`, adding `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and rejecting non-`GET` `/api/*` requests missing `X-Requested-With: MealConnect` (`403`).
   - Protected routes lock `gMutex`, validate the `mc_session` cookie against the SQLite `sessions` table (`dbSessionUser`), look up the `User` object in `gState.users` (`unordered_map`), and refresh expirations (`refreshExpirations(gState)`).
   - State-mutating operations run SQLite transactions (`BEGIN IMMEDIATE` -> write -> `COMMIT`, or `ROLLBACK` on error) **before** committing mutations to `AppState`, guaranteeing in-memory ADS containers stay synchronized with disk.

---

## 5. Why Both C++ In-Memory Data Structures and SQLite Coexist

- **Persistence vs. Algorithmic Structure:** SQLite ensures durability across server restarts (users, sessions, donations, requests, collections survive reboot, unlike volatile RAM). However, treating SQL queries alone as the engine would not showcase runtime data structure behavior.
- **Role Split in MealConnect:**
  - **SQLite** acts as the durable backing store (`sessions` lookup, ACID transactions during multi-table state changes, crash recovery via `dbLoadAll`).
  - **C++ In-Memory `AppState`** implements real operational logic using 5 explicit data structures: `unordered_map` hash lookups (`O(1)` average by numeric ID or email), a deadline Min-Heap for lazy/proactive expiry sweeps and sorted marketplace feeds, a request Priority Queue for urgency triage (`critical > high > normal`), per-provider FIFO `queue<int>` queues to enforce pickup completion order, and a manually allocated singly linked list (`HistoryNode*`) storing completed handovers in chronological append order.
- *(Note for evaluation: Check Document 04 & Document 08 for an honest audit of where data structures are persisted across calls vs. reconstructed per call, such as `providerPriorityOrder` rebuilding its `priority_queue` from `gState.requests` on demand.)*

---

## Part 2: Complete Project Inventory & File-by-File Audit

## 1. Repository Directory Tree

Excludes generated/dependency folders `node_modules/`, `frontend/dist/`, and `.git/` from the main inventory; those folders store installed npm packages and compiled Vite production assets (`html/js/css` served optionally by `main.cpp`).

```text
project/
├── backend/
│   ├── database.h                      (SQLite persistence interface)
│   ├── database.cpp                    (SQLite connection, schema DDL, CRUD, startup loader)
│   ├── mealconnect.h                   (Domain structs, ADS containers in AppState, API declarations)
│   ├── mealconnect.cpp                 (Business rules, libsodium auth, ADS operations)
│   ├── main.cpp                        (cpp-httplib server, REST routes, JSON serialization, uploads)
│   ├── mealconnect.exe                 (Compiled Windows x64 backend binary)
│   ├── server.log / server.err         (Empty runtime log files)
│   ├── data/
│   │   ├── mealconnect.db              (SQLite main database)
│   │   ├── mealconnect.db-shm          (SQLite WAL shared memory file)
│   │   └── mealconnect.db-wal          (SQLite Write-Ahead Log)
│   ├── third_party/
│   │   ├── httplib.h                   (cpp-httplib v0.18.3 header-only HTTP server)
│   │   └── json.hpp                    (nlohmann/json v3.11.3 header-only JSON parser)
│   └── uploads/                        (Directory for uploaded food photos — currently empty)
└── frontend/
    ├── index.html                      (HTML shell, Google Fonts loader, #root mount)
    ├── package.json                    (Frontend dependencies and Vite scripts)
    ├── package-lock.json               (Exact locked npm dependency tree)
    ├── vite.config.js                  (Vite dev server & API/uploads proxy config)
    ├── npm-install.log / .err          (npm install logs)
    ├── public/
    │   └── favicon.svg                 (Browser tab SVG brand icon)
    └── src/
        ├── main.jsx                    (React root bootstrap + BrowserRouter + Providers)
        ├── App.jsx                     (Route map, auth/role guards, MotionConfig)
        ├── styles.css                  (CSS entrypoint importing 5 modular stylesheets)
        ├── context/
        │   ├── AuthContext.jsx         (Session state, login, register, logout, /auth/me check)
        │   └── ToastContext.jsx        (Animated toast notification provider)
        ├── layouts/
        │   └── AuthLayout.jsx          (Two-column desktop / mobile auth frame + animated outlet)
        ├── lib/
        │   ├── api.js                  (Fetch wrapper with X-Requested-With & ApiError)
        │   └── format.js               (Domain constants, timestamps, countdowns, labels)
        ├── components/
        │   ├── AppShell.jsx            (Sidebar, topbar, activity/profile popovers, mobile tabbar)
        │   ├── Art.jsx                 (Custom vector SVG illustrations for hero, empty, success states)
        │   ├── charts.jsx              (WeeklyBars, MiniBars, interactive CategoryRing SVG charts)
        │   ├── FoodCard.jsx            (Marketplace grid card with deadline chip & link to details)
        │   ├── Logo.jsx                (MealConnect SVG icon & Wordmark component)
        │   ├── Motion.jsx              (Framer Motion springs, Tilt, Magnetic, CountUp, ChipTabs)
        │   └── ui.jsx                  (Modal, custom Select, Field, Badges, Skeletons, ErrorState)
        ├── pages/
        │   ├── Landing.jsx             (Public landing page w/ GSAP ScrollTrigger & interactive preview)
        │   ├── Login.jsx               (Sign-in form screen)
        │   ├── Register.jsx            (2-step animated registration flow for Provider / NGO)
        │   ├── provider/
        │   │   ├── Overview.jsx        (Provider dashboard: hero, ready pulse, next queue, KPIs, mini charts)
        │   │   ├── Donate.jsx          (3-step food listing creation w/ live preview & image upload)
        │   │   ├── Donations.jsx       (Search, filter, cancel, stacked portion breakdown of listings)
        │   │   ├── Requests.jsx        (PQ-ordered incoming request triage, accept/decline modals)
        │   │   ├── Collections.jsx     (FIFO handover queue, 3-point checklist modal, cancel handover)
        │   │   └── Expiry.jsx          (3-bucket urgency triage board + expired audit panel)
        │   ├── ngo/
        │   │   ├── Overview.jsx        (NGO dashboard: discovery CTA, pipeline, suitable matches, bars)
        │   │   ├── Discover.jsx        (Marketplace search, category tabs, diet/window/sort filters)
        │   │   ├── FoodDetails.jsx     (Donation full detail + portion/urgency request submission)
        │   │   ├── Requests.jsx        (Outgoing request tracker w/ 4-stage visual timeline & cancel)
        │   │   ├── Collections.jsx     (Pickup plan cards, provider contact/directions & details modal)
        │   │   └── History.jsx         (Date/ref filtered completed pickups + client-side CSV export)
        │   └── shared/
        │       ├── Impact.jsx          (Role-aware analytics hero, KPI strip, charts, recent handovers)
        │       └── Settings.jsx        (Profile update, read-only identity summary, password change)
        └── styles/
            ├── base.css                (Design tokens, color variables, typography, reset)
            ├── components.css          (Buttons, cards, badges, inputs, custom Select, modals, skeletons)
            ├── app.css                 (Authenticated sidebar, topbar, popovers, responsive shell)
            ├── pages.css               (Page-specific grids & cards across Auth/Provider/NGO/Shared)
            └── landing.css             (Landing page sections, preview showcase, timeline, footer)
```

> **Note:** No `README.md`, `.env`, `Makefile`, `CMakeLists.txt`, or automated `tests/` folder exists in the workspace root or subdirectories.

---

## 2. Backend Files

### `backend/database.h`
- **Purpose & Why It Exists:** Declares the clean C++ persistence contract isolating raw SQLite C API calls (`sqlite3_stmt`, `sqlite3_exec`) from application logic.
- **Contents:** Function declarations for DB opening/init (`dbOpen`, `dbInit`, `dbLoadAll`, `dbExec`), users/sessions (`dbInsertUser`, `dbUpdateUser`, `dbCreateSession`, `dbSessionUser`, `dbDeleteSession`, `dbPurgeExpiredSessions`), and CRUD (`dbInsert/UpdateDonation`, `dbInsert/UpdateRequest`, `dbInsert/UpdateCollection`).
- **Depends On:** `<sqlite3.h>`, `<string>`, `"mealconnect.h"`.
- **Depended On By:** `backend/database.cpp`, `backend/mealconnect.cpp`, `backend/main.cpp`.

### `backend/database.cpp`
- **Purpose & Why It Exists:** Implements SQLite connection management, DDL schema creation, parameterized CRUD queries, and startup memory hydration (`dbLoadAll`).
- **Contents:** Static binding/extraction helpers (`colText`, `colLL`, `bindText`), WAL & foreign key pragmas in `dbOpen`, 5 `CREATE TABLE IF NOT EXISTS` statements + 4 indexes in `dbInit`, 11 prepared-statement write/auth helpers, and `dbLoadAll(AppState& s)` which populates hash maps, `expiryHeap`, `collectionQueues`, and `historyHead`/`historyTail`.
- **Depends On:** `"database.h"`, `<cstdio>`.
- **Depended On By:** `mealconnect.cpp` and `main.cpp` at link time.

### `backend/mealconnect.h`
- **Purpose & Why It Exists:** Defines the entire domain model, the five Advanced Data Structures inside `AppState`, heap/priority comparators, and business-layer function signatures.
- **Contents:** Structs `User`, `Donation`, `Request`, `Collection`, `HistoryNode`; comparators `HeapItem`/`HeapCmp` and `RequestCmp`; `AppState` container bundle; helpers (`donRef`, `reqRef`, `colRef`, `isValid*`) and domain operations.
- **Depends On:** `<string>`, `<vector>`, `<queue>`, `<unordered_map>`, `<sqlite3.h>`.
- **Depended On By:** `database.h`, `database.cpp`, `mealconnect.cpp`, `main.cpp`.

### `backend/mealconnect.cpp`
- **Purpose & Why It Exists:** Implements all business rules, `libsodium` Argon2id password hashing, atomic multi-table expiry sweeps, validation, and ADS state updates.
- **Contents:** Functions for time/string formatting, validation, `RequestCmp::operator()`, user registration/login/profile/password, `applyExpiry`, `refreshExpirations` (Min-Heap), `rebuildMemory`, donation lifecycle + `donationsByDeadline`, request lifecycle + `providerPriorityOrder` + `acceptNextPriority`, FIFO queue ordering + `completeCollection`/`cancelCollection`, and manual linked list `appendHistory`/`freeHistory`.
- **Depends On:** `"mealconnect.h"`, `"database.h"`, `<sodium.h>`, `<algorithm>`, `<chrono>`, `<cstdio>`, `<set>`, `<unordered_set>`.
- **Depended On By:** `main.cpp`, and `database.cpp` calls `nowUnix`, `colRef`, `freeHistory`.

### `backend/main.cpp`
- **Purpose & Why It Exists:** Entry point and HTTP API server wiring HTTP requests to `AppState` and SQLite using `cpp-httplib` and `nlohmann::json`.
- **Contents:** Global `gState`, `gMutex`, `gUploadDir`, `gDistDir`; request/JSON/multipart helpers; cookie session verification (`startSession`, `requireAuth`); 5 JSON serializers (`userJson`, `donationJson`, `requestJson`, `collectionJson`, `historyJson`); upload magic-byte verification (`saveUpload`); 4 route registration blocks (`registerRoutes`, `registerDonationRoutes`, `registerRequestRoutes`, `registerCollectionRoutes`, `registerInsightRoutes`); static file handlers for `/uploads/*` and `../frontend/dist`; and `main()`.
- **Depends On:** `"httplib.h"`, `"json.hpp"`, `"mealconnect.h"`, `"database.h"`, `<sodium.h>`, `<filesystem>`, `<fstream>`, `<mutex>`, STL containers.
- **Depended On By:** Executable runtime entry (`mealconnect.exe`).

### `backend/third_party/httplib.h` & `backend/third_party/json.hpp`
- **Purpose:** Vendored header-only C++ libraries allowing compilation with MSYS2 `g++` without CMake package managers (`vcpkg`/`Conan`). `httplib.h` (`0.18.3`) supplies multi-threaded HTTP socket handling; `json.hpp` (`3.11.3`) handles JSON parsing/serialization.

### `backend/data/mealconnect.db` (+ `-wal`, `-shm`) & `backend/mealconnect.exe`
- **Purpose:** `mealconnect.db` persists 5 SQLite tables (`users`: 5 rows, `sessions`: 1 row, `donations`: 3 rows, `requests`: 3 rows, `collections`: 3 rows). `mealconnect.exe` is the prebuilt 64-bit binary serving port `8080`.

---

## 3. Frontend Configuration & Core Runtime Files

### `frontend/index.html` & `frontend/public/favicon.svg`
- **Purpose:** Root HTML template loading Google Fonts (`Inter`, `JetBrains Mono`, `Plus Jakarta Sans`), setting favicon and meta description, and mounting React onto `<div id="root">`.

### `frontend/package.json` & `frontend/package-lock.json`
- **Purpose:** Defines npm scripts (`dev`, `build`, `preview`) and runtime dependencies (`gsap`, `lucide-react`, `motion`, `react`, `react-dom`, `react-router-dom`) + dev tools (`vite`, `@vitejs/plugin-react`).

### `frontend/vite.config.js`
- **Purpose:** Configures Vite dev server (`host: true`, port `5173`) and proxies `/api` and `/uploads` requests directly to `http://127.0.0.1:8080` so cookies work same-origin in dev mode.

### `frontend/src/main.jsx` & `frontend/src/styles.css`
- **Purpose:** `main.jsx` mounts `<BrowserRouter>`, `<AuthProvider>`, `<ToastProvider>`, and `<App />`, loading `./styles.css`. `styles.css` imports the 5 ordered stylesheets (`base.css` -> `components.css` -> `app.css` -> `pages.css` -> `landing.css`).

### `frontend/src/App.jsx`
- **Purpose:** Declares all client routes inside `<MotionConfig reducedMotion="user">` and implements route guards (`Splash`, `RequireAuth`, `GuestOnly`, `RoleOverview`, `RoleRequests`, `RoleCollections`, `OnlyRole`).
- **Depends On:** `AuthContext`, `AppShell`, `AuthLayout`, and all 17 page components.

### `frontend/src/lib/api.js`
- **Purpose:** Shared HTTP client wrapping `fetch('/api/v1' + path)` with `X-Requested-With: MealConnect` CSRF header, `same-origin` cookies, JSON/FormData handling, `ApiError`, and `buildQuery`.
- **Depended On By:** `AuthContext.jsx`, `AppShell.jsx`, `Landing.jsx`, and all authenticated data pages.

### `frontend/src/lib/format.js`
- **Purpose:** Centralizes UI enums (`CATEGORIES`, `DIETARY`, `STORAGE`, `PROVIDER_TYPES`, `URGENCY`, `REQUEST_STATUS`) matching backend validation, plus date/number/countdown formatting (`fmtNumber`, `fmtDateTime`, `timeAgo`, `countdown`, `toLocalInput`, `fromLocalInput`, `isRequestable`).

### `frontend/src/context/AuthContext.jsx`
- **Purpose:** Calls `GET /auth/me` on boot to hydrate `user`, exposes `login`, `register`, `logout`, `refresh`, `setUser` via React Context (`useAuth`).

### `frontend/src/context/ToastContext.jsx`
- **Purpose:** Manages ephemeral notification queue (`max 4`, `5200ms` auto-dismiss) rendered via `AnimatePresence` (`toast`, `success`, `error` via `useToast`).

---

## 4. Layout & Shared UI Components

### `frontend/src/layouts/AuthLayout.jsx`
- **Purpose:** Responsive split-screen auth layout for `/login` and `/register` with animated `<AuthArt />` panel (`FloatingArt`) and `<AnimatePresence>` route transitions (`<Outlet />`).

### `frontend/src/components/AppShell.jsx`
- **Purpose:** Authenticated workspace frame rendering role-specific sidebar (`PROVIDER_NAV` / `NGO_NAV`) with `<LayoutGroup id="sidebar-nav">`, sticky topbar, collapsible desktop sidebar & mobile drawer, `Activity` popover (`GET /activity`), `Profile` popover, `<Outlet />`, and mobile bottom tabbar (`<LayoutGroup id="mobile-tabbar">`). Listens for custom window `mc:refresh` events to update sidebar counts via `GET /dashboard`.

### `frontend/src/components/Motion.jsx`
- **Purpose:** Exports shared Framer Motion spring presets (`SPRING_SNAPPY`, `SPRING_TACTILE`, `SPRING_SOFT`, `EASE_CLAY`) and reusable motion components (`PageTransition`, `StaggerGroup`, `StaggerItem`, `AnimatedCheck`, `FloatingArt`, `SpotlightTiltCard`, `MagneticButton`, `ScrollParallax`, `CountUp`, `ChipTabs`, `ScrollProgressBar`). Zero GSAP imports.

### `frontend/src/components/ui.jsx`
- **Purpose:** Core reusable UI kit: `Modal` (Esc/backdrop close + spring animation), `StatusBadge`, `UrgencyBadge`, live 30s-ticking `Countdown`, `Field`, `PasswordInput`, viewport-aware portaled custom `Select` (keyboard nav + auto flip), `QuantityStepper`, `PageHead`, `StatCell`, `EmptyState`, `Loading`, `ErrorState`, skeletons (`SkeletonCard`, `SkeletonRow`, `SkeletonOverview`, `SkeletonGrid`), `Avatar`, `CategoryIcon` (`CATEGORY_ICONS`), `FoodImage`, `MiniThumb`, `CheckItem`, `SuccessTick`.

### `frontend/src/components/charts.jsx`
- **Purpose:** Pure React SVG & Framer Motion data visualizations (zero heavy chart deps): `WeeklyBars` (8-week bar chart with hover tooltips), `MiniBars` (6-week compact dashboard bars), and `CategoryRing` (interactive animated SVG donut chart + hover legend).

### `frontend/src/components/FoodCard.jsx`, `Logo.jsx` & `Art.jsx`
- **`FoodCard.jsx`:** Interactive marketplace tile for NGO discovery linking to `/app/food/:id`.
- **`Logo.jsx`:** Custom inline SVG leaf emblem (`Logo`) + `Wordmark`.
- **`Art.jsx`:** 7 bespoke inline SVG illustrations (`HeroArt`, `DonationBag`, `BowlArt`, `ImpactArt`, `AuthArt`, `EmptyArt`, `SuccessArt`).

---

## 5. Page Components (Public, Auth, Provider, NGO, Shared)

- **`pages/Landing.jsx`:** Public homepage with dynamic `import('gsap')` + `ScrollTrigger` hero/section choreography, live `GET /stats` counters, interactive `provider`/`ngo` workspace preview switcher, and 4-stage interactive clock timeline (`Prepared` -> `Last Hour`).
- **`pages/Login.jsx`:** Email/password authentication form calling `AuthContext.login`.
- **`pages/Register.jsx`:** 2-step animated registration wizard selecting `provider`/`ngo` role, provider type (11 backend-aligned options), contact/address, and password -> calls `AuthContext.register`.
- **`pages/provider/Overview.jsx`:** Fetches `GET /dashboard`; displays hero CTA (`FloatingArt` + `DonationBag`), ready portion count + top urgent requests, next FIFO collection card, 4 KPI stats, expiring-soon nudge list, `MiniBars` chart, and latest donations.
- **`pages/provider/Donate.jsx`:** 3-section animated food sharing form with readiness progress strip, color-coded category cards, portion presets, time window chips (`+2h`..`+12h`), drag-and-drop image upload, live marketplace preview, and `POST /donations` (`FormData`) + success modal.
- **`pages/provider/Donations.jsx`:** Fetches `GET /donations?q=...`; client-side search debounce & status filter tabs (`ChipTabs`), animated stacked portion breakdown bars (`available/reserved/completed/expired/cancelled`), and cancel modal (`POST /donations/:id/cancel`).
- **`pages/provider/Requests.jsx`:** Fetches `GET /requests`; highlights `#1` priority request in `SpotlightTiltCard`, urgency badges + live critical beacons, status filter tabs, partial/full accept modal (`POST /requests/:id/accept`), and decline modal (`POST /requests/:id/reject`).
- **`pages/provider/Collections.jsx`:** Fetches `GET /collections`; displays `#1` FIFO `next` collection panel, full pending FIFO queue with earlier-first enforcement, 3-item safety checklist handover modal (`POST /collections/:id/complete`), cancel modal (`POST /collections/:id/cancel`), and processed handovers list.
- **`pages/provider/Expiry.jsx`:** Fetches `GET /expiry`; 3-column Min-Heap urgency board (`Within 1 hour`, `Within 3 hours`, `Later`) + `Recently expired` audit table.
- **`pages/ngo/Overview.jsx`:** NGO `GET /dashboard`; discovery CTA, 3-step request pipeline card, `Suitable for your meals` recommendations (category-inferred on backend), 4 KPIs, `Available now` quick links, `Recent requests`, `MiniBars`, and `Recently received`.
- **`pages/ngo/Discover.jsx`:** Queries `GET /marketplace` with debounced search, category tiles, sort mode (`expiring`, `recent`, `portions`), dietary, min portions, and deadline window (`3/6/12/24h`) -> renders `FoodCard` grid.
- **`pages/ngo/FoodDetails.jsx`:** Fetches `GET /donations/:id`; shows full specs, allergies, pickup notes, and submits requests (`POST /requests`) with quantity presets and `normal/high/critical` urgency selector + required reason disclosure.
- **`pages/ngo/Requests.jsx`:** Lists outgoing requests (`GET /requests`), renders a 4-stage visual lifecycle timeline per request (`Sent` -> `Decision` -> `Collection` -> `Completed`), and allows pending cancellation (`POST /requests/:id/cancel`).
- **`pages/ngo/Collections.jsx`:** Fetches `GET /collections`; highlights next deadline pickup with `tel:` call button, Google Maps directions link, details modal, pending list, and completed pickups list.
- **`pages/ngo/History.jsx`:** Fetches `GET /history` filtered by date range and `COL-` reference; groups pickups by month (`HistoryNode` linked list results) and provides client-side RFC-4180 CSV export.
- **`pages/shared/Impact.jsx`:** Combines `GET /analytics` and `GET /history` for both roles; hero rescue/received count (`CountUp`), 4 KPIs, `WeeklyBars` (8 weeks), `CategoryRing` donut chart, and 5 recent handovers.
- **`pages/shared/Settings.jsx`:** Profile update (`PUT /account`), read-only identity summary card, password change (`POST /account/change-password`), and sign out (`POST /auth/logout`).

---

## 6. Stylesheets (`frontend/src/styles/*.css`)

- **`base.css`:** Global CSS custom properties (`--bg: #F7F9F8`, `--forest: #14533B`, `--botanical: #059669`, `--amber`, `--danger`), Google Font definitions, `.mono-code`/`.mono-num` tabular utilities, focus ring, animations (`spin`, `pulse-dot`, `shimmer`).
- **`components.css`:** Component design primitives (`.btn`, `.card`, `.clay*`, `.badge*`, `.urgency*`, `.chip*`, `.live-beacon*`, `.input/.textarea`, custom `.select-*`, `.stepper`, `.modal*`, `.toast*`, `.skeleton-*`, `.error-bento*`).
- **`app.css`:** Fixed sidebar, `.nav-active-bg`/`.nav-hover-bg`, sticky glass topbar, `.popover` menus, `.mobile-tabbar`, and desktop sidebar collapse rules.
- **`pages.css`:** Dedicated grids, cards, progress bars, timelines, and media queries for Auth, Provider (`Donate`, `Donations`, `Requests`, `Collections`, `Expiry`), NGO (`Discover`, `FoodDetails`, `Requests`, `History`), and `Impact`/`Settings`.
- **`landing.css`:** Public landing page navbar, hero grid, animated floating cards, problem/flow/audience bento sections, interactive preview frame, 4-stage clock panel, and footer.

---

## Part 3: Complete C++ Backend Deep Dive

## 1. File Inventory & Build Architecture

The C++ backend lives inside `backend/` and compiles directly into a single native Windows executable (`mealconnect.exe`) from three translation units and two project headers, plus two vendored single-header third-party libraries (`third_party/httplib.h` `v0.18.3`, `third_party/json.hpp` `v3.11.3`) and system-linked libraries (`sqlite3`, `sodium`, `ws2_32`).

---

## 2. `backend/database.h` & `backend/database.cpp`

### A. File Overview
- **Responsibility:** Thin relational persistence wrapper translating domain structs into parameterized SQLite prepared statements and hydrating `AppState` on server startup.
- **Includes:** `mealconnect.h`, `<sqlite3.h>`, `<string>`, `<cstdio>`.

### B. Helper Functions (`database.cpp`)
1. `colText(sqlite3_stmt* st, int col) -> string` *(lines 5-8)*: Safely extracts UTF-8 column text (`nullptr` -> empty `string`).
2. `colLL(sqlite3_stmt* st, int col) -> long long` *(lines 10-12)*: Returns 64-bit integer Unix timestamps/row IDs.
3. `bindText(sqlite3_stmt* st, int i, const string& v) -> void` *(lines 14-16)*: Binds text with `SQLITE_TRANSIENT` so SQLite copies string buffers before `sqlite3_step`.
4. `dbExec(sqlite3* db, const string& sql) -> bool` *(lines 18-27)*: Executes raw DDL or transaction statements (`BEGIN IMMEDIATE`, `COMMIT`, `ROLLBACK`); logs SQLite error string to `stderr` if non-OK.

### C. Connection, Schema & Session Functions
1. `dbOpen(const string& path, sqlite3*& db, string& err) -> bool` *(lines 29-37)*: Opens `path`, sets `sqlite3_busy_timeout(db, 4000)`, enables `PRAGMA foreign_keys = ON;`, and activates `PRAGMA journal_mode = WAL;`.
2. `dbInit(sqlite3* db) -> void` *(lines 39-105)*: Creates `users`, `sessions`, `donations`, `requests`, `collections` tables and 4 indexes (`idx_donations_provider`, `idx_requests_donation`, `idx_requests_ngo`, `idx_collections_provider`).
3. `dbCreateSession(db, token, userId, expiresAt) -> bool` *(lines 149-158)*: Parameterized insert into `sessions`.
4. `dbSessionUser(db, token) -> int` *(lines 160-171)*: Queries `SELECT user_id FROM sessions WHERE token=? AND expires_at>?` using `nowUnix()`; returns `-1` if missing or expired.
5. `dbDeleteSession(db, token)` *(lines 173-180)* & `dbPurgeExpiredSessions(db)` *(lines 182-189)*: Removes single token on logout or sweeps stale tokens at login/boot.

### D. Entity CRUD Functions
- `dbInsertUser` *(109-128)* & `dbUpdateUser` *(130-145)*: Returns `sqlite3_last_insert_rowid(db)` or `bool`. Called by `registerUser`, `updateUserProfile`, `changePassword`.
- `dbInsertDonation` *(193-224)* & `dbUpdateDonation` *(226-254)*: Inserts 20 columns; updates 18 mutable columns by `id`.
- `dbInsertRequest` *(258-281)* & `dbUpdateRequest` *(283-303)*: Inserts 12 columns; updates 9 columns + `updated_at`.
- `dbInsertCollection` *(307-327)* & `dbUpdateCollection` *(329-346)*: Inserts 9 columns; updates `qty`, `status`, `cancel_reason`, `updated_at`, `completed_at`.
- **All bind inputs via `?` placeholders** — zero string interpolation for user data in SQL.

### E. Startup State Reconstruction (`dbLoadAll(AppState& s)`) *(lines 350-503)*
1. Clears `users`, `emailToId`, `donations`, `requests`, `collections`, `collectionQueues`; drains `expiryHeap`; frees any existing `historyHead` linked list nodes via `freeHistory(s)`.
2. Scans `users` -> inserts into `s.users[u.id]` and `s.emailToId[u.email]`.
3. Scans `donations` -> inserts into `s.donations[d.id]`; if `d.status == "active"`, pushes `{d.deadlineAt, d.id}` onto `s.expiryHeap`.
4. Scans `requests` -> inserts into `s.requests[r.id]`.
5. Scans `collections` -> inserts into `s.collections[c.id]`; if `c.status == "pending"`, pushes `c.id` into `s.collectionQueues[c.providerId]`.
6. Executes an inner 5-table `JOIN` over `collections`, `requests`, `donations`, and twice `users` (`pu`, `nu`) filtered by `c.status='completed' ORDER BY c.completed_at ASC, c.id ASC`, dynamically allocating (`new HistoryNode()`) and appending each node to `s.historyHead`/`s.historyTail` in chronological order.

---

## 3. `backend/mealconnect.h` & `backend/mealconnect.cpp`

### A. Data Models & Comparators (`mealconnect.h`)
| Struct | Purpose | Key Members |
|---|---|---|
| `User` *(14-25)* | Provider or NGO account | `id`, `role`, `orgName`, `providerType`, `contactPerson`, `email` (lowercase), `phone`, `address`, `passwordHash` (Argon2id), `createdAt` |
| `Donation` *(27-49)* | Published food surplus batch | `id`, `providerId`, `foodName`, `category`, qty partitions (`totalQty`, `availableQty`, `reservedQty`, `completedQty`, `expiredQty`, `cancelledQty`), `prepAt`, `deadlineAt`, `pickupAddress`, `imagePath`, metadata, `status` (`active`/`completed`/`expired`/`cancelled`), `createdAt` |
| `Request` *(51-65)* | NGO meal request | `id`, `ngoId`, `donationId`, `requestedQty`, `acceptedQty`, `urgency` (`critical`/`high`/`normal`), `urgencyReason`, `collectionPref`, `notes`, `status`, `rejectionReason`, `createdAt`, `updatedAt` |
| `Collection` *(67-77)* | Confirmed pickup record | `id`, `requestId` (1:1 unique), `donationId`, `providerId`, `qty`, `status` (`pending`/`completed`/`cancelled`/`expired`), `cancelReason`, timestamps |
| `HistoryNode` *(80-92)* | Singly linked list node | Snapshot fields (`collectionId`, `donationId`, `providerId`, `ngoId`, `quantity`, `completedAt`, names, `reference`) + `HistoryNode* next` |
| `HeapItem` / `HeapCmp` *(95-105)* | Deadline min-heap node & min comparator | Compares `a.deadline > b.deadline` (smaller Unix deadline on top), tie-breaks on smaller `donationId` |
| `RequestCmp` *(109-111)* | Priority queue comparator | Implemented in `mealconnect.cpp:54-59`: `critical(0) < high(1) < normal(2)` (`ra > rb` puts lower numeric rank / higher severity on top), then earlier `createdAt`, then smaller `id` |
| `AppState` *(113-130)* | Central runtime state | `sqlite3* db`, 5 `unordered_map`s, `expiryHeap`, `collectionQueues`, `historyHead`, `historyTail` |

### B. Business Logic Walkthrough (`mealconnect.cpp`)

1. **Helpers & Cryptography *(lines 13-96)*:**
   - `nowUnix()` uses `chrono::system_clock`.
   - `donRef/reqRef/colRef(id)` zero-pad IDs to 6 digits (`DON-000001`). *(Audit note: relies on ID < 1,000,000; if `to_string(id).size() > 6`, `6 - size()` underflows unsigned `size_t`, addressed in Audit Report Doc 08.)*
   - `isValidCategory`, `isValidProviderType` (11 provider types), `isValidUrgency`.
   - `hashPassword` / `verifyPassword`: Uses `libsodium` `crypto_pwhash_str` (`OPSLIMIT_INTERACTIVE`, `MEMLIMIT_INTERACTIVE` — Argon2id salted hashing).

2. **User Management *(lines 63-199)*:**
   - `findUserById(s, id)` & `findUserByEmail(s, email)`: O(1) avg `unordered_map` lookups (`findUserByEmail` normalizes with `lower(trim(email))`).
   - `registerUser`: Validates profile & password (`8..200` chars), checks email uniqueness, hashes password, inserts into SQLite, inserts into `s.users` and `s.emailToId`.
   - `authenticateUser`: Looks up user by email hash map and verifies Argon2id hash.
   - `updateUserProfile`: Preserves `role` and `passwordHash`, guards against duplicate email across other user IDs, updates DB, updates `emailToId` (erasing old key if changed) and `users`.
   - `changePassword`: Verifies `currentPw`, validates length (`8..200`), re-hashes, writes DB and `s.users`.

3. **Expiry Engine (`applyExpiry`, `refreshExpirations`, `rebuildMemory`) *(lines 203-273)*:**
   - `refreshExpirations(s)`: Pops `HeapItem`s from `s.expiryHeap` while `top.deadline < now`. Ignores stale heap items whose `d.status != "active"` or `d.deadlineAt != top.deadline` (lazy deletion handling edits/cancellations). Calls `applyExpiry(s, d)` on genuine expirations.
   - `applyExpiry(s, expired)`: Moves remaining `availableQty` into `expiredQty`; marks any `pending` `Collection` on that donation as `expired` (moving `nc.qty` from `reservedQty` to `expiredQty`) and its linked `Request` as `expired`; marks remaining `pending` `Request`s on that donation as `expired`. Executes everything inside a single SQLite `BEGIN IMMEDIATE` ... `COMMIT` transaction before mutating `gState`.

4. **Donations (`createDonation`, `updateDonation`, `cancelDonation`, `donationsByDeadline`) *(lines 277-402)*:**
   - `donationRequestable(d)`: True iff `status == "active" && availableQty > 0 && deadlineAt > nowUnix()`.
   - `createDonation`: Calls `refreshExpirations`, validates strings/quantities/`prepAt <= now+300`/`deadlineAt > max(prepAt, now)`, writes DB, updates `s.donations[id]`, pushes `{d.deadlineAt, d.id}` to `s.expiryHeap`.
   - `updateDonation`: Guards category/deadline changes if portions are reserved/completed; enforces `totalQty >= d.totalQty`; adjusts `availableQty` by delta; pushes new `{deadlineAt, id}` if deadline changed (relying on `refreshExpirations` to discard the old heap entry).
   - `cancelDonation`: Requires `reservedQty == 0`, moves `availableQty` -> `cancelledQty`, marks all `pending` requests on that donation as `"cancelled"` atomically in SQLite, then updates `gState`.
   - `donationsByDeadline`: Drains `s.expiryHeap`, filters valid non-duplicate active IDs via `unordered_set<int> seen`, collects ordered IDs, and pushes surviving `HeapItem`s back into `s.expiryHeap`.

5. **Requests & Priority Triage (`createRequest`, `providerPriorityOrder`, `acceptRequest`, `rejectRequest`, `cancelRequestByNgo`, `acceptNextPriority`) *(lines 406-604)*:**
   - `createRequest`: Rejects duplicate active requests by the same NGO (`pending`/`accepted`/`partially_accepted`) for the same donation; requires `urgencyReason.size() >= 4` when `urgency != "normal"`; inserts DB & `s.requests`.
   - `providerPriorityOrder(s, providerId)`: Scans `s.requests` for provider's `pending` requests, pushes them into a local `priority_queue<Request, vector<Request>, RequestCmp>`, and pops IDs in priority order.
   - `acceptRequest`: Supports partial or full acceptance (`quantity` clamped/validated against `remaining` and `d.availableQty`). Inside `BEGIN IMMEDIATE` transaction: deducts `availableQty` -> adds `reservedQty`; updates request (`acceptedQty`, `"accepted"` or `"partially_accepted"`); creates `"pending"` `Collection` row; updates hash maps and pushes `nc.id` into `s.collectionQueues[providerId]`.
   - `acceptNextPriority`: Rebuilds local `priority_queue`, finds top request whose donation still has `availableQty > 0`, and delegates to `acceptRequest`.

6. **Collections & FIFO Handover (`providerFifoOrder`, `completeCollection`, `cancelCollection`) *(lines 608-722)*:**
   - `providerFifoOrder(s, providerId)`: Drains `s.collectionQueues[providerId]`, skips any collection whose status is no longer `"pending"` or whose donation is inactive, builds a clean `vector<int>` + refreshed `queue<int>`.
   - `completeCollection`: Enforces strict FIFO ordering (`fifo.front() == c.id` — returns error `"Please complete the earlier collection first."` otherwise). Atomically updates donation (`reservedQty -> completedQty`, marks `"completed"` if both `availableQty` and `reservedQty` hit `0`), request (`"completed"`), and collection (`"completed"`, `completedAt = now`). Appends a node to the `HistoryNode` linked list (`appendHistory`) and pops the front of `collectionQueues[providerId]`.
   - `cancelCollection`: Releases `c.qty` back from `reservedQty` to `availableQty` cleanly inside an atomic transaction (`collection` -> `"cancelled"`, `request` -> `"cancelled"`).

7. **History Singly Linked List (`appendHistory`, `freeHistory`) *(lines 726-760)*:**
   - `appendHistory`: Dynamically allocates `new HistoryNode()`, resolves food/org names via hash lookups (`s.donations`, `s.requests`, `s.users`), appends at `s.historyTail` in $O(1)$ time.
   - `freeHistory`: Iterates `s.historyHead` releasing all heap nodes via `delete`.

---

## 4. `backend/main.cpp` (HTTP Transport, Auth & Aggregation)

### A. Concurrency & Request Guards *(lines 21-25, 1691-1707)*
- Single global `std::mutex gMutex` serializes every API handler accessing `gState` or SQLite across `cpp-httplib` worker threads, preventing data races on in-memory STL containers and linked list pointers.
- `set_payload_max_length(8 * 1024 * 1024)` bounds body size to 8 MB (allowing 5 MB images + multipart fields).
- `pre_routing_handler` injects `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, and blocks non-`GET` `/api/*` requests missing `X-Requested-With: MealConnect` with HTTP `403`.

### B. Helper & Security Functions
- `sendJson`, `sendError`, `parseJsonBody`: Ensure uniform `{ ok: true/false, ... }` JSON payloads.
- `sessionToken`, `startSession`, `requireAuth`: Reads `mc_session` cookie; creates 32-byte `randombytes_buf` hex tokens valid for 7 days (`Max-Age=604800`, `HttpOnly; SameSite=Lax; Path=/`).
- `saveUpload` *(lines 393-419)*: Inspects magic bytes (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF....WEBP`), enforces `<= 5 MB`, writes random 16-byte hex filename into `uploads/`. *(Note: orphan check cleans file if `createDonation` subsequently fails validation.)*

### C. Route Modules & Static Serving
- `registerRoutes` *(430-544)*: Auth (`register`, `login`, `logout`, `me`) and account (`GET/PUT /account`, `POST /account/change-password`).
- `registerDonationRoutes` *(550-750)*: `GET/POST /donations`, `GET/PUT /donations/:id`, `POST /donations/:id/cancel`, `GET /marketplace`, `GET /marketplace/recommended`, `GET /stats`, `GET /health`.
- `registerRequestRoutes` *(756-943)*: `POST /requests`, `GET /requests` (returns PQ-ranked pending requests for providers, updated-desc list for NGOs), `GET /requests/:id`, `POST /requests/:id/accept`, `POST /requests/:id/reject`, `POST /requests/:id/cancel`, `POST /requests/accept-next`.
- `registerCollectionRoutes` *(949-1091)*: `GET /collections` (FIFO position for provider; earliest deadline for NGO), `GET /collections/:id`, `POST /collections/process-next`, `POST /collections/:id/complete`, `POST /collections/:id/cancel`.
- `registerInsightRoutes` *(1097-1668)*: `GET /dashboard` (role-tailored aggregation), `GET /expiry` (min-heap bucketed `within1`/`within3`/`later` + `expired`), `GET /history` (linked-list walk filtered by role/date/`COL-` ref), `GET /analytics` (category & 8-week trend totals), `GET /activity` (synthesized top 15 events sorted descending).
- Fallback handlers *(1709-1745)*: Regex-constrained `/uploads/([A-Za-z0-9_-]+\.(jpg|jpeg|png|webp))` image streamer (`Cache-Control: max-age=86400`), plus optional static/SPA server from `../frontend/dist` and `freeHistory(gState)` cleanup before `main()` exits.

---

## Part 4: Advanced Data Structures — Complete Academic Audit

Every claim below is strictly derived from `backend/mealconnect.h`, `backend/mealconnect.cpp`, `backend/database.cpp`, and `backend/main.cpp`.

---

## 1. Hashing (`std::unordered_map` & `std::unordered_set`)

### A. Concept
Hashing maps variable-sized or sparse keys into bucket arrays via a hash function (`std::hash`) so lookups, insertions, and deletions avoid full linear scans.

### B. Actual Implementation
- **File:** `backend/mealconnect.h` *(lines 117-121)* & `backend/mealconnect.cpp` & `backend/main.cpp`.
- **Exact State Containers inside `AppState`:**
  - `unordered_map<int, User> users`
  - `unordered_map<string, int> emailToId` (secondary index mapping lower-case trimmed email -> `user.id`)
  - `unordered_map<int, Donation> donations`
  - `unordered_map<int, Request> requests`
  - `unordered_map<int, Collection> collections`
  - `unordered_map<int, queue<int>> collectionQueues` (maps `providerId` -> collection FIFO queue)
- **Additional Query-Time Hash Structures:** `pendingCounts` (`unordered_map<int, int>`), `seen` (`unordered_set<int>` in `donationsByDeadline`), `priorityRank` / `position` maps in `main.cpp`.
- **Important Functions:** `findUserById`, `findUserByEmail`, `registerUser`, `updateUserProfile`, `createDonation`, `createRequest`, `acceptRequest`, `appendHistory`, and direct `.find()` calls inside JSON serializers (`donationJson`, `requestJson`, `collectionJson`).

### C. MealConnect Application & Honesty Check
- **Verified Hash Usage:** Exact lookups by primary integer ID (`DON-000001` parsed to `1` via `parseReference`, session `userId`, joining `providerName` / `ngoName` / `foodName`) and login email (`emailToId`) genuinely execute hash table `.find()` calls on `unordered_map`.
- **Exception (Linear Scans Still Used):** Substring search (`q=biryani`), role filtering (`providerId == me->id`), and pending request aggregation iterate across all entries in `gState.donations` / `gState.requests` ($O(N)$), because `unordered_map` supports exact-key equality rather than prefix/substring search. `sessions` token verification hits SQLite directly via `dbSessionUser`, not an in-memory map.

### D. Actual Complexity Analysis (`std::unordered_map`)
| Operation | Time Complexity | Why (Actual Code Behavior) |
|---|---|---|
| **Insertion** | $O(1)$ average, $O(N)$ worst-case | Bucket insertion on auto-increment ID or email; $O(N)$ only on hash collision spike or bucket table rehash. |
| **Search / Exact ID or Email Lookup** | $O(1)$ average, $O(N)$ worst-case | Used by `findUserById`, `findUserByEmail`, `s.donations.find(id)`, `s.requests.find(id)`, `parseReference` search (`DON-`/`REQ-`). |
| **Deletion** | $O(1)$ average, $O(N)$ worst-case | Only triggered in `updateUserProfile` (`s.emailToId.erase(current->email)`). Records themselves use soft status (`cancelled`/`expired`) rather than erasing from the maps. |
| **Traversal (Filtered Lists / Aggregates)** | $O(N)$ | Iterating all map buckets in `/donations`, `/requests`, `/analytics`, `/activity`. |

### E. Actual Usage Trace (`POST /api/v1/donations` + `GET /api/v1/donations?q=DON-000002`)
1. `createDonation` inserts row into SQLite (`id = 2`) and executes `s.donations[2] = d;` ($O(1)$ avg).
2. Provider searches `"DON-000002"` -> `main.cpp:560` checks `q.rfind("DON-", 0) == 0`, calls `parseReference("DON-", "DON-000002")` -> returns `2`.
3. Executes `gState.donations.find(2)` -> $O(1)$ avg direct bucket lookup instead of scanning all donations.

---

## 2. Min-Heap (`std::priority_queue` with `HeapCmp`)

### A. Concept
A Min-Heap is a binary heap keeping the minimum-key element at the root so expiry checks and earliest-deadline extraction avoid repeatedly sorting all records.

### B. Actual Implementation
- **File:** `backend/mealconnect.h` *(lines 95-105, 124)*, `backend/mealconnect.cpp` *(lines 256-267, 383-402)*, `backend/database.cpp` *(lines 406)*.
- **Exact Declaration:**
  ```cpp
  struct HeapItem { long long deadline = 0; int donationId = 0; };
  struct HeapCmp {
      bool operator()(const HeapItem& a, const HeapItem& b) const {
          if (a.deadline != b.deadline) return a.deadline > b.deadline; // smaller deadline first
          return a.donationId > b.donationId;
      }
  };
  priority_queue<HeapItem, vector<HeapItem>, HeapCmp> expiryHeap;
  ```
- **Maintenance Pattern (Lazy Deletion):** `std::priority_queue` does not support arbitrary mid-heap deletion/decrease-key. When a donation expires early, is cancelled, or has its deadline edited (`updateDonation`), MealConnect leaves the old `HeapItem` in `expiryHeap` (pushing a new `{deadlineAt, id}` if extended) and filters out stale entries upon `.pop()` by verifying `d.status == "active" && d.deadlineAt == top.deadline`.

### C. MealConnect Application
1. **Deadline Sweeping (`refreshExpirations`):** Checked at the start of nearly every API handler. Peeks `.top()`; since the heap is min-ordered by Unix `deadlineAt`, once `top.deadline >= now`, no remaining active listing can be expired, halting early!
2. **Urgency Ordering (`donationsByDeadline`):** Drives `/marketplace?sort=expiring`, `/marketplace/recommended`, `/expiry` (`within1`/`within3`/`later`), and provider/NGO dashboard urgent lists.

### D. Actual Complexity Analysis (`expiryHeap`)
| Operation | Time Complexity | Why (Actual Code Behavior) |
|---|---|---|
| **Insertion (`push`)** | $O(\log H)$ | `s.expiryHeap.push({d.deadlineAt, d.id})` sifts up in underlying `std::vector` ($H$ = total pushed items including stale entries). |
| **Peek Minimum (`top`)** | $O(1)$ | Reads `expiryHeap.top()` in `refreshExpirations` to test `top.deadline >= now`. |
| **Expiry Sweep (`refreshExpirations`)** | $O(k \log H)$ for $k$ popped items | Pops only expired or stale items (`k`) at the front, plus $O(R + C)$ per newly expired donation in `applyExpiry` scanning `requests`/`collections` maps. |
| **Sorted Traversal (`donationsByDeadline`)** | $O(H \log H)$ | **Important Actual Detail:** Because `priority_queue` only exposes `.top()`, `donationsByDeadline` pops **every** item in `expiryHeap` into `order` + `temp`, then pushes all valid `temp` items back (`for (auto& item : temp) s.expiryHeap.push(item)`). While it yields exact heap order and also prunes stale/duplicate items lazily, its cost is $O(H \log H)$ rather than $O(N)$. |

### E. Actual Usage Trace (`Expiry` Sweep on 3 Donations)
Suppose `expiryHeap` holds `{1700, ID:2}`, `{1900, ID:1}`, `{2400, ID:3}` and `nowUnix()` reaches `1800`:
1. `refreshExpirations` calls `top()` -> `{1700, 2}`. `1700 < 1800`, so `pop()`.
2. Looks up `s.donations.find(2)` -> `status == "active"` and `deadlineAt == 1700` -> calls `applyExpiry(s, d2)` -> persists `status="expired"`, `expiredQty=25` to SQLite & memory.
3. Next `top()` is `{1900, 1}`. `1900 >= 1800` -> loop breaks immediately without touching ID 1 or ID 3.

---

## 3. Priority Queue (`RequestCmp` Urgency Queue)

### A. Concept
A Priority Queue extracts elements by domain priority rule rather than arrival time.

### B. Actual Implementation — Verify Strictly!
- **Files:** `backend/mealconnect.h` *(lines 109-111)*, `backend/mealconnect.cpp` *(lines 54-59, 449-463, 567-592)*, `backend/main.cpp` *(lines 799-826, 1185-1197)*.
- **Comparator (`RequestCmp::operator()`):**
  1. `urgencyValue(urgency)`: `"critical"` (`0`) beats `"high"` (`1`) beats `"normal"` (`2`).
  2. Tie-break 1: Earlier `createdAt` (FIFO fairness within the same urgency level).
  3. Tie-break 2: Smaller numeric `id` (deterministic tie-break).
- **Crucial Observation (Verified Behavior):** Unlike `expiryHeap` or `collectionQueues`, **there is NO persistent `priority_queue` member inside `AppState`**! Instead, both `providerPriorityOrder(s, providerId)` and `acceptNextPriority(s, providerId, ...)` construct a temporary local `priority_queue<Request, vector<Request>, RequestCmp> pq`, scan all entries in `s.requests`, push matching `"pending"` requests for `providerId`, and pop them in priority order.

### C. Complexity Analysis (Actual On-Demand PQ Implementation)
| Operation | Time Complexity | Why (Actual Code Behavior) |
|---|---|---|
| **Request Creation (`createRequest`)** | $O(1)$ avg (+ $O(R)$ duplicate scan) | Stores request in `s.requests` hash map (`O(1)` avg); scans `s.requests` first to reject duplicate active requests by the same NGO (`O(R)`). |
| **Build & Drain PQ (`providerPriorityOrder`)** | $O(R + P \log P)$ | Scans all $R$ requests in `s.requests` to filter `pending` ones for `providerId` ($P$ items), pushes each ($O(\log P)$), pops all $P$ items into `vector<int>`. |
| **Select Top Actionable (`acceptNextPriority`)** | $O(R + P \log P)$ | Rebuilds local PQ, pops candidates until one references an active donation with `availableQty > 0`, calls `acceptRequest`. |
| **Search/Access by ID** | $O(1)$ avg | `s.requests.find(requestId)` hash lookup. |

*(See Document 08 for note on persistent vs. transient PQ and `accept-next` UI reachability.)*

---

## 4. Queue (Per-Provider FIFO Collection Queue)

### A. Concept
A FIFO (First-In, First-Out) queue processes elements strictly in the order they entered, ensuring fairness among confirmed allocations.

### B. Actual Implementation
- **File:** `backend/mealconnect.h` *(line 127)*, `backend/mealconnect.cpp` *(lines 539, 608-690)*, `backend/database.cpp` *(line 459)*.
- **Exact Declaration:** `unordered_map<int, queue<int>> collectionQueues;` in `AppState` (keyed by `providerId`, storing `collection.id` integers in acceptance order).
- **Important Functions:**
  - Enqueue: `acceptRequest` -> `s.collectionQueues[providerId].push(nc.id);` (and `dbLoadAll` pushes pending collections at startup).
  - Access/Clean (`providerFifoOrder`): Pops stale entries (cancelled or expired collections), retains only `status == "pending"` collections on `"active"` donations in exact original arrival order, rebuilds clean `queue<int>`.
  - Strict Dequeue Check (`completeCollection`): Checks `fifo.front() == c.id`. Only the front item can be completed; otherwise returns error `"Please complete the earlier collection first."`. Upon completion, executes `q.pop()`.

### C. Actual Complexity Analysis (`collectionQueues`)
| Operation | Time Complexity | Why (Actual Code Behavior) |
|---|---|---|
| **Enqueue (`acceptRequest`)** | $O(1)$ avg | Hash lookup for `providerId` ($O(1)$ avg) + `std::queue::push` ($O(1)$). |
| **Inspect Front / Full Clean Queue (`providerFifoOrder`)** | $O(Q_p)$ | Drains and reconstructs the provider's pending queue of size $Q_p$ to purge cancelled/expired IDs lazily. |
| **Dequeue (`completeCollection`)** | $O(Q_p)$ (for guard check) + $O(1)$ `pop()` | Validates `fifo.front() == c.id` via `providerFifoOrder`, then pops front. |
| **Cancel Mid-Queue (`cancelCollection`)** | $O(1)$ state mark (+ deferred cleanup) | Sets collection `status = "cancelled"` in map & DB; `providerFifoOrder` later skips the stale ID when cleaning the queue. |

*(NGO side note verified: In `GET /api/v1/collections` for `me->role == "ngo"`, `main.cpp:990-1003` does NOT use `collectionQueues`; instead it sorts NGO pickups by `donation.deadlineAt` ascending!)*

---

## 5. Singly Linked List (`HistoryNode* historyHead / historyTail`)

### A. Concept
A Singly Linked List chains dynamically heap-allocated nodes via `next` pointers. Maintaining both `head` and `tail` pointers gives $O(1)$ chronological append without copying or shifting arrays.

### B. Actual Implementation
- **Files:** `backend/mealconnect.h` *(lines 80-92, 130-131)*, `backend/mealconnect.cpp` *(lines 726-760)*, `backend/database.cpp` *(lines 466-500)*, `backend/main.cpp` *(lines 714, 1218, 1255, 1317, 1388-1404, 1437-1469)*.
- **Exact Pointers:** `HistoryNode* historyHead = nullptr;`, `HistoryNode* historyTail = nullptr;` inside `AppState`.
- **Operations:**
  - `appendHistory(s, c)`: Allocates `new HistoryNode()`, populates denormalized snapshot fields (`foodName`, `providerName`, `ngoName`, `reference`), sets `node->next = nullptr`, links via `if (s.historyTail) s.historyTail->next = node; else s.historyHead = node; s.historyTail = node;`.
  - `freeHistory(s)`: Traverses from `historyHead` deleting every node (`delete node`) before clearing pointers on shutdown (`main.cpp:1756`) or DB reload (`dbLoadAll`).
  - Forward Traversal: Walked in `/api/v1/stats`, `/api/v1/dashboard`, `/api/v1/history`, and `/api/v1/analytics`.

### C. Actual Complexity Analysis (`HistoryNode` Linked List)
| Operation | Time Complexity | Why (Actual Code Behavior) |
|---|---|---|
| **Insertion (Chronological Append)** | $O(1)$ (plus $O(1)$ avg name lookups) | Direct append at `historyTail`; looks up donation/request/users in `unordered_map`s first. |
| **Traversal (`/history`, `/stats`, `/analytics`)** | $O(H)$ | Linear pointer chase `for (n = s.historyHead; n; n = n->next)` across all $H$ completed records. (`/history` stores matches in a temporary vector and loops backwards so UI shows newest-first.) |
| **Lookup by Reference (`GET /history?ref=COL-...`)** | $O(H)$ | Walks the linked list comparing `n->reference != ref` sequentially (not via `s.collections` hash map). |
| **Memory Deallocation (`freeHistory`)** | $O(H)$ | Walks every node calling `delete`. |

### D. Actual Usage Trace (`completeCollection` -> `/api/v1/history`)
1. Provider clicks "Complete handover" for `COL-000003` (`10` portions).
2. `completeCollection` commits `"completed"` to SQLite, then calls `appendHistory(gState, nc)`.
3. `appendHistory` creates `HistoryNode` at heap address, attaches it to `historyTail->next`, advances `historyTail`.
4. When NGO visits `/app/history`, `GET /api/v1/history` walks `historyHead` -> ... -> `historyTail`, matches `n->ngoId == me->id`, reverses matched order so the newly completed `COL-000003` appears at the top, and returns JSON.

---

## Part 5: Feature-by-Feature & Application Workflow Audit

## 1. Feature-by-Feature Audit Matrix

| # | Feature | User Action & Page/Component | Frontend Handler & API Call | Backend Handler & ADS / SQLite | Result & UI Update | Status |
|---|---|---|---|---|---|---|
| 1 | **Public Landing & Live Stats** | View landing showcase, interactive role preview, 4-stage timeline (`Landing.jsx`) | `useEffect` -> `api.get('/stats')` -> `GET /api/v1/stats` | `main.cpp:708`; walks `historyHead`, counts `users` & requestable `donations` | Animated `CountUp` community numbers + interactive preview | **Working** |
| 2 | **Account Registration** | 2-step sign up (`Provider` w/ 11 types or `NGO`) (`Register.jsx`, `AuthContext.jsx`) | `register()` -> `POST /api/v1/auth/register` | `registerUser()` (`mealconnect.cpp:104`), `dbInsertUser()`, `startSession()`; inserts into `users` & `emailToId` hash maps + `sessions` SQLite table | `HttpOnly` cookie set, redirects to `/app/overview` | **Working** |
| 3 | **Login / Session Resume / Logout** | Sign in, page reload session check, sign out (`Login.jsx`, `AuthContext.jsx`) | `login()`, `refresh()` (`GET /auth/me`), `logout()` (`POST /auth/logout`) | `authenticateUser()` (Argon2id verify), `dbSessionUser()`, `dbDeleteSession()` | Hydrates workspace or redirects to `/` | **Working** |
| 4 | **Role-Aware Overview Dashboards** | Summary KPIs, urgent queue/picks, 6-week `MiniBars`, recent feed (`provider/Overview.jsx`, `ngo/Overview.jsx`) | `load()` -> `api.get('/dashboard')` | `main.cpp:1098`; `refreshExpirations`, `donationsByDeadline` (Min-Heap), `providerPriorityOrder` (PQ), `providerFifoOrder` (FIFO), `historyHead` walk | Displays live metrics, hero banner, empty states or cards | **Working** |
| 5 | **Food Donation Creation + Photo** | Create listing w/ category presets, portion presets, time window chips, drag-and-drop JPG/PNG/WebP (`provider/Donate.jsx`) | `onSubmit()` -> `api.postForm('/donations', FormData)` -> `POST /api/v1/donations` | `saveUpload()` (magic-byte check -> `/uploads/*`), `createDonation()` (`mealconnect.cpp:299`) -> `dbInsertDonation()`, `s.donations` map, `expiryHeap.push()` | Modal displays `DON-` reference; triggers `mc:refresh` | **Working** |
| 6 | **Provider Donation List, Search & Cancel** | Search by name/`DON-` ref, filter status chips, view portion mix bar, cancel listing (`provider/Donations.jsx`) | `load()` -> `GET /donations?q=...`, `confirmCancel()` -> `POST /donations/:id/cancel` | `main.cpp:551` (`parseReference` O(1) hash lookup for `DON-`, linear scan for food name); `cancelDonation()` (`BEGIN IMMEDIATE` DB + map update) | Animated card list update + toast feedback | **Working** |
| 7 | **NGO Food Marketplace Discovery** | Search dishes/providers, filter by category/diet/min portions/deadline window, sort (`ngo/Discover.jsx`, `FoodCard.jsx`) | `useEffect` -> `GET /marketplace?...` | `main.cpp:645`; `donationsByDeadline` (Min-Heap when `sort=expiring`) + `marketplaceMatches` | Grid of `FoodCard` tiles w/ live countdown badges | **Working** |
| 8 | **Food Details & NGO Request Submission** | View full listing specs, pick qty presets + urgency (`normal`/`high`/`critical`) + reason (`ngo/FoodDetails.jsx`) | `GET /donations/:id`, `submitRequest()` -> `POST /requests` | `createRequest()` (`mealconnect.cpp:406`) checks duplicate active NGO asks, inserts SQLite + `s.requests` hash map | Success panel shows `REQ-` reference | **Working** |
| 9 | **Provider Priority Request Triage** | Review `#1` top-priority spotlight card, inspect queue ranks, accept (full/partial) or decline (`provider/Requests.jsx`) | `GET /requests`, `submitAccept()` -> `POST /requests/:id/accept`, `submitDecline()` -> `POST /requests/:id/reject` | `providerPriorityOrder()` (PQ comparator: `critical > high > normal`, then `createdAt`), `acceptRequest()` creates `Collection` + enqueues FIFO `collectionQueues[providerId]` | `AnimatedCheck` confirm; request moves to accepted & collection queued | **Working** |
| 10 | **NGO Request Tracking & Cancel** | View 4-step request lifecycle rail & cancel pending request (`ngo/Requests.jsx`) | `GET /requests`, `confirmCancel()` -> `POST /requests/:id/cancel` | `cancelRequestByNgo()` (`mealconnect.cpp:552`) updates DB + `s.requests` | Timeline updates to `"Withdrawn by you"` | **Working** |
| 11 | **Collection Queue & Handover** | Provider processes `#1` FIFO pickup via 3-step safety checklist or cancels (`provider/Collections.jsx`); NGO views pickup contact/maps (`ngo/Collections.jsx`) | `GET /collections`, `POST /collections/:id/complete`, `POST /collections/:id/cancel` | `providerFifoOrder()`, `completeCollection()` enforces `fifo.front() == id`, appends `HistoryNode`, pops queue; `cancelCollection()` restores `availableQty` | Optimistic handover checkmark; moves to recent handovers | **Working** |
| 12 | **Expiry Watch Monitoring** | 3-column shelf-life monitor (`<1h`, `<3h`, `Later`) + `Recently expired` audit (`provider/Expiry.jsx`) | `load()` -> `GET /expiry` | `main.cpp:1330`; `refreshExpirations` + `donationsByDeadline` (Min-Heap bucketed) | Urgent beacon for `<1h` listings | **Working** |
| 13 | **Distribution History & CSV Export** | Filter completed handovers by date & `COL-` ref, export CSV (`ngo/History.jsx`) | `load()` -> `GET /history?from=&to=&ref=`, `exportCsv()` (client Blob) | `main.cpp:1372`; traverses `gState.historyHead` singly linked list, reverses newest-first | Grouped monthly list + downloaded CSV file | **Working** |
| 14 | **Impact Analytics & SVG Charts** | Total rescue/received count, 4 KPIs, 8-week bars, category donut (`shared/Impact.jsx`, `charts.jsx`) | `GET /analytics` & `GET /history` | `main.cpp:1408, 1372`; aggregates `donations`/`requests` maps + `historyHead` linked list | Interactive `WeeklyBars` & `CategoryRing` | **Working** |
| 15 | **Topbar Activity Popover & Badge Counts** | View 15 recent events (`AppShell.jsx`) | `GET /activity`, `GET /dashboard` on `mc:refresh` | `main.cpp:1530`; collects pending/completed/cancelled/expired events sorted desc | Badge count on sidebar + popover feed | **Working** |
| 16 | **Account Profile & Password Settings** | Edit org profile/provider type (`PUT /account`), update password (`POST /account/change-password`) (`shared/Settings.jsx`) | `saveProfile()`, `changePassword()` | `updateUserProfile()`, `changePassword()` (Argon2id verify + rehash) | `"Saved"` / `"Updated"` animated check + toast | **Working** |
| 17 | **Edit Listing UI (`PUT /donations/:id`)** | Edit food title, qty, or deadline after publishing | *(Not called by any frontend component)* | Backend handler exists (`main.cpp:604`) & `updateDonation()` works | **No frontend Edit Listing form/modal exists** | **Backend Only / Missing UI** |
| 18 | **Dedicated ADS Visualizer Page** | Visual page inspecting raw Heap / Hash / PQ / FIFO / Linked List states | *(Not present)* | No `/api/v1/ads-debug` route; frontend stays workflow-focused | ADS operate under the hood in real endpoints | **Not Implemented** |
| 19 | **1-Click "Accept Next Priority" Button** | Auto-accept top PQ request | *(Not called by frontend; `provider/Requests.jsx` uses explicit modal accept per card)* | `POST /api/v1/requests/accept-next` (`main.cpp:924`) | Unused by React UI | **Backend Only** |

---

## 2. End-to-End Application Workflows

### Workflow 1: Food Donation Creation
1. **Donor Action:** Provider fills out `Donate.jsx` (category, food name, portions, prep/deadline timestamps, storage, dietary, pickup address, optional photo).
2. **Frontend Validation:** `validate()` checks name length, positive portions, `deadlineAt > prepAt`, `deadlineAt > now`, address length >= 5, and image type/size (`<= 5 MB`).
3. **API Call:** `api.postForm('/donations', body)` sends multipart `FormData` with `X-Requested-With: MealConnect` cookie auth to `POST /api/v1/donations`.
4. **Backend Processing (`main.cpp:587-628`):** Authenticates provider (`requireAuth`), checks/saves upload via magic bytes (`saveUpload`), builds `Donation` struct, calls `createDonation(gState, d, err)`.
5. **ADS & Database Operations (`mealconnect.cpp:299-315`):** `refreshExpirations(gState)` runs first -> `dbInsertDonation` writes row to SQLite returning `id` -> inserts into `s.donations[id]` hash map -> pushes `{deadlineAt, id}` into `s.expiryHeap` Min-Heap.
6. **Response & UI Update:** Returns HTTP `201` with serialized `donation` + `DON-xxxxxx` reference. `Donate.jsx` displays success modal (`<SuccessArt />` + `<AnimatedCheck />`), shows toast, and fires `mc:refresh`.

### Workflow 2: NGO Request Creation & Priority Retrieval
1. **NGO Action:** On `ngo/FoodDetails.jsx`, NGO selects `quantity`, urgency (`normal`/`high`/`critical`), optional/required `urgencyReason`, `collectionPref`, `notes`.
2. **Frontend Validation & Request:** Checks `1 <= quantity <= availableQty`, requires `urgencyReason.length >= 4` for `high`/`critical`, posts JSON to `POST /api/v1/requests`.
3. **Backend Processing (`mealconnect.cpp:406-447`):** `createRequest` verifies NGO role, refreshes expirations, checks donation exists (`s.donations.find`) and `donationRequestable(d)`, rejects duplicate active asks from same NGO, writes `requests` row to SQLite (`status="pending"`), and inserts into `s.requests[id]` hash map.
4. **Provider Priority Retrieval:** Provider opens `/app/requests` -> calls `GET /api/v1/requests` -> backend invokes `providerPriorityOrder(gState, me->id)` (`mealconnect.cpp:449-463`), pushing all pending requests into `priority_queue<Request, vector<Request>, RequestCmp>` (`critical > high > normal`, then `createdAt`, then `id`) and returning sorted IDs with `priorityRank = 1..N`.

### Workflow 3: Food Expiry Management (Min-Heap)
1. **Donation Creation:** `s.expiryHeap.push({d.deadlineAt, d.id})`.
2. **Trigger (`refreshExpirations`):** Automatically invoked at the start of `createDonation`, `updateDonation`, `cancelDonation`, `createRequest`, `acceptRequest`, `completeCollection`, `/marketplace`, `/expiry`, `/dashboard`, `/history`, `/analytics`, `/activity`, `/stats`.
3. **Earliest-Expiry Selection (`mealconnect.cpp:256-267`):** Loops while `!expiryHeap.empty() && expiryHeap.top().deadline < now`. Pops root, skips stale heap items (`d.status != "active" || d.deadlineAt != top.deadline`), and calls `applyExpiry(s, d)` which atomically converts remaining `availableQty` + any pending `Collections` / `Requests` into `"expired"` inside SQLite `BEGIN IMMEDIATE` before updating memory.
4. **UI View (`provider/Expiry.jsx`):** `GET /api/v1/expiry` calls `donationsByDeadline(s)` (`expiryHeap` sorted order) and partitions active listings into `within1` (`<= 3600s`), `within3` (`<= 10800s`), `later` (`> 10800s`), plus up to `20` expired listings.

### Workflow 4: Collection & Distribution Queue (FIFO)
1. **Acceptance -> Enqueue:** Provider accepts request (`POST /api/v1/requests/:id/accept`) -> `acceptRequest` deducts `availableQty`, adds `reservedQty`, inserts `Collection` (`status="pending"`) in SQLite & `s.collections`, and pushes `nc.id` into `s.collectionQueues[providerId]`.
2. **Queue Retrieval:** `provider/Collections.jsx` fetches `GET /api/v1/collections`; backend runs `providerFifoOrder(gState, me->id)` cleaning dead/cancelled/expired IDs and assigning `position = 1..k` and `isNext = (pos == 1)`.
3. **Completion & Dequeue:** Provider checks all 3 safety items on `#1` collection (`Complete handover` button disabled on `#2+` in UI) -> `POST /api/v1/collections/:id/complete` -> `completeCollection` verifies `fifo.front() == c.id`, commits `"completed"` across `donations`, `requests`, `collections` in SQLite, calls `appendHistory`, and pops `collectionQueues[providerId]`.

### Workflow 5: Distribution History (Singly Linked List)
1. **Append:** Inside `completeCollection`, `appendHistory(gState, nc)` allocates a `HistoryNode`, resolves names from hash maps, and appends to `historyTail` in $O(1)$ (`dbLoadAll` rebuilds the same linked list sorted by `completed_at ASC, id ASC` on startup).
2. **Traversal & Display:** NGO opens `ngo/History.jsx` (or either role opens `shared/Impact.jsx` / `Overview.jsx`), calling `GET /api/v1/history`. Backend iterates `for (n = gState.historyHead; n; n = n->next)` matching user ID, optional `from`/`to` timestamps, and `ref`, reverses for newest-first order, and returns `{ history, totals }`. Frontend groups rows by month and supports CSV export.

### Workflow 6: Search & Retrieval
- **Provider Donations Search (`provider/Donations.jsx` -> `GET /donations?q=...`):**
  - If `q` starts with `"DON-"` (`main.cpp:560`), parses numeric ID via `parseReference` and executes an **$O(1)$ hash map lookup** (`gState.donations.find(id)`).
  - Otherwise scans provider's donations checking case-insensitive substring match against `d.foodName` ($O(N)$). Status chip tabs (`Available`, `Expiring`, `Reserved`, etc.) filter client-side in `Donations.jsx`.
- **Request Reference Lookup (`GET /requests?ref=REQ-...`):** Backend supports `parseReference("REQ-", ref)` O(1) hash lookup (`main.cpp:781`), though neither `provider/Requests.jsx` nor `ngo/Requests.jsx` exposes a search box wired to `?ref=`.
- **History Reference Filter (`ngo/History.jsx` -> `GET /history?ref=COL-...`):** Searches by walking the `historyHead` singly linked list comparing `n->reference != ref` ($O(H)$ linear walk) rather than hashing.
- **NGO Marketplace Search (`ngo/Discover.jsx` -> `GET /marketplace`):** Backend walks `donationsByDeadline` (Min-Heap) or hash map values and filters linearly on `category`, `dietary`, `minQty`, `deadlineBefore`, and `foodName + providerName` substring (`q`).

---

## Part 6: Complete API & SQLite Database Reference

## 1. HTTP API Endpoint Audit Table

All `/api/v1/*` mutations (`POST`, `PUT`) require `X-Requested-With: MealConnect` (checked in `main.cpp:1696`, returning `403` otherwise) and a valid `mc_session` HttpOnly cookie (except `auth/register`, `auth/login`, `auth/logout`). Verified against `backend/main.cpp` and `frontend/src/**/*.jsx`.

| # | Method & Endpoint | Auth / Role | Purpose | Frontend Caller | Backend Line (`main.cpp`) | Database & ADS Operations |
|---|---|---|---|---|---|---|
| 1 | `POST /api/v1/auth/register` | Public | Create Provider/NGO account | `AuthContext.jsx` (`Register.jsx`) | `431` | Argon2id hash, `dbInsertUser`, `dbCreateSession`; inserts `users` + `emailToId` maps |
| 2 | `POST /api/v1/auth/login` | Public | Authenticate & issue session cookie | `AuthContext.jsx` (`Login.jsx`) | `456` | `dbPurgeExpiredSessions`, `emailToId` lookup, Argon2id verify, `dbCreateSession` |
| 3 | `POST /api/v1/auth/logout` | Public | Destroy session cookie | `AuthContext.jsx` (`AppShell`, `Settings`) | `472` | `dbDeleteSession`, clears `mc_session` cookie |
| 4 | `GET /api/v1/auth/me` | Optional | Return current user or `null` | `AuthContext.jsx` (`useEffect`) | `481` | `dbSessionUser`, `users` map lookup |
| 5 | `GET /api/v1/account` | Any auth | Return profile JSON | *Unused by frontend* | `495` | `users` map lookup |
| 6 | `PUT /api/v1/account` | Any auth | Update org profile details | `shared/Settings.jsx` | `502` | `dbUpdateUser`; updates `users` & `emailToId` maps |
| 7 | `POST /api/v1/account/change-password` | Any auth | Verify old & set new Argon2id pw | `shared/Settings.jsx` | `525` | `dbUpdateUser`; updates `users` map |
| 8 | `GET /api/v1/donations` | Provider | List/search provider's donations | `provider/Donations.jsx` | `551` | `refreshExpirations`; `DON-` O(1) hash lookup or name scan |
| 9 | `POST /api/v1/donations` | Provider | Publish donation (`multipart/form-data`) | `provider/Donate.jsx` | `587` | `saveUpload` (`/uploads/*`), `dbInsertDonation`, `donations` map + `expiryHeap.push()` |
| 10 | `GET /api/v1/donations/:id` | Any auth | Fetch single donation detail | `ngo/FoodDetails.jsx` | `632` | `refreshExpirations`, `donations.find(id)` hash lookup |
| 11 | `PUT /api/v1/donations/:id` | Provider | Edit active donation fields/deadline | *Unused by frontend* | `645` | `dbUpdateDonation`, `donations` update + `expiryHeap.push()` if deadline moved |
| 12 | `POST /api/v1/donations/:id/cancel` | Provider | Cancel active unreserved donation | `provider/Donations.jsx` | `677` | `BEGIN IMMEDIATE` `dbUpdateDonation` + `dbUpdateRequest` (`pending`->`cancelled`) |
| 13 | `GET /api/v1/marketplace` | Any auth | Filtered/sorted active listings | `ngo/Discover.jsx` | `689` | `refreshExpirations`; Min-Heap order (`expiring`) or sort (`recent`/`portions`), max 100 |
| 14 | `GET /api/v1/marketplace/recommended` | Any auth | Top 8 matching earliest-expiring | *Unused by frontend* (`ngo/Overview` uses `/dashboard`) | `723` | `donationsByDeadline` (Min-Heap) |
| 15 | `GET /api/v1/stats` | Public | Landing page aggregate counts | `Landing.jsx` | `744` | `refreshExpirations`, walks `historyHead`, scans `users` & `donations` |
| 16 | `GET /api/v1/health` | Public | Server liveness & Unix time | Manual / health checks | `769` | None |
| 17 | `POST /api/v1/requests` | NGO | Submit food request w/ urgency | `ngo/FoodDetails.jsx` | `781` | `dbInsertRequest`, inserts into `requests` map after dup & qty check |
| 18 | `GET /api/v1/requests` | Any auth | List incoming (PQ) or outgoing reqs | `provider/Requests.jsx`, `ngo/Requests.jsx` | `805` | Provider: `providerPriorityOrder` (PQ); `?ref=REQ-` O(1) hash lookup |
| 19 | `GET /api/v1/requests/:id` | Any auth | Single request details | *Unused by frontend* | `870` | `requests.find(id)` |
| 20 | `POST /api/v1/requests/:id/accept` | Provider | Accept full/partial qty -> create collection | `provider/Requests.jsx` | `889` | `BEGIN IMMEDIATE` (`dbUpdateDonation`, `dbUpdateRequest`, `dbInsertCollection`), pushes `collectionQueues[providerId]` |
| 21 | `POST /api/v1/requests/:id/reject` | Provider | Decline pending request w/ reason | `provider/Requests.jsx` | `914` | `dbUpdateRequest`, updates `requests` map |
| 22 | `POST /api/v1/requests/:id/cancel` | NGO | Withdraw own pending request | `ngo/Requests.jsx` | `929` | `dbUpdateRequest`, updates `requests` map |
| 23 | `POST /api/v1/requests/accept-next` | Provider | Auto-accept top priority request | *Unused by frontend* | `943` | `acceptNextPriority()` (PQ), calls `acceptRequest` |
| 24 | `GET /api/v1/collections` | Any auth | Provider FIFO queue or NGO pickups | `provider/Collections.jsx`, `ngo/Collections.jsx` | `967` | Provider: `providerFifoOrder` (FIFO); NGO: sorted by `deadlineAt` |
| 25 | `GET /api/v1/collections/:id` | Any auth | Single collection details | *Unused by frontend* | `1027` | `collections.find(id)` |
| 26 | `POST /api/v1/collections/process-next` | Provider | Peek front of FIFO queue | *Unused by frontend* | `1048` | `providerFifoOrder` |
| 27 | `POST /api/v1/collections/:id/complete` | Provider | Record handover (`#1` FIFO only) | `provider/Collections.jsx` | `1066` | `BEGIN IMMEDIATE` (donation/request/collection update), `appendHistory` (linked list), `q.pop()` |
| 28 | `POST /api/v1/collections/:id/cancel` | Provider | Cancel pending handover | `provider/Collections.jsx` | `1085` | `BEGIN IMMEDIATE` (returns `qty` to `availableQty`), marks collection & request `cancelled` |
| 29 | `GET /api/v1/dashboard` | Any auth | Role dashboard stats & panels | `AppShell.jsx`, `provider/Overview.jsx`, `ngo/Overview.jsx` | `1108` | Combines Min-Heap, PQ, FIFO queue, `requests` scan, & `historyHead` walk |
| 30 | `GET /api/v1/expiry` | Provider | `within1`, `within3`, `later`, `expired` | `provider/Expiry.jsx` | `1284` | `donationsByDeadline` (Min-Heap) + expired scan |
| 31 | `GET /api/v1/history` | Any auth | Filtered completed distribution log | `ngo/History.jsx`, `shared/Impact.jsx` | `1322` | Walks `historyHead` singly linked list, reverses newest-first |
| 32 | `GET /api/v1/analytics` | Any auth | Totals, category split, 8-week trend | `shared/Impact.jsx` | `1358` | Aggregates `donations`/`requests` maps + `historyHead` walk |
| 33 | `GET /api/v1/activity` | Any auth | Top 15 chronological notifications | `AppShell.jsx` (notification bell) | `1444` | Collects events from `requests`, `collections`, `donations`, sorts desc |

**Frontend-Backend Integrity Check:** Every interactive page, KPI counter, SVG chart (`WeeklyBars`, `MiniBars`, `CategoryRing`), badge count, activity feed, and landing counter in the React frontend calls live `/api/v1/*` endpoints. There are **zero** hardcoded/mock API responses or fake charts in the authenticated app (the only static preview example data is the intentionally labeled interactive marketing showcase inside `Landing.jsx`'s `#preview` section).

---

## 2. SQLite Database Schema & Persistence Audit

- **Database Path:** `backend/data/mealconnect.db` (configured with `PRAGMA foreign_keys = ON;`, `PRAGMA journal_mode = WAL;`, `busy_timeout = 4000`).
- **Initialization:** `dbInit()` in `backend/database.cpp:39-105`.

### Table Breakdown
1. **`users`** (`database.cpp:41-52`):
   - `id INTEGER PRIMARY KEY AUTOINCREMENT`
   - `role TEXT NOT NULL CHECK (role IN ('provider','ngo'))`
   - `org_name`, `provider_type` (`DEFAULT ''`), `contact_person`, `email TEXT NOT NULL UNIQUE`, `phone`, `address`, `password_hash` (Argon2id), `created_at INTEGER NOT NULL`
   - Accessed by: `dbInsertUser`, `dbUpdateUser`, `dbLoadAll`.

2. **`sessions`** (`database.cpp:53-57`):
   - `token TEXT PRIMARY KEY` (64-char hex token)
   - `user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE`
   - `expires_at INTEGER NOT NULL`
   - Accessed **only** in SQLite (`dbCreateSession`, `dbSessionUser`, `dbDeleteSession`, `dbPurgeExpiredSessions`) — intentionally **not** mirrored in `AppState` RAM.

3. **`donations`** (`database.cpp:58-79`):
   - `id INTEGER PRIMARY KEY AUTOINCREMENT`
   - `provider_id INTEGER NOT NULL REFERENCES users(id)` (`idx_donations_provider`)
   - `food_name`, `category`, qty partition columns (`total_qty`, `available_qty`, `reserved_qty`, `completed_qty`, `expired_qty`, `cancelled_qty`), `prep_at`, `deadline_at`, `pickup_address`, `image_path`, `description`, `storage`, `dietary`, `allergens`, `pickup_notes`, `status DEFAULT 'active'`, `created_at`.

4. **`requests`** (`database.cpp:80-94`):
   - `id INTEGER PRIMARY KEY AUTOINCREMENT`
   - `ngo_id INTEGER NOT NULL REFERENCES users(id)` (`idx_requests_ngo`)
   - `donation_id INTEGER NOT NULL REFERENCES donations(id)` (`idx_requests_donation`)
   - `requested_qty`, `accepted_qty DEFAULT 0`, `urgency`, `urgency_reason`, `collection_pref`, `notes`, `status DEFAULT 'pending'`, `rejection_reason`, `created_at`, `updated_at`.

5. **`collections`** (`database.cpp:95-105`):
   - `id INTEGER PRIMARY KEY AUTOINCREMENT`
   - `request_id INTEGER NOT NULL UNIQUE REFERENCES requests(id)` (enforces 1:1 request-to-collection uniqueness)
   - `donation_id INTEGER NOT NULL REFERENCES donations(id)`
   - `provider_id INTEGER NOT NULL REFERENCES users(id)` (`idx_collections_provider`)
   - `qty`, `status DEFAULT 'pending'`, `cancel_reason`, `created_at`, `updated_at`, `completed_at DEFAULT 0`.

### Entity Relationships
- `users (1) ---> (N) sessions` (`ON DELETE CASCADE`)
- `users (1) ---> (N) donations` (via `provider_id`)
- `users (1) ---> (N) requests` (via `ngo_id`)
- `donations (1) ---> (N) requests` (via `donation_id`)
- `requests (1) <---> (0..1) collections` (`UNIQUE` `request_id`)
- `donations (1) ---> (N) collections` & `users (1) ---> (N) collections` (`provider_id`)

### In-Memory ADS vs. SQLite Consistency Model
- **Write-Through Transactional Guarantee:** Mutations always execute SQLite writes (wrapped in `BEGIN IMMEDIATE` / `COMMIT` for multi-table operations like `acceptRequest`, `completeCollection`, `cancelCollection`, `cancelDonation`, `applyExpiry`) **first**. If SQLite fails or rolls back, in-memory `AppState` containers are untouched, preventing drift.
- **No Dedicated `history` SQLite Table:** Completed history exists cleanly as `collections WHERE status = 'completed'`; `dbLoadAll` reconstructs the `HistoryNode*` singly linked list from those rows sorted by `completed_at ASC, id ASC`.
- **Current Live DB Snapshot (Verified Read-Only via `sqlite3`):** `5` users (`2` providers, `3` NGOs), `1` active session, `3` donations (`1` completed `35/35`, `1` expired `0/25`, `1` expired `10/20` completed + `10` expired), `3` requests (all `completed`), `3` collections (all `completed`, summing to `45` delivered portions).

---

## Part 7: Technology Stack, Dependencies & Execution Guide

## 1. Verified Technology & Library Table

| Technology / Library | Exact Verified Version | Purpose | Where Used |
|---|---|---|---|
| **C++ Language Standard** | C++17 (`-std=c++17`) | Core backend logic & ADS implementation | `backend/*.h`, `backend/*.cpp` |
| **C++ Compiler** | `g++.exe` `16.2.0` (Rev3, MSYS2 64-bit) | Compiles C++17 source to native Windows `.exe` | `backend/mealconnect.exe` |
| **cpp-httplib** | `0.18.3` (`third_party/httplib.h`) | Embedded HTTP/1.1 server & multipart upload parsing | `backend/main.cpp` |
| **nlohmann/json** | `3.11.3` (`third_party/json.hpp`) | JSON request parsing & API response serialization | `backend/main.cpp` |
| **SQLite (`sqlite3`)** | `3.53.4` (`-lsqlite3`) | Relational database (`WAL` + foreign keys) | `backend/database.cpp`, `backend/data/mealconnect.db` |
| **libsodium** | System library (`-lsodium`) | Argon2id password hashing + CSPRNG tokens/filenames | `backend/mealconnect.cpp`, `backend/main.cpp` |
| **Winsock2** | Windows SDK (`-lws2_32`) | Required Windows socket linking for `cpp-httplib` | Link flag `-lws2_32` (`_WIN32_WINNT=0x0A00`) |
| **React & React DOM** | `18.3.1` | Component UI rendering in browser | `frontend/src/**/*.jsx` |
| **React Router DOM** | `6.30.6` | Client-side routing & role/auth guards | `frontend/src/App.jsx`, pages |
| **Motion (`motion/react`)** | `12.43.0` | Spring animations, `AnimatePresence`, shared-layout `layoutId` pills | `Motion.jsx`, `ui.jsx`, `ToastContext.jsx`, app pages |
| **GSAP (`gsap` + `ScrollTrigger`)** | `3.15.1` | Dynamically imported timeline/scroll choreography strictly on landing page | `frontend/src/pages/Landing.jsx` |
| **Lucide React** | `0.469.0` | Vector UI icons across workspace, forms & badges | Components & pages |
| **Vite + React Plugin** | `vite 6.4.6`, `@vitejs/plugin-react 4.3.4` | Fast HMR dev server (`/api` & `/uploads` proxy) and Rollup production bundler | `frontend/vite.config.js`, `package.json` |
| **CSS Approach** | Vanilla modular CSS + custom properties | Alabaster/White surface hierarchy, responsive grid, keyframe states | `frontend/src/styles/*.css` |

---

## 2. Platform & System Requirements

- **Operating System:** Windows 10/11 (backend uses `-D_WIN32_WINNT=0x0A00` and links `-lws2_32`).
- **Required Toolchain:**
  - MSYS2 / MinGW-w64 `g++` with C++17 support and `sqlite3` + `libsodium` dev headers/libraries (`mingw-w64-ucrt-x86_64-gcc`, `sqlite3`, `libsodium`).
  - Node.js & npm (for `frontend` installation, Vite dev server, and `vite build`).
- **Configuration Files:**
  - `frontend/vite.config.js`: Sets `host: true`, `port: 5173`, and proxies `/api` + `/uploads` to `http://127.0.0.1:8080`.
  - No `.env` files are used; backend port `8080`, DB path `data/mealconnect.db`, and upload dir `uploads/` are configured directly in `backend/main.cpp`.

---

## 3. Exact Build & Run Commands

### Step 1: Compile Backend (from `backend/` directory)
```powershell
cd backend
g++ -O2 -std=c++17 -D_WIN32_WINNT=0x0A00 -Ithird_party main.cpp mealconnect.cpp database.cpp -o mealconnect.exe -lsqlite3 -lsodium -lws2_32
```

### Step 2: Install & Build Frontend (from `frontend/` directory)
```powershell
cd frontend
npm install
npm run build
```
*(Building creates `frontend/dist/`, which allows `mealconnect.exe` to optionally serve the full app on `http://localhost:8080` even without running Vite dev server.)*

### Step 3: Run Backend Server (Important: run inside `backend/`)
Because `backend/main.cpp` resolves `data/mealconnect.db`, `uploads/`, and `../frontend/dist/index.html` using **relative paths from the current working directory**, `mealconnect.exe` **must** be started while inside `backend/`:
```powershell
cd backend
.\mealconnect.exe
```
Expected console banner:
- `http://localhost:8080/api/v1/health`
- `Database: backend/data/mealconnect.db`
- `Uploads : backend/uploads/`

### Step 4: Run Frontend Dev Server (Optional for live HMR development)
In a second terminal:
```powershell
cd frontend
npm run dev
```
Open **`http://localhost:5173`** (Vite dev proxy) or **`http://localhost:8080`** (when `frontend/dist/` is built).

---

## Part 8: Build Verification, Live Testing & Code Quality Audit

## 1. Observed Build & Verification Tests

*Strict Verification Note: Only tests actually executed in this audit session are marked Passed below. Interactive multi-user write flows requiring authenticated session mutations are documented from inspection + database evidence (`3` completed collections persisted in `mealconnect.db`), and marked **Unverified live (not executed to preserve existing DB)** where a fresh isolated mutation test was not run.*

| Test Case | Command / Input | Expected Result | Observed Result | Status |
|---|---|---|---|---|
| **Frontend Prod Build** | `cd frontend; npm run build` | Clean Vite Rollup build + isolated `gsap` chunks | `2018` modules transformed (`index.html`, `index-D_RwEhkY.css` `106.52 kB`, `gsap` `71.28 kB`, `ScrollTrigger` `44.09 kB`, `index` `574.65 kB`) | **Passed** |
| **Static ESM / Icon / JSX Audit** | Node AST/regex check across all 31 `.js`/`.jsx` files | 0 missing exports, 0 missing icons, 0 undeclared JSX tags | `31` files checked -> `0` local/external export errors, `0` undeclared components | **Passed** |
| **Live Dev Module Integrity** | Fetch all `37` `.js`/`.jsx`/`.css` files from `http://localhost:5173` | HTTP `200` on every asset, 0 stale hooks | `37` checked, `0` failures | **Passed** |
| **API Health Check** | `GET http://127.0.0.1:8080/api/v1/health` | `200` JSON w/ `ok: true` & Unix time | `200` `{"ok":true,"service":"MealConnect","time":1798222782}` | **Passed** |
| **Public Landing Stats** | `GET http://127.0.0.1:8080/api/v1/stats` & `:5173/api/v1/stats` | `200` JSON matching SQLite counts | `200` `activeListings:0, completedCollections:3, completedPortions:45, ngos:3, providers:2` | **Passed** |
| **Logged-Out Auth Check** | `GET http://127.0.0.1:8080/api/v1/auth/me` | `200 {"ok":true,"user":null}` | `200 {"ok":true,"user":null}` | **Passed** |
| **Auth Guard Rejection** | `GET :8080/api/v1/donations` & `/marketplace` (no cookie) | `401` JSON error | `401 {"error":"Please log in to continue.","ok":false}` | **Passed** |
| **CSRF Header Guard** | `POST :8080/api/v1/auth/login` without `X-Requested-With` | `403` Missing verification header | `403 {"error":"Missing request verification header.","ok":false}` | **Passed** |
| **Malformed JSON Handling** | `POST :8080/api/v1/auth/login` body `{bad` w/ header | `400` Bad Request JSON | `400 {"error":"The request could not be read.","ok":false}` | **Passed** |
| **Invalid Credentials** | `POST :8080/api/v1/auth/login` w/ unknown email | `401` Incorrect email or password | `401 {"error":"Incorrect email or password.","ok":false}` | **Passed** |
| **Missing Upload 404** | `GET :8080/uploads/missing.jpg` | `404 Not found` | `404 Not found` | **Passed** |
| **Production SPA Fallback** | `GET :8080/` | `200` serving `dist/index.html` | `200` HTML shell returned | **Passed** |
| **DB Startup Integrity (Read-Only)** | `sqlite3 -readonly backend/data/mealconnect.db` schema + counts | 5 tables intact (`users/sessions/donations/requests/collections`) | Schema & `5/1/3/3/3` rows verified | **Passed** |
| **Strict `-Wall -Wextra` C++ Compile** | `g++ -O2 -std=c++17 -Wall -Wextra -D_WIN32_WINNT=0x0A00 -Ibackend/third_party backend/main.cpp backend/mealconnect.cpp backend/database.cpp -o %TEMP%\mealconnect_audit_check.exe -lsqlite3 -lsodium -lws2_32` | Clean build with zero errors/warnings | `Compile exit: 0` cleanly compiled in temp path and removed afterward | **Passed** |
| **Live E2E Register/Donate/Request/Handover** | Full interactive mutation flow on live DB | Create & complete lifecycle end-to-end | *Not re-run mutatively to avoid altering user's DB; verified structurally + via persisted DB rows* | **Unverified Mutatively in Session** |

---

## 2. Code Quality & Technical Findings (Classified by Severity)

### High Severity
- **[H-1] Global Coarse Mutex Serializing Scrypt/Argon2id Auth (`backend/main.cpp:22, 434, 459, 530`):**
  - **Issue:** Every route acquires `lock_guard<mutex> lock(gMutex)` *before* calling Argon2id (`crypto_pwhash_str` / `crypto_pwhash_str_verify`) inside `registerUser`, `authenticateUser`, and `changePassword`. Password hashing intentionally takes tens of milliseconds on CPU, blocking **all** concurrent API routes (even `/stats`, `/marketplace`, `/dashboard`) during logins or signups.
  - **Fix:** Perform `hashPassword` / `verifyPassword` cleanly or release/defer lock until reading/writing `gState`.

### Medium Severity
- **[M-1] Request Priority Queue Is Rebuilt Per Request Rather Than Persistent (`backend/mealconnect.cpp:449-463, 567-592`):**
  - **Issue:** Unlike `expiryHeap` or `collectionQueues`, `AppState` holds no persistent priority queue for requests. `providerPriorityOrder()` and `acceptNextPriority()` iterate through the entire `s.requests` map ($O(R)$) on every call (`GET /requests`, `GET /dashboard`).
  - **Fix:** Maintain `unordered_map<int, priority_queue<Request, vector<Request>, RequestCmp>>` per provider or accept-with-lazy-deletion just like `expiryHeap`.
- **[M-2] Linear Scan in `donationsByDeadline()` Destroys $O(1)$ Peek Advantage (`backend/mealconnect.cpp:383-402`):**
  - **Issue:** `donationsByDeadline` pops **every** item in `expiryHeap` into a temporary vector (`O(H log H)`) and pushes surviving items back just to read sorted IDs on `/marketplace`, `/expiry`, and `/dashboard`.
  - **Fix:** Keep a sorted active set (`std::set<HeapItem>` supporting $O(1)$ min, $O(\log N)$ delete/update, and $O(N)$ sorted traversal without pop-and-reheapify).
- **[M-3] `collectionQueues` Leftovers Are Cleaned Lazily Only on `providerFifoOrder` (`backend/mealconnect.cpp:608-625`):**
  - **Issue:** Cancelling a collection mid-queue (`cancelCollection`) does not remove its ID from `collectionQueues[providerId]`. While `providerFifoOrder` prunes stale IDs when called, unused provider queues remain in memory until accessed again.
- **[M-4] Unlinked Backend Features Without Frontend UI (`backend/main.cpp:645, 723, 943, 1048`):**
  - **Issue:** `PUT /api/v1/donations/:id` (edit listing), `POST /api/v1/requests/accept-next`, `GET /api/v1/marketplace/recommended`, and `POST /api/v1/collections/process-next` are implemented in C++ but have zero UI callers in `frontend/src/`.
- **[M-5] Reference Formatter Unsigned Underflow Risk When `id >= 1,000,000` (`backend/mealconnect.cpp:17-19`):**
  - **Issue:** `donRef(int id)` computes `string(6 - to_string(id).size(), '0')`. If `id >= 1000000`, `6 - 7` underflows `size_t` and triggers `std::length_error` / crash.
  - **Fix:** Clamp padding length: `size_t pad = s.size() < 6 ? 6 - s.size() : 0;`.
- **[M-6] `sessionToken` Cookie Parser Substring Collision Risk (`backend/main.cpp:113-121`):**
  - **Issue:** Uses `cookies.find("mc_session=")`. A cookie named `other_mc_session=xyz` before `mc_session=...` would match prematurely, and trailing whitespace isn't trimmed.
  - **Fix:** Split cookies on `;`, trim whitespace, and check prefix match `== "mc_session="`.

### Low Severity
- **[L-1] Missing Automated Test Suite & Makefile (`project/`):**
  - **Issue:** No automated unit tests (Catch2/GoogleTest for C++ ADS invariants, Vitest/Playwright for React) or `Makefile`/`CMakeLists.txt` exist. Compilation relies on documenting the manual `g++` command.
- **[L-2] Duplicate Image Orphaning on Profile Updates / Deletion & Cancelled Listings:**
  - **Issue:** `backend/uploads/` cleans uploaded files only if `createDonation` fails right after upload; expired or cancelled donations retain their uploaded image files on disk indefinitely.
- **[L-3] Relative Working Directory Dependency (`backend/main.cpp:1674-1686`):**
  - **Issue:** Running `.\backend\mealconnect.exe` from the repository root creates a stray empty `data/` folder in the root rather than opening `backend/data/mealconnect.db`.
- **[L-4] Large Un-Split Main JS Bundle Warning (`frontend/dist/`):**
  - **Issue:** Vite reports `index-*.js` at `574.65 kB` (>500 kB Rollup threshold) because authenticated pages aren't `React.lazy()` code-split (`App.jsx` imports all 17 pages eagerly). (`gsap` IS cleanly split via dynamic `import()` in `Landing.jsx`.)

### Informational
- **[I-1] Session Storage Intentional Design:** Sessions live only in SQLite (`sessions` table), not in `AppState`, avoiding stale logout sync across restarts.
- **[I-2] NGO Collections vs Provider Collections Ordering:** Provider `/collections` uses FIFO order (`collectionQueues`); NGO `/collections` intentionally sorts pickups by earliest `deadlineAt` (`main.cpp:990-1003`) so drivers prioritize food expiring first.
- **[I-3] `sql` Injection Resistance:** 100% of user inputs in `database.cpp` bind via `sqlite3_bind_*` prepared statements (`?`), leaving zero SQL injection surface.

---

## Part 9: Academic Project Report

## 1. Project Introduction
**MealConnect** (*Surplus Food Redistribution Using Advanced Data Structures*) is a full-stack web application built to connect food donors—restaurants, bakeries, hotels, canteens, and community kitchens—with NGOs and shelters that serve meals to people in need. Unlike generic web CRUD applications that pass all logic straight to database queries, MealConnect models time-sensitive food distribution in C++17 using five classical **Advanced Data Structures** backed by SQLite durability.

## 2. Problem Statement
Perishable cooked and bakery food loses usability within hours. Manual phone/messaging coordination suffers from three failures:
1. **Missed Deadlines:** Food spoils before anyone realizes a batch is about to expire.
2. **Unfair Allocation:** Urgent shelters needing immediate dinner portions lose out if requests are reviewed randomly or solely by whoever calls last.
3. **Lost Accountability:** Handovers happen informally without clear tracking of reserved vs. uncollected vs. completed portions.

## 3. Proposed Solution
MealConnect pairs a calm, responsive React 18 interface with a multi-threaded C++17 API server (`cpp-httplib`). Every active food listing carries a strict Unix expiry timestamp, every NGO request declares an urgency level (`critical`, `high`, `normal`), every confirmed pickup enters a per-provider pickup queue, and every completed handover is permanently appended to an immutable chronological record.

## 4. Main Objectives
- Apply five core ADS structures (Hashing, Min-Heap, Priority Queue, FIFO Queue, Singly Linked List) to authentic domain problems.
- Persist every account, donation, request, and collection durably in SQLite using ACID transactions.
- Enforce role-based access control and Argon2id password security via `libsodium`.
- Present an accessible, responsive user interface showing live countdowns, priority order, and analytical breakdowns.

## 5. Target Users
- **Food Providers (`role = "provider"`):** Restaurants, bakeries, hotels, cafes, grocery stores, canteens, caterers, event organizers (`11` supported types in `mealconnect.cpp:25`). Publish surplus food, inspect prioritized requests, record handovers, and monitor expiry risk.
- **NGOs / Community Kitchens (`role = "ngo"`):** Browse nearby food sorted by nearest expiry, submit justified urgent requests, follow pickup addresses/contacts, and export distribution history CSVs.

## 6. Main Modules
1. **Authentication & Account Module (`main.cpp`, `Register.jsx`, `Login.jsx`, `Settings.jsx`):** Role onboarding, Argon2id hashing, `HttpOnly` cookie sessions (`mc_session`).
2. **Donation Publishing & Expiry Module (`Donate.jsx`, `Donations.jsx`, `Expiry.jsx`):** Multi-category food publishing, optional JPG/PNG/WebP uploads, portion partitioning, Min-Heap expiry tracking.
3. **Marketplace & Urgency Request Module (`Discover.jsx`, `FoodDetails.jsx`, `provider/Requests.jsx`, `ngo/Requests.jsx`):** Deadline-first feed, partial/full acceptance, PQ sorting.
4. **Collection Queue & Linked-List History Module (`provider/Collections.jsx`, `ngo/Collections.jsx`, `ngo/History.jsx`):** FIFO handover enforcement + `HistoryNode` chronological list.
5. **Analytics & Overview Module (`Overview.jsx`, `Impact.jsx`, `charts.jsx`):** Dashboard summaries, 8-week trend bars, category donut chart, activity feed.

## 7. Key Implemented Features
- Role-protected workspace routes (`App.jsx`).
- Automatic lazy & eager expiration across requests, collections, and donations inside atomic SQLite transactions (`refreshExpirations`).
- Partial request acceptance creating queued pickups without locking out remaining portions (`acceptRequest`).
- Safe handover cancellation returning reserved portions back into `availableQty` (`cancelCollection`).
- Client-side CSV history export and interactive SVG data charts.

## 8. Technology Stack
- **Backend:** C++17 (`g++ 16.2.0`), `cpp-httplib 0.18.3`, `nlohmann/json 3.11.3`, `sqlite3 3.53.4`, `libsodium`, Winsock2 (`ws2_32`).
- **Frontend:** React `18.3.1` (JSX/JS), React Router `6.30.6`, Motion `12.43.0`, GSAP `3.15.1` (landing page), Lucide icons `0.469.0`, Vite `6.4.6`.

## 9. System Architecture
A 3-tier architecture:
1. **Presentation Layer:** React SPA in browser (`src/pages`, `src/components`, `src/lib/api.js`).
2. **Application & ADS Layer:** `cpp-httplib` REST server (`main.cpp`) + `mealconnect.cpp` (`AppState` holding hash maps, Min-Heap, Priority Queue logic, FIFO queues, Singly Linked List) guarded by `gMutex`.
3. **Persistence Layer:** `database.cpp` executing prepared SQLite queries against `backend/data/mealconnect.db` in WAL mode.

## 10. Advanced Data Structures Used & Justification
1. **Hashing (`unordered_map`):** Fast $O(1)$ average lookup of users, emails, donations, requests, collections, and `DON-`/`REQ-` ID searches.
2. **Min-Heap (`priority_queue` + `HeapCmp`):** Keeps the earliest-expiring donation always on `.top()`, stopping expiry sweeps early (`top.deadline >= now`) and sorting marketplace discovery by freshness.
3. **Priority Queue (`RequestCmp`):** Evaluates NGO urgency (`critical > high > normal`), then earliest submission time, guaranteeing fair triage.
4. **Queue (`std::queue<int>` per provider):** Guarantees First-In, First-Out handover discipline for accepted collections so earlier pickups are completed before later ones.
5. **Singly Linked List (`HistoryNode* historyHead / historyTail`):** Supports $O(1)$ append of completed distribution records without array resizing, walked forward for monthly logs and analytics.

## 11. Database Design
Five relational tables with foreign keys (`PRAGMA foreign_keys = ON`):
- `users`: accounts and Argon2id hashes (`email` UNIQUE).
- `sessions`: cookie tokens cascading on user delete.
- `donations`: food metadata + 6 portion counters (`total = available + reserved + completed + expired + cancelled`).
- `requests`: NGO asks with `urgency` and status lifecycle.
- `collections`: unique `request_id` mapping accepted portion blocks to pickup completion (`completed_at`).

## 12. Core Algorithms & Complexity Summary
- **Lazy Expiry Sweep (`refreshExpirations`):** Pops expired roots in $O(k \log H)$ while ignoring stale edited/cancelled entries.
- **Urgency Ordering (`providerPriorityOrder`):** Builds priority heap of $P$ pending requests from $R$ total requests in $O(R + P \log P)$.
- **FIFO Queue Enforcement (`providerFifoOrder` + `completeCollection`):** Cleans stale queue elements in $O(Q_p)$ and enforces head-of-line completion.
- **History Append (`appendHistory`):** Direct $O(1)$ pointer attachment at `historyTail`.

## 13. Complete Execution Workflow (Lifecycle Summary)
`Register/Login` -> `Provider posts surplus (Min-Heap push + DB)` -> `NGO browses (Min-Heap deadline order)` -> `NGO requests w/ urgency` -> `Provider views PQ-sorted requests & accepts (Collection created + FIFO Enqueue)` -> `Provider completes #1 FIFO pickup (SQLite commit + HistoryNode append + FIFO Dequeue)` -> `NGO views/exports History & Impact`.

## 14. Verification & Testing
Verified via `npm run build` (`0` errors, `2018` modules), `g++ -Wall -Wextra` C++17 compile check (`Compile exit: 0`), static JSX/export inspection across all `31` files (`0` errors), live Vite module serving (`37/37` files `200 OK`), and read-only HTTP API checks against `:8080` (`health`, `stats`, `auth/me`, `401`/`403`/`400`/`404` error guards).

## 15. Current Limitations & Future Scope
- **Limitations:** Global mutex blocks concurrent requests during Argon2id password hashing; `providerPriorityOrder` rebuilds its PQ per call; `donationsByDeadline` pops/re-pushes the heap on reads; UI lacks edit-donation (`PUT /donations/:id`) and 1-click `accept-next` triggers despite working backend endpoints; single-machine local SQLite store.
- **Future Improvements:** Replace `donationsByDeadline` heap drain with balanced `std::set`; maintain persistent per-provider PQ with lazy deletion; add WebSocket live alerts and automated C++ Catch2 / Playwright test suites; move Argon2id computation outside `gMutex`.

## 16. Conclusion
MealConnect demonstrates cleanly how classical data structures work together inside a real, multi-user C++ and React application: hashing connects entities instantly, a Min-Heap guards perishability, a Priority Queue protects human urgency, a Queue enforces fair handover order, and a Singly Linked List preserves an auditable record of meals delivered.

---

## Part 10: Viva Preparation Question Bank (55 Q&As)

All answers are grounded strictly in the actual MealConnect codebase (`backend/` and `frontend/`).

---

## A. Project Concept & Architecture (Questions 1–8)

1. **Q: What is MealConnect and what real problem does it address?**
   **A:** MealConnect is an academic full-stack surplus food redistribution platform linking kitchens/restaurants ("Providers") with NGOs/community kitchens. It solves spoilage due to missed deadlines, unfair first-come-only grabbing of urgent meals, and unrecorded handovers (`mealconnect.h`, `App.jsx`).
2. **Q: Who are the two user roles and how are their workspaces separated?**
   **A:** `provider` and `ngo` (`users.role` CHECK constraint in `database.cpp:43`). In `App.jsx`, `<OnlyRole role="provider">` guards `/app/donate`, `/app/donations`, `/app/expiry`, while `<OnlyRole role="ngo">` guards `/app/discover` and `/app/history`. Role-agnostic URLs (`/app/overview`, `/requests`, `/collections`) swap views dynamically, and backend routes enforce `requireAuth(req, res, "provider"|"ngo")`.
3. **Q: Why does MealConnect use a C++17 backend instead of Node.js or Python?**
   **A:** So the core business logic (`mealconnect.cpp`) directly implements and runs classical Advanced Data Structures in memory (`unordered_map`, Min-Heap, Priority Queue, `queue`, raw pointer `HistoryNode*` singly linked list) with compiled performance and zero GC pauses.
4. **Q: How does React communicate with C++ during development vs. production?**
   **A:** In `lib/api.js`, React calls relative `/api/v1/...`. During development (`vite.config.js`), Vite on port `5173` proxies `/api` and `/uploads` to `127.0.0.1:8080`. In production (`main.cpp:1718`), `mealconnect.exe` can serve `../frontend/dist` directly from port `8080`.
5. **Q: Why is there a global `gMutex` in `main.cpp`?**
   **A:** `cpp-httplib` spawns worker threads per HTTP connection, whereas `std::unordered_map`, `std::priority_queue`, `std::queue`, and `historyHead`/`historyTail` are not thread-safe for concurrent writes. `lock_guard<mutex> lock(gMutex)` prevents data races and pointer corruption.
6. **Q: How is authentication secured in MealConnect?**
   **A:** Passwords are hashed using `libsodium` Argon2id (`crypto_pwhash_str` in `mealconnect.cpp:74`). Sessions use 32-byte CSPRNG hex tokens stored in SQLite `sessions` and sent via `HttpOnly; SameSite=Lax` `mc_session` cookies (`main.cpp:123-134`), plus an `X-Requested-With: MealConnect` CSRF header check (`main.cpp:1696`).
7. **Q: Are the impact numbers shown on the landing page real-world partnerships?**
   **A:** No. As verified in `main.cpp:744`, `GET /api/v1/stats` sums live data strictly from the local `mealconnect.db` (currently `3` test collections totaling `45` portions across `2` providers and `3` NGOs).
8. **Q: Why does `mealconnect.exe` fail to find the DB if run from the wrong folder?**
   **A:** `main.cpp` uses relative paths `"data/mealconnect.db"`, `"uploads"`, and `"../frontend/dist/index.html"` (`lines 1677-1686`). Running outside `backend/` creates an empty DB in the current working directory.

---

## B. Hashing (`unordered_map`) Questions (Questions 9–17)

9. **Q: Where is hashing used in MealConnect?**
   **A:** `AppState` in `mealconnect.h:117-127` uses six `unordered_map` hash tables: `users`, `emailToId`, `donations`, `requests`, `collections`, and `collectionQueues`.
10. **Q: Why keep both `users` (`int -> User`) and `emailToId` (`string -> int`)?**
    **A:** Session checks and JSON joins look up users by numeric `userId` (`findUserById`), while login and duplicate-email checks look up by email (`findUserByEmail`). Maintaining `emailToId` avoids an $O(U)$ scan over `users` during login (`mealconnect.cpp:63-71`).
11. **Q: How does `DON-000001` or `REQ-000005` reference lookup work?**
    **A:** `parseReference("DON-", q)` (`main.cpp:99-111`) strips the prefix and parses integer `id`, then executes `gState.donations.find(id)` in $O(1)$ average time instead of scanning every listing (`main.cpp:560`, `781`).
12. **Q: What happens when a user updates their email in Settings?**
    **A:** `updateUserProfile` checks `s.emailToId.find(updated.email)` for conflicts (`mealconnect.cpp:159`), writes to SQLite, then calls `s.emailToId.erase(current->email)` and sets `s.emailToId[updated.email] = userId` (`lines 166-168`).
13. **Q: What are the average and worst-case time complexities of `unordered_map`?**
    **A:** Average $O(1)$ for insert, find, and erase; worst-case $O(N)$ if many keys hash to the same bucket or during table rehashing.
14. **Q: Why can't hashing handle searching by food name like `"biryani"`?**
    **A:** Hash tables match **exact** keys (`operator==`). Substring queries (`toLower(d.foodName).find(needle)`) still iterate linearly across listings ($O(N)$ in `main.cpp:569` and `384`).
15. **Q: Are login session tokens stored in an in-memory hash table?**
    **A:** No—verified in `database.cpp:160`: `dbSessionUser` queries SQLite's `sessions` table directly (`PRIMARY KEY (token)`).
16. **Q: What other temporary hash structures appear in `mealconnect.cpp` / `main.cpp`?**
    **A:** `unordered_set<int> seen` inside `donationsByDeadline` (`mealconnect.cpp:386`) prevents duplicate active IDs when cleaning stale heap entries; `pendingCounts`, `priorityRank`, and `position` use local `unordered_map<int, int>` in `main.cpp`.
17. **Q: Why normalize email with `lower(trim(email))` before hashing?**
    **A:** Hash keys are case-sensitive in C++. Normalizing `"Alice@Org.org "` -> `"alice@org.org"` guarantees consistent hashing on registration, login, and profile updates (`mealconnect.cpp:69`).

---

## C. Min-Heap (`expiryHeap`) Questions (Questions 18–26)

18. **Q: What data structure manages food expiry deadlines and where is it declared?**
    **A:** A Min-Heap implemented with `std::priority_queue<HeapItem, vector<HeapItem>, HeapCmp>` named `expiryHeap` in `mealconnect.h:95-105, 124`.
19. **Q: Why is `>` used inside `HeapCmp::operator()` to create a MIN-heap?**
    **A:** C++ `std::priority_queue` defaults to a **Max-Heap** (returning `true` when `a` has *lower* priority than `b`). Returning `a.deadline > b.deadline` places smaller (earlier) Unix deadlines at `.top()` (`mealconnect.h:101`).
20. **Q: How does `HeapCmp` break ties if two donations expire at the exact same second?**
    **A:** `if (a.deadline != b.deadline) return a.deadline > b.deadline; return a.donationId > b.donationId;` — smaller `donationId` sits on top (`mealconnect.h:102-103`).
21. **Q: How does `refreshExpirations(AppState& s)` avoid scanning all donations?**
    **A:** It peeks `s.expiryHeap.top()`. Because the root always holds the smallest deadline in the heap, the instant `top.deadline >= now`, the `while` loop breaks (`mealconnect.cpp:259`), knowing no remaining item has expired.
22. **Q: How are edited deadlines or cancelled donations handled in `expiryHeap` if `std::priority_queue` cannot delete mid-heap?**
    **A:** **Lazy deletion!** `cancelDonation` sets `status = "cancelled"` without popping `expiryHeap`; `updateDonation` leaves the old `HeapItem` and pushes a new `{patch.deadlineAt, patch.id}`. When `refreshExpirations` or `donationsByDeadline` later pops `.top()`, it discards stale items failing `d.status == "active" && d.deadlineAt == top.deadline` (`mealconnect.cpp:264`).
23. **Q: What happens inside `applyExpiry` when a donation actually expires?**
    **A:** In `mealconnect.cpp:203-254`, it sweeps remaining `availableQty` into `expiredQty`, marks `"active"` donation -> `"expired"`, expires any `"pending"` collections and requests referencing that donation inside a single SQLite `BEGIN IMMEDIATE` transaction, then updates `gState`.
24. **Q: What happens when `expiryHeap` is empty?**
    **A:** `while (!s.expiryHeap.empty())` immediately exits cleanly in $O(1)$ without dereferencing `.top()`.
25. **Q: How does `donationsByDeadline` extract all active items in deadline order, and what is its real complexity?**
    **A:** Because `priority_queue` cannot be iterated sequentially, `donationsByDeadline` (`mealconnect.cpp:383-402`) pops every item from `expiryHeap`, records valid unique active IDs, and re-pushes valid items back—costing $O(H \log H)$ where $H$ is heap size.
26. **Q: How does `dbLoadAll` repopulate `expiryHeap` when the server restarts?**
    **A:** While loading `donations` from SQLite (`database.cpp:406`), every row with `d.status == "active"` executes `s.expiryHeap.push({d.deadlineAt, d.id})`. Then `rebuildMemory` runs `refreshExpirations(s)` to expire anything whose deadline passed offline.

---

## D. Priority Queue (`RequestCmp`) Questions (Questions 27–34)

27. **Q: How is urgency represented and ordered in requests?**
    **A:** `urgencyValue` in `mealconnect.cpp:39-43` maps `"critical"` -> `0`, `"high"` -> `1`, `"normal"` -> `2`. `RequestCmp` orders smaller rank (`ra > rb` puts critical on top), then earlier `createdAt`, then smaller `id` (`lines 54-59`).
28. **Q: Why can't an NGO mark a request High or Critical with an empty explanation?**
    **A:** Both frontend (`FoodDetails.jsx:96`) and backend (`createRequest` in `mealconnect.cpp:421-422`: `if (r.urgency != "normal" && r.urgencyReason.size() < 4)`) require a justification so providers can verify urgency fairly.
29. **Q: Is the NGO Request Priority Queue stored permanently in `AppState`?**
    **A:** No—an honest audit finding! Unlike `expiryHeap`, `AppState` has no member PQ for requests; `providerPriorityOrder` and `acceptNextPriority` construct a fresh local `priority_queue<Request, vector<Request>, RequestCmp>` and scan `s.requests` for the provider's pending items (`mealconnect.cpp:449-463, 567-592`).
30. **Q: What is the real time complexity of `providerPriorityOrder`?**
    **A:** Scanning all $R$ requests costs $O(R)$, pushing $P$ matching pending requests costs $O(P \log P)$, and draining them costs $O(P \log P)$ -> $O(R + P \log P)$.
31. **Q: How are ties broken when two requests are both `Critical`?**
    **A:** Earlier submission timestamp wins (`a.createdAt > b.createdAt` puts smaller Unix time first); if created in the exact same second, smaller `a.id` wins (`mealconnect.cpp:57-58`).
32. **Q: What is the difference between `expiryHeap` and the request PQ in MealConnect?**
    **A:** Both use `std::priority_queue` under the hood, but `expiryHeap` lives persistently in `AppState` ordered by `deadlineAt` for donations, whereas `RequestCmp` creates a transient PQ per query ordered by severity (`critical > high > normal`) + `createdAt` for requests.
33. **Q: Can a provider accept fewer portions than an NGO requested?**
    **A:** Yes! `acceptRequest` (`mealconnect.cpp:467-542`) checks `quantity <= remaining && quantity <= d.availableQty`. If `nr.acceptedQty < nr.requestedQty`, the request transitions to `"partially_accepted"`.
34. **Q: Can one NGO spam multiple active requests on the same donation?**
    **A:** No. `createRequest` (`mealconnect.cpp:426-432`) scans existing requests for matching `ngoId` and `donationId` with status `pending`, `accepted`, or `partially_accepted`, returning `409` if found.

---

## E. Queue (FIFO Collection Queue) Questions (Questions 35–41)

35. **Q: Where are pickup queues stored and why is there one queue per provider?**
    **A:** `unordered_map<int, queue<int>> collectionQueues` (`mealconnect.h:127`). Each provider kitchen manages its own physical handover line independently without blocking other providers.
36. **Q: When does a collection enter the FIFO queue?**
    **A:** Inside `acceptRequest` (`mealconnect.cpp:539`) via `s.collectionQueues[providerId].push(nc.id)`, or at startup in `dbLoadAll` (`database.cpp:459`) ordered by table scan for `status == "pending"`.
37. **Q: How does MealConnect strictly enforce FIFO pickup completion?**
    **A:** `completeCollection` (`mealconnect.cpp:635-637`) calls `providerFifoOrder(s, providerId)` and checks `if (fifo.empty() || fifo.front() != c.id) return false;` (`"Please complete the earlier collection first."`). The React UI also disables the `"Hand over"` button on positions `#2+` (`provider/Collections.jsx`).
38. **Q: What happens if queue item `#2` gets cancelled mid-queue (`cancelCollection`)?**
    **A:** `std::queue` cannot delete mid-container. `cancelCollection` updates status to `"cancelled"` in DB & `s.collections` map, and returns `qty` to `d.availableQty`. Next time `providerFifoOrder` runs, it pops the queue and skips any ID whose status is no longer `"pending"`, cleaning the queue lazily (`mealconnect.cpp:608-625`).
39. **Q: What does the NGO Collections page sort by instead of provider FIFO?**
    **A:** In `main.cpp:990-1003`, when `me->role == "ngo"`, `GET /api/v1/collections` sorts pending pickups by earliest `donation.deadlineAt` so NGO drivers collect expiring food first.
40. **Q: What happens if `providerFifoOrder` sees a collection whose donation just expired?**
    **A:** Even before cleanup, it checks `dit->second.status == "active"`, dropping inactive items from the rebuilt queue (`mealconnect.cpp:619`).
41. **Q: What is the time complexity of enqueueing vs completing a collection?**
    **A:** Enqueue (`acceptRequest`): $O(1)$ avg. Completing (`completeCollection`): $O(Q_p)$ because `providerFifoOrder` scans/cleans the provider's pending queue of size $Q_p$ before `q.pop()`.

---

## F. Singly Linked List (`HistoryNode`) Questions (Questions 42–48)

42. **Q: How is the Singly Linked List declared in C++?**
    **A:** Struct `HistoryNode` with `HistoryNode* next = nullptr;` (`mealconnect.h:80-92`) plus `HistoryNode* historyHead = nullptr;` and `HistoryNode* historyTail = nullptr;` inside `AppState` (`lines 130-131`).
43. **Q: Why use both `historyHead` and `historyTail` pointers?**
    **A:** `historyHead` anchors forward traversal (`/history`, `/analytics`, `/stats`), while `historyTail` enables $O(1)$ chronological append in `appendHistory` without traversing from the head on every completed handover (`mealconnect.cpp:747-750`).
44. **Q: Trace `appendHistory` line by line.**
    **A:** `mealconnect.cpp:726-751`: Allocates `new HistoryNode()`, copies collection fields (`id`, `donationId`, `providerId`, `qty`, `completedAt`, `colRef`), resolves `foodName`, `ngoId`, `providerName`, `ngoName` from `unordered_map`s, sets `node->next = nullptr`, attaches to `historyTail->next` (or `historyHead` if empty), and moves `historyTail = node`.
45. **Q: How is memory freed cleanly without leaks?**
    **A:** `freeHistory(AppState& s)` (`mealconnect.cpp:753-761`) saves `next = node->next`, calls `delete node`, advances `node = next`, and nulls both `historyHead` and `historyTail`. Called in `dbLoadAll` (`database.cpp:358`) and before `main()` exits (`main.cpp:1756`).
46. **Q: Why does `/api/v1/history` display newest pickups at the top if `historyHead` appends oldest-to-newest?**
    **A:** `main.cpp:1332-1344` walks `historyHead -> next` pushing matching pointers into `vector<const HistoryNode*> matched`, then iterates backwards (`i = size - 1` down to `0`) when serializing JSON.
47. **Q: Is there a `history` table in SQLite?**
    **A:** No! `dbLoadAll` (`database.cpp:466-500`) rebuilds `historyHead`/`historyTail` by joining `collections WHERE status='completed'` with `requests`, `donations`, and `users` sorted by `completed_at ASC, id ASC`.
48. **Q: How fast is searching history by reference `?ref=COL-000001`?**
    **A:** $O(H)$ linear traversal (`main.cpp:1336`: `for (n = gState.historyHead; n; n = n->next)`), because it walks the linked list directly rather than hitting `s.collections`.

---

## G. Database, Frontend, Code Safety & Edge Cases (Questions 49–55)

49. **Q: How does MealConnect prevent partial failures when accepting a request or expiring a donation?**
    **A:** Every multi-table mutation (`applyExpiry`, `cancelDonation`, `acceptRequest`, `completeCollection`, `cancelCollection`) wraps all SQLite updates inside `BEGIN IMMEDIATE` ... `COMMIT` and executes `ROLLBACK` on failure *before* updating `AppState` hash maps (`mealconnect.cpp:240-253, 520-539, 657-670`).
50. **Q: How is SQL injection prevented across `database.cpp`?**
    **A:** Every data insert/update/query uses `sqlite3_prepare_v2` with `?` placeholders and `sqlite3_bind_*` (`SQLITE_TRANSIENT`), never concatenating user strings into SQL queries.
51. **Q: Why are both `status` and `displayStatus` returned in Donation JSON?**
    **A:** SQLite stores coarse status (`active`, `completed`, `expired`, `cancelled`), whereas `donationDisplayStatus()` (`mealconnect.cpp:765-774`) derives UI states (`fully_reserved`, `exhausted`, `expiring` within 2 hours, or live `expired` if deadline just passed) without mutating disk during read serializers.
52. **Q: How are image uploads validated safely on the server?**
    **A:** `saveUpload()` (`main.cpp:393-419`) enforces size (`<= 5 MB`), checks binary magic headers (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF....WEBP`) rather than trusting file extensions, generates a 16-byte CSPRNG filename, and deletes the file if donation validation fails (`main.cpp:620-624`).
53. **Q: What happens if two operations try to reserve the last 5 portions concurrently?**
    **A:** `gMutex` serializes HTTP threads in `main.cpp`, so the first request checks `d.availableQty >= qty`, updates SQLite and `gState.donations`, and decrements `availableQty`; the second thread immediately sees the updated balance and receives `400` `"Only 0 portions remain available."`.
54. **Q: Which backend endpoints exist in `main.cpp` that the React UI does not currently call?**
    **A:** `GET /api/v1/account`, `PUT /api/v1/donations/:id` (edit listing), `GET /api/v1/marketplace/recommended`, `GET /api/v1/requests/:id`, `POST /api/v1/requests/accept-next`, `GET /api/v1/collections/:id`, and `POST /api/v1/collections/process-next`.
55. **Q: Name two concrete bugs/limitations found in the audit that you would fix in v2.**
    **A:** (1) `gMutex` is locked *during* slow Argon2id password hashing in auth routes, blocking concurrent read requests; (2) `donRef`/`reqRef`/`colRef` use `6 - to_string(id).size()` without clamping, which would underflow `size_t` if an ID ever reached 7 digits (`>= 1,000,000`).

---

## Part 11: Consolidated Master Quick Reference

One-page rapid revision sheet anchored strictly to MealConnect's actual files.

---

## A. Key Project Files & Purposes
| Path | Role |
|---|---|
| `backend/mealconnect.h` | Structs (`User`, `Donation`, `Request`, `Collection`, `HistoryNode`), `HeapCmp`, `RequestCmp`, `AppState` |
| `backend/mealconnect.cpp` | Business rules, `libsodium` Argon2id auth, Min-Heap expiry, PQ sorting, FIFO queue, `HistoryNode` list |
| `backend/database.h` & `.cpp` | SQLite WAL open/init DDL (`5` tables), parameterized CRUD, `dbLoadAll` startup loader |
| `backend/main.cpp` | `cpp-httplib` REST server (`0.0.0.0:8080`), `gMutex`, cookies, magic-byte uploads, `33` endpoints, SPA host |
| `frontend/src/App.jsx` | Routes & role guards (`RequireAuth`, `GuestOnly`, `OnlyRole`), `<MotionConfig reducedMotion="user">` |
| `frontend/src/lib/api.js` | `fetch('/api/v1/...')` client (`X-Requested-With: MealConnect`) & `buildQuery` |
| `frontend/src/lib/format.js` | Enums (`CATEGORIES`, `PROVIDER_TYPES`, `URGENCY`), Unix conversions, `countdown()` |
| `frontend/src/components/AppShell.jsx` | Sidebar (`PROVIDER_NAV`/`NGO_NAV`), topbar popovers, `mc:refresh` listener |
| `frontend/src/components/Motion.jsx` & `ui.jsx` | Framer Motion springs/tilt/magnetic/checks; `Select` portal, skeletons, `ErrorState` |
| `frontend/src/pages/Landing.jsx` | Public landing page (`gsap` + `ScrollTrigger` dynamically imported) + `/stats` telemetry |
| `frontend/src/pages/provider/*` | `Overview`, `Donate`, `Donations`, `Requests`, `Collections`, `Expiry` |
| `frontend/src/pages/ngo/*` | `Overview`, `Discover`, `FoodDetails`, `Requests`, `Collections`, `History` |
| `frontend/src/pages/shared/*` | `Impact` (`charts.jsx`) & `Settings` |

---

## B. C++ Classes & Core Functions Quick Map
- **`database.cpp`:** `dbOpen`, `dbInit`, `dbLoadAll`, `dbExec`, `dbInsert/UpdateUser`, `dbCreate/Session/Delete/PurgeSessions`, `dbInsert/UpdateDonation`, `dbInsert/UpdateRequest`, `dbInsert/UpdateCollection`.
- **`mealconnect.cpp`:**
  - *Users:* `registerUser`, `authenticateUser`, `findUserById`, `findUserByEmail`, `updateUserProfile`, `changePassword`.
  - *Expiry & Donations:* `applyExpiry`, `refreshExpirations`, `rebuildMemory`, `createDonation`, `updateDonation`, `cancelDonation`, `donationsByDeadline`, `donationRequestable`.
  - *Requests:* `createRequest`, `providerPriorityOrder`, `acceptRequest`, `rejectRequest`, `cancelRequestByNgo`, `acceptNextPriority`.
  - *Collections & History:* `providerFifoOrder`, `completeCollection`, `cancelCollection`, `appendHistory`, `freeHistory`.

---

## C. Five Advanced Data Structures Summary
| Data Structure | Exact Container / Field | Primary MealConnect Use | Actual Complexities |
|---|---|---|---|
| **Hashing** | `unordered_map` (`users`, `emailToId`, `donations`, `requests`, `collections`) | $O(1)$ avg record lookup by ID, login email, & `DON-`/`REQ-` search | Insert/Find/Delete: $O(1)$ avg, $O(N)$ worst |
| **Min-Heap** | `priority_queue<HeapItem, vector<HeapItem>, HeapCmp> expiryHeap` | Lazy expiry sweep (`refreshExpirations`) & earliest deadline ordering | Push: $O(\log H)$; Peek: $O(1)$; Sweep: $O(k \log H)$; Full sort (`donationsByDeadline`): $O(H \log H)$ |
| **Priority Queue** | Local `priority_queue<Request, vector<Request>, RequestCmp>` | Ranks NGO requests (`critical > high > normal` -> `createdAt` -> `id`) | Rebuilt on demand in `providerPriorityOrder` / `acceptNextPriority`: $O(R + P \log P)$ |
| **FIFO Queue** | `unordered_map<int, queue<int>> collectionQueues` | Enforces first-accepted-first-served handover order per provider | Enqueue: $O(1)$ avg; Clean/Complete guard (`providerFifoOrder`): $O(Q_p)$ |
| **Singly Linked List** | `HistoryNode* historyHead`, `historyTail` | Stores completed handovers chronologically | Append (`appendHistory`): $O(1)$; Traversal/Search/Free: $O(H)$ |

---

## D. Feature -> File Map & Backend Endpoint Highlights
- **Donate (`provider/Donate.jsx`)** -> `POST /api/v1/donations` (`createDonation` + `saveUpload`)
- **My Donations (`provider/Donations.jsx`)** -> `GET /api/v1/donations`, `POST /donations/:id/cancel`
- **Discover (`ngo/Discover.jsx`)** -> `GET /api/v1/marketplace`
- **Request (`ngo/FoodDetails.jsx`, `provider/Requests.jsx`)** -> `POST /api/v1/requests`, `GET /api/v1/requests`, `POST /requests/:id/accept|reject|cancel`
- **Collections (`provider|ngo/Collections.jsx`)** -> `GET /api/v1/collections`, `POST /collections/:id/complete|cancel`
- **Expiry (`provider/Expiry.jsx`)** -> `GET /api/v1/expiry`
- **History (`ngo/History.jsx`)** -> `GET /api/v1/history` (+ client CSV download)
- **Impact & Dashboard (`Overview`, `Impact`, `AppShell`)** -> `GET /api/v1/dashboard`, `/analytics`, `/activity`, `/stats`

---

## E. Database Schema Summary (`backend/data/mealconnect.db`)
- `users` (`id PK`, `role`, `org_name`, `provider_type`, `contact_person`, `email UNIQUE`, `phone`, `address`, `password_hash`, `created_at`)
- `sessions` (`token PK`, `user_id FK -> users ON DELETE CASCADE`, `expires_at`)
- `donations` (`id PK`, `provider_id FK -> users`, `food_name`, `category`, 6 qty counters, `prep_at`, `deadline_at`, `pickup_address`, `image_path`, metadata, `status`, `created_at`)
- `requests` (`id PK`, `ngo_id FK -> users`, `donation_id FK -> donations`, `requested_qty`, `accepted_qty`, `urgency`, reasons/notes, `status`, timestamps)
- `collections` (`id PK`, `request_id UNIQUE FK -> requests`, `donation_id FK -> donations`, `provider_id FK -> users`, `qty`, `status`, `cancel_reason`, timestamps)

---

## F. Exact Build & Run Commands
- **Compile Backend:** `cd backend; g++ -O2 -std=c++17 -D_WIN32_WINNT=0x0A00 -Ithird_party main.cpp mealconnect.cpp database.cpp -o mealconnect.exe -lsqlite3 -lsodium -lws2_32`
- **Build Frontend:** `cd frontend; npm install; npm run build`
- **Run App:** Start `.\mealconnect.exe` inside `backend/`, and optionally `npm run dev` inside `frontend/` (`http://localhost:5173`, proxying `:8080`).

---

## G. Critical Revision Notes Before Evaluation
1. Remember the **3 honest nuances**:
   - `providerPriorityOrder` builds a fresh PQ from `s.requests` on demand (`O(R + P log P)`).
   - `donationsByDeadline` pops and re-pushes `expiryHeap` (`O(H log H)`) while filtering lazy deletions.
   - Four backend routes (`PUT /donations/:id`, `POST /requests/accept-next`, `GET /marketplace/recommended`, `POST /collections/process-next`) exist in C++ without UI buttons.
2. Always cite **SQLite transactions (`BEGIN IMMEDIATE` -> `COMMIT` / `ROLLBACK`) running BEFORE `AppState` updates** when asked how in-memory data structures stay consistent with disk!

---

