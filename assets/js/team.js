/* Rubytious — Firestore team_public sync (Approach B: Merge + HTML Fallback)
 *
 * - Reads public team profiles from Firestore collection `team_public` (where active == true).
 * - Matches only the 8 existing members (ceo, cto, cfo, cmo, cdo, ops-1, ops-2, ops-3).
 * - Merges only non-empty fields from Firestore; missing fields and unmigrated members
 *   continue using the existing HTML fallback without altering design or layout.
 * - On index.html (compact mode): keeps the exact showcase fields without extra bio.
 * - On team.html (full mode): additionally populates optional bio_th / bio_en when present.
 * - Each member's skills, certificates and projects are shown on member.html?id=… (see member.js).
 */
import {
  collection,
  getDocs,
  query,
  where
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db } from "./firebase.js?v=20261209x";

const ALLOWED_MEMBER_IDS = new Set([
  "ceo",
  "cto",
  "cfo",
  "cmo",
  "cdo",
  "ops-1",
  "ops-2",
  "ops-3"
]);

const THAI_RE = /[\u0E00-\u0E7F]/;

function pickText(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"]/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;"
  })[ch]);
}

function formatNoWrapName(name) {
  return escapeHtml(name)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => `<span class="nw">${word}</span>`)
    .join(" ");
}

function resolveMemberId(docId, data) {
  const idLower = String(docId || "").trim().toLowerCase();
  if (ALLOWED_MEMBER_IDS.has(idLower)) return idLower;

  const keyLower = pickText(data.memberKey)?.toLowerCase();
  if (keyLower && ALLOWED_MEMBER_IDS.has(keyLower)) return keyLower;

  return null;
}

function resolveBilingualPair(primaryTh, primaryEn, singleFallback) {
  let th = pickText(primaryTh);
  let en = pickText(primaryEn);
  const single = pickText(singleFallback);

  if (single) {
    if (THAI_RE.test(single)) {
      if (!th) th = single;
    } else if (!en) {
      en = single;
    }
  }
  return { th, en };
}

function applyMemberToButton(btn, data, isFullMode) {
  let changed = false;

  const department = pickText(data.department);
  if (department && department !== btn.getAttribute("data-group")) {
    btn.setAttribute("data-group", department);
    changed = true;
  }

  const abbr = pickText(data.abbr);
  if (abbr) {
    if (abbr !== btn.getAttribute("data-abbr")) {
      btn.setAttribute("data-abbr", abbr);
      changed = true;
    }
    const trEl = btn.querySelector(".ts-tr");
    if (trEl) {
      const nextShort = abbr.toUpperCase() === "OPS" ? "Operations" : abbr;
      if (trEl.textContent !== nextShort) {
        trEl.textContent = nextShort;
      }
    }
  }

  const position = pickText(data.position);
  if (position && position !== btn.getAttribute("data-title")) {
    btn.setAttribute("data-title", position);
    changed = true;
  }

  const names = resolveBilingualPair(data.name_th, data.name_en, data.name);
  if (names.th) {
    if (names.th !== btn.getAttribute("data-name-th")) {
      btn.setAttribute("data-name-th", names.th);
      changed = true;
    }
    const thSpan = btn.querySelector(".ts-tn .l-th");
    if (thSpan) thSpan.innerHTML = formatNoWrapName(names.th);
  }
  if (names.en) {
    if (names.en !== btn.getAttribute("data-name-en")) {
      btn.setAttribute("data-name-en", names.en);
      changed = true;
    }
    const enSpan = btn.querySelector(".ts-tn .l-en");
    if (enSpan) enSpan.innerHTML = formatNoWrapName(names.en);
  }

  const nicks = resolveBilingualPair(data.nick_th, data.nick_en, data.nickname);
  if (nicks.th && nicks.th !== btn.getAttribute("data-nick-th")) {
    btn.setAttribute("data-nick-th", nicks.th);
    changed = true;
  }
  if (nicks.en && nicks.en !== btn.getAttribute("data-nick-en")) {
    btn.setAttribute("data-nick-en", nicks.en);
    changed = true;
  }

  const img = pickText(data.img);
  if (img && img !== btn.getAttribute("data-img")) {
    btn.setAttribute("data-img", img);
    changed = true;
  }

  const avatar = pickText(data.avatar);
  if (avatar) {
    const avImg = btn.querySelector(".ts-av img");
    if (avImg && avImg.getAttribute("src") !== avatar) {
      avImg.setAttribute("src", avatar);
    }
  }

  if (typeof data.order === "number" && Number.isFinite(data.order)) {
    btn.setAttribute("data-order", String(data.order));
  }

  if (isFullMode) {
    const bioTh = pickText(data.bio_th);
    const bioEn = pickText(data.bio_en);
    if (bioTh) {
      btn.setAttribute("data-bio-th", bioTh);
      changed = true;
    }
    if (bioEn) {
      btn.setAttribute("data-bio-en", bioEn);
      changed = true;
    }
  }

  return changed;
}

function sortThumbsWithinGroups(root) {
  const rows = root.querySelectorAll(".ts-grp-row");
  rows.forEach((row) => {
    const items = Array.from(row.querySelectorAll(".ts-thumb"));
    const hasCustomOrder = items.some((el) => el.hasAttribute("data-order"));
    if (!hasCustomOrder) return;

    items.forEach((el, idx) => {
      if (!el.hasAttribute("data-html-index")) {
        el.setAttribute("data-html-index", String(idx));
      }
    });

    items.sort((a, b) => {
      const orderA = a.hasAttribute("data-order")
        ? Number(a.getAttribute("data-order"))
        : Number.MAX_SAFE_INTEGER;
      const orderB = b.hasAttribute("data-order")
        ? Number(b.getAttribute("data-order"))
        : Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return Number(a.getAttribute("data-html-index")) - Number(b.getAttribute("data-html-index"));
    });

    items.forEach((el) => row.appendChild(el));
  });
}

async function syncTeamFromFirestore() {
  const root = document.querySelector(".ts");
  if (!root) return;

  const isFullMode = root.getAttribute("data-team-mode") === "full";
  const buttonMap = new Map();
  root.querySelectorAll(".ts-thumb[data-member-id]").forEach((btn) => {
    buttonMap.set(btn.getAttribute("data-member-id").toLowerCase(), btn);
  });

  if (buttonMap.size === 0) return;

  try {
    const q = query(
      collection(db, "team_public"),
      where("active", "==", true)
    );
    const snapshot = await getDocs(q);

    let anyUpdated = false;
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || data.active !== true) return;

      const memberId = resolveMemberId(docSnap.id, data);
      if (!memberId) return;

      const btn = buttonMap.get(memberId);
      if (!btn) return;

      if (applyMemberToButton(btn, data, isFullMode)) {
        anyUpdated = true;
      }
    });

    sortThumbsWithinGroups(root);

    if (anyUpdated && window.RubyTeamShowcase && typeof window.RubyTeamShowcase.refresh === "function") {
      window.RubyTeamShowcase.refresh();
    }
  } catch (err) {
    // Graceful fallback: keep existing HTML content intact
    console.warn("[Rubytious Team] Firestore sync unavailable, using HTML fallback.", err);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", syncTeamFromFirestore);
} else {
  syncTeamFromFirestore();
}
