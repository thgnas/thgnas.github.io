/* GEORJOTRAD — interface (lit les JSON produits par le moteur Python dans data/). */
"use strict";

const REPO = "https://github.com/thgnas/GEORJOTRAD";
const LC = window.LightweightCharts;
const app = document.getElementById("app");

let SCAN = null;
let PF = null;
const assetCache = {};
let charts = [];

// ------------------------------------------------------------------ utilitaires

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isNum = (v) => typeof v === "number" && isFinite(v);
const zero = (v, d) => Math.abs(v) < 0.5 * 10 ** -d ? 0 : v;
const num = (v, d = 2) => isNum(v) ? zero(v, d).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—";
const eur = (v, d = 2) => isNum(v) ? num(v, d) + " €" : "—";
const pct = (v, d = 1, sign = true) => isNum(v) ? (sign && zero(v * 100, d) > 0 ? "+" : "") + zero(v * 100, d).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }) + " %" : "—";
const prob = (v) => isNum(v) ? Math.round(v * 100) + " %" : "—";
const cls = (v) => !isNum(v) || v === 0 ? "" : v > 0 ? "up" : "down";
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const safeName = (t) => t.replace("^", "_");
const MEM = {};  // secours quand le navigateur refuse de garder les données du site
const store = {
  get(k, d) { try { const v = localStorage.getItem("gj." + k); if (v !== null) return JSON.parse(v); } catch { /* bloqué */ } return k in MEM ? MEM[k] : d; },
  set(k, v) { MEM[k] = v; try { localStorage.setItem("gj." + k, JSON.stringify(v)); return true; } catch { return false; } },
};

const BADGES = { "ACHAT FORT": "b-af", "ACHAT": "b-a", "NEUTRE": "b-n", "ALLÉGER": "b-al", "ÉVITER": "b-e" };
const badge = (label) => `<span class="badge ${BADGES[label] || "b-n"}">${esc(label)}</span>`;
const scoreColor = (s) => s >= 62 ? "var(--up)" : s >= 45 ? "var(--accent)" : s >= 30 ? "var(--warn)" : "var(--down)";
const ring = (s, size = "") => `<div class="ring ${size}" style="--p:${Math.round(s)};--ring-c:${scoreColor(s)}"><span>${Math.round(s)}</span></div>`;
const isBuy = (r) => r.label === "ACHAT" || r.label === "ACHAT FORT";
const assetLink = (t) => `#/actif/${encodeURIComponent(t)}`;

// ------------------------------------------------------------------ icônes (traits fins) à la place des emojis
// Les textes du moteur et de l'interface gardent leurs emojis comme repères ; à l'affichage, polish() les remplace
// par une icône dessinée ou les retire : une seule écriture visuelle, sobre, sur tout le site.

const ICON_PATHS = {
  flame: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z",
  gem: "M6 3h12l4 6-10 13L2 9z M11 3 8 9l4 13 4-13-3-6 M2 9h20",
  cal: "M8 2v4 M16 2v4 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M3 10h18",
  target: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M12 6a6 6 0 1 0 0 12 6 6 0 1 0 0-12 M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4",
  flask: "M10 2v7.31 M14 9.3V2 M8.5 2h7 M14 9.3a6.5 6.5 0 1 1-4 0 M5.52 16h12.96",
  brief: "M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16",
  chart: "M3 3v18h18 M18 17V9 M13 17V5 M8 17v-3",
  check: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M9 12l2 2 4-4",
  pin: "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z M12 7a3 3 0 1 0 0 6 3 3 0 1 0 0-6",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20 M2 12h20",
  note: "M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4 M6 12h.01 M18 12h.01",
  shield: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
  lock: "M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z M7 11V7a5 5 0 0 1 10 0v4",
  sprout: "M7 20h10 M10 20c5.5-2.5.8-6.4 3-10 M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z",
  compass: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M16.24 7.76l-1.8 5.41a2 2 0 0 1-1.27 1.27L7.76 16.24l1.8-5.41a2 2 0 0 1 1.27-1.27z",
  bank: "M3 22h18 M6 18v-7 M10 18v-7 M14 18v-7 M18 18v-7 M12 2l8 5H4z",
  alert: "M21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z M12 9v4 M12 17h.01",
  user: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2 M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8",
  stop: "M7.86 2h8.28L22 7.86v8.28L16.14 22H7.86L2 16.14V7.86z M15 9l-6 6 M9 9l6 6",
  clip: "M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2",
  thermo: "M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0z",
  bot: "M12 8V4H8 M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z M2 14h2 M20 14h2 M15 13v2 M9 13v2",
  receipt: "M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z M16 8H8 M16 12H8 M13 16H8",
  bulb: "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5 M9 18h6 M10 22h4",
  calc: "M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M8 6h8 M16 14v4 M16 10h.01 M12 10h.01 M8 10h.01 M12 14h.01 M8 14h.01 M12 18h.01 M8 18h.01",
  x: "M18 6L6 18 M6 6l12 12",
  spark: "M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z",
  trend: "M22 7l-8.5 8.5-5-5L2 17 M16 7h6v6",
  trenddown: "M22 17l-8.5-8.5-5 5L2 7 M16 17h6v-6",
  trophy: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6 M18 9h1.5a2.5 2.5 0 0 0 0-5H18 M4 22h16 M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22 M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22 M18 2H6v7a6 6 0 0 0 12 0V2z",
  snow: "M2 12h20 M12 2v20 M20 16l-4-4 4-4 M4 8l4 4-4 4 M16 4l-4 4-4-4 M8 20l4-4 4 4",
  monitor: "M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M8 21h8 M12 17v4",
  news: "M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2 M18 14h-8 M15 18h-5 M10 6h8v4h-8z",
  home: "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8 M3 10a2 2 0 0 1 .71-1.53l7-6a2 2 0 0 1 2.58 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  search: "M11 3a8 8 0 1 0 0 16 8 8 0 1 0 0-16 M21 21l-4.3-4.3",
  book: "M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z",
};
const icon = (name, extra = "") => `<svg class="ic ic-${name} ${extra}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON_PATHS[name]}"/></svg>`;

const EMOJI_ICON = {
  "🔥": "flame", "💎": "gem", "📅": "cal", "🎯": "target", "🧪": "flask", "💼": "brief", "📊": "chart", "✅": "check", "📍": "pin",
  "🌍": "globe", "💶": "note", "🛡": "shield", "🔐": "lock", "🔒": "lock", "🌱": "sprout", "🧭": "compass", "🏦": "bank", "🏛": "bank",
  "⚠": "alert", "🚨": "alert", "🧑": "user", "🛑": "stop", "📋": "clip", "📑": "clip", "🌡": "thermo", "🤖": "bot", "🧾": "receipt",
  "💡": "bulb", "🧮": "calc", "❌": "x", "✨": "spark", "💪": "trend", "🏆": "trophy", "🥇": "trophy", "🥶": "snow", "🖥": "monitor",
  "📈": "trend", "📉": "trenddown", "📰": "news", "🏠": "home", "🔎": "search", "📖": "book",
};
const EMOJI_DOT = { "🔴": "down", "🟠": "warn", "🟡": "mid", "🟢": "up" };
const cp = (...c) => String.fromCodePoint(...c);
const EMOJI_SET = `[${cp(0x1F000)}-${cp(0x1FAFF)}${cp(0x2600)}-${cp(0x2604)}${cp(0x2607)}-${cp(0x26FF)}${cp(0x2705, 0x274C, 0x2728, 0x23F8)}]`;
const EMOJI_RE = new RegExp(`${EMOJI_SET}(?:${cp(0xFE0F)}|${cp(0x200D)}${EMOJI_SET})*${cp(0xFE0F)}?[ ${cp(0xA0)}]?`, "gu");
const NO_ICON = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "svg", "path", "CANVAS"]);

function emojiHtml(raw) {
  const base = [...raw.trim()][0];
  if (EMOJI_DOT[base]) return `<span class="sdot s-${EMOJI_DOT[base]}"></span>`;
  return EMOJI_ICON[base] ? icon(EMOJI_ICON[base]) : "";
}

function polish(root) {
  if (!root) return;
  if (root.nodeType === 3) root = root.parentNode;
  if (!root || root.nodeType !== 1 || NO_ICON.has(root.nodeName)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const todo = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    EMOJI_RE.lastIndex = 0;
    if (EMOJI_RE.test(n.nodeValue)) todo.push(n);
  }
  for (const n of todo) {
    const parent = n.parentNode;
    if (!parent || NO_ICON.has(parent.nodeName) || parent.closest("svg")) continue;
    if (parent.nodeName === "OPTION" || parent.closest("select")) { n.nodeValue = n.nodeValue.replace(EMOJI_RE, ""); continue; }
    const tpl = document.createElement("template");
    tpl.innerHTML = esc(n.nodeValue).replace(EMOJI_RE, emojiHtml);
    parent.replaceChild(tpl.content, n);
  }
}

new MutationObserver((muts) => {
  for (const m of muts) {
    if (m.type === "characterData") polish(m.target);
    else m.addedNodes.forEach((n) => polish(n));
  }
}).observe(document.documentElement, { childList: true, subtree: true, characterData: true });

document.querySelectorAll("[data-ic]").forEach((el) => { el.innerHTML = icon(el.dataset.ic); });

function fmtDate(iso, withTime = true) {
  if (!iso) return "—";
  const d = new Date(iso);
  const o = { day: "2-digit", month: "2-digit", year: "numeric" };
  if (withTime && iso.length > 10) Object.assign(o, { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleString("fr-FR", o);
}

// ------------------------------------------------------------------ données chiffrées (site publié)
// scripts/chiffrer-site.py : gzip puis AES-256-GCM, clé PBKDF2-SHA256 tirée du mot de passe et du sel de data/cle.json.

let CLE = null;
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function dechiffrer(j) {
  const brut = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(j.iv) }, CLE, unb64(j.d));
  return new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}

async function deriverCle(mdp, meta) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(mdp), "PBKDF2", false, ["deriveKey"]);
  CLE = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: unb64(meta.sel), iterations: meta.iterations },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  try {
    const iv = unb64(meta.temoin.iv);
    await crypto.subtle.decrypt({ name: "AES-GCM", iv }, CLE, unb64(meta.temoin.d));
    return true;
  } catch {
    CLE = null;
    return false;
  }
}

async function deverrouiller() {
  const r = await fetch("data/cle.json", { cache: "no-cache" });
  if (!r.ok) return; // site local : données en clair
  const meta = await r.json();
  if (await deriverCle(store.get("mdp", ""), meta)) return;
  await new Promise((ok) => {
    app.innerHTML = `<form class="card lock" id="f-mdp">
      <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#17305a"/><path d="M7.5 21l5.2-5.4 3.8 3.3 7.6-8.4" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24.1" cy="10.5" r="2.3" fill="#c9a45c"/><path d="M7.5 25.2h17" stroke="#c9a45c" stroke-width="1.3" stroke-linecap="round"/></svg><div class="lk-brand">GEORJO<b>TRAD</b></div>
      <h2>Espace privé</h2><p class="muted">Saisis ton mot de passe, ou colle le code de connexion copié depuis ton autre appareil.</p>
      ${LIEN && LIEN.ok ? `<p class="warn" style="font-size:13px">${LIEN.mdp ? "Ta clé du portefeuille est bien enregistrée, mais le mot de passe du QR code n'est plus le bon (il a changé depuis la connexion du PC) : saisis-le une fois ici." : "Ta clé du portefeuille est bien enregistrée : saisis le mot de passe une fois ici."}</p>` : ""}
      <input id="mdp" type="password" autocomplete="current-password" style="width:100%" autofocus>
      <p id="mdp-err" class="down" style="min-height:1.2em"></p><button class="btn" style="width:100%">Ouvrir</button></form>`;
    document.getElementById("f-mdp").addEventListener("submit", async (e) => {
      e.preventDefault();
      const mdp = document.getElementById("mdp").value;
      if (mdp.length > 40 && lierAppareil(mdp) && await deriverCle(store.get("mdp", ""), meta)) {
        app.innerHTML = `<div class="loading">Chargement des données…</div>`;
        ok();
      } else if (await deriverCle(mdp, meta)) {
        store.set("mdp", mdp);
        app.innerHTML = `<div class="loading">Chargement des données…</div>`;
        ok();
      } else {
        document.getElementById("mdp-err").textContent = "Mot de passe incorrect.";
      }
    });
  });
}

