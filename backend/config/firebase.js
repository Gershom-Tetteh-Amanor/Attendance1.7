'use strict';

const admin = require('firebase-admin');
const path  = require('path');
const fs    = require('fs');

let db;

function initFirebase() {
  if (admin.apps.length) {
    db = admin.database();
    return db;
  }

  const keyPath = path.resolve(process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
  if (!fs.existsSync(keyPath)) {
    throw new Error(
      `Firebase service account key not found at: ${keyPath}\n` +
      `Download it from Firebase Console → Project Settings → Service Accounts`
    );
  }

  const serviceAccount = JSON.parse(fs.readFileSync(keyPath, 'utf8'));

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DATABASE_URL,
    databaseAuthVariableOverride: { uid: 'server' }, // used in DB security rules
  });

  db = admin.database();

  // Test connection
  db.ref('.info/connected').once('value', snap => {
    if (snap.val()) {
      console.log('✅ Firebase Realtime Database connected');
    }
  });

  return db;
}

function getDB() {
  if (!db) throw new Error('Firebase not initialised. Call initFirebase() first.');
  return db;
}

module.exports = { initFirebase, getDB };
