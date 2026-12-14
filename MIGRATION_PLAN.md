# Migration Plan: Firebase to Neon Postgres + Google OAuth

This document outlines the changes required to replace **Firebase Auth** and **Cloud Firestore** with **Neon Serverless Postgres** and **Google OAuth 2.0** (via Google Cloud Console).

---

## 1. External Setup (Prerequisites)

1. **Neon Postgres**:
   - Create a project in [Neon Console](https://console.neon.tech/).
   - Copy the pooled `DATABASE_URL` connection string (with `?sslmode=require`).
2. **Google Cloud Console (OAuth 2.0)**:
   - Use your existing Google Cloud project (or create one) and enable **Google Forms API**, **Google Drive API**, and **Google+ / People / OAuth2 API**.
   - Configure the **OAuth consent screen** (External/Internal, scopes: `openid`, `email`, `profile`, `https://www.googleapis.com/auth/forms.body`, `https://www.googleapis.com/auth/drive.file`).
   - Create **OAuth 2.0 Client ID** (Web application):
     - **Authorized JavaScript origins**: `http://localhost:5173`, your production frontend URL.
     - **Authorized redirect URIs**: `http://localhost:5000/api/auth/google/callback`, your production backend callback URL.
   - Note the `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

---

## 2. Database Schema (Neon Postgres)

Replace Firestore collections (`users`, `drafts`, and any `forms` logs) with relational tables in Postgres. You can run this SQL in the Neon SQL Editor or via a migration tool (e.g., Prisma, Drizzle, or `node-pg-migrate`).

```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  google_id TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  picture TEXT,
  access_token TEXT,
  refresh_token TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  questions JSONB NOT NULL,
  question_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_drafts_user_updated ON drafts(user_id, updated_at DESC);
```

---

## 3. Backend Changes (`backend/`)

### 3.1 Dependencies (`backend/package.json`)
- **Remove**: `firebase-admin`
- **Add**:
  - `@neondatabase/serverless` (or `pg`) for Postgres queries
  - `jsonwebtoken` (for issuing/verifying your own session JWTs, or `express-session` + `connect-pg-simple` if using HTTP-only cookies)
  - `cookie-parser` (recommended if storing JWTs in HTTP-only cookies)

### 3.2 Environment Variables (`backend/.env`, `backend/.env.example`)
- **Remove**: `FIREBASE_SERVICE_ACCOUNT_BASE64`, `FIREBASE_SERVICE_ACCOUNT_PATH`
- **Add**:
  - `DATABASE_URL=<neon_postgres_connection_string>`
  - `JWT_SECRET=<random_64_char_secret>`
  - `GOOGLE_CLIENT_ID=<from_google_console>`
  - `GOOGLE_CLIENT_SECRET=<from_google_console>`
  - `GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback`
  - `CLIENT_URL=http://localhost:5173`

### 3.3 Files to Remove
- `backend/config/firebase.js`
- `backend/config/serviceAccountKey.json`
- `backend/config/serviceAccountKey-1.json`

### 3.4 New Database Config (`backend/config/db.js`)
- Initialize a Neon/Postgres pool using `process.env.DATABASE_URL` and export a `query(text, params)` helper.

### 3.5 Auth Controller (`backend/controllers/authController.js`)
- `initiateGoogleAuth`: Keep generating the Google OAuth2 URL (`access_type: 'offline'`, `prompt: 'consent'`, `scope: SCOPES`).
- `handleGoogleCallback`:
  - Exchange `code` for Google `tokens` and fetch user profile via `google.oauth2({ version: 'v2', auth: oauth2Client })`.
  - **Upsert user in Postgres** (`INSERT INTO users ... ON CONFLICT (google_id) DO UPDATE SET ... RETURNING *`), saving `access_token` and `refresh_token` (preserve existing `refresh_token` if Google doesn't return a new one on subsequent logins).
  - **Issue a JWT** signed with `JWT_SECRET` containing `{ userId: user.id, email: user.email }` instead of `admin.auth().createCustomToken(...)`.
  - Set the JWT in an HTTP-only cookie (recommended) or redirect to `${process.env.CLIENT_URL}/auth/callback?token=${jwt}`.
- `verifyToken` / `getMe`:
  - Verify the JWT using `jsonwebtoken` and query `users` in Postgres by `id`.

### 3.6 Auth Middleware (`backend/middleware/auth.js`)
- Replace `admin.auth().verifyIdToken(idToken)` with `jwt.verify(token, process.env.JWT_SECRET)`.
- Query `users` table in Postgres by `decoded.userId` and attach `req.user` (including `id`, `email`, `name`, `access_token`, `refresh_token`).
- Return `401` if missing, invalid, or user not found.

### 3.7 Form Controller (`backend/controllers/formController.js`)
- Replace all `db.collection('drafts')` (and any other Firestore calls) with SQL queries against `drafts` using `req.user.id`:
  - `saveDraft`: `INSERT INTO drafts ...` or `UPDATE drafts SET ... WHERE id = $1 AND user_id = $2`.
  - `getUserDrafts`: `SELECT * FROM drafts WHERE user_id = $1 ORDER BY updated_at DESC`.
  - Update any other `db.collection(...)` calls (e.g., deleting drafts, logging created forms) to use Postgres.

---

## 4. Frontend Changes (`frontend/`)

### 4.1 Dependencies (`frontend/package.json`)
- **Remove**: `firebase`
- **Add**: None strictly required if using backend-driven OAuth redirect (`/api/auth/google`), or `@react-oauth/google` if you prefer a client-side popup flow. Backend-driven OAuth redirect is simpler because your backend already needs `access_token` and `refresh_token` to call the Google Forms API.

### 4.2 Environment Variables (`frontend/.env`, `frontend/.env.example`)
- **Remove**: All `VITE_FIREBASE_*` variables (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, etc.).
- **Keep/Add**: `VITE_API_URL=http://localhost:5000`

### 4.3 Files to Remove
- `frontend/src/services/firebase.js`

### 4.4 Auth Context (`frontend/src/context/AuthContext.tsx`)
- Remove `firebase/auth` imports (`onAuthStateChanged`, `signInWithPopup`, `signOut`).
- `signIn()`: Call `GET /api/auth/google` to get `authUrl` and redirect `window.location.href = authUrl`.
- Add an `/auth/callback` route/handler (if using token in URL) to store the JWT in `localStorage` (e.g., `authToken` instead of `firebaseToken`) and fetch `/api/auth/me` (or `/api/auth/verify`).
- On mount (`useEffect`), check for `authToken` (or cookie session) and call the backend `/api/auth/verify` endpoint to hydrate `user` state.
- `signOut()`: Clear `authToken` from `localStorage` (and call `/api/auth/logout` if using cookies) and reset `user` state.

### 4.5 API Client (`frontend/src/services/api.js` and `frontend/src/services/api.ts`)
- Update the Axios request interceptor to read `authToken` (instead of `firebaseToken`) from `localStorage` (or rely on `withCredentials: true` if using HTTP-only cookies).

---

## 5. Verification Checklist

1. **Database**: Confirm `users` and `drafts` tables exist in Neon and `backend/config/db.js` connects without SSL errors.
2. **Auth Flow**:
   - Clicking Sign In redirects to Google OAuth consent screen with Forms & Drive scopes.
   - Callback upserts the user in Neon `users` table and returns a valid JWT.
   - Protected routes (`/api/upload`, `/api/forms/*`) accept the JWT and reject missing/invalid tokens with `401`.
3. **Drafts & Forms**:
   - Saving, listing, and updating drafts persists in Neon `drafts` table.
   - Creating a Google Form uses the stored `access_token` / `refresh_token` from Postgres.
4. **Cleanup**: Confirm no `firebase` or `firebase-admin` imports remain and `npm run build` / `npm run typecheck` pass in `frontend`.
