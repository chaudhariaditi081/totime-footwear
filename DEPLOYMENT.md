# TIKE FOOTWEAR deployment

The storefront is deployed to Vercel. `render.yaml` defines the Express API as a Render Blueprint. The API connects to the Aiven MySQL service using TLS.

## 1. Prepare Aiven MySQL

- Create a dedicated application database, for example `tike_footwear`.
- Create an Express service user limited to `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
- Create a separate migration user with the schema privileges needed by Flyway.
- Download the Aiven project CA certificate from the MySQL service overview.
- Keep usernames, passwords, and certificate contents out of Git and chat.

The V1–V6 Flyway migrations create the schema. They do not import the existing product catalogue, inventory, or product images. Restore/import those records or add the real products after the schema is ready.

## 2. Create the Render API

In Render, choose **New → Blueprint**, connect this GitHub repository on `main`, and apply the Blueprint. It uses `backend-express`, `npm ci`, and `npm start`; Render supplies `PORT`.

During the first Blueprint setup, enter the Aiven values for `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. Set `DB_SSL_CA` to the full PEM text of the downloaded Aiven CA certificate. `DB_SSL` is enabled in the Blueprint, and Render generates `JWT_SECRET`.

The Blueprint allows CORS from `https://totime-footwear-72hw.vercel.app`. Update `CORS_ORIGIN` if the Vercel production URL changes.

## 3. Run Flyway migrations

Use the existing Spring Boot migration runner with the migration account, not the Express runtime account. It reads `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD`, and Flyway runs on application startup. The JDBC URL should point to the Aiven host, port, and chosen database with TLS enabled, for example:

```text
jdbc:mysql://<AIVEN_HOST>:<AIVEN_PORT>/<DATABASE>?sslMode=REQUIRED&serverTimezone=UTC
```

Do not migrate a database containing important data without a backup. Review the business contact details inserted by V6 before applying it.

## 4. Connect Vercel to Express

In Vercel project settings, add `VITE_API_BASE_URL` with the deployed Render API origin ending in `/api`, for example `https://<render-service>.onrender.com/api`, then redeploy the frontend.

Verify the Render endpoints `/api/health`, `/api/db-test`, and `/api/products`. The product endpoint must return the restored catalogue before sending the storefront link to customers or HR.

## Hosting limitations

The Aiven console currently shows a trial with 30 days remaining; check billing before relying on it long term. Render's free service can sleep when idle, and its filesystem is ephemeral, so product-image uploads need durable external storage before being relied on.
