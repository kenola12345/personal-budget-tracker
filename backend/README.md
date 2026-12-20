# Backend: Personal Finance Tracker API

Express 5 + Prisma 7 + PostgreSQL. Everything is whole yen (integers). What the app does, feature by feature: [`docs/FUNCTIONALITIES.md`](../docs/FUNCTIONALITIES.md). This file is the contract for anyone building a UI against it (for example a custom design made in Figma): what the API returns, what each screen needs, and what states to design.

## Run it

From the repo root:

```bash
npm install
cp backend/.env.example backend/.env   # set JWT_SECRET (32+ chars)
npm run db:up && npm run db:migrate && npm run db:seed
npm run dev                            # API http://localhost:3000, web http://localhost:5173
```

Seed logins: `alice@example.com` / `admin@example.com`, password `password123`. Tests: `npm test`.

## How the API behaves

- Base path `/api`. JSON in, JSON out.
- Success: `{ "data": ... }`. Failure: `{ "error": { "code", "message", "details?" } }` where `details` is `[{ field, message }]` so a form can show the message under the right input.
- Auth is an **httpOnly cookie**. The browser sends it automatically (`credentials: "include"` for cross-origin). The UI never sees or stores a token.
- Everything except `/api/health` and `/api/auth/*` needs a login (else `401 UNAUTHENTICATED`).
- Data is scoped to the logged-in user. Someone else's record answers `404`.
- Dates are `YYYY-MM-DD`, months are `YYYY-MM`. "Today" is Japan time (Asia/Tokyo).

| Code                  | Status | Show the user                                         |
| --------------------- | ------ | ----------------------------------------------------- |
| `VALIDATION_ERROR`    | 400    | field messages from `details`                         |
| `INVALID_CREDENTIALS` | 401    | "Email or password is incorrect"                      |
| `UNAUTHENTICATED`     | 401    | send to the login screen                              |
| `NOT_FOUND`           | 404    | "That no longer exists"                               |
| `EMAIL_TAKEN`         | 409    | sign-up only                                          |
| `UNSUPPORTED_FORMAT`  | 422    | pasted text is not a Yokohama VISA / PayPay statement |
| `RATE_LIMITED`        | 429    | login lockout, message says how long to wait          |

### Login protection

- 5 wrong passwords for an email locks that email for **15 minutes** (even the right password is refused). Unknown emails lock the same way so accounts can't be discovered.
- A good login resets the count. Plus 10 login/sign-up attempts per IP per 15 minutes.
- Design a locked state for the login screen: it shows the server's message and a disabled button is fine.

## Endpoints

| Method | Path            | Body / query                                   | Returns                |
| ------ | --------------- | ---------------------------------------------- | ---------------------- |
| POST   | `/auth/signup`  | `email, password (8-72), name`                 | `User` (sets cookie)   |
| POST   | `/auth/login`   | `email, password`                              | `User` (sets cookie)   |
| POST   | `/auth/logout`  | none                                           | clears cookie          |
| GET    | `/auth/me`      | none                                           | `User`                 |
| GET    | `/overview`     | `?month=YYYY-MM` (default: this month)         | `Overview` (see below) |
| GET    | `/accounts`     | none                                           | `Account[]`            |
| POST   | `/accounts`     | `name, kind, balance`                          | `Account`              |
| PATCH  | `/accounts/:id` | any of `name, kind, balance`                   | `Account`              |
| DELETE | `/accounts/:id` | none                                           | deleted                |
| GET    | `/expenses`     | `?month=YYYY-MM`                               | `Expense[]`            |
| POST   | `/expenses`     | `date, merchant, amount, category?, note?`     | `Expense`              |
| PATCH  | `/expenses/:id` | any of the above (`note` may be `null`)        | `Expense`              |
| DELETE | `/expenses/:id` | none                                           | deleted                |
| POST   | `/imports`      | `text` (the pasted statement)                  | `ImportResult`         |
| GET    | `/incomes`      | `?month=YYYY-MM`                               | `Income[]`             |
| POST   | `/incomes`      | `date, amount, label?` (label defaults Salary) | `Income`               |
| PATCH  | `/incomes/:id`  | any of `date, amount, label`                   | `Income`               |
| DELETE | `/incomes/:id`  | none                                           | deleted                |

Validation rules the UI should mirror: amounts are whole yen; expense and income amounts must be above 0; merchant 1-120 chars; account name 1-50; note up to 200; pasted text up to 200,000 chars.

## Data shapes

Source of truth: [`shared/src/finance.ts`](../shared/src/finance.ts) and [`shared/src/auth.ts`](../shared/src/auth.ts) (TypeScript types and Zod schemas, used by both sides).

```ts
Account  { id, name, kind: "CHECKING"|"SAVINGS"|"CASH"|"OTHER", balance, updatedAt }
Expense  { id, date, merchant, amount, source: "YOKOHAMA"|"PAYPAY"|"OTHER", category, note|null }
Income   { id, date, label, amount }
ImportResult { source, found, added, skipped, addedAmount, firstDate, lastDate }
```

