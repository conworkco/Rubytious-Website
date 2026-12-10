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
 *
 * Other collections used here:
 *   cvs/{uid}          the full CV. Only the owner and the teammates in `sharedWith` can read it.
 *   directory/{uid}    name, position and email of each active member, so you can pick
 *                      who to share your CV with.
 *   attendance/{uid}_{YYYY-MM-DD}   one record per member per day: checkIn / checkOut use the
 *                      server's clock (serverTimestamp), so nobody can type a fake time.
 *   announcements/{id} posts on the dashboard (admins and executives post, everyone reads)
 *   finance/{id}       company transactions (admin, exec and finance read; admin and finance write)
 *   audit/{id}         who did what and when (every signed-in member writes their own entries;
 *                      only admins read)
 *   team_public/{id}   the public Our Team card. If an admin sets `publicId` (e.g. "ceo") on your
 *                      team_members profile, your ticked skills, certificates and projects are
 *                      copied here every time you save your CV.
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
  deleteDoc,
  addDoc,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { auth, db } from "./firebase.js?v=20261210f";
import { EMAILJS } from "./email-config.js?v=20261210f";

const COLLECTION = "team_members";
const EDITABLE = ["name", "nickname", "phone", "bio", "photo"];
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
    photo: typeof data.photo === "string" && data.photo.indexOf("data:image/") === 0 ? data.photo : "",
    uid: user.uid,
    // The Security Rules find a member by UID. A profile stored under another ID (Auto-ID) only half works.
    idMismatch: data.__docId ? data.__docId !== user.uid : false,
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
  saveSession(toSession(user, Object.assign({ __docId: found.ref.id }, found.data)));
  // keep the team directory up to date (used by "Share my CV")
  setDoc(doc(db, "directory", user.uid), {
    name: String(found.data.name || "").trim() || user.email.split("@")[0],
    position: String(found.data.position || ""),
    department: String(found.data.department || ""),
    reportsTo: String(found.data.reportsTo || ""),
    publicId: String(found.data.publicId || ""),
    nickname: String(found.data.nickname || "").slice(0, 40),
    bio: String(found.data.bio || "").slice(0, 300),
    photo: typeof found.data.photo === "string" && found.data.photo.indexOf("data:image/") === 0 ? found.data.photo : "",
    email: user.email,
    updatedAt: serverTimestamp()
  }).catch((e) => console.warn("[Rubytious] directory:", e.code || e));
  syncPublicCard(found.data);
  return { user, data: found.data, docId: found.ref.id };
}

