# MailPilot AI

Enterprise AI email automation platform built with MERN + Python AI.

## Repository layout
- `frontend/`: React + Vite interface
- `backend/`: Express API, domain modules and Gmail/Outlook integrations
- `ai-service/`: FastAPI AI agents and intelligence services
- `automation-engine/`: trigger-condition-action workflows
- `database/`: schema documentation, indexes, seeders and migrations
- `infrastructure/`: Docker, AWS and monitoring assets
- `docs/`: architecture, API, security and deployment documentation

## Quick start
1. Install Node.js, Python 3.12 and Docker Desktop.
2. Copy `.env.example` into the relevant service `.env` files and configure credentials.
3. Start local infrastructure: `docker compose up -d`.
4. Install frontend dependencies: `cd frontend && npm install`.
5. Install backend dependencies: `cd backend && npm install`.
6. Install AI dependencies: `cd ai-service && python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt`.

## Important
This ZIP is a complete directory scaffold with starter configuration and health-check entry points. Most named feature modules are placeholders, not fully implemented functionality. Complete OAuth callbacks, authentication hardening, tenant authorization, email sync, AI agents and workflow execution before production use. Never commit `.env` files or secrets.
