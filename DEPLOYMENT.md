# Backend Deployment Notes

## Deployment

- Provider: Vercel CLI, deployed directly from `backend/` to the `slinq` team.
- Project: `google-form-question-uploader-backend`.
- Production URL: `https://google-form-question-uploader-backe.vercel.app`.
- Health check: `GET /health` returned HTTP 200 after the Express framework preset was selected.

## Secret handling

- The backend `.vercelignore` excludes `.env` files and `config/serviceAccountKey*.json`. A Vercel dry run confirmed that both local service account JSON files and the local environment files were excluded from the upload.
- Firebase Admin reads `FIREBASE_SERVICE_ACCOUNT_BASE64` in production. The local service account JSON was encoded in memory and sent to Vercel through standard input as a sensitive production variable. Its contents were not placed in command arguments, deployment files, or this document.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GEMINI_API_KEY` are configured as sensitive Vercel production variables. This document records names only; it contains no environment values.
- `CLIENT_URL`, `GOOGLE_REDIRECT_URI`, and `NODE_ENV` are production configuration variables. Set the URL values to the deployed frontend and backend origins when those origins change.
- Deployments were made with the Vercel CLI so `.vercelignore` was applied. Do not switch to a Git based Vercel deployment while a service account JSON is tracked in Git.

## Reproducing the deployment

Run these commands from `backend/` after signing into Vercel:

```powershell
vercel project create google-form-question-uploader-backend --scope slinq
vercel link --yes --scope slinq --project google-form-question-uploader-backend
vercel project update google-form-question-uploader-backend --framework express --yes --scope slinq
vercel deploy --dry --scope slinq --json
vercel deploy --prod --yes --scope slinq
```

Before deploying, check the dry run's `ignored` list for `.env` files and every service account JSON file. Add secrets with `vercel env add <NAME> --environment production --sensitive`; provide values through the CLI prompt or standard input, never as command line arguments or in source files. Redeploy after changing production variables.

## OAuth and repository follow up

Register this authorized redirect URI in the Google OAuth client:

```text
https://google-form-question-uploader-backe.vercel.app/api/auth/google/callback
```

`backend/config/serviceAccountKey-1.json` was already tracked by Git. The direct CLI deployment excluded it, but Git history should be reviewed and the service account rotated if that history was pushed to a remote. Keep local credential files out of future commits.