async function getJSON(path) {
  const r = await fetch(path, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${path} : HTTP ${r.status}`);
  const j = await r.json();
  if (!j || !j.gj_chiffre) return j;
  if (!CLE) { await deverrouiller(); } // nouvelle publication : nouveau sel
  try {
    return JSON.parse(await dechiffrer(j));
  } catch {
    CLE = null; // le sel a changé depuis l'ouverture de la page
    await deverrouiller();
    return JSON.parse(await dechiffrer(j));
  }
}

async function getAsset(ticker) {
  if (!assetCache[ticker]) assetCache[ticker] = getJSON(`data/assets/${encodeURIComponent(safeName(ticker))}.json`);
  return assetCache[ticker];
}

function sparkline(values, w = 220, h = 48) {
  const v = values.filter(isNum);
  if (v.length < 2) return "";
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const pts = v.map((x, i) => `${(i / (v.length - 1) * w).toFixed(1)},${(h - 2 - (x - lo) / span * (h - 4)).toFixed(1)}`).join(" ");
  const col = v[v.length - 1] >= v[0] ? "var(--up)" : "var(--down)";
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}

// ------------------------------------------------------------------ renseignement de marché

const fgColor = (v) => v < 25 ? "var(--down)" : v < 45 ? "var(--warn)" : v < 55 ? "var(--muted)" : "var(--up)";
const FG_COMP = { momentum: "Élan du CAC 40", largeur: "Largeur du marché", plus_hauts: "Plus hauts vs plus bas", force: "Hausse médiane 1 mois",
  volatilite: "Volatilité (VIX)", valeur_refuge: "Actions vs or" };

function fgScale(v) {
  return `<div class="fg-scale"><span style="background:var(--down)"></span><span style="background:var(--warn)"></span><span style="background:var(--grid)"></span>
    <span style="background:color-mix(in srgb, var(--up) 60%, transparent)"></span><span style="background:var(--up)"></span>
    <i style="left:${Math.max(0, Math.min(100, v))}%"></i></div>
    <div class="fg-legend"><span>Peur extrême</span><span>Neutre</span><span>Avidité extrême</span></div>`;
}

function briefCard() {
  const b = SCAN.brief;
  if (!b) return "";
  return `<div class="card mb brief"><h2>🧭 Le brief du jour <span class="muted" style="font-weight:500;font-size:12px">· rédigé automatiquement par le robot à partir de toutes les sources</span></h2>
    ${b.paragraphes.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`;
}

function sentimentCard() {
  const f = SCAN.sentiment;
  if (!f) return "";
  const delta = (v, l) => isNum(v) ? `<span><span class="muted">${l}</span> <b class="num" style="color:${fgColor(v)}">${Math.round(v)}</b></span>` : "";
  return `<div class="card"><h2>🌡️ Baromètre peur / avidité</h2>
    <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap">
      <span class="num" style="font-size:34px;font-weight:800;color:${fgColor(f.score)}">${Math.round(f.score)}</span>
      <b style="font-size:16px;color:${fgColor(f.score)}">${esc(f.label)}</b>
      <span class="muted" style="margin-left:auto;display:flex;gap:10px;font-size:12px">${delta(f.semaine, "1 sem.")}${delta(f.mois, "1 mois")}${delta(f.an, "1 an")}</span>
    </div>
    ${fgScale(f.score)}
    <div class="mt">${Object.entries(f.composantes).map(([k, v]) => `<div class="bar"><span>${FG_COMP[k] || k}</span>
      <div class="track"><div class="fill" style="width:${v}%;background:${fgColor(v)}"></div></div><span class="num r">${Math.round(v)}</span></div>`).join("")}</div>
    <div style="margin-top:6px">${sparkline(f.historique.v, 300, 44)}</div>
    <p class="muted" style="font-size:12px;margin:6px 0 0">Calculé chaque soir sur les 200 valeurs suivies. Chaque composante est comparée à sa dernière année (0 = niveau le plus craintif, 100 = le plus euphorique).
      Acheter quand les autres ont peur, être prudent quand ils sont euphoriques.</p></div>`;
}

function macroCard() {
  const M = SCAN.macro || [];
  if (!M.length) return "";
  const val = (m) => m.ticker === "EURUSD=X" ? num(m.valeur, 4) : m.unite === "%" ? num(m.valeur, 2) + " %" : num(m.valeur, m.valeur > 100 ? 0 : 2) + (m.unite === "$" ? " $" : "");
  return `<div class="card"><h2>🌍 Macro & matières premières</h2><div class="macro">
    ${M.map((m) => `<div class="macro-i"><div class="muted" style="font-size:12px">${esc(m.nom)}</div>
      <div class="num" style="font-size:18px;font-weight:700">${val(m)}</div>
      <div style="font-size:12px">${m.ticker === "BCE" ? `<span class="muted">depuis le ${fmtDate(m.depuis, false)}${m.precedent !== m.valeur ? ` (avant ${num(m.precedent, 2)} %)` : ""}</span>`
        : `<span class="${m.ticker === "^VIX" ? cls(-m.var_1m) : cls(m.var_1m)}">${pct(m.var_1m)}</span> <span class="muted">1 mois</span>`}</div>
      ${m.historique ? sparkline(m.historique, 120, 26) : ""}</div>`).join("")}
  </div><p class="muted" style="font-size:12px;margin:8px 0 0">VIX élevé = marchés inquiets. Taux en hausse = pression sur les actions de croissance. Euro fort = pénalise les exportateurs européens.</p></div>`;
}

function agendaCard(events, titre = "📅 Agenda des 30 prochains jours", limit = 14) {
  const today = new Date().toISOString().slice(0, 10);
  const ev = (events || []).filter((e) => e.date >= today).slice(0, limit);
  if (!ev.length) return `<div class="card"><h2>${titre}</h2><p class="muted">Aucune publication ni dividende annoncé.</p></div>`;
  return `<div class="card"><h2>${titre}</h2><div class="agenda">
    ${ev.map((e) => `<a class="ag ${e.detenu ? "held" : ""}" href="${assetLink(e.ticker)}">
      <span class="ag-d num">${new Date(e.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}</span>
      <span class="ag-n"><b>${esc(e.nom)}</b> ${e.detenu ? "💼" : ""}<br><span class="muted" style="font-size:12px">${e.type === "resultats" ? "📊 Résultats" : `💶 Dividende${isNum(e.montant) ? ` ${num(e.montant)} (${pct(e.rendement, 1, false)})` : ""}`}</span></span></a>`).join("")}
  </div></div>`;
}


// ------------------------------------------------------------------ dossier d'analyse (engine/analyse.py)

const VERDICT_TON = { "Acheter": "up", "Renforcer": "up", "Garder": "accent", "Neutre": "accent", "À surveiller": "accent", "Attendre": "warn",
  "Alléger": "warn", "Réexaminer": "warn", "Vendre": "down", "Éviter": "down" };
const nf1 = (v) => isNum(v) ? v.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "—";
const noteTon = (n) => n >= 6.5 ? "up" : n >= 4.5 ? "accent" : n >= 3 ? "warn" : "down";
const verdictBadge = (v) => `<span class="badge vd vd-${VERDICT_TON[v] || "accent"}">${esc(v)}</span>`;

function piliersHtml(d) {
  return `<div class="piliers">${Object.values(d.piliers).map((p) => `<div class="pil" title="${esc(p.faits.join(" "))}">
    <span>${esc(p.nom)}</span><div class="track"><i class="t-${noteTon(p.note)}" style="width:${p.note * 10}%"></i></div><b>${nf1(p.note)}</b></div>`).join("")}</div>`;
}

function ligneHtml(li) {
  if (!li) return "";
  return `<div class="dos-ligne"><span>Ta ligne</span><b>${num(li.quantite, 0)} titres</b><span>PRU <b>${num(li.pru)} €</b></span>
    <span class="${cls(li.plus_value_pct)}"><b>${pct(li.plus_value_pct)}</b></span><span><b>${pct(li.poids, 0, false)}</b> du PEA</span></div>`;
}

// santé financière (Piotroski, Altman, DuPont — modèles de FinanceToolkit)
function santeHtml(sa) {
  if (!sa) return "";
  const p = sa.piotroski, z = sa.altman, du = sa.dupont;
  const zTon = z ? (z.zone === "saine" ? "up" : z.zone === "grise" ? "warn" : "down") : "";
  return `<h3 class="mt">Santé financière <span class="muted" style="font-weight:400;font-size:12px">· comptes ${esc((sa.exercice || "").slice(0, 4))}</span></h3>
    <div class="sante">
      ${p ? `<div><span>Piotroski F-Score</span><b class="${p.score / p.sur >= 0.75 ? "up" : p.score / p.sur >= 0.5 ? "" : "down"}">${p.score}/${p.sur}</b><small>${esc(p.lecture)}</small>
        <details><summary>Les ${p.sur} tests</summary><ul class="ftests">${p.tests.map((t) => `<li class="${t.ok ? "ok" : "ko"}">${esc(t.test)}</li>`).join("")}</ul></details></div>` : ""}
      ${z ? `<div><span>Altman Z-Score</span><b class="${zTon}">${num(z.z, 2)}</b><small>zone ${esc(z.zone)} (sain au-dessus de 2,6, détresse sous 1,1)</small></div>`
        : `<div><span>Altman Z-Score</span><b class="muted">—</b><small>sans objet pour les banques et assurances</small></div>`}
      ${du ? `<div><span>DuPont</span><b>${pct(du.roe, 0, false)}</b><small>= marge ${pct(du.marge, 1, false)} × rotation ${num(du.rotation, 2)} × levier ${num(du.levier, 1)} · portée par ${esc(du.moteur)}</small></div>` : ""}
    </div>`;
}

// ce que dit le passé (à la manière de QuantStats)
function passeHtml(h) {
  if (!h) return "";
  const ans = Object.entries(h.annees || {}).slice(-10), mx = Math.max(...ans.map(([, v]) => Math.abs(v)), 0.05);
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const mois = MOIS.map((m) => [m, (h.mois || {})[m]]);
  const mmx = Math.max(...mois.map(([, v]) => v ? Math.abs(v.moyenne) : 0), 0.01);
  const cell = (v) => !v ? "var(--grid)" : `color-mix(in srgb, var(--${v.moyenne >= 0 ? "up" : "down"}) ${Math.round(15 + 70 * Math.abs(v.moyenne) / mmx)}%, var(--panel))`;
  return `<h3 class="mt">Ce que dit le passé <span class="muted" style="font-weight:400;font-size:12px">· ${num(h.annees_couvertes, 1)} ans · ${pct(h.rendement_annuel, 1)}/an</span></h3>
    <div class="grid g2">
      <div><div class="annees">${ans.map(([y, v]) => `<div title="${y} : ${pct(v)}"><i class="${v >= 0 ? "t-up" : "t-down"}" style="height:${Math.abs(v) / mx * 100}%"></i><span>${y.slice(2)}</span></div>`).join("")}</div>
        <p class="muted" style="font-size:12px;margin:4px 0 0">Rendement par année. ${Math.round(h.mois_positifs * 100)} % des mois en hausse.</p></div>
      <div><div class="saison">${mois.map(([m, v]) => `<div style="background:${cell(v)}" title="${m} : ${v ? pct(v.moyenne, 1) + " en moyenne, " + Math.round(v.hausse * 100) + " % des années en hausse" : "—"}"><span>${m.slice(0, 3)}</span><b>${v ? pct(v.moyenne, 1) : "—"}</b></div>`).join("")}</div>
        <p class="muted" style="font-size:12px;margin:4px 0 0">Saisonnalité : meilleur mois ${esc(h.meilleur_mois || "—")}, pire ${esc(h.pire_mois || "—")}. Une tendance, pas une règle.</p></div>
    </div>
    <div class="table-wrap mt" style="max-height:none"><table><thead><tr><th>Pires baisses</th><th>Du sommet</th><th>Au creux</th><th class="r">Baisse</th><th class="r">Effacée</th></tr></thead><tbody>
      ${(h.baisses || []).map((b, i) => `<tr><td>${i + 1}</td><td>${fmtDate(b.sommet, false)}</td><td>${fmtDate(b.creux, false)}</td><td class="r num down">${pct(b.profondeur, 0)}</td>
        <td class="r">${b.retour ? `en ${b.jours} j` : `<span class="warn">pas encore</span>`}</td></tr>`).join("")}</tbody></table></div>
    <p class="muted" style="font-size:12px;margin:6px 0 0">Meilleur jour ${pct(h.meilleur_jour.var)} (${fmtDate(h.meilleur_jour.date, false)}), pire ${pct(h.pire_jour.var)} (${fmtDate(h.pire_jour.date, false)}) ·
      ulcer index ${num(h.ulcer * 100, 1)} (profondeur et durée des baisses) · séries record : ${h.serie_hausse} séances de hausse, ${h.serie_baisse} de baisse.</p>`;
}

function fitHtml(f, detenu) {
  if (!f || detenu) return "";
  return `<div class="dos-fit ${f.correlation < 0.6 && f.poids_secteur <= 0.3 ? "vd-up" : "vd-warn"}"><b>Pour ton PEA</b> : corrélation ${num(f.correlation, 2)} avec ton portefeuille, ${esc(f.lecture)}.
    Avec une ligne de 5 %, ta volatilité passerait de ${pct(f.vol_avant, 1, false)} à ${pct(f.vol_apres, 1, false)}.</div>`;
}

function comiteHtml(c) {
  if (!c) return "";
  const ton = { haussier: "up", baissier: "down", neutre: "accent", "s'abstient": "muted" };
  return `<h3 class="mt">Le comité des grands investisseurs <span class="badge vd vd-${c.avis === "haussier" ? "up" : c.avis === "baissier" ? "down" : "accent"}">${esc(c.avis)}</span></h3>
    <p class="muted" style="font-size:12.5px;margin:-4px 0 10px">${c.compte.haussier} pour · ${c.compte.neutre} neutre${c.compte.neutre > 1 ? "s" : ""} · ${c.compte.baissier} contre. Chaque méthode applique ses critères publiés aux données du scan (idée reprise de ai-hedge-fund).</p>
    <div class="comite">${c.membres.map((m) => `<div class="cm ${m.signal === null ? "abst" : ""}">
      <div class="cm-h"><b>${esc(m.nom)}</b><span class="muted">${esc(m.style)}</span></div>
      <div class="cm-s"><div class="cm-t"><i class="${m.signal === null ? "" : m.signal >= 0 ? "t-up" : "t-down"}" style="${m.signal === null ? "" : m.signal >= 0 ? `left:50%;width:${m.signal * 50}%` : `right:50%;width:${-m.signal * 50}%`}"></i></div>
        <span class="${ton[m.avis] || ""}">${esc(m.avis)}</span></div>
      <div class="cm-r">${esc(m.raisons[0] || "")}</div></div>`).join("")}</div>`;
}

function dossierCard(d, a) {
  if (!d || !d.piliers) return "";
  const n = d.niveaux || {}, s3 = (d.scenarios || {})["3 mois"], s12 = (d.scenarios || {})["12 mois (analystes)"];
  const niveaux = [
    n.achat ? `<div><span>Zone d'achat</span><b>${num(n.achat.bas)} – ${num(n.achat.haut)} €</b></div>` : "",
    n.alerte ? `<div><span>Alerte si clôture sous</span><b class="down">${num(n.alerte)} €</b></div>` : "",
    n.reprise ? `<div><span>Tendance baissière sous</span><b class="warn">${num(n.reprise)} €</b></div>` : "",
    n.objectif ? `<div><span>Objectif des analystes</span><b class="up">${num(n.objectif)} €</b></div>` : "",
    n.juste_valeur ? `<div title="${esc(Object.entries(n.juste_valeur.methodes).map(([k, v]) => k + " : " + num(v) + " €").join(" · "))}"><span>Juste valeur estimée</span><b class="${cls(n.juste_valeur.ecart)}">${num(n.juste_valeur.valeur)} € (${pct(n.juste_valeur.ecart, 0)})</b></div>` : "",
  ].join("");
  const scen = (lib, s) => s ? `<tr><td>${lib}</td><td class="r num down">${num(s.pessimiste)} €</td><td class="r num"><b>${num(s.central)} €</b></td><td class="r num up">${num(s.optimiste)} €</td></tr>` : "";
  return `<div class="card mb dossier">
    <div class="dos-head">
      <div class="dos-note t-${noteTon(d.note)}"><b>${nf1(d.note)}</b><span>/10</span></div>
      <div style="flex:1;min-width:0"><div class="hero-k">Dossier d'analyse</div>
        <h2 style="margin:4px 0 6px">${esc(a.nom)} ${verdictBadge(d.verdict)}</h2>
        <p class="muted" style="margin:0">${esc(d.resume)}</p></div>
    </div>
    <div class="dos-action vd-${VERDICT_TON[d.verdict] || "accent"}">${esc(d.action)}</div>
    ${ligneHtml(d.ligne)}
    <div class="grid g2 mt">
      <div>${piliersHtml(d)}</div>
      <div class="dos-niv">${niveaux}</div>
    </div>
    <div class="grid g2 mt">
      <div><h3>Atouts</h3><ul class="pts">${d.atouts.map((x) => `<li>${esc(x)}</li>`).join("") || '<li class="muted" style="list-style:none">Aucun atout marquant.</li>'}</ul></div>
      <div><h3>Risques</h3><ul class="pts">${d.risques.map((x) => `<li class="vg">${esc(x)}</li>`).join("") || '<li class="muted" style="list-style:none">Pas de risque marquant.</li>'}</ul></div>
    </div>
    ${fitHtml(a.pour_ton_pea, !!d.ligne)}
    ${comiteHtml(d.comite)}
    ${santeHtml(a.sante)}
    ${passeHtml(a.historique_stats)}
    ${s3 || s12 ? `<h3 class="mt">Scénarios</h3><div class="table-wrap" style="max-height:none"><table><thead><tr><th></th><th class="r">Pessimiste</th><th class="r">Central</th><th class="r">Optimiste</th></tr></thead><tbody>
      ${scen("Dans 3 mois (simulations)", s3)}${scen("Dans 12 mois (analystes)", s12)}</tbody></table></div>
      ${s3 && isNum(s3.proba_gain) ? `<p class="muted" style="font-size:12px;margin:6px 0 0">${Math.round(s3.proba_gain * 100)} % des simulations finissent en gain à 3 mois.</p>` : ""}` : ""}
    ${d.invalider && d.invalider.length ? `<h3 class="mt">Ce qui ferait changer d'avis</h3><ul class="tips">${d.invalider.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    <details class="mt dos-faits"><summary>Le détail des six piliers</summary>
      ${Object.values(d.piliers).map((p) => `<div class="mt"><b>${esc(p.nom)} · ${nf1(p.note)}/10</b><ul class="tips">${p.faits.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>`).join("")}
    </details>
    <p class="muted" style="font-size:12px;margin:12px 0 0">Confiance ${esc(d.confiance)} · calculé chaque soir à partir des données du scan, comparé aux ${SCAN.actifs.length} valeurs suivies. Aide à la décision, pas un conseil en investissement.</p>
  </div>`;
}

// version courte, dans la carte d'une ligne du portefeuille
function dossierMini(d, ticker) {
  if (!d || !d.piliers) return "";
  return `<div class="dos-mini">
    <div class="dos-action vd-${VERDICT_TON[d.verdict] || "accent"}"><b>${esc(d.verdict)} · ${nf1(d.note)}/10</b> — ${esc(d.action)}${d.comite ? `<br><small class="muted">Comité des grands investisseurs : ${esc(d.comite.avis)} (${d.comite.compte.haussier} pour, ${d.comite.compte.baissier} contre)</small>` : ""}</div>
    <details><summary>Analyse complète</summary>${piliersHtml(d)}
      ${d.atouts.length ? `<ul class="pts mt">${d.atouts.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${d.risques.length ? `<ul class="pts">${d.risques.map((x) => `<li class="vg">${esc(x)}</li>`).join("")}</ul>` : ""}
      <a href="${assetLink(ticker)}" class="muted" style="font-size:12px">Dossier complet, niveaux et scénarios →</a></details>
  </div>`;
}

function theseCard(a) {
  const t = a.these;
  if (!t) return "";
  return `<div class="card mb these"><h2>🤖 L'analyse du robot</h2>
    <div class="verdict ${t.ton}">${esc(t.verdict)}</div>
    <p class="muted" style="margin:8px 0 12px">${esc(t.resume)}</p>
    <div class="grid g2">
      <div><h3 class="up">✓ Points forts</h3>${t.forts.length ? `<ul>${t.forts.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : '<p class="muted">Aucun point fort marquant.</p>'}</div>
      <div><h3 class="warn">⚠ Points de vigilance</h3>${t.faibles.length ? `<ul>${t.faibles.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : '<p class="muted">Aucun signal d\'alerte.</p>'}</div>
    </div>
    <p class="muted" style="font-size:12px;margin:10px 0 0">Synthèse automatique (règles fixes, pas d'avis humain) de la technique, des analystes, des fondamentaux, des grands fonds, de l'actualité et de l'agenda.</p></div>`;
}

const FAM = { qualite: "Qualité (rentabilité)", croissance: "Croissance", valorisation: "Valorisation (prix)", solidite: "Solidité (dette)", rendement: "Dividende" };

function fondaCard(a) {
  const f = a.fondamentaux;
  if (!f) return "";
  const r = (v) => isNum(v) ? pct(v, 1, false) : "—";
  return `<div class="card"><h2>📑 Fondamentaux <span class="num" style="float:right;color:${scoreColor(f.score)}">${Math.round(f.score)}/100</span></h2>
    ${Object.entries(FAM).filter(([k]) => isNum(f.familles[k])).map(([k, l]) => `<div class="bar"><span>${l}</span>
      <div class="track"><div class="fill" style="width:${f.familles[k]}%;background:${scoreColor(f.familles[k])}"></div></div><span class="num r">${Math.round(f.familles[k])}</span></div>`).join("")}
    <dl class="kv mt">
      <dt>PER (prix / bénéfice)</dt><dd>${num(f.per, 1)}</dd>
      <dt>Rentabilité des capitaux (ROE)</dt><dd>${r(f.roe)}</dd>
      <dt>Marge nette</dt><dd>${r(f.marge)}</dd>
      <dt>Croissance du chiffre d'affaires</dt><dd class="${cls(f.croissance_ca)}">${isNum(f.croissance_ca) ? pct(f.croissance_ca) : "—"}</dd>
      <dt>Croissance du bénéfice</dt><dd class="${cls(f.croissance_bpa)}">${isNum(f.croissance_bpa) ? pct(f.croissance_bpa) : "—"}</dd>
      <dt>Dette / fonds propres</dt><dd>${isNum(f.dette_fp) ? num(f.dette_fp / 100, 2) + " ×" : "—"}</dd>
      <dt>Rendement du dividende</dt><dd>${r(f.rendement)}</dd>
      <dt>Bêta</dt><dd>${num(f.beta, 2)}</dd>
    </dl>
    <p class="muted" style="font-size:12px;margin:8px 0 0">Chaque famille est notée par rapport aux ${SCAN.actifs.filter((x) => isNum(x.fonda)).length} autres actions suivies (100 = la meilleure).</p></div>`;
}

function fondsCard(a) {
  const f = a.fonds;
  if (!f || !f.top || !f.top.length) return "";
  const lib = f.flux > 0.02 ? ['up', "Les grands fonds renforcent"] : f.flux < -0.02 ? ["down", "Les grands fonds allègent"] : ["muted", "Positions des grands fonds stables"];
  return `<div class="card"><h2>🏦 Qui détient ${esc(a.nom)} ?</h2>
    <div class="verdict ${lib[0]}" style="font-size:14px">${lib[1]} <span class="muted" style="font-weight:500">· ${f.renforcent} achètent, ${f.allegent} vendent (dernier trimestre)</span></div>
    <div class="levels mt" style="grid-template-columns:repeat(2,1fr)">
      <div class="lvl"><div class="k">Institutionnels</div><div class="v">${isNum(f.institutions) ? pct(f.institutions, 0, false) : "—"}</div></div>
      <div class="lvl"><div class="k">Dirigeants / familles</div><div class="v">${isNum(f.initiés) ? pct(f.initiés, 1, false) : "—"}</div></div>
    </div>
    <div class="table-wrap mt"><table><thead><tr><th>Fonds</th><th class="r">Part</th><th class="r">Variation</th></tr></thead><tbody>
      ${f.top.slice(0, 8).map((h) => `<tr style="cursor:default"><td style="white-space:normal">${esc(h.nom)}</td><td class="r num">${pct(h.part, 2, false)}</td>
        <td class="r num ${cls(h.variation)}">${isNum(h.variation) ? pct(h.variation) : "—"}</td></tr>`).join("")}</tbody></table></div>
    <p class="muted" style="font-size:12px;margin:8px 0 0">Déclarations trimestrielles des fonds (Vanguard, BlackRock/iShares, Norges…). « Variation » = évolution du nombre d'actions détenues.</p></div>`;
}

function riskCard(R) {
  if (!R) return "";
  const pctBar = (k, v) => `<div class="bar"><span>${esc(k)}</span><div class="track"><div class="fill" style="width:${v * 100}%"></div></div><span class="num r">${Math.round(v * 100)} %</span></div>`;
  const C = R.courbe;
  const line = (vals, col) => { const lo = Math.min(...C.v, ...C.cac), hi = Math.max(...C.v, ...C.cac), sp = hi - lo || 1;
    return `<polyline fill="none" stroke="${col}" stroke-width="1.8" vector-effect="non-scaling-stroke" points="${vals.map((x, i) => `${(i / (vals.length - 1) * 300).toFixed(1)},${(78 - (x - lo) / sp * 74).toFixed(1)}`).join(" ")}"/>`; };
  return `<div class="card mb"><h2>🛡️ Risque du portefeuille (positions réelles)</h2>
    <div class="grid g4">
      ${kpi("Volatilité", pct(R.volatilite, 0, false), "par an")}
      ${kpi("Perte probable max (1 mois)", eur(-R.var95_1m_eur, 0), `${pct(-R.var95_1m)} · 1 mois sur 20 fait pire`, "down")}
      ${kpi("Pire baisse sur 1 an", pct(R.drawdown_1a), "du sommet au creux", "down")}
      ${kpi("Bêta vs CAC 40", num(R.beta, 2), R.beta > 1.1 ? "amplifie le marché" : R.beta < 0.9 ? "plus calme que le marché" : "suit le marché")}
    </div>
    <div class="grid g2 mt">
      <div><h3>Sur 1 an : ton mix <span class="${cls(R.perf_1a)}">${pct(R.perf_1a)}</span> vs CAC 40 <span class="${cls(R.perf_cac_1a)}">${pct(R.perf_cac_1a)}</span></h3>
        <svg viewBox="0 0 300 80" width="100%" height="110" preserveAspectRatio="none">${line(C.cac, "var(--muted)")}${line(C.v, "var(--accent)")}</svg>
        <div class="legend"><span><i style="background:var(--accent)"></i>Tes positions actuelles</span><span><i style="background:var(--muted)"></i>CAC 40</span></div>
        <p class="muted" style="font-size:12px">Comment aurait évolué ton portefeuille actuel s'il avait été détenu toute l'année.</p></div>
      <div><h3>Répartition par secteur · diversification ${num(R.n_effectif, 1)} lignes</h3>${Object.entries(R.secteurs).map(([k, v]) => pctBar(k, v)).join("")}
        ${R.pro && isNum(R.pro.sharpe) ? `<h3 class="mt">Mesures de gérant (1 an)</h3><div class="pro-m">
          <div title="Rendement par unité de risque, au-delà du taux sans risque (2,5 %). Au-dessus de 1 : très bon."><span>Sharpe</span><b>${num(R.pro.sharpe, 2)}</b></div>
          <div title="Comme le Sharpe, mais ne compte que les baisses."><span>Sortino</span><b>${num(R.pro.sortino, 2)}</b></div>
          <div title="Rendement annuel divisé par la pire baisse."><span>Calmar</span><b>${num(R.pro.calmar, 2)}</b></div>
          <div title="Ce que tu gagnes en plus du CAC 40, une fois le risque de marché retiré."><span>Alpha</span><b class="${cls(R.pro.alpha)}">${pct(R.pro.alpha)}</b></div>
          <div title="1 jour sur 20, la perte dépasse ce chiffre."><span>VaR 95 % jour</span><b class="down">${pct(-R.pro.var95_jour)}</b></div>
          <div title="La perte moyenne lors de ces mauvais jours."><span>CVaR 95 % jour</span><b class="down">${pct(-R.pro.cvar95_jour)}</b></div>
          <div title="Surperformance par unité d'écart au CAC 40."><span>Ratio d'information</span><b>${num(R.pro.ratio_information, 2)}</b></div>
          <div title="Part des séances en hausse."><span>Jours en hausse</span><b>${pct(R.pro.jours_hausse, 0, false)}</b></div>
        </div><p class="muted" style="font-size:11px;margin:4px 0 0">Formules d'empyrical et quantstats (Quantopian, Apache 2.0). Survole un chiffre pour l'explication.</p>` : ""}
        ${R.conseils.length ? `<h3 class="mt warn">Conseils</h3><ul class="tips">${R.conseils.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : `<p class="up mt">✓ Portefeuille bien diversifié.</p>`}</div>
    </div></div>`;
}

function optimCard(o) {
  if (!o || !o.lignes) return "";
  const a = o.actuel, b = o.optimal, mx = Math.max(...o.lignes.map((l) => Math.max(l.actuel, l.cible)), 0.01);
  const barres = o.lignes.filter((l) => l.actuel > 0.001 || l.cible > 0.001).map((l) => `<div class="opt-l">
    <span class="opt-n">${esc(l.nom)}${l.idee ? ' <span class="badge b-type">idée</span>' : ""}</span>
    <div class="opt-b"><i class="opt-a" style="width:${l.actuel / mx * 100}%"></i><i class="opt-c" style="width:${l.cible / mx * 100}%"></i></div>
    <span class="num r">${pct(l.actuel, 0, false)} → <b>${pct(l.cible, 0, false)}</b></span></div>`).join("");
  return `<div class="card mb"><div class="hero-k">Répartition optimale</div><h2 style="margin:4px 0 6px">Le PEA idéal, à partir de ton PEA actuel</h2>
    <p class="muted" style="margin:0 0 14px">Calculé chaque soir avec PyPortfolioOpt, la bibliothèque d'optimisation des gérants : ETF Monde en socle, tes lignes, les meilleures idées du jour, frais inclus. On ne sort pas d'une ligne que le dossier d'analyse dit de garder.</p>
    <div class="grid g3 mb">
      ${kpi("Rendement attendu", `${pct(a.rendement)} → <span class="up">${pct(b.rendement)}</span>`, "par an, estimation prudente")}
      ${kpi("Volatilité", `${pct(a.volatilite, 0, false)} → ${pct(b.volatilite, 0, false)}`, "risque annuel")}
      ${kpi("Ratio de Sharpe", `${num(a.sharpe, 2)} → <span class="up">${num(b.sharpe, 2)}</span>`, "rendement par unité de risque")}
    </div>
    <div class="grid g2">
      <div><div class="legend" style="margin:0 0 8px"><span><i style="background:var(--grid);height:8px"></i>Aujourd'hui</span><span><i style="background:var(--accent)"></i>Cible</span></div>${barres}</div>
      <div><h3>Les ordres pour y aller</h3>${o.ordres.length ? `<ol class="steps">${o.ordres.map((x) => `<li><span><b class="${x.sens === "vente" ? "down" : "up"}">${x.sens === "vente" ? "Vendre" : "Acheter"} ${x.quantite}</b> ${esc(x.nom)} · ≈ ${eur(x.montant, 0)}${x.note ? `<br><small class="muted">${esc(x.note)}</small>` : ""}</span></li>`).join("")}</ol>
        <p class="muted" style="font-size:12px">Ventes d'abord : elles financent les achats. Seuls les écarts de plus de ${eur(o.seuil, 0)} donnent un ordre, pour que les frais restent négligeables. Dans le PEA, vendre ne coûte aucun impôt.</p>`
        : `<p class="up">Ton PEA est déjà proche de l'optimum : rien à changer.</p>`}</div>
    </div>
    <p class="muted" style="font-size:11px;margin:12px 0 0">${esc(o.methode)}. Les rendements attendus sont des estimations (analystes réduits de moitié, note du dossier, 7 %/an de fond pour les actions), pas des promesses.</p>
  </div>`;
}

function probBar(r) {
  const g = (r.p_obj1 || 0) * 100, s = (r.p_stop || 0) * 100;
  return `<div class="probbar" title="Objectif 1 avant stop ${prob(r.p_obj1)} · stop d'abord ${prob(r.p_stop)}">
    <i style="width:${g}%;background:var(--up)"></i><i style="width:${Math.max(0, 100 - g - s)}%"></i><i style="width:${s}%;background:var(--down)"></i></div>`;
}

// ------------------------------------------------------------------ graphiques

function clearCharts() {
  charts.forEach((c) => { try { c.remove(); } catch { /* déjà supprimé */ } });
  charts = [];
}

function makeChart(el, extra = {}) {
  const chart = LC.createChart(el, {
    autoSize: true,
    layout: { background: { type: "solid", color: css("--panel") }, textColor: css("--muted"), fontFamily: "IBM Plex Sans, system-ui, sans-serif", fontSize: 11 },
    grid: { vertLines: { color: css("--grid") }, horzLines: { color: css("--grid") } },
    rightPriceScale: { borderColor: css("--border") },
    timeScale: { borderColor: css("--border") },
    crosshair: { mode: LC.CrosshairMode.Normal },
    localization: { locale: "fr-FR", priceFormatter: (p) => num(p, 2) },
    ...extra,
  });
  charts.push(chart);
  return chart;
}

const line = (chart, color, width = 2, opts = {}) =>
  chart.addLineSeries({ color, lineWidth: width, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...opts });

const series = (t, v) => t.map((time, i) => ({ time, value: v[i] })).filter((p) => isNum(p.value));

function priceLine(s, price, color, title, style = LC.LineStyle.Dashed) {
  if (isNum(price)) s.createPriceLine({ price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title });
}

function businessDays(fromIso, n) {
  const out = [], d = new Date(fromIso + "T12:00:00Z");
  while (out.length < n) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

// ------------------------------------------------------------------ tableau de bord

function regimeClass(r) {
  return r.haussier && r.largeur > 0.5 ? "up" : r.haussier || r.largeur > 0.4 ? "warn" : "down";
}

function pickCard(r) {
  return `<div class="card pick" onclick="location.hash='${assetLink(r.ticker)}'">
    <div class="pick-head">
      <div><div class="pick-name">${esc(r.nom)}</div>
        <div class="muted mono" style="font-size:12px">${esc(r.ticker)} · <span class="badge b-type">${esc(r.type)}</span> ${badge(r.label)}</div></div>
      ${ring(r.score)}
    </div>
    <div class="levels">
      <div class="lvl"><div class="k">Entrée</div><div class="v">${num(r.entree)}</div></div>
      <div class="lvl"><div class="k">Stop</div><div class="v down">${num(r.stop)}</div></div>
      <div class="lvl"><div class="k">Obj. 1</div><div class="v up">${num(r.obj1)}</div></div>
      <div class="lvl"><div class="k">Obj. 2</div><div class="v up">${num(r.obj2)}</div></div>
    </div>
    <div>${probBar(r)}
      <div class="muted" style="font-size:12px;margin-top:6px">Objectif 1 avant stop : <b class="up">${prob(r.p_obj1)}</b>${isNum(r.jours_obj1) ? ` · ~${Math.round(r.jours_obj1)} séances` : ""}</div></div>
    <div class="muted" style="font-size:12px">Conviction <b class="mono" style="color:var(--text)">${num(r.conviction, 0)}</b>
      · Backtest ${r.bt_trades} trades, ${prob(r.bt_reussite)} gagnants${isNum(r.bt_facteur) ? `, PF ${num(r.bt_facteur)}` : ""}
      · ${r.quantite ? `Taille suggérée ${r.quantite} × ≈ ${eur(r.quantite * r.entree, 0)}` : `1 titre = ${eur(r.entree, 0)}, trop cher pour ton capital`}</div>
  </div>`;
}

function renderDashboard() {
  const S = SCAN, A = S.actifs;
  const achats = A.filter(isBuy);
  const etfs = A.filter((r) => r.type === "ETF");
  const movers = [...A].sort((a, b) => (b.score - b.score_1s) - (a.score - a.score_1s)).slice(0, 6);

  const secteurs = {};
  A.filter((r) => r.type === "Action").forEach((r) => (secteurs[r.secteur] ||= []).push(r.score));
  const sect = Object.entries(secteurs).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length, v.length]).sort((a, b) => b[1] - a[1]);

  const pf = PF && PF.positions.length ? PF : null;
  const alertes = pf ? pf.positions.filter((p) => (p.urgence || 0) >= 2).length : 0;

  app.innerHTML = `
    <h1>Tableau de bord</h1>
    <p class="sub">Analyse de ${A.length} actifs éligibles PEA · données du ${fmtDate(S.maj)}</p>
    <div class="banner ${regimeClass(S.regime)}"><span class="dot"></span>${esc(S.regime.texte)}</div>
    ${planDuJour()}
    ${favorisCard(false)}
    ${pf ? `<a class="card mb only-m" href="#/portefeuille" style="color:inherit">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div><div class="muted" style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.6px">💼 Mon portefeuille</div>
          <div class="num" style="font-size:22px;font-weight:700;margin-top:4px">${eur(pf.total.valeur, 0)}</div>
          <div class="${cls(pf.total.plus_value)} num">${eur(pf.total.plus_value, 0)} (${pct(pf.total.plus_value_pct)})</div></div>
        <div style="text-align:right;font-size:13px">${alertes ? `<b class="warn">⚠️ ${alertes} action(s) à faire</b>` : '<span class="up">✅ Rien à vendre</span>'}<div class="muted" style="margin-top:4px">Voir le détail →</div></div>
      </div></a>` : ""}

    <details class="plus" ${store.get("plusOuvert", false) ? "open" : ""}><summary>Le marché en détail : brief, baromètre, macro, indices et sélection du jour</summary>
    ${briefCard()}
    ${SCAN.sentiment || SCAN.macro ? `<div class="grid g2 mb">${sentimentCard()}${macroCard()}</div>` : ""}
    <div class="grid g4 mb">
      ${S.marche.map((m) => `<div class="card kpi">
        <div class="label">${esc(m.nom)}</div>
        <div class="value">${num(m.prix, 0)} <span class="${cls(m.var_1j)}" style="font-size:14px">${pct(m.var_1j, 2)}</span></div>
        <div class="hint">1 mois <span class="${cls(m.var_1m)}">${pct(m.var_1m)}</span> · 1 an <span class="${cls(m.var_1a)}">${pct(m.var_1a)}</span> · ${m.au_dessus_mm200 ? '<span class="up">au-dessus</span>' : '<span class="down">sous</span>'} MM200</div>
        <div class="mt" style="margin-top:8px">${sparkline(m.historique)}</div></div>`).join("")}
      <div class="card kpi"><div class="label">Largeur du marché</div>
        <div class="value">${pct(S.regime.largeur, 0, false)}</div>
        <div class="hint">des actifs suivis au-dessus de leur moyenne 200 jours</div>
        <div class="bar mt" style="grid-template-columns:1fr"><div class="track"><div class="fill" style="width:${S.regime.largeur * 100}%"></div></div></div></div>
      <div class="card kpi"><div class="label">Signaux d'achat</div>
        <div class="value">${achats.length}<span class="muted" style="font-size:14px"> / ${A.length}</span></div>
        <div class="hint">${A.filter((r) => r.label === "ACHAT FORT").length} « achat fort » · score moyen ${num(S.regime.score_moyen, 0)}/100</div>
        ${pf ? `<div class="hint mt" style="margin-top:8px">Portefeuille : <b class="${cls(pf.total.plus_value)}">${eur(pf.total.plus_value, 0)}</b> ${alertes ? `· <b class="warn">${alertes} alerte(s)</b>` : ""}</div>` : ""}</div>
    </div>

    ${(() => {
      const af = A.filter((r) => r.achat_fort && !r.selection).sort((a, b) => b.note - a.note);
      return selectionBlock() + (af.length ? `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h2>🔥 Achat fort : technique + experts + pros</h2>
        <a href="#/achat-fort">Voir les ${af.length} propositions →</a></div><div class="grid g3 mb">${af.slice(0, 3).map(strongCard).join("")}</div>` : "");
    })()}
    ${dirigeantsCard()}
    <h2>Meilleures propositions d'achat (signal technique)</h2>
    ${achats.length ? `<div class="grid g3 mb">${achats.slice(0, isMobile() ? 3 : 6).map(pickCard).join("")}</div>`
      : `<div class="card empty mb">Aucun signal d'achat aujourd'hui. Dans ce contexte, patienter fait partie de la stratégie.</div>`}

    <div class="grid g-main mb">
      <div class="card">
        <h2>ETF PEA : classement</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>ETF</th><th class="r">Cours</th><th class="r hide-m">1 mois</th><th class="r">1 an</th><th class="r">Score</th><th class="hide-m">Signal</th><th class="r hide-m">P(obj.)</th></tr></thead>
          <tbody>${etfs.slice(0, 10).map((r) => `<tr onclick="location.hash='${assetLink(r.ticker)}'">
            <td style="white-space:normal"><b>${esc(r.nom)}</b> <span class="muted mono">${esc(r.ticker)}</span><div class="muted" style="font-size:12px">${esc(r.secteur)}</div></td>
            <td class="r num">${num(r.prix)}</td><td class="r num hide-m ${cls(r.var_1m)}">${pct(r.var_1m)}</td>
            <td class="r num ${cls(r.var_1a)}">${pct(r.var_1a)}</td><td class="r num"><b>${num(r.score, 0)}</b></td>
            <td class="hide-m">${badge(r.label)}</td><td class="r num hide-m">${prob(r.p_obj1)}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="mt"><a href="#/scanner">Voir les ${etfs.length} ETF et toutes les actions →</a></div>
      </div>
      <div class="grid" style="align-content:start">
        ${SCAN.agenda ? agendaCard(SCAN.agenda, "📅 Agenda : résultats & dividendes", 10) : ""}
        <div class="card"><h2>Score moyen par secteur</h2>
          ${sect.map(([k, v, n]) => `<div class="bar"><span title="${n} valeurs">${esc(k)}</span>
            <div class="track"><div class="fill" style="width:${v}%;background:${scoreColor(v)}"></div></div><span class="num r">${num(v, 0)}</span></div>`).join("")}</div>
        <div class="card"><h2>Plus fortes progressions du score (1 semaine)</h2>
          <div class="kv">${movers.map((r) => `<dt><a href="${assetLink(r.ticker)}">${esc(r.nom)}</a></dt>
            <dd><span class="${cls(r.score - r.score_1s)}">${r.score - r.score_1s > 0 ? "+" : ""}${num(r.score - r.score_1s, 1)}</span> → ${num(r.score, 0)}</dd>`).join("")}</div></div>
      </div>
    </div></details>`;
  const plus = app.querySelector("details.plus");
  if (plus) plus.addEventListener("toggle", () => store.set("plusOuvert", plus.open));
  bindPlan();
}

// ------------------------------------------------------------------ achat fort (technique + experts)

const niche = (r) => r.niche ? `<span class="badge b-niche">NICHE</span>` : "";
const capTxt = (v) => !isNum(v) ? "—" : v >= 1e9 ? num(v / 1e9, 1) + " Md€" : num(v / 1e6, 0) + " M€";

function mini(label, v) {
  return `<div class="lvl"><div class="k">${label}</div><div class="v" style="color:${isNum(v) ? scoreColor(v) : "var(--muted)"}">${isNum(v) ? Math.round(v) : "—"}</div></div>`;
}

const chips = (r) => (r.signaux || []).length
  ? `<div class="chips">${r.signaux.map((s) => `<span class="chip ${s.s > 0 ? "p" : "n"}">${esc(s.t)}</span>`).join("")}</div>` : "";
const montant = (v) => !isNum(v) ? "—" : v >= 1e6 ? num(v / 1e6, 1) + " M€" : num(v / 1e3, 0) + " k€";
// « Jean DUPONT, Directeur général » → « Jean DUPONT · Directeur général » ; les holdings gardent leur nom
const qui = (s) => esc(String(s || "Dirigeant").replace(/,\s*/, " · "));

function dirigeantsCard() {
  const L = SCAN.dirigeants_achats || [];
  if (!L.length) return "";
  return `<div class="card mb"><h2>🧑‍💼 Les dirigeants achètent (30 derniers jours)</h2>
    <p class="muted" style="margin-top:-6px">Achats d'actions au marché par les dirigeants, déclarés à l'AMF. Hors actions gratuites et options :
      ici ils mettent leur propre argent. Ceux qui connaissent le mieux l'entreprise pensent que le cours va monter.</p>
    <div class="ops">${L.map((o) => `<a class="op" href="${assetLink(o.ticker)}" style="color:inherit">
      <span class="muted mono">${fmtDate(o.date, false).slice(0, 5)}</span>
      <span class="qui"><b>${esc(o.nom)}</b> <span class="muted">· ${qui(o.qui)}</span></span>
      <b class="up mono">${montant(o.montant)}</b></a>`).join("")}</div></div>`;
}

function prosCard(a) {
  const d = a.dirigeants, m = a.mouvements_analystes;
  if (!d && !m) return "";
  const ops = d ? d.operations.map((o) => `<a class="op" href="${o.pdf ? "https://bdif.amf-france.org/back/api/v1/documents/" + esc(o.pdf) : "https://bdif.amf-france.org/fr"}" target="_blank" rel="noopener noreferrer" style="color:inherit">
      <span class="muted mono">${fmtDate(o.date, false).slice(0, 5)}</span><span class="qui">${qui(o.qui)}</span>
      <b class="${o.sens > 0 ? "up" : "down"} mono">${o.sens > 0 ? "Achat" : "Vente"} ${montant(o.montant)}</b></a>`).join("") : "";
  const mv = m ? m.liste.map((x) => `<a class="op" href="${esc(x.lien)}" target="_blank" rel="noopener noreferrer" style="color:inherit">
      <span class="muted mono">${fmtDate(x.date, false).slice(0, 5)}</span><span class="qui" title="${esc(x.titre)}">${esc(x.titre)}</span>
      <b class="${x.sens > 0 ? "up" : "down"}">${x.sens > 0 ? "▲" : "▼"} ${esc(x.banque)}</b></a>`).join("") : "";
  return `<div class="card mb"><h2>🧑‍💼 Ce que font les pros</h2>
    <div class="levels l5 mb" style="grid-template-columns:repeat(3,1fr)">${mini("Score pros", a.pros_score)}${mini("Dirigeants", d && d.score)}${mini("Avis banques", m && m.score)}</div>
    ${chips(a)}
    <div class="grid g2 mt">
      <div><h3>Dirigeants · 90 jours (AMF)</h3>${d ? `<div class="muted mb" style="font-size:12px">${d.achats} achat(s) ${montant(d.montant_achats)} · ${d.ventes} vente(s) ${montant(d.montant_ventes)} au marché</div><div class="ops">${ops}</div>`
        : `<div class="muted">Aucun achat ni vente au marché déclaré (ou société non française).</div>`}</div>
      <div><h3>Banques et brokers · 45 jours</h3>${m ? `<div class="muted mb" style="font-size:12px">${m.hausses} relèvement(s) · ${m.baisses} abaissement(s), repérés dans la presse</div><div class="ops">${mv}</div>`
        : `<div class="muted">Aucun changement d'avis repéré dans la presse récente.</div>`}</div>
    </div></div>`;
}

function selectionBlock() {
  const sel = SCAN.actifs.filter((r) => r.selection).sort((a, b) => b.note - a.note);
  if (!sel.length) return "";
  return `<h2>💎 Sélection du jour</h2>
    <p class="muted" style="margin-top:-6px">Les meilleures propositions d'achat fort : au moins deux signaux positifs (dirigeants, banques, actus, fonds, fondamentaux…),
      aucun signal négatif, et au moins 30 % de chances d'atteindre l'objectif 1 avant le stop.</p>
    <div class="grid g3 mb">${sel.map(strongCard).join("")}</div>`;
}

function strongCard(r) {
  return `<div class="card pick strong" onclick="location.hash='${assetLink(r.ticker)}'">
    <div class="pick-head">
      <div><div class="pick-name">${r.selection ? '<span class="badge b-af">💎 TOP</span> ' : ""}${esc(r.nom)} ${niche(r)}</div>
        <div class="muted mono" style="font-size:12px">${esc(r.ticker)} · ${esc(r.secteur)} · ${capTxt(r.cap_eur)}</div></div>
      ${ring(r.note)}
    </div>
    <div class="levels l5">${mini("Technique", r.score)}${mini("Experts", r.exp_score)}${mini("Fonda.", r.fonda)}${mini("Actus", r.news_score)}${mini("Pros", r.pros_score)}</div>
    ${chips(r)}
    ${r.points && r.points.length ? `<ul class="pts">${r.points.slice(0, 3).map((x) => `<li>${esc(x)}</li>`).join("")}${(r.vigilance || []).slice(0, 1).map((x) => `<li class="vg">${esc(x)}</li>`).join("")}</ul>` : ""}
    ${r.fonds ? `<div style="font-size:12px">🏦 Grands fonds : <b class="${r.fonds === "renforcent" ? "up" : r.fonds === "allègent" ? "down" : "muted"}">${r.fonds}</b></div>` : ""}
    <div class="consensus">
      <div><span class="muted">Analystes</span> <b>${esc(r.exp_libelle || "—")}</b> <span class="muted">(${r.exp_n})</span></div>
      <div><span class="muted">Objectif moyen</span> <b class="mono">${num(r.exp_cible)}</b> <b class="${cls(r.exp_potentiel)}">${pct(r.exp_potentiel, 0)}</b></div>
    </div>
    <div class="levels">
      <div class="lvl"><div class="k">Entrée</div><div class="v">${num(r.entree)}</div></div>
      <div class="lvl"><div class="k">Stop</div><div class="v down">${num(r.stop)}</div></div>
      <div class="lvl"><div class="k">Obj. 1</div><div class="v up">${num(r.obj1)}</div></div>
      <div class="lvl"><div class="k">Obj. 2</div><div class="v up">${num(r.obj2)}</div></div>
    </div>
    <div style="font-size:12.5px">${zoneTxt(r)}</div>
    <div>${probBar(r)}<div class="muted" style="font-size:12px;margin-top:6px">Objectif 1 avant stop : <b class="up">${prob(r.p_obj1)}</b>
      · ${r.quantite ? `taille suggérée ${r.quantite} × ≈ ${eur(r.quantite * r.entree, 0)}` : `<span class="warn">1 titre = ${eur(r.entree, 0)}, au-delà du maximum par ligne de ton capital</span>`}</div></div>
  </div>`;
}

let sbFilter = store.get("sbFilter", "Tous");

function renderStrongBuy() {
  const all = SCAN.actifs.filter((r) => r.achat_fort).sort((a, b) => b.note - a.note);
  const list = all.filter((r) => sbFilter === "Tous" || (sbFilter === "Niches" ? r.niche : !r.niche));
  const watch = SCAN.actifs.filter((r) => r.surveiller).sort((a, b) => b.exp_score - a.exp_score);
  const avecExperts = SCAN.actifs.filter((r) => isNum(r.exp_score)).length;

  app.innerHTML = `
    <h1>🔥 Propositions d'achat fort</h1>
    <p class="sub">Les valeurs où <b>toutes les sources sont d'accord</b> : le signal technique de GEORJOTRAD, le consensus des analystes
      (${avecExperts} actions suivies par les banques et brokers), les fondamentaux, le ton des actualités et <b>ce que font les pros</b> :
      achats des dirigeants déclarés à l'AMF, relèvements d'avis des banques, mouvements des grands fonds.</p>
    <div class="toolbar">
      <div class="seg" id="sb-f">${["Tous", "Niches", "Grandes valeurs"].map((t) => `<button data-v="${t}" class="${sbFilter === t ? "on" : ""}">${t}</button>`).join("")}</div>
      <span class="muted">${list.length} proposition(s) · niche = capitalisation inférieure à 2 Md€</span>
    </div>
    ${sbFilter === "Tous" ? selectionBlock() : ""}
    ${sbFilter === "Tous" && list.some((r) => r.selection) ? "<h2>Toutes les propositions</h2>" : ""}
    ${list.length ? `<div class="grid g3 mb">${list.map(strongCard).join("")}</div>`
      : `<div class="card empty mb">Aucune valeur ne réunit aujourd'hui les trois conditions dans cette catégorie.</div>`}

    <div class="card mb">
      <h2>À surveiller : les experts y croient, le signal technique n'est pas encore là</h2>
      <p class="muted" style="margin-top:-6px">Analystes très positifs et fort potentiel, mais la tendance n'a pas encore confirmé. Elles peuvent passer en achat fort dans les prochaines semaines.</p>
      <div class="table-wrap"><table>
        <thead><tr><th>Valeur</th><th class="r">Cours</th><th class="r">Score technique</th><th>Analystes</th><th class="r">Objectif</th><th class="r">Potentiel</th><th class="r">Score experts</th></tr></thead>
        <tbody>${watch.map((r) => `<tr onclick="location.hash='${assetLink(r.ticker)}'">
          <td><b>${esc(r.nom)}</b> ${niche(r)} <span class="muted mono">${esc(r.ticker)}</span></td>
          <td class="r num">${num(r.prix)}</td><td class="r num" style="color:${scoreColor(r.score)}">${num(r.score, 0)}</td>
          <td>${esc(r.exp_libelle)} <span class="muted">(${r.exp_n})</span></td><td class="r num">${num(r.exp_cible)}</td>
          <td class="r num ${cls(r.exp_potentiel)}">${pct(r.exp_potentiel, 0)}</td><td class="r num"><b>${num(r.exp_score, 0)}</b></td></tr>`).join("")
          || `<tr><td colspan="7" class="empty">Aucune pour le moment.</td></tr>`}</tbody>
      </table></div>
    </div>

    <div class="card prose">
      <h2>Comment la note est calculée</h2>
      <ul>
        <li><b>Technique (38 %)</b> : la conviction GEORJOTRAD (score, Monte-Carlo, backtest). Il faut un score d'au moins 62, donc un vrai signal d'achat
          (58 suffit si les dirigeants achètent nettement).</li>
        <li><b>Experts (22 %)</b> : recommandation moyenne des analystes, potentiel jusqu'à leur objectif de cours, et évolution des avis sur 3 mois. Avec moins de 5 analystes, l'avis compte moins.</li>
        <li><b>Pros (15 %)</b> : achats et ventes au marché des dirigeants sur 90 jours (déclarations AMF, hors actions gratuites et options), relèvements et abaissements d'avis
          des banques repérés dans la presse, et mouvements des grands fonds. Exclues : les valeurs où plusieurs banques abaissent leur avis ou dont les dirigeants vendent massivement.</li>
        <li><b>Fondamentaux (15 %)</b> : rentabilité, croissance, valorisation, dette et dividende, comparés aux autres actions suivies. Une société aux fondamentaux très faibles (&lt; 25) est exclue.</li>
        <li><b>Actualités (10 %)</b> : titres des 30 derniers jours (Google Actualités : presse française, sites boursiers comme Boursorama ou Zonebourse, presse anglophone),
          notés de très négatif à très positif (un relèvement d'objectif ou un avertissement sur résultats compte double), les plus récents et la presse financière pesant davantage.
          Une valeur en pleine série de mauvaises nouvelles cette semaine est écartée.</li>
      </ul>
      <p class="muted">Conditions pour apparaître ici : signal d'achat technique, consensus « achat » (note moyenne ≤ 2,3 sur 5), potentiel d'au moins 5 % et score experts ≥ 60. Les analystes se trompent aussi : leurs objectifs sont souvent trop optimistes.</p>
    </div>`;

  document.querySelectorAll("#sb-f button").forEach((b) => b.onclick = () => { sbFilter = b.dataset.v; store.set("sbFilter", sbFilter); renderStrongBuy(); });
}

// ------------------------------------------------------------------ résultats : ce que sont devenues les propositions

const ISSUES = { objectif: '<span class="up">🎯 objectif 1</span>', stop: '<span class="down">🛑 stop</span>', "en cours": '<span class="muted">en cours</span>' };

function statsBlock(titre, s) {
  if (!s || !s.mesurees) return "";
  const h = (k, l) => s[k] ? `<dt>${l} <span class="muted">(${s[k].n})</span></dt><dd><b class="${cls(s[k].perf)}">${pct(s[k].perf)}</b>
    <span class="muted">vs CAC ${pct(s[k].cac)} · ${prob(s[k].gagnants)} gagnantes</span></dd>` : "";
  return `<div class="card"><h2>${titre}</h2>
    <div class="grid g2 mb">${kpi("Depuis la proposition", `<span class="${cls(s.perf)}">${pct(s.perf)}</span>`, `CAC 40 sur les mêmes périodes : ${pct(s.perf_cac)}`)}
      ${kpi("Font mieux que le CAC", prob(s.battent_cac), `${prob(s.gagnants)} sont en gain · ${s.n} propositions`)}</div>
    <dl class="kv">${h("1m", "Après 1 mois")}${h("3m", "Après 3 mois")}${h("6m", "Après 6 mois")}
      <dt>Plan de trade</dt><dd><span class="up">🎯 ${s.objectifs} fois l'objectif 1</span> · <span class="down">🛑 ${s.stops} fois le stop</span> · ${s.n - s.objectifs - s.stops} en cours</dd></dl></div>`;
}

// le carnet de bord des verdicts du dossier d'analyse (engine/mesure.py)
function mesureCard(M) {
  if (!M || !M.releves) return `<div class="card mb"><div class="hero-k">Est-ce que l'analyse marche ?</div>
    <h2 style="margin:4px 0 6px">Le carnet de bord démarre</h2><p class="muted" style="margin:0">Chaque semaine, le robot note le verdict et la note de chaque valeur, puis mesure à 1 semaine, 1, 3, 6 et 12 mois ce qu'ils sont devenus face au CAC 40. Premier relevé au prochain scan du soir.</p></div>`;
  const H = M.horizons || {}, hs = Object.keys(H);
  const ligne = (k, g) => `<tr><td>${esc(k)}</td><td class="r num">${g.n}</td><td class="r num ${cls(g.perf)}">${pct(g.perf)}</td><td class="r num ${cls(g.exces)}"><b>${pct(g.exces)}</b></td><td class="r num">${pct(g.battent, 0, false)}</td></tr>`;
  const table = (titre, G, ordre) => { const ks = ordre ? ordre.filter((k) => G[k]) : Object.keys(G).sort((a, b) => G[b].exces - G[a].exces);
    return ks.length ? `<h3 class="mt">${titre}</h3><div class="table-wrap" style="max-height:none"><table><thead><tr><th></th><th class="r">Cas</th><th class="r">Perf.</th><th class="r">vs CAC 40</th><th class="r">Battent le CAC</th></tr></thead>
      <tbody>${ks.map((k) => ligne(k, G[k])).join("")}</tbody></table></div>` : ""; };
  const h = hs[hs.length - 1];
  return `<div class="card mb"><div class="hero-k">Est-ce que l'analyse marche ?</div>
    <h2 style="margin:4px 0 6px">Le carnet de bord des verdicts</h2>
    <p class="muted" style="margin:0 0 12px">${M.releves} relevé${M.releves > 1 ? "s" : ""} hebdomadaire${M.releves > 1 ? "s" : ""} depuis le ${fmtDate(M.depuis, false)}. La question qui compte : les meilleures notes font-elles mieux que les moins bonnes ?</p>
    ${!h ? `<p>Pas encore de résultat : il faut laisser passer le temps. Premières mesures : ${Object.entries(M.prochain || {}).slice(0, 3).map(([k, d]) => `${k} le ${fmtDate(d, false)}`).join(", ")}.</p>` : `
      <div class="seg mb" id="mes-h">${hs.map((x) => `<button class="${x === h ? "on" : ""}" data-h="${esc(x)}">${esc(x)}</button>`).join("")}</div>
      ${hs.map((x) => { const R = H[x]; return `<div class="mes-p" data-h="${esc(x)}" ${x === h ? "" : "hidden"}>
        <div class="dos-action ${R.conclusion ? (R.ecart_notes > 0 ? "vd-up" : "vd-warn") : "vd-accent"}">${R.conclusion ? `<b>Verdict à ${esc(x)}</b> : ${esc(R.conclusion)} (écart ${pct(R.ecart_notes, 1)} entre les notes ≥ 7 et < 5,5, face au CAC 40).`
          : `Pas encore assez de recul à ${esc(x)} (${R.releves} relevé${R.releves > 1 ? "s" : ""} mûr${R.releves > 1 ? "s" : ""}, il en faut 4) : les chiffres ci-dessous sont indicatifs.`}</div>
        ${table("Par note du dossier", R.par_note, ["note ≥ 7", "note 5,5 à 7", "note < 5,5"])}
        ${table("Par verdict", R.par_verdict)}
        ${table("Par avis du comité", R.par_comite, ["comité haussier", "comité partagé", "comité baissier"])}
        ${table("Les verdicts sur tes lignes", R.tes_lignes)}</div>`; }).join("")}`}
  </div>`;
}

function renderResults() {
  const R = SCAN.suivi;
  if (!R || !R.lignes.length) {
    app.innerHTML = `<h1>📊 Résultats</h1>${mesureCard(SCAN.mesure)}<div class="card empty">Le suivi démarre : les premières propositions seront mesurées dès le prochain scan.</div>`;
    return;
  }
  const S = R.stats;
  app.innerHTML = `
    <h1>📊 Est-ce que ça marche ?</h1>
    <p class="sub">Chaque proposition du site est notée le jour où elle apparaît, puis comparée au CAC 40 sur la même période. Suivi depuis le ${fmtDate(R.depuis, false)}.</p>
    ${mesureCard(SCAN.mesure)}
    <div class="grid g2 mb">${statsBlock("💎 Sélection du jour", S.selection) || `<div class="card"><h2>💎 Sélection du jour</h2><div class="empty">Nouvelle depuis le 22/12/2026 : premiers résultats après la prochaine séance.</div></div>`}
      ${statsBlock("🔥 Achats forts", S.achat_fort)}</div>
    ${R.piliers.length ? `<div class="card mb"><h2>Quels critères annoncent le mieux la suite ?</h2>
      <p class="muted" style="margin-top:-6px">Parmi les achats forts : performance par rapport au CAC 40 des valeurs les mieux notées sur ce critère (moitié haute) contre les moins bien notées (moitié basse).
        Un écart positif veut dire que le critère aide vraiment ; négatif, qu'il trompe pour l'instant.</p>
      <div class="table-wrap"><table><thead><tr><th>Critère</th><th class="r">Moitié haute</th><th class="r">Moitié basse</th><th class="r">Écart</th><th class="r hide-m">Valeurs</th></tr></thead>
        <tbody>${R.piliers.map((p) => `<tr><td><b>${esc(p.pilier)}</b></td><td class="r num ${cls(p.haut)}">${pct(p.haut)}</td><td class="r num ${cls(p.bas)}">${pct(p.bas)}</td>
          <td class="r num"><b class="${cls(p.ecart)}">${pct(p.ecart)}</b></td><td class="r num hide-m">${p.n}</td></tr>`).join("")}</tbody></table></div></div>` : ""}
    <div class="card mb"><h2>Toutes les propositions</h2>
      <div class="table-wrap"><table><thead><tr><th>Date</th><th>Valeur</th><th class="r hide-m">Cours alors</th><th class="r">Depuis</th><th class="r">CAC</th><th>Plan</th></tr></thead>
        <tbody>${R.lignes.map((l) => `<tr onclick="location.hash='${assetLink(l.ticker)}'">
          <td class="mono">${fmtDate(l.date, false).slice(0, 5)}</td>
          <td>${l.type === "selection" ? "💎 " : "🔥 "}<b>${esc(l.nom)}</b> <span class="muted mono hide-m">${esc(l.ticker)}</span></td>
          <td class="r num hide-m">${num(l.prix)}</td><td class="r num"><b class="${cls(l.perf)}">${pct(l.perf)}</b></td>
          <td class="r num ${cls(l.perf_cac)}">${pct(l.perf_cac)}</td><td>${ISSUES[l.issue] || ""}</td></tr>`).join("")}</tbody></table></div></div>
    <p class="muted">Quelques semaines de recul, c'est peu : il faut plusieurs mois et des marchés variés pour juger une méthode. Les performances passées ne garantissent rien.
      <a href="#/methode">Comment les notes sont calculées →</a></p>`;
}

// ------------------------------------------------------------------ mon PEA idéal

const PROFILS = { Prudent: 0.8, "Équilibré": 0.6, Dynamique: 0.4 };
// Grille officielle Société Générale (brochure tarifaire 2026) : ordres PEA par Internet / Appli SG.
// Euronext Paris, Amsterdam, Bruxelles : taux selon le montant, appliqué dès le 1er euro ; pas de minimum sur PEA.
// Places étrangères : 0,50 %. Droits de garde : 0,30 % jusqu'à 50 000 € + 4,50 € par ligne, gratuits de 18 à 29 ans.
// Service Bourse (14,50 €/mois) : −30 % sur le courtage Euronext et sur les droits de garde.
const COURTIERS = {
  sg: { nom: "Société Générale · Internet", euronext: [[2000, 0.005], [8000, 0.0045], [Infinity, 0.0035]], etranger: 0.005,
    garde: [0.003, 4.5], abo: 0 },
  sgsb: { nom: "Société Générale · Service Bourse", euronext: [[2000, 0.0035], [8000, 0.00315], [Infinity, 0.00245]], etranger: 0.005,
    garde: [0.0021, 3.15], abo: 174 },
  perso: { nom: "Autre courtier (personnalisé)" },
};
const pea = Object.assign({ capital: 5000, mensuel: 0, profil: "Équilibré", courtier: "sg", jeune: true, ouverture: "", fraisMin: 2, fraisPct: 0.1, lignes: 5 },
  store.get("pea", {}));
if (!COURTIERS[pea.courtier]) pea.courtier = "sg";
const courtier = () => COURTIERS[pea.courtier];
const euronext = (r) => /\.(PA|AS|BR)$/.test(r.ticker);
// Taxe sur les transactions financières : 0,4 % à l'achat des actions de sociétés françaises de plus de 1 Md€
// (liste officielle publiée chaque année ; ici estimée avec la place de cotation et la capitalisation).
const ttf = (r) => r.type === "Action" && r.ticker.endsWith(".PA") && (r.cap_eur || 0) > 1e9 ? 0.004 : 0;

function fraisOrdre(m, r) {
  const c = courtier();
  if (!c.euronext) return Math.max(pea.fraisMin, m * pea.fraisPct / 100);
  return m * (euronext(r) ? c.euronext.find(([max]) => m <= max)[1] : c.etranger);
}
const gardeAn = (valeur, lignes) => !courtier().garde || pea.jeune ? 0 : valeur * courtier().garde[0] + lignes * courtier().garde[1];
// taille d'ordre sous laquelle le courtage fixe pèse plus de 0,5 % (0 avec un courtage purement proportionnel)
const seuilOrdre = () => courtier().euronext ? 0 : pea.fraisPct / 100 >= 0.005 ? Infinity : pea.fraisMin / (0.005 - pea.fraisPct / 100);
// taille de ligne sous laquelle les frais fixes (courtage minimum, droits de garde par ligne) pèsent plus de 0,5 % par an
const seuilLigne = () => Math.max(seuilOrdre(), courtier().garde && !pea.jeune ? courtier().garde[1] / 0.005 : 0);
// assez de lignes pour diversifier, mais chacune assez grosse pour que les frais fixes restent faibles
function nbLignes(nbIdees) {
  const sat = pea.capital * (1 - PROFILS[pea.profil]), min = seuilLigne();
  return Math.max(0, Math.min(pea.lignes, nbIdees, min ? Math.floor(sat / min) : pea.lignes));
}
const budgetLigne = (nbIdees) => pea.capital * (1 - PROFILS[pea.profil]) / Math.max(1, nbLignes(nbIdees));
const coutCls = (c) => c > 0.011 ? "down" : c > 0.006 ? "warn" : "up";

function ligneAchat(r, budget) {
  const q = Math.floor(budget / r.prix);
  const m = q * r.prix, f = q ? fraisOrdre(m, r) : 0, t = m * ttf(r);
  return { r, q, m, f, t, cout: m ? (f + t) / m : 0 };
}

function etfSocle() {
  // l'ETF que tu détiens déjà reste le socle : on le renforce plutôt que d'en ouvrir un deuxième
  const tien = PF && PF.positions ? PF.positions.find((p) => !p.simule && !p.erreur && p.type === "ETF") : null;
  if (tien) return { ...(SCAN.actifs.find((r) => r.ticker === tien.ticker) || {}), ticker: tien.ticker, nom: tien.nom, prix: tien.prix, type: "ETF", secteur: "ton ETF" };
  const E = SCAN.actifs.filter((r) => r.type === "ETF");
  return E.filter((r) => r.secteur === "Monde").sort((a, b) => b.score - a.score)[0] || E.sort((a, b) => b.score - a.score)[0];
}

// les meilleures idées du jour, une par secteur, hors positions déjà détenues (et leurs secteurs)
function ideesDuJour() {
  const A = SCAN.actifs;
  const detenus = new Set(PF && PF.positions ? PF.positions.filter((p) => !p.simule).map((p) => p.ticker) : []);
  const vus = new Set(A.filter((r) => detenus.has(r.ticker) && r.type === "Action").map((r) => r.secteur));
  const idees = A.filter((r) => r.type === "Action" && (r.selection || r.achat_fort) && !detenus.has(r.ticker))
    .sort((a, b) => (b.selection - a.selection) || b.note - a.note)
    .filter((r) => !vus.has(r.secteur) && vus.add(r.secteur));
  return { idees, detenus };
}

// Fiscalité du PEA : rien n'est imposé tant que l'argent reste dans le plan ; à la sortie, seuls les gains sont taxés.
// Taux 2026 (prélèvements sociaux 18,6 % après la hausse de CSG de la LFSS 2026 ; certaines sources citent encore 17,2 %).
const PS = 0.186, IR = 0.128;

function fiscaliteCard() {
  const T = PF && PF.total ? PF.total : null;
  const pv = T ? T.plus_value : 0, valeur = T ? T.valeur : 0;
  const ouv = pea.ouverture ? new Date(pea.ouverture) : null;
  const cinq = ouv ? new Date(ouv.getFullYear() + 5, ouv.getMonth(), ouv.getDate()) : null;
  const jours = cinq ? Math.ceil((cinq - new Date()) / 864e5) : null;
  const avant = jours == null || jours > 0;
  const impot = Math.max(0, pv) * (avant ? PS + IR : PS);
  return `<div class="card mb"><h2>🧾 Impôts : quand tu vendras</h2>
    <div class="grid g3 mb" style="gap:12px">
      ${kpi("Vendre dans le PEA", "0 €", "vendre une action et racheter autre chose : aucun impôt")}
      ${kpi(avant ? "Retrait avant 5 ans" : "Retrait (PEA de plus de 5 ans)", pct(avant ? PS + IR : PS, 1, false),
        avant ? "des gains : 12,8 % d'impôt + 18,6 % de prélèvements sociaux, et le PEA est fermé" : "des gains, prélèvements sociaux seulement")}
      ${kpi("Si tu retirais tout aujourd'hui", eur(impot, 0), pv > 0 ? `sur ${eur(pv, 0)} de gains latents (valeur ${eur(valeur, 0)})` : "aucun gain latent : rien à payer")}
    </div>
    <ul class="pts" style="font-size:13.5px">
      <li><b>Tant que l'argent reste dans le PEA, rien n'est imposé</b> : tu peux vendre, encaisser des dividendes et réinvestir librement.</li>
      <li><b>Avant 5 ans</b>, tout retrait ferme le PEA (sauf licenciement, invalidité, retraite anticipée ou création d'entreprise) et les gains sont taxés à 31,4 %.</li>
      <li><b>Après 5 ans</b>, plus d'impôt sur le revenu : seulement 18,6 % de prélèvements sociaux sur les gains, et tu peux faire des retraits partiels sans fermer le PEA.</li>
      <li>Seuls les <b>gains</b> sont taxés, jamais l'argent que tu as versé. Une perte ne coûte rien en impôt.</li>
      <li>PEA Jeunes : versements plafonnés à 20 000 € tant que tu es rattaché au foyer fiscal de tes parents ; il devient un PEA classique ensuite, et ses 5 ans comptent depuis l'ouverture.</li>
    </ul>
    <div class="toolbar mt" style="margin-bottom:0"><label class="f">Date d'ouverture de ton PEA<input id="pea-ouv" type="date" value="${esc(pea.ouverture)}"></label>
      <span>${cinq ? (jours > 0 ? `⏳ Ton PEA aura 5 ans le <b>${fmtDate(cinq.toISOString().slice(0, 10), false)}</b> (dans ${jours} jours)` : "✅ Ton PEA a plus de 5 ans : avantage fiscal acquis.")
        : '<span class="muted">Indique la date d\'ouverture (dans l\'Appli SG) pour voir quand l\'avantage fiscal démarre.</span>'}</span></div>
    <p class="muted" style="font-size:12px;margin-bottom:0">Taux 2026 après la hausse de CSG (certaines sources indiquent encore 17,2 % de prélèvements sociaux) : vérifie le taux en vigueur le jour d'un retrait.</p></div>`;
}

function renderPEA() {
  const A = SCAN.actifs, c = courtier();
  const { idees, detenus } = ideesDuJour();
  const etf = etfSocle();
  const partEtf = PROFILS[pea.profil];
  const budgetEtf = pea.capital * partEtf, budgetSat = pea.capital - budgetEtf;
  const tailleMin = seuilLigne();
  const n = nbLignes(idees.length);
  const sats = idees.slice(0, n).map((r) => ligneAchat(r, budgetSat / n)).filter((l) => l.q > 0);
  const core = etf ? ligneAchat(etf, budgetEtf) : null;
  const lignes = [core, ...sats].filter(Boolean);
  const investi = lignes.reduce((s, l) => s + l.m, 0), frais = lignes.reduce((s, l) => s + l.f + l.t, 0);
  const garde = gardeAn(investi, lignes.length);

  const mensEtf = pea.mensuel * partEtf, mensSat = pea.mensuel - mensEtf;
  const ligneSat = sats.length ? budgetSat / sats.length : Math.max(tailleMin, 500);
  const seuilO = seuilOrdre();
  const tousLes = (m) => m >= seuilO ? "chaque mois" : isFinite(seuilO) && m > 0 ? `tous les ${Math.ceil(seuilO / m)} mois (pour grouper les frais)` : "—";
  const field = (k, l, step = 1) => `<label class="f">${l}<input type="number" min="0" step="${step}" data-k="${k}" value="${pea[k]}"></label>`;

  // Service Bourse : 174 €/an contre −30 % de courtage Euronext (≈ 0,15 % des ordres) et −30 % de droits de garde
  const gardeStd = pea.jeune ? 0 : investi * 0.003 + lignes.length * 4.5;
  const volumeSB = Math.max(0, (174 - 0.3 * gardeStd) / 0.0015);

  app.innerHTML = `
    <h1>🧭 Mon PEA idéal</h1>
    <p class="sub">Un ETF Monde comme socle, et les meilleures idées du jour, une par secteur, avec les vrais frais de ton courtier.</p>
    <div class="card mb"><div class="grid g3" id="pea-f" style="gap:12px">
      ${field("capital", "Capital à investir (€)", 100)}${field("mensuel", "Versement mensuel (€, 0 si ponctuel)", 50)}
      <label class="f">Profil<select data-k="profil">${Object.keys(PROFILS).map((p) => `<option ${p === pea.profil ? "selected" : ""}>${p}</option>`).join("")}</select></label>
      <label class="f">Courtier<select data-k="courtier">${Object.entries(COURTIERS).map(([k, v]) => `<option value="${k}" ${k === pea.courtier ? "selected" : ""}>${v.nom}</option>`).join("")}</select></label>
      ${c.euronext ? `<label class="f">Âge<select data-k="jeune"><option value="" ${pea.jeune ? "" : "selected"}>30 ans et plus</option>
          <option value="1" ${pea.jeune ? "selected" : ""}>18 à 29 ans (droits de garde gratuits)</option></select></label>`
        : `${field("fraisMin", "Courtage minimum par ordre (€)", 0.5)}${field("fraisPct", "Courtage en % de l'ordre", 0.05)}`}
      ${field("lignes", "Nombre max. d'actions", 1)}
    </div><p class="muted" style="margin:10px 0 0;font-size:12px">${c.euronext
      ? `Grille officielle Société Générale 2026, ordres par Internet ou l'Appli SG : 0,50 % jusqu'à 2 000 €, 0,45 % jusqu'à 8 000 €, 0,35 % au-delà (sur tout le montant), sans minimum sur PEA ; 0,50 % sur les places étrangères.
        Droits de garde 0,30 %/an + 4,50 € par ligne${pea.courtier === "sgsb" ? " (−30 % avec le Service Bourse)" : ""}, gratuits de 18 à 29 ans.`
      : "Mets la grille PEA de ton courtier."}
      ${detenus.size ? ` Tes ${detenus.size} positions actuelles sont exclues, et leurs secteurs aussi.` : ""}</p></div>

    <div class="grid g4 mb">
      ${kpi("ETF Monde (socle)", eur(core ? core.m : 0, 0), `${Math.round(partEtf * 100)} % du capital`)}
      ${kpi("Actions (idées du jour)", eur(investi - (core ? core.m : 0), 0), `${sats.length} ligne(s), une par secteur`)}
      ${kpi("Frais à l'achat", eur(frais, 0), investi ? `courtage + taxe : ${pct(frais / investi, 2, false)}` : "")}
      ${kpi("Droits de garde / an", c.garde ? eur(garde + (c.abo || 0), 0) : "—", c.garde ? (pea.jeune ? "gratuits (18-29 ans)" : `${pct((garde + (c.abo || 0)) / Math.max(investi, 1), 2, false)} par an${c.abo ? ", abonnement compris" : ""}`) : "selon ton courtier")}
    </div>

    <div class="card mb"><h2>Les ordres à passer</h2>
      <div class="table-wrap"><table><thead><tr><th>Valeur</th><th class="r">Cours</th><th class="r">Quantité</th><th class="r">Montant</th><th class="r hide-m">Courtage</th><th class="r hide-m">Taxe TTF</th><th class="r">Coût</th><th>Entrée idéale</th></tr></thead>
        <tbody>${lignes.map((l) => `<tr onclick="location.hash='${assetLink(l.r.ticker)}'">
          <td>${l.r.type === "ETF" ? "🌍 " : l.r.selection ? "💎 " : "🔥 "}<b>${esc(l.r.nom)}</b> <span class="muted">${esc(l.r.secteur)}</span></td>
          <td class="r num">${num(l.r.prix)}</td><td class="r num"><b>${l.q}</b></td><td class="r num">${eur(l.m, 0)}</td>
          <td class="r num hide-m">${eur(l.f)}</td><td class="r num hide-m">${l.t ? eur(l.t) : "—"}</td>
          <td class="r num ${coutCls(l.cout)}">${pct(l.cout, 2, false)}</td>
          <td>${zoneTxt(l.r)}</td></tr>`).join("") || `<tr><td colspan="8" class="empty">Capital trop faible : commence par l'ETF seul.</td></tr>`}</tbody></table></div>
      <p class="muted" style="font-size:12px">Vert jusqu'à 0,6 %, orange jusqu'à 1,1 %, rouge au-delà. La taxe TTF (0,4 %) touche les achats d'actions françaises de plus de 1 Md€, pas les ETF.
        ${tailleMin ? `Une ligne d'actions doit peser au moins <b>${eur(tailleMin, 0)}</b> pour que ses frais fixes (droits de garde par ligne, courtage minimum) restent sous 0,5 % par an.` : ""}</p></div>

    ${fiscaliteCard()}
    ${c.euronext ? `<div class="card mb"><h2>💡 Optimiser ton PEA Société Générale</h2><ul class="pts" style="font-size:13.5px">
      <li>Pas de minimum par ordre sur le PEA : acheter 200 € ou 2 000 € coûte le même pourcentage (0,50 %). Inutile d'attendre pour grouper le courtage.</li>
      <li>Ce qui coûte, ce sont les <b>4,50 € par ligne et par an</b> de droits de garde${pea.jeune ? " (offerts jusqu'à 29 ans : profites-en pour diversifier)" : " : peu de lignes, mais des grosses"}.</li>
      <li>Les ETF ne paient pas la taxe TTF de 0,4 % : un ETF Monde reste le socle le moins cher.</li>
      <li>Ordres au-dessus de 2 000 € : 0,45 % au lieu de 0,50 %, et 0,35 % au-delà de 8 000 €.</li>
      <li>Le Service Bourse (174 €/an) ne devient rentable qu'au-delà d'environ <b>${eur(volumeSB, 0)}</b> d'ordres par an${pea.courtier === "sgsb" ? " : vérifie que tu les atteins" : ""}.</li>
      <li>Passe tes ordres par Internet ou l'Appli SG : en agence, c'est 1,20 % par ordre sur PEA.</li></ul></div>` : ""}

    <div class="grid g2 mb">
      ${pea.mensuel > 0 ? `<div class="card"><h2>📅 Chaque mois avec ${eur(pea.mensuel, 0)}</h2><ol class="steps">
        <li><span><b>${eur(mensEtf, 0)}</b> sur l'ETF ${etf ? esc(etf.nom) : "Monde"} : ${tousLes(mensEtf)}. C'est le moteur du PEA, sans réfléchir.</span></li>
        <li><span><b>${eur(mensSat, 0)}</b> mis de côté pour les actions : une nouvelle ligne d'environ ${eur(ligneSat, 0)} ${mensSat > 0 ? `tous les ${Math.max(1, Math.ceil(ligneSat / mensSat))} mois` : "—"}, en prenant la sélection du jour à ce moment-là.</span></li>
        <li><span>Attendre l'alerte 📍 « C'est le moment » : elle part quand le cours revient sur l'entrée idéale. Jamais la veille de résultats.</span></li>
      </ol></div>` : `<div class="card"><h2>💶 À chaque versement</h2><ol class="steps">
        <li><span><b>${Math.round(partEtf * 100)} %</b> sur l'ETF ${etf ? esc(etf.nom) : "Monde"}, tout de suite : pas besoin d'attendre le bon moment pour le socle.</span></li>
        <li><span><b>${Math.round((1 - partEtf) * 100)} %</b> pour une nouvelle ligne de la sélection du jour (au moins ${eur(Math.max(seuilLigne(), 300), 0)} par ligne pour diluer les frais), ou pour renforcer une de tes valeurs marquée « renforcer possible ».</span></li>
        <li><span>Pour la ligne d'action : attendre l'alerte 📍 « C'est le moment » (cours sur l'entrée idéale), jamais la veille de résultats.</span></li>
      </ol></div>`}
      <div class="card"><h2>🧮 Est-ce que cet achat vaut le coup ?</h2>
        <div class="grid g2" style="gap:10px"><label class="f">Valeur<select id="v-t">${A.filter((r) => r.type === "Action" || r.type === "ETF").sort((a, b) => a.nom.localeCompare(b.nom)).map((r) => `<option value="${esc(r.ticker)}">${esc(r.nom)}</option>`).join("")}</select></label>
          <label class="f">Montant (€)<input id="v-m" type="number" min="0" step="50" value="300"></label></div>
        <div id="v-res" class="mt"></div></div>
    </div>`;

  document.querySelectorAll("#pea-f [data-k]").forEach((el) => el.onchange = () => {
    const k = el.dataset.k;
    pea[k] = k === "jeune" ? !!el.value : el.tagName === "SELECT" ? el.value : Math.max(0, parseFloat(el.value) || 0);
    store.set("pea", pea);
    renderPEA();
  });
  document.getElementById("pea-ouv").onchange = (e) => { pea.ouverture = e.target.value; store.set("pea", pea); renderPEA(); };
  const verif = () => {
    const r = A.find((x) => x.ticker === document.getElementById("v-t").value);
    const l = ligneAchat(r, parseFloat(document.getElementById("v-m").value) || 0);
    const g = gardeAn(l.m, 1);
    document.getElementById("v-res").innerHTML = !l.q ? `<p class="warn">Montant inférieur au prix d'une action (${eur(r.prix)}).</p>`
      : `<dl class="kv"><dt>Quantité</dt><dd>${l.q} × ${num(r.prix)} = <b>${eur(l.m)}</b></dd><dt>Courtage</dt><dd>${eur(l.f)}</dd>
          <dt>Taxe TTF</dt><dd>${l.t ? eur(l.t) : "non concernée"}</dd><dt>Coût à l'achat</dt><dd><b class="${coutCls(l.cout)}">${pct(l.cout, 2, false)}</b></dd>
          ${courtier().garde ? `<dt>Droits de garde / an</dt><dd>${pea.jeune ? "gratuits" : `${eur(g)} (${pct(g / l.m, 2, false)})`}</dd>` : ""}</dl>
        <p>${l.cout <= 0.006 && (!g || g / l.m <= 0.005) ? "✅ Ça vaut le coup : les frais sont faibles."
          : l.cout <= 0.011 && (!g || g / l.m <= 0.01) ? `⚠️ Acceptable.${l.t ? " La taxe TTF pèse ; un ETF ou une valeur étrangère n'y est pas soumis." : ""}${g / l.m > 0.005 ? ` Une ligne plus grosse (≥ ${eur(seuilLigne(), 0)}) diluerait les droits de garde.` : ""}`
          : `❌ Les frais mangent trop : ${seuilLigne() ? `vise au moins ${eur(seuilLigne(), 0)} sur cette ligne` : "attends d'avoir plus à investir"}.`}</p>`;
  };
  document.getElementById("v-t").onchange = verif;
  document.getElementById("v-m").oninput = verif;
  verif();
}

// ------------------------------------------------------------------ ton plan du jour (en haut de l'accueil)

// L'achat du jour : la meilleure idée de la sélection, hors positions et hors résultats imminents, au prix d'entrée idéal.
function ordreDuJour() {
  const baissier = !SCAN.regime.haussier && SCAN.regime.largeur <= 0.4;
  const { idees } = ideesDuJour();
  const r = baissier ? null : idees.find((x) => x.selection && !(x.resultats_j != null && x.resultats_j <= 3));
  if (!r) return { baissier, ordre: null };
  const limite = r.zone_ideale ? r.zone_ideale[1] : r.prix, q = Math.floor(budgetLigne(idees.length) / limite);
  return { baissier, ordre: q > 0 ? { r, q, limite, l: ligneAchat({ ...r, prix: limite }, q * limite) } : null };
}

const ticketSG = (ordre) => `<div class="ticket">
      <div class="ticket-h"><b>📋 Ordre prêt pour l'Appli SG</b><button class="btn ghost" id="copy-ordre">Copier</button></div>
      <div class="ticket-g">
        <div><span>Sens</span><b class="up">Achat</b></div><div><span>Valeur</span><b>${esc(ordre.r.nom)}</b><small class="mono">${esc(ordre.r.ticker)}</small></div>
        <div><span>Quantité</span><b>${ordre.q}</b></div><div><span>Type</span><b>À cours limité</b></div>
        <div><span>Limite</span><b class="mono">${num(ordre.limite)} €</b></div><div><span>Validité</span><b>2 semaines</b></div>
        <div><span>Montant</span><b>${eur(ordre.l.m, 0)}</b></div><div><span>Frais</span><b>${eur(ordre.l.f + ordre.l.t)}</b><small>${pct(ordre.l.cout, 2, false)}</small></div>
      </div>
      <div class="ticket-f">Pas d'ordre stop possible sur ton PEA : une fois l'achat exécuté, enregistre-le dans <a href="#/portefeuille/${encodeURIComponent(ordre.r.ticker)}">Portefeuille</a>
        avec le suivi « 🎯 Plan de trade ». Le robot surveille le cours toutes les 30 min pendant la séance et t'envoie une alerte 🚨 s'il passe sous
        <b class="down mono">${num(ordre.r.stop)} €</b> (perte max ${eur(ordre.q * (ordre.limite - ordre.r.stop), 0)}) : tu vends alors à la main.
        Objectif 1 à <b class="up mono">${num(ordre.r.obj1)} €</b> (${pct(ordre.r.obj1 / ordre.limite - 1, 1)}).</div>
    </div>`;

// Ce qu'il faut faire cette semaine : verdicts du dossier d'analyse sur tes lignes, socle ETF (répartition optimale),
// l'achat du jour, les résultats de tes valeurs. Une seule source pour le tableau de bord et l'accueil téléphone.
const ORDRE_VERDICT = { "Vendre": 0, "Alléger": 1, "Réexaminer": 2, "Renforcer": 3 };
function semaine() {
  const pos = PF && PF.positions ? PF.positions.filter((p) => !p.erreur && !p.simule) : [];
  const etapes = [];
  const avecDossier = pos.some((p) => p.dossier && p.dossier.verdict);
  if (avecDossier) {
    pos.filter((p) => p.dossier && p.dossier.verdict in ORDRE_VERDICT)
      .sort((a, b) => ORDRE_VERDICT[a.dossier.verdict] - ORDRE_VERDICT[b.dossier.verdict])
      .forEach((p) => etapes.push({ ton: VERDICT_TON[p.dossier.verdict], lien: assetLink(p.ticker), verdict: p.dossier.verdict,
        titre: `${p.dossier.verdict} ${p.nom || p.ticker}`, detail: p.dossier.action, action: p.dossier.verdict !== "Réexaminer" }));
  } else {
    pos.filter((p) => (p.urgence || 0) >= 2).forEach((p) => etapes.push({ ton: p.urgence >= 3 ? "down" : "warn", lien: "#/portefeuille",
      titre: `${p.verdict.charAt(0) + p.verdict.slice(1).toLowerCase()} : ${p.nom || p.ticker}`, detail: `${p.quantite} titres à ${num(p.prix)} · ${pct(p.plus_value_pct)}`, action: true }));
  }
  const socle = PF && PF.optimisation ? PF.optimisation.ordres.find((o) => o.sens === "achat" && o.ticker === "EWLD.PA") : null;
  if (socle) etapes.push({ ton: "accent", lien: "#/portefeuille", verdict: "Socle", titre: `Renforcer le socle ETF Monde`, action: true,
    detail: `Acheter ≈ ${eur(socle.montant, 0)} d'ETF Monde (${socle.quantite} parts d'Amundi PEA MSCI World, ou ton ETF ACWI actuel) : c'est lui qui fait le gros du travail sur 10 ans.` });
  const { baissier, ordre } = ordreDuJour();
  if (ordre) etapes.push({ ton: "up", lien: assetLink(ordre.r.ticker), verdict: "Acheter", titre: `Acheter ${ordre.r.nom}`, action: true,
    detail: `${ordre.q} titres à cours limité ${num(ordre.limite)} € (≈ ${eur(ordre.q * ordre.limite, 0)}), objectif ${pct(ordre.r.obj1 / ordre.limite - 1, 0)}.` });
  else if (baissier) etapes.push({ ton: "warn", verdict: "Prudence", titre: "Marché baissier", detail: "Aucun nouvel achat d'action : on protège le capital." });
  const res = (PF && PF.agenda || []).filter((e) => e.type === "resultats" && (new Date(e.date) - Date.now()) / 864e5 <= 7 && new Date(e.date) >= new Date(new Date().toDateString()));
  res.forEach((e) => etapes.push({ ton: "accent", lien: assetLink(e.ticker), verdict: "À savoir", titre: `${e.nom} publie ses résultats le ${fmtDate(e.date, false)}`,
    detail: "Le cours peut bouger de ±10 % : ne pas réagir à chaud sur une ligne long terme." }));
  return { etapes, ordre, baissier, nbActions: etapes.filter((e) => e.action).length };
}

// ---- favoris : les actions que tu surveilles (config/portfolio.json, donc les mêmes sur tous tes appareils)
const favoris = () => (CFG && CFG.data && CFG.data.favoris) || (PF && PF.favoris) || [];
function favorisCard(mobile) {
  const F = favoris().map((t) => SCAN.actifs.find((r) => r.ticker === t)).filter(Boolean);
  if (!F.length) return token() ? `<div class="${mobile ? "m-card" : "card mb"}"><div class="${mobile ? "m-k" : "hero-k"}">Mes favoris</div>
    <p class="muted" style="margin:6px 0 0">Touche « ☆ Suivre » sur la fiche d'une action (ou écris « suivre Sanofi » au bot) : elle apparaîtra ici, et tu seras prévenu quand elle devient intéressante.</p></div>` : "";
  const ligne = (r) => { const a = r.analyse || {}, z = r.zone_ideale, dans = z && r.prix > z[0] && r.prix <= z[1];
    const zt = dans ? '<b class="up">dans sa zone d\'achat</b>' : z ? (r.prix > z[1] ? `à ${pct(r.prix / z[1] - 1, 1, false)} de sa zone d'achat` : "sous sa zone d'achat") : "pas de zone d'achat";
    return `<a class="fav-l" href="${assetLink(r.ticker)}"><span><b>${esc(r.nom)}</b><small>${zt}</small></span>
      <span class="r"><b class="num">${num(r.prix)}</b><small class="${cls(r.var_1j)}">${pct(r.var_1j)}</small></span>
      ${a.verdict ? `<span class="badge vd vd-${VERDICT_TON[a.verdict] || "accent"}">${esc(a.verdict)}</span>` : "<span></span>"}</a>`; };
  return `<div class="${mobile ? "m-card" : "card mb"}"><div class="${mobile ? "m-k" : "hero-k"}">Mes favoris · ${F.length}</div><div class="fav-list">${F.map(ligne).join("")}</div></div>`;
}

function planDuJour() {
  const S = semaine();
  return `<div class="card hero mb">
    <div class="hero-head"><div><div class="hero-k">Cette semaine</div>
      <div class="hero-t">${S.nbActions ? `${S.nbActions} chose${S.nbActions > 1 ? "s" : ""} à faire` : "Rien à faire cette semaine"}</div></div>
      <a href="#/portefeuille" class="muted" style="font-size:12px">Le détail par ligne →</a></div>
    ${S.etapes.length ? `<ol class="sem">${S.etapes.map((e) => `<li><a href="${e.lien || "#/"}" class="sem-l">
      <span class="badge vd vd-${e.ton || "accent"}">${esc(e.verdict || "")}</span>
      <span><b>${esc(e.titre)}</b><small>${esc(e.detail || "")}</small></span></a></li>`).join("")}</ol>`
      : `<p class="muted" style="margin:0">Tes lignes tiennent, aucune idée ne coche toutes les cases : la patience fait partie de la stratégie.</p>`}
    ${S.ordre ? `<details class="mt"><summary class="muted" style="cursor:pointer;font-size:13px">Ordre prêt pour l'Appli SG (${esc(S.ordre.r.nom)})</summary>${ticketSG(S.ordre)}</details>` : ""}
  </div>`;
}

// ------------------------------------------------------------------ accueil téléphone : le récap façon appli iOS

const PRENOM = "Thomas";

// installer l'appli : sur iPhone dans Safari, tant que GEORJOTRAD n'est pas sur l'écran d'accueil
const estAppli = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
const surIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
function carteInstaller() {
  if (estAppli() || store.get("installVu", false)) return "";
  const partager = `<svg class="ic" viewBox="0 0 24 24" style="margin:0 2px"><path d="M12 3v12 M8 7l4-4 4 4 M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;
  return `<div class="m-card m-install" id="m-install">
    <img src="assets/icon-180.png" alt="" width="52" height="52">
    <div><b>Installer l'appli GEORJOTRAD</b>
      <div class="m-sub">${surIphone() ? `Touche ${partager} <b>Partager</b> en bas de Safari, puis <b>Sur l'écran d'accueil</b>.` : `Menu du navigateur, puis <b>Installer l'application</b>.`} Elle s'ouvre en plein écran, même sans réseau.</div></div>
    <button class="m-x" id="m-install-x" aria-label="Masquer">×</button></div>`;
}

function renderHome() {
  const A = SCAN.actifs, h = new Date().getHours();
  const salut = h < 5 ? "Bonne nuit" : h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
  const ico = "";
  const jour = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const marche = SCAN.regime.haussier ? (SCAN.regime.largeur > 0.5 ? ["🟢", "marché haussier"] : ["🟡", "marché mitigé"]) : ["🔴", "marché baissier"];
  const reel = PF && PF.positions ? PF.positions.filter((p) => !p.erreur && !p.simule) : [];
  const T = PF && PF.total && reel.length ? PF.total : null;
  const jourEur = reel.reduce((s, p) => s + (isNum(p.var_jour) ? p.valeur - p.valeur / (1 + p.var_jour) : 0), 0);
  const jourPct = T ? jourEur / Math.max(T.valeur - jourEur, 1) : 0;
  const courbe = PF && PF.risque && PF.risque.courbe ? PF.risque.courbe.v.slice(-90) : [];
  const { baissier, ordre } = ordreDuJour();
  const parJour = [...reel].filter((p) => isNum(p.var_jour)).sort((a, b) => b.var_jour - a.var_jour);
  const lignes = [...reel].sort((a, b) => b.valeur - a.valeur);
  const pill = (v, txt) => `<span class="m-pill ${v >= 0 ? "up" : "down"}">${v >= 0 ? "▲" : "▼"} ${txt}</span>`;
  const noms = (L) => L.map((p) => `<a class="m-chip" href="${assetLink(p.ticker)}">${esc(p.nom)}</a>`).join("");

  app.innerHTML = `<div class="m-home">
    <header class="m-hello"><div class="m-hi">${salut} ${PRENOM} ${ico}</div>
      <div class="m-date">${esc(jour)} · ${marche[0]} ${marche[1]}</div></header>
    ${carteInstaller()}

    ${T ? `<a class="m-card m-pea" href="#/portefeuille">
      <div class="m-k">Mon PEA</div>
      <div class="m-big num">${eur(T.valeur, 0)}</div>
      <div class="m-row">${pill(jourEur, `${eur(Math.abs(jourEur), 0)} aujourd'hui (${pct(jourPct)})`)}</div>
      <div class="m-sub">${pct(T.plus_value_pct)} depuis le début · ${eur(T.plus_value, 0)}</div>
      ${courbe.length > 10 ? `<div class="m-spark">${sparkline(courbe, 300, 44)}</div>` : ""}
    </a>` : `<a class="m-card m-pea" href="#/portefeuille"><div class="m-k">Mon PEA</div>
      <div class="m-big">🔐</div><div class="m-sub">Connecte ton PEA sur cet appareil pour voir ta valeur et tes gains du jour.</div></a>`}

    <div class="m-card m-buy">
      <div class="m-k">🔥 Achat du jour</div>
      ${ordre ? `<a href="${assetLink(ordre.r.ticker)}" class="m-buy-main">
          <div><div class="m-name">${esc(ordre.r.nom)}</div>
            <div class="m-sub">≤ <b class="m-accent num">${num(ordre.limite)} €</b> · ${ordre.q} titres · objectif ${pct(ordre.r.obj1 / ordre.limite - 1, 0)}</div></div>
          ${ring(ordre.r.note, "sm")}</a>
        ${(ordre.r.signaux || []).filter((x) => x.s > 0).slice(0, 2).map((x) => `<span class="m-tag">${esc(x.t)}</span>`).join("")}
        <details class="m-details"><summary>📋 Voir l'ordre pour l'Appli SG</summary>${ticketSG(ordre)}</details>`
      : `<div class="m-name">${baissier ? "🛡️ On protège le capital" : "⏸️ Pas d'achat aujourd'hui"}</div>
         <div class="m-sub">${baissier ? "Marché baissier : aucun nouvel achat d'action." : "Aucune idée ne coche toutes les cases. La patience paie aussi."}</div>`}
    </div>

    ${(() => { const S = semaine(), L = S.etapes.filter((e) => e.verdict !== "Acheter");
      return favorisCard(true) + `<div class="m-card"><div class="m-k">Cette semaine · ${S.nbActions ? `${S.nbActions} à faire` : "rien d'urgent"}</div>
        ${L.length ? `<ol class="sem sem-m">${L.map((e) => `<li><a href="${e.lien || "#/"}" class="sem-l"><span class="badge vd vd-${e.ton || "accent"}">${esc(e.verdict || "")}</span>
          <span><b>${esc(e.titre)}</b><small>${esc(e.detail || "")}</small></span></a></li>`).join("")}</ol>` : `<div class="m-sub">Tes lignes tiennent : rien à faire.</div>`}</div>`; })()}

    ${parJour.length ? `<div class="m-card"><div class="m-k">Aujourd'hui</div>
      <div class="m-duo"><a href="${assetLink(parJour[0].ticker)}"><span>🏆 ${esc(parJour[0].nom)}</span><b class="up num">${pct(parJour[0].var_jour)}</b></a>
        <a href="${assetLink(parJour[parJour.length - 1].ticker)}"><span>🥶 ${esc(parJour[parJour.length - 1].nom)}</span><b class="${cls(parJour[parJour.length - 1].var_jour)} num">${pct(parJour[parJour.length - 1].var_jour)}</b></a></div></div>` : ""}

    ${lignes.length ? `<div class="m-card m-list"><div class="m-k">Mes lignes · ${lignes.length}</div>
      ${lignes.map((p) => `<a class="m-line" href="${assetLink(p.ticker)}"><span class="m-line-n">${esc(p.nom)}<small>${eur(p.valeur, 0)}</small></span>
        <span class="m-line-v"><b class="${cls(p.plus_value_pct)} num">${pct(p.plus_value_pct)}</b><small class="${cls(p.var_jour)} num">${isNum(p.var_jour) ? pct(p.var_jour) + " auj." : ""}</small></span></a>`).join("")}</div>` : ""}

    <div class="m-more"><a href="#/achat-fort">🔥 Toutes les idées</a><a href="#/resultats">📊 Résultats</a><a href="#/tableau">🖥️ Vue complète</a></div>
  </div>`;
  bindPlan();
}

function bindPlan() {
  const b = document.getElementById("copy-ordre");
  if (!b) return;
  b.onclick = async () => {
    const t = [...document.querySelectorAll(".ticket-g > div")].map((d) => d.innerText.replace(/\n+/g, " : ")).join("\n")
      + "\n" + document.querySelector(".ticket-f").innerText;
    try { await navigator.clipboard.writeText(t); toast("Ordre copié"); } catch { toast("Copie impossible sur cet appareil"); }
  };
}

// entrée idéale sur repli (l'alerte 📍 part quand le cours y arrive pendant la séance) et résultats imminents
function zoneTxt(r) {
  if (!r.zone_ideale) return "";
  const [lo, hi] = r.zone_ideale;
  const res = r.resultats_j != null && r.resultats_j <= 3 ? ` <span class="warn">· 📅 résultats ${r.resultats_j === 0 ? "aujourd'hui" : r.resultats_j === 1 ? "demain" : `dans ${r.resultats_j} j`}, attendre</span>` : "";
  return `<span title="Zone ${num(lo)} – ${num(hi)} : alerte 📍 quand le cours y arrive">🎯 Entrée idéale <b class="mono">${num(lo)} – ${num(hi)}</b> <span class="muted">(${pct(hi / r.prix - 1, 1)})</span></span>${res}`;
}

// ------------------------------------------------------------------ scanner

const COLS = [
  ["nom", "Actif"], ["type", "Type"], ["secteur", "Secteur"], ["prix", "Cours", 1], ["var_1j", "1 j", 1], ["var_1m", "1 m", 1],
  ["var_6m", "6 m", 1], ["var_1a", "1 an", 1], ["score", "Score", 1], ["delta", "Δ 1 sem.", 1], ["label", "Signal"],
  ["conviction", "Conviction", 1], ["note", "Note globale", 1], ["fonda", "Fonda.", 1], ["fonds", "Fonds"], ["exp_libelle", "Analystes"], ["exp_potentiel", "Potentiel", 1], ["p_obj1", "P(obj. 1)", 1], ["rsi", "RSI", 1], ["vol", "Volat.", 1], ["bt_facteur", "PF backtest", 1],
];
const filt = Object.assign({ q: "", type: "Tous", signal: "Tous", secteur: "Tous", mm200: false, niche: false, sort: "conviction", dir: -1 }, store.get("scanner", {}));

function renderScanner() {
  const secteurs = [...new Set(SCAN.actifs.map((r) => r.secteur))].sort();
  app.innerHTML = `
    <h1>Scanner</h1>
    <p class="sub">${SCAN.actifs.length} actifs éligibles PEA, notés de 0 à 100. Clique sur une ligne pour le plan de trade complet.</p>
    <div class="card">
      <div class="toolbar">
        <input id="f-q" type="search" placeholder="Rechercher un nom ou un ticker…" value="${esc(filt.q)}" style="flex:1;min-width:200px">
        <div class="seg" id="f-type">${["Tous", "Action", "ETF"].map((t) => `<button data-v="${t}" class="${filt.type === t ? "on" : ""}">${t === "Action" ? "Actions" : t}</button>`).join("")}</div>
        <select id="f-signal">${["Tous", "🔥 Achat fort (experts)", "Achats", "ACHAT FORT", "ACHAT", "NEUTRE", "ALLÉGER", "ÉVITER"].map((s) => `<option ${filt.signal === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        <select id="f-secteur"><option>Tous</option>${secteurs.map((s) => `<option ${filt.secteur === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
        <label style="display:flex;gap:6px;align-items:center;font-size:13px"><input id="f-mm" type="checkbox" ${filt.mm200 ? "checked" : ""}> Au-dessus MM200</label>
        <label style="display:flex;gap:6px;align-items:center;font-size:13px"><input id="f-niche" type="checkbox" ${filt.niche ? "checked" : ""}> Niches</label>
        <select id="f-sort" class="only-m">${[["note", "Tri : note globale"], ["score", "Tri : score"], ["conviction", "Tri : conviction"], ["exp_potentiel", "Tri : potentiel analystes"], ["fonda", "Tri : fondamentaux"], ["var_1j", "Tri : variation du jour"], ["var_1a", "Tri : 1 an"], ["nom", "Tri : nom"]]
          .map(([k, l]) => `<option value="${k}" ${filt.sort === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <span id="f-count" class="muted"></span>
      </div>
      <div class="table-wrap"><table><thead class="hide-m"><tr>${COLS.map(([k, l, r]) => `<th data-k="${k}" class="${r ? "r" : ""}">${l}${filt.sort === k ? (filt.dir > 0 ? " ▲" : " ▼") : ""}</th>`).join("")}</tr></thead>
      <tbody id="rows"></tbody></table></div>
    </div>`;

  const redraw = () => { store.set("scanner", filt); drawRows(); };
  document.getElementById("f-q").oninput = (e) => { filt.q = e.target.value; redraw(); };
  document.getElementById("f-signal").onchange = (e) => { filt.signal = e.target.value; redraw(); };
  document.getElementById("f-secteur").onchange = (e) => { filt.secteur = e.target.value; redraw(); };
  document.getElementById("f-mm").onchange = (e) => { filt.mm200 = e.target.checked; redraw(); };
  document.getElementById("f-niche").onchange = (e) => { filt.niche = e.target.checked; redraw(); };
  document.getElementById("f-sort").onchange = (e) => { filt.sort = e.target.value; filt.dir = filt.sort === "nom" ? 1 : -1; redraw(); };
  document.querySelectorAll("#f-type button").forEach((b) => b.onclick = () => {
    filt.type = b.dataset.v;
    document.querySelectorAll("#f-type button").forEach((x) => x.classList.toggle("on", x === b));
    redraw();
  });
  document.querySelectorAll("th[data-k]").forEach((th) => th.onclick = () => {
    const k = th.dataset.k;
    filt.dir = filt.sort === k ? -filt.dir : (["nom", "type", "secteur"].includes(k) ? 1 : -1);
    filt.sort = k;
    store.set("scanner", filt);
    renderScanner();
  });
  drawRows();
}

const isMobile = () => matchMedia("(max-width: 640px)").matches;

function drawRows() {
  const q = filt.q.trim().toLowerCase();
  let rows = SCAN.actifs.map((r) => ({ ...r, delta: r.score - r.score_1s })).filter((r) =>
    (!q || r.nom.toLowerCase().includes(q) || r.ticker.toLowerCase().includes(q))
    && (filt.type === "Tous" || r.type === filt.type)
    && (filt.signal === "Tous" || (filt.signal === "Achats" ? isBuy(r) : filt.signal.startsWith("🔥") ? r.achat_fort : r.label === filt.signal))
    && (!filt.niche || r.niche)
    && (filt.secteur === "Tous" || r.secteur === filt.secteur)
    && (!filt.mm200 || r.au_dessus_mm200));
  const k = filt.sort;
  rows.sort((a, b) => {
    const x = a[k], y = b[k];
    if (typeof x === "string") return filt.dir * x.localeCompare(y, "fr");
    return filt.dir * ((isNum(x) ? x : -Infinity) - (isNum(y) ? y : -Infinity));
  });
  document.getElementById("f-count").textContent = `${rows.length} résultat(s)`;
  if (isMobile()) {
    document.getElementById("rows").innerHTML = rows.map((r) => `<tr class="mrow" onclick="location.hash='${assetLink(r.ticker)}'">
      <td><div class="nm">${esc(r.nom)} ${r.achat_fort ? "🔥" : ""}</div>
        <div class="meta">${badge(r.label)} ${niche(r)} <span class="mono">${esc(r.ticker)}</span>${r.exp_libelle ? ` · ${esc(r.exp_libelle)}` : ""}</div></td>
      <td class="r"><div class="num">${num(r.prix)}</div><div class="num ${cls(r.var_1j)}" style="font-size:12px">${pct(r.var_1j)}</div></td>
      <td class="r"><b class="num" style="font-size:16px;color:${scoreColor(r.score)}">${num(r.note ?? r.score, 0)}</b><div class="muted" style="font-size:11px">note</div></td></tr>`).join("")
      || `<tr><td class="empty">Aucun actif ne correspond aux filtres.</td></tr>`;
    return;
  }
  document.getElementById("rows").innerHTML = rows.map((r) => `<tr onclick="location.hash='${assetLink(r.ticker)}'">
    <td><b>${esc(r.nom)}</b> ${niche(r)} <span class="muted mono">${esc(r.ticker)}</span></td>
    <td><span class="badge b-type">${r.type}</span></td><td class="muted">${esc(r.secteur)}</td>
    <td class="r num">${num(r.prix)}</td><td class="r num ${cls(r.var_1j)}">${pct(r.var_1j)}</td>
    <td class="r num ${cls(r.var_1m)}">${pct(r.var_1m)}</td><td class="r num ${cls(r.var_6m)}">${pct(r.var_6m)}</td>
    <td class="r num ${cls(r.var_1a)}">${pct(r.var_1a)}</td>
    <td class="r num"><b style="color:${scoreColor(r.score)}">${num(r.score, 0)}</b></td>
    <td class="r num ${cls(r.delta)}">${r.delta > 0 ? "+" : ""}${num(r.delta, 1)}</td><td>${badge(r.label)}</td>
    <td class="r num">${num(r.conviction, 0)}</td><td class="r num"><b>${num(r.note, 0)}</b>${r.achat_fort ? " 🔥" : ""}</td>
    <td class="r num" style="color:${isNum(r.fonda) ? scoreColor(r.fonda) : "var(--muted)"}">${num(r.fonda, 0)}</td>
    <td class="${r.fonds === "renforcent" ? "up" : r.fonds === "allègent" ? "down" : "muted"}">${r.fonds || "—"}</td>
    <td>${r.exp_libelle ? `${esc(r.exp_libelle)} <span class="muted">(${r.exp_n})</span>` : '<span class="muted">—</span>'}</td>
    <td class="r num ${cls(r.exp_potentiel)}">${pct(r.exp_potentiel, 0)}</td><td class="r num">${prob(r.p_obj1)}</td>
    <td class="r num">${num(r.rsi, 0)}</td><td class="r num">${pct(r.vol, 0, false)}</td>
    <td class="r num">${num(r.bt_facteur)}</td></tr>`).join("") || `<tr><td colspan="${COLS.length}" class="empty">Aucun actif ne correspond aux filtres.</td></tr>`;
}

// ------------------------------------------------------------------ fiche actif

const COMP_LABELS = { tendance: "Tendance", momentum: "Momentum", force_relative: "Force relative", risque: "Risque maîtrisé", timing: "Timing d'entrée" };
const RAISONS = { stop: "Stop", "stop suiveur": "Stop suiveur", objectif: "Objectif", signal: "Score dégradé", "durée": "Durée max" };

document.addEventListener("click", async (e) => {
  const b = e.target.closest("#fav-btn");
  if (!b) return;
  const t = decodeURIComponent(location.hash.split("/")[2] || ""), deja = favoris().includes(t);
  b.disabled = true;
  try {
    await saveConfig((d) => { d.favoris = (d.favoris || []).filter((x) => x !== t); if (!deja) d.favoris.push(t); }, `${deja ? "Retiré des" : "Ajouté aux"} favoris : ${t}`);
    b.classList.toggle("on", !deja); b.textContent = deja ? "☆ Suivre" : "★ Dans mes favoris";
    toast(deja ? "Retiré de tes favoris" : "★ Ajouté à tes favoris : alerte quand elle entre dans sa zone d'achat");
  } catch (err) { toast(err.message); }
  b.disabled = false;
});

async function renderAsset(ticker) {
  let a;
  try { a = await getAsset(ticker); } catch {
    app.innerHTML = `<div class="card empty">Actif introuvable : ${esc(ticker)}. <a href="#/scanner">Retour au scanner</a></div>`;
    return;
  }
  const p = a.plan, mc = a.montecarlo, bt = a.backtest, ind = a.indicateurs;
  const range = store.get("range", 252);

  app.innerHTML = `
    <div class="asset-head">
      <div><a href="#/scanner" class="muted">← Scanner</a>
        <h1 style="margin-top:6px">${esc(a.nom)}</h1>
        <div class="muted"><span class="mono">${esc(a.ticker)}</span> · <span class="badge b-type">${a.type}</span> · ${esc(a.secteur)} · clôture du ${fmtDate(a.date, false)}</div></div>
      <div style="display:flex;align-items:center;gap:18px">
        <div><div class="price-big">${num(a.prix)}</div><div class="${cls(a.var_1j)} num" style="text-align:right">${pct(a.var_1j, 2)} aujourd'hui</div></div>
        ${ring(a.score)}
        <div>${a.achat_fort ? '<span class="badge b-af">🔥 ACHAT FORT</span> ' : ""}${niche(a)} ${badge(a.label)}<div class="muted" style="font-size:12px;margin-top:4px">Conviction <b class="mono" style="color:var(--text)">${num(a.conviction, 0)}</b>/100</div>
          <a class="btn" style="display:inline-block;margin-top:8px;padding:6px 12px" href="#/portefeuille/${encodeURIComponent(a.ticker)}">+ Acheter / simuler</a>
          ${token() ? `<button class="btn ghost fav-btn ${favoris().includes(a.ticker) ? "on" : ""}" id="fav-btn" style="margin-top:8px;padding:6px 12px">${favoris().includes(a.ticker) ? "★ Dans mes favoris" : "☆ Suivre"}</button>` : ""}</div>
      </div>
    </div>

    ${dossierCard(((PF && PF.positions || []).find((p) => p.ticker === a.ticker && !p.simule && p.dossier) || {}).dossier || a.dossier, a)}
    ${theseCard(a)}
    <div class="grid g-main mb">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <h2 style="margin:0">Cours et plan de trade</h2>
          <div class="seg" id="range">${[[63, "3M"], [126, "6M"], [252, "1A"], [500, "2A"]].map(([n, l]) => `<button data-n="${n}" class="${range === n ? "on" : ""}">${l}</button>`).join("")}</div>
        </div>
        <div id="c-price" class="chart"></div>
        <div class="legend"><span><i style="background:#f59e0b"></i>MM50</span><span><i style="background:#8b5cf6"></i>MM200</span>
          <span><i style="background:var(--down)"></i>Stop</span><span><i style="background:var(--up)"></i>Objectifs</span></div>
      </div>
      <div class="card">
        <h2>Plan de trade</h2>
        <dl class="kv">
          <dt>Zone d'achat</dt><dd>${num(p.zone_achat[0])} – ${num(p.zone_achat[1])}</dd>
          <dt>Stop de protection</dt><dd class="down">${num(p.stop)} (${pct(p.stop_pct)})</dd>
          <dt>Objectif 1 (2 R)</dt><dd class="up">${num(p.objectif_1)} (${pct(p.objectif_1_pct)})</dd>
          <dt>Objectif 2 (3,5 R)</dt><dd class="up">${num(p.objectif_2)} (${pct(p.objectif_2_pct)})</dd>
          <dt>Ratio gain / risque</dt><dd>${num(p.ratio_gain_risque, 1)}</dd>
          <dt>ATR (volatilité/jour)</dt><dd>${num(p.atr)}</dd>
          <dt>Quantité suggérée</dt><dd><b>${p.quantite}</b></dd>
          <dt>Montant engagé</dt><dd>${eur(p.montant, 0)}</dd>
          <dt>Perte max si stop</dt><dd class="down">${eur(p.perte_max_eur, 0)}</dd>
        </dl>
        <p class="muted" style="font-size:12px">Calculé pour un capital de ${eur(SCAN.parametres.capital, 0)} et ${num(SCAN.parametres.risque_par_trade_pct, 1)} % de risque par trade (réglable dans <span class="mono">config/settings.json</span>).</p>
        <h3 class="mt">Comment agir</h3>
        <ol class="steps">
          <li><span>${isBuy(a) ? `Acheter dans la zone <b>${num(p.zone_achat[0])} – ${num(p.zone_achat[1])}</b>, idéalement sur un léger repli.` : `Pas de signal d'achat actuellement (score ${num(a.score, 0)}). Attendre un score ≥ 62.`}</span></li>
          <li><span>Placer un ordre stop à <b class="down">${num(p.stop)}</b> dès l'achat.</span></li>
          <li><span>À <b class="up">${num(p.objectif_1)}</b> : remonter le stop au prix d'achat (trade sans risque).</span></li>
          <li><span>Ensuite, stop suiveur à 3 ATR sous le plus haut ; sortie complète à <b class="up">${num(p.objectif_2)}</b>.</span></li>
        </ol>
      </div>
    </div>

    ${prosCard(a)}
    ${a.experts || a.actualites ? `<div class="grid g2 mb">${expertsCard(a)}${newsCard(a)}</div>` : ""}
    ${a.fondamentaux || (a.fonds && a.fonds.top && a.fonds.top.length) ? `<div class="grid g2 mb">${fondaCard(a)}${fondsCard(a)}</div>` : ""}

    <div class="grid g2 mb">
      <div class="card"><h2>Historique du score</h2><div id="c-score" class="chart sm"></div>
        <div class="legend"><span><i style="background:var(--up)"></i>≥ 62 achat</span><span><i style="background:var(--down)"></i>&lt; 30 éviter</span></div></div>
      <div class="card"><h2>Décomposition du score</h2>
        ${Object.entries(a.composantes).map(([k, v]) => `<div class="bar"><span>${COMP_LABELS[k] || k} <span class="muted">${Math.round(a.poids[k] * 100)} %</span></span>
          <div class="track"><div class="fill" style="width:${v}%;background:${scoreColor(v)}"></div></div><span class="num r">${num(v, 0)}</span></div>`).join("")}
        <h3 class="mt">Indicateurs</h3>
        <dl class="kv">
          <dt>RSI 14</dt><dd>${num(ind.rsi, 1)} <span class="muted">${ind.rsi > 70 ? "surachat" : ind.rsi < 30 ? "survente" : "neutre"}</span></dd>
          <dt>ADX (force de tendance)</dt><dd>${num(ind.adx, 1)} <span class="muted">${ind.adx > 25 ? "tendance nette" : "pas de tendance"}</span></dd>
          <dt>MACD / signal</dt><dd class="${cls(ind.macd_hist)}">${num(ind.macd)} / ${num(ind.macd_signal)}</dd>
          <dt>MM20 · MM50 · MM200</dt><dd>${num(ind.sma20)} · ${num(ind.sma50)} · ${num(ind.sma200)}</dd>
          <dt>Momentum 1 m · 3 m · 6 m</dt><dd><span class="${cls(ind.mom_1m)}">${pct(ind.mom_1m)}</span> · <span class="${cls(ind.mom_3m)}">${pct(ind.mom_3m)}</span> · <span class="${cls(ind.mom_6m)}">${pct(ind.mom_6m)}</span></dd>
          <dt>Force relative 6 m vs indice</dt><dd class="${cls(ind.rs_6m)}">${pct(ind.rs_6m)}</dd>
          <dt>Volatilité annualisée</dt><dd>${pct(ind.vol_ann, 1, false)}</dd>
          <dt>Plus haut 52 sem. (écart)</dt><dd>${num(ind.high_52w)} (${pct(ind.dist_high)})</dd>
        </dl>
      </div>
    </div>

    <div class="grid g2 mb">
      <div class="card"><h2>Simulation Monte-Carlo · ${mc.horizon_jours} séances</h2>
        <div id="c-mc" class="chart sm"></div>
        <div class="legend"><span><i style="background:var(--accent)"></i>Médiane</span><span><i style="background:var(--accent);opacity:.45"></i>25–75 %</span><span><i style="background:var(--accent);opacity:.2"></i>5–95 %</span></div>
        <dl class="kv mt">
          <dt>Objectif 1 atteint avant le stop</dt><dd class="up"><b>${prob(mc.proba_objectif_1)}</b></dd>
          <dt>Objectif 2 atteint avant le stop</dt><dd class="up">${prob(mc.proba_objectif_2)}</dd>
          <dt>Stop touché en premier</dt><dd class="down">${prob(mc.proba_stop)}</dd>
          <dt>Délai médian vers l'objectif 1</dt><dd>${isNum(mc.jours_median_objectif_1) ? Math.round(mc.jours_median_objectif_1) + " séances" : "—"}</dd>
          <dt>Probabilité d'être en gain à l'horizon</dt><dd>${prob(mc.proba_gain)}</dd>
          <dt>Rendement médian · pessimiste (5 %) · optimiste (95 %)</dt><dd><span class="${cls(mc.rendement_median)}">${pct(mc.rendement_median)}</span> · <span class="down">${pct(mc.rendement_p5)}</span> · <span class="up">${pct(mc.rendement_p95)}</span></dd>
        </dl>
        <p class="muted" style="font-size:12px">3 000 trajectoires par bootstrap de blocs des rendements réels des 3 dernières années, dérive historique divisée par deux.</p>
      </div>
      <div class="card"><h2>Backtest de la stratégie · depuis ${fmtDate(bt.periode_debut, false)}</h2>
        <div class="grid g3 mb">
          <div class="kpi"><div class="label">Trades</div><div class="value">${bt.nb_trades}</div><div class="hint">durée moy. ${isNum(bt.duree_moyenne_jours) ? Math.round(bt.duree_moyenne_jours) + " séances" : "—"}</div></div>
          <div class="kpi"><div class="label">Gagnants</div><div class="value">${prob(bt.taux_reussite)}</div><div class="hint">gain ${pct(bt.gain_moyen)} · perte ${pct(bt.perte_moyenne)}</div></div>
          <div class="kpi"><div class="label">Facteur de profit</div><div class="value ${bt.facteur_profit >= 1 ? "up" : "down"}">${num(bt.facteur_profit)}</div><div class="hint">&gt; 1 = rentable</div></div>
        </div>
        <dl class="kv mb">
          <dt>Rendement cumulé de la stratégie</dt><dd class="${cls(bt.rendement_cumule)}">${pct(bt.rendement_cumule, 0)}</dd>
          <dt>Achat et conservation sur la période</dt><dd class="${cls(bt.achat_conserve)}">${pct(bt.achat_conserve, 0)}</dd>
          <dt>Temps investi</dt><dd>${pct(bt.exposition, 0, false)}</dd>
          ${bt.en_cours ? `<dt>Position en cours depuis ${fmtDate(bt.en_cours.entree, false)}</dt><dd class="${cls(bt.en_cours.rendement)}">${pct(bt.en_cours.rendement)}</dd>` : ""}
        </dl>
        <div class="table-wrap" style="max-height:260px"><table>
          <thead><tr><th>Entrée</th><th>Sortie</th><th class="r">Séances</th><th>Motif</th><th class="r">Résultat</th></tr></thead>
          <tbody>${bt.trades.slice().reverse().map((t) => `<tr style="cursor:default"><td class="num">${fmtDate(t.entree, false)}</td><td class="num">${fmtDate(t.sortie, false)}</td>
            <td class="r num">${t.jours}</td><td>${RAISONS[t.raison] || t.raison}</td><td class="r num ${cls(t.rendement)}">${pct(t.rendement)}</td></tr>`).join("")
            || `<tr><td colspan="5" class="empty">Aucun trade sur la période.</td></tr>`}</tbody></table></div>
        <p class="muted" style="font-size:12px">Frais de 0,2 % aller-retour inclus. Le backtest ne garantit pas les résultats futurs.</p>
      </div>
    </div>`;

  drawPriceChart(a, range);
  document.querySelectorAll("#range button").forEach((b) => b.onclick = () => {
    store.set("range", +b.dataset.n);
    document.querySelectorAll("#range button").forEach((x) => x.classList.toggle("on", x === b));
    charts[0].timeScale().setVisibleLogicalRange({ from: a.graph.t.length - +b.dataset.n, to: a.graph.t.length + 2 });
  });
  drawScoreChart(a);
  drawMonteCarlo(a);
}

const RECO = [["strongBuy", "Achat fort", "var(--up)"], ["buy", "Achat", "color-mix(in srgb, var(--up) 55%, transparent)"],
  ["hold", "Conserver", "var(--muted)"], ["sell", "Vente", "color-mix(in srgb, var(--down) 55%, transparent)"], ["strongSell", "Vente forte", "var(--down)"]];

function expertsCard(a) {
  const e = a.experts;
  if (!e) return `<div class="card"><h2>Avis des analystes</h2><div class="empty">Pas de couverture par les analystes${a.type === "ETF" ? " (normal pour un ETF)" : ""}.</div></div>`;
  const h = (e.historique || [])[0] || {};
  const tot = RECO.reduce((s, [k]) => s + (h[k] || 0), 0);
  const lo = e.cible_basse, hi = e.cible_haute, span = Math.max(hi, a.prix) - Math.min(lo, a.prix) || 1, base = Math.min(lo, a.prix);
  const at = (v) => (6 + (v - base) / span * 88).toFixed(1) + "%";
  return `<div class="card"><h2>Avis des analystes</h2>
    <div style="display:flex;align-items:center;gap:16px;margin-bottom:14px">${ring(e.score)}
      <div><div style="font-weight:700;font-size:16px">${esc(e.reco_libelle)}</div>
        <div class="muted">${e.nb_analystes} analyste(s) · note moyenne ${num(e.reco_moyenne, 2)} / 5 (1 = achat fort)</div></div></div>
    ${tot ? `<div class="probbar" style="height:12px">${RECO.map(([k, , c]) => `<i style="width:${(h[k] || 0) / tot * 100}%;background:${c}"></i>`).join("")}</div>
      <div class="legend">${RECO.filter(([k]) => h[k]).map(([k, l, c]) => `<span><i style="background:${c}"></i>${l} ${h[k]}</span>`).join("")}</div>` : ""}
    ${isNum(lo) && isNum(hi) ? `<h3 class="mt">Objectifs de cours</h3>
      <div class="target"><div class="track"></div>
        <span class="tick" style="left:${at(a.prix)}" title="Cours actuel"><b>Cours ${num(a.prix)}</b></span>
        <span class="tick cible" style="left:${at(e.cible_moy)}"><b>Moyenne ${num(e.cible_moy)}</b></span></div>
      <div style="display:flex;justify-content:space-between" class="muted" style="font-size:12px"><span>Objectif le plus bas <b class="mono">${num(lo)}</b></span><span>le plus haut <b class="mono">${num(hi)}</b></span></div>` : ""}
    <dl class="kv mt">
      <dt>Potentiel jusqu'à l'objectif moyen</dt><dd class="${cls(e.potentiel)}"><b>${pct(e.potentiel)}</b></dd>
      <dt>Évolution des avis « achat » sur 3 mois</dt><dd class="${cls(e.revision)}">${e.revision > 0 ? "+" : ""}${num((e.revision || 0) * 100, 0)} pts</dd>
      <dt>Capitalisation</dt><dd>${capTxt(e.cap_eur)} ${e.niche ? "· niche" : ""}</dd>
      <dt>Données du</dt><dd>${fmtDate(e.date, false)}</dd>
    </dl></div>`;
}

function newsCard(a) {
  const n = a.actualites;
  if (!n || !n.articles.length) return `<div class="card"><h2>Actualités</h2><div class="empty">Actualités collectées uniquement pour les ~40 meilleures candidates et tes positions.</div></div>`;
  const dot = (s) => `<span class="dot" style="color:${s > 0 ? "var(--up)" : s < 0 ? "var(--down)" : "var(--muted)"};margin-top:6px"></span>`;
  return `<div class="card"><h2>Actualités · 30 derniers jours</h2>
    <div class="muted mb">${n.n ? `${n.n} articles · ${n.sources} sources · ` : ""}${n.positifs} positive(s) · ${n.negatifs} négative(s) · score <b style="color:${scoreColor(n.score)}">${num(n.score, 0)}</b>/100
      ${isNum(n.score_7j) ? ` · 7 derniers jours <b style="color:${scoreColor(n.score_7j)}">${num(n.score_7j, 0)}</b>` : ""}</div>
    <div class="news">${n.articles.map((x) => `<a class="news-item" href="${esc(x.lien)}" target="_blank" rel="noopener noreferrer">${dot(x.sentiment)}
      <span><span class="news-t">${esc(x.titre)}</span><span class="muted" style="font-size:12px"> · ${esc(x.source)} · ${fmtDate(x.date, false)}</span></span></a>`).join("")}</div></div>`;
}

function drawPriceChart(a, range) {
  const g = a.graph, p = a.plan;
  const chart = makeChart(document.getElementById("c-price"));
  const up = css("--up"), down = css("--down");
  const candles = chart.addCandlestickSeries({ upColor: up, downColor: down, borderVisible: false, wickUpColor: up, wickDownColor: down });
  candles.setData(g.t.map((time, i) => ({ time, open: g.o[i], high: g.h[i], low: g.l[i], close: g.c[i] })).filter((x) => isNum(x.close)));
  line(chart, "#f59e0b", 1).setData(series(g.t, g.mm50));
  line(chart, "#8b5cf6", 2).setData(series(g.t, g.mm200));
  const vol = chart.addHistogramSeries({ priceScaleId: "vol", priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false });
  chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
  vol.setData(g.t.map((time, i) => ({ time, value: g.v[i], color: g.c[i] >= g.o[i] ? css("--up-soft") : css("--down-soft") })));
  priceLine(candles, p.stop, down, "Stop");
  priceLine(candles, p.objectif_1, up, "Obj. 1");
  priceLine(candles, p.objectif_2, up, "Obj. 2", LC.LineStyle.Solid);
  if (a.experts) priceLine(candles, a.experts.cible_moy, css("--accent"), "Cible analystes", LC.LineStyle.SparseDotted);
  chart.timeScale().setVisibleLogicalRange({ from: g.t.length - range, to: g.t.length + 2 });
}

function drawScoreChart(a) {
  const chart = makeChart(document.getElementById("c-score"), { rightPriceScale: { borderColor: css("--border"), scaleMargins: { top: 0.05, bottom: 0.05 } } });
  const s = chart.addAreaSeries({ lineColor: css("--accent"), topColor: css("--accent-soft"), bottomColor: "transparent", lineWidth: 2, priceLineVisible: false });
  s.setData(series(a.graph.t, a.graph.score));
  s.applyOptions({ autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }) });
  priceLine(s, 62, css("--up"), "");
  priceLine(s, 75, css("--up"), "");
  priceLine(s, 30, css("--down"), "");
  chart.timeScale().fitContent();
}

function drawMonteCarlo(a) {
  const ev = a.montecarlo.eventail, g = a.graph;
  const chart = makeChart(document.getElementById("c-mc"));
  const past = 120, n0 = g.t.length;
  const last = g.t[n0 - 1], future = businessDays(last, ev.p50.length);
  const hist = line(chart, css("--muted"), 2);
  hist.setData(series(g.t.slice(n0 - past), g.c.slice(n0 - past)));
  const acc = css("--accent");
  const band = (k, w, alpha) => {
    const s = line(chart, acc, w, { lineStyle: k === "p50" ? LC.LineStyle.Solid : LC.LineStyle.Dotted });
    s.applyOptions({ color: hexAlpha(acc, alpha) });
    s.setData([{ time: last, value: g.c[n0 - 1] }, ...series(future, ev[k])]);
    return s;
  };
  band("p95", 1, 0.35); band("p75", 1, 0.6); const med = band("p50", 2, 1); band("p25", 1, 0.6); band("p5", 1, 0.35);
  priceLine(med, a.plan.stop, css("--down"), "Stop");
  priceLine(med, a.plan.objectif_1, css("--up"), "Obj. 1");
  priceLine(med, a.plan.objectif_2, css("--up"), "Obj. 2");
  chart.timeScale().fitContent();
}

function hexAlpha(color, alpha) {
  const m = color.match(/^#([0-9a-f]{6})$/i);
  if (!m) return color;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

// ------------------------------------------------------------------ connexion GitHub (portefeuille privé)

const GH = { owner: "thgnas", repo: "GEORJOTRAD", api: "https://api.github.com" };
const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new?name=GEORJOTRAD-site&description=Portefeuille%20GEORJOTRAD&target_name=thgnas&expires_in=none&contents=write";
const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
const token = () => store.get("token", "");

// ------------------------------------------------------------------ connecter un autre appareil (QR code)
// Le lien porte la clé GitHub et le mot de passe dans le « # » : jamais envoyé au serveur, lu puis effacé de l'adresse.

const b64url = (txt) => btoa(String.fromCharCode(...new TextEncoder().encode(txt))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (c) => new TextDecoder().decode(Uint8Array.from(atob(c.replace(/-/g, "+").replace(/_/g, "/")), (x) => x.charCodeAt(0)));

function lienAppareil() {
  return location.origin + location.pathname + "#/lier/" + b64url(JSON.stringify({ t: token(), p: store.get("mdp", "") }));
}

// Accepte le lien complet ou le seul code (collé à la main) ; enregistre clé et mot de passe sur cet appareil.
let LIEN = null;  // { ok, garde, mdp } : résultat du dernier code d'appairage lu sur cet appareil
function lierAppareil(texte) {
  const m = String(texte || "").trim().match(/(?:#\/lier\/)?([A-Za-z0-9_-]{20,})$/);
  if (!m) { LIEN = { ok: false }; return false; }
  try {
    const { t, p } = JSON.parse(unb64url(m[1]));
    if (!t) { LIEN = { ok: false }; return false; }
    const garde = store.set("token", t);
    if (p) store.set("mdp", p);
    LIEN = { ok: true, garde, mdp: !!p };
    return true;
  } catch { LIEN = { ok: false }; return false; }
}

function bilanLien() {
  if (!LIEN) return "";
  if (!LIEN.ok) return `<div class="banner down"><span class="dot"></span>Code de connexion illisible : sur le PC, rouvre « Connecter mon téléphone » et scanne le nouveau QR code.</div>`;
  if (PF_ERR) return `<div class="banner down"><span class="dot"></span>Code bien reçu, mais GitHub refuse la clé (${esc(PF_ERR)}). Sur le PC, recrée une clé GitHub (page Portefeuille), puis rescanne.</div>`;
  if (!LIEN.garde) return `<div class="banner warn"><span class="dot"></span>Connecté pour cette visite seulement : Safari bloque les données des sites. Réglages → Safari → décoche « Bloquer tous les cookies », puis rescanne.</div>`;
  return `<div class="banner up"><span class="dot"></span>Téléphone connecté : mot de passe et portefeuille enregistrés sur cet appareil.</div>`;
}

let QR_LIB = null;
const chargerQR = () => QR_LIB || (QR_LIB = new Promise((ok, ko) => {
  const sc = document.createElement("script");
  sc.src = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js";
  sc.onload = () => ok(window.qrcode);
  sc.onerror = () => { QR_LIB = null; ko(new Error("QR code indisponible hors ligne")); };
  document.head.appendChild(sc);
}));

async function montrerAppairage() {
  const lien = lienAppareil();
  const fond = document.createElement("div");
  fond.className = "pair-bg";
  fond.innerHTML = `<div class="card pair" role="dialog" aria-label="Connecter mon téléphone">
    <h2>Connecter mon téléphone</h2>
    <p class="muted">Ouvre l'appareil photo de ton téléphone et vise ce code. GEORJOTRAD s'ouvre déjà connecté : mot de passe et portefeuille.</p>
    <div class="pair-qr" id="pair-qr"><div class="loading">Préparation…</div></div>
    <ol class="steps">
      <li><span>Scanne le code, touche le lien jaune : le site s'ouvre dans Safari, connecté.</span></li>
      <li><span>Dans Safari : <b>Partager</b> → <b>Sur l'écran d'accueil</b>, pour avoir l'appli.</span></li>
      <li><span>Si l'appli de l'écran d'accueil redemande le mot de passe : dans Safari, touche <b>Copier le code</b> (page Portefeuille), puis colle-le dans l'appli.</span></li>
    </ol>
    <p class="pair-warn">Ce code donne accès à ton portefeuille : ne le montre à personne et ferme cette fenêtre après.</p>
    <div class="toolbar" style="justify-content:flex-end;margin:0"><button class="btn ghost" id="pair-copy">Copier le lien</button><button class="btn" id="pair-close">Fermer</button></div>
  </div>`;
  document.body.appendChild(fond);
  const fermer = () => fond.remove();
  fond.addEventListener("click", (e) => { if (e.target === fond) fermer(); });
  fond.querySelector("#pair-close").onclick = fermer;
  fond.querySelector("#pair-copy").onclick = () => navigator.clipboard.writeText(lien).then(() => toast("Lien copié"));
  try {
    const qr = (await chargerQR())(0, "M");
    qr.addData(lien);
    qr.make();
    fond.querySelector("#pair-qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 3, scalable: true });
  } catch (e) {
    fond.querySelector("#pair-qr").innerHTML = `<p class="down">${esc(e.message)} : utilise « Copier le lien » et envoie-le-toi.</p>`;
  }
}
let CFG = null;        // config/portfolio.json : { data, sha }
let PF_ERR = "";
let pending = null;    // enregistrement en attente d'analyse par le robot

async function gh(path, opts = {}) {
  const r = await fetch(`${GH.api}/repos/${GH.owner}/${GH.repo}/${path}`, {
    ...opts, cache: "no-store",
    headers: { Authorization: `Bearer ${token()}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opts.headers || {}) },
  });
  if (!r.ok) {
    throw new Error({ 401: "Clé GitHub invalide ou expirée.", 403: "La clé n'a pas le droit d'écrire (Contents : Read and write).",
      404: "Dépôt introuvable avec cette clé : vérifie qu'elle donne accès à GEORJOTRAD.", 409: "Conflit", 422: "Conflit" }[r.status] || `GitHub HTTP ${r.status}`);
  }
  return r;
}
const b64decode = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, "")), (c) => c.charCodeAt(0)));
function b64encode(s) {
  const b = new TextEncoder().encode(s);
  let out = "";
  for (let i = 0; i < b.length; i += 0x8000) out += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(out);
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

async function loadConfig() {
  const j = await (await gh("contents/config/portfolio.json")).json();
  CFG = { data: JSON.parse(b64decode(j.content)), sha: j.sha };
  CFG.data.positions ||= [];
  CFG.data.ventes ||= [];
  CFG.data.positions.forEach((p) => (p.id ||= newId()));
  return CFG;
}

async function saveConfig(mutate, message) {
  for (let essai = 0; essai < 3; essai++) {
    await loadConfig(); // toujours repartir de la dernière version
    mutate(CFG.data);
    try {
      const body = { message, content: b64encode(JSON.stringify(CFG.data, null, 2) + "\n"), sha: CFG.sha };
      const j = await (await gh("contents/config/portfolio.json", { method: "PUT", body: JSON.stringify(body) })).json();
      CFG.sha = j.content.sha;
      pending = { since: Date.now(), maj: PF && PF.maj };
      watchPending();
      return;
    } catch (e) {
      if (e.message !== "Conflit" || essai === 2) throw e;
    }
  }
}

async function refreshPF() {
  PF_ERR = "";
  try {
    if (token()) {
      const r = await gh("contents/site/data/portfolio.json", { headers: { Accept: "application/vnd.github.raw+json" } });
      PF = await r.json();
      await loadConfig();
    } else if (isLocal) {
      PF = await getJSON("data/portfolio.json");
    } else {
      PF = null;
    }
  } catch (e) {
    PF_ERR = e.message;
  }
}

function watchPending() {
  const tick = async () => {
    if (!pending) return;
    await refreshPF();
    if (PF && PF.maj !== pending.maj) {
      pending = null;
      toast("✓ Portefeuille analysé par le robot");
    } else if (Date.now() - pending.since > 5 * 60e3) {
      pending = null;
      toast("Le robot n'a pas encore répondu : l'analyse arrivera au prochain passage.");
    } else {
      setTimeout(tick, 15e3);
    }
    if (location.hash.startsWith("#/portefeuille") && !busy()) renderPortfolio();
  };
  setTimeout(tick, 20e3);
}

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4500);
}

// ------------------------------------------------------------------ portefeuille

let pfView = store.get("pfView", "Tout");

function connectCard(full) {
  return `<div class="card ${full ? "" : "mt"}">
    <h2>${full ? "🔐 Connecte ton portefeuille" : "🔐 Connexion GitHub"}</h2>
    <p class="muted">Ton portefeuille est privé : il est enregistré dans ton dépôt privé GEORJOTRAD. Pour le voir et le modifier depuis ce site,
      cet appareil a besoin d'une <b>clé d'accès GitHub</b>. Elle reste uniquement dans ce navigateur.</p>
    <p><b>Le plus simple :</b> sur un appareil déjà connecté, page Portefeuille → <b>Connecter mon téléphone</b>, puis scanne le QR code. Ou colle ici le code copié depuis cet appareil.</p>
    <ol class="steps mb">
      <li><span>Ouvre <a href="${TOKEN_URL}" target="_blank" rel="noopener">la création de clé sur GitHub</a>.</span></li>
      <li><span><b>Repository access</b> → <i>Only select repositories</i> → choisis <b>GEORJOTRAD</b>.</span></li>
      <li><span><b>Permissions</b> → <i>Contents</i> → <b>Read and write</b> (souvent déjà réglé par le lien).</span></li>
      <li><span>Clique sur <b>Generate token</b>, copie la clé (elle commence par <span class="mono">github_pat_</span>) et colle-la ici.</span></li>
    </ol>
    <div class="toolbar"><input id="tk" type="password" placeholder="github_pat_… ou code de connexion" style="flex:1;min-width:220px" autocomplete="off">
      <button class="btn" id="tk-save">Connecter</button></div>
    <div id="tk-msg" class="muted"></div>
  </div>`;
}

function bindConnect() {
  const b = document.getElementById("tk-save");
  if (!b) return;
  b.onclick = async () => {
    const v = document.getElementById("tk").value.trim();
    const msg = document.getElementById("tk-msg");
    if (!v) return;
    if (!(v.startsWith("github_pat_") || v.startsWith("ghp_")) && lierAppareil(v)) { /* code venu d'un autre appareil */ }
    else store.set("token", v);
    msg.textContent = "Vérification…";
    await refreshPF();
    if (PF_ERR) { store.set("token", ""); msg.innerHTML = `<span class="down">${esc(PF_ERR)}</span>`; return; }
    toast("✓ Appareil connecté");
    renderPortfolio();
  };
}

function kpi(label, value, hint = "", klass = "") {
  return `<div class="card kpi"><div class="label">${label}</div><div class="value ${klass}">${value}</div>${hint ? `<div class="hint">${hint}</div>` : ""}</div>`;
}

function renderPortfolio(prefillTicker) {
  const canEdit = !!token();
  if (!canEdit && !isLocal) {
    app.innerHTML = `<h1>Portefeuille</h1><p class="sub">Suivi de tes positions, conseils de vente et alertes sur ton téléphone.</p>${connectCard(true)}`;
    bindConnect();
    return;
  }
  const P = PF || { positions: [], total: {}, total_simule: {}, ventes: [], realise: {}, realise_simule: {} };
  const T = P.total || {}, TS = P.total_simule || {}, R = P.realise || {};
  const known = new Set(P.positions.map((p) => p.id));
  const waiting = canEdit && CFG ? CFG.data.positions.filter((p) => !known.has(p.id)) : [];
  const shown = P.positions.filter((p) => pfView === "Tout" || (pfView === "Simulé" ? p.simule : !p.simule));
  const alertes = P.positions.filter((p) => !p.simule && p.urgence >= 2).length;
  const options = [...SCAN.actifs].sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .map((r) => `<option value="${esc(r.ticker)}" ${r.ticker === prefillTicker ? "selected" : ""}>${esc(r.nom)} (${esc(r.ticker)})</option>`).join("");

  app.innerHTML = `
    <h1>Portefeuille</h1>
    <p class="sub">${P.maj ? "Analysé le " + fmtDate(P.maj) + " · " : ""}positions recalculées toutes les 30 min pendant la séance : 🌱 long terme pour ton PEA (alertes seulement si un dossier se dégrade), 🎯 stop et objectifs pour les plans de trade et les tests.
      Point quotidien et alertes de vente envoyés sur ton téléphone (ntfy).</p>
    ${LIEN ? bilanLien() : PF_ERR ? `<div class="banner down"><span class="dot"></span>${esc(PF_ERR)}</div>` : ""}
    ${pending ? `<div class="banner warn"><span class="dot"></span>Enregistré ✓ Le robot analyse ton portefeuille (environ 1 minute)…</div>` : ""}

    <div class="grid g4 mb">
      ${kpi("Valeur (réel)", eur(T.valeur, 0), `investi ${eur(T.investi, 0)}` + (isNum(P.especes) ? ` · espèces <b>${eur(P.especes, 0)}</b>` : "")
        + (isNum(P.verse) ? `<br>versé ${eur(P.verse, 0)} / ${eur(P.plafond || 20000, 0)}` : ""))}
      ${kpi("Plus-value latente", eur(T.plus_value, 0), pct(T.plus_value_pct), cls(T.plus_value))}
      ${kpi("Plus-value réalisée", eur(R.plus_value, 0), R.nb ? `${R.gagnantes}/${R.nb} ventes gagnantes` : "aucune vente", cls(R.plus_value))}
      ${kpi("🧪 Simulé", eur(TS.valeur, 0), TS.nb ? `<span class="${cls(TS.plus_value)}">${eur(TS.plus_value, 0)} (${pct(TS.plus_value_pct)})</span>` : "aucune position virtuelle", "")}
    </div>
    ${optimCard(P.optimisation)}
    ${riskCard(P.risque)}
    ${P.agenda && P.agenda.length ? `<div class="mb">${agendaCard(P.agenda, "📅 Agenda de tes positions")}</div>` : ""}

    <div class="toolbar">
      <div class="seg" id="pf-v">${["Tout", "Réel", "Simulé"].map((t) => `<button data-v="${t}" class="${pfView === t ? "on" : ""}">${t === "Simulé" ? "🧪 Simulé" : t}</button>`).join("")}</div>
      ${alertes ? `<span class="badge b-e">${alertes} position(s) à vendre ou à surveiller</span>` : ""}
      ${canEdit ? `<a href="#achat" class="btn" style="margin-left:auto" onclick="document.getElementById('achat').scrollIntoView({behavior:'smooth'});return false">+ Nouvel achat</a>` : ""}
    </div>

    ${waiting.length ? `<div class="grid g2 mb">${waiting.map((p) => `<div class="card pos u1"><b>${esc(p.ticker)}</b> ${p.simule ? '<span class="badge b-type">🧪 SIMULÉ</span>' : ""}
      <div class="muted">⏳ ${num(p.quantite, 0)} titres à ${num(p.prix_achat)} : en attente d'analyse par le robot.</div></div>`).join("")}</div>` : ""}
    ${shown.length ? `<div class="grid g2 mb">${shown.map((p) => positionCard(p, canEdit)).join("")}</div>`
      : waiting.length ? "" : `<div class="card empty mb">Aucune position${pfView !== "Tout" ? " dans cette vue" : ""}. ${canEdit ? "Ajoute ton premier achat (réel ou simulé) ci-dessous." : ""}</div>`}

    ${canEdit ? `<div class="card mb" id="achat">
      <h2>Nouvel achat</h2>
      <div class="grid g4 mb">
        <label class="f">Actif<select id="p-t">${options}</select></label>
        <label class="f">Quantité<input id="p-q" type="number" min="0" step="any" value="1"></label>
        <label class="f">Prix d'achat unitaire<input id="p-p" type="number" min="0" step="any"></label>
        <label class="f">Date d'achat<input id="p-d" type="date" value="${new Date().toISOString().slice(0, 10)}"></label>
        <label class="f">Stop (optionnel)<input id="p-s" type="number" min="0" step="any" placeholder="plan GEORJOTRAD"></label>
        <label class="f">Objectif (optionnel)<input id="p-o" type="number" min="0" step="any" placeholder="plan GEORJOTRAD"></label>
        <label class="f">Note (optionnel)<input id="p-n" type="text" maxlength="120" placeholder="pourquoi cet achat ?"></label>
        <label class="f">Type<select id="p-sim"><option value="0">💶 Achat réel</option><option value="1">🧪 Achat simulé (virtuel)</option></select></label>
        <label class="f">Suivi<select id="p-h"><option value="long">🌱 Long terme (sans stop)</option>
          <option value="trading">🎯 Plan de trade : le robot surveille le stop et l'objectif</option></select></label>
      </div>
      <div id="p-recap" class="muted mb"></div>
      <button class="btn" id="p-save">Enregistrer l'achat</button> <span id="p-msg" class="muted"></span>
    </div>` : ""}

    ${(P.ventes || []).length ? `<div class="card mb"><h2>Historique des ventes</h2><div class="table-wrap"><table>
      <thead><tr><th>Vente</th><th>Actif</th><th class="r">Qté</th><th class="r">Achat</th><th class="r">Vente</th><th class="r">Plus-value</th><th class="r">%</th><th class="r">Durée</th></tr></thead>
      <tbody>${P.ventes.map((v) => `<tr style="cursor:default"><td class="num">${fmtDate(v.date_vente, false)}</td>
        <td>${v.simule ? "🧪 " : ""}<b>${esc(v.nom || v.ticker)}</b> <span class="muted mono">${esc(v.ticker)}</span></td>
        <td class="r num">${num(v.quantite, 0)}</td><td class="r num">${num(v.prix_achat)}</td><td class="r num">${num(v.prix_vente)}</td>
        <td class="r num ${cls(v.plus_value)}"><b>${eur(v.plus_value, 0)}</b></td><td class="r num ${cls(v.plus_value_pct)}">${pct(v.plus_value_pct)}</td>
        <td class="r num">${v.date_achat && v.date_vente ? Math.round((new Date(v.date_vente) - new Date(v.date_achat)) / 864e5) + " j" : "—"}</td></tr>`).join("")}</tbody>
    </table></div></div>` : ""}

    ${canEdit ? `<div class="card pair-card"><div><h2>Mes appareils</h2><p class="muted" style="margin:0">Cet appareil est connecté. Connecte ton téléphone (ou un autre ordinateur) en scannant un QR code.</p></div>
      <div class="toolbar" style="margin:0"><button class="btn" id="pair">Connecter mon téléphone</button><button class="btn ghost" id="pair-code">Copier le code</button>
      <a href="#" id="tk-out" class="muted" style="font-size:12px">Déconnecter cet appareil</a></div></div>` : connectCard(false)}`;

  document.querySelectorAll("#pf-v button").forEach((b) => b.onclick = () => { pfView = b.dataset.v; store.set("pfView", pfView); renderPortfolio(); });
  bindConnect();
  const pair = document.getElementById("pair");
  if (pair) pair.onclick = montrerAppairage;
  const code = document.getElementById("pair-code");
  if (code) code.onclick = () => navigator.clipboard.writeText(lienAppareil()).then(() => toast("Code copié : colle-le dans l'appli de ton écran d'accueil"));
  const out = document.getElementById("tk-out");
  if (out) out.onclick = (e) => { e.preventDefault(); if (confirm("Retirer la clé GitHub de cet appareil ?")) { store.set("token", ""); CFG = null; refreshPF().then(() => renderPortfolio()); } };
  if (canEdit) { bindBuy(); bindSell(); }
}

function bindBuy() {
  const $ = (id) => document.getElementById(id);
  const fill = () => {
    const r = SCAN.actifs.find((x) => x.ticker === $("p-t").value);
    if (!r) return;
    $("p-p").value = r.prix;
    $("p-q").value = Math.max(1, r.quantite || 1);
    recap();
  };
  const recap = () => {
    const r = SCAN.actifs.find((x) => x.ticker === $("p-t").value), q = +$("p-q").value, px = +$("p-p").value;
    $("p-recap").innerHTML = r ? `Montant <b>${eur(q * px, 0)}</b> · plan GEORJOTRAD : stop <b class="down">${num(r.stop)}</b>, objectifs <b class="up">${num(r.obj1)}</b> / <b class="up">${num(r.obj2)}</b>
      · signal ${badge(r.label)}${r.achat_fort ? " 🔥" : ""}` : "";
  };
  $("p-t").onchange = fill;
  ["p-q", "p-p"].forEach((id) => $(id).oninput = recap);
  fill();
  $("p-save").onclick = async () => {
    const r = SCAN.actifs.find((x) => x.ticker === $("p-t").value);
    const pos = { id: newId(), ticker: $("p-t").value, quantite: +$("p-q").value, prix_achat: +$("p-p").value, date_achat: $("p-d").value };
    if (!(pos.quantite > 0 && pos.prix_achat > 0 && pos.date_achat)) { $("p-msg").innerHTML = '<span class="down">Quantité, prix et date sont obligatoires.</span>'; return; }
    if (+$("p-s").value) pos.stop = +$("p-s").value;
    else if (r) pos.stop = +r.stop.toFixed(4);
    if (+$("p-o").value) pos.objectif = +$("p-o").value;
    else if (r) { pos.objectif = +r.obj2.toFixed(4); pos.objectif_1 = +r.obj1.toFixed(4); }
    if ($("p-n").value.trim()) pos.note = $("p-n").value.trim();
    if ($("p-sim").value === "1") pos.simule = true;
    pos.horizon = pos.simule ? "trading" : $("p-h").value;
    $("p-save").disabled = true;
    $("p-msg").textContent = "Enregistrement…";
    try {
      await saveConfig((d) => d.positions.push(pos), `${pos.simule ? "Achat simulé" : "Achat"} : ${pos.quantite} × ${pos.ticker} à ${pos.prix_achat}`);
      toast("✓ Achat enregistré");
      renderPortfolio();
    } catch (e) {
      $("p-msg").innerHTML = `<span class="down">${esc(e.message)}</span>`;
      $("p-save").disabled = false;
    }
  };
}

function bindSell() {
  document.querySelectorAll("[data-sell]").forEach((b) => b.onclick = () => {
    const f = document.getElementById("sell-" + b.dataset.sell);
    f.hidden = !f.hidden;
  });
  document.querySelectorAll("[data-sell-ok]").forEach((b) => b.onclick = async () => {
    const id = b.dataset.sellOk, p = PF.positions.find((x) => x.id === id);
    const q = +document.getElementById("sq-" + id).value, px = +document.getElementById("sp-" + id).value, d = document.getElementById("sd-" + id).value;
    const msg = document.getElementById("sm-" + id);
    if (!(q > 0 && q <= p.quantite && px > 0 && d)) { msg.innerHTML = '<span class="down">Vérifie la quantité, le prix et la date.</span>'; return; }
    b.disabled = true;
    msg.textContent = "Enregistrement…";
    try {
      await saveConfig((data) => {
        const pos = data.positions.find((x) => x.id === id);
        if (!pos) throw new Error("Position introuvable (déjà vendue ?)");
        data.ventes.push({ id: newId(), ticker: pos.ticker, nom: p.nom, quantite: q, prix_achat: pos.prix_achat, prix_vente: px,
          date_achat: pos.date_achat, date_vente: d, ...(pos.simule ? { simule: true } : {}) });
        if (q >= pos.quantite) data.positions = data.positions.filter((x) => x.id !== id);
        else pos.quantite = +(pos.quantite - q).toFixed(6);
      }, `${p.simule ? "Vente simulée" : "Vente"} : ${q} × ${p.ticker} à ${px}`);
      toast("✓ Vente enregistrée");
      renderPortfolio();
    } catch (e) {
      msg.innerHTML = `<span class="down">${esc(e.message)}</span>`;
      b.disabled = false;
    }
  });
  document.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
    if (!confirm("Supprimer cette position sans l'enregistrer comme vente (erreur de saisie) ?")) return;
    try {
      await saveConfig((data) => { data.positions = data.positions.filter((x) => x.id !== b.dataset.del); }, "Suppression d'une position");
      renderPortfolio();
    } catch (e) { toast(e.message); }
  });
}

