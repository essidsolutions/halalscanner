# HalalScanner API

## Local setup

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
DATABASE_URL=sqlite:///./halalscanner.db .venv/bin/uvicorn app.main:app --reload --port 8000
```

PostgreSQL:

```bash
docker compose up -d postgres
docker compose up --build api
```

Health endpoints:

- `GET /health/live`
- `GET /health/ready`

Tests:

```bash
cd backend
.venv/bin/pytest -q
```
