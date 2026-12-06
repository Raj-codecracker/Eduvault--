# Deploying EduVault

## Option A: Full-Stack Hosting (All Features Including EduVault AI)
Deploy directly from GitHub to Render, Railway, or Google Cloud Run:
1. Build command: `npm install && npm run build`
2. Start command: `npm start`
3. Environment variables:
   - `NODE_ENV=production`
   - `GEMINI_API_KEY=<your Gemini API key>`
4. Add your live host domain in **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works across devices.

## Option B: GitHub Pages (`https://<username>.github.io/<repo>/`)
This repository includes `.github/workflows/deploy-pages.yml` and subpath-safe builds (`base: './'`):
1. Push this code to your GitHub repository (`main` or `master` branch).
2. In your GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Add `raj-codecracker.github.io` (your GitHub Pages domain) in **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works.
4. *(Optional, for AI features on GitHub Pages)* Host `server.ts` on Render/Railway/Cloud Run with `GEMINI_API_KEY` and `ALLOWED_ORIGINS=https://raj-codecracker.github.io`, then add a GitHub Repository Variable named `VITE_API_BASE_URL` pointing to your backend URL before running the workflow.
