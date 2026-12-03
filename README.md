# Call Force AI

Call Force AI is a call-campaign management application with a Laravel API and a React admin panel. It includes organization and agent management, campaign contact imports, role-based access, wallet and payment tracking, and finance/audit views.

> **Calling is simulated.** Outbound campaign jobs use `FakeDialerService`; they do not place real phone calls or connect to an AI voice/telephony provider. Stripe is the only implemented external payment integration.

## Features

- Admin sign-in using Laravel Sanctum bearer tokens, with Super Admin, Finance, and Support roles and permission checks.
- Dashboard summaries, organization management, and AI-agent configuration.
- Campaign creation and CSV contact imports, campaign controls, and queued call processing. Imports validate E.164 phone numbers and report invalid, duplicate, and conflicting contacts.
- Simulated call outcomes and call transaction records for development and testing.
- Package purchases, organization wallets, payment history, Stripe Checkout, and signature-verified, idempotent Stripe webhooks.
- Finance summaries and exports, plus audit logs for administrative activity.

## Technology

- **Backend:** PHP 8.3+, Laravel 13, Sanctum, PHPUnit
- **Frontend:** React 19, TypeScript, Vite 6
- **Database:** MySQL by default; tests use in-memory SQLite
- **Background work:** Laravel database queue

## Requirements

- PHP 8.3+ and Composer
- Node.js 20+ and npm
- MySQL 8+ (or another database supported by Laravel)

The PHP installation must include the extensions required by Laravel and the `bcmath` extension used for campaign/payment calculations.

## Local setup

1. Clone the repository and install backend dependencies:

   ```bash
   git clone https://github.com/sejalshukl/calling-ai-mngt.git
   cd calling-ai-mngt/backend
   composer install
   cp .env.example .env
   php artisan key:generate
   ```

2. Create a local MySQL database (the default name is `call_force_ai`) and set `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` in `backend/.env`. The credential reference below explains which values are required and which are optional.

3. Run migrations and seed development data:

   ```bash
   php artisan migrate --seed
   ```

4. Start the API and queue worker in separate terminals from `backend/`:

   ```bash
   php artisan serve
   ```

   ```bash
   php artisan queue:work
   ```

5. In another terminal opened at the repository root, install and start the admin frontend:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

   Open the Vite admin app at `http://localhost:5173/admin/`. Its development proxy forwards `/api` requests to `http://127.0.0.1:8000`. The API health check is at `http://127.0.0.1:8000/api/v1/health`.

### Seeded development accounts

The seeder creates these development-only accounts, each with the password `Password123!`:

| Role | Email |
| --- | --- |
| Super Admin | `admin@callforce.ai` |
| Finance | `finance@callforce.ai` |
| Support | `support@callforce.ai` |

Change or remove these accounts and passwords before deploying anywhere accessible by other users. Do not use the seeded password outside local development.

## Credentials and environment

Backend settings live in `backend/.env`, created from `.env.example`. Never commit `.env` or paste secret values into source control. Use your deployment platform's secret manager in hosted environments.

| Variable(s) | Required? | Setup |
| --- | --- | --- |
| `APP_KEY` | Yes | Generate locally with `php artisan key:generate`. Use a unique key for each environment and keep it private; do not generate or replace it casually after encrypted data exists. |
| `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Yes for the default local setup | Set these to the database driver and credentials for your local or hosted database. The example defaults to MySQL. |
| `STRIPE_KEY` | Only for Stripe | Set to the Stripe publishable key (`pk_test_...` for testing). |
| `STRIPE_SECRET` | Only for Stripe | Set to the Stripe secret key (`sk_test_...` for testing). Treat it as a secret. |
| `STRIPE_WEBHOOK_SECRET` | Only for Stripe webhooks | Set to the signing secret for the webhook endpoint configured as `https://<your-host>/api/v1/webhooks/stripe` (use your local tunnel URL when testing webhooks locally). |
| `APP_URL`, `FRONTEND_URL` | Set per environment | These are application URLs, not credentials. Configure them to match the backend and frontend origins you deploy. |
| `VITE_API_BASE_URL` | Optional | Set this in the frontend build environment only when the API is not served at the frontend origin. It is a URL, not a credential; by default the app uses `/api/v1`. |
| `REDIS_PASSWORD` | Optional | Only needed if you configure Redis and its server requires authentication. The current example uses the database for queues and cache. |
| `MAIL_USERNAME`, `MAIL_PASSWORD` | Optional | Only needed when configuring an authenticated mail provider. The example uses Laravel's log mailer. |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET` | Optional | Only needed if you configure AWS services/storage. AWS credentials are not required by the current application features. |

Stripe can be configured through these environment variables. The admin payment-gateway settings can also store Stripe keys in the database; the secret and webhook keys are encrypted by Laravel and hidden from API serialization. Use test-mode keys for development and production keys only in a secured production environment.

The repository does not currently define credentials for a real AI, SIP, or phone provider because calls are simulated.

## Build and test

Run backend tests from `backend/`:

```bash
composer test
```

Build and type-check the frontend from `frontend/`:

```bash
npm ci
npm run build
```

The frontend build is written to `backend/public/admin`, where Laravel serves the compiled admin application. The GitHub Actions workflow runs the backend test suite and frontend build on pushes and pull requests.

## Project workflow

1. Configure the environment and database, then run migrations and seeders.
2. Sign in as an admin. Manage organizations, agents, packages, roles, and payment settings according to the signed-in role's permissions.
3. Create a campaign, select its agent and outbound number, and import contacts from a CSV containing a `phone_number` column (optional columns include `name` and `company`). Review the import report before starting the campaign.
4. Start the campaign and run the queue worker. Jobs record simulated outcomes and call transactions; no actual calls are placed.
5. Review campaign progress, wallet/payment records, finance summaries, exports, and audit logs in the admin panel.
6. For package checkout, configure Stripe test credentials and a webhook endpoint. Stripe webhook signatures are verified before events are processed.

## API

API routes are versioned under `/api/v1`. The unauthenticated endpoints are:

- `GET /api/v1/health`
- `POST /api/v1/auth/login`
- `POST /api/v1/webhooks/stripe` (requires a valid Stripe signature)

Admin API routes require a Sanctum bearer token and the relevant role permission. See `backend/routes/api.php` for the complete route and permission map.

## Continuous integration

`.github/workflows/ci.yml` runs the Laravel test suite with SQLite and checks/builds the frontend. The workflow does not need application or Stripe credentials.
