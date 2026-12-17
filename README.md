# HiLITE Boulevard Billing

GST counter billing for HiLITE Boulevard: Laravel 12 API (this folder) + React/Vite frontend (`web/`).

## Run locally

```bash
# 1. API: MySQL database "hilite_billing" (see .env)
php artisan migrate --seed          # tables, demo users, starter price list
php artisan serve --port=8010

# 2. Frontend (new terminal)
cd web
npm install
npm run dev                         # http://localhost:5175  (proxies /api → :8010)
```

## Demo logins (APP_ENV=local only)

| Role    | Login                  | Password |
|---------|------------------------|----------|
| Admin   | admin@hilite.local     | password |
| Manager | manager@hilite.local   | password |
| Cashier (Zone 1) | 9000000003    | password |
| Cashier (Zone 2) | 9000000004    | password |

The demo buttons on the login page appear only when `APP_ENV=local`. Change or disable these accounts before going live.

## What it does

- **Zones**: everything that existed first is Zone 1; Zone 2 was added with cashier "Counter 2". Each zone has its own items, bills (own bill prefix and numbering) and reports. Cashiers are locked to their zone; admin and manager pick a zone (or All zones) in the sidebar. Customers and coins are shared across zones. Manage zones in Settings → Zones.
- **Customer ID**: every customer has an ID like `HB-C00001` (from the database id). It is the main way to fetch a customer: type `HB-C00001`, `C1` or `1` in any customer search. Shown on receipts, coin slips, reports and the CSV export.

- **Login**: phone or email + password, roller-coaster video background (`web/src/assets/`).
- **New ride (billing screen)** (admin and cashier; managers don't bill; admin can add rides here with "+ Add ride"): category tabs, search (Enter adds first match), qty, discount (admin only), a "Collect Payment" popup with Cash (tendered + change), UPI (desk standee or dynamic QR from the shop UPI ID in Settings), Card and Mixed (UPI + Cash split), 80 mm receipt print.
- **Bills**: filter by date / mode / status, reprint, cancel with reason (manager/admin). Cashiers see only their own bills.
- **Items** (admin edits, manager views): price list with categories, GST rate and SAC/HSN. Prices are **GST inclusive**; tax is backed out per line and split into CGST + SGST.
- **Customers** (cashier & admin register; manager views): name, phone, address (required), email, birthday. Search by phone or name. Only registered customers can be billed; an unregistered phone on the billing screen offers "Register customer".
- **Coins**: recharge a customer's wallet (cash / UPI / card), redeem coins for rides (each ride has a coin price, set in Items), printable slips, full coin history. Admins can adjust coins with a reason. Coins per ₹1 is set in Settings.
- **Reports**: Customers & coins tab (new customers with CSV export of details, recharges by mode, rides redeemed, by cashier, unused coin balance) and net sales, discounts, GST by rate, payment mode, cashier, day, item-wise (CSV export, print).
- **Users / Settings** (admin): staff accounts and roles; business name, GSTIN, address and receipt footer.
- Bill numbers: `PREFIX/FY/00001`, restarting each April (e.g. `HB/26-27/00001`).
