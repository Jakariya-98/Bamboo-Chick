# Start Bamboo Chick

Use Node.js 24 and a transaction-capable MongoDB replica set or Atlas cluster. For a fresh local store, complete the database setup below before starting the app. The included local configuration connects to port 27017 on 127.0.0.1. From the project directory run

```sh
npm ci
npm ci --prefix server
npm ci --prefix client
npm run dev
```

Open http://localhost:5173. The API listens on port 5000. To populate an empty catalogue with the original eight sample products, run `npm run seed`. The command leaves existing products and staff accounts intact.

## Configure local environment safely

The repository includes `.env.example` with non-secret local defaults. In Windows Command Prompt, copy it with `copy .env.example .env`; in macOS/Linux, use `cp .env.example .env`. Put any local MongoDB or email credentials only in your private `.env` file. The root `.gitignore` excludes `.env` and private key files. Confirm before committing with `git check-ignore -v .env`.

For deployment, set `MONGO_URI`, `JWT_SECRET`, `RESEND_API_KEY`, and other private values in the hosting provider's secret settings, not in GitHub. Use an Atlas database user scoped to the app database and allowlist only the app host's outbound IP. Do not use `0.0.0.0/0` for production access.

## Create the first staff account

The storefront no longer shows a staff sign-in link. Open `/login` (or `/seller/login`, `/admin/login`) on the seller or admin subdomain. An empty staff database opens **Create account** automatically. Choose Admin or Seller, enter the email and password, and submit. The OTP page shows a command with the current challenge ID.

Each verification code is emailed to the address entered on the form, to the seller or admin Google account. The API sends the message through Resend, configured in the root `.env` with `RESEND_API_KEY` and `MAIL_FROM`. The API only reports success once Resend accepts the message, and the verification page then asks for the code. Registration codes last 200 seconds. Password recovery codes last 100 seconds. `MAIL_FROM` must be a sender address that Resend allows. The default `onboarding@resend.dev` only delivers to the email address of the Resend account owner, so use a verified domain sender for other staff addresses.

An operator can still read a code over SSH with `node server/scripts/staff-code.js <challenge-id>` as a fallback, but this is not needed when email is working.

The API and the operator command must use the same database and signing key. A fresh installation generates its own private `.staff-key` in the project directory on first use. Preserve that key, the MongoDB data and `server/uploads` between releases. For multiple API instances, set the same private JWT_SECRET on each host. SSH accounts and hostnames belong to the deployment.

## Manage images and receipts

Upload product photographs under **Seller → Price & stock**. The scrolling materials gallery uses the first photo of up to ten products and appears when at least two products have photos. **Seller → Homepage slider** controls the ordered featured products and optional separate slide photographs. Admins can change homepage and login photography under **Site images**.

Guest receipts and customization quotations belong to the browser profile used to place the order or request. Use **My orders & receipts** in the top menu beside Journal to reopen an order and **Print / save PDF** to keep an independent copy. Customization quotations are listed under **My quotations**.

## Database requirement for order integrity

Checkout and cancellation write the order and its stock changes in a MongoDB transaction. Use a replica set (a single-node replica set is sufficient locally) or a transaction-capable Atlas cluster. For a new local database, start mongod with its normal data directory and the additional option `--replSet rs0`. In mongosh run `rs.initiate()` once, wait for a primary, and then start the API. Keep using the existing database name for upgrades. A standalone mongod cannot commit these transactions.

Until a courier is selected, packed cancellations stay pending. Record a courier outcome in Seller → Order slips only after the courier independently confirms it. Enter its reference; the system records the seller and time. There is no live carrier connection.