function positionCard(p, canEdit) {
  const sim = p.simule ? '<span class="badge b-type">🧪 SIMULÉ</span>' : "";
  if (p.erreur) return `<div class="card pos u1"><b>${esc(p.ticker)}</b> ${sim}<div class="muted">${esc(p.erreur)}</div></div>`;
  const cl = ["up", "accent", "warn", "down"][p.urgence];
  const today = new Date().toISOString().slice(0, 10);
  return `<div class="card pos u${p.urgence}">
    <div class="pick-head"><div><a href="${assetLink(p.ticker)}" class="pick-name" style="color:var(--text)">${esc(p.nom)}</a> ${sim}
      <div class="muted mono" style="font-size:12px">${esc(p.ticker)} · ${num(p.quantite, 0)} titres depuis le ${fmtDate(p.date_achat, false)} (${p.jours_detention} j)</div></div>
      ${p.dossier && p.dossier.verdict ? verdictBadge(p.dossier.verdict) : `<span class="badge" style="background:var(--${cl}-soft);color:var(--${cl})">${esc(p.verdict)}</span>`}</div>
    ${dossierMini(p.dossier, p.ticker)}
    ${p.horizon === "long" ? `<div class="levels mt">
      <div class="lvl"><div class="k">Achat</div><div class="v">${num(p.prix_achat)}</div></div>
      <div class="lvl"><div class="k">Cours</div><div class="v ${cls(p.var_jour)}">${num(p.prix)}</div></div>
      <div class="lvl"><div class="k">Score</div><div class="v" style="color:${isNum(p.score) ? scoreColor(p.score) : "var(--muted)"}">${isNum(p.score) ? Math.round(p.score) : "—"}</div></div>
      <div class="lvl"><div class="k">Note globale</div><div class="v" style="color:${isNum(p.note_globale) ? scoreColor(p.note_globale) : "var(--muted)"}">${isNum(p.note_globale) ? Math.round(p.note_globale) : "—"}</div></div>
    </div>
    <dl class="kv mt">
      <dt>Plus-value</dt><dd class="${cls(p.plus_value)}"><b>${eur(p.plus_value, 0)}</b> (${pct(p.plus_value_pct)})</dd>
      <dt>Valeur</dt><dd>${eur(p.valeur, 0)}</dd>
      <dt>Variation du jour</dt><dd class="${cls(p.var_jour)}">${pct(p.var_jour, 2)}</dd>
      <dt>Suivi</dt><dd style="font-family:inherit">🌱 long terme, sans stop${p.historique_court ? " · historique court, suivi du cours seulement" : ""}</dd>` : `<div class="levels mt">
      <div class="lvl"><div class="k">Achat</div><div class="v">${num(p.prix_achat)}</div></div>
      <div class="lvl"><div class="k">Cours</div><div class="v ${cls(p.var_jour)}">${num(p.prix)}</div></div>
      <div class="lvl"><div class="k">Stop actif</div><div class="v down">${num(p.stop_actif)}</div></div>
      <div class="lvl"><div class="k">Objectif</div><div class="v up">${num(p.objectif_2)}</div></div>
    </div>
    <dl class="kv mt">
      <dt>Plus-value</dt><dd class="${cls(p.plus_value)}"><b>${eur(p.plus_value, 0)}</b> (${pct(p.plus_value_pct)})</dd>
      <dt>Valeur</dt><dd>${eur(p.valeur, 0)}</dd>
      <dt>Variation du jour</dt><dd class="${cls(p.var_jour)}">${pct(p.var_jour, 2)}</dd>
      <dt>Objectif 1 ${p.objectif_1_atteint ? "✓ atteint" : ""}</dt><dd>${num(p.objectif_1)}</dd>
      <dt>Plus haut depuis l'achat</dt><dd>${num(p.plus_haut_depuis_achat)}</dd>
      <dt>Score actuel</dt><dd>${num(p.score, 0)}/100</dd>`}
      ${p.note ? `<dt>Note</dt><dd style="font-family:inherit;white-space:normal">${esc(p.note)}</dd>` : ""}
    </dl>
    ${p.alertes.map((x) => `<div class="alert-line u${x.urgence}">${esc(x.message)}</div>`).join("")}
    ${canEdit && p.id ? `<div class="toolbar mt" style="margin-bottom:0">
      <button class="btn ${p.urgence >= 2 ? "" : "ghost"}" data-sell="${p.id}">Vendre</button>
      <button class="btn ghost" data-del="${p.id}" title="Erreur de saisie">Supprimer</button></div>
      <div id="sell-${p.id}" hidden class="sell-form">
        <div class="grid g3">
          <label class="f">Quantité vendue<input id="sq-${p.id}" type="number" min="0" max="${p.quantite}" step="any" value="${p.quantite}"></label>
          <label class="f">Prix de vente<input id="sp-${p.id}" type="number" min="0" step="any" value="${p.prix}"></label>
          <label class="f">Date<input id="sd-${p.id}" type="date" value="${today}"></label>
        </div>
        <button class="btn mt" data-sell-ok="${p.id}">Confirmer la vente</button> <span id="sm-${p.id}" class="muted"></span>
      </div>` : ""}
  </div>`;
}

