# Production deployment

MailAI uses Vercel for the React/Vite frontend and Render for its persistent API, Socket.IO server, job workers, and Python AI service. MongoDB Atlas and Upstash Redis provide production data services.

## 1. Create production data services

1. Create a MongoDB Atlas database and a dedicated database user. Configure network access for the Render services and copy the MongoDB connection URI.
2. Create an Upstash Redis database and copy its TLS (`rediss://`) connection URL.
3. Keep both connection strings private. Do not commit them or paste them into source files.

## 2. Deploy the API and AI services on Render

1. In Render, create a Blueprint from this repository and select the `main` branch. Render reads the root `render.yaml`.
2. Use the free plans only if their sleeping/usage limitations are acceptable. The API and AI endpoints can take time to wake after inactivity.
3. Set the prompted `FRONTEND_URL` to the exact Vercel site origin, without a trailing slash.
4. Set `MONGODB_URI`, `REDIS_URL`, and `TOKEN_ENCRYPTION_KEY` in the API service. Generate the encryption key locally with:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   The resulting 64-character hexadecimal value is a secret; enter it only in Render.
5. Add the Google OAuth client ID and secret to the API service. In Google Cloud, add this authorized redirect URI:

   `https://mailai-api-vishwanath.onrender.com/api/v1/integrations/gmail/callback`

6. Wait for `/api/v1/health` on the API service and `/health` on the AI service to report healthy.
7. If AI provider-backed features are needed, add `OPENAI_API_KEY` to the AI service in Render. Without it, the service uses its built-in heuristic provider.

Render generates the JWT and internal-service secrets. The API references the AI service's internal secret through the Blueprint.

## 3. Deploy the frontend on Vercel

1. Import `vishwanathA01/MailAI` into Vercel.
2. Set **Root Directory** to `frontend`, **Framework Preset** to Vite, **Build Command** to `npm run build`, and **Output Directory** to `dist`.
3. Add the Vercel site origin to the Render API service's `FRONTEND_URL`, then redeploy the API.
4. Set the Vercel production environment variable `VITE_SOCKET_URL` to:

   `https://mailai-api-vishwanath.onrender.com`

5. Deploy the Vercel project. `frontend/vercel.json` rewrites `/api/*` to the Render API so browser API requests and refresh cookies remain same-origin; Socket.IO connects directly to Render.

If Render assigns different service URLs, update `frontend/vercel.json`, the API's `BACKEND_URL`, `AI_SERVICE_URL`, and `GOOGLE_REDIRECT_URI`, and the Vercel `VITE_SOCKET_URL` to match, then redeploy.

## Notes

- Never put backend secrets in Vercel `VITE_*` variables; Vite exposes those values to browsers.
- Gmail/Outlook delivery requires valid provider OAuth configuration and user consent. Deployment alone does not connect mailboxes.
- This setup is an initial low-cost deployment topology. Review backups, monitoring, network allowlists, and provider limits before production use.
