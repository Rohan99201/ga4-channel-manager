# GA4 Channel Manager — Production Deployment Guide

## Overview

| Part | Platform | Cost |
|---|---|---|
| Backend (Node/Express) | Render | Free tier available |
| Frontend (React) | Vercel | Free tier available |

---

## ⚠️ Before You Start — Security Rules

1. **NEVER commit `.env` files** — `.gitignore` already excludes them
2. **NEVER hardcode secrets** in source code
3. **Always use environment variables** in deployment platforms
4. The `.env.example` files show the shape — fill real values only in the dashboard

---

## Step 1 — Push to GitHub

```bash
# In your project root (ga4-channel-manager/)
git init
git add .
git commit -m "Initial commit"

# Create a new repo on github.com, then:
git remote add origin https://github.com/YOUR_USERNAME/ga4-channel-manager.git
git push -u origin main
```

> ✅ Verify: Go to GitHub and confirm NO `.env` file is in the repo.
> Only `.env.example` should be there.

---

## Step 2 — Deploy Backend on Render

### 2a. Create the service

1. Go to [render.com](https://render.com) → **New** → **Web Service**
2. Connect your GitHub repo
3. Configure:
   - **Name**: `ga4-channel-manager-backend`
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: Free

### 2b. Set environment variables in Render dashboard

Go to your service → **Environment** tab → Add these:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `GOOGLE_CLIENT_ID` | Your Google OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | Your Google OAuth Client Secret |
| `GOOGLE_REDIRECT_URI` | `https://YOUR-BACKEND.onrender.com/auth/callback` |
| `SESSION_SECRET` | Click **Generate** — Render creates a secure random value |
| `FRONTEND_URL` | Leave blank for now — fill in after Step 3 |

> ⚠️ Do NOT add a `.env` file anywhere — only use the Render dashboard.

### 2c. Note your backend URL

After deploy, Render gives you a URL like:
```
https://ga4-channel-manager-backend.onrender.com
```
Save this — you'll need it for Step 3 and Step 4.

---

## Step 3 — Deploy Frontend on Vercel

### 3a. Create the project

1. Go to [vercel.com](https://vercel.com) → **New Project**
2. Import your GitHub repo
3. Configure:
   - **Root Directory**: `frontend`
   - **Framework Preset**: Create React App
   - **Build Command**: `npm run build`
   - **Output Directory**: `build`

### 3b. Set environment variable in Vercel dashboard

Go to **Settings** → **Environment Variables** → Add:

| Key | Value |
|---|---|
| `REACT_APP_API_URL` | `https://ga4-channel-manager-backend.onrender.com` |

> This is the only env var the frontend needs. It has no secrets — it's just a URL.

### 3c. Deploy

Click **Deploy**. Vercel gives you a URL like:
```
https://ga4-channel-manager.vercel.app
```

---

## Step 4 — Update Google Cloud Console

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. **APIs & Services** → **Credentials** → your OAuth 2.0 Client ID → **Edit**
3. Under **Authorized redirect URIs**, add:
   ```
   https://ga4-channel-manager-backend.onrender.com/auth/callback
   ```
4. Under **Authorized JavaScript origins**, add:
   ```
   https://ga4-channel-manager.vercel.app
   ```
5. Click **Save**

---

## Step 5 — Update Render with Frontend URL

1. Go back to Render → your backend service → **Environment**
2. Set `FRONTEND_URL` = `https://ga4-channel-manager.vercel.app`
3. Render will auto-redeploy

---

## Step 6 — Verify Everything Works

```
✅ Visit https://ga4-channel-manager.vercel.app
✅ Click "Continue with Google"
✅ OAuth completes and you land on the dashboard
✅ Accounts and properties load
✅ Create/Edit/Delete channel groups works
```

---

## Environment Variables Reference

### Backend (set in Render dashboard)

| Variable | Description | Example |
|---|---|---|
| `NODE_ENV` | Runtime environment | `production` |
| `GOOGLE_CLIENT_ID` | OAuth2 client ID | `123456.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | OAuth2 client secret | `GOCSPX-abc123` |
| `GOOGLE_REDIRECT_URI` | OAuth callback URL | `https://your-backend.onrender.com/auth/callback` |
| `SESSION_SECRET` | Session encryption key | 64-char random hex |
| `FRONTEND_URL` | Allowed CORS origin | `https://your-app.vercel.app` |
| `PORT` | Server port | `3001` (Render overrides this) |

### Frontend (set in Vercel dashboard)

| Variable | Description | Example |
|---|---|---|
| `REACT_APP_API_URL` | Backend API base URL | `https://your-backend.onrender.com` |

---

## Local Development (unchanged)

```bash
# Backend
cd backend
cp .env.example .env       # fill in your values
npm install
npm start                  # runs on http://localhost:3001

# Frontend (new terminal)
cd frontend
cp .env.example .env.local # set REACT_APP_API_URL=http://localhost:3001
npm install
npm start                  # runs on http://localhost:3000
```

---

## Common Issues

**"redirect_uri_mismatch" from Google**
→ The `GOOGLE_REDIRECT_URI` env var doesn't match what's in Google Cloud Console exactly. Check for trailing slashes.

**CORS error in browser**
→ `FRONTEND_URL` in Render doesn't match your Vercel URL exactly (check https vs http, no trailing slash).

**"Session expired" after Render restarts**
→ Normal — Render free tier spins down after inactivity. Users need to log in again. Upgrade to a paid instance to avoid this.

**Vercel shows blank page**
→ Check that `REACT_APP_API_URL` is set correctly in Vercel environment variables and redeploy.

**Google OAuth shows "App not verified"**
→ Normal for new apps. Click "Advanced" → "Go to app (unsafe)" during testing. Submit for verification when going to real production.
