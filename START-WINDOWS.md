# Quick Start on Windows

## Terminal 1 — backend

cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env

Edit backend\.env and put your Neon DATABASE_URL. Keep `sslmode=require`, set
`CORS_ORIGINS` to the exact frontend URL, and add the backend domain/IP to
`TRUSTED_HOSTS`.

uvicorn app.main:app --reload --port 8000

## Terminal 2 — frontend

cd frontend
npm install
copy .env.example .env
npm run dev

Open http://localhost:5173
