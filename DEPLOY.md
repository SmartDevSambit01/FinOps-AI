# Deploying FinOps AI

Backend on Render, frontend on Vercel. Push the code to GitHub first.

## 1. Backend (Render)

1. In Render, choose **New > Blueprint** and pick this repository. It reads `render.yaml`.
2. When asked for `CORS_ORIGIN`, enter the Vercel URL you expect (you can correct it in step 3).
3. After the deploy, open `https://<your-service>.onrender.com/api/health` to check it is up.

## 2. Frontend (Vercel)

1. Import the repository. Keep the root directory as the repository root. Vercel detects Vite.
2. Add the environment variable `VITE_API_BASE_URL` = `https://<your-service>.onrender.com/api`.
3. Deploy. The build stops with a message if the variable is missing.

## 3. Connect them

In Render, set `CORS_ORIGIN` to the exact Vercel URL. Separate several URLs with commas.
Vercel preview deployments have their own URLs and will not reach the API unless you add them.

## What to know before sharing the link

- **There is no login.** Anyone with the URL can approve actions and change settings. Use sample data only.
- **Data resets.** On the free plan every restart reloads the sample data.
- **Cold starts.** A free Render service sleeps when idle, so the first request can take about a minute.
- **MCP.** `/mcp` needs `Authorization: Bearer <FINOPS_MCP_INTERNAL_TOKEN>`. Copy the value from Render.
