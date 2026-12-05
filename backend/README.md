# TO TIME Footwear backend

Spring Boot 4.2.0 backend foundation using Java 17, Maven, Spring Data JPA/Hibernate, MySQL 8 and Flyway. The React/Vite frontend and legacy Node.js payment server are separate projects and are not changed by this phase.

## Requirements

- Java 17 (verify with `java -version`)
- Maven 3.6.3 or newer (verify with `mvn -version`)
- MySQL Server 8.0.16 or newer (the migration uses enforced `CHECK` constraints)

## Create the local database

Connect to your local MySQL server using MySQL Workbench or the MySQL command-line client, then run:

```sql
CREATE DATABASE IF NOT EXISTS totime_footwear
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
```

Use a dedicated local MySQL account rather than an administrator account. Grant it access only to this database; Flyway needs schema creation and alteration privileges while the application needs normal data access. Do not put credentials in source control.

## Configure credentials in Windows PowerShell

Spring Boot does **not** load `.env` automatically. `.env.example` is a reference template only. For a local run, set process-scoped environment variables in the same PowerShell window that will run Maven:

```powershell
$env:DB_URL = 'jdbc:mysql://localhost:3306/totime_footwear?sslMode=DISABLED&serverTimezone=UTC'
$env:DB_USERNAME = Read-Host 'MySQL username'
$secureDbPassword = Read-Host 'MySQL password' -AsSecureString
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', $secureDbPassword).Password
```

The password is prompted instead of being written into the command or shell history. It is still available to the Maven/Spring process while set. Clear the variables after stopping the app:

```powershell
Remove-Item Env:DB_PASSWORD, Env:DB_USERNAME, Env:DB_URL -ErrorAction SilentlyContinue
```

For persistent local variables, use Windows **Environment Variables** settings and restart the terminal/IDE afterwards. Keep passwords out of project files and screenshots. `DB_URL` is optional because the local database URL above is the default; `DB_USERNAME` and `DB_PASSWORD` must be set.

## Run and verify

From this `backend` directory, with variables configured:

```powershell
mvn spring-boot:run
```

Flyway applies versioned SQL files from `src/main/resources/db/migration` during startup and records applied versions in `flyway_schema_history`. Hibernate uses `ddl-auto=validate`; Flyway owns schema changes. V1 and V2 create the original commerce and customer-role schema. V3 adds an admin-only internal order note and manual UPI payment-reference support by adding nullable fields and updating payment-method checks; it preserves existing rows. V4 adds delivery estimates, payment review fields, order status history, and customer notifications; it backfills current orders and preserves existing rows. V5 adds inventory movement history and records existing quantities as opening balances without changing stock. V6 creates the owner-editable store settings row while retaining current contact and checkout defaults. Flyway intentionally stops rather than overwriting untracked tables.

Check the migration result in MySQL Workbench:

```sql
USE totime_footwear;
SHOW TABLES;
```

The backend health endpoint is `http://localhost:8080/api/health`.

## Customer authentication

Set a signing key in the same PowerShell session before starting the backend. Generate a 256-bit key without putting it in shell history:

```powershell
$jwtBytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($jwtBytes)
$rng.Dispose()
$env:JWT_SECRET = [Convert]::ToBase64String($jwtBytes)
$env:JWT_ISSUER = 'totime-footwear-api'
$env:JWT_ACCESS_TOKEN_TTL = 'PT15M'
```

`JWT_SECRET` must be a Base64 string representing at least 32 random bytes. Keep it private and use a different key in each environment. Access tokens are signed with HS256 and expire after 15 minutes by default. The API is stateless and accepts tokens in the `Authorization: Bearer <token>` header. Flyway V2 adds a `role` column, defaulting all existing and new user records to `CUSTOMER`.

### Register a customer

`POST /api/auth/register`

```json
{
  "name": "Aditi Sharma",
  "email": "aditi@example.com",
  "phone": "+919876543210",
  "password": "choose-a-strong-password"
}
```

Successful registration returns HTTP 201 with the customer id, name, email, phone, and role. Passwords are stored only as BCrypt hashes. Duplicate emails return HTTP 409.

### Log in

`POST /api/auth/login`

```json
{
  "email": "aditi@example.com",
  "password": "choose-a-strong-password"
}
```

Successful login returns a bearer access token and customer summary. Invalid credentials return HTTP 401 with the same message for unknown, disabled, or incorrect-password accounts.

### Check the authenticated customer

`GET /api/auth/me` requires a valid bearer token and returns the customer summary. Health, registration, and login are public; all other API routes require a valid JWT.

## Initial schema and relationships

The initial migration creates:

- `users` stores account identity and `password_hash` only; it has no plaintext password column.
- `addresses` belongs to a user.
- `categories` supports parent/child categories; `products` can belong to a category.
- `products` has related `product_sizes`, `product_colors`, and `product_images`.
- `inventory` represents sellable size/color variants of a product and stores SKU and stock quantities.
- `cart_items` links a user to an inventory variant; `wishlist_items` links a user to a product.
- `orders` optionally belongs to a user and preserves shipping/billing address snapshots. `order_items` records item and price snapshots for each order.
- `payments` records payment attempts for an order, including COD/Razorpay method and payment status. No gateway secrets are stored in this schema.
- `product_reviews` links a user and a product.

Foreign keys, uniqueness rules, lookup indexes, decimal monetary/quantity fields, timestamps, and status/method constraints are defined in the migration. The initial schema migration creates the commerce tables. Later migrations add authentication fields without rewriting V1. Checkout and payment processing remain outside this phase.

## SEO

SEO remains part of the project plan for the React storefront: preserve and improve page titles and descriptions, canonical URLs, structured product data, sitemap/robots handling, social metadata, and crawlable product/category routes in a later frontend phase. No SEO implementation is included here.