**Balances are typed by hand.** Adding spending never changes an account balance. Design them as "what I have", not as a ledger.

### `GET /overview` (one call feeds Home and Insights)

```ts
{
  month, from, to, today,
  totalBalance,            // sum of all accounts: the big number on Home
  accounts: Account[],
  income, spent, saved,    // saved = income - spent, negative means overspent
  days: DaySummary[],      // only days with something in them
  byCategory, topMerchants (5), habits, // each { amount, count } biggest first
  littleBuys: { count, amount },        // purchases under ¥1,000
  biggestDay: { date, amount } | null,
  weekdays: number[7],     // spent per weekday, Sunday first
  perDay,                  // average per day so far
  months: { month, income, spent }[]    // last 6 months, oldest first
}
DaySummary { date, spent, income, count, categories: [top two category keys] }
```

### Categories

Fixed list of 14. Each has a `key`, label and emoji. The four marked **habit** are the "bad habits" the app highlights.

| Key           | Label              | Emoji | Habit |
| ------------- | ------------------ | ----- | ----- |
| delivery      | Delivery           | 🛵    | yes   |
| convenience   | Convenience stores | 🏪    | yes   |
| cafe          | Cafés & drinks     | ☕    | yes   |
| eating-out    | Eating out         | 🍽️    | yes   |
| groceries     | Groceries          | 🛒    |       |
| transport     | Transport          | 🚆    |       |
| shopping      | Shopping           | 🛍️    |       |
| health        | Health             | 💊    |       |
| fun           | Fun                | 🎬    |       |
| subscriptions | Subscriptions      | 📺    |       |
| apartment     | Apartment          | 🏠    |       |
| bills         | Bills              | 💡    |       |
| investing     | Investing          | 💰    |       |
| other         | Other              | 🧾    |       |

## Statement import

`POST /imports` auto-detects the card from the pasted text: **PayPay card** (contains "PayPayクレジット", rows `YYYY/M/D<TAB>merchant...`) or **Yokohama VISA** (tab rows starting `YY/MM/DD`). Each row becomes an expense with a guessed category. Pasting the same statement twice adds nothing (`skipped` counts them); two real purchases with the same shop, day and amount are both kept. Anything else answers `422 UNSUPPORTED_FORMAT`.

## Designing the UI in Figma

Screens the current app has, and the data each one reads:

| Screen    | Route       | Data                                                                                                      |
| --------- | ----------- | --------------------------------------------------------------------------------------------------------- |
| Login     | `/login`    | form: email, password. Design: error, locked, loading                                                     |
| Home      | `/`         | `totalBalance` + `accounts` (tap to edit), month switcher, income/spent/saved tiles, calendar from `days` |
| Day sheet | (dialog)    | that day's expenses (edit, delete, add) and income                                                        |
| Insights  | `/insights` | `habits`, `byCategory`, `topMerchants`, `littleBuys`, `weekdays`, `biggestDay`, `months`                  |
| Add       | `/add`      | tabs: paste statement (`ImportResult` summary), spending form, income form                                |
| Income    | `/income`   | month's incomes, add / edit / delete                                                                      |

Design for these states on every list or data component: **loading, empty, error**. A new user has no accounts, no spending and no income, so the empty Home matters most.

Calendar cell rules: past day with spending shows its top-two category emojis and `-¥` amount; a pay day shows `+¥` income in green instead; future days are hatched; today has a ring; days with nothing are blank. Phone (375px) is the primary size, and amounts must stay readable in a small square (compact form such as `-1.9K`, `+275.9K`).

Current tokens (in [`frontend/src/styles/index.css`](../frontend/src/styles/index.css)), so a Figma design can swap them or keep them:

| Token       | Value                 | Use                         |
| ----------- | --------------------- | --------------------------- |
| brand-600   | `#7c3aed`             | primary buttons, active nav |
| page        | `#f4f4f6`             | page background             |
| surface     | `#ffffff`             | cards                       |
| ink / muted | `#17171c` / `#6b6b78` | text                        |
| income      | `#16a34a`             | money in                    |
| spend       | `#9333ea`             | money out                   |
| warn        | `#f59e0b`             | habits to watch             |
| danger      | `#dc2626`             | errors                      |

Handing a design back: share the Figma link (or export frames) and name the screens above. Keep the page-level layout, but the API does not need to change unless the design needs data that is not listed here. If it does (say, a per-category budget), tell me and I'll add the endpoint.

## Code layout

`routes/` (URL + middleware) -> `controllers/` (HTTP only) -> `services/` (rules + Prisma). Statement parsers are pure functions in `parsers/`; the merchant-to-category guesser is `lib/categorize.ts`. See [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) and the root [`CLAUDE.md`](../CLAUDE.md).
