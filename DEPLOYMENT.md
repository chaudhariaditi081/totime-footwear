# TIKE FOOTWEAR deployment notes

The React app and Express API can run on one Node web service. The frontend already uses same-origin `/api` requests, and Express can serve the production Vite build when `SERVE_FRONTEND=true`.

## Build and start commands

Run these from the repository root on a Node host:

```sh
npm ci
npm run build
npm --prefix backend-express ci
npm --prefix backend-express start
```

Configure the service to run the build commands during deployment and the start command at runtime. Set `SERVE_FRONTEND=true`; the host supplies `PORT`.

## Required server environment

Set these in the hosting dashboard's secret/environment settings. Never put production values in Git:

- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`: a reachable production MySQL database and a dedicated API user with only `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on the application database.
- `JWT_SECRET`: a newly generated random secret of at least 32 bytes, unique to production.
- `JWT_EXPIRES_IN`: optional; defaults to `15m`.
- `SERVE_FRONTEND`: `true`.
- `PUBLIC_SITE_URL`: the public HTTPS origin (for canonical sitemap URLs and `robots.txt`).
- `CORS_ORIGIN`: optional for the single-origin site; configure the exact storefront origin if external browser origins must call the API.
- Razorpay environment variables only if Razorpay is explicitly enabled; the current storefront's manual UPI/COD flow does not need them.

## Database and files that need owner decisions

The API requires the MySQL schema from Flyway migrations V1 through V6. Apply them using the existing Spring backend's migration process, against the production database, before starting Express. Do not point the public service at `localhost` or the developer machine's MySQL server.

This workspace has no connected hosting account or production database. The existing local database contains customer/order data, so it should not be copied to a public host without the owner's explicit decision and a protected backup/transfer. Choose either an empty demo database (then add catalogue data and provision an admin) or migrate the existing data.

Product images uploaded through the admin API are stored under `backend-express/uploads/products`. Production storage must persist this directory across restarts/deploys, or the upload controller must be moved to durable object storage. Many free web-service filesystems are ephemeral; do not deploy admin image uploads on one without persistent storage configured.

After the database is migrated and the API environment is set, run the documented `npm run provision:admin` command in a secure server-side environment to create the first admin. Enter the credentials yourself; do not put them in this repository or send them in chat. Configure the store's real contact, UPI, delivery, and policy values in the admin settings before sharing the public link.

## Deployment check

After the host is configured, check `/api/health`, `/api/db-test`, the storefront routes (`/`, `/shop`, `/product/<id>`), customer registration/login, and `/admin` with both signed-out and admin sessions. Confirm uploads survive a service restart before relying on image management.
