// =====================================================================
// Application : saisie des ouvertures + tableau de bord directeur
// =====================================================================
import { getStore } from "./store.js";

const TYPES = ["Sans frais", "Agios offerts", "Comptant", "Crédit classique"];
const TYPE_COLORS = { "Sans frais": "#ed1c24", "Agios offerts": "#ffb020", "Comptant": "#2ee59d", "Crédit classique": "#5aa9ff" };
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

const $ = (s) => document.querySelector(s);
const eur = (n, dec = 0) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: dec, maximumFractionDigits: dec });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, "-");
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const monthKey = (iso) => iso.slice(0, 7);
const monthLabel = (key, short = false) => { const [y, m] = key.split("-"); return short ? `${MOIS_COURT[+m - 1]} ${y.slice(2)}` : `${MOIS[+m - 1]} ${y}`; };
const fmtDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short" });

let data = [];
let store = null;
let selectedMonth = monthKey(todayISO());
let recentLimit = 15;
let lastAddedKey = null;
const charts = {};

// ---------- Onglets ----------
function setTab(name) {
  document.querySelectorAll(".nav_tab").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === name));
  document.querySelectorAll(".tab_pane").forEach((p) => p.classList.toggle("is-active", p.id === `tab-${name}`));
  moveIndicator();
  window.dispatchEvent(new CustomEvent("tab:change", { detail: name }));
  if (name === "analyse") renderAnalyse(true);
  history.replaceState(null, "", `#${name}`);
}
function moveIndicator() {
  const a = $(".nav_tab.is-active"), ind = $(".nav_tab-indicator");
  ind.style.width = `${a.offsetWidth}px`;
  ind.style.transform = `translateX(${a.offsetLeft}px)`;
}
document.querySelectorAll(".nav_tab").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
window.addEventListener("resize", moveIndicator);

// ---------- Effet 3D "tilt" + reflet sur les panneaux ----------
document.addEventListener("pointermove", (e) => {
  const el = e.target.closest?.(".glass");
  if (!el) return;
  const r = el.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
  el.style.setProperty("--mx", `${px * 100}%`);
  el.style.setProperty("--my", `${py * 100}%`);
  if (el.classList.contains("tilt") && matchMedia("(hover: hover)").matches) {
    el.style.transform = `perspective(1400px) rotateX(${(0.5 - py) * 5}deg) rotateY(${(px - 0.5) * 6}deg)`;
  }
});
document.addEventListener("pointerout", (e) => {
  const el = e.target.closest?.(".tilt");
  if (el && !el.contains(e.relatedTarget)) el.style.transform = "";
});

