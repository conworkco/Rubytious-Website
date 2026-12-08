/* Rubytious — one team member's page: member.html?id=ceo
 *
 * 1. Reads the member's basic info (names, role, photo) from the cards on team.html,
 *    so the page still works if Firestore is unavailable.
 * 2. Reads Firestore `team_public/{id}` (only when active == true) for updated details plus
 *    the skills, certificates and projects the member ticked "Show on the company website"
 *    in their CV in the Team Portal.
 */
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db } from "./firebase.js?v=20261209g";

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const bil = (th, en) => `<span class="l-th" lang="th">${th}</span><span class="l-en" lang="en">${en}</span>`;
const nw = (n) => esc(n).split(/\s+/).filter(Boolean).map((w) => `<span class="nw">${w}</span>`).join(" ");
const T = (s) => (window.RubyPrefs ? window.RubyPrefs.t(s) : s);
const href = (u) => { u = str(u); if (!u) return ""; const full = /^https?:\/\//i.test(u) ? u : "https://" + u; try { const x = new URL(full); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch (e) { return ""; } };

const id = (new URLSearchParams(location.search).get("id") || "").toLowerCase();

function notFound() {
  $("#mb-name").innerHTML = bil("ไม่พบสมาชิกคนนี้", "Member not found");
  $("#mb-body").innerHTML = `<p class="body">${bil("ลิงก์นี้อาจไม่ถูกต้อง หรือสมาชิกคนนี้ไม่ได้อยู่ในทีมแล้ว", "This link may be wrong, or the person is no longer on the team.")}</p>
    <a class="btn btn-primary" href="team.html">${bil("กลับไปหน้าทีมของเรา", "Back to Our Team")}</a>`;
}

async function baseFromTeamPage() {
  const res = await fetch("team.html", { cache: "no-cache" });
  const html = await res.text();
  const dom = new DOMParser().parseFromString(html, "text/html");
  const b = [...dom.querySelectorAll(".ts-thumb[data-member-id]")].find((x) => x.getAttribute("data-member-id") === id);
  if (!b) return null;
  const g = (a) => b.getAttribute(a) || "";
  return {
    name_th: g("data-name-th"), name_en: g("data-name-en"), nick_th: g("data-nick-th"), nick_en: g("data-nick-en"),
    position: g("data-title"), department: g("data-group"), abbr: g("data-abbr"), img: g("data-img")
  };
}

function paintHead(m) {
  const nameTh = m.name_th || m.name_en, nameEn = m.name_en || m.name_th;
  document.title = (nameEn || "Team member") + " — Rubytious";
  $("#mb-group").textContent = T(m.department || "");
  $("#mb-name").innerHTML = bil(nw(nameTh), nw(nameEn));
  $("#mb-nick").innerHTML = (m.nick_th || m.nick_en) ? bil("(" + esc(m.nick_th || m.nick_en) + ")", "(" + esc(m.nick_en || m.nick_th) + ")") : "";
  $("#mb-role").textContent = T(m.position || "");
  const bioTh = str(m.bio_th), bioEn = str(m.bio_en);
  $("#mb-bio").hidden = !(bioTh || bioEn);
  $("#mb-bio").innerHTML = bil(esc(bioTh || bioEn), esc(bioEn || bioTh));
  const img = $("#mb-img");
  if (m.img) { img.src = m.img; img.alt = `${nameEn} (${nameTh}), ${T(m.position || "")}`; img.hidden = false; }
}

function paintBody(m) {
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
  const projects = list(m.projects).filter((p) => str(p.name));
  const certs = list(m.certs).filter((c) => str(c.name));
  const skills = list(m.skills).filter((g) => str(g.items));
  const sec = [];
  const jump = [];

  if (projects.length) {
    jump.push(["mb-projects", bil("ผลงาน", "Projects") + ` <span class="mb-count">${projects.length}</span>`]);
    sec.push(`<section id="mb-projects" class="mb-sec" aria-labelledby="mb-projects-h">
      <h2 class="h3" id="mb-projects-h">${bil("ผลงาน", "Projects")}</h2>
      <div class="mb-cards">${projects.map((p) => {
        const link = href(p.link);
        return `<article class="panel mb-card">
          <p class="micro mono">${esc([str(p.year)].filter(Boolean).join(""))}</p>
          <h3 class="h4">${esc(p.name)}</h3>
          ${str(p.role) ? `<p class="small mb-card-role">${esc(p.role)}</p>` : ""}
          ${str(p.desc) ? `<p class="small">${esc(p.desc)}</p>` : ""}
          ${link ? `<a class="link-arrow" href="${esc(link)}" target="_blank" rel="noopener">${bil("ดูผลงาน", "View project")}</a>` : ""}
        </article>`;
      }).join("")}</div></section>`);
  }
  if (certs.length) {
    jump.push(["mb-certs", bil("เกียรติบัตรและการอบรม", "Certificates &amp; training") + ` <span class="mb-count">${certs.length}</span>`]);
    sec.push(`<section id="mb-certs" class="mb-sec" aria-labelledby="mb-certs-h">
      <h2 class="h3" id="mb-certs-h">${bil("เกียรติบัตรและการอบรม", "Certificates &amp; training")}</h2>
      <ul class="mb-certs">${certs.map((c) => `<li class="panel"><span class="mb-cert-ic" aria-hidden="true">✦</span>
        <span><strong>${esc(c.name)}</strong><span class="small">${esc([str(c.issuer), str(c.year)].filter(Boolean).join(" · "))}</span></span></li>`).join("")}</ul></section>`);
  }
  if (skills.length) {
    jump.push(["mb-skills", bil("ทักษะ", "Skills")]);
    sec.push(`<section id="mb-skills" class="mb-sec" aria-labelledby="mb-skills-h">
      <h2 class="h3" id="mb-skills-h">${bil("ทักษะ", "Skills")}</h2>
      <div class="mb-skill-groups">${skills.map((g) => `<div class="mb-skill-group">
        ${str(g.group) ? `<p class="tx-h">${esc(g.group)}</p>` : ""}
        <div class="tx-chips">${str(g.items).split(",").map((x) => x.trim()).filter(Boolean).map((x) => `<span class="tx-chip">${esc(x)}</span>`).join("")}</div>
      </div>`).join("")}</div></section>`);
  }

  $("#mb-jump").innerHTML = jump.length > 1 ? jump.map(([k, label]) => `<a href="#${k}">${label}</a>`).join("") : "";
  $("#mb-body").innerHTML = sec.length ? sec.join("") :
    `<div class="panel mb-empty"><p class="body" style="margin:0">${bil("ยังไม่มีผลงานที่เผยแพร่", "No published work yet.")}</p>
     <p class="small" style="margin:0">${bil("สมาชิกเพิ่มผลงานได้จากระบบหลังบ้านของทีม", "Members add work from the Team Portal.")}</p></div>`;
}

async function main() {
  if (!/^[a-z0-9-]{1,30}$/.test(id)) { notFound(); return; }
  let base = null;
  try { base = await baseFromTeamPage(); } catch (e) { console.warn("[Rubytious] member base:", e); }
  if (base) paintHead(base);

  let live = null;
  try {
    const snap = await getDoc(doc(db, "team_public", id));
    if (snap.exists() && snap.data().active === true) live = snap.data();
  } catch (e) {
    console.warn("[Rubytious] member Firestore unavailable, using page data.", e);
  }
  if (!base && !live) { notFound(); return; }

  const m = Object.assign({}, base || {});
  if (live) {
    ["name_th", "name_en", "nick_th", "nick_en", "position", "department", "abbr", "img", "bio_th", "bio_en"].forEach((k) => {
      if (str(live[k])) m[k] = str(live[k]);
    });
    m.skills = live.skills; m.certs = live.certs; m.projects = live.projects;
  }
  paintHead(m);
  paintBody(m);
}

main();