// ------------------------------------------------------------------ simulateurs

function renderSimulators() {
  const etfs = SCAN.actifs.filter((r) => r.type === "ETF"), stocks = SCAN.actifs.filter((r) => r.type === "Action");
  const opt = (r) => `<option value="${esc(r.ticker)}">${esc(r.nom)} (${esc(r.ticker)})</option>`;
  const def = store.get("sim", { t: "CW8.PA", ini: 1000, mens: 200, ans: 15, hyp: "prudente", ps: 17.2, pfu: 30 });

  app.innerHTML = `
    <h1>Simulateurs</h1>
    <p class="sub">Projeter un investissement programmé sur PEA, dimensionner un trade, viser un objectif de patrimoine.</p>

    <div class="card mb">
      <h2>Versements programmés sur PEA (Monte-Carlo)</h2>
      <div class="grid g4 mb">
        <label class="f">Support<select id="s-t"><optgroup label="ETF">${etfs.map(opt).join("")}</optgroup><optgroup label="Actions">${stocks.map(opt).join("")}</optgroup></select></label>
        <label class="f">Versement initial (€)<input id="s-ini" type="number" min="0" step="100" value="${def.ini}"></label>
        <label class="f">Versement mensuel (€)<input id="s-mens" type="number" min="0" step="10" value="${def.mens}"></label>
        <label class="f">Durée (années)<input id="s-ans" type="number" min="1" max="40" value="${def.ans}"></label>
        <label class="f">Hypothèse de rendement<select id="s-hyp">
          <option value="prudente">Prudente : rendement historique divisé par 2</option>
          <option value="historique">Historique : rendement des 10 dernières années</option></select></label>
        <label class="f">Prélèvements sociaux PEA (%)<input id="s-ps" type="number" step="0.1" value="${def.ps}"></label>
        <label class="f">Flat tax CTO pour comparaison (%)<input id="s-pfu" type="number" step="0.1" value="${def.pfu}"></label>
        <div style="display:flex;align-items:flex-end"><button class="btn" id="s-run" style="width:100%">Simuler</button></div>
      </div>
      <div id="s-out"><div class="loading">Calcul…</div></div>
      <p class="muted" style="font-size:12px">2 000 trajectoires tirées dans les rendements hebdomadaires réels du support (blocs de 4 semaines). Fiscalité PEA après 5 ans : seuls les prélèvements sociaux s'appliquent sur les gains. Vérifie les taux en vigueur, ils peuvent changer avec les lois de finances.</p>
    </div>

    <div class="grid g2">
      <div class="card">
        <h2>Calculateur de position</h2>
        <div class="grid g2 mb">
          <label class="f">Capital (€)<input id="c-cap" type="number" value="${SCAN.parametres.capital}"></label>
          <label class="f">Risque par trade (%)<input id="c-risk" type="number" step="0.1" value="${SCAN.parametres.risque_par_trade_pct}"></label>
          <label class="f">Prix d'entrée<input id="c-in" type="number" step="any" value="100"></label>
          <label class="f">Stop<input id="c-stop" type="number" step="any" value="94"></label>
          <label class="f">Position max (% du capital)<input id="c-max" type="number" value="${SCAN.parametres.position_max_pct}"></label>
          <label class="f">Pré-remplir avec<select id="c-asset"><option value="">—</option>${SCAN.actifs.filter(isBuy).map(opt).join("")}</select></label>
        </div>
        <dl class="kv" id="c-out"></dl>
      </div>
      <div class="card">
        <h2>Objectif de patrimoine</h2>
        <div class="grid g2 mb">
          <label class="f">Capital visé (€)<input id="o-cible" type="number" step="1000" value="100000"></label>
          <label class="f">Déjà investi (€)<input id="o-ini" type="number" step="100" value="5000"></label>
          <label class="f">Durée (années)<input id="o-ans" type="number" min="1" value="15"></label>
          <label class="f">Rendement annuel supposé (%)<input id="o-r" type="number" step="0.5" value="6"></label>
        </div>
        <dl class="kv" id="o-out"></dl>
        <p class="muted" style="font-size:12px">Calcul à rendement constant, avant fiscalité. Un rendement de 5 à 7 % par an est une hypothèse courante pour un ETF actions monde sur longue période, sans garantie.</p>
      </div>
    </div>`;

  const $ = (id) => document.getElementById(id);
  $("s-t").value = SCAN.actifs.some((r) => r.ticker === def.t) ? def.t : etfs[0]?.ticker;
  $("s-hyp").value = def.hyp;
  $("s-run").onclick = runDCA;
  ["s-t", "s-hyp"].forEach((id) => $(id).onchange = runDCA);
  runDCA();

  const calc = () => {
    const cap = +$("c-cap").value, risk = +$("c-risk").value / 100, e = +$("c-in").value, s = +$("c-stop").value, mx = +$("c-max").value / 100;
    const r = e - s;
    if (!(r > 0)) { $("c-out").innerHTML = `<dt class="down">Le stop doit être sous le prix d'entrée.</dt><dd></dd>`; return; }
    const q = Math.max(0, Math.min(Math.floor(cap * risk / r), Math.floor(cap * mx / e)));
    $("c-out").innerHTML = `
      <dt>Quantité à acheter</dt><dd><b>${q}</b></dd>
      <dt>Montant engagé</dt><dd>${eur(q * e, 0)} (${pct(q * e / cap, 1, false)} du capital)</dd>
      <dt>Perte si stop touché</dt><dd class="down">${eur(q * r, 0)} (${pct(-r / e)})</dd>
      <dt>Objectif 1 (2 R)</dt><dd class="up">${num(e + 2 * r)} → ${eur(q * 2 * r, 0)}</dd>
      <dt>Objectif 2 (3,5 R)</dt><dd class="up">${num(e + 3.5 * r)} → ${eur(q * 3.5 * r, 0)}</dd>
      <dt>Taux de réussite minimal pour être rentable</dt><dd>${prob(1 / (1 + 3.5))} (à 3,5 R)</dd>`;
  };
  $("c-asset").onchange = (ev) => {
    const r = SCAN.actifs.find((x) => x.ticker === ev.target.value);
    if (r) { $("c-in").value = r.entree.toFixed(2); $("c-stop").value = r.stop.toFixed(2); }
    calc();
  };
  ["c-cap", "c-risk", "c-in", "c-stop", "c-max"].forEach((id) => $(id).oninput = calc);
  calc();

  const obj = () => {
    const C = +$("o-cible").value, I = +$("o-ini").value, n = +$("o-ans").value * 12, r = Math.pow(1 + $("o-r").value / 100, 1 / 12) - 1;
    const fvIni = I * Math.pow(1 + r, n);
    const fac = r ? (Math.pow(1 + r, n) - 1) / r : n;
    const m = Math.max(0, (C - fvIni) / fac);
    const verse = I + m * n;
    $("o-out").innerHTML = `
      <dt>Versement mensuel nécessaire</dt><dd><b>${eur(m, 0)}</b></dd>
      <dt>Total versé</dt><dd>${eur(verse, 0)}</dd>
      <dt>Gains générés par le marché</dt><dd class="up">${eur(C - verse, 0)} (${pct(verse ? C / verse - 1 : 0, 0)})</dd>
      <dt>Plafond de versements PEA</dt><dd>${verse > 150000 ? '<span class="warn">dépassé (150 000 €)</span>' : "150 000 € · OK"}</dd>`;
  };
  ["o-cible", "o-ini", "o-ans", "o-r"].forEach((id) => $(id).oninput = obj);
  obj();
}

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

