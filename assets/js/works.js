/* Rubytious Team Portal — Certificates & achievements (portal/works.html)
 *
 * Files go to the member's OWN Google Drive:
 *   My Drive / Rubytious — Certificates & Works / <date> <title> / files…
 * A record of each piece of work is kept in Firestore `works/{id}` so the portal and the public
 * member page (member.html) can list it. Files marked "show on the company website" are shared
 * as "anyone with the link can view" so the website can show them.
 *
 * Google sign-in uses Google Identity Services with the drive.file scope: the portal can only
 * see and change files it created itself, never the rest of the member's Drive.
 */
import { GOOGLE } from "./google-config.js?v=20261210a";
import { auth, db } from "./firebase.js?v=20261210a";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  collection, query, where, getDocs, getDoc, addDoc, updateDoc, deleteDoc, doc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const ROOT_NAME = "Rubytious — Certificates & Works";
const FOLDER = "application/vnd.google-apps.folder";
const MAX_FILE = 20 * 1024 * 1024, MAX_FILES = 20;
const KIND = { cert: "Certificate", activity: "Activity", project: "Project" };

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const T = (s) => (window.RubyPrefs ? window.RubyPrefs.t(s) : s);
const TH = () => window.RubyPrefs && window.RubyPrefs.lang() === "th";
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const thumb = (id, w) => "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w" + (w || 800);

let user = null, profile = null, works = [], filter = "all", pending = [];
let token = null, tokenExp = 0, tokenClient = null, gisLoading = null;

/* ------------------------------------------------------------ Google sign-in (token) */
function loadGis() {
  if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
  if (gisLoading) return gisLoading;
  gisLoading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => resolve(); s.onerror = () => reject(new Error("Could not load Google sign-in"));
    document.head.appendChild(s);
  });
  return gisLoading;
}
/* Must be called from a click (the browser only allows the Google pop-up after a user action). */
function getToken() {
  if (token && Date.now() < tokenExp - 60000) return Promise.resolve(token);
  return loadGis().then(() => new Promise((resolve, reject) => {
    if (!tokenClient) {
      tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE.clientId,
        scope: "https://www.googleapis.com/auth/drive.file",
        callback: () => {}
      });
    }
    tokenClient.callback = (resp) => {
      if (resp.error) { reject(new Error(resp.error)); return; }
      token = resp.access_token; tokenExp = Date.now() + (Number(resp.expires_in) || 3600) * 1000;
      paintDrive(); resolve(token); loadPrivateThumbs();
    };
    tokenClient.error_callback = (e) => reject(new Error(e && e.type || "popup_closed"));
    tokenClient.requestAccessToken({ prompt: token ? "" : "consent", hint: user && user.email });
  }));
}

/* ------------------------------------------------------------ Drive API */
async function drive(path, opts) {
  const res = await fetch("https://www.googleapis.com/drive/v3/" + path, Object.assign({}, opts, {
    headers: Object.assign({ Authorization: "Bearer " + token, "Content-Type": "application/json" }, (opts || {}).headers)
  }));
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error((data.error && data.error.message) || ("Drive " + res.status)); e.status = res.status; throw e; }
  return data;
}
const q = (s) => String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
async function makeFolder(name, parent) {
  return drive("files?fields=id,webViewLink", { method: "POST", body: JSON.stringify({ name, mimeType: FOLDER, parents: parent ? [parent] : undefined }) });
}
async function rootFolder() {
  const key = "ruby.driveRoot." + user.uid;
  const cached = localStorage.getItem(key);
  if (cached) {
    try { const f = await drive("files/" + cached + "?fields=id,trashed"); if (f && !f.trashed) return cached; } catch (e) { /* recreate */ }
  }
  const found = await drive("files?q=" + encodeURIComponent("name='" + q(ROOT_NAME) + "' and mimeType='" + FOLDER + "' and trashed=false") + "&fields=files(id)&spaces=drive");
  const id = found.files && found.files[0] ? found.files[0].id : (await makeFolder(ROOT_NAME)).id;
  try { localStorage.setItem(key, id); } catch (e) { /* ignore */ }
  return id;
}
function upload(file, parent, onProgress) {
  return new Promise((resolve, reject) => {
    const boundary = "rubytious" + Math.random().toString(36).slice(2);
    const meta = JSON.stringify({ name: file.name, parents: [parent] });
    const body = new Blob([
      "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + meta + "\r\n",
      "--" + boundary + "\r\nContent-Type: " + (file.type || "application/octet-stream") + "\r\n\r\n", file,
      "\r\n--" + boundary + "--"
    ]);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType");
    xhr.setRequestHeader("Authorization", "Bearer " + token);
    xhr.setRequestHeader("Content-Type", "multipart/related; boundary=" + boundary);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    xhr.onload = () => { if (xhr.status >= 200 && xhr.status < 300) resolve(JSON.parse(xhr.responseText)); else reject(new Error("Upload failed (" + xhr.status + ")")); };
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.send(body);
  });
}
async function setPublic(folderId, on) {
  if (on) {
    await drive("files/" + folderId + "/permissions?fields=id", { method: "POST", body: JSON.stringify({ role: "reader", type: "anyone" }) });
  } else {
    const list = await drive("files/" + folderId + "/permissions?fields=permissions(id,type)");
    for (const p of (list.permissions || []).filter((x) => x.type === "anyone")) await drive("files/" + folderId + "/permissions/" + p.id, { method: "DELETE" });
  }
}