// ---------- Compteurs animés ----------
function animateValue(el, to, format) {
  const from = +(el.dataset.v || 0);
  el.dataset.v = to;
  const start = performance.now(), dur = 900;
  const step = (now) => {
    const k = Math.min((now - start) / dur, 1), e = 1 - Math.pow(1 - k, 4);
    el.textContent = format(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- Toast ----------
let toastTimer;
function toast(msg, kind = "success") {
  const t = $("#toast");
  t.textContent = msg; t.className = `toast_component is-visible is-${kind}`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("is-visible"), 3200);
}

// ---------- Confettis ----------
function confetti() {
  const c = $("#confetti"), ctx = c.getContext("2d");
  c.width = innerWidth; c.height = innerHeight;
  const btn = $("#submit-btn").getBoundingClientRect();
  const parts = Array.from({ length: 160 }, () => ({
    x: btn.left + btn.width / 2, y: btn.top, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 18 - 6,
    s: 4 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
    col: ["#ed1c24", "#ffffff", "#ff6a70", "#ffb020"][Math.floor(Math.random() * 4)]
  }));
  let frame = 0;
  (function tick() {
    ctx.clearRect(0, 0, c.width, c.height);
    parts.forEach((p) => {
      p.vy += 0.5; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.col;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
    });
    if (++frame < 140) requestAnimationFrame(tick); else ctx.clearRect(0, 0, c.width, c.height);
  })();
}

// ---------- Formulaire ----------
function resetForm() {
  const vendeur = $("#f-vendeur").value;
  $("#form").reset();
  $("#f-date").value = todayISO();
  $("#f-vendeur").value = vendeur; // le vendeur est souvent le même sur une session
  updateDateBadge();
}
function updateDateBadge() {
  const v = $("#f-date").value || todayISO();
  $("#date-badge").textContent = new Date(v + "T12:00:00").toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
$("#f-date").addEventListener("change", updateDateBadge);

$("#form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nom = $("#f-nom").value.trim().toUpperCase();
  const prenom = $("#f-prenom").value.trim().toUpperCase();
  const entry = {
    date: $("#f-date").value || todayISO(),
    client: `${nom} ${prenom}`.trim(),
    nom, prenom,
    montant: Math.round(parseFloat($("#f-montant").value) * 100) / 100,
    type: document.querySelector('input[name="type"]:checked').value,
    commande: $("#f-commande").value.trim(),
    vendeur: $("#f-vendeur").value.trim().toUpperCase(),
    source: "saisie"
  };
  if (!entry.client || isNaN(entry.montant) || !entry.commande || !entry.vendeur) return toast("Merci de remplir tous les champs", "error");
  const btn = $("#submit-btn");
  btn.disabled = true;
  try {
    lastAddedKey = `${entry.date}|${entry.commande}|${entry.client}`;
    await store.add(entry);
    confetti();
    window.dispatchEvent(new Event("carte:saved"));
    toast(`✓ Carte de ${entry.client} enregistrée`);
    resetForm();
    $("#f-nom").focus();
  } catch (err) {
    console.error(err);
    toast("Erreur d'enregistrement : vérifie la connexion", "error");
  } finally {
    btn.disabled = false;
  }
});

// ---------- Rendu : onglet Ouverture ----------
function pill(type) { return `<span class="pill is-${slug(type)}">${esc(type)}</span>`; }

function renderOuverture() {
  const today = todayISO(), mk = monthKey(today);
  const monthData = data.filter((d) => monthKey(d.date) === mk);
  animateValue($("#today-count"), data.filter((d) => d.date === today).length, (v) => Math.round(v));
  animateValue($("#month-count"), monthData.length, (v) => Math.round(v));
  animateValue($("#month-amount"), monthData.reduce((s, d) => s + d.montant, 0), (v) => eur(v));

  // Liste des vendeurs connus pour l'autocomplétion
  const vendeurs = [...new Set(data.map((d) => d.vendeur).filter(Boolean))].sort();
  $("#vendeurs-list").innerHTML = vendeurs.map((v) => `<option value="${esc(v)}">`).join("");

  const q = $("#search").value.trim().toLowerCase();
  const rows = [...data]
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0))
    .filter((d) => !q || [d.client, d.commande, d.vendeur, d.type].join(" ").toLowerCase().includes(q));
  $("#recent-body").innerHTML = rows.slice(0, recentLimit).map((d, i) => {
    const isNew = `${d.date}|${d.commande}|${d.client}` === lastAddedKey;
    return `<tr class="${isNew ? "row-new" : ""}" style="animation-delay:${Math.min(i * 25, 400)}ms">
      <td class="cell-muted">${fmtDate(d.date)}</td>
      <td class="cell-strong">${esc(d.client)}</td>
      <td class="is-right cell-mono">${eur(d.montant, 2)}</td>
      <td>${pill(d.type)}</td>
      <td class="cell-mono cell-muted">${esc(d.commande)}</td>
      <td>${d.vendeur ? esc(d.vendeur) : '<span class="cell-muted">—</span>'}</td>
      <td class="is-right"><button class="row-delete" data-id="${esc(d.id)}" title="Supprimer">✕</button></td>
    </tr>`;
  }).join("") || `<tr><td colspan="7" class="table_empty">Aucune ouverture trouvée</td></tr>`;
  $("#more-btn").style.display = rows.length > recentLimit ? "" : "none";
  lastAddedKey = null;
}
$("#search").addEventListener("input", renderOuverture);
$("#more-btn").addEventListener("click", () => { recentLimit += 30; renderOuverture(); });
$("#recent-body").addEventListener("click", async (e) => {
  const b = e.target.closest(".row-delete");
  if (!b) return;
  const d = data.find((x) => x.id === b.dataset.id);
  if (!d || !confirm(`Supprimer l'ouverture de ${d.client} (${eur(d.montant, 2)}) ?`)) return;
  try { await store.remove(d.id); toast("Ouverture supprimée"); }
  catch (err) { console.error(err); toast("Suppression impossible", "error"); }
});

