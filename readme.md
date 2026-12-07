# Bamboo Chick

Bamboo Chick is a storefront for bamboo curtains, lamps, crafts and decorations. Shoppers can search the product catalogue, inspect product photographs, choose a size and place cash-on-delivery orders. Checkout shows delivery, installation, discounts and VAT before purchase. The printable receipt includes the order number and expected delivery date.

Shoppers can customize any curtain from its product page: choose standard or custom measurements, finish, border, background and rolling system, calculate an indicative estimate and submit a quotation request without an account. Quotations are followed under **My quotations**, and a private email link lets the shopper accept a formal quotation. A private browser token connects the shopper’s guest receipts and quotations to that browser profile.

Sellers manage products, prices, stock, orders, custom requests, blogs and the rotating homepage showcase. Administrators manage site photography, About content, staff and reporting. A staff-only image inventory at GET /api/images/usage reports the current homepage, login, slider and product image assignments.

The React storefront uses Vite. The Express API stores records in MongoDB and saves uploaded media on the API host. The application supports one administrator and three sellers. Staff registration and password recovery require a five-digit code that an authorized operator retrieves on the server.

## Customization orders (merged from v10)

A buyer's **Customize** request is stored as a customization order (`BQ-…`). It now follows one complete path:

- **Seller → Customization requests** (and **Admin → Custom orders**) lists every request. The seller either **approves** it by publishing a formal quotation, or **rejects** it with a reason. Later steps (In production, Ready, Dispatched, Installed, Completed) are moved from the same card, and each order has a printable slip.
- **Buyer → My orders → Custom orders** lists the slip for each request, shows the quotation, lets the buyer accept it, and lets the buyer **cancel** until production starts.
- **Notifications:** new requests, acceptances and cancellations notify the seller and admin; approvals, rejections and status changes notify the buyer's browser through the bell. The bell shakes when something new arrives.
- **Admin → Custom rates** edits the estimator rates (stored in the database; defaults apply until changed).
- Guest buyers can also cancel a standard order from the browser that placed it (a Pending order becomes a cancellation request that the seller approves or rejects under Seller → Cancellations; Packed/Shipped waits for courier confirmation).

## GitHub and secret handling

Copy `.env.example` to a local `.env` for development. Never commit `.env`, `.staff-key`, private keys, database dumps, or API keys. The repository ignores these files; verify with `git check-ignore -v .env`. Set production credentials only in the deployment provider's secret manager. Enable GitHub secret scanning and push protection when available. If a secret has ever been committed or shared, rotate it at its provider; deleting the file alone does not revoke it or remove it from Git history.
