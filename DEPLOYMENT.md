# AegisMCP — Deployment Guide

## Local Development

### Backend
```bash
cd backend
cp ../.env.example ../.env   # set DATABASE_URL, LLM_API_KEY (optional)
pip install -r requirements.txt
python -m alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
echo "NEXT_PUBLIC_API_URL=http://127.0.0.1:8000" > .env.local
npm run dev      # http://localhost:3000
```

---

## Production Deployment

### Database (Neon / Supabase / Render PostgreSQL)

1. Create a free PostgreSQL instance on Neon (https://neon.tech) or Supabase.
2. Copy the connection string.
3. Set `DATABASE_URL=postgresql+psycopg://user:pass@host:5432/aegismcp` in backend env.
   (The `normalize_database_url` validator handles `postgres://` → `postgresql+psycopg://` automatically.)

### Backend (Render)

1. Create a **Web Service** on https://render.com.
2. Connect the GitHub repo; set **Root Directory** to `backend`.
3. **Build Command**: `pip install -r requirements.txt`
4. **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. Set environment variables:
   ```
   DATABASE_URL=<your-postgres-url>
   APP_ENV=production
   CORS_ALLOWED_ORIGINS=https://your-frontend.vercel.app
   ALLOW_DEMO_MODE=true
   LLM_PROVIDER=gemini
   LLM_API_KEY=<optional>
   SCHEDULER_ENABLED=true
   ```
6. Under **Pre-deploy Command**: `python -m alembic upgrade head`

### Frontend (Vercel)

1. Import the GitHub repo at https://vercel.com/new.
2. Set **Root Directory** to `frontend`.
3. Add environment variable:
   ```
   NEXT_PUBLIC_API_URL=https://your-render-backend.onrender.com
   ```
4. Deploy — Vercel handles the Next.js build automatically.

### MCP Server (optional separate service)

For remote MCP access, deploy `mcp_server/` as a separate Render Web Service:
- **Build**: `pip install -r requirements.txt`
- **Start**: `python -m mcp_server.server --transport streamable-http --host 0.0.0.0 --port $PORT`
- Then set `MCP_TRANSPORT=streamable_http` and `MCP_SERVER_URL=https://your-mcp.onrender.com/mcp` on the backend.

---

## Production Checklist

- [ ] `DATABASE_URL` points to persistent PostgreSQL (not SQLite)
- [ ] `APP_ENV=production`
- [ ] `CORS_ALLOWED_ORIGINS` set to exact frontend HTTPS URL (no wildcard)
- [ ] `AEGIS_ADMIN_TOKEN` set to a strong random token (optional but recommended)
- [ ] `LLM_API_KEY` set for live agent execution (or `ALLOW_DEMO_MODE=true` for demo)
- [ ] Alembic migrations run before first request
- [ ] `GET /health` returns `{"status": "healthy"}`
- [ ] No `.env` file committed to Git

---

## Health Check

```bash
curl https://your-backend.onrender.com/health
```

Returns:
```json
{
  "status": "healthy",
  "service": "AegisMCP",
  "environment": "production",
  "mode": "demo",
  "timestamp": "..."
}
```