// ---------- Calculs d'analyse ----------
function allMonths() {
  if (!data.length) return [monthKey(todayISO())];
  const keys = data.map((d) => monthKey(d.date)).sort();
  const first = keys[0], last = [keys.at(-1), monthKey(todayISO())].sort().at(-1);
  const out = [];
  let [y, m] = first.split("-").map(Number);
  // Génère tous les mois entre le premier et le dernier (y compris les mois vides)
  while (`${y}-${String(m).padStart(2, "0")}` <= last) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}
function statsFor(key) {
  const rows = data.filter((d) => monthKey(d.date) === key);
  const total = rows.reduce((s, d) => s + d.montant, 0);
  const byType = Object.fromEntries(TYPES.map((t) => [t, rows.filter((d) => d.type === t).length]));
  return { key, rows, count: rows.length, total, avg: rows.length ? total / rows.length : 0, byType };
}
function delta(cur, prev) {
  if (!prev) return cur ? { txt: "nouveau", cls: "is-up" } : { txt: "—", cls: "is-flat" };
  const p = ((cur - prev) / prev) * 100;
  if (Math.abs(p) < 0.5) return { txt: "= 0 %", cls: "is-flat" };
  return { txt: `${p > 0 ? "▲ +" : "▼ "}${p.toFixed(1).replace(".", ",")} %`, cls: p > 0 ? "is-up" : "is-down" };
}

// ---------- Rendu : onglet Analyse ----------
Chart.defaults.color = "#9a9aab";
Chart.defaults.font.family = "Sora, sans-serif";
Chart.defaults.borderColor = "rgba(255,255,255,0.06)";
Chart.defaults.plugins.tooltip.backgroundColor = "rgba(20,20,30,0.95)";
Chart.defaults.plugins.tooltip.borderColor = "rgba(237,28,36,0.5)";
Chart.defaults.plugins.tooltip.borderWidth = 1;
Chart.defaults.plugins.tooltip.padding = 12;
Chart.defaults.plugins.tooltip.cornerRadius = 10;

function upsertChart(id, config) {
  if (charts[id]) { charts[id].data = config.data; charts[id].update(); return; }
  charts[id] = new Chart(document.getElementById(id), config);
}

function redGradient(ctx, area) {
  if (!area) return "#ed1c24";
  const g = ctx.createLinearGradient(0, area.bottom, 0, area.top);
  g.addColorStop(0, "rgba(237,28,36,0.15)"); g.addColorStop(1, "rgba(255,60,66,0.95)");
  return g;
}