/* ------------------------------------------------------------ UI: Drive status */
function paintDrive() {
  const t = $("#wk-drive-t"), s = $("#wk-drive-s"), btn = $("#wk-connect"), box = $("#wk-drive");
  if (!GOOGLE.clientId) {
    box.classList.add("off");
    t.textContent = T("Google Drive is not set up yet");
    s.textContent = T("An administrator needs to add the Google Client ID in assets/js/google-config.js. You can still see your existing works.");
    btn.hidden = true; $("#wk-submit").disabled = true; return;
  }
  box.classList.toggle("on", !!token);
  t.textContent = token ? T("Connected to Google Drive") : T("Google Drive");
  s.textContent = token ? (user.email + " · " + T("files are saved in your own Drive")) : T("Connect once per session. Files are saved in your own Google Drive.");
  btn.hidden = !!token;
}

/* ------------------------------------------------------------ UI: list */
function dateLabel(d) {
  const p = String(d || "").split("-");
  return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(window.RubyPrefs ? RubyPrefs.locale() : "th-TH", { day: "numeric", month: "short", year: "numeric" }) : "";
}
const CERT_PH = '<span class="wk-ph"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5"/></svg></span>';
const privThumbs = {};   // private covers: short-lived thumbnail links fetched with the Drive token
async function loadPrivateThumbs() {
  if (!token) return;
  for (const w of works.filter((x) => !x.public && x.cover && !privThumbs[x.cover])) {
    try { const f = await drive("files/" + w.cover + "?fields=thumbnailLink"); if (f.thumbnailLink) privThumbs[w.cover] = f.thumbnailLink.replace(/=s\d+$/, "=s800"); } catch (e) { /* keep placeholder */ }
  }
  paintList();
}
function paintList() {
  const list = works.filter((w) => filter === "all" || w.kind === filter);
  $("#wk-count").textContent = list.length;
  ["cert", "activity", "project"].forEach((k) => { const el = $("#wk-n-" + k); if (el) el.textContent = works.filter((w) => w.kind === k).length; });
  $$("[data-wf]").forEach((b) => { const on = b.getAttribute("data-wf") === filter; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  $("#wk-grid").innerHTML = list.map((w) => {
    const src = w.cover ? (w.public ? thumb(w.cover, 800) : privThumbs[w.cover]) : "";
    const cover = (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + CERT_PH;
    return '<article class="panel wk-card" data-id="' + esc(w.id) + '">' +
      '<div class="wk-cover">' + cover + '<span class="badge wk-kind-b k-' + esc(w.kind) + '">' + esc(T(KIND[w.kind] || "Certificate")) + '</span></div>' +
      '<div class="wk-body"><h3 class="h4" data-no-i18n>' + esc(w.title) + '</h3>' +
      '<p class="micro" data-no-i18n>' + esc([w.org, dateLabel(w.date)].filter(Boolean).join(" · ")) + '</p>' +
      '<p class="wk-meta"><span class="wk-chip">' + (w.files || []).length + (TH() ? " ไฟล์" : " file(s)") + '</span><span class="wk-chip ' + (w.public ? "wk-pub" : "wk-priv") + '">' + esc(T(w.public ? "On the website" : "Private")) + '</span></p></div>' +
      '<div class="wk-actions">' +
        (w.folderUrl ? '<a class="btn btn-ghost btn-sm" href="' + esc(w.folderUrl) + '" target="_blank" rel="noopener">' + esc(T("Open in Drive")) + '</a>' : '') +
        '<button type="button" class="btn btn-ghost btn-sm" data-w="more">' + esc(T("Add files")) + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-w="vis">' + esc(T(w.public ? "Make private" : "Show on website")) + '</button>' +
        '<button type="button" class="ent-btn del" data-w="del" aria-label="Delete"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>' +
      '</div></article>';
  }).join("") || '<div class="panel wk-empty">' + CERT_PH + '<p class="body" style="margin:0">' + esc(T("No works yet.")) + '</p><p class="small" style="margin:0">' + esc(T("Add your first certificate, activity or project with the form.")) + '</p></div>';
}
async function loadWorks() {
  const res = await getDocs(query(collection(db, "works"), where("uid", "==", user.uid)));
  works = res.docs.map((d) => Object.assign({ id: d.id }, d.data()))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  paintList();
  loadPrivateThumbs();
}

/* ------------------------------------------------------------ UI: form */
function paintFiles() {
  $("#wk-file-list").innerHTML = pending.map((f, i) =>
    '<li><span class="wk-fi">' + (f.type === "application/pdf" ? "PDF" : "IMG") + '</span><span class="wk-fn" data-no-i18n>' + esc(f.name) + '</span><span class="micro">' + (f.size / 1048576).toFixed(1) + ' MB</span>' +
    '<button type="button" class="ent-btn" data-rm="' + i + '" aria-label="Remove file">✕</button></li>').join("");
}
function addFiles(list) {
  const msg = $("#wk-msg"); msg.textContent = ""; msg.className = "pf-msg";
  Array.from(list || []).forEach((f) => {
    if (!/^image\//.test(f.type) && f.type !== "application/pdf") { msg.textContent = T("Only images and PDF files can be added."); msg.className = "pf-msg err"; return; }
    if (f.size > MAX_FILE) { msg.textContent = f.name + " — " + T("larger than 20 MB."); msg.className = "pf-msg err"; return; }
    if (pending.length >= MAX_FILES) return;
    pending.push(f);
  });
  paintFiles();
}
function progress(text, frac) {
  $("#wk-progress").hidden = text == null;
  $("#wk-progress-t").textContent = text || "";
  $("#wk-bar-i").style.width = Math.round((frac || 0) * 100) + "%";
}
async function uploadAll(files, parent) {
  const out = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    progress((TH() ? "กำลังอัปโหลด " : "Uploading ") + (i + 1) + "/" + files.length + " · " + f.name, i / files.length);
    const r = await upload(f, parent, (p) => progress((TH() ? "กำลังอัปโหลด " : "Uploading ") + (i + 1) + "/" + files.length + " · " + f.name, (i + p) / files.length));
    out.push({ id: r.id, name: r.name, mime: r.mimeType });
  }
  return out;
}
function niceError(e) {
  const m = String(e && e.message || e);
  if (/popup_closed|access_denied|popup_failed/i.test(m)) return T("Google sign-in was cancelled.");
  if (/permission-denied/i.test(e && e.code || "")) return T("The database refused this. Ask an administrator to publish the Firestore rules for works.");
  return T("Something went wrong. Please try again.") + " (" + m.slice(0, 120) + ")";
}

/* ------------------------------------------------------------ start */
function bind() {
  $("#wk-date").value = new Date().toISOString().slice(0, 10);
  $("#wk-connect").addEventListener("click", () => getToken().catch((e) => { $("#wk-drive-s").textContent = niceError(e); }));
  $(".wk-kind").addEventListener("click", (e) => {
    const b = e.target.closest("[data-kind]"); if (!b) return;
    $$(".wk-kind [data-kind]").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
  });
  $("#wk-files").addEventListener("change", function () { addFiles(this.files); this.value = ""; });
  const drop = $("#wk-drop");
  ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", (e) => addFiles(e.dataTransfer.files));
  $("#wk-file-list").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { pending.splice(+b.getAttribute("data-rm"), 1); paintFiles(); } });
  $$("[data-wf]").forEach((b) => b.addEventListener("click", () => { filter = b.getAttribute("data-wf"); paintList(); }));

  $("#wk-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#wk-msg"), title = $("#wk-title").value.trim(), btn = $("#wk-submit");
    msg.className = "pf-msg";
    if (!title) { msg.textContent = T("Add a title."); msg.className = "pf-msg err"; $("#wk-title").focus(); return; }
    if (!pending.length) { msg.textContent = T("Choose at least one file."); msg.className = "pf-msg err"; return; }
    btn.disabled = true; msg.textContent = "";
    try {
      await getToken();
      progress(T("Preparing folders…"), 0);
      const root = await rootFolder();
      const date = $("#wk-date").value;
      const folder = await makeFolder((date ? date + " " : "") + title, root);
      const files = await uploadAll(pending, folder.id);
      const isPublic = $("#wk-public").checked;
      if (isPublic) { progress(T("Sharing for the website…"), 1); await setPublic(folder.id, true); }
      const cover = (files.find((f) => /^image\//.test(f.mime)) || files[0]).id;
      await addDoc(collection(db, "works"), {
        uid: user.uid, title, kind: $(".wk-kind .on").getAttribute("data-kind"), date: date || "",
        org: $("#wk-org").value.trim(), desc: $("#wk-desc").value.trim(),
        folderId: folder.id, folderUrl: folder.webViewLink || ("https://drive.google.com/drive/folders/" + folder.id),
        files, cover, public: isPublic, createdAt: serverTimestamp()
      });
      linkWebsiteCard();
      pending = []; paintFiles();
      $("#wk-title").value = ""; $("#wk-org").value = ""; $("#wk-desc").value = "";
      progress(null); msg.textContent = T("Saved to your Google Drive."); msg.className = "pf-msg ok";
      await loadWorks();
    } catch (err) {
      progress(null); msg.textContent = niceError(err); msg.className = "pf-msg err";
      console.warn("[Rubytious] works upload:", err);
    }
    btn.disabled = !GOOGLE.clientId;
  });

  let moreFor = null;
  $("#wk-grid").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-w]"); if (!b) return;
    const w = works.find((x) => x.id === b.closest("[data-id]").getAttribute("data-id")); if (!w) return;
    const act = b.getAttribute("data-w");
    try {
      if (act === "more") { if (!GOOGLE.clientId) return; await getToken(); moreFor = w; $("#wk-more").click(); return; }
      if (act === "vis") {
        if (!GOOGLE.clientId) return;
        b.disabled = true; await getToken(); await setPublic(w.folderId, !w.public);
        await updateDoc(doc(db, "works", w.id), { public: !w.public });
        await loadWorks(); return;
      }
      if (act === "del") {
        if (!confirm(T("Remove this work from the portal and the website? Its folder will be moved to the trash in your Google Drive."))) return;
        if (GOOGLE.clientId) { try { await getToken(); await drive("files/" + w.folderId, { method: "PATCH", body: JSON.stringify({ trashed: true }) }); } catch (x) { console.warn("[Rubytious] trash folder:", x); } }
        await deleteDoc(doc(db, "works", w.id));
        await loadWorks();
      }
    } catch (err) { b.disabled = false; alert(niceError(err)); console.warn(err); }
  });
  $("#wk-more").addEventListener("change", async function () {
    const files = Array.from(this.files || []).filter((f) => (/^image\//.test(f.type) || f.type === "application/pdf") && f.size <= MAX_FILE);
    this.value = ""; if (!moreFor || !files.length) return;
    try {
      const added = await uploadAll(files, moreFor.folderId);
      const all = (moreFor.files || []).concat(added);
      await updateDoc(doc(db, "works", moreFor.id), { files: all, cover: moreFor.cover || added[0].id });
      progress(null); await loadWorks();
    } catch (err) { progress(null); alert(niceError(err)); }
  });
}

/* Let the public member page find this member's works (team_public/{publicId}.uid). */
async function linkWebsiteCard() {
  try {
    if (profile && profile.publicId) await updateDoc(doc(db, "team_public", profile.publicId), { uid: user.uid });
  } catch (e) { /* not linked or not allowed — the CV page does this too */ }
}

onAuthStateChanged(auth, async (u) => {
  if (!u || user) return;   // portal-auth.js sends signed-out people to the login page
  user = u;
  const ready = () => { bind(); paintDrive(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else ready();
  try {
    const snap = await getDoc(doc(db, "team_members", u.uid));
    profile = snap.exists() ? snap.data() : null;
    await loadWorks();
  } catch (e) {
    $("#wk-grid").innerHTML = '<p class="err">' + esc(niceError(e)) + "</p>";
  }
});
