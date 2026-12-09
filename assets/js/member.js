/* Rubytious — one team member's page: member.html?id=ceo
 *
 * 1. Basic info (names, role, photo) comes from the cards on team.html, so the page still
 *    works if Firestore is unavailable.
 * 2. Firestore `team_public/{id}` (active == true) adds what the member chose to publish from
 *    their CV: education, skills, values, vision, projects, certificates and — only if they
 *    switched it on — email and phone.
 * 3. Firestore `works` (public == true, uid = team_public.uid) gives the certificates and
 *    activity photos stored in the member's Google Drive. They fill the slideshow.
 */
import { doc, getDoc, collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db } from "./firebase.js?v=20261210d";

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const bil = (th, en) => `<span class="l-th" lang="th">${th}</span><span class="l-en" lang="en">${en}</span>`;
const nw = (n) => esc(n).split(/\s+/).filter(Boolean).map((w) => `<span class="nw">${w}</span>`).join(" ");
const T = (s) => (window.RubyPrefs ? window.RubyPrefs.t(s) : s);
const href = (u) => { u = str(u); if (!u) return ""; const full = /^https?:\/\//i.test(u) ? u : "https://" + u; try { const x = new URL(full); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch (e) { return ""; } };
const thumb = (id, w) => "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w" + (w || 1600);
const KIND = { cert: ["ใบรับรอง", "Certificate"], activity: ["กิจกรรม", "Activity"], project: ["ผลงาน", "Project"] };
const isTH = () => !window.RubyPrefs || window.RubyPrefs.lang() === "th";

const id = (new URLSearchParams(location.search).get("id") || "").toLowerCase();

function notFound() {
  $("#mb-name").innerHTML = bil("ไม่พบสมาชิกคนนี้", "Member not found");
  document.querySelector(".mb2-grid").hidden = true;
  $("#mb-body").innerHTML = `<p class="body">${bil("ลิงก์นี้อาจไม่ถูกต้อง หรือสมาชิกคนนี้ไม่ได้อยู่ในทีมแล้ว", "This link may be wrong, or the person is no longer on the team.")}</p>
    <a class="btn btn-primary" href="team.html">${bil("กลับไปหน้าทีมของเรา", "Back to Our Team")}</a>`;
}

async function baseFromTeamPage() {
  const res = await fetch("team.html", { cache: "no-cache" });
  const dom = new DOMParser().parseFromString(await res.text(), "text/html");
  const b = [...dom.querySelectorAll(".ts-thumb[data-member-id]")].find((x) => x.getAttribute("data-member-id") === id);
  if (!b) return null;
  const g = (a) => b.getAttribute(a) || "";
  const av = b.querySelector(".ts-av img");
  return {
    name_th: g("data-name-th"), name_en: g("data-name-en"), nick_th: g("data-nick-th"), nick_en: g("data-nick-en"),
    position: g("data-title"), department: g("data-group"), abbr: g("data-abbr"), img: g("data-img"),
    avatar: av ? av.getAttribute("src") : ""
  };
}

/* ---------------------------------------------------------------- header + info card */
function paintHead(m) {
  const nameTh = m.name_th || m.name_en, nameEn = m.name_en || m.name_th;
  document.title = (nameEn || "Team member") + " — Rubytious";
  $("#mb-group").textContent = T(m.department || "");
  $("#mb-name").innerHTML = bil(nw(nameTh), nw(nameEn));
  $("#mb-role").textContent = T(m.position || "");
  $("#mb-nick").innerHTML = (m.nick_th || m.nick_en) ? bil("(" + esc(m.nick_th || m.nick_en) + ")", "(" + esc(m.nick_en || m.nick_th) + ")") : "";
  const av = $("#mb-avatar");
  if (m.avatar || m.img) { av.src = m.avatar || m.img; av.alt = nameEn; av.hidden = false; }
}

function paintInfo(m) {
  $("#mb-info-h").innerHTML = bil("ข้อมูลส่วนตัว", "Personal information");
  const rows = [];
  const row = (th, en, val) => rows.push(`<div class="mb2-row"><dt>${bil(th, en)}</dt><dd>${val}</dd></div>`);
  row("ชื่อ", "Name", bil(esc(m.name_th || m.name_en), esc(m.name_en || m.name_th)));
  if (m.nick_th || m.nick_en) row("ชื่อเล่น", "Nickname", bil(esc(m.nick_th || m.nick_en), esc(m.nick_en || m.nick_th)));
  if (m.position) row("ตำแหน่ง", "Position", esc(T(m.position)));
  if (str(m.department)) row("แผนก", "Department", esc(T(m.department)));
  const edu = (Array.isArray(m.education) ? m.education : []).filter((e) => e && (str(e.degree) || str(e.school)));
  if (edu.length) row("การศึกษา", "Education", edu.map((e) => esc([str(e.degree), str(e.school)].filter(Boolean).join(" · "))).join("<br>"));
  if (str(m.about)) rows.push(`<div class="mb2-row mb2-col"><dt>${bil("เกี่ยวกับฉัน", "About me")}</dt><dd>${esc(m.about)}</dd></div>`);
  if (str(m.phone)) row("โทร", "Phone", `<a href="tel:${esc(str(m.phone).replace(/[^+0-9]/g, ""))}">${esc(m.phone)}</a>`);
  if (str(m.email)) row("อีเมล", "Email", `<a class="mb2-mail" href="mailto:${esc(m.email)}">${esc(m.email)}</a>`);
  const skills = [];
  (Array.isArray(m.skills) ? m.skills : []).forEach((g) => str(g && g.items).split(",").forEach((x) => { x = x.trim(); if (x) skills.push(x); }));
  if (skills.length) rows.push(`<div class="mb2-row mb2-col"><dt>${bil("ทักษะ", "Skills")}</dt><dd><ul class="mb2-skills">${skills.slice(0, 10).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></dd></div>`);
  if (str(m.values)) {
    const v = str(m.values);
    rows.push(`<div class="mb2-row mb2-col"><dt>${bil("ค่านิยมที่ฉันยึดถือ", "Values I hold")}</dt><dd><span class="mb2-value"><b>${esc(v.charAt(0))}</b>${esc(v.slice(1))}</span>${str(m.valuesDesc) ? `<span class="mb2-value-d">${esc(m.valuesDesc)}</span>` : ""}</dd></div>`);
  }
  $("#mb-info").innerHTML = rows.join("");
  const vis = str(m.vision);
  $("#mb-vision-wrap").hidden = !vis;
  $("#mb-vision-h").innerHTML = bil("วิสัยทัศน์", "Vision");
  $("#mb-vision").textContent = vis;
}

/* ---------------------------------------------------------------- slideshow */
let slides = [], cur = 0, timer = null;
function paintSlides(works, m) {
  slides = [];
  works.forEach((w) => (w.files || []).forEach((f) => {
    if (slides.length < 24 && (/^image\//.test(f.mime) || f.mime === "application/pdf")) slides.push({ src: thumb(f.id), title: w.title, org: w.org, date: w.date, kind: w.kind });
  }));
  const box = $("#mb-slides");
  $("#mb-frame").classList.toggle("is-empty", !slides.length);
  if (!slides.length) {
    // no published certificates yet — show an empty certificate, never the member's photo
    box.innerHTML = `<div class="mb2-empty"><span class="mb2-empty-ic" aria-hidden="true"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5"/></svg></span>
      <strong>${bil("ใบรับรองและผลงาน", "Certificates &amp; works")}</strong><span>${bil("ยังไม่มีใบรับรองหรือผลงานที่เผยแพร่", "Nothing published yet")}</span></div>`;
    $("#mb-dots").innerHTML = ""; $("#mb-cap").innerHTML = "";
    $("#mb-prev").hidden = $("#mb-next").hidden = true;
    return;
  }
  box.innerHTML = slides.map((s, i) => `<figure class="mb2-slide${i === 0 ? " on" : ""}" role="group" aria-roledescription="slide" aria-label="${i + 1} / ${slides.length}">
      <img src="${esc(s.src)}" alt="${esc(s.title || m.name_en || "")}" ${i > 1 ? 'loading="lazy"' : ""} referrerpolicy="no-referrer"></figure>`).join("");
  $("#mb-dots").innerHTML = slides.length > 1 ? slides.map((_, i) => `<button type="button" role="tab" aria-label="${i + 1}" aria-selected="${i === 0}"${i === 0 ? ' class="on"' : ""}></button>`).join("") : "";
  $("#mb-prev").hidden = $("#mb-next").hidden = slides.length < 2;
  cur = 0; caption(); restart();
}
function caption() {
  const s = slides[cur] || {};
  const p = String(s.date || "").split("-");
  const d = p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(isTH() ? "th-TH" : "en-GB", { month: "long", year: "numeric" }) : "";
  const k = KIND[s.kind];
  $("#mb-cap").innerHTML = s.title ? `${k ? `<span class="mb2-kind">${bil(k[0], k[1])}</span>` : ""}<strong>${esc(s.title)}</strong>${[s.org, d].filter(Boolean).map((x) => " · " + esc(x)).join("")}` : "";
}
function go(i) {
  if (!slides.length) return;
  cur = (i + slides.length) % slides.length;
  document.querySelectorAll(".mb2-slide").forEach((el, k) => el.classList.toggle("on", k === cur));
  document.querySelectorAll("#mb-dots button").forEach((el, k) => { el.classList.toggle("on", k === cur); el.setAttribute("aria-selected", String(k === cur)); });
  caption();
}
function restart() {
  clearInterval(timer);
  if (slides.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setInterval(() => go(cur + 1), 5000);
}
function bindSlides() {
  $("#mb-prev").addEventListener("click", () => { go(cur - 1); restart(); });
  $("#mb-next").addEventListener("click", () => { go(cur + 1); restart(); });
  $("#mb-dots").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; go([...b.parentNode.children].indexOf(b)); restart(); });
  const fr = $("#mb-frame");
  fr.addEventListener("mouseenter", () => clearInterval(timer));
  fr.addEventListener("mouseleave", restart);
  fr.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") { go(cur - 1); restart(); } if (e.key === "ArrowRight") { go(cur + 1); restart(); } });
  let x0 = null;
  fr.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  fr.addEventListener("touchend", (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { go(cur + (dx < 0 ? 1 : -1)); restart(); } });
}

/* ---------------------------------------------------------------- works + projects below */
function paintBody(m, works) {
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
  const sec = [];
  if (works.length) {
    sec.push(`<section class="mb-sec" aria-labelledby="mb-works-h"><h2 class="h3" id="mb-works-h">${bil("ใบรับรอง กิจกรรม และผลงาน", "Certificates, activities &amp; works")}</h2>
      <div class="mb2-works">${works.map((w) => {
        const k = KIND[w.kind] || KIND.cert;
        const cover = w.cover ? `<img src="${esc(thumb(w.cover, 700))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : "";
        const p = String(w.date || "").split("-");
        const d = p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(isTH() ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
        return `<article class="panel mb2-work"><div class="mb2-work-cover">${cover}<span class="badge mb2-work-k k-${esc(w.kind)}">${bil(k[0], k[1])}</span></div>
          <div class="mb2-work-body"><h3 class="h4">${esc(w.title)}</h3><p class="micro">${esc([w.org, d].filter(Boolean).join(" · "))}</p>
          ${str(w.desc) ? `<p class="small">${esc(w.desc)}</p>` : ""}
          ${w.folderUrl ? `<a class="link-arrow" href="${esc(href(w.folderUrl))}" target="_blank" rel="noopener">${bil("ดูไฟล์ทั้งหมด", "View all files")} (${(w.files || []).length})</a>` : ""}</div></article>`;
      }).join("")}</div></section>`);
  }
  const projects = list(m.projects).filter((p) => str(p.name));
  if (projects.length) {
    sec.push(`<section class="mb-sec" aria-labelledby="mb-projects-h"><h2 class="h3" id="mb-projects-h">${bil("โปรเจกต์", "Projects")}</h2>
      <div class="mb-cards">${projects.map((p) => {
        const link = href(p.link);
        return `<article class="panel mb-card"><p class="micro mono">${esc(str(p.year))}</p><h3 class="h4">${esc(p.name)}</h3>
          ${str(p.role) ? `<p class="small mb-card-role">${esc(p.role)}</p>` : ""}${str(p.desc) ? `<p class="small">${esc(p.desc)}</p>` : ""}
          ${link ? `<a class="link-arrow" href="${esc(link)}" target="_blank" rel="noopener">${bil("ดูผลงาน", "View project")}</a>` : ""}</article>`;
      }).join("")}</div></section>`);
  }
  const certs = list(m.certs).filter((c) => str(c.name));
  if (certs.length) {
    sec.push(`<section class="mb-sec" aria-labelledby="mb-certs-h"><h2 class="h3" id="mb-certs-h">${bil("เกียรติบัตรและการอบรม", "Certificates &amp; training")}</h2>
      <ul class="mb-certs">${certs.map((c) => `<li class="panel"><span class="mb-cert-ic" aria-hidden="true">✦</span><span><strong>${esc(c.name)}</strong><span class="small">${esc([str(c.issuer), str(c.year)].filter(Boolean).join(" · "))}</span></span></li>`).join("")}</ul></section>`);
  }
  $("#mb-body").innerHTML = sec.join("");
}

async function main() {
  if (!/^[a-z0-9-]{1,30}$/.test(id)) { notFound(); return; }
  bindSlides();
  let base = null;
  try { base = await baseFromTeamPage(); } catch (e) { console.warn("[Rubytious] member base:", e); }
  if (base) { paintHead(base); paintInfo(base); }

  let live = null, works = [];
  try {
    const snap = await getDoc(doc(db, "team_public", id));
    if (snap.exists() && snap.data().active === true) live = snap.data();
  } catch (e) { console.warn("[Rubytious] member Firestore unavailable, using page data.", e); }
  if (!base && !live) { notFound(); return; }

  const m = Object.assign({}, base || {});
  if (live) {
    ["name_th", "name_en", "nick_th", "nick_en", "position", "department", "abbr", "img", "bio_th", "bio_en",
     "email", "phone", "values", "valuesDesc", "vision"].forEach((k) => { if (str(live[k])) m[k] = str(live[k]); });
    // kept up to date from the member's profile in the Team Portal
    if (str(live.nickname)) { m.nick_th = str(live.nickname); m.nick_en = str(live.nickname); }
    if (str(live.bio)) m.about = str(live.bio);
    if (/^data:image\//.test(str(live.photo))) m.avatar = str(live.photo);
    ["skills", "certs", "projects", "education"].forEach((k) => { m[k] = live[k]; });
    if (str(live.uid)) {
      try {
        const res = await getDocs(query(collection(db, "works"), where("uid", "==", live.uid), where("public", "==", true)));
        works = res.docs.map((d) => d.data()).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
      } catch (e) { console.warn("[Rubytious] works unavailable:", e); }
    }
  }
  paintHead(m);
  paintInfo(m);
  paintSlides(works, m);
  paintBody(m, works);
}

main();
