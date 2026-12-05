# TIKE FOOTWEAR Express backend

This is a separate Express API. It does not replace the React app, the Spring Boot backend, or the existing Razorpay server.

## Setup

From this folder, install dependencies and create your private environment file:

```powershell
npm install
Copy-Item .env.example .env
```

Open `.env` and enter the MySQL username and password for the existing `totime_footwear` database. Set `JWT_SECRET` to a random secret of at least 32 bytes. The file is ignored by Git. Do not commit it or put credentials in source code.

Start the API:

```powershell
npm start
```

The API listens on port 5000 by default.

## Endpoints

- `GET http://localhost:5000/api/health` checks that Express is running.
- `GET http://localhost:5000/api/db-test` checks MySQL access and confirms the selected database is `totime_footwear`.

The database check only runs `SELECT DATABASE()`. Schema changes remain owned by Spring Flyway migrations V1 through V6. V5 adds inventory movement history and records the existing quantities as opening balances without changing stock. V6 creates the single-row `store_settings` table and carries forward current website and checkout defaults.

Store settings use `GET /api/settings` for public display and `GET /api/admin/settings` / `PUT /api/admin/settings` for ADMIN-only management. Payment gateway secrets are not stored in or returned by this settings API. Checkout reads the stored service/payment switches, delivery charge, free-delivery threshold, and delivery estimate on the server.

## Admin inventory

Admin inventory routes are mounted under `/api/admin`: `GET /inventory/stats`, `GET /inventory`, `GET /inventory/movements`, `POST /inventory/variants`, and `PUT /inventory/:inventoryId`. They require an ADMIN bearer token. Stock adjustments, checkout deductions, and eligible cancellation restocks are recorded transactionally in `inventory_movements`.

Sales reports are available at `GET /api/admin/analytics?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD&granularity=day|week|month`. The date range applies to trends, order/payment breakdowns, product performance, and customer acquisition/spending. Revenue totals use captured payment records; UPI is included only when verification is `VERIFIED`. CSV exports are available at `/api/admin/analytics/export/sales.csv`, `/orders.csv`, and `/inventory.csv`; the inventory export contains current stock plus movement totals for the selected dates.

Product administration also provides `GET /api/products/admin/list` for active and inactive products. Admin image management routes use `/api/products/:id/images`; image uploads accept JPEG, PNG, or WebP up to 5 MB and are stored under `backend-express/uploads/products`.

## Authentication endpoints

- `POST /api/auth/register` accepts `{ "name", "email", "phone", "password" }`. It always creates a `CUSTOMER`, hashes the password with bcrypt, and returns HTTP 409 when the email is already used. Any submitted `role` field is ignored.
- `POST /api/auth/login` accepts `{ "email", "password" }` and returns a short-lived bearer JWT. Invalid credentials return HTTP 401.
- `GET /api/auth/me` requires `Authorization: Bearer <token>` and returns only the account id, name, email, phone, and role.
- `GET /api/admin/health` is a small protected example route. It requires a valid token and an account whose current database role is `ADMIN`; customer tokens receive HTTP 403.

## First admin account and security notes

Public registration always creates a `CUSTOMER`; role fields in registration requests are not accepted as a way to set privileges. There is no public role-update endpoint. The first administrator is created only by the server-side CLI below. It hashes the password with the same `bcryptjs` cost (12) used by registration, stores no plaintext password, and takes a MySQL advisory lock so concurrent runs cannot create duplicate first admins. It refuses to promote an existing customer or create a second admin. Running it again for the same existing admin is safe and makes no changes.

From this folder, run:

```powershell
npm run provision:admin
```

The command prompts for the name and email and accepts the password without echoing it; it asks for the password twice. It reads the database connection from this folder's `.env`. Alternatively, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the current process environment before running the same command. Do not pass a password as a command-line argument or commit it to a file. For PowerShell, the password can be entered without echo using:

```powershell
$env:ADMIN_NAME = Read-Host 'Admin full name'
$env:ADMIN_EMAIL = Read-Host 'Admin email'
$securePassword = Read-Host 'Admin password' -AsSecureString
$env:ADMIN_PASSWORD = [Net.NetworkCredential]::new('', $securePassword).Password
npm run provision:admin
Remove-Item Env:ADMIN_NAME, Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD
Remove-Variable securePassword
```

Only an active account with the database role `ADMIN` can use `/api/admin/*`; customer tokens are checked against the current database role on every request. The frontend redirects unauthenticated users to login and customers away from `/admin`, while the backend independently enforces authorization. Login is limited to 10 failed attempts per client IP within 15 minutes. This limiter is process-local, so production deployments with multiple API instances should enforce the same limit at a shared proxy or distributed rate-limit store. Tokens expire according to `JWT_EXPIRES_IN` (15 minutes by default); logout removes the browser's session token, and account disablement takes effect on the next API request. There is no password-reset flow or server-side token revocation list in the current implementation.

Database privilege audit: the configured backend connection currently authenticates as MySQL `root@localhost` with global privileges and `WITH GRANT OPTION`. This is broader than the API needs and is a remaining deployment risk. Create a dedicated local MySQL account with a strong password and only `SELECT, INSERT, UPDATE, DELETE` on `totime_footwear.*`, update `DB_USER`/`DB_PASSWORD` in this folder's ignored `.env`, and keep schema migrations on the separately controlled migration connection. The backend does not need permission to create users, alter tables, or administer MySQL. Do not revoke global privileges from the existing root account as part of this application change.

The authentication API selects password hashes only for login and compares them with bcrypt; `/auth/me`, admin customer records, and other user-facing responses return allowlisted identity fields. Queries use MySQL placeholders for values; dynamic SQL fragments in list/report endpoints are composed from fixed allowlists or validated filter clauses. Customer cart, address, order, notification, and payment endpoints require a customer token and scope records by its user id. Internal order notes are returned only by admin order endpoints.

