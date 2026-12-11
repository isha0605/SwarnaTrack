# SwarnaTrack — CRM & Inventory for Indian Gold Jewellery Shops

SwarnaTrack is a full-stack web app for a gold jewellery shop. It covers daily gold rates, hallmarked ornament stock, bullion lots, approval memos, GST sales with old-gold exchange, karigar (artisan) job work and girvi (gold pledge) loans. Each shop is a separate tenant, so one shop can never see another shop's data.

![Dashboard](docs/screenshots/02-dashboard.png)

---

## Features

| Area | What it does |
|---|---|
| **Daily gold rates** | Rate per gram for 24K / 22K / 18K / 14K for each date (unique per shop + date + purity). Every price uses the **latest rate on or before** the transaction date. |
| **Ornament inventory** | Tag no and HUID (6 characters, both unique per shop), category, purity, gross/stone/net weight (net = gross − stone, checked by Zod and by a DB `CHECK`), making charge (per gram, % or fixed), stone value, and status (in stock / on memo / sold). Live price = net wt × rate + making + stones. Includes a **purity × category matrix** of net weight and piece count; click any cell to list the pieces. |
| **Bullion lots** | Fine gold or bars bought by weight from a supplier. You can sell part of a lot by the gram or issue it to karigars. `remaining_wt` can never go negative: this is checked in the app, in a guarded `UPDATE` and by a DB `CHECK`. |
| **Supplier payments** | Instalments against a lot, with unpaid / partial / paid status. A modal has 25 / 50 / 75 / 100 % quick buttons. Overpayment is refused. |
| **Customers (KYC)** | Name, phone, address, state, optional GSTIN and PAN. **Only the last 4 digits of Aadhaar are stored.** |
| **Approval memos** | Pieces go out on approval and their status becomes `on_memo`. They cannot be sold to anyone else or put on a second memo. Each line can be **returned** to stock or **converted to a sale**, which opens the sale form already filled in. Tabs: active / returned / converted. |
| **Sales (POS)** | Ornament lines (whole pieces) and bullion lines (part grams). An optional **old-gold exchange** (gross wt, touch %, fine wt, rate) is deducted **after GST**. GST is `GST_RATE`% on the full taxable value, split into **CGST + SGST** within the state and charged as **IGST** across states. The total is rounded to the nearest rupee. Payments can be taken in instalments. |
| **Invoice numbers** | `SJ/C/<seq>/2026-27` (C = cash, O = online). Numbers are per payment mode and per **Indian financial year** (starting 1 April) with no gaps. They are taken from a locked counter row **inside the sale transaction**, and a unique index on `(user_id, mode, fy, seq)` backs this up. |
| **Tax invoice** | Printable A4 HTML page (use the browser's print → PDF): shop details from env, buyer GSTIN/PAN, HSN **7113** (jewellery) / **7108** (bullion), weight/purity/rate/making and BIS HUID on each line, old-gold deduction, CGST/SGST or IGST, round-off, and the **amount in words** in lakh/crore. |
| **Karigar job work** | Issue gold from a bullion lot. Receive finished ornaments, which go into stock with `source = karigar`. The ledger shows fine issued, fine received back (net wt × purity), wastage allowed and the **balance the karigar owes**. The labour bill adds **5 % GST**. |
| **Girvi loans** | Pledged items are valued at the day's rate, and principal can be at most `MAX_LTV_PERCENT` of that value. **Simple monthly interest accrued daily (rate ÷ 30)**. Payments clear interest first, then principal. You can settle and release a loan, and the system flags loans whose interest is overdue. |
| **Dashboard** | Stock value at today's rate, stock weight by purity, today's sales, receivables, supplier payables, gold out with karigars, girvi principal + accrued interest, pieces on memo, a 6-month sales chart, and alerts. |
| **Reports** | Excel (`exceljs`) **sales register**, **stock register** and **karigar ledger** for a date range. |

### Engineering guarantees
- **Transactions everywhere:** sales, memos, memo conversion, karigar issue/receipt and girvi payments all run in `knex.transaction()`, with `SELECT … FOR UPDATE` on the stock rows. All validation happens **before** the first insert, so a refused sale leaves **zero rows**. Deadlocks are retried.
- **Multi-tenant:** every query is filtered by the logged-in `user_id`. Asking for another shop's record by ID returns **404**, never 403.
- **Auth:** passwords are hashed with bcryptjs. Sessions are a JWT (HS256, signed with `jose`) in an **httpOnly** `SameSite=Lax` cookie. `middleware.js` runs on the **Edge runtime** and **verifies the signature**, issuer, audience and expiry; it does not just decode the token. Every API route verifies the token again.
- **Validation:** every API body goes through a **Zod** schema (`lib/validators.js`).
- **Pure domain logic:** pricing, GST, financial year / invoice numbers, amount in words, girvi interest and the karigar ledger are pure functions with **vitest** unit tests.

---

## Screenshots

| | |
|---|---|
| ![Login](docs/screenshots/01-login.png) Login | ![Gold rates](docs/screenshots/03-gold-rates.png) Gold rates |
| ![Matrix](docs/screenshots/04-inventory-matrix.png) Inventory matrix | ![Drill-down](docs/screenshots/05-inventory-drilldown.png) Matrix drill-down |
| ![List](docs/screenshots/06-inventory-list.png) Inventory list | ![Ornament form](docs/screenshots/07-ornament-form.png) Add ornament (live price) |
| ![Bullion](docs/screenshots/08-bullion-lots.png) Bullion lots | ![Supplier payment](docs/screenshots/09-supplier-payment-modal.png) Supplier payment modal |
| ![Customers](docs/screenshots/10-customers.png) Customers (KYC) | ![Memos](docs/screenshots/11-memos.png) Approval memos |
| ![Memo](docs/screenshots/12-memo-detail.png) Memo — return / convert | ![POS](docs/screenshots/13-new-sale-pos.png) New sale (POS) |
| ![Sales](docs/screenshots/14-sales-list.png) Sales list | ![Sale](docs/screenshots/15-sale-detail.png) Sale detail |
| ![Invoice](docs/screenshots/16-tax-invoice.png) Tax invoice (CGST/SGST + old gold) | ![Invoice IGST](docs/screenshots/17-tax-invoice-igst.png) Tax invoice (IGST) |
| ![Karigars](docs/screenshots/18-karigars.png) Karigars | ![Ledger](docs/screenshots/19-karigar-ledger.png) Karigar ledger |
| ![Job](docs/screenshots/20-karigar-job.png) Job receipts + labour bill | ![Girvi](docs/screenshots/21-girvi-loans.png) Girvi loans |
| ![Girvi new](docs/screenshots/22-girvi-new.png) New loan with LTV | ![Girvi detail](docs/screenshots/23-girvi-detail.png) Loan detail |
| ![Reports](docs/screenshots/24-reports.png) Excel reports | ![Mobile](docs/screenshots/25-mobile-dashboard.png) Mobile |

---

## Tech stack

Next.js 16 (App Router, JavaScript) · React 19 · Bootstrap 5 (npm) · lucide-react · Recharts · MySQL / MariaDB · Knex.js (mysql2) · Zod · bcryptjs · jose (JWT) · ExcelJS · Vitest · Playwright (screenshots)

## Setup

Requirements: **Node.js 20+** and **MySQL 8 or MariaDB 10.6+**.

```bash
git clone https://github.com/<your-user>/SwarnaTrack.git
cd SwarnaTrack
npm install
cp .env.example .env        # then edit DB_* and JWT_SECRET
```

Create the databases and a user. The test database is separate and is wiped on every test run:

```sql
CREATE DATABASE swarnatrack      CHARACTER SET utf8mb4;
CREATE DATABASE swarnatrack_test CHARACTER SET utf8mb4;
CREATE USER 'swarna'@'localhost' IDENTIFIED BY 'change_me';
GRANT ALL ON swarnatrack.*      TO 'swarna'@'localhost';
GRANT ALL ON swarnatrack_test.* TO 'swarna'@'localhost';
```

```bash
npm run migrate      # create tables
npm run seed         # demo data for two shops
npm run dev          # http://localhost:3000
```

Demo logins (password `Demo@1234`):
- `demo@swarnatrack.in` — **Shree Swarna Jewellers**, full demo data
- `other@swarnatrack.in` — a second shop, used to show that shops are isolated

To reset the database: `npm run db:reset`. For production: `npm run build && npm start`.

### Environment variables

| Variable | Purpose |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Main database |
| `TEST_DB_NAME` | Separate database for API integration tests (must differ from `DB_NAME`) |
| `JWT_SECRET` | ≥ 32 random characters, used to sign session tokens |
| `JWT_EXPIRES_IN` | Session lifetime, e.g. `8h` |
| `SHOP_NAME`, `SHOP_GSTIN`, `SHOP_STATE`, `SHOP_STATE_CODE`, `SHOP_ADDRESS`, `SHOP_PHONE`, `SHOP_EMAIL`, `SHOP_BIS_LICENCE` | Printed on tax invoices. `SHOP_STATE` decides CGST+SGST vs IGST |
| `SHOP_BANK_NAME`, `SHOP_BANK_ACCOUNT`, `SHOP_BANK_IFSC` | Bank details on invoices |
| `GST_RATE` | GST % on jewellery (default **3**) |
| `MAX_LTV_PERCENT` | Maximum girvi loan as a % of valuation (default **75**) |
| `COOKIE_SECURE` | Set to `false` only to run a production build over plain HTTP locally |

---

## Architecture

```mermaid
flowchart TB
  subgraph Browser
    UI["React client pages<br/>Bootstrap 5 · Recharts · lucide"]
    INV["Printable invoice page<br/>(browser print → PDF)"]
  end
  subgraph Next["Next.js 16 server (Node.js)"]
    MW["middleware.js (Edge)<br/>jose jwtVerify — signature, iss, aud, exp"]
    PAGES["App Router pages<br/>app/(app) · app/(auth) · app/(print)"]
    API["Route handlers<br/>app/api/**/route.js"]
    subgraph LIB["lib/"]
      VAL["validators.js (Zod)"]
      AUTH["jwt.js · api.js · session.js"]
      SVC["services/* — transactions,<br/>SELECT … FOR UPDATE, user_id scoping"]
      PURE["pricing.js · invoice.js · girvi.js · karigar.js<br/>(pure, unit-tested)"]
    end
  end
  DB[("MySQL / MariaDB<br/>Knex migrations")]
  XLSX["ExcelJS reports"]

  UI -- "fetch JSON + httpOnly cookie" --> MW
  INV --> MW
  MW --> PAGES
  MW --> API
  API --> AUTH
  API --> VAL
  API --> SVC
  SVC --> PURE
  SVC --> XLSX
  SVC -- "Knex / mysql2 pool" --> DB
```

### How a sale is processed

```mermaid
sequenceDiagram
  participant C as POS screen
  participant A as POST /api/sales
  participant S as createSale()
  participant D as Database
  C->>A: items, old gold, payment
  A->>A: verify JWT, Zod parse
  A->>S: (userId, input)
  S->>D: BEGIN
  S->>D: SELECT customer / memo / ornaments / lots … FOR UPDATE (user_id scoped)
  S->>S: refuse sold / on-memo / oversold / missing rate → throw (ROLLBACK, 0 rows)
  S->>S: price lines, GST split, old gold, round-off (pure functions)
  S->>D: lock doc_counters row FOR UPDATE → next seq for (mode, FY)
  S->>D: INSERT sale, items, old gold, payment, then UPDATE stock
  S->>D: COMMIT
  A-->>C: 201 { invoice_no: "SJ/C/12/2026-27", totals }
```

## Data model (ER diagram)

```mermaid
erDiagram
  users ||--o{ gold_rates : enters
  users ||--o{ customers : owns
  users ||--o{ ornaments : owns
  users ||--o{ bullion_lots : owns
  users ||--o{ doc_counters : numbers
  bullion_lots ||--o{ supplier_payments : "paid by"
  bullion_lots ||--o{ sale_items : "sold by gram"
  bullion_lots ||--o{ karigar_jobs : "issued from"
  karigars ||--o{ karigar_jobs : does
  karigar_jobs ||--o{ karigar_receipts : returns
  karigar_receipts ||--|| ornaments : creates
  customers ||--o{ memos : receives
  memos ||--o{ memo_items : contains
  ornaments ||--o{ memo_items : "on approval"
  customers ||--o{ sales : buys
  memos |o--o{ sales : "converted to"
  sales ||--o{ sale_items : lines
  ornaments |o--o{ sale_items : "sold as"
  sales ||--o{ sale_old_gold : "exchange"
  sales ||--o{ sale_payments : instalments
  customers ||--o{ girvi_loans : pledges
  girvi_loans ||--o{ girvi_items : secures
  girvi_loans ||--o{ girvi_payments : repaid

  users {
    int id PK
    string email UK
    string password_hash
    string shop_name
  }
  gold_rates {
    int id PK
    int user_id FK
    date rate_date
    enum purity
    decimal rate_per_gram
  }
  customers {
    int id PK
    int user_id FK
    string name
    string phone
    string state
    string gstin
    string pan
    char aadhaar_last4
  }
  ornaments {
    int id PK
    int user_id FK
    string tag_no
    char huid
    enum purity
    decimal gross_wt
    decimal stone_wt
    decimal net_wt
    enum making_type
    decimal making_value
    decimal stone_value
    enum status
    enum source
  }
  bullion_lots {
    int id PK
    int user_id FK
    string lot_no
    enum purity
    decimal total_wt
    decimal remaining_wt
    decimal cost_per_gram
    decimal paid_amount
    enum payment_status
  }
  supplier_payments {
    int id PK
    int lot_id FK
    decimal amount
    date paid_on
  }
  memos {
    int id PK
    int user_id FK
    string memo_no
    int customer_id FK
    date due_date
    enum status
  }
  memo_items {
    int id PK
    int memo_id FK
    int ornament_id FK
    enum status
    int sale_id FK
  }
  sales {
    int id PK
    int user_id FK
    enum payment_mode
    string fy
    int invoice_seq
    string invoice_no
    decimal taxable_value
    decimal cgst
    decimal sgst
    decimal igst
    decimal old_gold_value
    decimal round_off
    decimal net_payable
    enum payment_status
  }
  sale_items {
    int id PK
    int sale_id FK
    enum item_type
    string hsn
    char huid
    decimal net_wt
    decimal rate
    decimal making_charge
    decimal line_total
  }
  sale_old_gold {
    int id PK
    int sale_id FK
    decimal gross_wt
    decimal touch_pct
    decimal fine_wt
    decimal rate
    decimal value
  }
  sale_payments {
    int id PK
    int sale_id FK
    decimal amount
    date paid_on
  }
  doc_counters {
    int user_id PK
    string doc_type PK
    string fy PK
    int last_seq
  }
  karigars {
    int id PK
    int user_id FK
    string name
  }
  karigar_jobs {
    int id PK
    int karigar_id FK
    int lot_id FK
    string job_no
    decimal issued_wt
    decimal fine_issued
    decimal labour_rate
    decimal wastage_pct
  }
  karigar_receipts {
    int id PK
    int job_id FK
    int ornament_id FK
    decimal net_wt
    decimal fine_wt
    decimal wastage_fine
    decimal labour_amount
  }
  girvi_loans {
    int id PK
    int customer_id FK
    date start_date
    decimal principal
    decimal interest_rate_pm
    decimal valuation
    enum status
  }
  girvi_items {
    int id PK
    int loan_id FK
    enum purity
    decimal net_wt
    decimal value
  }
  girvi_payments {
    int id PK
    int loan_id FK
    date paid_on
    decimal amount
    decimal interest_component
    decimal principal_component
  }
```

Key constraints: `UNIQUE(user_id, rate_date, purity)`, `UNIQUE(user_id, tag_no)`, `UNIQUE(user_id, huid)`, `UNIQUE(user_id, lot_no)`, `UNIQUE(user_id, payment_mode, fy, invoice_seq)`, `CHECK(remaining_wt >= 0 AND remaining_wt <= total_wt)`, `CHECK(net_wt = gross_wt - stone_wt)`.

## Project structure

```
app/
  (auth)/login, register          sign-in pages
  (app)/dashboard … reports       sidebar screens (client components)
  (print)/invoice/[id]            A4 tax invoice
  api/**/route.js                 35 JSON route handlers
components/                       UI kit, sidebar, forms, modals, charts
lib/
  db.js  jwt.js  api.js  session.js  config.js  validators.js
  pricing.js  invoice.js  girvi.js  karigar.js  dates.js  format.js   ← pure
  services/                       rates, customers, ornaments, bullion, memos,
                                  sales, karigar, girvi, dashboard, reports
db/migrations, db/seeds           Knex
middleware.js                     Edge JWT verification
tests/unit                        vitest
tests/integration/run.mjs         API integration suite
docs/                             screenshots + project report
```

## Tests

```bash
npm test             # vitest unit tests (pure functions)
npm run test:api     # API integration tests against TEST_DB_NAME
```

`npm run test:api` drops and re-migrates **only** `TEST_DB_NAME` (it refuses to run if that equals `DB_NAME`). It starts `next start` on port 3100 with `DB_NAME` pointed at the test database (and runs `next build` first if there is no build). Then it calls the HTTP API, checks the database directly, prints a pass/fail table and writes [`tests/integration/results.md`](tests/integration/results.md). To use a server that is already running on the test DB instead, set `TEST_BASE_URL`.

Latest run — **unit: 40/40 passed · integration: 20/20 passed**:

| # | Integration test | Result |
|---|---|---|
| 1 | API without a session cookie → 401 | ✅ |
| 2 | Page without session redirects to /login | ✅ |
| 3 | Forged / `alg:none` JWT rejected (signature verified) | ✅ |
| 4 | Register two shops, login, bad password → 401, bcrypt hash stored | ✅ |
| 5 | Rates (latest on/before date, upsert), KYC (Aadhaar last 4 only), ornament validation, duplicate tag/HUID → 409, matrix | ✅ |
| 6 | Multi-tenant: shop B gets 404 for every shop-A record (GET/PUT/pay/sell/memo) | ✅ |
| 7 | Memo double-booking refused; selling a memo piece to someone else refused; zero rows | ✅ |
| 8 | Memo line return → in_stock; convert → sale; memo status converted | ✅ |
| 9 | Partial bullion sale updates `remaining_wt` (100 → 87.655 g) | ✅ |
| 10 | Oversell refused → 409, **zero rows left behind**, DB CHECK blocks negatives | ✅ |
| 11 | Invoice numbering per mode + FY (`SJ/C/1/2026-27`, `SJ/O/…`) | ✅ |
| 12 | 5 simultaneous sales → distinct consecutive numbers (row lock) | ✅ |
| 13 | Duplicate (user, mode, FY, seq) refused by unique index | ✅ |
| 14 | FY rollover: 31 Mar → 2026-27, 1 Apr → `SJ/C/1/2027-28` | ✅ |
| 15 | GST CGST+SGST vs IGST, old gold after GST, rupee round-off | ✅ |
| 16 | Sale instalments partial → paid, overpayment refused | ✅ |
| 17 | Supplier payments partial → paid, overpayment refused | ✅ |
| 18 | Karigar balance = issued − received − wastage; labour + 5 % GST | ✅ |
| 19 | Girvi LTV limit, daily interest, interest-first allocation, release | ✅ |
| 20 | Dashboard and Excel reports | ✅ |

## Notes
- Next.js 16 has renamed `middleware.js` to `proxy.js` and marks the old name as deprecated. This project keeps **`middleware.js`** on purpose, because it runs on the Edge runtime. It still works in Next 16, and the build lists it as “Proxy (Middleware)”.
- HUID is unique **per shop**. A global unique index would let one shop discover which HUIDs another shop holds.
- No secrets are committed. `.env` is git-ignored; copy `.env.example`.

## Project report
The OJT-style project report, with screenshots, is in [`docs/report/SwarnaTrack_Project_Report.pdf`](docs/report/SwarnaTrack_Project_Report.pdf) (34 pages: 8 front-matter pages + 26 pages in 7 chapters).

- Source: `docs/report/report.html` + `report.css`; Mermaid figures are rendered at build time.
- Your name, SAP ID, mentor, college and university are placeholders in `docs/report/details.json`. Edit that file, then rebuild:

```bash
npm run report
```

The build prints the body with Playwright/Chromium, finds the page of every heading and caption with `pypdf` (`pip install pypdf`), fills in the Table of Contents and the lists of figures and tables, and merges the roman-numbered front matter. The integration-test table in Chapter 5 is read from `tests/integration/results.md`, so re-run `npm run test:api` first if you change the code.