async function runDCA() {
  const $ = (id) => document.getElementById(id);
  const cfg = { t: $("s-t").value, ini: +$("s-ini").value || 0, mens: +$("s-mens").value || 0, ans: Math.min(40, Math.max(1, +$("s-ans").value || 1)),
    hyp: $("s-hyp").value, ps: +$("s-ps").value || 0, pfu: +$("s-pfu").value || 0 };
  store.set("sim", cfg);
  const out = $("s-out");
  out.innerHTML = `<div class="loading">Calcul…</div>`;
  let a;
  try { a = await getAsset(cfg.t); } catch { out.innerHTML = `<div class="empty">Données indisponibles pour ce support.</div>`; return; }

  const c = a.hebdo.c;
  let r = [];
  for (let i = 1; i < c.length; i++) if (c[i] > 0 && c[i - 1] > 0) r.push(Math.log(c[i] / c[i - 1]));
  if (r.length < 60) { out.innerHTML = `<div class="empty">Historique trop court pour simuler.</div>`; return; }
  const mean = r.reduce((x, y) => x + y, 0) / r.length;
  if (cfg.hyp === "prudente") r = r.map((x) => x - mean / 2);
  const annHist = Math.exp(mean * 52) - 1;

  const N = 2000, B = 4, W = cfg.ans * 52, months = cfg.ans * 12, rand = rng(42);
  const paths = Array.from({ length: months + 1 }, () => new Float64Array(N));
  for (let k = 0; k < N; k++) {
    let v = cfg.ini, m = 0, w = 0;
    paths[0][k] = v;
    while (w < W) {
      const s = Math.floor(rand() * (r.length - B));
      for (let j = 0; j < B && w < W; j++, w++) {
        v *= Math.exp(r[s + j]);
        const mm = Math.floor((w + 1) * 12 / 52);
        while (m < mm && m < months) { m++; v += cfg.mens; paths[m][k] = v; }
      }
    }
  }
  const q = (arr, p) => { const s = Array.from(arr).sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  const pcts = paths.map((col) => [0.1, 0.5, 0.9].map((p) => q(col, p)));
  const verse = (m) => cfg.ini + cfg.mens * m;
  const [p10, p50, p90] = pcts[months], V = verse(months);
  const netPEA = (x) => x - Math.max(0, x - V) * (cfg.ans >= 5 ? cfg.ps : cfg.pfu) / 100;
  const netCTO = (x) => x - Math.max(0, x - V) * cfg.pfu / 100;
  const pLoss = Array.from(paths[months]).filter((x) => x < V).length / N;

  out.innerHTML = `
    <div class="grid g4 mb">
      <div class="kpi"><div class="label">Total versé</div><div class="value">${eur(V, 0)}</div><div class="hint">rendement historique du support : ${pct(annHist)} / an</div></div>
      <div class="kpi"><div class="label">Scénario médian</div><div class="value">${eur(p50, 0)}</div><div class="hint up">${pct(p50 / V - 1, 0)} sur ${cfg.ans} ans</div></div>
      <div class="kpi"><div class="label">Pessimiste (10 %)</div><div class="value">${eur(p10, 0)}</div><div class="hint ${cls(p10 - V)}">${pct(p10 / V - 1, 0)}</div></div>
      <div class="kpi"><div class="label">Optimiste (90 %)</div><div class="value">${eur(p90, 0)}</div><div class="hint up">${pct(p90 / V - 1, 0)}</div></div>
    </div>
    <div id="c-dca" class="chart sm"></div>
    <div class="legend"><span><i style="background:var(--accent)"></i>Médiane</span><span><i style="background:var(--accent);opacity:.4"></i>10 % – 90 %</span><span><i style="background:var(--muted)"></i>Total versé</span></div>
    <dl class="kv mt">
      <dt>Probabilité de finir sous le total versé</dt><dd class="${pLoss > 0.1 ? "warn" : ""}">${prob(pLoss)}</dd>
      <dt>Net après impôts, scénario médian, sur PEA</dt><dd class="up"><b>${eur(netPEA(p50), 0)}</b>${cfg.ans < 5 ? ' <span class="warn">(retrait avant 5 ans)</span>' : ""}</dd>
      <dt>Net après impôts, scénario médian, sur compte-titres</dt><dd>${eur(netCTO(p50), 0)}</dd>
      <dt>Économie d'impôt grâce au PEA</dt><dd class="up">${eur(netPEA(p50) - netCTO(p50), 0)}</dd>
    </dl>`;

  const chart = makeChart(document.getElementById("c-dca"), { localization: { locale: "fr-FR", priceFormatter: (p) => eur(p, 0) } });
  const start = new Date();
  const t = Array.from({ length: months + 1 }, (_, m) => { const d = new Date(start.getFullYear(), start.getMonth() + m, 1); return d.toISOString().slice(0, 10); });
  const acc = css("--accent");
  line(chart, hexAlpha(acc, 0.4), 1).setData(t.map((time, m) => ({ time, value: pcts[m][2] })));
  line(chart, acc, 2, { lastValueVisible: true }).setData(t.map((time, m) => ({ time, value: pcts[m][1] })));
  line(chart, hexAlpha(acc, 0.4), 1).setData(t.map((time, m) => ({ time, value: pcts[m][0] })));
  line(chart, css("--muted"), 1, { lineStyle: LC.LineStyle.Dashed }).setData(t.map((time, m) => ({ time, value: verse(m) })));
  chart.timeScale().fitContent();
}

// ------------------------------------------------------------------ méthode

function renderMethod() {
  const W = SCAN.parametres;
  app.innerHTML = `<div class="card prose">
    <h1>Méthode</h1>
    <p class="sub">Comment GEORJOTRAD calcule ses recommandations. Horizon visé : quelques semaines à quelques mois.</p>
    <h2>1. Données</h2>
    <p>Cours quotidiens sur 10 ans via Yahoo Finance (gratuit), pour des actions et ETF éligibles au PEA. Le robot tourne sur GitHub Actions : un scan complet chaque soir après la clôture, et une surveillance des positions toutes les 30 minutes pendant la séance.</p>
    <h2>2. Score technique (0 à 100)</h2>
    <ul>
      <li><b>Tendance (25 %)</b> : cours au-dessus des moyennes 50 et 200 jours, MM50 au-dessus de MM200, MM200 en hausse.</li>
      <li><b>Momentum (25 %)</b> : performance sur 12 mois hors dernier mois, sur 6 mois, et MACD.</li>
      <li><b>Force relative (15 %)</b> : performance sur 6 mois comparée au CAC 40 ou à l'Euro Stoxx 50.</li>
      <li><b>Risque (15 %)</b> : volatilité faible et proximité du plus haut annuel.</li>
      <li><b>Timing (20 %)</b> : on préfère un RSI autour de 50 et un cours proche de sa MM50, c'est-à-dire acheter un repli dans une tendance, pas un sommet.</li>
    </ul>
    <p>Quand le CAC 40 est sous sa moyenne 200 jours, tous les scores sont réduits de 15 %. Signaux : ≥ 75 achat fort, ≥ 62 achat, ≥ 45 neutre, ≥ 30 alléger, sinon éviter.</p>
    <h2>3. Plan de trade</h2>
    <p>Le stop est placé sous le plus bas des 20 dernières séances, entre 2 et 3 ATR sous le cours. L'objectif 1 vaut 2 fois le risque (2 R), l'objectif 2 vaut 3,5 R. La quantité est calculée pour ne perdre que ${num(W.risque_par_trade_pct, 1)} % du capital (${eur(W.capital, 0)}) si le stop est touché, avec un maximum de ${W.position_max_pct} % du capital par ligne.</p>
    <h2>4. Monte-Carlo</h2>
    <p>3 000 trajectoires sur ${W.horizon_jours} séances, construites en tirant des blocs de 5 jours dans les rendements réels des 3 dernières années. Cela conserve les krachs et la volatilité réelle. La tendance historique est divisée par deux pour rester prudent. On mesure la probabilité d'atteindre chaque objectif avant le stop.</p>
    <h2>5. Backtest</h2>
    <p>La même règle d'achat (score qui franchit ${W.score_achat_min}, cours au-dessus de la MM200) est rejouée sur 9 ans, avec stop, stop suiveur à 3 ATR, objectif, sortie si le score passe sous 40, et 0,2 % de frais. Le facteur de profit (gains ÷ pertes) indique si la méthode a fonctionné sur cet actif.</p>
    <h2>6. Conviction</h2>
    <p>Note combinée : 55 % du score, jusqu'à 30 points selon la probabilité Monte-Carlo, jusqu'à 15 points selon la fiabilité du backtest. Les alertes d'achat partent au-dessus de ${(W.alertes || W.whatsapp).conviction_alerte_achat}.</p>
    <h2>7. Conseils de vente</h2>
    <ul>
      <li><b>Vendre maintenant</b> : stop ou stop suiveur touché, ou chute brutale dans la journée.</li>
      <li><b>Action recommandée</b> : objectif final atteint, cassure de la MM200, ou score effondré sous 35.</li>
      <li><b>Vigilance</b> : objectif 1 atteint (stop remonté au prix d'achat) ou cours à moins de 2 % du stop.</li>
    </ul>
    <h2>Limites</h2>
    <p>Ce sont des probabilités calculées sur le passé, pas des certitudes. Les données gratuites peuvent avoir du retard ou des erreurs. GEORJOTRAD est une aide à la décision, pas un conseil en investissement : la décision finale t'appartient.</p>
  </div>`;
}

// ------------------------------------------------------------------ routeur

async function route(keepScroll = false) {
  clearCharts();
  const y = window.scrollY;
  const [page, arg] = location.hash.replace(/^#\/?/, "").split("/");
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.route === (page === "actif" ? "scanner" : page || "")));
  if (!keepScroll) window.scrollTo(0, 0);
  try {
    if (page === "scanner") renderScanner();
    else if (page === "actif" && arg) await renderAsset(decodeURIComponent(arg));
    else if (page === "achat-fort") renderStrongBuy();
    else if (page === "portefeuille") renderPortfolio(arg ? decodeURIComponent(arg) : null);
    else if (page === "simulateur") renderSimulators();
    else if (page === "methode") renderMethod();
    else if (page === "resultats") renderResults();
    else if (page === "pea") renderPEA();
    else if (page === "tableau") renderDashboard();
    else isMobile() ? renderHome() : renderDashboard();
    if (keepScroll) window.scrollTo(0, y);
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="card empty">Erreur d'affichage : ${esc(e.message)}</div>`;
  }
}

