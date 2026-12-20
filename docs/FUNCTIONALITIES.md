# Functionalities

What the app does today, screen by screen. Everything is whole yen. Use this as the brief for a custom (Figma) UI; the API behind each item is in [`backend/README.md`](../backend/README.md).

## 1. Account and access

- **Sign up / log in** with email and password (password 8-72 characters). The session is an httpOnly cookie, so the page never handles a token.
- **Log out** from the header.
- **Login protection:** 5 wrong passwords lock that email for 15 minutes (the message says how long). Unknown emails lock the same way. Also 10 attempts per IP per 15 minutes.
- Guests are sent to the login screen; logged-in users who open `/login` go to Home.
- Each user only ever sees their own data.

## 2. Home: see where you stand

- **"What you have"**, shown big: the total of all your accounts.
- **Accounts** (bank, savings, cash, other): add, rename, remove, and type a new balance. Balances change only when you type them. Spending and income never touch them.
- **Month switcher** (the chosen month lives in the URL, so it can be bookmarked and the back button works).
- **Month summary:** Came in, Spent, and Saved (or Overspent when spending beat income).
- **Spending calendar:**
  - each day with spending shows its two biggest category emojis and the amount spent;
  - a pay day shows the income in green instead;
  - future days are hatched, today has a ring, and each week row has a weekly total;
  - hovering a day (desktop) previews it;
  - tapping a day opens the day sheet.
- **Day sheet:** that day's purchases and income. Edit or delete any entry, or add spending for that day.

## 3. Add: get money data in

- **Paste a statement:** copy the list from the Yokohama VISA or PayPay card site and paste it. The app detects which card it is, reads every row, guesses a category from the shop name and imports.
  - the result says how many rows were found, added and skipped, and the total added;
  - pasting the same statement again adds nothing;
  - two real purchases with the same shop, day and amount are both kept;
  - refunds and cancellations on the Yokohama statement are handled;
  - text that is not one of these statements is rejected with a clear message.
- **Add spending by hand** for things not on a card (cash, bank transfers): date, what it was, amount, category, optional note.
- **Add income** by hand: date, label (defaults to Salary), amount.

## 4. Income

- List of what came in for the chosen month (past months too).
- Add, edit and delete entries.

## 5. Insights: spot habits

- **Habits to watch:** delivery, convenience stores, cafés and eating out, each with a total and a count, biggest first (zero ones included so the list is stable).
- **Where it went:** every category as a bar, biggest first.
- **Biggest places:** the top 5 shops by amount.
- **Small purchases:** how many purchases under ¥1,000 and what they add up to.
- **Weekdays:** which days of the week you spend most.
- **Biggest day** of the month and the **average per day so far**.
- **Last six months:** income against spending.

## 6. Spending categories

14 fixed categories (Delivery, Convenience stores, Cafés & drinks, Eating out, Groceries, Transport, Shopping, Health, Fun, Subscriptions, Apartment, Bills, Investing, Other). The first four are the "habit" categories. Imports pick one from the shop name; you can change it on any entry. Unknown shops land in Other.

## 7. States every screen handles

Loading, empty (a new user has nothing yet) and error. Forms show field-level messages from the server.

## 8. Not in the app (on purpose)

- No bank connection and no automatic balance changes.
- One currency (yen), no conversion.
- No budgets, subscriptions view or forecast. These were in an earlier version and were removed to keep the app simple. They can come back if you want them.
- No sharing between users.

## 9. Platform

Phone first (375px), works on desktop. React + Vite frontend, Express API, PostgreSQL. Deployed with the included Dockerfile and `railway.json` (the API also serves the built frontend in production).
