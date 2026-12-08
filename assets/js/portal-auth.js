/* Rubytious Team Portal — Firebase sign-in and "My profile" data
 *
 * Loaded as a module on every portal page. It exposes window.RubyAuth so the
 * classic script portal.js can call it.
 *
 * Data model (Firestore collection `team_members`):
 *   Document ID = the member's Firebase Auth UID   (recommended)
 *   or any ID with an `email` field equal to the sign-in email (fallback).
 *   Fields: name, position, department, email, active (boolean), createdAt (timestamp)
 *   Optional fields this page can edit: name, nickname, phone, bio  (+ updatedAt)
 *   Optional field `role`: "admin" | "exec" | "finance" | "member" (default "member")
 *
 * Sign-up (portal/signup.html) creates team_members/{uid} with active: false.
 * The member can sign in only after an admin sets active to true.
 */
import {
  createUserWithEmailAndPassword,
  updateProfile,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  updateDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";

const COLLECTION = "team_members";
const EDITABLE = ["name", "nickname", "phone", "bio"];
const ROLES = ["admin", "exec", "finance", "member"];

let profileRef = null;   // where the signed-in member's document lives
let profileData = null;

/* Wait for Firebase to tell us who is signed in (null = nobody). */
function currentUser() {
  return new Promise((resolve) => {
    const stop = onAuthStateChanged(auth, (user) => { stop(); resolve(user); });
  });
}

/* Find the member document: first by UID, then by email. */
async function findProfile(user) {
  const byUid = doc(db, COLLECTION, user.uid);
  const snap = await getDoc(byUid).catch((e) => {
    if (e.code === "permission-denied") return null;   // rules may only allow the email match
    throw e;
  });
  if (snap && snap.exists()) return { ref: byUid, data: snap.data() };

  const q = query(collection(db, COLLECTION), where("email", "==", user.email), limit(1));
  const res = await getDocs(q);
  if (!res.empty) return { ref: res.docs[0].ref, data: res.docs[0].data() };
  return null;
}

function toSession(user, data) {
  const role = ROLES.includes(data.role) ? data.role : "member";
  return {
    email: user.email,
    name: (data.name || "").trim() || user.email.split("@")[0],
    role,
    position: data.position || "",
    department: data.department || "",
    uid: user.uid,
    last: Date.now()
  };
}

function saveSession(s) {
  try { sessionStorage.setItem("ruby.session", JSON.stringify(s)); } catch (e) { /* private mode */ }
}

/* Load the profile of whoever is signed in. Throws an Error with .code on problems. */
async function loadProfile() {
  const user = auth.currentUser || await currentUser();
  if (!user) { const e = new Error("Not signed in"); e.code = "ruby/signed-out"; throw e; }
  const found = await findProfile(user);
  if (!found) { const e = new Error("No profile"); e.code = "ruby/no-profile"; throw e; }
  if (found.data.active !== true) { const e = new Error("Inactive"); e.code = "ruby/inactive"; throw e; }
  profileRef = found.ref;
  profileData = found.data;
  saveSession(toSession(user, found.data));
  return { user, data: found.data, docId: found.ref.id };
}

window.RubyAuth = {
  async signIn(email, password) {
    await signInWithEmailAndPassword(auth, email, password);
    try {
      return await loadProfile();
    } catch (e) {
      await signOut(auth);          // no usable profile: do not leave a half-signed-in user
      throw e;
    }
  },

  async signOut() {
    try { sessionStorage.removeItem("ruby.session"); } catch (e) { /* ignore */ }
    await signOut(auth);
  },

  /* Self sign-up: creates the Auth account and a team_members profile that waits
     for approval (active: false). An admin turns it on in the Firebase console. */
  async signUp({ email, password, name, nickname, phone }) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const user = cred.user;
    try {
      await updateProfile(user, { displayName: name });
      // If an admin already created a profile for this email, use that one.
      const existing = await findProfile(user).catch(() => null);
      if (existing) return { status: existing.data.active === true ? "ready" : "pending" };
      await setDoc(doc(db, COLLECTION, user.uid), {
        name: String(name || "").trim(),
        nickname: String(nickname || "").trim(),
        phone: String(phone || "").trim(),
        email: user.email,
        position: "",
        department: "",
        active: false,
        createdAt: serverTimestamp()
      });
      return { status: "pending" };
    } finally {
      await signOut(auth);   // nobody stays signed in until approved
      try { sessionStorage.removeItem("ruby.session"); } catch (e) { /* ignore */ }
    }
  },

  resetPassword(email) {
    return sendPasswordResetEmail(auth, email);
  },

  loadProfile,

  /* Save only the fields a member may edit about themselves. */
  async saveProfile(fields) {
    if (!profileRef) await loadProfile();
    const update = {};
    EDITABLE.forEach((k) => {
      if (k in fields) update[k] = String(fields[k] || "").trim();
    });
    update.updatedAt = serverTimestamp();
    await updateDoc(profileRef, update);
    Object.assign(profileData, update, { updatedAt: new Date() });
    const user = auth.currentUser;
    if (user) saveSession(toSession(user, profileData));
    return profileData;
  },

  editable: EDITABLE.slice()
};

/* Portal pages (not the login page): make sure a Firebase user is really signed in. */
const PUBLIC_PAGES = ["login", "signup"];
if (document.body && !PUBLIC_PAGES.includes(document.body.getAttribute("data-page"))) {
  currentUser().then((user) => {
    if (!user) {
      try { sessionStorage.removeItem("ruby.session"); } catch (e) { /* ignore */ }
      location.replace("login.html?expired=1");
    }
  });
}

document.dispatchEvent(new CustomEvent("rubyauth:ready"));