function setupTheme() {
  const saved = store.get("theme", null);
  if (saved) document.documentElement.dataset.theme = saved;
  document.getElementById("theme").onclick = () => {
    const dark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "light" : "dark";
    store.set("theme", document.documentElement.dataset.theme);
    route();
  };
}

const busy = () => ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)
  || [...document.querySelectorAll(".sell-form")].some((f) => !f.hidden);

function updateMaj() {
  const min = Math.round((Date.now() - new Date(SCAN.maj)) / 60e3);
  const rel = min < 60 ? `il y a ${Math.max(0, min)} min` : min < 1440 ? `il y a ${Math.round(min / 60)} h` : fmtDate(SCAN.maj);
  document.getElementById("maj").textContent = "Analyse " + rel;
  document.getElementById("maj").title = "Dernière analyse : " + fmtDate(SCAN.maj) + " · actualisation automatique";
}

async function refreshData() {
  try {
    const s = await getJSON("data/scan.json");
    const changed = s.maj !== SCAN.maj;
    if (changed) {
      SCAN = s;
      Object.keys(assetCache).forEach((k) => delete assetCache[k]);
    }
    const before = PF && PF.maj;
    await refreshPF();
    updateMaj();
    if ((changed || (PF && PF.maj) !== before) && !busy()) {
      await route(true);
      if (changed) toast("Nouvelles analyses chargées");
    }
  } catch { /* hors ligne : on réessaiera */ }
}

