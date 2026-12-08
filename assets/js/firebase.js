/* Rubytious — Firebase setup (shared by every page that needs Firebase)
 *
 * The apiKey below is NOT a secret: it only tells Firebase which project to talk to.
 * Who may read or write data is decided by Firestore Security Rules in the Firebase console.
 *
 * Every file that imports Firebase must use the same SDK version as here (13.4.0).
 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyA1M71YE61XIa_V-0-12E-rjQIYYwohITY",
  authDomain: "rubytious-website.firebaseapp.com",
  projectId: "rubytious-website",
  storageBucket: "rubytious-website.firebasestorage.app",
  messagingSenderId: "25385076681",
  appId: "1:25385076681:web:16a409e86615aa074cca18",
  measurementId: "G-X43CZH3QSJ"
};

const app = initializeApp(firebaseConfig);

// Firestore = database, Auth = sign-in
export const db = getFirestore(app);
export const auth = getAuth(app);
