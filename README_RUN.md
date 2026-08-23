# Travel Guide Online

A full-stack travel guide web app with React frontend and Flask backend using PostgreSQL.

## Tech Stack
- Frontend: React + Vite (in `client/`)
- Backend: Flask (Python) with JWT auth (in `server/`)
- Database: PostgreSQL

## Prerequisites
- Node.js (v18+)
- Python 3.11+
- PostgreSQL running locally
- pip or uv

## Setup & Run

### 1. Install frontend dependencies
```bash
npm install
```

### 2. Install backend dependencies
```bash
pip install flask flask-sqlalchemy flask-cors flask-jwt-extended psycopg2-binary python-dotenv gunicorn bcrypt
```
Or with uv:
```bash
uv sync
```

### 3. Configure environment variables
Copy `.env.example` to `.env`:
```bash
copy .env.example .env
```
Set your `DATABASE_URL`, `JWT_SECRET_KEY`, etc.

### 4. Start the backend (Terminal 1)
```bash
python main.py
```

### 5. Start the frontend (Terminal 2)
```bash
npm run dev
```

- Frontend: **http://localhost:5173**
- Backend API: **http://localhost:5000**