function renderAnalyse(force = false) {
  if (!force && !$("#tab-analyse").classList.contains("is-active")) return;
  const months = allMonths();
  if (!months.includes(selectedMonth)) selectedMonth = months.at(-1);
  const stats = months.map(statsFor);
  const idx = months.indexOf(selectedMonth);
  const cur = stats[idx], prev = stats[idx - 1];

  // Sélecteur de mois
  $("#month-select").innerHTML = months.map((m) => `<option value="${m}" ${m === selectedMonth ? "selected" : ""}>${monthLabel(m)}</option>`).join("");
  $("#prev-month").disabled = idx <= 0;
  $("#next-month").disabled = idx >= months.length - 1;

  // KPI
  const pctSF = cur.count ? (cur.byType["Sans frais"] / cur.count) * 100 : 0;
  const pctSFPrev = prev && prev.count ? (prev.byType["Sans frais"] / prev.count) * 100 : 0;
  const avgAll = stats.filter((s) => s.count).reduce((a, s) => a + s.count, 0) / Math.max(stats.filter((s) => s.count).length, 1);
  const kpis = [
    { label: "Ouvertures", value: cur.count, fmt: (v) => Math.round(v), d: delta(cur.count, prev?.count), foot: `moy. ${avgAll.toFixed(1).replace(".", ",")} / mois`, spark: stats.map((s) => s.count) },
    { label: "Montant financé", value: cur.total, fmt: (v) => eur(v), d: delta(cur.total, prev?.total), foot: "vs mois précédent", spark: stats.map((s) => s.total) },
    { label: "Panier moyen", value: cur.avg, fmt: (v) => eur(v), d: delta(cur.avg, prev?.avg), foot: "par carte ouverte", spark: stats.map((s) => s.avg) },
    { label: "Part sans frais", value: pctSF, fmt: (v) => `${v.toFixed(0)} %`, d: prev ? { txt: `${pctSF - pctSFPrev >= 0 ? "▲ +" : "▼ "}${(pctSF - pctSFPrev).toFixed(0)} pts`, cls: pctSF >= pctSFPrev ? "is-up" : "is-down" } : { txt: "—", cls: "is-flat" }, foot: "des ouvertures", spark: stats.map((s) => (s.count ? (s.byType["Sans frais"] / s.count) * 100 : 0)) }
  ];
  const grid = $("#kpis");
  if (grid.children.length !== kpis.length) {
    grid.innerHTML = kpis.map((k, i) => `<div class="kpi_card glass tilt"><div class="kpi_label">${k.label}</div><div class="kpi_value" id="kpi-${i}">0</div><div class="kpi_foot"><span class="delta"></span><span class="kpi_foot-text"></span></div><canvas class="kpi_spark"></canvas></div>`).join("");
  }
  kpis.forEach((k, i) => {
    const card = grid.children[i];
    animateValue(card.querySelector(".kpi_value"), k.value, k.fmt);
    const dEl = card.querySelector(".delta"); dEl.textContent = k.d.txt; dEl.className = `delta ${k.d.cls}`;
    card.querySelector(".kpi_foot-text").textContent = k.foot;
    drawSpark(card.querySelector(".kpi_spark"), k.spark, idx);
  });

  // Graphique évolution (barres + ligne)
  upsertChart("chart-evolution", {
    data: {
      labels: months.map((m) => monthLabel(m, true)),
      datasets: [
        { type: "bar", label: "Ouvertures", data: stats.map((s) => s.count), yAxisID: "y", borderRadius: 8, maxBarThickness: 46,
          backgroundColor: (c) => (c.dataIndex === idx ? redGradient(c.chart.ctx, c.chart.chartArea) : "rgba(237,28,36,0.35)") },
        { type: "line", label: "Montant financé", data: stats.map((s) => Math.round(s.total)), yAxisID: "y1", borderColor: "#fff", borderWidth: 2.5, tension: 0.4,
          pointBackgroundColor: "#07070c", pointBorderColor: "#fff", pointBorderWidth: 2, pointRadius: 5, pointHoverRadius: 8, fill: false }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      animation: { duration: 1200, easing: "easeOutQuart" },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => c.datasetIndex ? ` ${eur(c.raw)}` : ` ${c.raw} ouvertures` } } },
      scales: {
        y: { beginAtZero: true, grid: { color: "rgba(255,255,255,0.05)" }, ticks: { precision: 0 } },
        y1: { beginAtZero: true, position: "right", grid: { display: false }, ticks: { callback: (v) => `${(v / 1000).toLocaleString("fr-FR")} k€` } },
        x: { grid: { display: false } }
      },
      onClick: (_, els) => { if (els[0]) { selectedMonth = months[els[0].index]; renderAnalyse(true); } }
    }
  });

  // Donut mix financement
  $("#mix-label").textContent = `· ${monthLabel(selectedMonth)}`;
  $("#donut-center").innerHTML = `<strong>${cur.count}</strong><span>cartes</span>`;
  upsertChart("chart-mix", {
    type: "doughnut",
    data: { labels: TYPES, datasets: [{ data: TYPES.map((t) => cur.byType[t]), backgroundColor: TYPES.map((t) => TYPE_COLORS[t]), borderColor: "#0d0d14", borderWidth: 4, hoverOffset: 14 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: "72%",
      animation: { animateRotate: true, duration: 1300 },
      plugins: { legend: { position: "bottom", labels: { usePointStyle: true, pointStyle: "rectRounded", padding: 14 } },
        tooltip: { callbacks: { label: (c) => ` ${c.raw} (${cur.count ? Math.round((c.raw / cur.count) * 100) : 0} %)` } } }
    }
  });

  // Panier moyen
  upsertChart("chart-panier", {
    type: "line",
    data: { labels: months.map((m) => monthLabel(m, true)), datasets: [{ data: stats.map((s) => Math.round(s.avg)), borderColor: "#ed1c24", borderWidth: 3, tension: 0.4, fill: true,
      backgroundColor: (c) => { const a = c.chart.chartArea; if (!a) return "transparent"; const g = c.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom); g.addColorStop(0, "rgba(237,28,36,0.45)"); g.addColorStop(1, "rgba(237,28,36,0)"); return g; },
      pointRadius: (c) => (c.dataIndex === idx ? 7 : 3), pointBackgroundColor: "#fff" }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${eur(c.raw)}` } } },
      scales: { y: { beginAtZero: true, ticks: { callback: (v) => `${v} €` } }, x: { grid: { display: false } } } }
  });

  // Jours de la semaine (mois sélectionné)
  $("#jours-label").textContent = `· ${monthLabel(selectedMonth)}`;
  const jours = Array(7).fill(0);
  cur.rows.forEach((d) => { jours[(new Date(d.date + "T12:00:00").getDay() + 6) % 7]++; });
  const maxJ = Math.max(...jours);
  upsertChart("chart-jours", {
    type: "bar",
    data: { labels: JOURS, datasets: [{ data: jours, borderRadius: 10, backgroundColor: jours.map((v) => (v === maxJ && v ? "#ed1c24" : "rgba(255,255,255,0.14)")) }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } } }
  });

  // Classement vendeurs
  $("#vendeurs-label").textContent = `· ${monthLabel(selectedMonth)}`;
  const byV = {};
  cur.rows.forEach((d) => { const v = d.vendeur || ""; if (!v) return; (byV[v] ||= { n: 0, t: 0 }); byV[v].n++; byV[v].t += d.montant; });
  const vList = Object.entries(byV).sort((a, b) => b[1].n - a[1].n || b[1].t - a[1].t);
  const nonRens = cur.rows.filter((d) => !d.vendeur).length;
  const maxV = vList[0]?.[1].n || 1;
  $("#vendeurs").innerHTML = vList.length
    ? vList.slice(0, 8).map(([v, s], i) => `<div class="vendeur_row"><div class="vendeur_rank">${i + 1}</div>
        <div><div class="vendeur_name">${esc(v)}</div><div class="vendeur_bar"><span style="width:${(s.n / maxV) * 100}%;animation-delay:${i * 80}ms"></span></div></div>
        <div class="vendeur_stats"><strong>${s.n}</strong> carte${s.n > 1 ? "s" : ""}<small>${eur(s.t)}</small></div></div>`).join("")
      + (nonRens ? `<div class="vendeurs_empty">+ ${nonRens} ouverture${nonRens > 1 ? "s" : ""} sans vendeur renseigné</div>` : "")
    : `<div class="vendeurs_empty">Aucun vendeur renseigné sur ce mois.<br>Les données importées de l'Excel n'ont pas de vendeur : le classement se remplira avec les nouvelles saisies.</div>`;

  // Tableau d'évolution (du plus récent au plus ancien)
  $("#evolution-body").innerHTML = stats.map((s, i) => {
    const p = stats[i - 1], dc = delta(s.count, p?.count), dt = delta(s.total, p?.total);
    const pct = (t) => (s.count ? `${s.byType[t]} <span class="cell-muted">(${Math.round((s.byType[t] / s.count) * 100)}%)</span>` : "—");
    return `<tr data-month="${s.key}" class="${s.key === selectedMonth ? "is-selected" : ""}">
      <td class="cell-strong" style="text-transform:capitalize">${monthLabel(s.key)}</td>
      <td class="is-right cell-mono">${s.count}</td><td class="is-right"><span class="delta ${dc.cls}">${dc.txt}</span></td>
      <td class="is-right cell-mono">${eur(s.total)}</td><td class="is-right"><span class="delta ${dt.cls}">${dt.txt}</span></td>
      <td class="is-right cell-mono">${eur(s.avg)}</td>
      ${TYPES.map((t) => `<td class="is-right">${pct(t)}</td>`).join("")}
    </tr>`;
  }).reverse().join("");

  // Détail du mois
  $("#detail-label").textContent = monthLabel(selectedMonth);
  $("#detail-body").innerHTML = [...cur.rows].sort((a, b) => b.date.localeCompare(a.date)).map((d) => `<tr>
      <td class="cell-muted">${fmtDate(d.date)}</td><td class="cell-strong">${esc(d.client)}</td>
      <td class="is-right cell-mono">${eur(d.montant, 2)}</td><td>${pill(d.type)}</td>
      <td class="cell-mono cell-muted">${esc(d.commande)}</td><td>${d.vendeur ? esc(d.vendeur) : '<span class="cell-muted">—</span>'}</td></tr>`).join("")
    || `<tr><td colspan="6" class="table_empty">Aucune ouverture sur ce mois</td></tr>`;
}

// Mini-courbe d'historique dans chaque KPI
function drawSpark(cv, values, hi) {
  const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);
  const max = Math.max(...values, 1), n = values.length;
  const pts = values.map((v, i) => [n > 1 ? (i / (n - 1)) * w : w / 2, h - 4 - (v / max) * (h - 10)]);
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(237,28,36,0.4)"); g.addColorStop(1, "rgba(237,28,36,0)");
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = "#ed1c24"; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fillStyle = g; ctx.fill();
  if (pts[hi]) { ctx.beginPath(); ctx.arc(pts[hi][0], pts[hi][1], 4, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); }
}

$("#month-select").addEventListener("change", (e) => { selectedMonth = e.target.value; renderAnalyse(true); });
$("#prev-month").addEventListener("click", () => { const m = allMonths(); const i = m.indexOf(selectedMonth); if (i > 0) { selectedMonth = m[i - 1]; renderAnalyse(true); } });
$("#next-month").addEventListener("click", () => { const m = allMonths(); const i = m.indexOf(selectedMonth); if (i < m.length - 1) { selectedMonth = m[i + 1]; renderAnalyse(true); } });
$("#evolution-body").addEventListener("click", (e) => { const tr = e.target.closest("tr[data-month]"); if (tr) { selectedMonth = tr.dataset.month; renderAnalyse(true); window.scrollTo({ top: 0, behavior: "smooth" }); } });

// ---------- Démarrage ----------
async function start() {
  $("#f-date").value = todayISO();
  updateDateBadge();
  $("#today-label").textContent = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("#today-label").style.textTransform = "capitalize";

  store = await getStore();
  const st = $("#status");
  st.classList.toggle("is-online", store.mode === "firebase");
  st.querySelector(".nav_status-text").textContent = store.mode === "firebase" ? "Synchronisé · Firebase" : "Mode local (Firebase non configuré)";

  await store.init((rows) => {
    data = rows
      .filter((r) => r && r.date)
      .map((r) => ({ ...r, montant: Number(r.montant) || 0 }));
    renderOuverture();
    renderAnalyse();
  });

  setTab(location.hash === "#analyse" ? "analyse" : "ouverture");
  setTimeout(() => $("#intro").classList.add("is-hidden"), 600);
}
start();
