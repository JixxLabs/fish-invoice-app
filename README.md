# Fish Invoice App

A production-style MVP for a fish-selling invoice application.

## Stack
- Frontend: React + Vite + TypeScript + Tailwind CSS
- Backend: Python + FastAPI + SQLAlchemy
- Database: PostgreSQL (Neon recommended)
- Invoice PNG: html2canvas

## Features
- Shop/company name, logo URL, phone, address, header/footer
- Fish master with price per KG
- Create invoices with multiple fish items
- KG, gram, or ton weight
- Automatic price calculation
- Notes
- Save invoices to PostgreSQL
- Invoice history
- View saved invoice
- Download invoice as PNG
- Delete invoices
- Responsive UI

## 1. Backend

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # Windows
# cp .env.example .env   # macOS/Linux
```

Set `DATABASE_URL` in `.env` to your Neon PostgreSQL connection string.

Then:

```bash
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### Backend security baseline

The backend supports Neon PostgreSQL over SSL, strict origin-based CORS,
trusted-host validation, security response headers, and a per-IP in-memory
rate limit. Set `CORS_ORIGINS` and `TRUSTED_HOSTS` to exact values for the
deployment; never use `*` for CORS. The rate limiter is intended for a
single-process deployment. Use a reverse proxy or shared store for multiple
workers.

SQLite is disabled by default so the app cannot silently recreate `demo.db`.
Set `ALLOW_SQLITE=true` only when intentionally running local SQLite
development.

## 2. Frontend

```bash
cd frontend
npm install
copy .env.example .env   # Windows
# cp .env.example .env   # macOS/Linux
npm run dev
```

Open the URL shown by Vite, normally http://localhost:5173.

### Install as a mobile app (PWA)

Build and serve the frontend over HTTPS (or use `localhost` during development):

```bash
npm run build
npm run preview -- --host 0.0.0.0
```

Open the frontend URL in Chrome or Edge, then choose **Install Fish Invoice** or **Add to Home screen**. The app includes an install prompt when the browser supports it. The API still needs to be reachable for fish, settings, and invoice data.

## Neon DATABASE_URL

Use the connection string from Neon. Example format:

DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST/DBNAME?sslmode=require

Do not commit `.env`.

## Notes

This is a complete working MVP, but for a public production deployment you should add authentication, role-based access, audit logs, backups, rate limiting, and object storage for uploaded logos.
"# fish-invoice-app" 