The API reuses the existing `users` table. Registration writes `email`, `password_hash`, `full_name`, `phone`, `role`, and `account_status`; a unique email constraint prevents duplicate accounts. Public registration always creates a customer. Admin endpoints never select or return password hashes.

Customer administration requires an ADMIN bearer token:

- `GET /api/admin/customers` accepts `search`, `dateFrom`, `dateTo`, `status`, `page`, and `limit` filters.
- `GET /api/admin/customers/:id` returns safe profile fields, saved addresses, and linked order history.
- `PUT /api/admin/customers/:id/status` accepts `{ "isActive": true }` or `{ "isActive": false }`.
- `GET /api/admin/orders/:id` returns customer contact, delivery snapshots, items, expected delivery, payment review details, and status history.
- `PUT /api/admin/orders/:id/note` accepts `{ "internalNote": "..." }`; notes are admin-only.
- `GET /api/admin/orders` accepts `status`, `search`, `page`, and `limit`; search matches order id/number and customer name, email, or phone.
- `PUT /api/admin/orders/:id/payment` accepts `VERIFY_UPI`, `REJECT_UPI`, or `MARK_COD_PAID`; it is admin-only and validates payment method/status transitions.
- `GET /api/admin/dashboard-stats` returns order counts, captured revenue, pending UPI verification, and pending COD collection from MySQL.
- `GET /api/notifications` and `PUT /api/notifications/:id/read` let a signed-in customer read their own order/payment notifications.

Customer administration reuses `users`, `addresses`, `orders`, `order_items`, and `payments`. Customer order history is restricted to the authenticated account's `user_id`.

## Categories and products

Public reads:

- `GET /api/categories` and `GET /api/categories/:id` return active categories.
- `GET /api/products` returns active products with category, sizes, colours, images, available stock, and active status.
- `GET /api/products/:id` returns the same details for one active product.
- `GET /api/products/featured` returns HTTP 501 because the existing products table has no featured column.

Product list filters are query parameters: `search`, `categoryId`, `priceMin`, `priceMax`, `size`, `sizeSystem` (`UK`, `US`, or `EU`), `color`, `sort` (`newest`, `price_asc`, or `price_desc`), `page`, and `limit` (up to 50). Filtering uses `EXISTS` checks for sizes and colours, so products do not duplicate when they have multiple variants or images.

Admin writes use the existing bearer JWT and require the account's current database role to be `ADMIN`:

- Categories: `POST /api/categories`, `PUT /api/categories/:id`, and `DELETE /api/categories/:id`.
- Products: `POST /api/products`, `PUT /api/products/:id`, and `DELETE /api/products/:id`.

Category bodies use `name`, optional `slug` (generated from the name when omitted), `description`, and optional `parentCategoryId`. Product bodies use `name`, `price`, and optional `slug`, `description`, `categoryId`, `audience`, `material`, `compareAtPrice`, and `isActive`. Both update endpoints accept partial updates. Product `price` is stored in the existing `base_price` column.

Delete endpoints are soft deletes: they set `is_active` to false and preserve product, category, image, inventory, and historical references. Deactivating a category does not delete its products; products assigned to an inactive category are hidden from public product reads. All database input values are parameterized, and sort expressions are selected from a fixed allowlist.

## Cart, addresses, checkout, and orders

These routes require a CUSTOMER bearer token:

- `GET /api/cart`, `POST /api/cart`, `PUT /api/cart/:id`, `DELETE /api/cart/:id`, and `DELETE /api/cart`.
- `GET /api/addresses`, `POST /api/addresses`, `PUT /api/addresses/:id`, and `DELETE /api/addresses/:id`.
- `POST /api/orders`, `GET /api/orders`, and `GET /api/orders/:id`.

Add a cart variant with `{ "productId": "…", "sizeId": "…", "colorId": "…", "quantity": 1 }`. Update quantity with `{ "quantity": 2 }`. The API finds the matching inventory row, checks available stock, and reads its price from MySQL; frontend price or subtotal fields are rejected.

Address requests use `recipientName`, `phone`, `addressLine1`, `city`, `state`, and `postalCode`, with optional `addressLabel`, `addressLine2`, `locality`, `countryCode`, and `isDefault`. The first address defaults to the default delivery address unless the request explicitly sets `isDefault`.

Checkout uses a saved shipping address and `paymentMethod`. The method can be `COD` or `UPI` (COD is the default). Manual UPI checkout requires a `paymentReference` up to 80 characters; it remains pending for administrator verification and is not treated as captured. COD also remains pending until an administrator records collection. Checkout locks the customer cart and inventory, saves address and item snapshots, decrements stock, records payment, and clears the cart in one MySQL transaction. New orders receive a seven-calendar-day delivery estimate.

Admin order routes require an ADMIN bearer token: `GET /api/admin/orders`, `GET /api/admin/orders/:id`, and `PUT /api/admin/orders/:id/status` with `{ "status": "CONFIRMED" }`. Allowed transitions are `PENDING → CONFIRMED/CANCELLED`, `CONFIRMED → PROCESSING/CANCELLED`, `PROCESSING → SHIPPED/CANCELLED`, `SHIPPED → DELIVERED/RETURNED`, and `DELIVERED → RETURNED`. Cancelling an unpaid order restores its inventory. Payment rows are retained; a paid or authorized order cannot be cancelled until a refund or void flow exists.

## Payment integration status

Checkout supports COD and manual UPI/GPay reference entry. The website displays the configured business payment number. UPI submissions remain pending until an administrator verifies them. Razorpay routes remain separate and are not used by storefront checkout.