async function init() {
  setupTheme();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => {});
  document.addEventListener("click", (e) => {
    if (e.target.closest("#m-install-x")) { store.set("installVu", true); document.getElementById("m-install")?.remove(); }
    const hb = e.target.closest("#mes-h button");   // carnet de bord : changer d'horizon
    if (hb) {
      document.querySelectorAll("#mes-h button").forEach((b) => b.classList.toggle("on", b === hb));
      document.querySelectorAll(".mes-p").forEach((p) => { p.hidden = p.dataset.h !== hb.dataset.h; });
    }
  });
  const lie = location.hash.startsWith("#/lier/") && lierAppareil(location.hash);
  if (location.hash.startsWith("#/lier/")) history.replaceState(null, "", location.pathname + "#/portefeuille");
  try {
    await deverrouiller();
    [SCAN] = await Promise.all([getJSON("data/scan.json"), refreshPF()]);
  } catch (e) {
    const local = location.protocol === "file:";
    app.innerHTML = `<div class="card empty"><h2>Données introuvables</h2>
      <p>${local ? "Le site ne peut pas lire ses données quand il est ouvert directement comme fichier. Lance <b>lancer-site.bat</b> à la racine du projet." : "Le robot n'a pas encore produit de scan. Lance le workflow « Scan complet » dans l'onglet Actions de GitHub."}</p>
      <p class="muted mono">${esc(e.message)}</p></div>`;
    return;
  }
  updateMaj();
  window.addEventListener("hashchange", () => route());
  matchMedia("(max-width: 640px)").addEventListener("change", () => { if (!busy()) route(true); });
  setInterval(refreshData, 3 * 60e3);
  setInterval(updateMaj, 60e3);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshData(); });
  route();
}

init();
