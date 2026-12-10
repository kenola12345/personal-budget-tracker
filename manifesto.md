# Manifesto — Personal Finance Tracker

> **One place to see what I have, what came in, what went out, and what I still owe.**

Built on [`frontend-et-backend-template`](https://github.com/kenola12345/frontend-et-backend-template). This document follows that template's structure and rules (`CLAUDE.md`, `docs/ARCHITECTURE.md`); where they disagree, the template's rules win.

---

## 1. Why this exists

Money in Japan is spread across too many places: a PayPay Card, a bank-issued Visa, a salary account, PayPay balance, cash in your wallet, maybe dollars left over from a trip. Each one has its own statement, its own closing date and its own payment date.

This app brings them together. You paste a statement and the app splits it into transactions. You see how much you have right now in every bank, wallet and currency, what you owe and when it's due, what you earned and where it went. And you arrange the screen yourself, like widgets on an iPhone home screen, so the information that matters most to you is on top.

## 2. Principles

1. **Paste, don't type.** Copy a statement, paste it, check the preview, save.
2. **Your screen, your order.** Every piece of information is a widget you can drag, resize, add or remove.
3. **Clean and calm.** White space, one colour per meaning, one main number per widget. Understandable in five seconds.
4. **Colour means something.** The same colour always means the same thing (see §8).
5. **Your data is yours.** Every record belongs to one user and is queried by `userId`. Card numbers are never stored in full.
6. **Japanese first, bilingual always.** Full-width text, 円, Japanese bank formats, JA/EN interface.
7. **No nagging.** No push notifications or alerts. The app shows information when you open it.
8. **No currency conversion.** Every amount is shown in the currency it really is in. The app never turns dollars into yen; if you want to know what $1,200 is in yen, you check that in another app.

---

## 3. Tech Stack (from the template)

| Area     | Tools                                                             |
| -------- | ----------------------------------------------------------------- |
| Monorepo | npm workspaces: `frontend/`, `backend/`, `shared/`                |
| Language | TypeScript, `strict`, no `any`                                    |
| Frontend | React 19, Vite, React Router, TanStack Query, Tailwind CSS v4     |
| Backend  | Node.js, Express 5, Zod, Prisma 7, JWT in httpOnly cookie, bcrypt |
| Database | PostgreSQL 17 (Docker, host port 5433)                            |
| Testing  | Vitest, Testing Library, Supertest against a real test DB         |

**Libraries to add**

| Library                                           | Why                                                                              |
| ------------------------------------------------- | -------------------------------------------------------------------------------- |
| `@dnd-kit/core` + `@dnd-kit/sortable` (frontend)  | Drag-and-drop widget grid; works with touch, mouse **and keyboard** (accessible) |
| A small chart library, e.g. `recharts` (frontend) | Category donut, forecast line, income vs expense bars                            |

**Already provided by the template and reused as is:** sign-up / login / logout / `me`, rate limiting, Zod validation middleware, `{ data } / { error }` responses, `AppError`, user scoping, test setup.

**Remove:** the `todos` example (model, shared schema, service, controller, routes, tests, frontend feature, page, purge job).

---

## 4. Features

### 4.1 Accounts & sign-up

Already in the template: email + password (bcrypt), JWT in an httpOnly cookie, rate-limited login. Add to the user profile:

- language (JA / EN), **main currency**, **month start day** (e.g. payday the 25th), theme (light / dark / auto).

### 4.1a Main currency

- The user **chooses the currency they track everything in** at sign-up (default suggested from the browser locale, e.g. JPY in Japan) and can change it later in Settings.
- The main currency is the default for new accounts, transactions, budgets, recurring items, the forecast and the dashboard totals.
- **Display follows the currency's own rules**: symbol, decimals and separators via `Intl.NumberFormat` (`¥138,377`, `$1,234.56`, `€1.234,56` in a German locale). Decimals per currency live in `shared/src/currency.ts` (JPY 0, USD 2, KRW 0, …).
- Changing the main currency **does not convert anything**. It changes only the default for new items and which currency's totals are shown first.

### 4.1b Accounts in other currencies

- Any account can have its own currency, independent of the main currency. Example: you live in Japan with yen as your main currency but keep a US bank account; that account is in **USD** and always shows **dollars** (`$2,450.00`).
- Transactions, balance updates and recurring items on that account are entered and shown in dollars.
- **No exchange rates are stored or applied.** To know the yen value, the user looks it up in another app.

### 4.2 Balances: "How much do I have right now?" ⭐

A dedicated **Balances page** listing every place money sits, in any currency:

| Kind             | Examples                                                                      |
| ---------------- | ----------------------------------------------------------------------------- |
| Bank account     | 横浜銀行 普通, 楽天銀行, a US bank account                                    |
| E-money / wallet | **PayPay balance**, Suica, Rakuten Pay                                        |
| Cash             | 財布 (JPY), leftover USD cash                                                 |
| Credit card      | 横浜バンクカード VISA, PayPay Card (shown as amount owed, a negative balance) |
| Savings / other  | 定期預金, investments entered by hand                                         |

- **Each account has its own currency** (JPY, USD, EUR, …).
- **Update a balance in two taps**: type the current amount; the app saves it as a dated snapshot so you can see the history.
- **Totals per currency** at the top, main currency first, never added together across currencies. Example:
  - **¥1,240,500** (banks + PayPay + cash − cards owed)
  - **$2,450.00** (US bank account)
- Within one currency, net worth = everything you have − everything you owe on cards.
- **Customisation**:
  - your own account kinds (e.g. "Crypto", "Points", "Gift cards"), names, icons and colours
  - **groups** (e.g. "Daily use", "Savings", "Travel money")
  - hide an account from totals, archive old accounts
  - **reorder the accounts** on the page by dragging, just like the widgets

### 4.3 Transactions

- Date, merchant (normalised + original text), amount, direction (in / out), account
- For foreign purchases on a yen card: the **original amount and currency**, plus the rate and date **printed on the statement**, kept as information only (the yen amount the card charged is what counts)
- Category → subcategory, tags (e.g. `#LA-trip-2026`), notes
- Payment type: one-time (１回), installments (分割, payment n of N), revolving (リボ)
- **Split** one transaction across several categories

### 4.4 Card bills: "How much do I owe this month?"

- For each card: **amount due, payment date** (e.g. 2026-12-10), countdown, status (Upcoming / Paid / Overdue), breakdown by category and merchant.
- **Mark as paid**: records the withdrawal from the linked bank account and lowers that account's balance.

### 4.5 Income, rent and recurring items

- Income: source, amount, date received, account it landed in, one-time or recurring.
- Rent, utilities, phone: amount, frequency, due day, which account pays it.
- Recurring items feed the cash-flow forecast (§4.9).

### 4.6 Statement paste-import ⭐

See §5.

### 4.7 Subscription tracker (built from imports)

No manual setup needed: it is filled in from pasted statements.

- **Detection**: after each import, the app groups transactions by normalised merchant. A merchant becomes a **suggested subscription** when:
  - it matches a known subscription name (Netflix / ネットフリックス, Spotify, Amazonプライム, YouTube Premium, iCloud, …), **or**
  - it appears in 2+ different months with a similar amount (±10%).
- The user **confirms or dismisses** each suggestion (dismissed merchants aren't suggested again).
- **Subscriptions page / widget** shows: each service, amount, original currency, card it's charged to, last charge, next expected charge, **total per month and per year**.
- **Price change badge** in the list when the latest charge differs from the previous one (shown in-app only, no alert).

From the sample statement: Netflix ¥1,590, Spotify ¥1,080, Amazon Prime ¥600 → **¥3,270 / month, ¥39,240 / year.**

### 4.8 Budgets

- A monthly limit **per category or subcategory** (e.g. Eating out ¥30,000).
- The budget month follows the user's **month start day**.
- Progress bar: green under 75%, amber 75–100%, red over 100%; shows "¥X left · Y days left".
- Optional **rollover**: unspent money carries into next month.
- An **overall monthly budget** in addition to category budgets.

### 4.9 Cash-flow forecast

"What will I have on each day of the next 30 / 60 / 90 days?"

- **Start**: today's balances of the accounts marked "include in forecast" (bank, PayPay, cash).
- **One forecast per currency.** The main-currency forecast is shown by default; a switch shows the forecast for another currency (e.g. the USD account on its own). Currencies are never mixed.
- **Add**: recurring income on its expected dates (e.g. salary on the 25th).
- **Subtract**: unpaid card bills on their payment dates, rent and recurring payments, confirmed subscriptions charged to bank accounts, and planned one-off items the user adds ("Trip deposit ¥50,000 on 1/15").
- **Shows**: a line chart of the projected balance per day, the **lowest point** and its date, and the balance on the next payday.
- Each line in the forecast can be expanded to show where the number comes from.

### 4.10 Dashboard: iPhone-style widgets ⭐

The home screen is a **grid of widgets the user arranges**.

**Editing (like the iPhone home screen)**

- Tap **Edit** (or long-press a widget) → widgets wiggle slightly and show a **−** button.
- **Drag** a widget to a new position; others move out of the way.
- **Resize**: Small (2×2), Medium (4×2), Large (4×4) on a 4-column grid; more columns on desktop.
- **+** opens a **widget gallery** with a preview of each widget in each size.
- Some widgets have **settings** (which account, which category, 30 or 90 days).
- **Done** saves the layout to the user's account, so it is the same on every device.
- **Reset to default** layout.
- Keyboard-accessible: focus a widget, press Space to pick up, arrow keys to move.
- Respects "reduce motion": no wiggle animation when the OS setting is on.

**Widget catalogue**

| Widget                                    | Small                  | Medium / Large                                                |
| ----------------------------------------- | ---------------------- | ------------------------------------------------------------- |
| Net worth                                 | total in main currency | + one line per other currency, change vs last month, by group |
| Account balance (choose one, e.g. PayPay) | balance + currency     | + recent history                                              |
| All balances                              | top 3                  | every account, by group                                       |
| Owed this month                           | total due              | per card with payment dates                                   |
| Next payments                             | next one               | timeline of bills, rent, subscriptions                        |
| Budget (choose a category)                | ring with % used       | + amount left, days left                                      |
| All budgets                               | —                      | every budget as bars                                          |
| Cash-flow forecast                        | lowest point           | line chart 30 / 60 / 90 days                                  |
| Spending by category                      | top category           | donut chart                                                   |
| Income vs expenses                        | net this month         | bars for the last 6 months                                    |
| Subscriptions                             | monthly total          | list with price-change badges                                 |
| Recent transactions                       | last 3                 | last 10                                                       |
| Trip spending (choose a tag)              | total                  | per day + per currency                                        |
| Quick actions                             | —                      | buttons: Paste statement, Add transaction, Update balance     |

**Default layout for new users**: Owed this month · Net worth · Next payments · Budgets · Cash-flow forecast · Recent transactions.

The same drag-to-reorder edit mode is used on the **Balances** page (accounts) and for the **category list**.

---

## 5. Statement Paste-Import

### 5.1 Flow

1. Choose the account, or let the app detect it from the text.
2. Paste the statement into a large text box.
3. `POST /api/imports/preview` parses the text **without saving** and returns header info, rows, suggested categories, duplicates and the total check.
4. The preview table lets the user edit, split, re-categorise or untick rows.
5. **Total check**: sum of rows vs the statement total; the difference is highlighted if they don't match.
6. **Duplicates** (same account + date + merchant + amount) are flagged and unticked by default.
7. `POST /api/imports` saves the rows, creates or updates the Bill for that payment date, and runs subscription detection.

### 5.2 Reference format: 横浜バンクカード VISA (Web明細)

Header fields:

| Label in statement              | Maps to                          | Example                       |
| ------------------------------- | -------------------------------- | ----------------------------- |
| お支払い日                      | `Bill.paymentDate`               | 2026年12月10日 → `2026-12-10` |
| お支払い合計額                  | `Bill.totalAmount` (total check) | 138,377円 → `138377`          |
| カード名称                      | detect the Account               | 横浜ﾊﾞﾝｸｶｰﾄﾞ VISA             |
| 金融機関 / 支店 / 科目          | the linked bank account          | 横浜銀行 / 葉山支店 / 普通    |
| card line `4531-38**-****-****` | masked number only               | never store the full number   |
| ＜お支払金額総合計＞            | second total check               | 138,377                       |

Transaction row columns (tab-separated):

```
mark | ご利用日 | ご利用店名 | ご利用金額 | 支払区分 | 今回回数 | お支払い金額 | (総額) | (手数料) | 現地通貨額 | 略称 | 換算レート | 換算日 | 備考
```

| Column                                  | Handling                                                                                                                                     |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `#` / `B#`                              | row marker → `sourceFlag`                                                                                                                    |
| ご利用日 `26/10/18`                     | YY/MM/DD → `2026-10-18`; year resolved relative to the payment date (a January bill can contain December dates of the previous year)         |
| ご利用店名                              | NFKC-normalised (`ＪＲ` → `JR`, `１` → `1`), trimmed; original kept in `merchantRaw`                                                         |
| ご利用金額 / お支払い金額               | commas removed → integer yen; お支払い金額 is what counts toward the bill                                                                    |
| 支払区分 / 今回回数                     | 1 = one-time; other codes → installments / revolving                                                                                         |
| 現地通貨額 / 略称 / 換算レート / 換算日 | `15.24 USD @ 163.961 on 10/19` → original amount, currency, rate, date; stored on the transaction as information only, never used to convert |
| 備考 `◎`                                | `noteFlag`                                                                                                                                   |

Cardholder section lines (`◯◯ 様 ご利用分 …`) are used only to tell main and family cards apart; **the name is not stored**.

**Check with the sample statement:** 32 rows (11 domestic, 21 foreign), sum **¥138,377** = お支払い合計額 ✅

### 5.3 Auto-categorisation

User rules first, then built-in rules; the first match wins.

| Merchant contains                                  | Category → Subcategory                  |
| -------------------------------------------------- | --------------------------------------- |
| ネットフリックス, SPOTIFY, Amazonプライム          | Subscriptions → Streaming / Memberships |
| モバイルSuica, LYFT                                | Transport → Train top-up / Rideshare    |
| まいばすけっと, TRADER JOE, VONS, 7-ELEVEN         | Food → Groceries / Convenience store    |
| IN-N-OUT, CHIPOTLE, TACOS, RESTAURANT, COFFEE BEAN | Food → Eating out / Café                |
| CDエナジー, 電力, ガス, 水道                       | Utilities                               |
| 自動車                                             | Transport → Car                         |
| BARNES & NOBLE                                     | Shopping → Books                        |
| Any foreign-currency row                           | suggest a `#travel` tag                 |

When the user changes a category in the preview, offer **"Always categorise ◯◯ as …?"** → saved as a `CategoryRule`.

### 5.4 Parser design

- Each format is a **pure function module** in `backend/src/parsers/`: `detect(text): boolean` and `parse(text): ParsedStatement`. No Prisma, no HTTP, so each one is unit-tested with sample text.
- Planned formats: Yokohama Bank Card VISA → PayPay Card → PayPay app history → generic CSV with column mapping.

---

## 6. Data Model (Prisma)

Rules from the template: `cuid` IDs, every user-owned model has `userId` + `@@index`, `onDelete: Cascade` from `User`, `@@map` to snake_case table names. **Money is stored as integers in the currency's smallest unit** (JPY = yen, USD = cents) to avoid floating-point errors; the number of decimals per currency lives in `shared/src/currency.ts`.

```prisma
enum AccountKind { BANK EMONEY CASH CREDIT_CARD SAVINGS OTHER }
enum Direction   { IN OUT }
enum PaymentType { ONE_TIME INSTALLMENT REVOLVING }
enum BillStatus  { UPCOMING PAID OVERDUE }
enum Frequency   { MONTHLY YEARLY WEEKLY }
enum SubStatus   { SUGGESTED ACTIVE DISMISSED CANCELLED }

model User {
  // ...template fields...
  language       String  @default("ja")
  mainCurrency   String  @default("JPY")   // ISO 4217, chosen by the user
  monthStartDay  Int     @default(1)
  theme          String  @default("auto")
}

model AccountGroup {
  id        String @id @default(cuid())
  userId    String
  name      String
  sortOrder Int
  @@index([userId])
  @@map("account_groups")
}

model Account {
  id                 String      @id @default(cuid())
  userId             String
  groupId            String?
  kind               AccountKind
  customKindLabel    String?     // "Crypto", "Points"...
  name               String
  institution        String?
  last4              String?
  currency           String      @default("JPY")
  color              String
  icon               String
  sortOrder          Int
  includeInTotal     Boolean     @default(true)
  includeInForecast  Boolean     @default(true)
  archived           Boolean     @default(false)
  closingDay         Int?        // cards
  paymentDay         Int?        // cards
  linkedAccountId    String?     // card -> bank account that pays it
  @@index([userId])
  @@map("accounts")
}

model BalanceSnapshot {
  id        String   @id @default(cuid())
  userId    String
  accountId String
  amount    Int      // smallest unit of the account's currency
  takenAt   DateTime @default(now())
  @@index([userId, accountId, takenAt])
  @@map("balance_snapshots")
}

model Category {
  id        String    @id @default(cuid())
  userId    String
  parentId  String?
  name      String
  color     String
  icon      String
  direction Direction
  sortOrder Int
  @@index([userId])
  @@map("categories")
}

model Transaction {
  id               String      @id @default(cuid())
  userId           String
  accountId        String
  date             DateTime    @db.Date
  merchant         String
  merchantRaw      String?
  amount           Int         // in the account's currency, smallest unit
  direction        Direction
  categoryId       String?
  paymentType      PaymentType @default(ONE_TIME)
  installmentNo    Int?
  installmentTotal Int?
  originalAmount   Int?
  originalCurrency String?
  fxRate           Decimal?    @db.Decimal(14, 6)  // as printed on the statement; display only
  fxDate           DateTime?   @db.Date
  billId           String?
  importBatchId    String?
  subscriptionId   String?
  sourceFlag       String?
  noteFlag         String?
  note             String?
  tags             String[]
  @@index([userId, date])
  @@index([userId, accountId])
  @@map("transactions")
}

model TransactionSplit {
  id            String @id @default(cuid())
  transactionId String
  categoryId    String
  amount        Int
  @@map("transaction_splits")
}

model Bill {
  id          String     @id @default(cuid())
  userId      String
  accountId   String
  paymentDate DateTime   @db.Date
  totalAmount Int
  status      BillStatus @default(UPCOMING)
  paidAt      DateTime?
  @@unique([accountId, paymentDate])
  @@index([userId])
  @@map("bills")
}

model Recurring {
  id         String    @id @default(cuid())
  userId     String
  name       String
  amount     Int
  currency   String    @default("JPY")
  direction  Direction // IN = salary, OUT = rent
  frequency  Frequency
  dayOfMonth Int?
  accountId  String
  categoryId String?
  active     Boolean   @default(true)
  @@index([userId])
  @@map("recurring_items")
}

model PlannedItem {           // one-off items for the forecast
  id        String    @id @default(cuid())
  userId    String
  name      String
  amount    Int
  direction Direction
  date      DateTime  @db.Date
  accountId String
  @@index([userId])
  @@map("planned_items")
}

model Subscription {
  id               String    @id @default(cuid())
  userId           String
  merchantKey      String    // normalised merchant
  displayName      String
  amount           Int
  currency         String
  frequency        Frequency @default(MONTHLY)
  accountId        String
  status           SubStatus @default(SUGGESTED)
  lastChargedOn    DateTime? @db.Date
  previousAmount   Int?      // for the price-change badge
  @@unique([userId, merchantKey])
  @@map("subscriptions")
}

model Budget {
  id         String  @id @default(cuid())
  userId     String
  categoryId String? // null = overall budget
  currency   String  // defaults to the main currency; only transactions in this currency count
  limit      Int
  rollover   Boolean @default(false)
  @@unique([userId, categoryId, currency])
  @@map("budgets")
}

model CategoryRule {
  id         String @id @default(cuid())
  userId     String
  matchText  String
  matchType  String // "contains" | "regex"
  categoryId String
  priority   Int
  @@index([userId])
  @@map("category_rules")
}

model ImportBatch {
  id        String   @id @default(cuid())
  userId    String
  accountId String
  format    String   // "yokohama-visa", "paypay-card"...
  textHash  String   // hash only, the raw text is not kept
  rowCount  Int
  total     Int
  createdAt DateTime @default(now())
  @@index([userId])
  @@map("import_batches")
}

model WidgetLayout {
  id        String   @id @default(cuid())
  userId    String
  page      String   // "dashboard" | "balances"
  breakpoint String  // "mobile" | "desktop"
  items     Json     // [{ id, type, size, order, settings }]
  updatedAt DateTime @updatedAt
  @@unique([userId, page, breakpoint])
  @@map("widget_layouts")
}
```

(Relations and `@relation` lines are left out above for readability; every `userId` relates to `User` with `onDelete: Cascade`.)

---

## 7. API

All endpoints need login, return `{ data }` or `{ error }`, validate input with Zod schemas from `shared/`, and scope every query by `userId` (someone else's record → 404).

| Method & path                                                       | Description                                                      |
| ------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `GET/POST /api/accounts` · `PATCH/DELETE /api/accounts/:id`         | Accounts                                                         |
| `PUT /api/accounts/order`                                           | Save drag-and-drop order                                         |
| `POST /api/accounts/:id/balance`                                    | Record current balance (snapshot)                                |
| `GET /api/accounts/:id/balance-history`                             | Balance history                                                  |
| `GET/POST/PATCH/DELETE /api/account-groups`                         | Groups                                                           |
| `GET /api/balances/summary`                                         | Totals per account, per group and per currency (never converted) |
| `GET /api/currencies`                                               | Supported currencies with symbol and decimals                    |
| `GET/POST /api/transactions` · `PATCH/DELETE /api/transactions/:id` | Transactions (filters: date, account, category, tag)             |
| `POST /api/imports/preview`                                         | Parse pasted text, no save                                       |
| `POST /api/imports`                                                 | Save previewed rows                                              |
| `GET /api/bills` · `POST /api/bills/:id/pay`                        | Card bills, mark as paid                                         |
| `GET/POST/PATCH/DELETE /api/recurring`                              | Rent, salary, utilities                                          |
| `GET/POST/PATCH/DELETE /api/planned-items`                          | One-off forecast items                                           |
| `GET /api/subscriptions` · `PATCH /api/subscriptions/:id`           | List, confirm / dismiss / cancel                                 |
| `GET/POST/PATCH/DELETE /api/budgets` · `GET /api/budgets/progress`  | Budgets and progress for the current month                       |
| `GET /api/forecast?days=30`                                         | Daily projected balance + lowest point                           |
| `GET/POST/PATCH/DELETE /api/categories` · `/api/category-rules`     | Categories and rules                                             |
| `GET /api/reports/monthly?month=2026-12`                            | Income vs expenses, by category                                  |
| `GET/PUT /api/layouts/:page?breakpoint=mobile`                      | Widget layout                                                    |
| `PATCH /api/auth/me`                                                | Profile settings (language, main currency, month start, theme)   |

New error codes in `shared/src/api.ts`: `UNSUPPORTED_FORMAT` (422), `DUPLICATE_IMPORT` (409).

---

## 8. UI & Colour System

Colours are **design tokens in `frontend/src/styles/index.css` (`@theme`)**, never hard-coded in JSX (template rule).

| Token                                          | Colour              | Meaning                         |
| ---------------------------------------------- | ------------------- | ------------------------------- |
| `--color-income`                               | Green `#16A34A`     | money in                        |
| `--color-expense`                              | Coral red `#EF4444` | money out                       |
| `--color-owed`                                 | Amber `#F59E0B`     | card amounts due                |
| `--color-fixed`                                | Blue `#3B82F6`      | rent, utilities, subscriptions  |
| `--color-savings`                              | Violet `#8B5CF6`    | balances, money left, net worth |
| `--color-overdue`                              | Dark red `#B91C1C`  | overdue only                    |
| existing `page / surface / ink / muted / line` | Slate greys         | text, borders, backgrounds      |

- Each category and account also has its own soft colour + icon, chosen by the user.
- Amounts use tabular numbers so columns line up and are formatted by their own currency (`¥138,377`, `$15.24`); amounts in a currency other than the main one also show a small currency code chip (`USD`) so they're never mistaken for yen.
- Light and dark themes; contrast checked to WCAG AA.
- Widgets: rounded cards (`--radius-card`), one large number, a small label, optional mini chart.
- Mobile-first, bottom tab bar: **Home · Balances · Transactions · Import · More** (More = Bills, Budgets, Forecast, Subscriptions, Categories, Settings).

---

## 9. Folder Structure

Follows the template's rules: features never import each other; `app/` composes them.

```
shared/src/
  account.ts  transaction.ts  import.ts  bill.ts  budget.ts  recurring.ts
  subscription.ts  forecast.ts  layout.ts  currency.ts  api.ts  auth.ts

backend/src/
  parsers/            yokohama-visa.ts, paypay-card.ts, normalize.ts (+ *.test.ts)
  services/           accounts, balances, transactions, imports, bills, recurring,
                      subscriptions (detection), budgets, forecast, categories, layouts
  controllers/  routes/   one file per service, registered in routes/index.ts
backend/tests/        *.api.test.ts per resource; imports test uses the sample statement

frontend/src/
  features/
    accounts/        balances page, balance update form, drag-to-reorder list
    transactions/    list, filters, edit, split
    imports/         paste box, preview table, total check
    bills/  budgets/  forecast/  subscriptions/  recurring/  categories/  settings/
    widgets/         grid, edit mode, gallery, resize, layout API (dnd-kit)
  app/
    widget-registry.tsx   maps widget type -> component from each feature
    routes/               dashboard, balances, transactions, import, bills, ...
```

`widget-registry.tsx` lives in `app/` because it is the only place allowed to combine components from several features. The `widgets` feature only knows about grid positions and sizes; it receives the widget components from `app/`.

---

## 10. Suggested Extras (later)

- **Trip mode**: group foreign spending into a trip (e.g. _LA, Oct 2026: ¥82,931 over 10 days_)
- **Installment / revolving tracker**: payments left and total remaining
- **Savings goals** with progress widgets
- **Shared expenses / IOUs** with friends
- **Receipt photos** attached to transactions
- **Export** CSV / Excel / PDF, full JSON backup and restore
- **Year-end summary** (e.g. medical expenses for 医療費控除)
- **PWA**: install on the iPhone home screen, app lock with PIN / Face ID

---

## 11. Roadmap

| Phase                     | Scope                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **0 — Setup**             | Clone template, remove `todos`, add profile fields (incl. main currency picker at sign-up), colour tokens          |
| **1 — Money places**      | Accounts, groups, balances + snapshots, main currency + per-account currencies, Balances page with drag-to-reorder |
| **2 — Transactions**      | Manual transactions, categories, splits, tags                                                                      |
| **3 — Import**            | Yokohama VISA parser, preview, total check, duplicates, auto-categories, rules                                     |
| **4 — Bills & recurring** | Card bills, mark as paid, rent / salary / recurring items                                                          |
| **5 — Widgets**           | Widget grid, edit mode, gallery, resize, saved layouts, first 8 widgets                                            |
| **6 — Insight**           | Subscriptions (from imports), budgets, cash-flow forecast + their widgets                                          |
| **7 — PayPay**            | PayPay Card and PayPay app history parsers                                                                         |
| **8 — Polish**            | Dark theme, JA/EN, export, remaining widgets                                                                       |

---

## 12. Definition of Done

**Import**

- [ ] Pasting the sample 横浜バンクカード statement gives exactly 32 rows; sum ¥138,377 = お支払い合計額
- [ ] Payment date 2026-12-10 creates one Bill; pasting again creates zero duplicates
- [ ] Foreign rows keep original amount, currency, rate and conversion date
- [ ] Cardholder name and full card number are never stored

**Balances**

- [ ] A user with main currency JPY and a USD bank account sees `¥…` and `$…` totals separately; nothing is converted
- [ ] Changing the main currency in Settings changes defaults and formatting but no stored amount
- [ ] Updating PayPay's balance creates a snapshot and updates the total

**Widgets**

- [ ] Widgets can be dragged, resized, added and removed with touch, mouse and keyboard
- [ ] The layout is saved per user and appears the same after logging in on another device

**Subscriptions / Budgets / Forecast**

- [ ] After the sample import, Netflix, Spotify and Amazon Prime are suggested (¥3,270 / month)
- [ ] Budget bars change colour at 75% and 100%
- [ ] The forecast's lowest point matches a hand calculation for a test user

**Template quality bar**

- [ ] `npm test`, `npm run typecheck`, `npm run lint` all pass
- [ ] Every list/widget handles loading, error and empty states

---

## 13. Open Questions

1. Should the dashboard layout be shared between phone and desktop, or separate per screen size (the model above allows separate)?
2. Should card balances on the Balances page be negative (owed) or shown in a separate "Owed" section?
3. Is this only for you, or will others in your household use it?
