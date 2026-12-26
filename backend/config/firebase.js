// config/firebase.js
const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

function loadServiceAccount() {
  // 1. JSON string (or base64-encoded JSON) from env — recommended for Vercel
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON.trim();
    const jsonStr = raw.startsWith('{')
      ? raw
      : Buffer.from(raw, 'base64').toString('utf8');
    const parsed = JSON.parse(jsonStr);
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return parsed;
  }

  // 2. Individual env vars — also works cleanly on Vercel and local .env.firebase
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  }

  // 3. Local service account JSON file path
  const configuredPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './config/serviceAccountKey.json';
  const resolvedPath = path.isAbsolute(configuredPath)
    ? configuredPath
    : path.resolve(__dirname, '..', configuredPath);

  if (fs.existsSync(resolvedPath)) {
    return require(resolvedPath);
  }

  throw new Error(
    `Firebase Admin credentials not found.\n` +
      `Either:\n` +
      `  1. Place your Firebase service account JSON at: ${resolvedPath}\n` +
      `     (Firebase Console > Project Settings > Service Accounts > Generate new private key)\n` +
      `  2. Or set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in backend/.env.firebase (or Vercel env vars)\n` +
      `  3. Or set FIREBASE_SERVICE_ACCOUNT_JSON (raw or base64 JSON) in backend/.env.firebase (or Vercel env vars)`
  );
}

if (!admin.apps.length) {
  const serviceAccount = loadServiceAccount();
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();
const auth = admin.auth();

module.exports = { admin, db, auth };
