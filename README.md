# HireLogix

AI-assisted career management and resume analysis platform.

## Features
- Resume PDF/DOCX extraction and analysis
- ATS compatibility and skill-gap insights
- Resume tailoring and outreach drafting
- Job search and application tracker
- Firebase authentication and user-scoped dashboards

## Stack
React, Vite, Node.js, Express, Firebase, Gemini, D3, Recharts and Three.js.

## Run locally
Use Node.js 24.12+ (24.x). Run `npm install`, then `npm run build`. Configure environment variables from `.env.example` in your shell, then run `npm run dev`.

## Deployment
Render Docker web service, health endpoint `/api/health`. Set `SESSION_SECRET` to a strong random secret and configure `GEMINI_API_KEY` and `GEMINI_MODEL` for your provider. Enable the deployed domain in your Firebase Authentication settings.

## Limitations
The server uses a local JSON database, which is not persistent across redeployments on ephemeral hosting. Use synthetic resume data for demonstrations. AI output requires review. Production security and provider integration require live verification.