/* ---------------------------------------------------------------- attendance */
function dayKey(d) {
  d = d || new Date();
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
function toRec(snap) {
  const x = snap.data();
  const t = (v) => (v && v.toDate ? v.toDate().getTime() : null);
  return { id: snap.id, uid: x.uid, name: x.name || "", department: x.department || "", date: x.date,
    in: t(x.checkIn), out: t(x.checkOut), note: x.note || "" };
}

/* Copy the member's own profile (team_members) to their public card (team_public/{publicId}),
   so the member page shows what they keep up to date in the portal. Writes only when something changed. */
async function syncPublicCard(data) {
  const user = auth.currentUser;
  if (!user || !data || !data.publicId || data.active !== true) return;
  const t = (v) => String(v || "").trim();
  const card = { uid: user.uid, memberName: t(data.name), nickname: t(data.nickname), bio: t(data.bio).slice(0, 600),
    position: t(data.position), department: t(data.department),
    photo: typeof data.photo === "string" && data.photo.indexOf("data:image/") === 0 ? data.photo : "" };
  const key = "ruby.cardsync." + data.publicId, sig = JSON.stringify(card);
  try { if (sessionStorage.getItem(key) === sig) return; } catch (e) { /* ignore */ }
  try {
    await updateDoc(doc(db, "team_public", data.publicId), Object.assign({}, card, { profileUpdatedAt: serverTimestamp() }));
    try { sessionStorage.setItem(key, sig); } catch (e) { /* ignore */ }
  } catch (e) { console.warn("[Rubytious] public card sync:", e.code || e); }
}

/* ---------------------------------------------------------------- CV */
async function me() {
  const user = auth.currentUser || await currentUser();
  if (!user) { const e = new Error("Not signed in"); e.code = "ruby/signed-out"; throw e; }
  return user;
}

function clean(obj) {
  // Firestore does not accept `undefined`; a JSON round-trip removes it.
  return JSON.parse(JSON.stringify(obj));
}

function year(v) { return /^\d{4}/.test(String(v || "")) ? String(v).slice(0, 4) : ""; }

/* Only these parts of the CV may appear on the public website. */
function publicPart(cv) {
  const on = (it) => it && it.pub === true;
  const t = (v, n) => String(v || "").trim().slice(0, n);
  return {
    skills: (cv.skills || []).filter(on).map((it) => ({ group: t(it.group, 60), items: t(it.items, 300) }))
      .filter((it) => it.group || it.items),
    certs: (cv.certs || []).filter(on).map((it) => ({ name: t(it.name, 120), issuer: t(it.issuer, 80), year: year(it.date) }))
      .filter((it) => it.name),
    projects: (cv.projects || []).filter(on).map((it) => ({
      name: t(it.name, 100), role: t(it.role, 80), year: year(it.start),
      link: /^(https?:\/\/)?[\w-]+(\.[\w-]+)+\S*$/i.test(String(it.link || "").trim()) ? t(it.link, 200) : "",
      desc: t(String(it.bullets || "").split("\n").map((x) => x.replace(/^\s*[-•*·]\s*/, "").trim()).filter(Boolean).join(" · "), 600)
    })),
    // shown on the member page (member.html) — contact details only when the member switches them on
    education: (cv.site || {}).edu === false ? [] : (cv.edu || []).map((it) => ({ degree: t(it.degree, 120), school: t(it.school, 120) })).filter((it) => it.degree || it.school).slice(0, 3),
    email: (cv.site || {}).email === true ? t((cv.p || {}).email, 120) : "",
    phone: (cv.site || {}).phone === true ? t((cv.p || {}).phone, 40) : "",
    values: t((cv.site || {}).values, 80),
    valuesDesc: t((cv.site || {}).valuesDesc, 300),
    vision: t((cv.site || {}).vision, 600)
      .filter((it) => it.name)
  };
}

async function sendShareEmail(to, fromName, link) {
  if (!EMAILJS.serviceId || !EMAILJS.templateId || !EMAILJS.publicKey) return "not-configured";
  const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: EMAILJS.serviceId,
      template_id: EMAILJS.templateId,
      user_id: EMAILJS.publicKey,
      template_params: {
        to_name: to.name, to_email: to.email, from_name: fromName, cv_link: link,
        message: fromName + " shared their CV with you on the Rubytious Team Portal."
      }
    })
  });
  if (!res.ok) throw new Error("EmailJS " + res.status + ": " + await res.text());
  return "sent";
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
    if ("photo" in update && update.photo && update.photo.indexOf("data:image/") !== 0) delete update.photo;
    update.updatedAt = serverTimestamp();
    await updateDoc(profileRef, update);
    Object.assign(profileData, update, { updatedAt: new Date() });
    syncPublicCard(profileData);
    const user = auth.currentUser;
    if (user) saveSession(toSession(user, profileData));
    return profileData;
  },

  editable: EDITABLE.slice(),

  /* Read my CV from Firestore. Returns { cv, sharedWith, publicId }. */
  async cvLoad() {
    const user = await me();
    if (!profileData) await loadProfile();
    const snap = await getDoc(doc(db, "cvs", user.uid));
    const d = snap.exists() ? snap.data() : {};
    return { cv: d.cv || null, sharedWith: d.sharedWith || [], publicId: profileData.publicId || "" , uid: user.uid };
  },

  /* Save my CV, then copy the ticked public parts to my Our Team card. */
  async cvSave(cv) {
    const user = await me();
    if (!profileData) await loadProfile();
    await setDoc(doc(db, "cvs", user.uid), {
      cv: clean(cv),
      ownerName: String((cv.p && cv.p.name) || profileData.name || "").trim(),
      ownerEmail: user.email,
      updatedAt: serverTimestamp()
    }, { mergeFields: ["cv", "ownerName", "ownerEmail", "updatedAt"] });
    let site = "not-linked";
    if (profileData.publicId) {
      try {
        await updateDoc(doc(db, "team_public", profileData.publicId), Object.assign(publicPart(cv), { uid: user.uid, cvUpdatedAt: serverTimestamp() }));
        site = "ok";
      } catch (e) {
        console.warn("[Rubytious] website sync:", e.code || e);
        site = "error";
      }
    }
    return { site, publicId: profileData.publicId || "" };
  },

  /* Everyone in the team directory except me. */
  async team() {
    const user = await me();
    const res = await getDocs(collection(db, "directory"));
    return res.docs.filter((d) => d.id !== user.uid)
      .map((d) => Object.assign({ uid: d.id }, d.data()))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  },

  /* Everyone in the team directory, me included (organization chart). */
  async directoryAll() {
    await me();
    const res = await getDocs(collection(db, "directory"));
    return res.docs.map((d) => Object.assign({ uid: d.id }, d.data()));
  },

  /* Public website cards keyed by id (ceo, cto, ops-1 …) — readable by anyone. */
  async publicCards() {
    const res = await getDocs(collection(db, "team_public"));
    const out = {};
    res.docs.forEach((d) => { out[d.id] = d.data(); });
    return out;
  },

  /* Per-person settings that must follow the member to every device:
     which notifications they read, and their business-card edits. user_state/{uid}, owner only. */
  async userState() {
    const user = await me();
    const snap = await getDoc(doc(db, "user_state", user.uid));
    return snap.exists() ? snap.data() : {};
  },
  async saveUserState(fields) {
    const user = await me();
    const allowed = ["readIds", "card", "cardStyle", "cardQr"];
    const data = { updatedAt: serverTimestamp() };
    allowed.forEach((k) => { if (k in fields) data[k] = k === "readIds" ? (fields[k] || []).slice(-200).map(String) : clean(fields[k]); });
    await setDoc(doc(db, "user_state", user.uid), data, { mergeFields: Object.keys(data) });
  },

  /* Save who may read my CV and email the people who were just added. */
  async share(uids, people) {
    const user = await me();
    const ref = doc(db, "cvs", user.uid);
    const snap = await getDoc(ref);
    const before = snap.exists() ? (snap.data().sharedWith || []) : [];
    await setDoc(ref, { sharedWith: uids, ownerEmail: user.email, updatedAt: serverTimestamp() },
      { mergeFields: ["sharedWith", "ownerEmail", "updatedAt"] });
    const link = new URL("shared-cv.html?from=" + encodeURIComponent(user.uid), location.href).href;
    const added = uids.filter((u) => !before.includes(u));
    const fromName = (profileData && profileData.name) || user.email;
    const results = [];
    for (const u of added) {
      const p = people.find((x) => x.uid === u);
      if (!p) continue;
      try { results.push({ uid: u, name: p.name, status: await sendShareEmail(p, fromName, link) }); }
      catch (e) { console.warn("[Rubytious] email:", e); results.push({ uid: u, name: p.name, status: "error" }); }
    }
    return { link, added, removed: before.filter((u) => !uids.includes(u)), results };
  },

  /* CVs other people shared with me. */
  async sharedWithMe() {
    const user = await me();
    const q = query(collection(db, "cvs"), where("sharedWith", "array-contains", user.uid));
    const res = await getDocs(q);
    return res.docs.map((d) => {
      const x = d.data();
      return { uid: d.id, name: x.ownerName || x.ownerEmail || "", email: x.ownerEmail || "", cv: x.cv || null,
        updatedAt: x.updatedAt && x.updatedAt.toDate ? x.updatedAt.toDate() : null };
    });
  },

  publicPart,

  role() { return profileData && ROLES.includes(profileData.role) ? profileData.role : "member"; },

  /* ---------- audit log ---------- */
  async log(what, area) {
    const user = await me();
    if (!profileData) await loadProfile();
    await addDoc(collection(db, "audit"), {
      by: user.uid, byName: String(profileData.name || user.email), what: String(what).slice(0, 300),
      area: String(area || "").slice(0, 40), at: serverTimestamp()
    });
  },
  async auditList() {
    const res = await getDocs(query(collection(db, "audit"), orderBy("at", "desc"), limit(60)));
    return res.docs.map((d) => { const x = d.data(); return { id: d.id, byName: x.byName, what: x.what, area: x.area, at: x.at && x.at.toDate ? x.at.toDate() : null }; });
  },

  /* ---------- announcements ---------- */
  async announcements() {
    const res = await getDocs(query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(30)));
    return res.docs.map((d) => { const x = d.data(); return { id: d.id, title: x.title, body: x.body, tag: x.tag, by: x.by, byName: x.byName,
      createdAt: x.createdAt && x.createdAt.toDate ? x.createdAt.toDate() : null }; });
  },
  async announce(title, body, tag) {
    const user = await me();
    if (!profileData) await loadProfile();
    await addDoc(collection(db, "announcements"), {
      title: String(title).trim().slice(0, 120), body: String(body).trim().slice(0, 1000), tag: String(tag || "Announcement").slice(0, 30),
      by: user.uid, byName: String(profileData.name || user.email), createdAt: serverTimestamp()
    });
  },
  async unannounce(id) { await deleteDoc(doc(db, "announcements", id)); },

  /* ---------- finance ---------- */
  async txList() {
    const res = await getDocs(query(collection(db, "finance"), orderBy("date", "desc")));
    return res.docs.map((d) => { const x = d.data(); return { id: d.id, date: x.date, desc: x.desc, cat: x.cat, type: x.type, amt: Number(x.amt) || 0,
      receipt: x.receipt || "", byName: x.byName || "" }; });
  },
  async txAdd(t) {
    const user = await me();
    if (!profileData) await loadProfile();
    const ref = await addDoc(collection(db, "finance"), {
      date: t.date, desc: String(t.desc).trim().slice(0, 200), cat: String(t.cat).slice(0, 60),
      type: t.type === "Income" ? "Income" : "Expense", amt: Math.round(Number(t.amt) * 100) / 100,
      receipt: String(t.receipt || "").trim().slice(0, 500),
      by: user.uid, byName: String(profileData.name || user.email), createdAt: serverTimestamp()
    });
    return ref.id;
  },
  async txDelete(id) { await deleteDoc(doc(db, "finance", id)); },

  /* ---------- team management (admins) ---------- */
  async members() {
    const res = await getDocs(collection(db, COLLECTION));
    return res.docs.map((d) => Object.assign({ docId: d.id }, d.data()));
  },
  async memberUpdate(docId, fields) {
    const allowed = ["active", "role", "position", "department", "publicId", "reportsTo"];
    const update = {};
    allowed.forEach((k) => { if (k in fields) update[k] = k === "active" ? fields[k] === true : String(fields[k] || "").trim(); });
    update.updatedAt = serverTimestamp();
    await updateDoc(doc(db, COLLECTION, docId), update);
    // keep the team directory (org chart) in step — only for profiles stored under the member's UID
    try { await updateDoc(doc(db, "directory", docId), { position: update.position || "", department: update.department || "", reportsTo: update.reportsTo || "", updatedAt: serverTimestamp() }); }
    catch (e) { /* the member has not signed in yet, so there is no directory entry */ }
    // keep the public card's position / department in step (admins may update any card)
    if (update.publicId) {
      try { await updateDoc(doc(db, "team_public", update.publicId), { position: update.position || "", department: update.department || "", profileUpdatedAt: serverTimestamp() }); }
      catch (e) { console.warn("[Rubytious] public card (admin):", e.code || e); }
    }
  },

  /* ---------- attendance ---------- */
  today: dayKey,

  async attToday() {
    const user = await me();
    const snap = await getDoc(doc(db, "attendance", user.uid + "_" + dayKey()));
    return snap.exists() ? toRec(snap) : null;
  },

  async checkIn() {
    const user = await me();
    if (!profileData) await loadProfile();
    const date = dayKey();
    // setDoc on a new document = "create" in the rules; a second check-in the same day is refused.
    await setDoc(doc(db, "attendance", user.uid + "_" + date), {
      uid: user.uid,
      name: String(profileData.name || user.email),
      department: String(profileData.department || ""),
      date,
      checkIn: serverTimestamp()
    });
    return this.attToday();
  },

  async checkOut() {
    const user = await me();
    await updateDoc(doc(db, "attendance", user.uid + "_" + dayKey()), { checkOut: serverTimestamp() });
    return this.attToday();
  },

  /* All my records (newest first). */
  async attMine() {
    const user = await me();
    const res = await getDocs(query(collection(db, "attendance"), where("uid", "==", user.uid)));
    return res.docs.map(toRec).sort((a, b) => (a.date < b.date ? 1 : -1));
  },

  /* Everyone's records between two dates (YYYY-MM-DD). Admin / executive only — the rules check it. */
  async attRange(from, to) {
    const q = query(collection(db, "attendance"), where("date", ">=", from), where("date", "<=", to));
    const res = await getDocs(q);
    return res.docs.map(toRec);
  }
};

/* Portal pages (not the login page): make sure a Firebase user is really signed in. */
const PUBLIC_PAGES = ["login", "signup"];
if (document.body && !PUBLIC_PAGES.includes(document.body.getAttribute("data-page"))) {
  currentUser().then((user) => {
    if (!user) {
      try { sessionStorage.removeItem("ruby.session"); } catch (e) { /* ignore */ }
      location.replace("login.html?expired=1");
      return;
    }
    // refresh name / role / department; a deactivated member is signed out here
    loadProfile().then(() => {
      document.dispatchEvent(new CustomEvent("rubyauth:profile"));
    }, (e) => {
      if (e.code === "ruby/inactive" || e.code === "ruby/no-profile") {
        window.RubyAuth.signOut().then(() => location.replace("login.html?expired=1"));
      }
    });
  });
}

document.dispatchEvent(new CustomEvent("rubyauth:ready"));
