/* Kronoterm - scheda orari (acqua calda sanitaria e riscaldamento a pavimento).
 * Fornita dall'integrazione: non serve aggiungere nessuna risorsa a mano.
 *
 *   type: custom:kronoterm-schedule-card
 *   circuit: floor            # floor | dhw
 *   entity: sensor.pompa_di_calore_kronoterm_orario_riscaldamento_pavimento
 *   title: Orari riscaldamento   # facoltativo
 *   status_entity: sensor.xxx    # facoltativo: di solito viene trovato da solo
 */

const CARD_VERSION = "1.28.2";

const MODES = {
  comfort: { label: "Comfort", color: "#b45309" },
  normal: { label: "Normal", color: "#2563eb" },
  eco: { label: "Eco", color: "#15803d" },
  off: { label: "Pausa", color: "#4b5563" },
};
const DAYS = [
  ["monday", "Lun", "lunedì"], ["tuesday", "Mar", "martedì"], ["wednesday", "Mer", "mercoledì"], ["thursday", "Gio", "giovedì"],
  ["friday", "Ven", "venerdì"], ["saturday", "Sab", "sabato"], ["sunday", "Dom", "domenica"],
];
const MAX_SLOTS = 3;
/* Modalità del circuito sulla pompa: Spento / Automatico / Acceso (diversa dal livello della fascia). */
const CIRCUIT_MODES = [["off", "OFF"], ["auto", "AUTO"], ["on", "ON"]];
function circuitMode(preset) {
  const p = String(preset || "").toLowerCase();
  return p === "off" || p === "on" || p === "auto" ? p : null;
}

const MODE_ORDER = ["comfort", "normal", "eco"];

/* ---------- logica pura (testata con node --test) ---------- */

function toMin(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + (m || 0);
}

function fmt(min) {
  return String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0");
}

function segments(intervals) {
  const sorted = [...(intervals || [])]
    .map((i) => ({ start: toMin(i.start), end: toMin(i.end), mode: i.mode }))
    .sort((a, b) => a.start - b.start);
  const out = [];
  let t = 0;
  for (const s of sorted) {
    if (s.start > t) out.push({ start: t, end: s.start, mode: "off" });
    out.push(s);
    t = s.end;
  }
  if (t < 1440) out.push({ start: t, end: 1440, mode: "off" });
  return out;
}

function daysPreset(name) {
  const keys = DAYS.map(([k]) => k);
  if (name === "weekdays") return keys.slice(0, 5);
  if (name === "weekend") return keys.slice(5);
  if (name === "all") return keys;
  return [];
}

function validateSlots(slots) {
  if (slots.length > MAX_SLOTS) return `Puoi impostare al massimo ${MAX_SLOTS} fasce.`;
  const list = slots.map((s) => ({ start: toMin(s.start), end: toMin(s.end) }));
  for (const s of list) {
    if (!(s.end > s.start)) return "In ogni fascia l'ora finale deve essere dopo quella iniziale.";
  }
  list.sort((a, b) => a.start - b.start);
  for (let i = 1; i < list.length; i++) {
    if (list[i].start < list[i - 1].end) return "Le fasce non possono sovrapporsi.";
  }
  return null;
}

function levelTemps(normal, comfortOffset, ecoOffset) {
  const ok = (v) => typeof v === "number" && Number.isFinite(v);
  if (!ok(normal)) return { comfort: null, normal: null, eco: null };
  const r = (v) => Math.round(v * 100) / 100;
  return {
    comfort: ok(comfortOffset) ? r(normal + comfortOffset) : null,
    normal,
    eco: ok(ecoOffset) ? r(normal + ecoOffset) : null,
  };
}

function fmtTemp(v) {
  if (v === null || v === undefined || !Number.isFinite(v)) return "";
  const t = Math.round(v * 10) / 10;
  return String(t).replace(".", ",") + " °C";
}

function describeDay(intervals) {
  if (!intervals || !intervals.length) return "spento tutto il giorno";
  return intervals.map((f) => `${MODES[f.mode].label} ${f.start}–${f.end}`).join(", ");
}

function preview(days, slots) {
  const names = DAYS.filter(([k]) => days.includes(k)).map(([, n]) => n).join(", ");
  if (!slots.length) return `${names}: tutto il giorno spento`;
  const parts = slots.map((s) => `${MODES[s.mode].label} ${s.start}–${s.end}`).join(" · ");
  return `${names}: ${parts} · resto spento`;
}


/* Cosa succede a QUESTO circuito, dato che la pompa fa una funzione alla volta. */
function circuitStatus(circuit, fn) {
  if (fn === "standby") return { active: false, title: "In attesa: nessuna richiesta in questo momento", note: "" };
  if (circuit === "floor") {
    if (fn === "heating") return { active: true, title: "Sta riscaldando il pavimento", note: "" };
    if (fn === "dhw" || fn === "thermal_disinfection") return { active: false, title: "Il pavimento non sta scaldando", note: "In questo momento la pompa lavora per l'acqua sanitaria." };
    if (fn === "cooling") return { active: false, title: "Il pavimento non sta scaldando", note: "In questo momento la pompa sta raffrescando." };
  } else {
    if (fn === "dhw") return { active: true, title: "Sta scaldando l'acqua sanitaria", note: "" };
    if (fn === "thermal_disinfection") return { active: true, title: "Disinfezione termica dell'acqua in corso", note: "" };
    if (fn === "heating") return { active: false, title: "L'acqua sanitaria non sta scaldando", note: "In questo momento la pompa lavora per il riscaldamento a pavimento." };
    if (fn === "cooling") return { active: false, title: "L'acqua sanitaria non sta scaldando", note: "In questo momento la pompa sta raffrescando." };
  }
  return { active: false, title: "Questo circuito non sta lavorando", note: "" };
}

/* ---------- elementi grafici ---------- */

const ICONS = {
  comfort: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>',
  normal: '<span class="n" aria-hidden="true">N</span>',
  eco: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19C5 10 11 5 20 5c0 9-5 15-14 15"/><path d="M5 19l8-8"/></svg>',
  off: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 3v9"/><path d="M6.5 6.5a8 8 0 1 0 11 0"/></svg>',
  edit: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
};

const ACTIVE = "#ea580c";
const IDLE = "#9ca3af";

/* Icona animata: si muove solo quando il circuito sta lavorando. */
function circuitIcon(circuit, active, label) {
  const heat = active ? ACTIVE : IDLE;
  const waves = [0, 1, 2].map((i) => `<path class="rise${active ? " on" : ""}" style="animation-delay:${i * 0.45}s" d="M${14 + i * 10} 21c-3-3 3-5 0-8s3-5 0-8" fill="none" stroke="${heat}" stroke-width="2.4" stroke-linecap="round"/>`).join("");
  const body = circuit === "dhw"
    ? `${waves.replace(/M(\d+) 21/g, (m, x) => `M${x} 17`)}<path d="M24 22c-6 7-9 10-9 14a9 9 0 0 0 18 0c0-4-3-7-9-14z" transform="translate(0,-2) scale(1)" fill="${active ? "#2563eb" : IDLE}" opacity="${active ? 1 : 0.9}"/>`
    : `${waves.replace(/M(\d+) 21/g, (m, x) => `M${x} 26`)}<rect x="3" y="29" width="42" height="14" rx="3" fill="${active ? "#e5e7eb" : "#f3f4f6"}" stroke="${active ? "#6b7280" : IDLE}" stroke-width="2"/><path d="M8 33h32c3 0 3 4 0 4H12c-3 0-3 4 0 4h26" fill="none" stroke="${heat}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg class="cicon" viewBox="0 0 48 48" width="40" height="40" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>${body}</svg>`;
}

const STYLE = `
:host{display:block}
ha-card{--kp:16px;padding:var(--kp);display:flex;flex-direction:column;gap:12px;font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
*{box-sizing:border-box}
.pill{display:inline-flex;align-items:center;gap:6px;color:#fff;border-radius:999px;padding:4px 10px;font-size:13px;font-weight:700;line-height:1.2}
.pill.big{padding:6px 12px;font-size:14px}
.pill .n{display:inline-flex;width:14px;height:14px;border-radius:3px;background:#fff;color:#2563eb;font:800 10px/14px system-ui;justify-content:center}
@keyframes rise{0%{transform:translateY(5px);opacity:0}30%{opacity:1}100%{transform:translateY(-6px);opacity:0}}
.rise.on{animation:rise 1.8s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.rise.on{animation:none;opacity:1}}
.status{border:1px solid var(--divider-color,#e5e7eb);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
.status small{font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--secondary-text-color)}
.status b{font-size:16px}
.status span{font-size:13px;color:var(--primary-text-color)}
.status span.fn{font-size:12px;color:var(--secondary-text-color)}
.legend{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:8px 6px;border-radius:12px;background:var(--secondary-background-color,#f3f4f6)}
.legend>span{display:flex;align-items:center;justify-content:center;gap:5px;font-size:12px;font-weight:600;color:var(--primary-text-color);min-width:0}
.lt{display:flex;flex-direction:column;line-height:1.15;min-width:0}
.lt small{font-size:11px;font-weight:600;color:var(--secondary-text-color)}
.legend i{flex:none;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:7px;color:#fff;font-style:normal}
.legend i .n{display:inline-flex;width:14px;height:14px;border-radius:3px;background:#fff;color:#2563eb;font:800 10px/14px system-ui;justify-content:center}
@keyframes blink{0%,100%{opacity:1;box-shadow:0 0 0 0 rgba(37,99,235,.0)}50%{opacity:.35;box-shadow:0 0 0 4px rgba(37,99,235,.25)}}
.legend .cur i{box-shadow:0 0 0 3px rgba(37,99,235,.28)}
.legend .cur.work i{animation:blink 1.4s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.legend .cur.work i{animation:none;outline:2px solid var(--primary-text-color);outline-offset:2px}}
.week{display:flex;flex-direction:column;gap:3px}
.axisrow,.wrow{display:grid;grid-template-columns:48px 1fr;gap:8px;align-items:center}
.axis{position:relative;height:14px;font-size:11px;color:var(--secondary-text-color)}
.axis span{position:absolute;transform:translateX(-50%)}
.axis span:first-child{transform:none}
.axis span:last-child{transform:translateX(-100%)}
.wrow{border-radius:10px;padding:6px 8px;margin:0 -8px}
.wrow.today{background:color-mix(in srgb,var(--primary-color,#2563eb) 14%,transparent)}
.day{font-size:14px;font-weight:700;color:var(--primary-text-color)}
.day em{display:block;font-size:10px;font-style:normal;font-weight:700;text-transform:uppercase;color:var(--primary-color,#1d4ed8)}
.wbar{position:relative;height:16px}
.wbar .track{position:absolute;inset:0;display:flex;border-radius:8px;overflow:hidden;background:#d1d5db}
.wbar .now{position:absolute;top:-3px;bottom:-3px;width:3px;margin-left:-1px;background:var(--primary-text-color);border-radius:2px}
button.main{align-self:center;border:1px solid var(--divider-color,#d1d5db);border-radius:999px;padding:6px 16px;min-height:36px;background:transparent;color:var(--primary-color,#2563eb);font-size:14px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer}
button.main svg{width:16px;height:16px}
.warn{font-size:13px;color:var(--secondary-text-color);padding:8px 0}
.overlay{position:fixed;inset:0;z-index:20;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:12px}
.dlg{background:var(--card-background-color,#fff);color:var(--primary-text-color);border-radius:18px;max-width:460px;width:100%;max-height:92vh;overflow:auto;padding:20px;display:flex;flex-direction:column;gap:12px}
.dlg h3{margin:0;font-size:19px}
.dlg p{margin:0;font-size:14px;line-height:1.4;color:var(--secondary-text-color)}
.step{display:flex;gap:10px;align-items:center;font-size:15px;font-weight:700}
.step span{display:inline-flex;width:26px;height:26px;border-radius:50%;background:var(--primary-color,#2563eb);color:#fff;align-items:center;justify-content:center;font-size:14px;flex:none}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chips.presets{gap:16px;margin-top:-4px}
.chip{min-height:40px;min-width:48px;border-radius:999px;border:1px solid #9ca3af;background:transparent;color:var(--primary-text-color);font-weight:700;font-size:14px;cursor:pointer}
.chip[aria-pressed=true]{background:var(--primary-color,#2563eb);border-color:var(--primary-color,#2563eb);color:#fff}
.fascia{background:var(--secondary-background-color,#f3f4f6);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px}
.times{display:flex;gap:10px}
.times label{flex:1;display:flex;flex-direction:column;gap:3px;font-size:13px;font-weight:600}
.times input{min-height:40px;border:1px solid #9ca3af;border-radius:10px;padding:6px 8px;font-size:15px;background:var(--card-background-color,#fff);color:var(--primary-text-color)}
.seg{display:flex;border:1px solid #9ca3af;border-radius:10px;overflow:hidden}
.seg button{flex:1;min-height:40px;border:0;background:transparent;color:var(--primary-text-color);font-weight:700;font-size:13px;cursor:pointer}
.seg button[aria-pressed=true]{color:#fff}
.link{background:none;border:0;color:var(--primary-color,#2563eb);font-weight:700;font-size:14px;cursor:pointer;text-align:left;padding:6px 0;min-height:36px}
.prev{font-size:13px;border-radius:10px;padding:10px 12px;background:color-mix(in srgb,var(--primary-color,#2563eb) 10%,transparent)}
.err{font-size:13px;font-weight:600;color:var(--error-color,#b91c1c)}
.actions{display:flex;gap:10px}
.actions button{flex:1;min-height:44px;border-radius:12px;font-size:15px;font-weight:700;cursor:pointer;border:1px solid #9ca3af;background:transparent;color:var(--primary-text-color)}
.actions button.go{border:0;background:var(--primary-color,#2563eb);color:#fff}
button:disabled{opacity:.6;cursor:default}
`;

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function pill(mode, text, big) {
  return `<span class="pill${big ? " big" : ""}" style="background:${MODES[mode].color}">${ICONS[mode]}${esc(text)}</span>`;
}

/* ---------- testata comune a tutte le schede ---------- */

/* Icona a sinistra, titolo centrato sull'intera scheda (la terza colonna, vuota, è larga come l'icona), sotto i valori in colonne uguali.
   --kp è il bordo interno della scheda: la testata lo annulla, così i filetti arrivano da un lato all'altro. */
const HEAD_STYLE = `
.kh{--fg:var(--ink,var(--primary-text-color,#1f2937));--mut:var(--sub,var(--secondary-text-color,#5b6470));--hair:color-mix(in srgb,var(--fg) 16%,transparent);--acc:var(--mut);margin:calc(16px - var(--kp,10px)) calc(var(--kp,10px)*-1) 6px;border-bottom:1px solid var(--hair);color:var(--fg);text-align:center}
.kh.floor{--acc:#f97316}.kh.dhw{--acc:#3b82f6}.kh.on{--acc:var(--ok)}
.kt{display:grid;grid-template-columns:38px minmax(0,1fr) 38px;gap:10px;align-items:center;padding:0 16px 16px}
.ki{width:38px;height:38px;display:flex;align-items:center;justify-content:center;border-radius:11px;border:1px solid color-mix(in srgb,var(--acc) 32%,transparent);background:color-mix(in srgb,var(--acc) 11%,transparent);color:var(--acc)}
.ki svg{width:26px;height:26px}
.kn h2{margin:0;font-size:17px;font-weight:600;line-height:1.25;color:var(--fg);text-align:center;text-wrap:balance;overflow-wrap:anywhere}
.kn small{display:block;margin-top:3px;font-size:13px;line-height:1.3;color:var(--mut);text-wrap:balance}
.kv{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);padding:14px 0;border-top:1px solid var(--hair)}
.kv>div{display:flex;flex-direction:column;gap:6px;min-width:0;padding:2px 6px}
.kv>div+div{border-left:1px solid var(--hair)}
.kv small{flex:1;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;line-height:1.25;letter-spacing:.06em;text-transform:uppercase;color:var(--mut)}
.kv b{font-size:32px;font-weight:300;line-height:1;white-space:nowrap}
.kv u{margin-left:3px;font-size:15px;font-weight:400;text-decoration:none;color:var(--mut)}
.k3 b{font-size:27px}
.k3 u{font-size:13px}
`;

/* o: icon, title, lines (righe sotto il titolo), acc (colore del riquadro: floor, dhw, on), stats = [etichetta, valore, unità].
   Un valore null diventa "–": la colonna resta al suo posto. */
function cardHead(o) {
  const lines = (o.lines || []).filter(Boolean).map((x) => `<small>${esc(x)}</small>`).join("");
  const cols = (o.stats || []).filter((x) => x && x.length > 1);
  /* Se una colonna ha la nota, le altre tengono la riga vuota: i valori restano alla stessa altezza. */
  const noted = cols.some((x) => x[3]);
  const stats = cols.map(([label, v, unit, note]) => {
    const text = v === null ? "–" : typeof v === "number" ? String(Number(v.toFixed(1))).replace(".", ",") : v;
    return `<div><small>${esc(label)}</small><b>${esc(text)}${v !== null && unit ? `<u>${esc(unit)}</u>` : ""}</b>${noted ? `<span${note ? "" : ' aria-hidden="true"'} style="display:block;font-size:10px;line-height:1.3;opacity:.65;margin-top:2px">${note ? esc(note) : "&nbsp;"}</span>` : ""}</div>`;
  });
  return `<div class="kh${o.acc ? ` ${o.acc}` : ""}"><div class="kt"><span class="ki">${o.icon}</span><div class="kn"><h2>${esc(o.title)}</h2>${lines}</div></div>${stats.length ? `<div class="kv k${stats.length}">${stats.join("")}</div>` : ""}</div>`;
}

/* ---------- richiesta di conferma sopra la scheda ---------- */

/* Non si usano le finestre del browser: l'app di Home Assistant e alcuni browser non le mostrano, e il comando partirebbe subito. */
const ASK_STYLE = `
:host{position:relative}
.ask{position:absolute;inset:0;z-index:5;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-radius:var(--ha-card-border-radius,12px);background:rgba(8,10,13,.58);outline:none;font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
.askp{box-sizing:border-box;width:100%;max-width:340px;margin:12px;padding:16px;border:1px solid #2b3139;border-radius:12px;background:#1b1f25;color:#fff;text-align:center;box-shadow:0 8px 28px rgba(0,0,0,.5)}
.askp h3{margin:0;font-size:17px;font-weight:600;line-height:1.25;text-wrap:balance;overflow-wrap:anywhere}
.askp p{margin:8px 0 14px;font-size:13px;line-height:1.4;color:#a7afbb;text-wrap:balance}
.askb{display:flex;gap:8px}
.askb button{flex:1 1 0;min-width:0;min-height:44px;padding:0 8px;border:1px solid #2b3139;border-radius:9px;background:#14171c;color:#d1d5db;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
.askb .yes{--mc:var(--kronoterm-mode-off,#e5484d);border-color:var(--mc);background:color-mix(in srgb,var(--mc) 88%,#000);color:#fff;font-weight:700}
.askb button:focus-visible{outline:2px solid #fff;outline-offset:2px}
@media (prefers-reduced-motion:no-preference){.ask{animation:askin .18s ease-out}@keyframes askin{from{opacity:0}}}
`;

let _ask = null; // la richiesta aperta: una sola alla volta

/* Chiude come "Annulla" la richiesta di questa scheda; con onlyStale soltanto se nel frattempo non ha più senso. */
function cancelConfirm(card, onlyStale) {
  if (_ask && _ask.card === card && !(onlyStale && _ask.valid())) _ask.close(false);
}

/* Pannello di conferma sopra la scheda; la promessa vale true solo dopo il pulsante di conferma.
   Sta accanto a ha-card, non dentro: gli aggiornamenti di Home Assistant ridisegnano ha-card e non lo toccano.
   trigger: selettore del pulsante premuto (viene ricreato a ogni aggiornamento). valid: false quando la richiesta non ha più senso. */
function askConfirm(card, { title, text, confirmLabel, trigger, valid }) {
  if (_ask) _ask.close(false);
  return new Promise((resolve) => {
    const root = card.shadowRoot;
    const ha = card._card;
    const el = document.createElement("div");
    el.className = "ask";
    el.tabIndex = -1;
    el.innerHTML = `<style>${ASK_STYLE}</style><div class="askp" role="alertdialog" aria-modal="true" aria-labelledby="ask-t" aria-describedby="ask-d"><h3 id="ask-t">${esc(title)}</h3><p id="ask-d">${esc(text)}</p><div class="askb"><button type="button" class="no">Annulla</button><button type="button" class="yes">${esc(confirmLabel)}</button></div></div>`;
    const panel = el.querySelector(".askp");
    const no = el.querySelector(".no");
    const yes = el.querySelector(".yes");
    /* Il velo copre tutta la scheda; il riquadro sta al centro della parte che si vede sullo schermo, sotto la barra di Home Assistant.
       Una scheda più bassa del riquadro si allunga finché è aperto. */
    const place = () => {
      const need = panel.offsetHeight + 24;
      ha.style.minHeight = `${need}px`;
      const r = el.getBoundingClientRect();
      const bar = parseFloat(getComputedStyle(card).getPropertyValue("--header-height")) || 0;
      const free = Math.max(0, r.height - need);
      const top = Math.min(free, Math.max(0, bar - r.top));
      const bottom = Math.min(free - top, Math.max(0, r.bottom - window.innerHeight));
      el.style.paddingTop = `${top}px`;
      el.style.paddingBottom = `${bottom}px`;
    };
    /* Un doppio tocco sul pulsante della scheda non deve arrivare a "Spegni" né chiudere il pannello appena aperto. */
    let armed = false;
    const timer = setTimeout(() => { armed = true; }, 350);
    const close = (ok) => {
      if (!_ask || _ask.close !== close) return;
      _ask = null;
      clearTimeout(timer);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      el.remove();
      ha.inert = false;
      ha.style.minHeight = "";
      const back = root.querySelector(trigger);
      if (back) back.focus();
      resolve(ok);
    };
    _ask = { card, valid, close };
    no.addEventListener("click", () => close(false));
    yes.addEventListener("click", () => { if (armed) close(true); });
    el.addEventListener("click", (e) => { if (armed && e.target === el) close(false); });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(false); }
      else if (e.key === "Tab") { e.preventDefault(); (root.activeElement === no ? yes : no).focus(); }
    });
    root.append(el);
    ha.inert = true;
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    no.focus();
  });
}

/* ---------- la scheda ---------- */

const BaseElement = typeof HTMLElement !== "undefined" ? HTMLElement : class {};

class KronotermScheduleCard extends BaseElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._dialog = null;
  }

  static getStubConfig() {
    return { circuit: "floor" };
  }

  setConfig(config) {
    if (!config) throw new Error("Configurazione mancante.");
    if (!["floor", "dhw"].includes(config.circuit)) throw new Error("'circuit' deve essere floor oppure dhw.");
    this._config = config;
    this._build();
  }

  getCardSize() { return 9; }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._renderMain();
  }

  _build() {
    this.shadowRoot.innerHTML = `<style>${STYLE}${HEAD_STYLE}</style><ha-card></ha-card><div class="dlgroot"></div>`;
    this._card = this.shadowRoot.querySelector("ha-card");
    this._dlgRoot = this.shadowRoot.querySelector(".dlgroot");
    this._card.addEventListener("click", (e) => {
      const b = e.target.closest("button.main");
      if (b) { this._opener = b; this._focused = false; this._openDialog(); return; }
    });
    if (this._hass) this._renderMain();
  }

  _climate() {
    const c = this._config;
    return this._find("climate", c.circuit === "dhw" ? "dhw_temperature" : "loop_1_temperature", c.normal_entity);
  }

  /* Sensore dell'orario: quello indicato in 'entity', altrimenti lo trovo da solo. */
  _scheduleId() {
    const c = this._config;
    if (c.entity) return c.entity;
    const h = this._hass;
    if (!h || !h.entities) return null;
    const key = c.circuit === "dhw" ? "schedule_dhw" : "schedule_floor";
    return Object.keys(h.entities).find((k) => k.startsWith("sensor.") && h.entities[k].platform === "kronoterm" && h.entities[k].translation_key === key) || null;
  }

  _title() {
    return this._config.title || (this._config.circuit === "dhw" ? "Orari acqua calda sanitaria" : "Orari riscaldamento a pavimento");
  }

  _statusEntity() {
    const h = this._hass;
    let id = this._config.status_entity;
    if (!id && h.entities) {
      id = Object.keys(h.entities).find((k) => {
        const e = h.entities[k];
        return e.platform === "kronoterm" && e.translation_key === "working_function";
      });
    }
    const st = id && h.states[id];
    if (!st || st.state === "unavailable" || st.state === "unknown") return null;
    return st;
  }

  _find(domain, key, override) {
    const h = this._hass;
    if (override) return h.states[override] || null;
    if (!h.entities) return null;
    const id = Object.keys(h.entities).find((k) => k.startsWith(domain + ".") && h.entities[k].platform === "kronoterm" && h.entities[k].translation_key === key);
    return id ? h.states[id] || null : null;
  }

  /* Prima entità con un valore tra più nomi possibili (cloud e Modbus li chiamano in modo diverso); se nessuna ha un valore, la prima che esiste. */
  _findAny(domain, keys) {
    const found = (Array.isArray(keys) ? keys : [keys]).map((key) => this._find(domain, key)).filter(Boolean);
    return found.find((st) => st.state !== "unavailable" && st.state !== "unknown") || found[0] || null;
  }

  _num(st) {
    if (!st) return null;
    const v = parseFloat(st.state);
    return Number.isFinite(v) ? v : null;
  }

  /* Temperature reali dei livelli: Normal = valore impostato, Comfort/Eco = Normal + offset. */
  _temps() {
    const c = this._config;
    const dhw = c.circuit === "dhw";
    const prefix = dhw ? "dhw" : "loop_1";
    const climate = this._find("climate", dhw ? "dhw_temperature" : "loop_1_temperature", c.normal_entity);
    let normal = climate && climate.attributes ? Number(climate.attributes.temperature) : NaN;
    if (!Number.isFinite(normal)) normal = this._num(this._find("sensor", dhw ? "dhw_setpoint" : "loop_1_room_setpoint", c.normal_entity));
    const off = (kind, override) => this._num(this._find("number", `${prefix}_${kind}_offset`, override)) ?? this._num(this._find("sensor", `${prefix}_${kind}_offset`, override));
    const levels = levelTemps(Number.isFinite(normal) ? normal : null, off("comfort", c.comfort_offset_entity), off("eco", c.eco_offset_entity));
    let actual = climate && climate.attributes ? Number(climate.attributes.current_temperature) : NaN;
    if (!Number.isFinite(actual)) actual = this._num(this._find("sensor", dhw ? "dhw_temperature" : "loop_1_thermostat_temperature", c.temperature_entity));
    let target = this._num(dhw ? this._find("sensor", "dhw_current_setpoint") : this._find("sensor", "loop_1_room_current_setpoint") || this._find("sensor", "loop_1_current_setpoint"));
    if (target !== null && target >= 500) target = null;
    return { levels, actual: Number.isFinite(actual) ? actual : null, target };
  }

  _renderMain() {
    const sid = this._scheduleId();
    const st = sid ? this._hass.states[sid] : null;
    if (!st) {
      this._card.innerHTML = `<div class="warn">${sid ? `Sensore ${esc(sid)} non trovato.` : "Non trovo il sensore dell'orario Kronoterm: aggiungi la riga entity: alla scheda."}</div>`;
      return;
    }
    const week = st.attributes.schedule;
    const unavailable = st.state === "unavailable" || st.state === "unknown" || !week;
    const mode = MODES[st.state] ? st.state : null;
    const T = this._temps();
    const fnState = this._statusEntity();
    let icon = "";
    /* Il livello previsto dall'orario lampeggia solo se la pompa sta lavorando su questo circuito; se manca il sensore della funzione resta il lampeggio. */
    let working = true;
    if (fnState) {
      const cs = circuitStatus(this._config.circuit, fnState.state);
      working = cs.active;
      icon = circuitIcon(this._config.circuit, cs.active, cs.title + (cs.note ? ". " + cs.note : ""));
    } else {
      icon = circuitIcon(this._config.circuit, false, "Stato del circuito non disponibile");
    }
    const legend = `<div class="legend">${MODE_ORDER.map((m) => `<span class="${m === mode ? (working ? "cur work" : "cur") : ""}"${m === mode ? ' title="Livello attivo adesso"' : ""}><i style="background:${MODES[m].color}">${ICONS[m]}</i><span class="lt"><b>${MODES[m].label}</b>${m !== "off" && T.levels[m] !== null ? `<small>${fmtTemp(T.levels[m])}</small>` : ""}</span></span>`).join("")}</div>`;
    const what = this._config.circuit === "dhw" ? "Acqua" : "Ambiente";
    const goal = unavailable || !mode ? null : mode === "off" ? "OFF" : T.target !== null ? T.target : T.levels[mode];
    const known = !unavailable && !!mode;
    const head = cardHead({
      icon, title: this._title(), acc: this._config.circuit,
      lines: known ? [] : ["Non disponibile"],
      stats: known && (T.actual !== null || goal !== null) ? [[what, T.actual, "°C"], ["Impostata calcolata", goal, goal === "OFF" ? "" : "°C"]] : [],
    });
    const todayIdx = (new Date().getDay() + 6) % 7;
    const now = new Date().getHours() * 60 + new Date().getMinutes();
    let rows = "";
    if (unavailable) {
      rows = `<div class="warn">Gli orari non sono ancora stati letti dal cloud Kronoterm. Riprova tra qualche minuto.</div>`;
    } else {
      const axis = [0, 6, 12, 18, 24].map((h) => `<span style="left:${(h / 24) * 100}%">${h}</span>`).join("");
      const lines = DAYS.map(([key, name, full], i) => {
        const iv = week[key] || [];
        const segs = segments(iv).map((x) => `<div title="${x.mode === "off" ? "Spento" : esc(MODES[x.mode].label)} ${fmt(x.start)}–${fmt(x.end)}" style="width:${((x.end - x.start) / 14.4).toFixed(3)}%;background:${x.mode === "off" ? "#d1d5db" : MODES[x.mode].color}"></div>`).join("");
        const marker = i === todayIdx ? `<div class="now" style="left:${(now / 14.4).toFixed(2)}%"></div>` : "";
        return `<div class="wrow${i === todayIdx ? " today" : ""}"><div class="day">${name}${i === todayIdx ? "<em>oggi</em>" : ""}</div><div class="wbar" role="img" aria-label="${full}: ${esc(describeDay(iv))}"><div class="track">${segs}</div>${marker}</div></div>`;
      }).join("");
      rows = `<div class="axisrow"><div></div><div class="axis" aria-hidden="true">${axis}</div></div>${lines}`;
    }
    this._card.innerHTML = `${head}${legend}<div class="week">${rows}</div><button class="main" ${unavailable ? "disabled" : ""}>${ICONS.edit}Modifica orari</button>`;
  }

  /* ---------- finestra di modifica ---------- */

  _openDialog() {
    const st = this._hass.states[this._scheduleId()];
    const week = (st && st.attributes.schedule) || {};
    const todayKey = DAYS[(new Date().getDay() + 6) % 7][0];
    const base = (week[todayKey] || []).slice(0, MAX_SLOTS).map((f) => ({ start: f.start, end: f.end, mode: f.mode }));
    this._d = {
      days: new Set(["monday", "tuesday", "wednesday", "thursday", "friday"]),
      slots: base.length ? base : [{ start: "06:00", end: "22:00", mode: "normal" }],
      error: "", saving: false,
    };
    this._renderDialog();
  }

  _closeDialog() {
    this._d = null;
    this._dlgRoot.innerHTML = "";
    if (this._opener) this._opener.focus();
  }

  _slotsForService() {
    return this._d.slots.map((s) => ({ start: s.start, end: s.end === "00:00" ? "24:00" : s.end, mode: s.mode }));
  }

  /* Errore e anteprima delle fasce scelte finora. */
  _dialogCheck() {
    const d = this._d;
    const slots = this._slotsForService();
    const problem = d.days.size ? validateSlots(slots) : "Scegli almeno un giorno.";
    return { problem, prev: problem ? "" : `<b>Anteprima</b> · ${esc(preview([...d.days], slots))}` };
  }

  /* Il browser segnala il cambio già alla prima cifra o quando il campo perde il fuoco: ridisegnare qui toglierebbe il campo
     mentre si scrive, o il pulsante del livello mentre lo si tocca. Aggiorno solo errore, anteprima e Salva. */
  _setTime(i, field, value) {
    const d = this._d;
    d.slots[i][field] = value || "00:00";
    d.error = "";
    const { problem, prev } = this._dialogCheck();
    const box = this._dlgRoot.querySelector(".prev");
    box.innerHTML = prev;
    box.hidden = !prev;
    this._dlgRoot.querySelector(".err").textContent = problem || "";
    this._dlgRoot.querySelector("[data-save]").disabled = !!problem || d.saving;
  }

  _renderDialog() {
    const d = this._d;
    const circuitName = this._config.circuit === "dhw" ? "acqua calda" : "riscaldamento a pavimento";
    const chips = DAYS.map(([k, n]) => `<button class="chip" data-day="${k}" aria-pressed="${d.days.has(k)}">${n}</button>`).join("");
    const fasce = d.slots.map((s, i) => `<div class="fascia"><div class="step" style="font-size:14px">Fascia ${i + 1}</div>
      <div class="times"><label>Dalle<input type="time" step="900" data-i="${i}" data-f="start" value="${s.start}"></label>
      <label>Alle<input type="time" step="900" data-i="${i}" data-f="end" value="${s.end === "24:00" ? "00:00" : s.end}"></label></div>
      <div class="seg" role="group" aria-label="Livello fascia ${i + 1}">${["comfort", "normal", "eco"].map((m) => `<button data-i="${i}" data-m="${m}" aria-pressed="${s.mode === m}" style="${s.mode === m ? "background:" + MODES[m].color : ""}">${MODES[m].label}${this._temps().levels[m] !== null ? `<br><small>${fmtTemp(this._temps().levels[m])}</small>` : ""}</button>`).join("")}</div>
      ${d.slots.length > 1 ? `<button class="link" data-del="${i}">Togli questa fascia</button>` : ""}</div>`).join("");
    const { problem, prev } = this._dialogCheck();
    this._dlgRoot.innerHTML = `<div class="overlay"><div class="dlg" role="dialog" aria-modal="true" aria-label="Modifica orari">
      <h3>Orari ${circuitName}: modifica</h3>
      <p>Quello che imposti <b>sostituisce</b> l'orario dei giorni scelti. Fuori dalle fasce la pompa resta <b>spenta</b>.</p>
      <div class="step"><span>1</span>Quali giorni cambiare</div>
      <div class="chips presets"><button class="link" data-preset="weekdays">Lun–Ven</button><button class="link" data-preset="weekend">Sab–Dom</button><button class="link" data-preset="all">Tutti</button></div>
      <div class="chips">${chips}</div>
      <div class="step"><span>2</span>Le fasce (da ${1} a ${MAX_SLOTS})</div>${fasce}
      ${d.slots.length < MAX_SLOTS ? `<button class="link" data-add="1">+ Aggiungi una fascia</button>` : ""}
      <div class="prev"${prev ? "" : " hidden"}>${prev}</div>
      <div class="err" role="alert">${esc(problem || d.error)}</div>
      <div class="actions"><button data-cancel="1">Annulla</button><button class="go" data-save="1" ${problem || d.saving ? "disabled" : ""}>${d.saving ? "Salvataggio…" : "Salva su Kronoterm"}</button></div>
    </div></div>`;
    const root = this._dlgRoot;
    root.querySelectorAll("[data-day]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.day; d.days.has(k) ? d.days.delete(k) : d.days.add(k); this._renderDialog();
    }));
    root.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
      d.days = new Set(daysPreset(b.dataset.preset)); this._renderDialog();
    }));
    root.querySelectorAll("input[type=time]").forEach((inp) => inp.addEventListener("change", () => this._setTime(+inp.dataset.i, inp.dataset.f, inp.value)));
    root.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => {
      d.slots[+b.dataset.i].mode = b.dataset.m; this._renderDialog();
    }));
    root.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => { d.slots.splice(+b.dataset.del, 1); this._renderDialog(); }));
    const add = root.querySelector("[data-add]");
    if (add) add.addEventListener("click", () => {
      const lastEnd = Math.max(0, ...d.slots.map((x) => toMin(x.end === "00:00" ? "24:00" : x.end)));
      if (lastEnd >= 1440) { d.error = "Le fasce arrivano già a fine giornata: accorcia l'ultima per aggiungerne un'altra."; this._renderDialog(); return; }
      d.slots.push({ start: fmt(lastEnd), end: fmt(Math.min(lastEnd + 120, 1440)), mode: "normal" });
      this._renderDialog();
    });
    root.querySelector("[data-cancel]").addEventListener("click", () => this._closeDialog());
    root.querySelector(".overlay").addEventListener("keydown", (e) => { if (e.key === "Escape") this._closeDialog(); });
    root.querySelector("[data-save]").addEventListener("click", () => this._save());
    const first = root.querySelector(".chip");
    if (first && !this._focused) { this._focused = true; first.focus(); }
  }

  async _save() {
    const d = this._d;
    d.saving = true; d.error = ""; this._renderDialog();
    try {
      await this._hass.callService("kronoterm", "set_schedule", {
        circuit: this._config.circuit, days: [...d.days], slots: this._slotsForService(),
      });
      this._focused = false;
      this._closeDialog();
    } catch (err) {
      d.saving = false;
      d.error = (err && err.message) || "Salvataggio non riuscito.";
      this._renderDialog();
    }
  }
}

if (typeof customElements !== "undefined" && !customElements.get("kronoterm-schedule-card")) {
  console.info(`%c KRONOTERM-SCHEDULE-CARD %c v${CARD_VERSION} `, "background:#2563eb;color:#fff", "");
  customElements.define("kronoterm-schedule-card", KronotermScheduleCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "kronoterm-schedule-card",
    name: "Kronoterm - orari",
    description: "Orari settimanali di acqua calda sanitaria o riscaldamento a pavimento, con modifica guidata.",
  });
}


/* ---------- scheda comandi (come la pagina "Base" del portale Kronoterm) ---------- */

const CTRL_STYLE = `
:host{display:block}
*{box-sizing:border-box}
ha-card{--ink:#fff;--sub:#a7afbb;background:#111418;color:#fff;padding:10px;display:flex;flex-direction:column;gap:8px;font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.tile{background:#1b1f25;border:1px solid #2b3139;border-radius:12px;padding:8px 6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center}
.tile.wide{grid-column:span 2}
.tile .cap{font-size:10.5px;color:#9ca3af;line-height:1.2}
.pair{display:flex;gap:8px;justify-content:space-around;width:100%}
.pair>div{display:flex;flex-direction:column;align-items:center;gap:2px;flex:1}
.stepper{display:flex;flex-direction:column;align-items:center}
.stepper button{background:transparent;border:0;color:#d1d5db;cursor:pointer;padding:2px 14px;min-height:26px;display:flex;justify-content:center}
.stepper button svg{width:16px;height:10px}
.val{font-size:26px;font-weight:300;line-height:1;border-top:1px solid #4b5563;border-bottom:1px solid #4b5563;padding:3px 10px;white-space:nowrap}
.val small{font-size:12px;vertical-align:top;margin-left:2px}
.pair .val{font-size:20px;padding:2px 8px}
.ico svg{width:30px;height:30px}
.calc{display:flex;align-items:center;gap:6px;color:var(--lvc,#38bdf8);font-size:26px;font-weight:300;min-height:56px}
.calc .lv{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:7px;border:2px solid var(--lvc,#38bdf8);color:var(--lvc,#38bdf8)}
.calc .lv svg{width:14px;height:14px}
.calc small{font-size:12px}
.calc .lv .n{font:800 13px system-ui;color:var(--lvc,#38bdf8)}
.seg3{display:flex;gap:3px;width:100%;margin-bottom:4px;container-type:inline-size}
.seg3 button{--mc:#6b7280;--on:#fff;flex:1 1 0;min-width:0;min-height:40px;padding:0;border:1px solid #2b3139;border-radius:9px;background:#14171c;color:#d1d5db;font-size:13px;font-weight:600;cursor:pointer}
.seg3 .m-off{--mc:var(--kronoterm-mode-off,#e5484d)}
.seg3 .m-auto{--mc:var(--kronoterm-mode-auto,#d9a03a);--on:#1c1403}
.seg3 .m-on{--mc:var(--kronoterm-mode-on,#30a46c);--on:#04150c}
.seg3 button.sel{border-color:var(--mc);background:var(--mc);color:var(--on);font-weight:700}
.seg3 .m-off.sel{background:color-mix(in srgb,var(--mc) 88%,#000)}
.seg3 button:focus-visible{outline:2px solid #fff;outline-offset:1px}
.seg3 button:disabled{border-color:#2b3139;background:#14171c;color:#6b7280;cursor:default}
@container (max-width:145px){.seg3 button{font-size:11.5px}}
.warn{font-size:13px;color:#9ca3af;padding:8px 0}
`;

const UP = '<svg viewBox="0 0 22 14" aria-hidden="true"><path d="M2 12L11 2l9 10z" fill="currentColor"/></svg>';
const DOWN = '<svg viewBox="0 0 22 14" aria-hidden="true"><path d="M2 2l9 10 9-10z" fill="currentColor"/></svg>';
/* Icone colorate (forme Material Design Icons, licenza Apache 2.0). Ogni istanza ha un id di gradiente proprio. */
let _gid = 0;
function houseIcon(size) {
  const id = `kg${++_gid}`;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ef4444"/><stop offset=".55" stop-color="#f97316"/><stop offset="1" stop-color="#fbbf24"/></linearGradient></defs><path fill="url(#${id})" d="M8.5 4.5L5.4 9.5L8.5 14.7L5.2 20.5L3.4 19.6L6.1 14.7L3 9.5L6.7 3.6L8.5 4.5M14.7 4.4L11.6 9.5L14.7 14.5L11.4 20.3L9.6 19.4L12.3 14.5L9.2 9.5L12.9 3.5L14.7 4.4M21 4.4L17.9 9.5L21 14.5L17.7 20.3L15.9 19.4L18.6 14.5L15.5 9.5L19.2 3.5L21 4.4"/></svg>`;
}
function faucetIcon(size, dropClass) {
  const id = `kg${++_gid}`;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs><path fill="url(#${id})" d="M19 14V16H16V14.28L19 14M19 13C19 11.9 18 11 16.8 11H10V10H5V21H10V13.91L19 13M5 9H10V7L15.36 5.21C15.74 5.09 16 4.73 16 4.33C16 3.68 15.36 3.23 14.75 3.45L5 7V9Z"/><path class="${dropClass || ""}" d="M17.5 15.2c-.9 1.2-1.5 1.8-1.5 2.7a1.5 1.5 0 0 0 3 0c0-.9-.6-1.5-1.5-2.7z" fill="#38bdf8" stroke="#0ea5e9" stroke-width=".4"/></svg>`;
}

function clampStep(v, min, max, step) {
  const dec = (String(step).split(".")[1] || "").length;
  let x = Math.round(v / step) * step;
  if (Number.isFinite(min)) x = Math.max(min, x);
  if (Number.isFinite(max)) x = Math.min(max, x);
  return Number(x.toFixed(dec));
}

class KronotermControlCard extends BaseElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._pending = {};
    this._sent = {};
    this._busy = {};
    this._hold = {};
    this._timers = {};
  }

  static getStubConfig() { return { circuit: "floor" }; }

  setConfig(config) {
    if (!config || !["floor", "dhw"].includes(config.circuit)) throw new Error("'circuit' deve essere floor oppure dhw.");
    cancelConfirm(this);
    this._config = config;
    this.shadowRoot.innerHTML = `<style>${CTRL_STYLE}${HEAD_STYLE}</style><ha-card></ha-card>`;
    this._card = this.shadowRoot.querySelector("ha-card");
    this._card.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act]");
      if (!b || b.disabled) return;
      const [kind, dir] = b.dataset.act.split(":");
      if (kind === "mode") this._setMode(dir);
      else this._bump(kind, Number(dir));
    });
    if (this._hass) this._render();
  }

  getCardSize() { return 5; }

  disconnectedCallback() { cancelConfirm(this); }

  set hass(h) { this._hass = h; if (this._config) this._render(); }

  _title() {
    return this._config.title || (this._config.circuit === "dhw" ? "Acqua calda sanitaria" : "Riscaldamento a pavimento");
  }
}
KronotermControlCard.prototype._find = KronotermScheduleCard.prototype._find;
KronotermControlCard.prototype._num = KronotermScheduleCard.prototype._num;
KronotermControlCard.prototype._climate = KronotermScheduleCard.prototype._climate;

/* Il modo del circuito si può cambiare e non è già OFF. */
KronotermControlCard.prototype._canStop = function () {
  const cl = this._climate();
  return !!cl && cl.state !== "unavailable" && cl.attributes.preset_mode !== undefined && circuitMode(cl.attributes.preset_mode) !== "off";
};

KronotermControlCard.prototype._setMode = async function (cm) {
  let cl = this._climate();
  if (!cl || cl.attributes.preset_mode === undefined || circuitMode(cl.attributes.preset_mode) === cm) return;
  if (cm === "off") {
    const ok = await askConfirm(this, {
      title: `Mettere su OFF ${this._config.circuit === "dhw" ? "l'acqua calda sanitaria" : "il riscaldamento a pavimento"}?`,
      text: "Gli orari non verranno più seguiti finché non torni su AUTO.",
      confirmLabel: "Spegni",
      trigger: 'button[data-act="mode:off"]',
      valid: () => this._canStop(),
    });
    if (!ok) return;
    cl = this._climate();
  }
  const preset = (cl.attributes.preset_modes || []).find((x) => String(x).toLowerCase() === cm) || cm.toUpperCase();
  this._hass.callService("climate", "set_preset_mode", { entity_id: cl.entity_id, preset_mode: preset });
};

KronotermControlCard.prototype._ents = function () {
  const c = this._config;
  const dhw = c.circuit === "dhw";
  const prefix = dhw ? "dhw" : "loop_1";
  const ovr = (k) => (c[k] ? this._hass.states[c[k]] || null : null);
  return {
    dhw,
    climate: this._climate(),
    comfort: ovr("comfort_offset_entity") || this._find("number", `${prefix}_comfort_offset`),
    eco: ovr("eco_offset_entity") || this._find("number", `${prefix}_eco_offset`),
    calc: ovr("current_setpoint_entity") || (dhw ? this._find("sensor", "dhw_current_setpoint") : this._find("sensor", "loop_1_room_current_setpoint") || this._find("sensor", "loop_1_current_setpoint")),
    sched: ovr("schedule_entity") || this._find("sensor", dhw ? "schedule_dhw" : "schedule_floor"),
  };
};

/* Valore mostrato: se c'è una modifica in attesa di invio, quella. */
KronotermControlCard.prototype._value = function (kind, E) {
  let actual;
  if (kind === "temp") {
    const v = E.climate && E.climate.attributes ? Number(E.climate.attributes.temperature) : NaN;
    actual = Number.isFinite(v) ? v : null;
  } else actual = this._num(kind === "comfort" ? E.comfort : E.eco);
  if (this._pending[kind] !== undefined) {
    /* Valore già inviato: lo tengo a schermo finché Home Assistant non lo conferma (il cloud può metterci qualche secondo). */
    if (this._sent[kind] && actual !== null && Math.abs(actual - this._pending[kind]) < 0.05) this._release(kind);
    else return this._pending[kind];
  }
  return actual;
};

KronotermControlCard.prototype._release = function (kind) {
  clearTimeout(this._hold[kind]);
  delete this._pending[kind];
  delete this._sent[kind];
};

KronotermControlCard.prototype._bump = function (kind, dir) {
  const E = this._ents();
  const cur = this._value(kind, E);
  if (cur === null) return;
  const src = kind === "temp" ? E.climate : kind === "comfort" ? E.comfort : E.eco;
  const a = (src && src.attributes) || {};
  const step = kind === "temp" ? (E.dhw ? 1 : 0.1) : Number(a.step) >= 0.5 ? Number(a.step) : E.dhw ? 1 : 0.5;
  const next = clampStep(cur + dir * step, Number(kind === "temp" ? a.min_temp : a.min), Number(kind === "temp" ? a.max_temp : a.max), step);
  if (next === cur) return;
  this._pending[kind] = next;
  this._sent[kind] = false;
  clearTimeout(this._hold[kind]);
  this._render();
  clearTimeout(this._timers[kind]);
  const send = async () => {
    /* Un solo invio alla volta per voce: il cloud è lento e invii sovrapposti vengono annullati. Aspetto che finisca quello in corso. */
    if (this._busy[kind]) { this._timers[kind] = setTimeout(send, 400); return; }
    const val = this._pending[kind];
    if (val === undefined) return;
    this._busy[kind] = true;
    try {
      if (kind === "temp") await this._hass.callService("climate", "set_temperature", { entity_id: E.climate.entity_id, temperature: val });
      else await this._hass.callService("number", "set_value", { entity_id: src.entity_id, value: val });
      /* Se nel frattempo hai premuto ancora, il valore più recente ha il suo invio: non tocco niente. */
      if (this._pending[kind] === val) {
        this._sent[kind] = true;
        /* Se la conferma non arriva entro 20 secondi, torno al valore reale. */
        this._hold[kind] = setTimeout(() => { this._release(kind); this._render(); }, 20000);
      }
    } catch (err) {
      if (this._pending[kind] === val) this._release(kind);
      console.warn("Kronoterm: scrittura non riuscita", err);
    }
    this._busy[kind] = false;
    this._render();
  };
  this._timers[kind] = setTimeout(send, 700);
};

KronotermControlCard.prototype._render = function () {
  cancelConfirm(this, true);
  const h = this._hass;
  const E = this._ents();
  const dhw = this._config.circuit === "dhw";
  const head = cardHead({ icon: dhw ? faucetIcon(26) : houseIcon(26), title: this._title(), acc: dhw ? "dhw" : "floor" });
  if (!E.climate) {
    this._card.innerHTML = `${head}<div class="warn">Non trovo i comandi Kronoterm di questo circuito.</div>`;
    return;
  }
  const cm = circuitMode(E.climate.attributes.preset_mode);
  const temp = this._value("temp", E);
  const cmf = this._value("comfort", E);
  const eco = this._value("eco", E);
  const lvl = cm === "auto" ? (E.sched && MODES[E.sched.state] ? E.sched.state : "normal") : "normal";
  /* Valore del sensore della pompa; se manca, lo calcolo: AUTO = livello in uso (Normal ± scostamento), ON = temperatura impostata. */
  let calcRaw = this._num(E.calc);
  if (calcRaw !== null && calcRaw >= 500) calcRaw = null;
  if (calcRaw === null && cm !== "off" && lvl !== "off") {
    const lv = levelTemps(temp, cmf, eco);
    calcRaw = lv[lvl] !== undefined ? lv[lvl] : null;
  }
  const calcOff = cm === "off" || calcRaw === null || (cm === "auto" && lvl === "off");
  const stepper = (kind, value, fmtv, label) => `<div class="stepper"><button data-act="${kind}:1" aria-label="Aumenta ${label}">${UP}</button><div class="val">${value === null ? "–" : fmtv(value)}</div><button data-act="${kind}:-1" aria-label="Diminuisci ${label}">${DOWN}</button></div>`;
  const nf = (v) => String(Number(v.toFixed(1))).replace(".", ",");
  const deg = (v) => `${nf(v)}<small>°C</small>`;
  const sign = (v) => `${v > 0 ? "+" : ""}${nf(v)}<small>°C</small>`;
  /* Un colore per modo (OFF rosso, AUTO ocra, ON verde); quello in uso è pieno. Senza il modo della pompa i pulsanti restano grigi. */
  const noMode = E.climate.state === "unavailable" || E.climate.attributes.preset_mode === undefined;
  const modes = CIRCUIT_MODES.map(([k, label]) => `<button class="m-${k}${!noMode && cm === k ? " sel" : ""}" data-act="mode:${k}" aria-pressed="${!noMode && cm === k}"${noMode ? " disabled" : ""}>${label}</button>`).join("");
  this._card.innerHTML = `${head}<div class="grid">
<div class="tile"><span class="ico">${E.dhw ? faucetIcon(34) : houseIcon(34)}</span>${stepper("temp", temp, deg, "temperatura impostata")}<div class="cap">Temperatura impostata</div></div>
<div class="tile"><div class="pair">
<div><span style="color:#f97316">${ICONS.comfort.replace(/width="\d+"/, 'width="26"').replace(/height="\d+"/, 'height="26"')}</span>${stepper("comfort", cmf, sign, "scostamento Comfort")}<div class="cap">Scostamento COMFORT</div></div>
<div><span style="color:#22c55e">${ICONS.eco.replace(/width="\d+"/, 'width="26"').replace(/height="\d+"/, 'height="26"')}</span>${stepper("eco", eco, sign, "scostamento ECO")}<div class="cap">Scostamento ECO</div></div>
</div></div>
<div class="tile"><div class="calc" style="--lvc:${calcOff ? "#38bdf8" : ({ comfort: "#f97316", eco: "#22c55e" }[lvl] || "#38bdf8")}">${calcOff ? "OFF" : `<span class="lv" title="Livello in uso: ${MODES[lvl].label}">${ICONS[lvl]}</span>${nf(calcRaw)}<small>°C</small>`}</div><div class="cap">Impostata calcolata</div></div>
<div class="tile"><div class="seg3" role="group" aria-label="Modo di operare del circuito">${modes}</div><div class="cap">Modo del circuito</div></div>
</div>`;
};

if (typeof customElements !== "undefined" && !customElements.get("kronoterm-control-card")) {
  customElements.define("kronoterm-control-card", KronotermControlCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "kronoterm-control-card",
    name: "Kronoterm - comandi circuito",
    description: "Temperatura impostata, scostamenti Comfort/Eco e modo OFF/AUTO/ON, come nel portale Kronoterm.",
  });
}


/* ---------- scheda sistema (come "Controllo del sistema" del portale) ---------- */

const SYS_TEXT = {
  heating: ["floor", "riscaldamento"],
  dhw: ["dhw", "produzione acqua calda sanitaria"],
  cooling: ["floor", "raffrescamento"],
  pool_heating: ["floor", "riscaldamento piscina"],
  thermal_disinfection: ["dhw", "disinfezione termica dell'acqua"],
};

function systemStatus(fn) {
  if (SYS_TEXT[fn]) return { active: true, circuit: SYS_TEXT[fn][0], text: "Pompa in funzione", fn: SYS_TEXT[fn][1] };
  if (fn === "remote_deactivation") return { active: false, circuit: "floor", text: "Pompa disattivata a distanza", fn: "" };
  if (!fn || fn === "unavailable" || fn === "unknown") return { active: false, circuit: "floor", text: "Pompa: stato non disponibile", fn: "" };
  return { active: false, circuit: "floor", text: "Pompa in attesa", fn: "" };
}

/* Rubinetto con goccia che cade: si anima solo quando l'acqua sanitaria è in produzione. */
function tapIcon(active, label, size) {
  const svg = faucetIcon(size, `drip${active ? " on" : ""}`);
  return svg.replace("<svg ", `<svg class="cicon${active ? "" : " idle"}" role="img" aria-label="${esc(label)}" `).replace('aria-hidden="true">', `><title>${esc(label)}</title>`);
}

const SYS_STYLE = `
:host{display:block}
*{box-sizing:border-box}
ha-card{--ink:#fff;--sub:#a7afbb;background:#111418;color:#fff;padding:10px;display:flex;flex-direction:column;gap:8px;font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px}
.t{background:#1b1f25;border:1px solid #2b3139;border-radius:12px;padding:6px 6px 8px;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center}
.t .nm{font-size:12px;color:#d1d5db;font-weight:600}
.t .mid{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px}
.t .md{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;font-weight:700;color:#38bdf8;line-height:1}
.t .md .lv{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:6px;border:2px solid #38bdf8}
.t .md .lv svg{width:12px;height:12px}
.t .md .lv .n{font:800 12px system-ui;color:#38bdf8}
.t .md small{font-size:10px;color:#9ca3af;font-weight:600;white-space:nowrap}
.t .cur{font-size:26px;font-weight:300;line-height:1.1;border-top:1px solid #2b3139;width:100%;padding-top:4px}
.t .cur small{font-size:12px;vertical-align:top}
.t .cal{font-size:24px;font-weight:300;line-height:1.1;color:#38bdf8}
.t .cal small{font-size:12px;vertical-align:top}
.t .cal svg{width:12px;height:14px;margin-right:3px}
.cicon.idle{filter:grayscale(1) opacity(.7)}
.pump{color:#38bdf8}
.pump.off{color:#4b5563}
@keyframes drip{0%{transform:translateY(-6px);opacity:0}25%{opacity:1}100%{transform:translateY(8px);opacity:0}}
.drip.on{animation:drip 1.6s ease-in infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.spin.on{animation:spin 2.4s linear infinite;transform-origin:50% 50%;transform-box:fill-box}
@media (prefers-reduced-motion:reduce){.drip.on,.spin.on{animation:none}}
.warn{font-size:13px;color:#9ca3af}
`;
const STYLE_SHARED_ANIM = `
@keyframes rise{0%{transform:translateY(5px);opacity:0}30%{opacity:1}100%{transform:translateY(-6px);opacity:0}}
.rise.on{animation:rise 1.8s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.rise.on{animation:none;opacity:1}}
`;
const TANK = '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><rect x="6" y="6" width="36" height="36" rx="8" fill="#374151" stroke="#e5e7eb" stroke-width="2"/><path d="M12 22c4-4 8 4 12 0s8 4 12 0M12 30c4-4 8 4 12 0s8 4 12 0" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/></svg>';
const CALC = '<svg viewBox="0 0 12 14" aria-hidden="true"><rect x="1" y="1" width="10" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="3" y="3" width="6" height="2.5" fill="currentColor"/><path d="M3 8h1.5M5.3 8h1.5M7.5 8H9M3 10.5h1.5M5.3 10.5h1.5M7.5 10.5H9" stroke="currentColor" stroke-width="1.3"/></svg>';
const PUMP = (on) => `<svg class="pump${on ? "" : " off"}" viewBox="0 0 24 24" width="20" height="20" role="img" aria-label="Pompa di circolazione ${on ? "in funzione" : "ferma"}"><g class="spin${on ? " on" : ""}"><path d="M12 12c0-5 4-7 8-6-2 3-4 5-8 6zM12 12c5 0 7 4 6 8-3-2-5-4-6-8zM12 12c0 5-4 7-8 6 2-3 4-5 8-6zM12 12c-5 0-7-4-6-8 3 2 5 4 6 8z" fill="currentColor"/></g></svg>`;

class KronotermSystemCard extends BaseElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  static getStubConfig() { return {}; }

  setConfig(config) {
    this._config = config || {};
    this.shadowRoot.innerHTML = `<style>${SYS_STYLE}${STYLE_SHARED_ANIM}${HEAD_STYLE}</style><ha-card></ha-card>`;
    this._card = this.shadowRoot.querySelector("ha-card");
    if (this._hass) this._render();
  }

  getCardSize() { return 4; }

  set hass(h) { this._hass = h; if (this._config) this._render(); }
}
KronotermSystemCard.prototype._find = KronotermScheduleCard.prototype._find;
KronotermSystemCard.prototype._findAny = KronotermScheduleCard.prototype._findAny;
KronotermSystemCard.prototype._num = KronotermScheduleCard.prototype._num;
KronotermSystemCard.prototype._statusEntity = KronotermScheduleCard.prototype._statusEntity;

KronotermSystemCard.prototype._render = function () {
  const f = (d, k) => this._findAny(d, k);
  const nf = (v) => String(Number(v.toFixed(1))).replace(".", ",");
  const val = (st) => this._num(st);
  const fnSt = this._statusEntity();
  const sys = systemStatus(fnSt ? fnSt.state : "");
  const label = `${sys.text} ${sys.fn}`.trim();
  /* Colonna solo se il sensore esiste; se esiste ma non ha un valore, "–". */
  const stat = (name, st, unit) => st && [name, val(st), (st.attributes && st.attributes.unit_of_measurement) || unit];
  const title = this._config.title;
  const head = cardHead({
    icon: sys.circuit === "dhw" ? tapIcon(sys.active, label, 26) : circuitIcon("floor", sys.active, label),
    title: title || sys.text, lines: [title && sys.text, sys.fn], acc: sys.active ? sys.circuit : "",
    stats: [
      stat("Mandata", f("sensor", ["supply_temperature", "hp_outlet_temperature"]), "°C"),
      stat("Ritorno", f("sensor", ["return_temperature", "hp_inlet_temperature"]), "°C"),
      stat("Pressione", f("sensor", "heating_system_pressure"), "bar"),
    ],
  });

  const tile = (name, icon, o) => {
    const cm = o.climate && o.climate.attributes ? circuitMode(o.climate.attributes.preset_mode) : null;
    const lvl = cm === "auto" ? (o.sched && MODES[o.sched.state] ? o.sched.state : "normal") : "normal";
    let calc = val(o.calc);
    if (calc !== null && calc >= 500) calc = null;
    const off = cm === "off" || (cm === "auto" && lvl === "off");
    /* Se il sensore della pompa manca lo calcolo: AUTO = livello in uso (Normal ± scostamento), ON = temperatura impostata. */
    if (calc === null && !off && o.normal !== undefined && o.normal !== null) {
      const lv = levelTemps(o.normal, o.comfort, o.eco);
      calc = lv[lvl] !== undefined ? lv[lvl] : null;
    }
    const modeTxt = cm ? cm.toUpperCase() : "";
    const lvIcon = off ? "" : `<span class="lv" title="Livello in uso: ${MODES[lvl].label}">${ICONS[lvl]}</span>`;
    const cur = o.actual === null || o.actual === undefined ? "N/A" : `${nf(o.actual)}<small>°C${o.actualNote ? ` ${o.actualNote}` : ""}</small>`;
    const side = o.side ? `<small>${nf(o.side)} °C</small>` : "";
    const pump = o.pump === undefined ? "" : PUMP(o.pump);
    return `<div class="t"><div class="nm">${name}</div><div class="mid">${icon}<div class="md">${modeTxt ? `<span>${modeTxt}</span>` : ""}${lvIcon}${side}</div>${pump}</div><div class="cur">${cur}</div><div class="cal">${CALC}${off || calc === null ? "OFF" : `${nf(calc)}<small>°C</small>`}</div></div>`;
  };
  const isOn = (st) => !!st && st.state === "on";
  const floorCl = f("climate", "loop_1_temperature");
  const dhwCl = f("climate", "dhw_temperature");
  const resCl = f("climate", "reservoir_temperature");
  const tiles = [];
  const resCalc = f("sensor", "reservoir_current_setpoint");
  if (this._config.show_reservoir !== false && (resCl || resCalc)) {
    /* Valore azzurro: temperatura calcolata dalla pompa; se il sensore non ha un valore uso quella del termostato, che è la stessa. */
    let calc = val(resCalc);
    if (calc === null && resCl && resCl.attributes) calc = this._num({ state: resCl.attributes.current_temperature });
    if (calc !== null && calc >= 500) calc = null;
    /* Valore principale: la misura, se il serbatoio ha una sonda; altrimenti quella calcolata, e lo dico ("calc."). N/A solo se mancano tutte e due. */
    const measured = val(f("sensor", "reservoir_temperature"));
    tiles.push(tile("Serbatoio", TANK, {
      climate: resCl, calc: calc === null ? null : { state: String(calc) },
      actual: measured !== null ? measured : calc, actualNote: measured === null ? "calc." : "",
    }));
  }
  if (floorCl) {
    tiles.push(tile("Risc. pavimento", houseIcon(40), {
      climate: floorCl, sched: f("sensor", "schedule_floor"),
      normal: Number(floorCl.attributes.temperature), comfort: val(f("number", "loop_1_comfort_offset")), eco: val(f("number", "loop_1_eco_offset")),
      calc: f("sensor", ["loop_1_room_current_setpoint", "loop_1_current_setpoint"]),
      actual: this._num({ state: floorCl.attributes.current_temperature }),
      side: val(f("sensor", ["loop_1_inlet_temperature", "loop_1_inlet_temp"])), pump: isOn(f("binary_sensor", "circulation_loop_1")),
    }));
  }
  if (dhwCl) {
    tiles.push(tile("Acqua calda sanit.", tapIcon(sys.active && sys.circuit === "dhw", "Acqua calda sanitaria", 40), {
      climate: dhwCl, sched: f("sensor", "schedule_dhw"), calc: f("sensor", "dhw_current_setpoint"),
      normal: Number(dhwCl.attributes.temperature), comfort: val(f("number", "dhw_comfort_offset")), eco: val(f("number", "dhw_eco_offset")),
      actual: this._num({ state: dhwCl.attributes.current_temperature }), pump: isOn(f("binary_sensor", "circulation_dhw")),
    }));
  }
  this._card.innerHTML = `${head}${tiles.length ? `<div class="tiles">${tiles.join("")}</div>` : `<div class="warn">Non trovo i circuiti Kronoterm.</div>`}`;
};

if (typeof customElements !== "undefined" && !customElements.get("kronoterm-system-card")) {
  customElements.define("kronoterm-system-card", KronotermSystemCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "kronoterm-system-card",
    name: "Kronoterm - controllo del sistema",
    description: "Cosa sta facendo la pompa e lo stato di serbatoio, riscaldamento a pavimento e acqua calda, come nel portale Kronoterm.",
  });
}


/* ---------- scheda compressore: carico, consumo istantaneo, potenza resa, COP ---------- */

/* Potenza in W o kW -> testo leggibile: sotto 1 kW in watt, sopra in kW. */
function fmtPower(v, unit) {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  const w = String(unit || "W").toLowerCase() === "kw" ? v * 1000 : v;
  if (Math.abs(w) < 1000) return { n: String(Math.round(w)), u: "W" };
  return { n: (w / 1000).toFixed(2).replace(".", ","), u: "kW" };
}

/* Acceso se il carico è sopra 0 %. Senza carico (il cloud non lo pubblica) uso il sensore "Compressore in funzione" (running: "on"/"off");
   senza neanche quello dico cosa sta facendo la pompa, senza affermare che il compressore gira. */
function compressorStatus(load, fn, running) {
  if (load === null || load === undefined || !Number.isFinite(load)) {
    if (running === "on" || running === "off") return compressorStatus(running === "on" ? 1 : 0, fn);
    const pump = SYS_TEXT[fn] || fn === "standby" || fn === "remote_deactivation";
    if (!pump) return { known: false, on: false, text: "Compressore: stato non disponibile", fn: "" };
    const sys = systemStatus(fn);
    return { known: false, on: false, text: sys.text, fn: sys.fn };
  }
  if (load > 0) return { known: true, on: true, text: "Compressore in funzione", fn: SYS_TEXT[fn] ? SYS_TEXT[fn][1] : "" };
  return { known: true, on: false, text: "Compressore fermo", fn: "" };
}

/* Sbrinamenti: una riga per giorno, oggi in alto. Gli orari sono già nell'ora di Home Assistant ("2026-12-26T07:02:58+01:00"):
   uso giorno e ora scritti nel testo, così non conta il fuso orario del browser. */
const DEFROST_ROWS = 6;

/* Oggi (AAAA-MM-GG) nel fuso di Home Assistant. */
function todayIso(timeZone, now) {
  const d = now || new Date();
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  } catch (err) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
}

function isoParts(text) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(text || ""));
  return m ? { day: m[1], min: Number(m[2]) * 60 + Number(m[3]) + Number(m[4] || 0) / 60, hm: `${m[2]}:${m[3]}` } : null;
}

/* Righe da disegnare. count = sbrinamenti iniziati quel giorno, null se il giorno non è ancora stato letto. */
function defrostRows(attributes, today) {
  const list = ((attributes && attributes.episodes) || []).map((e) => ({ s: isoParts(e && e.start), e: isoParts(e && e.end) })).filter((x) => x.s);
  const missing = (attributes && attributes.missing_days) || [];
  const [y, m, d] = today.split("-").map(Number);
  return Array.from({ length: DEFROST_ROWS }, (_, i) => {
    const date = new Date(Date.UTC(y, m - 1, d - i));
    const day = date.toISOString().slice(0, 10);
    const marks = [];
    for (const { s, e } of list) {
      if (s.day === day) marks.push({ from: s.min, to: !e ? s.min : e.day === day ? Math.max(s.min, e.min) : 1440, text: e ? `${s.hm}–${e.hm}` : s.hm, start: true });
      /* Iniziato il giorno prima e finito in questo: disegno il resto, ma non lo conto. */
      else if (e && e.day === day && s.day < day) marks.push({ from: 0, to: e.min, text: `${s.hm}–${e.hm}`, start: false });
    }
    const name = DAYS[(date.getUTCDay() + 6) % 7];
    return { day, label: i ? `${name[1]} ${date.getUTCDate()}` : "Oggi", full: i ? `${name[2]} ${date.getUTCDate()}` : "oggi", marks, count: missing.includes(day) ? null : marks.filter((x) => x.start).length };
  });
}

/* Sezione completa; vuota se l'entità manca o non è disponibile. Lo stato "unknown" va bene: vuol dire nessuno sbrinamento. */
function defrostSection(st, today, last24) {
  if (!hasDefrosts(st)) return "";
  const pct = (min) => (min / 14.4).toFixed(3);
  const rows = defrostRows(st.attributes, today).map((r) => {
    const said = r.count === null ? "non ancora letto" : r.marks.length ? r.marks.map((x) => x.text).join(", ") : "nessuno sbrinamento";
    const marks = r.marks.map((x) => `<i style="left:${pct(x.from)}%;width:${pct(x.to - x.from)}%" title="${esc(x.text)}"></i>`).join("");
    return `<div class="dr"><span>${r.label}</span><div class="dt" role="img" aria-label="${esc(`${r.full}: ${said}`)}">${marks}</div><b>${r.count === null ? "–" : r.count}</b></div>`;
  }).join("");
  return `<div class="box df"><div class="dh"><h4>Sbrinamenti</h4>${last24 === null || last24 === undefined ? "" : `<span>ultime 24 ore: <b>${last24}</b></span>`}</div>${rows}<div class="dr"><span></span><div class="dx" aria-hidden="true">${HOUR_AXIS}</div><b></b></div></div>`;
}

/* Frequenza dell'inverter: le fasce sono le stesse dei sensori (LOW_MAX_HZ e MEDIUM_MAX_HZ in regs.py). */
const HZ_RUNNING = 1;
const HZ_BANDS = [["low", "Bassa", "fino a 40 Hz", 40], ["medium", "Media", "40–70 Hz", 70], ["high", "Alta", "oltre 70 Hz", Infinity]];
const HZ_SCALE = 100; // il grafico arriva almeno a 100 Hz

function hzBand(hz) {
  if (hz === null || hz === undefined || !Number.isFinite(hz) || hz < HZ_RUNNING) return null;
  return HZ_BANDS.find((b) => hz <= b[3])[0];
}

/* Minuti da mezzanotte nel fuso di Home Assistant. */
function nowMinutes(timeZone, now) {
  const d = now || new Date();
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
    return Number(p.hour) * 60 + Number(p.minute);
  } catch (err) {
    return d.getHours() * 60 + d.getMinutes();
  }
}

/* Minuti -> parti leggibili: 45 -> 45 min, 174 -> 2 h 54 min. */
function durationParts(min) {
  if (min === null || min === undefined || !Number.isFinite(min) || min < 0) return [];
  const t = Math.round(min);
  const parts = [[Math.floor(t / 60), "h"], [t % 60, "min"]].filter(([n]) => n > 0);
  return parts.length ? parts : [[0, "min"]];
}

/* Lo storico ha una media ogni 5 minuti (_SLOT_SECONDS in regs.py): 288 al giorno. */
const HZ_STEP = 5;
const HZ_SLOTS = 1440 / HZ_STEP;

/* Curva di un giorno in un riquadro largo 1440 (minuti) e alto `scale` (Hz), ogni media al centro dei suoi 5 minuti.
   Interpolazione cubica monotona: passa per tutti i punti e non va mai oltre quelli vicini, quindi né sotto 0 né sopra il massimo.
   line e area = compressore in marcia, off = fermo (linea a 0 senza riempimento), gaps = [da, a] in minuti senza dati: lì la curva si interrompe. */
function frequencyCurve(hz, scale) {
  const out = { line: "", area: "", off: "", gaps: [] };
  const list = (hz || []).slice(0, HZ_SLOTS);
  const n = (v) => Number(v.toFixed(1));
  for (let i = 0; i < list.length;) {
    let end = i;
    const empty = list[i] === null;
    while (end < list.length && (list[end] === null) === empty) end++;
    const [from, to] = [i * HZ_STEP, end * HZ_STEP];
    if (empty) out.gaps.push([from, to]);
    else {
      const y = list.slice(i, end).map((v) => scale - (v < HZ_RUNNING ? 0 : Math.min(v, scale)));
      const pts = [[from, y[0]], ...y.map((v, k) => [from + (k + 0.5) * HZ_STEP, v]), [to, y[y.length - 1]]];
      const slope = pts.slice(1).map((p, k) => (p[1] - pts[k][1]) / (p[0] - pts[k][0]));
      /* Pendenza nei punti: 0 agli estremi, sui massimi e sui minimi; altrove limitata dal tratto meno ripido. */
      const tan = pts.map((p, k) => {
        const [l, r] = [slope[k - 1], slope[k]];
        if (l === undefined || r === undefined || l * r <= 0) return 0;
        const [hl, hr] = [p[0] - pts[k - 1][0], pts[k + 1][0] - p[0]];
        return Math.sign(l) * Math.min(Math.abs(l), Math.abs(r), Math.abs(l * hr + r * hl) / (hl + hr) / 2) * 2;
      });
      const still = (k) => pts[k][1] === scale && pts[k + 1][1] === scale;
      for (let k = 0; k < slope.length;) {
        const [first, stopped] = [k, still(k)];
        let d = `M${n(pts[k][0])} ${n(pts[k][1])}`;
        for (; k < slope.length && still(k) === stopped; k++) {
          const [[x0, y0], [x1, y1]] = [pts[k], pts[k + 1]];
          const h = (x1 - x0) / 3;
          if (!stopped) d += y0 === y1 && !tan[k] && !tan[k + 1] ? `H${n(x1)}` : `C${n(x0 + h)} ${n(y0 + tan[k] * h)} ${n(x1 - h)} ${n(y1 - tan[k + 1] * h)} ${n(x1)} ${n(y1)}`;
        }
        if (stopped) out.off += `${d}H${n(pts[k][0])}`;
        else {
          out.line += d;
          out.area += `${d}V${scale}H${n(pts[first][0])}z`;
        }
      }
    }
    i = end;
  }
  return out;
}

/* Sfumatura verticale con i colori delle fasce: il passaggio da uno all'altro sta attorno a 40 e 70 Hz. */
function bandGradient(scale) {
  const stops = [["low", 28], ["medium", 52], ["medium", 58], ["high", 82]].map(([band, hz]) => `<stop class="${band}" offset="${(hz / scale).toFixed(3)}"/>`).join("");
  return `<defs><linearGradient id="fqg" gradientUnits="userSpaceOnUse" x1="0" y1="${scale}" x2="0" y2="0">${stops}</linearGradient></defs>`;
}

const hzText = (v) => String(Math.round(v * 10) / 10).replace(".", ",");

/* Righe del grafico, oggi in alto: stessi giorni degli sbrinamenti. hz = null se il giorno non è ancora stato letto. */
function frequencyRows(attributes, defrostAttributes, today) {
  const days = Object.fromEntries(((attributes && attributes.days) || []).filter((d) => d && d.date).map((d) => [d.date, d]));
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  return defrostRows(defrostAttributes, today).map((r) => {
    const d = days[r.day] || {};
    const hz = Array.isArray(d.hz) ? d.hz.map(num) : null;
    const known = (hz || []).filter((v) => v !== null);
    return { ...r, hz, max: known.length ? Math.max(...known) : null, cycles: num(d.cycles), low: num(d.hours_low), medium: num(d.hours_medium), high: num(d.hours_high) };
  });
}

const HOUR_AXIS = [0, 6, 12, 18, 24].map((h) => `<span style="left:${(h / 24) * 100}%">${h}</span>`).join("");
const hasFrequency = (st) => !!(st && st.state !== "unavailable" && st.attributes && Array.isArray(st.attributes.days));
const hasDefrosts = (st) => !!(st && st.state !== "unavailable" && st.attributes && Array.isArray(st.attributes.episodes));

/* Tratti in cui la pompa fa acqua sanitaria, dallo storico della funzione operativa: giorno -> [[da, a]] in minuti. */
const DHW_STATES = ["dhw", "thermal_disinfection"];
function dhwByDay(history, timeZone, until) {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const out = {};
  const list = history || [];
  for (let i = 0; i < list.length; i++) {
    if (!DHW_STATES.includes(list[i].s)) continue;
    let t = list[i].lu * 1000;
    const end = i + 1 < list.length ? list[i + 1].lu * 1000 : until;
    while (t < end) {
      const day = fmt.format(new Date(t));
      const from = nowMinutes(timeZone, new Date(t));
      const next = t + (1440 - from) * 60000;
      const to = end >= next ? 1440 : nowMinutes(timeZone, new Date(end));
      if (to > from) (out[day] = out[day] || []).push([from, to]);
      t = next;
    }
  }
  return out;
}

/* Grafico di 6 giorni con gli sbrinamenti sopra, sulla stessa scala delle ore. Vuoto senza lo storico della frequenza. */
function frequencySection(st, defrostSt, today, now, last24, dhw) {
  if (!hasFrequency(st)) return "";
  const withDefrosts = hasDefrosts(defrostSt);
  const rows = frequencyRows(st.attributes, withDefrosts ? defrostSt.attributes : null, today);
  const scale = Math.max(HZ_SCALE, ...rows.map((r) => Math.ceil((r.max || 0) / 10) * 10));
  const pct = (min) => (min / 14.4).toFixed(3);
  let gaps = false;
  const lines = rows.map((r, i) => {
    /* Un giorno passato finisce alle 24: se i dati si fermano prima, il resto è un buco. Oggi invece deve ancora arrivare. */
    const full = i && r.hz ? r.hz.concat(Array(Math.max(0, HZ_SLOTS - r.hz.length)).fill(null)) : r.hz;
    const curve = r.max === null ? frequencyCurve(null, scale) : frequencyCurve(full, scale);
    gaps = gaps || curve.gaps.length > 0;
    const water = (dhw && dhw[r.day]) || [];
    const blue = water.length && curve.area ? `<clipPath id="fqc${i}">${water.map(([a, b]) => `<rect x="${a}" y="-4" width="${b - a}" height="${scale + 4}"/>`).join("")}</clipPath><g clip-path="url(#fqc${i})"><path class="wt" fill="url(#fqw)" d="${curve.area}"/></g>` : "";
    const paths = `${i ? "" : bandGradient(scale) + `<defs><linearGradient id="fqw" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#0369a1"/></linearGradient></defs>`}${curve.area ? `<path class="ar" fill="url(#fqg)" d="${curve.area}"/>` : ""}${curve.off ? `<path class="ln off" d="${curve.off}"/>` : ""}${blue}${curve.line ? `<path class="ln" d="${curve.line}"/>` : ""}`;
    const holes = curve.gaps.map(([from, to]) => `<s class="gap" style="left:${pct(from)}%;width:${pct(to - from)}%"></s>`).join("");
    const marks = withDefrosts ? r.marks.map((x) => `<i style="left:${pct(x.from)}%;width:${pct(x.to - x.from)}%" title="Sbrinamento ${esc(x.text)}"></i>`).join("") : "";
    const load = r.max === null ? (r.hz ? "frequenza senza dati" : "frequenza non ancora letta") : r.max < HZ_RUNNING ? "compressore sempre fermo" : `massimo ${hzText(r.max)} Hz`;
    const defrosts = !withDefrosts ? "" : `; sbrinamenti: ${r.count === null ? "non ancora letti" : r.marks.length ? r.marks.map((x) => x.text).join(", ") : "nessuno"}`;
    const note = r.max === null ? `<em>${r.hz ? "nessun dato" : "non ancora letto"}</em>` : "";
    return `<div class="fr"><span>${r.label}</span><div class="ys" aria-hidden="true"><span>${scale}</span><span>0</span></div>
<div class="pl" data-row="${i}" role="img" aria-label="${esc(`${r.full}: ${load}${defrosts}`)}"><svg viewBox="0 0 1440 ${scale}" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>${holes}${note}${marks}${i === 0 ? `<u class="now" style="left:${pct(now)}%"></u>` : ""}<u class="xh" hidden></u></div>${withDefrosts ? `<b>${r.count === null ? "–" : r.count}</b>` : ""}</div>`;
  }).join("");
  const bands = HZ_BANDS.map(([band, , range]) => `<span><s class="${band}"></s>${range}</span>`).join("");
  const count = withDefrosts && last24 !== null && last24 !== undefined ? `<span class="n24">Sbrinamenti in 24 ore <b>${last24}</b></span>` : "";
  return `<div class="box fq${withDefrosts ? " wd" : ""}"><div class="dh"><div><h4>Frequenza inverter</h4><span class="ro" data-text="Hz, medie di 5 minuti">Hz, medie di 5 minuti</span></div>${count}</div>${lines}<div class="fr ax"><span></span><span></span><div class="dx" aria-hidden="true">${HOUR_AXIS}</div></div><div class="lg">${bands}${dhw && Object.keys(dhw).length ? `<span><s class="wat"></s>acqua sanitaria</span>` : ""}${withDefrosts ? `<span><s class="ice"></s>sbrinamenti</span>` : ""}${gaps ? `<span><s class="gap"></s>senza dati</span>` : ""}</div></div>`;
}

/* Ore di funzionamento per fascia: una barra lunga 24 ore per giorno, con ore totali e cicli. hours = valori delle ultime 24 ore. */
function bandSection(st, today, hours) {
  if (!hasFrequency(st)) return "";
  const rows = frequencyRows(st.attributes, null, today).map((r) => {
    const parts = HZ_BANDS.map(([band, name]) => [band, name, r[band]]).filter((x) => x[2] > 0);
    const known = r.low !== null || r.medium !== null || r.high !== null;
    const total = Math.min(24, parts.reduce((sum, x) => sum + x[2], 0));
    const said = !known ? "nessun dato" : parts.length ? parts.map((x) => `${x[1].toLowerCase()} ${hzText(x[2])} ore`).join(", ") : "compressore sempre fermo";
    const bar = parts.map(([band, name, h]) => `<i class="${band}" style="width:${(Math.min(h, 24) / 0.24).toFixed(2)}%" title="${name}: ${hzText(h)} h"></i>`).join("");
    return `<div class="hr"><span>${r.label}</span><div class="hb${known ? "" : " nd"}" role="img" aria-label="${esc(`${r.full}: ${said}`)}">${bar}</div><b>${known ? `${hzText(total)}<small> h</small>` : "–"}</b><b>${r.cycles === null ? "–" : r.cycles}</b></div>`;
  }).join("");
  const sums = HZ_BANDS.map(([band, name]) => {
    const v = hours && hours[band];
    return v === null || v === undefined ? "" : `<span><s class="${band}"></s>${name} <b>${hzText(v)} h</b></span>`;
  }).join("");
  return `<div class="box"><div class="hr hh"><h4>Ore per frequenza</h4><span>in marcia</span><span>cicli</span></div>${rows}${sums ? `<div class="lg r"><span>Ultime 24 ore:</span>${sums}</div>` : ""}</div>`;
}

const CMP_STYLE = `
:host{display:block;container-type:inline-size}
*{box-sizing:border-box}
ha-card{--ink:var(--primary-text-color,#1f2937);--sub:var(--secondary-text-color,#5b6470);--line:color-mix(in srgb,var(--ink) 14%,transparent);--grid:color-mix(in srgb,var(--ink) 9%,transparent);--fill:color-mix(in srgb,var(--ink) 4%,transparent);--low:#fb923c;--medium:#d9480f;--high:#7c2d12;--curve:#7c2d12;--ice:#16a34a;--ok:#15803d;--warn:#b45309;color:var(--ink);padding:10px;display:flex;flex-direction:column;gap:8px;font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif);font-variant-numeric:tabular-nums}
ha-card.dark{--ink:var(--primary-text-color,#e5e7eb);--sub:var(--secondary-text-color,#9ca3af);--low:#9a4212;--medium:#f97316;--high:#fdba74;--curve:#fed7aa;--ice:#16a34a;--ok:#22c55e;--warn:#fbbf24;background:var(--ha-card-background,#111418)}
h4{margin:0;font-size:13px;font-weight:600;color:var(--ink)}
.box,.t{background:var(--fill);border:1px solid var(--line);border-radius:12px;padding:8px 10px}
.al{display:flex;align-items:center;justify-content:center;gap:8px;padding:9px 12px;border-radius:12px;background:color-mix(in srgb,var(--warn) 13%,transparent);font-size:13px;font-weight:600}
.al svg{flex:none;width:18px;height:18px;color:var(--warn)}
.row{display:flex;flex-wrap:wrap;justify-content:space-around;gap:6px 12px;font-size:11px;color:var(--sub);text-align:center}
.row b{display:block;font-size:14px;color:var(--ink);font-weight:600}
.grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}
.t{grid-column:span 2;padding:8px 6px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}
.n1 .t{grid-column:1/-1}
.n2 .t,.n4 .t,.n5 .t:nth-child(n+4){grid-column:span 3}
.t h4{line-height:1.25}
.t h4,.t .lab{text-wrap:balance}
.t>.v,.t>.ring{margin:auto 0}
@supports (grid-template-rows:subgrid){.t{display:grid;grid-row:span 3;grid-template-rows:subgrid;grid-template-columns:minmax(0,1fr);justify-items:center;row-gap:4px}}
@container (max-width:350px){.t h4{font-size:12px}.t{padding:8px 4px}}
.t .v{font-size:26px;font-weight:300;line-height:1.15;white-space:nowrap}
.t .v small{font-size:13px;color:var(--sub);margin-left:2px}
.t .lab{font-size:11px;color:var(--sub);line-height:1.3}
.ring{position:relative;width:72px;height:72px}
.ring svg{display:block;width:100%;height:100%;transform:rotate(-90deg)}
.ring circle{fill:none;stroke-width:9;stroke:var(--line)}
.ring circle+circle{stroke:var(--c);stroke-linecap:round}
.ring .v{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:20px}
.ring .v small{font-size:11px;margin-left:1px}
.dh{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:8px;font-size:11px;color:var(--sub)}
.dh b{font-size:14px;color:var(--ink);font-weight:600}
.n24{text-align:right}
.dr{display:grid;grid-template-columns:44px minmax(0,1fr) 20px;gap:8px;align-items:center;min-height:20px;font-size:11px;color:var(--sub)}
.dr>b,.fr>b,.hr>b{text-align:right;font-size:13px;font-weight:600;color:var(--ink)}
.dt,.pl{position:relative;border-right:1px solid var(--line);background-image:linear-gradient(90deg,var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--grid) 1px,transparent 1px);background-size:25% 100%,calc(100% / 24) 100%}
.dt{height:14px}
.dt i{position:absolute;top:0;bottom:0;min-width:3px;border-radius:1px;background:var(--ice)}
.dx{position:relative;height:14px;font-size:10px}
.dx span{position:absolute;transform:translateX(-50%)}
.dx span:first-child{transform:none}
.dx span:last-child{transform:translateX(-100%)}
.fr{display:grid;grid-template-columns:40px 20px minmax(0,1fr);gap:4px;align-items:center;font-size:11px;color:var(--sub);margin-bottom:7px}
.wd .fr{grid-template-columns:40px 20px minmax(0,1fr) 20px}
.fr.ax{margin-bottom:0}
.ys{align-self:stretch;display:flex;flex-direction:column;justify-content:space-between;text-align:right;font-size:9px;line-height:1}
.pl{height:42px;border-top:1px solid var(--grid);border-bottom:1px solid var(--line);touch-action:pan-y}
.pl svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.ar{fill-opacity:.9}
.ln{fill:none;stroke:var(--curve);stroke-width:1.2;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
.ln.off{stroke:var(--sub);stroke-opacity:.7;stroke-linecap:butt}
.pl .gap{position:absolute;top:0;bottom:0}
.pl em{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-style:normal}
.pl i{position:absolute;top:-2px;bottom:0;min-width:1.5px;background:linear-gradient(var(--ice) 25%,color-mix(in srgb,var(--ice) 45%,transparent))}
.pl i::before,.lg s.ice::before{content:"";position:absolute;left:50%;top:-2px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--ice)}
.pl u{position:absolute;top:-3px;bottom:-3px;width:1.5px;margin-left:-.75px;background:var(--ink);pointer-events:none}
.pl u.xh{width:1px;opacity:.6}
.pl u[hidden]{display:none}
.low{stop-color:var(--low);background:var(--low)}.medium{stop-color:var(--medium);background:var(--medium)}.high{stop-color:var(--high);background:var(--high)}.ice{background:var(--ice)}
.wat{background:linear-gradient(#0369a1,#7dd3fc)}.wt{fill-opacity:.95}
.gap{background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--ink) 26%,transparent) 0 1px,color-mix(in srgb,var(--ink) 6%,transparent) 1px 4px)}
.lg{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 12px;margin-top:8px;font-size:11px;color:var(--sub)}
.lg.r{justify-content:flex-end}
.lg span{display:inline-flex;align-items:center;gap:5px}
.lg b{color:var(--ink);font-weight:600}
.lg s{width:10px;height:10px;border-radius:2px}
.lg s.ice{position:relative;width:1.5px;height:12px;margin:0 2px;border-radius:0}
.hr{display:grid;grid-template-columns:40px minmax(0,1fr) 52px 28px;gap:8px;align-items:center;min-height:22px;font-size:11px;color:var(--sub)}
.hr small{font-size:11px;font-weight:400;color:var(--sub)}
.hh{margin-bottom:2px}
.hh h4{grid-column:1/3}
.hh span{text-align:right;white-space:nowrap}
.hb{display:flex;gap:2px;height:10px;border-radius:3px;overflow:hidden;background:var(--line)}
.hb.nd{background:none;border:1px dashed var(--line)}
.hb i{display:block;height:100%}
.warn{font-size:13px;color:var(--sub)}
`;

class KronotermCompressorCard extends BaseElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  static getStubConfig() { return {}; }

  setConfig(config) {
    this._config = config || {};
    this.shadowRoot.innerHTML = `<style>${CMP_STYLE}${HEAD_STYLE}</style><ha-card></ha-card>`;
    this._card = this.shadowRoot.querySelector("ha-card");
    this._html = null;
    for (const type of ["pointermove", "pointerdown", "pointerleave"]) this._card.addEventListener(type, (e) => this._readout(e));
    if (this._hass) this._render();
  }

  getCardSize() { return 12; }

  set hass(h) { this._hass = h; if (this._config) this._render(); }
}
/* Storico della funzione operativa, al massimo una lettura ogni 5 minuti o al cambio di funzione. */
KronotermCompressorCard.prototype._loadDhw = function (slot) {
  const h = this._hass;
  if (!h || !h.callWS || !h.entities || this._dhwBusy) return;
  const id = Object.keys(h.entities).find((k) => h.entities[k].platform === "kronoterm" && h.entities[k].translation_key === "working_function");
  if (!id || !h.states[id]) return;
  const key = `${slot}|${h.states[id].state}`;
  if (key === this._dhwKey) return;
  this._dhwKey = key;
  this._dhwBusy = true;
  const zone = h.config && h.config.time_zone;
  h.callWS({ type: "history/history_during_period", start_time: new Date(Date.now() - 6 * 86400000).toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true })
    .then((r) => {
      this._dhw = dhwByDay(r && r[id], zone, Date.now());
      this._dhwBusy = false;
      this._render();
    })
    .catch(() => { this._dhwBusy = false; });
};
KronotermCompressorCard.prototype._find = KronotermScheduleCard.prototype._find;
KronotermCompressorCard.prototype._findAny = KronotermScheduleCard.prototype._findAny;
KronotermCompressorCard.prototype._num = KronotermScheduleCard.prototype._num;
KronotermCompressorCard.prototype._statusEntity = KronotermScheduleCard.prototype._statusEntity;

/* Anello del carico, con il colore della fascia (il 100 % vale almeno 100 Hz, quindi le soglie coincidono). */
function loadRing(pct, text) {
  const v = Math.max(0, Math.min(100, pct));
  const round = 2 * Math.PI * 44;
  return `<div class="ring" style="--c:var(--${hzBand(v) || "low"})"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/>${v > 0 ? `<circle cx="50" cy="50" r="44" stroke-dasharray="${((round * v) / 100).toFixed(1)} ${round.toFixed(1)}"/>` : ""}</svg><div class="v">${text}<small>%</small></div></div>`;
}

/* Ora e frequenza sotto il puntatore (o il dito), scritte accanto al titolo del grafico. */
KronotermCompressorCard.prototype._readout = function (e) {
  const out = this._card.querySelector(".ro");
  if (!out) return;
  this._card.querySelectorAll(".xh").forEach((x) => { x.hidden = true; });
  const plot = e.type === "pointerleave" ? null : e.target.closest(".pl");
  const row = plot && this._rows && this._rows[Number(plot.dataset.row)];
  if (!row) { out.textContent = out.dataset.text; return; }
  const box = plot.getBoundingClientRect();
  const slot = Math.max(0, Math.min(HZ_SLOTS - 1, Math.floor(((e.clientX - box.left) / box.width) * HZ_SLOTS)));
  const v = row.hz ? row.hz[slot] : null;
  const line = plot.querySelector(".xh");
  line.style.left = `${((slot + 0.5) / HZ_SLOTS) * 100}%`;
  line.hidden = false;
  out.textContent = `${row.label}, ${fmt(slot * HZ_STEP)}: ${v === null || v === undefined ? "nessun dato" : `${hzText(v)} Hz`}`;
};

/* Compressore: prende il colore del riquadro, verde quando è in funzione. */
const COMPRESSOR = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8.5C6 5 8.5 3.5 12 3.5S18 5 18 8.5V17a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 17zM6 9h12M8.5 19.5v2M15.5 19.5v2M18 12.5h3M3 15.5h3M12.800 11l-2.300 3.200h3l-2.300 3"/></svg>';

/* Potenza in W di un sensore scelto dall'utente. null se il sensore manca, non ha un numero o la sua unità non è W o kW.
   fallback: unità da usare quando il sensore non la dice. */
function powerW(st, fallback) {
  const v = st && String(st.state).trim() !== "" ? Number(st.state) : NaN;
  const k = { w: 1, kw: 1000 }[String((st && st.attributes && st.attributes.unit_of_measurement) || fallback || "").trim().toLowerCase()];
  return k && Number.isFinite(v) ? v * k : null;
}

/* Consumo, potenza resa e COP: quello che manca si ricava dagli altri due, se ci sono. */
KronotermCompressorCard.prototype._power = function (ownId = this._config.power_entity) {
  const f = (k) => this._findAny("sensor", k);
  const unitOf = (st, d) => (st && st.attributes && st.attributes.unit_of_measurement) || d;
  const capSt = f("current_heating_cooling_capacity");
  const cap = this._num(capSt);
  const copSt = f("cop_value");
  let cop = this._num(copSt);
  /* Consumo: prima il sensore scelto dall'utente (contatore o pinza), se ha un valore; poi quello della pompa;
     se manca lo ricavo da potenza resa / COP. Nel cloud il sensore è già calcolato così dall'integrazione. */
  const ownSt = (ownId && this._hass.states[ownId]) || null;
  const ownW = powerW(ownSt, "W");
  const own = ownW !== null;
  const pwSt = own ? ownSt : f(["current_heating_cooling_power", "calculated_power_capacity_cop"]) || ownSt;
  let pw = own ? ownW : pwSt === ownSt ? null : this._num(pwSt);
  let pwUnit = own ? "W" : unitOf(pwSt, "W");
  if (pw === null && cap !== null && cop !== null) {
    pw = cop > 0 ? (String(unitOf(capSt, "W")).toLowerCase() === "kw" ? cap * 1000 : cap) / cop : 0;
    pwUnit = "W";
  }
  if (cop === null && cap !== null && pw !== null && pw > 0) {
    const capW = String(unitOf(capSt, "W")).toLowerCase() === "kw" ? cap * 1000 : cap;
    const pwW = String(pwUnit).toLowerCase() === "kw" ? pw * 1000 : pw;
    cop = capW / pwW;
  }
  return { capSt, cap, copSt, cop, pwSt, pw, pwUnit, own };
};

KronotermCompressorCard.prototype._render = function () {
  const f = (k) => this._findAny("sensor", k);
  const nf = (v) => String(Number(v.toFixed(1))).replace(".", ",");
  const unitOf = (st, d) => (st && st.attributes && st.attributes.unit_of_measurement) || d;
  const loadSt = f("hp_load");
  const load = this._num(loadSt);
  const fnSt = this._statusEntity();
  const runSt = this._find("binary_sensor", "compressor_running");
  const st = compressorStatus(load, fnSt ? fnSt.state : "", runSt ? runSt.state : "");

  const { capSt, cap, copSt, cop, pwSt, pw, pwUnit } = this._power();
  const pwT = fmtPower(pw, pwUnit);
  const capT = fmtPower(cap, unitOf(capSt, "W"));

  const small = (label, v, unit) => (v === null ? "" : `<div>${label}<b>${nf(v)}${unit ? " " + unit : ""}</b></div>`);
  /* Colonna solo se il sensore esiste; se esiste ma non ha un valore, "–". */
  const stat = (name, sensor, unit) => sensor && [name, this._num(sensor), unit];
  const hrH = this._num(f("operating_hours_compressor_heating"));
  const hrD = this._num(f("operating_hours_compressor_dhw"));
  const act = this._num(f("compressor_activations_heating"));
  const bottom = small("Ore comp. risc.", hrH, "h") + small("Ore comp. acs", hrD, "h") + small("Avvii risc.", act, "");

  const tile = (name, body, lab) => `<div class="t"><h4>${name}</h4>${body}${lab ? `<div class="lab">${lab}</div>` : ""}</div>`;
  const val = (x) => (x ? `<div class="v">${x.n}<small>${x.u}</small></div>` : `<div class="v">N/A</div>`);
  /* Carico: quello misurato dalla pompa; se manca, la stima dalla frequenza dell'inverter, e lo dico nel titolo. */
  const estSt = f("estimated_load");
  const est = this._num(estSt);
  const estimated = load === null && est !== null;
  const shown = estimated ? est : load;
  const ring = shown === null ? `<div class="v">N/A</div>` : loadRing(shown, String(Math.round(shown)));
  const cycSt = f("compressor_cycles_24h");
  const cyc = this._num(cycSt);
  const mean = durationParts(this._num(f("compressor_avg_cycle_minutes_24h"))).map(([n, u]) => `${n}\u00a0${u}`).join("\u00a0");
  /* Carico, consumo e cicli contano sempre: se il sensore c'è ma non ha un valore restano con N/A.
     Potenza resa e COP ci sono solo con un numero: il cloud oggi non li pubblica, Modbus sì. */
  const tiles = [];
  if (loadSt || estSt) tiles.push(tile(estimated ? "Carico stimato" : "Carico compressore", ring, estimated ? "dalla frequenza dell'inverter" : est !== null ? `stima dalla frequenza: ${nf(est)} %` : ""));
  if (pwSt || pwT) tiles.push(tile("Consumo istantaneo", val(pwT), "potenza elettrica ora"));
  if (cycSt) tiles.push(tile("Cicli in 24 ore", `<div class="v">${cyc === null ? "N/A" : nf(cyc)}</div>`, mean ? `durata media ${mean}` : ""));
  if (capT) tiles.push(tile("Potenza resa", val(capT), "calore prodotto ora"));
  if (cop !== null) tiles.push(tile("COP istantaneo", `<div class="v">${nf(cop)}</div>`, "resa ÷ consumo"));
  const zone = this._hass.config && this._hass.config.time_zone;
  const today = todayIso(zone);
  const hzSt = f("inverter_history");
  const dfSt = f("defrost_history");
  const last24 = this._num(f("defrosts_24h"));
  const hours = Object.fromEntries(HZ_BANDS.map(([band]) => [band, this._num(f(`compressor_hours_${band}_24h`))]));
  /* Gli sbrinamenti stanno sul grafico; la loro sezione serve solo quando il grafico non c'è. */
  /* Le curve hanno migliaia di punti e hass cambia di continuo: le ricalcolo solo se cambia qualcosa che mostrano. */
  const now = nowMinutes(zone);
  this._loadDhw(Math.floor(now / 5));
  const seen = [hzSt, dfSt, today, now, last24, this._dhw, ...Object.values(hours)];
  if (!this._seen || seen.some((x, i) => x !== this._seen[i])) {
    this._seen = seen;
    this._history = hasFrequency(hzSt) ? frequencySection(hzSt, dfSt, today, now, last24, this._dhw) + bandSection(hzSt, today, hours) : defrostSection(dfSt, today, last24);
    this._rows = hasFrequency(hzSt) ? frequencyRows(hzSt.attributes, null, today) : null;
  }
  const history = this._history;
  const alerts = [["compressor_high_load_alert", "Carico alto da almeno 3 ore"], ["compressor_short_cycles_alert", "Troppi cicli brevi nelle ultime 24 ore"]]
    .filter(([key]) => { const a = this._find("binary_sensor", key); return a && a.state === "on"; })
    .map(([, text]) => `<div class="al"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 16H3zM12 10v5M12 17.2v.3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>${text}</div>`).join("");
  const title = this._config.title;
  const any = loadSt || capSt || copSt || pwSt || runSt || estSt || hzSt;
  const head = cardHead(any ? {
    icon: COMPRESSOR, title: title || st.text, lines: [title && st.text, st.fn], acc: st.on ? "on" : "",
    stats: [
      [...(stat("Ingresso", f("temperature_compressor_inlet"), "°C") || []), "gas in entrata"],
      [...(stat("Uscita", f("temperature_compressor_outlet"), "°C") || []), "gas, non acqua"],
      stat("Inverter", f(["inverter_frequency", "inverter_history"]), "Hz"),
    ],
  } : { icon: COMPRESSOR, title: title || "Compressore" });
  const html = `${head}${any ? `${alerts}${tiles.length ? `<div class="grid n${tiles.length}">${tiles.join("")}</div>` : ""}${bottom ? `<div class="box"><div class="row">${bottom}</div></div>` : ""}${history}` : `<div class="warn">Non trovo i sensori del compressore Kronoterm.</div>`}`;
  if (this._card.classList) this._card.classList.toggle("dark", !!(this._hass.themes && this._hass.themes.darkMode));
  /* Home Assistant chiama hass a ogni cambio di stato della casa: ridisegno solo se qui è cambiato qualcosa. */
  if (html !== this._html) this._card.innerHTML = this._html = html;
};

if (typeof customElements !== "undefined" && !customElements.get("kronoterm-compressor-card")) {
  customElements.define("kronoterm-compressor-card", KronotermCompressorCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "kronoterm-compressor-card",
    name: "Kronoterm - compressore",
    description: "Carico del compressore, consumo istantaneo, potenza resa e COP, con frequenza dell'inverter, cicli e sbrinamenti degli ultimi 6 giorni.",
  });
}


/* ---------- scheda scorciatoie (come "Scorciatoie" del portale) ---------- */

const SC_ICON = {
  power: '<path d="M12 3v9M6.5 6.5a8 8 0 1 0 11 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  antileg: '<path d="M7 20V9c0-3 2-5 5-5h5v3h-5c-1 0-2 1-2 2v11z" fill="currentColor"/><path d="M18 11c-2 3-3 4-3 6a3 3 0 0 0 6 0c0-2-1-3-3-6z" fill="currentColor" opacity=".8"/>',
  fast: '<path d="M12 3c2 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-3 2-5 1 2 1 3 2 3 1-2 1-5 1-8z" fill="currentColor"/>',
  circ: '<path d="M5 12a7 7 0 0 1 12-5M19 12a7 7 0 0 1-12 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M17 3v4h-4M7 21v-4h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  holiday: '<rect x="4" y="8" width="16" height="12" rx="2" fill="currentColor"/><path d="M9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" fill="none" stroke="currentColor" stroke-width="2"/>',
  extra: '<path d="M10 4c2 3 4 5 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 1 1 1 2 2 2z" fill="currentColor"/><path d="M18 14v6M15 17h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  reserve: '<path d="M10 4c2 3 4 5 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 1 1 1 2 2 2z" fill="currentColor"/><path d="M15.5 15.5l5 5M20.5 15.5l-5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  heat: '<path d="M7 4c-2 2 2 3 0 6M12 4c-2 2 2 3 0 6M17 4c-2 2 2 3 0 6M4 16h16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  off: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M7 7l10 10" stroke="currentColor" stroke-width="2.2"/>',
  cool: '<path d="M12 3v18M4 7.5l16 9M4 16.5l16-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
};

/* Gruppi e pulsanti: (chiave traduzione, dominio, icona, etichetta). Un pulsante compare solo se l'entità esiste. */
const SC_GROUPS = [
  ["Pompa di calore", [["heatpump_switch", "switch", "power", "Accendi / spegni pompa di calore", true]]],
  ["Acqua calda sanit.", [
    [["antilegionella_switch", "dhw_antilegionella"], "switch", "antileg", "Antilegionella"],
    [["fast_heating_switch"], "switch", "fast", "Rapido riscaldamento acqua"],
    [["dhw_circulation_switch"], "switch", "circ", "Circolazione acqua sanitaria"],
    [["dhw_holiday"], "switch", "holiday", "Modalità vacanza"],
    [["dhw_luxury_shower"], "switch", "fast", "Doccia comfort"],
  ]],
  ["Fonti di calore", [
    [["additional_source_switch"], "switch", "extra", "Fonte aggiuntiva"],
    [["reserve_source_switch", "dhw_reserve_source"], "switch", "reserve", "Fonte di riserva"],
  ]],
];

const SC_STYLE = `
:host{display:block}
*{box-sizing:border-box}
ha-card{background:#111418;color:#fff;padding:10px;display:flex;flex-wrap:wrap;gap:8px;font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
h2{margin:0;font-size:15px;font-weight:600;color:#e5e7eb;flex-basis:100%}
.warn{flex-basis:100%}
.grp{flex:1 1 200px;background:#1b1f25;border:1px solid #2b3139;border-radius:12px;padding:8px 6px}
.grp>.gn{font-size:11px;color:#9ca3af;text-align:center;margin-bottom:6px}
.btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.sc{width:92px;background:transparent;border:0;color:#d1d5db;display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;font-size:11px;line-height:1.2;padding:2px}
.sc .ic{width:46px;height:46px;border-radius:50%;background:radial-gradient(circle at 50% 35%,#4b5563,#1f2937);border:3px solid #6b7280;display:flex;align-items:center;justify-content:center;color:#9ca3af}
.sc .ic svg{width:24px;height:24px}
.sc[aria-pressed=true] .ic{border-color:#38bdf8;color:#38bdf8;box-shadow:0 0 8px rgba(56,189,248,.6)}
.sc:disabled{opacity:.4;cursor:default}
.warn{font-size:13px;color:#9ca3af}
`;

class KronotermShortcutsCard extends BaseElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  static getStubConfig() { return {}; }

  setConfig(config) {
    cancelConfirm(this);
    this._config = config || {};
    this.shadowRoot.innerHTML = `<style>${SC_STYLE}</style><ha-card></ha-card>`;
    this._card = this.shadowRoot.querySelector("ha-card");
    this._card.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-e]");
      if (b && !b.disabled) this._press(b.dataset.e, b.dataset.confirm === "1");
    });
    if (this._hass) this._render();
  }

  getCardSize() { return 4; }

  disconnectedCallback() { cancelConfirm(this); }

  set hass(h) { this._hass = h; if (this._config) this._render(); }
}
KronotermShortcutsCard.prototype._find = KronotermScheduleCard.prototype._find;

KronotermShortcutsCard.prototype._press = async function (id, confirm) {
  const st = this._hass.states[id];
  if (!st) return;
  const on = st.state === "on";
  if (confirm && on && !(await askConfirm(this, {
    title: "Spegnere la pompa di calore?",
    text: "La pompa si ferma finché non la riaccendi.",
    confirmLabel: "Spegni",
    trigger: `button[data-e="${id}"]`,
    valid: () => (this._hass.states[id] || {}).state === "on",
  }))) return;
  this._hass.callService("switch", on ? "turn_off" : "turn_on", { entity_id: id });
};

KronotermShortcutsCard.prototype._render = function () {
  cancelConfirm(this, true);
  const groups = SC_GROUPS.map(([name, items]) => {
    const btns = items.map(([keys, dom, icon, label, confirm]) => {
      const list = Array.isArray(keys) ? keys : [keys];
      let st = null;
      for (const k of list) { st = this._find(dom, k); if (st) break; }
      if (!st) return "";
      // "unknown" means the cloud does not publish the state: the command still works
      const unavailable = st.state === "unavailable";
      return `<button class="sc" data-e="${st.entity_id}"${confirm ? ' data-confirm="1"' : ""} aria-pressed="${st.state === "on"}" ${unavailable ? "disabled" : ""} aria-label="${esc(label)}${st.state === "on" ? ", attivo" : ""}"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">${SC_ICON[icon]}</svg></span>${esc(label)}</button>`;
    }).join("");
    return btns ? `<div class="grp"><div class="gn">${name}</div><div class="btns">${btns}</div></div>` : "";
  }).join("");
  const reg = this._find("select", "system_regime");
  let regime = "";
  if (reg && reg.attributes && Array.isArray(reg.attributes.options)) {
    const map = { heat: ["heat", "Riscaldamento"], off: ["off", "OFF"], cool: ["cool", "Raffrescamento"] };
    const opts = reg.attributes.options.filter((o) => map[o]);
    regime = `<div class="grp"><div class="gn">Regime riscaldamento / OFF / raffrescamento</div><div class="btns">${opts.map((o) => `<button class="sc" data-r="${o}" aria-pressed="${reg.state === o}" aria-label="${map[o][1]}"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">${SC_ICON[map[o][0]]}</svg></span>${map[o][1]}</button>`).join("")}</div></div>`;
  }
  this._card.innerHTML = `${this._config.title ? `<h2>${esc(this._config.title)}</h2>` : ""}${groups}${regime}${groups || regime ? "" : '<div class="warn">Non trovo scorciatoie Kronoterm.</div>'}`;
  this._card.querySelectorAll("button[data-r]").forEach((b) => b.addEventListener("click", async () => {
    const option = b.dataset.r;
    const now = () => (this._hass.states[reg.entity_id] || {}).state;
    if (option === "off" && now() !== "off" && !(await askConfirm(this, {
      title: "Mettere il regime su OFF?",
      text: "La pompa non scalda né raffresca finché non scegli di nuovo un regime.",
      confirmLabel: "Metti su OFF",
      trigger: 'button[data-r="off"]',
      valid: () => now() !== "off" && now() !== "unavailable",
    }))) return;
    this._hass.callService("select", "select_option", { entity_id: reg.entity_id, option });
  }));
};

if (typeof customElements !== "undefined" && !customElements.get("kronoterm-shortcuts-card")) {
  customElements.define("kronoterm-shortcuts-card", KronotermShortcutsCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "kronoterm-shortcuts-card",
    name: "Kronoterm - scorciatoie",
    description: "Pompa on/off, antilegionella, riscaldamento rapido, circolazione, fonti di calore e regime, come nel portale Kronoterm.",
  });
}

/* ---------- scheda principale "Base": disegni ---------- */

/* Disegni vettoriali originali, generati qui e senza file esterni. scene(aspetto, prefisso) restituisce l'SVG;
   il prefisso rende unici gli id quando nella stessa scheda ci sono anche le miniature. */
const BASE_ART = (() => {
  const n = (v) => String(Number(Number(v).toFixed(1)));
  const n4 = (v) => Number(v).toFixed(4);
  const pts = (...p) => p.map(([x, y]) => `${n(x)},${n(y)}`).join(" ");
  const times = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join("");
  /* Numeri "casuali" sempre uguali: stelle, bolle e scintille non si spostano a ogni ridisegno. */
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const G = (t, s) => `<g transform="${t}">${s}</g>`;
  /* Parte dell'impianto (dhw, floor): si nasconde se in Home Assistant quel circuito non esiste. */
  const part = (name, s) => `<g class="k-${name}">${s}</g>`;

  const turn = (list, fn) => list.map((a) => fn(a)).join("");
  /* Icone: griglia 24, tratto 1.6, estremi tondi. */
  const ICON = {
    power: '<path d="M12 3.5v8.2M7.4 6.4a7.7 7.7 0 1 0 9.2 0"/>',
    heat: turn([6.5, 12, 17.5], (x) => `<path d="M${x} 4c-2 2.3 2 4.2 0 6.5s2 4.2 0 6.5"/>`) + '<path d="M4 20.5h16"/>',
    tap: '<path d="M3.5 8.6h9.2a5.3 5.3 0 0 1 5.3 5.3v.9h-4.2v-.6a1.6 1.6 0 0 0-1.6-1.6H3.5zM8.6 8.6V4.7M5.6 4.7h6"/><path d="M15.9 17.6c-.9 1.1-1.3 1.7-1.3 2.2a1.3 1.3 0 0 0 2.6 0c0-.5-.4-1.1-1.3-2.2z"/>',
    ice: turn([0, 60, 120, 180, 240, 300], (a) => `<g transform="rotate(${a} 12 12)"><path d="M12 12V3.2M9.7 4.9 12 7.2l2.3-2.3"/></g>`),
    alarm: '<path d="M10.7 4.6 3 18a1.5 1.5 0 0 0 1.3 2.2h15.4A1.5 1.5 0 0 0 21 18L13.3 4.6a1.5 1.5 0 0 0-2.6 0zM12 9.6v4.6M12 17v.1"/>',
    cloud: '<path d="M7 18.8a4.2 4.2 0 0 1-.5-8.4 5.9 5.9 0 0 1 11.3-.8 4.65 4.65 0 0 1-.6 9.2z"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.5 0 2-.9 2-1.8 0-1.3-1-1.5-1-2.6 0-.9.7-1.6 1.7-1.6h2.3a3.5 3.5 0 0 0 3.5-3.5c0-4.2-3.8-7.5-8.5-7.5z"/><path d="M7.6 12.4v.01M9.3 8.4v.01M13.6 7.3v.01M17 9.8v.01" stroke-width="2.2"/>',
    close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    unit: '<path d="M8.5 4h11a.8.8 0 0 1 .8.8v14.4a.8.8 0 0 1-.8.8h-11zM8.5 4 3.7 5.6v12.8L8.5 20M11.5 7.5h6M11.5 10.3h6M11.5 13.1h6M8.5 16.6h11.8"/>',
    bolt: '<path d="M13 3.5 5.5 13.6h5.3l-.9 6.9 7.6-10.2h-5.3z"/>',
    wave: '<path d="M3 12c1.5-8 4.5-8 6 0s4.5 8 6 0 4.5-8 6 0"/>',
    thermo: '<path d="M10 13.7V5.6a2 2 0 0 1 4 0v8.1a3.9 3.9 0 1 1-4 0zM12 9.5v6"/><circle cx="12" cy="17" r=".9"/>',
    out: '<circle cx="12" cy="12" r="3.9"/>' + turn([0, 45, 90, 135, 180, 225, 270, 315], (a) => `<path transform="rotate(${a} 12 12)" d="M12 3v2.2"/>`),
  };
  const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

  /* Sfumature: stops = [posizione, colore, opacità]. */
  const stops = (list) => list.map(([o, c, a]) => `<stop offset="${o}" style="stop-color:${c};stop-opacity:${a}"/>`).join("");
  const lg = (id, list, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
  const rg = (id, list, extra = "") => `<radialGradient id="${id}"${extra && ` ${extra}`}>${stops(list)}</radialGradient>`;
  const blur = (id, m, d) => `<filter id="${id}" x="-${m}%" y="-${m}%" width="${100 + 2 * m}%" height="${100 + 2 * m}%"><feGaussianBlur stdDeviation="${d}"/></filter>`;
  /* Colore dell'unità (body, front, plinth) mescolato con bianco o nero. */
  const mx = (v, o, p) => `color-mix(in srgb,var(--unit-${v}) ${p}%,${o})`;

  const DEFS = [
    lg("sky", [[0, "var(--s0)", 1], [0.45, "var(--s1)", 1], [0.8, "var(--s2)", 1], [1, "var(--s3)", 1]]),
    lg("skyw", [[0, "var(--s1)", 1], [0.6, "var(--s2)", 1], [1, "var(--s3)", 1]]),
    rg("disc", [[0, "var(--d0)", 1], [0.55, "var(--d0)", 1], [1, "var(--d1)", 1]]),
    rg("sun", [[0, "var(--sun)", 0.95], [0.12, "var(--sun)", 0.5], [0.4, "var(--sun)", 0.14], [1, "var(--sun)", 0]]),
    lg("tank", [[0, "#59636f", 1], [0.14, "#d9dfe5", 1], [0.34, "#f6f8fa", 1], [0.62, "#a9b3bd", 1], [0.88, "#606b77", 1], [1, "#3d464f", 1]], 0, 0, 1, 0),
    lg("water", [[0, "#ff8a4c", 1], [0.38, "#e0576a", 1], [0.72, "#3b6fe0", 1], [1, "#1d4fb8", 1]]),
    lg("tube", [[0, "#000", 0.5], [0.25, "#fff", 0.35], [0.5, "#fff", 0], [1, "#000", 0.45]], 0, 0, 1, 0),
    rg("warm", [[0, "#ff9a4a", 0.6], [0.5, "#ff7a2a", 0.2], [1, "#ff7a2a", 0]]),
    rg("aqua", [[0, "#5aa9ff", 0.75], [0.5, "#3b82f6", 0.25], [1, "#3b82f6", 0]]),
    rg("mist", [[0, "#eaf4fb", 0.75], [0.6, "#d6e8f4", 0.25], [1, "#d6e8f4", 0]]),
    rg("spark", [[0, "#ffe2b8", 1], [0.4, "#ff9a4a", 0.8], [1, "#ff7a2a", 0]]),
    lg("wave", [[0, "#ffc48a", 0], [0.55, "#ffa057", 0.95], [1, "#ff6a1f", 0]]),
    lg("vig", [[0, "var(--bg)", 0], [1, "var(--bg)", 1]]),
    rg("shad", [[0, "#000", 0.6], [0.6, "#000", 0.3], [1, "#000", 0]]),
    blur("b1", 100, 1), blur("b2", 50, 2), blur("b4", 60, 4.5),
    lg("icl", [[0, "#f4fbff", 0.95], [1, "#a9dcf7", 0.35]]),
    '<filter id="frost" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55 .4" numOctaves="3" seed="11"/><feColorMatrix values="0 0 0 0 .95  0 0 0 0 .985  0 0 0 0 1  0 0 0 3.4 -1.35"/><feComposite in2="SourceGraphic" operator="in"/></filter>',
    /* unità esterna */
    lg("uB", [[0, mx("body", "#fff", 86), 1], [0.55, "var(--unit-body)", 1], [1, mx("body", "#000", 78), 1]]),
    lg("uT", [[0, mx("body", "#fff", 62), 1], [1, mx("body", "#fff", 84), 1]]),
    lg("uP", [[0, mx("plinth", "#fff", 88), 1], [1, mx("plinth", "#000", 78), 1]]),
    lg("uL", [[0, "#fff", 0.13], [0.45, "#fff", 0.03], [1, "#000", 0.22]], 0, 0, 1, 0.35),
    lg("uR", [[0, "#cfe8ff", 0], [0.5, "#cfe8ff", 1], [1, "#cfe8ff", 0]]),
    lg("uFr", [[0, "#e6f6ff", 0.5], [0.5, "#e6f6ff", 0.12], [1, "#e6f6ff", 0.55]]),
    rg("uM", [[0, "#fff", 0.3], [0.6, "#fff", 0.55], [1, "#fff", 1]], 'cx=".5" cy=".42" r=".7"'),
    '<mask id="uMk" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="115"><rect width="100" height="115" fill="url(#uM)"/></mask>',
  ].join("");

  /* ---------- pezzi in comune ---------- */

  const vapor = (w, k = 1, at = "") => `<g class="s-ice"${at && ` transform="${at}"`}>${times(8, (i) => `<ellipse class="mist" cx="${n(w * (0.1 + 0.8 * ((i * 0.37) % 1)))}" cy="0" rx="${n(20 * k + rnd() * 10)}" ry="${n(15 * k + rnd() * 6)}" fill="url(#mist)" style="animation-delay:-${n(i * 0.5)}s"/>`)}</g>`;
  const drip = (xs, y) => `<g class="s-ice">${xs.map((x, i) => `<path class="drip" d="M${n(x)} ${n(y)}c-1.6 2.4-2.3 3.4-2.3 4.6a2.3 2.3 0 0 0 4.6 0c0-1.2-.7-2.2-2.3-4.6z" fill="#a9dcf7" style="animation-delay:-${n(i * 0.37)}s"/>`).join("")}</g>`;
  const pipe = (d, kind, cls, w = 7) => {
    const line = (attrs, width, more = "") => `<path ${attrs}d="${d}" ${more}stroke-width="${n(width)}"`;
    return `<g class="pipe ${kind} ${cls}" fill="none" stroke-linecap="round" stroke-linejoin="round">${line('class="gl" ', w + 4)} filter="url(#b4)"/>${line("", w + 1.6, 'stroke="#0b0f13" ')}/>${line("", w, 'stroke="#6b7682" ')}/>${line('class="fl" ', w - 2)}/>${line('class="fw" ', w - 3.6)}/>${line("", w * 0.14, 'stroke="#fff" stroke-opacity=".28" ')} transform="translate(-${n(w * 0.18)} -${n(w * 0.18)})"/></g>`;
  };
  const waves = (xs, y, h, sw) => {
    const q = h / 4;
    return `<g class="s-heat" fill="none" stroke-linecap="round">${xs.map((x, i) => `<path class="hw" d="M${n(x)} ${n(y)}c-4-${n(q * 0.7)} 4-${n(q * 1.3)} 0-${n(q * 2)}s4-${n(q * 1.3)} 0-${n(q * 2)}" stroke="url(#wave)" stroke-width="${n(sw * (0.65 + 0.3 * (i % 2)))}" style="animation-delay:-${n((i * 0.77) % 2)}s"/>`).join("")}</g>`;
  };
  const sparks = (x0, x1, y, k) => `<g class="s-heat">${times(k, (i) => `<circle class="sp" cx="${n(x0 + (x1 - x0) * rnd())}" cy="${n(y + rnd() * 6)}" r="${n(1.6 + rnd() * 1.5)}" fill="url(#spark)" style="animation-delay:-${n((4 * i) / k)}s;--dx:${n(rnd() * 14 - 7)}px"/>`)}</g>`;

  /* Bollitore: mantello metallico, oblò verticale con acqua stratificata e serpentina. */
  const tank = (x, y, w, h) => {
    const wx = x + w * 0.24, ww = w * 0.52, wy = y + h * 0.17, wh = h * 0.66, e = w * 0.12;
    const st = (wh * 0.42) / 5;
    const c = `M${n(wx - 2)} ${n(wy + wh * 0.5)}` + times(5, (i) => `q${n(ww / 2 + 2)} ${n(st * 1.1)} ${n(ww + 4)} ${n(st * 0.5)}${i < 4 ? `m-${n(ww + 4)} ${n(st * 0.5)}` : ""}`);
    return `<ellipse class="s-dhw" cx="${n(x + w / 2)}" cy="${n(y + h / 2)}" rx="${n(w * 1.05)}" ry="${n(h * 0.72)}" fill="url(#aqua)"/>`
      + `<path d="M${n(x + w * 0.22)} ${n(y + h)}v6M${n(x + w * 0.78)} ${n(y + h)}v6" stroke="#2b333b" stroke-width="4"/>`
      + `<path d="M${n(x)} ${n(y + e)}q${n(w / 2)}-${n(e * 2)} ${n(w)} 0V${n(y + h - e)}q-${n(w / 2)} ${n(e * 2)}-${n(w)} 0z" fill="url(#tank)"/>`
      + `<path d="M${n(x)} ${n(y + e + 2)}q${n(w / 2)} ${n(e * 1.4)} ${n(w)} 0M${n(x)} ${n(y + h - e - 2)}q${n(w / 2)} ${n(e * 1.4)} ${n(w)} 0" fill="none" stroke="#39424b" stroke-opacity=".5" stroke-width=".8"/>`
      + `<clipPath id="wc"><rect x="${n(wx)}" y="${n(wy)}" width="${n(ww)}" height="${n(wh)}" rx="${n(ww * 0.3)}"/></clipPath>`
      + `<rect x="${n(wx - 1.8)}" y="${n(wy - 1.8)}" width="${n(ww + 3.6)}" height="${n(wh + 3.6)}" rx="${n(ww * 0.3 + 1.8)}" fill="#20272e"/>`
      + `<g clip-path="url(#wc)"><rect x="${n(wx)}" y="${n(wy)}" width="${n(ww)}" height="${n(wh)}" fill="url(#water)"/>`
      + `<path d="${c}" fill="none" stroke="#0d2a5c" stroke-opacity=".6" stroke-width="${n(w * 0.075)}"/><path class="coil" d="${c}" fill="none" stroke-width="${n(w * 0.05)}"/>`
      + `<g class="s-dhw">${times(7, (i) => `<circle class="bub" cx="${n(wx + ww * (0.15 + 0.7 * rnd()))}" cy="${n(wy + wh * 0.96)}" r="${n(w * 0.018 + rnd() * w * 0.025)}" style="animation-delay:-${n(i * 0.29)}s;--up:-${n(wh * 0.95)}px"/>`)}</g>`
      + `<rect x="${n(wx)}" y="${n(wy)}" width="${n(ww)}" height="${n(wh)}" fill="url(#tube)"/></g>`;
  };
  /* free(x, y): dove può stare una stella (non dietro ai numeri, dove sembrerebbe una virgola). */
  /* Nuvole: [x, y, scala, durata della deriva, solo di giorno (1)]. */
  const clouds = (list) => `<g class="clouds">${list.map(([x, y, k, s, day]) => `<g${day ? ' class="dayc"' : ""} transform="translate(${x} ${y}) scale(${k})"><g class="cl" style="animation-duration:${s}s"><path d="M-30 9a8.5 8.5 0 0 1 1-17 13 13 0 0 1 24-5 10.5 10.5 0 0 1 18 4 9.2 9.2 0 0 1 16 5 6.6 6.6 0 0 1 0 13z"/><path d="M-30 9a8.5 8.5 0 0 1-7-5c12 3 54 3 72 0a6.6 6.6 0 0 1-6 5z" class="cls"/></g></g>`).join("")}</g>`;
  /* sx, sy: sole di giorno e luna; lx, ly: sole basso di alba e tramonto; cs: nuvole. */
  const sky = (w, h, hz, sx, sy, r, lx, ly, cs, free = () => true) => `<rect width="${w}" height="${h}" fill="url(#sky)"/>`
    + `<g class="stars" fill="#fff">${times(46, () => { const x = rnd() * w, y = rnd() * hz * 0.8; const star = `<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.4 + rnd() * 0.8)}" class="tw" style="animation-delay:-${n(rnd() * 4)}s"/>`; return free(x, y) ? star : ""; })}</g>`
    + `<g class="astro" style="--sx:${sx}px;--sy:${sy}px;--lx:${lx}px;--ly:${ly}px"><circle r="${r}" fill="url(#sun)" class="halo"/><g class="rays">${times(12, (i) => `<path transform="rotate(${i * 30})" d="M-1.5 -18L0 -${i % 2 ? 25 : 30}L1.5 -18z"/>`)}</g><circle class="disc" r="13" fill="url(#disc)"/><path class="moon" d="M4-11A11.5 11.5 0 1 0 11 5 9.5 9.5 0 0 1 4-11z"/></g>${clouds(cs)}`;
  const hills = (w, y, at = "") => `<path ${at}d="M0 ${y - 34} C60 ${y - 50} 90 ${y - 62} 150 ${y - 40} S260 ${y - 70} 320 ${y - 52} 390 ${y - 60} ${w} ${y - 44} V${y + 14} H0z" style="fill:var(--h1)"/><path ${at}d="M0 ${y - 12} C50 ${y - 28} 120 ${y - 20} 190 ${y - 14} S330 ${y - 30} ${w} ${y - 18} V${y + 14} H0z" style="fill:var(--h2)"/>`;

  /* ---------- unità esterna: monoblocco squadrato a lamelle, faccia frontale 100x115 ---------- */

  const UH = 115, PL = 101;
  const front = (ns) => {
    const top = 2.2, p = (PL - 1 - top) / ns, h = p * 0.62;
    const row = (i) => top + i * p + p * 0.2;
    const sl = times(ns, (i) => `M1.6 ${row(i).toFixed(2)}H95.6L98.4 ${(row(i) + h).toFixed(2)}H1.6z`);
    const hi = times(ns, (i) => `M1.6 ${(row(i) + 0.25).toFixed(2)}H95.8`);
    const lo = times(ns, (i) => `M1.6 ${(row(i) + h - 0.3).toFixed(2)}H98.2`);
    const icicles = (y, list) => list.map(([x, q]) => `M${n(x)} ${n(y)}l1.1 ${n(q)} 1.1-${n(q)}z`).join("");
    const ice = icicles(PL - 0.5, [[4, 6], [7.5, 9], [11, 5], [19, 6], [29, 8], [32.5, 5], [41, 7], [52, 10], [55.5, 6], [66, 5], [74, 8], [77.5, 5], [86, 7], [94, 5]])
      + icicles(UH - 0.3, [[6, 4], [16, 6], [20, 4], [37, 5], [58, 6], [61.5, 4], [80, 5], [92, 6]]);
    return `<rect width="100" height="115" style="fill:${mx("front", "#000", 42)}"/>`
      + `<path d="${sl}" style="fill:${mx("front", "#fff", 86)}"/><path d="${hi}" style="stroke:${mx("front", "#fff", 62)}" stroke-width=".5"/><path d="${lo}" stroke="#000" stroke-opacity=".35" stroke-width=".6"/>`
      + `<clipPath id="uC"><path d="${sl}"/></clipPath><g class="s-run" clip-path="url(#uC)"><rect class="rip" x="0" y="-42" width="100" height="42" fill="url(#uR)"/></g>`
      + `<rect y="${PL}" width="100" height="${UH - PL}" fill="url(#uP)"/><path d="M0 ${PL + 0.3}H100" stroke="#fff" stroke-opacity=".16" stroke-width=".5"/>`
      + '<rect width="100" height="115" fill="url(#uL)"/><rect x="5" y="4.2" width="15" height="3.2" rx=".4" fill="#8d9196" opacity=".8"/>'
      + '<rect x=".4" y=".4" width="99.2" height="114.2" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width=".7"/>'
      + '<circle class="ledg" cx="92.5" cy="108" r="2.6" filter="url(#b1)"/><circle class="led" cx="92.5" cy="108" r="1.3"/>'
      + `<g class="s-ice"><rect width="100" height="115" fill="url(#uFr)"/><g mask="url(#uMk)"><g clip-path="url(#uC)"><rect width="100" height="115" fill="#e4f5fe" opacity=".62"/></g><rect width="100" height="115" fill="#fff" filter="url(#frost)" opacity=".22"/></g><rect x=".6" y=".6" width="98.8" height="113.8" fill="none" stroke="#f2fbff" stroke-opacity=".75" stroke-width="1.2"/><path d="${ice}" fill="url(#icl)"/></g>`;
  };
  const side = (a, b, c, d) => {
    const q = pts(a, b, c, d);
    const edge = ([x1, y1], [x2, y2], more) => `<path d="M${x1} ${y1}L${x2} ${y2}" ${more}/>`;
    return `<polygon points="${q}" fill="url(#uB)"/>${edge(a, b, 'stroke="#fff" stroke-opacity=".35" stroke-width=".7"')}${edge(a, d, 'stroke="#fff" stroke-opacity=".22" stroke-width=".6"')}${edge(d, c, 'stroke="#000" stroke-opacity=".4" stroke-width=".8"')}<g class="s-ice"><polygon points="${q}" fill="url(#uFr)"/></g>`;
  };
  /* Profondità dell'unità: larghezza del fianco rispetto al frontale (100), e in assonometria. */
  const DEPTH = 18, DEPTH_ISO = 35;
  const oblique = () => {
    const q = DEPTH / 25, a = [-DEPTH, 1.6 * q], b = [-DEPTH, 115 - 3.5 * q];
    const top = pts(a, [-13 * q, -2.4 * q], [100 - 2.5 * q, -2.4 * q], [100, 0], [0, 0]);
    return `<polygon points="${top}" fill="url(#uT)"/><polygon class="s-ice" points="${top}" fill="#eef9ff" opacity=".6"/>${side(a, [0, 0], [0, 115], b)}${front(25)}<path d="M0 0V115" stroke="#000" stroke-opacity=".55" stroke-width=".8"/>`;
  };
  /* Aria che esce dal frontale. */
  const stream = (ds, x1, y1, x2, y2) => `<linearGradient id="uA" gradientUnits="userSpaceOnUse" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"><stop offset="0" stop-color="#cfe9ff" stop-opacity="0"/><stop offset=".42" stop-color="#cfe9ff" stop-opacity=".8"/><stop offset="1" stop-color="#cfe9ff" stop-opacity="0"/></linearGradient>`
    + `<g class="s-run"><g class="airs" fill="none" stroke="url(#uA)" stroke-linecap="round">${ds.map((d, i) => { const t = n((i * 0.7) % 2); return `<path class="as" pathLength="100" d="${d}" stroke-width="6" opacity=".5" filter="url(#b2)" style="animation-delay:-${t}s"/><path class="as" pathLength="100" d="${d}" stroke-width=".9" opacity=".38" style="animation-delay:-${t}s"/>`; }).join("")}</g></g>`;

  /* ---------- pannelli fotovoltaici ---------- */

  /* Si vedono con data-solar=on; con data-pv=on (stanno producendo) arrivano i raggi, un riflesso scorre sulle celle e l'energia scende verso casa.
     at: matrice del piano della falda; list: moduli [u, v, larghezza, altezza] su quel piano; nu, nv: celle per modulo. */
  const PV_DEFS = lg("pvC", [[0, "var(--pv0)", 1], [1, "var(--pv1)", 1]], 0, 0, 1, 1) + lg("pvR", [[0, "#fff", 0.1], [0.5, "#fff", 1], [1, "#fff", 0.25]], 0, 0, 1, 0) + lg("pvS", [[0, "#dff1ff", 0], [0.5, "#f4fbff", 1], [1, "#dff1ff", 0]], 0, 0, 1, 0) + rg("pvW", [[0, "#fff6cf", 1], [0.35, "#ffdf85", 0.6], [1, "#ffc94d", 0]], 'cx=".5" cy=".3" r=".6"');
  const panels = (id, at, list, nu, nv, frame) => {
    const box = (k) => list.map(([u, v, w, h]) => `M${n(u + k)} ${n(v + k)}h${n(w - 2 * k)}v${n(h - 2 * k)}h-${n(w - 2 * k)}z`).join("");
    const lines = list.map(([u, v, w, h]) => times(nu - 1, (i) => `M${n(u + (w * (i + 1)) / nu)} ${n(v)}v${n(h)}`) + times(nv - 1, (i) => `M${n(u)} ${n(v + (h * (i + 1)) / nv)}h${n(w)}`)).join("");
    const u0 = Math.min(...list.map(([u]) => u)), u1 = Math.max(...list.map(([u, , w]) => u + w));
    const v0 = Math.min(...list.map(([, v]) => v)), v1 = Math.max(...list.map(([, v, , h]) => v + h));
    const band = (u, w, attrs) => `<path d="M${n(u)} ${n(v0)}h${n(w)}l${n((v0 - v1) * 0.45)} ${n(v1 - v0)}h-${n(w)}z" ${attrs}/>`;
    return `<clipPath id="${id}"><path d="${box(frame)}"/></clipPath>` + G(at, `<path class="pvg" d="${box(-1)}" filter="url(#b4)"/><path d="${box(0)}" style="fill:var(--pvf)"/><path d="${box(frame)}" style="fill:#0b1526"/>`
      + list.map(([u, v, w, h]) => `<rect x="${n(u + frame)}" y="${n(v + frame)}" width="${n(w - 2 * frame)}" height="${n(h - 2 * frame)}" fill="url(#pvC)"/>`).join("")
      + `<g clip-path="url(#${id})"><path d="${lines}" fill="none" style="stroke:var(--pvl)" stroke-width=".45"/>`
      + `<g class="pvr">${band(u0 + (u1 - u0) * 0.2, (u1 - u0) * 0.13, 'fill="url(#pvR)"')}${band(u0 + (u1 - u0) * 0.72, (u1 - u0) * 0.07, 'fill="url(#pvR)"')}</g>`
      + `<path class="pvb" d="${box(0)}" fill="url(#pvW)"/>${band(u0 - 48, 46, `class="pvs" fill="url(#pvS)" style="--pvd:${n(u1 - u0 + 96)}px"`)}</g>`);
  };
  /* Brillii negli angoli dei moduli, in coordinate del disegno. */
  const glints = (list) => `<g class="pvk">${list.map(([x, y], i) => `<path d="M${n(x)} ${n(y - 6)}l1.1 4.9 4.9 1.1-4.9 1.1-1.1 4.9-1.1-4.9-4.9-1.1 4.9-1.1z" style="animation-delay:-${n(i * 0.8)}s"/>`).join("")}</g>`;

  /* Energia che scende dai pannelli al quadro di casa: linea, alone e scintille (tratti lunghi zero con punta tonda). */
  const energy = (list) => `<g fill="none" stroke-linejoin="round" stroke-linecap="round">${list.map((d) => `<path d="${d}" stroke="#aab6c1" stroke-width="1.1" opacity=".7"/><g class="pvn"><path d="${d}" stroke="#141a12" stroke-width="3.4" opacity=".75"/><path d="${d}" class="pvl" stroke-width="1.4"/><path d="${d}" class="pvf pvh" stroke-width="7" filter="url(#b2)"/><path d="${d}" class="pvf" stroke-width="3.2"/></g>`).join("")}</g>`;
  /* Raggi dal sole (di giorno) ai pannelli. */
  const beams = (sx, sy, list, wedges) => `<radialGradient id="pvY" gradientUnits="userSpaceOnUse" cx="${sx}" cy="${sy}" r="170"><stop offset="0" stop-color="#fff0a0" stop-opacity=".95"/><stop offset=".55" stop-color="#ffe680" stop-opacity=".7"/><stop offset="1" stop-color="#ffe680" stop-opacity=".25"/></radialGradient><g class="pvy" stroke="url(#pvY)" fill="none" stroke-linecap="round">${wedges.map((w) => `<polygon points="${pts([sx, sy], ...w)}" fill="url(#pvY)" stroke="none" opacity=".2"/>`).join("")}${list.map(([x, y], i) => { const a = Math.hypot(x - sx, y - sy), k = 20 / a; return `<path d="M${n(sx + (x - sx) * k)} ${n(sy + (y - sy) * k)}L${n(x)} ${n(y)}" stroke-width="2.6" style="animation-delay:-${n(i * 0.37)}s"/>`; }).join("")}</g>`;
  /* Quadro a cui arriva la linea. */
  const box = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.4" fill="#eef2f5" stroke="#20272e" stroke-width="1"/><circle cx="${x + w / 2}" cy="${y + h * 0.3}" r="1.5" class="pvd"/><path d="M${x + 2.5} ${y + h * 0.65}h${w - 5}" stroke="#7b8792" stroke-width="1"/>`;

  /* ---------- "mista": casa in sezione ---------- */

  const mista = () => {
    const g = 372;
    let s = sky(420, g + 4, g, 72, 200, 130, 144, 300, [[112, 240, 0.7, 70], [372, 158, 0.75, 90], [22, 250, 0.55, 110]]) + hills(420, g - 8);
    s += `<rect y="${g}" width="420" height="80" fill="url(#gC)"/>`;
    s += lg("gC", [[0, "var(--g0)", 1], [0.5, "var(--g1)", 1], [1, "var(--bg)", 1]]);
    s += lg("roofC", [[0, "var(--r0)", 1], [1, "var(--r1)", 1]]) + lg("wallC", [[0, "var(--w0)", 1], [1, "var(--w1)", 1]], 0, 0, 1, 0);
    s += lg("backC", [[0, "var(--b0)", 1], [1, "var(--b1)", 1]]) + lg("sideC", [[0, "#3a3029", 1], [1, "#5c4a3c", 1]], 0, 0, 1, 0) + lg("sideC2", [[0, "#5c4a3c", 1], [1, "#3a3029", 1]], 0, 0, 1, 0);
    s += lg("floorC", [[0, "#6e5541", 1], [1, "#a88461", 1]]) + lg("ceilC", [[0, "#2e2621", 1], [1, "#4a3c32", 1]]) + lg("techC", [[0, "#2c3944", 1], [1, "#4a5b69", 1]]);
    s += lg("lite", [[0, "#ffd9a0", 0.55], [1, "#ffd9a0", 0]]) + lg("slab", [[0, "#aab0b5", 1], [1, "#6d757c", 1]]);
    s += lg("cut", [[0, "#fff", 1], [0.35, "#fff", 1], [1, "#fff", 0]], 0, 0, 1, 0) + '<mask id="cutM" maskUnits="userSpaceOnUse" x="60" y="350" width="110" height="80"><rect x="60" y="350" width="110" height="80" fill="url(#cut)"/></mask>';
    /* ombra, guscio, sottotetto */
    s += `<ellipse cx="281" cy="${g + 2}" rx="150" ry="9" fill="url(#shad)"/><path d="M158 372V238L281 152 404 238V372z" fill="url(#wallC)"/>`;
    s += '<path d="M171 238 281 170 391 238z" fill="url(#ceilC)"/><path d="M196 238 281 185 366 238z" fill="url(#backC)" opacity=".75"/><g stroke="#2a221d" stroke-width="2.4" opacity=".75"><path d="M281 170v68M226 204v34M336 204v34"/></g><path d="M171 238 281 170 391 238" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="4"/>';
    s += '<rect x="262" y="204" width="38" height="22" rx="1.5" fill="url(#skyw)" stroke="#e7e2da" stroke-width="2"/><path d="M281 204v22" stroke="#e7e2da" stroke-width="1.5"/><path d="M265 224l10-18h5l-10 18z" fill="#fff" opacity=".25"/>';
    /* locale tecnico */
    s += '<rect x="166" y="246" width="72" height="122" fill="url(#sideC)"/><rect x="172" y="253" width="60" height="99" fill="url(#techC)"/><path d="M166 368l6-16h60l6 16z" fill="#75808a"/><path d="M166 246l6 7h60l6-7z" fill="#1d252c"/>';
    /* soggiorno, finestra, lampada */
    s += '<path d="M246 246l18 15v77l-18 30z" fill="url(#sideC)"/><path d="M396 246l-18 15v77l18 30z" fill="url(#sideC2)"/><path d="M246 246h150l-18 15H264z" fill="url(#ceilC)"/><rect x="264" y="261" width="114" height="77" fill="url(#backC)"/><path d="M246 368l18-30h114l18 30z" fill="url(#floorC)"/>';
    s += '<rect x="272" y="270" width="54" height="50" fill="url(#skyw)"/><path d="M272 312c12-8 22-3 30-6s16-4 24-1v15h-54z" style="fill:var(--h1)"/><path d="M280 320l22-50h10l-22 50z" fill="#fff" opacity=".2"/><rect x="272" y="270" width="54" height="50" fill="none" stroke="#efe9df" stroke-width="2.2"/><path d="M299 270v50" stroke="#efe9df" stroke-width="1.6"/>';
    s += '<path d="M352 252v20" stroke="#15110e" stroke-width="1"/><path d="M343 281a9 9 0 0 1 18 0z" fill="#1d1815"/><path d="M344 281h16l17 57h-50z" fill="url(#lite)" class="lamp"/><ellipse cx="352" cy="281.5" rx="7" ry="1.5" fill="#fff0d0"/>';
    /* serpentina nel pavimento, in prospettiva: u 0 davanti, 1 dietro */
    const P = (x, u) => { const y = 366 - 26 * u; return `${n(321 + x * (70 - 18 * ((368 - y) / 30)))} ${n(y)}`; };
    const d = times(8, (i) => { const w = 1 - (1 - i / 7) ** 1.5; const a = i % 2 ? 1 : -1; return `${i ? "L" : "M"}${P(a, w)}L${P(-a, w)}`; });
    s += part("floor", `<ellipse class="s-heat" cx="321" cy="350" rx="82" ry="34" fill="url(#warm)"/><g fill="none" stroke-linejoin="round" stroke-linecap="round"><path class="fcg" d="${d}" stroke-width="4" filter="url(#b2)"/><path class="fc" d="${d}" stroke-width="1.7"/><path class="fcw" d="${d}" stroke-width="1.3"/></g>`);
    /* divano */
    s += '<ellipse cx="303" cy="347" rx="37" ry="4" fill="url(#shad)"/><path d="M276 324a4 4 0 0 1 4-4h46a4 4 0 0 1 4 4v14h-54z" fill="#4a5663"/><path d="M303 321v15" stroke="#36404a" stroke-width="1"/><path d="M270 330a3.5 3.5 0 0 1 7 0v5h52v-5a3.5 3.5 0 0 1 7 0v13a2 2 0 0 1-2 2h-62a2 2 0 0 1-2-2z" fill="#616e7c"/><path d="M277 335.5h52" stroke="#8b98a5" stroke-width="1.2"/><path d="M274 345v3M332 345v3" stroke="#1d1815" stroke-width="1.8"/>';
    s += waves([256, 266, 338, 350, 362, 374, 386], 354, 54, 2.6) + sparks(256, 384, 350, 9);
    /* solai e tetto */
    s += '<path d="M158 238h246v8H158z" fill="url(#slab)"/><rect x="238" y="246" width="8" height="122" fill="#d8d3ca"/><path d="M169 235.5 281 164 393 235.5" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="7"/>';
    /* pannelli: le due falde viste appena dall'alto, dietro al bordo del tetto */
    const pu = [135 / 160.6, 87 / 160.6].map(n4), row = Array.from({ length: 5 }, (_, i) => [9 + i * 28.6, 2, 27.4, 12]);
    s += `<g class="pv">${PV_DEFS}<path d="M146 233 281 146 416 233V220L281 133 146 220z" fill="#2b343d"/><path d="M146 220 281 133 416 220" fill="none" stroke="#6b7884" stroke-width=".8"/>${panels("pvA", `matrix(${pu[0]} -${pu[1]} 0 -1 146 233)`, row, 5, 2, 0.8)}${panels("pvB", `matrix(-${pu[0]} -${pu[1]} 0 -1 416 233)`, row, 5, 2, 0.8)}${glints([[178, 201], [250, 155], [337, 173], [385, 203]])}</g>`;
    s += '<path d="M281 146 146 233l5.5 8.5L281 158.5 410.5 241.5l5.5-8.5z" fill="url(#roofC)"/><path d="M146 233 281 146l135 87" fill="none" stroke="#9aa7b4" stroke-opacity=".8" stroke-width="1.2"/>';
    s += `<g class="pv">${beams(72, 200, [[166, 211], [196, 191], [226, 172], [256, 152]], [[[262, 145], [150, 219]]])}${energy(["M411 235.5L281 151.5 151.5 235.5V262"])}${box(146, 262, 11, 17)}</g>`;
    /* tubi interrati: quelli in uso passano sopra agli altri */
    const pipes = (list, cls) => list.map(([p, k]) => pipe(p, k, cls, 6)).join("");
    const dh = [["M104 371V388q0 6 6 6H188q6 0 6-6V346", "sup"], ["M210 346V401q0 6-6 6H98q-6 0-6-6V371", "ret"]];
    const ht = [["M104 371V388q0 6 6 6H252q6 0 6-6V374", "sup"], ["M282 374V401q0 6-6 6H98q-6 0-6-6V371", "ret"]];
    s += part("floor", pipes(ht, "p-heat")) + part("dhw", pipes(dh, "p-dhw")) + `<g class="s-heat">${pipes(ht, "p-heat")}</g>`;
    s += '<rect x="158" y="368" width="246" height="7" fill="url(#slab)"/>';
    s += `<g class="s-dhw">${pipes(dh, "p-dhw")}</g>`;
    s += `<g class="s-ice" mask="url(#cutM)">${pipes([["M104 371V388q0 6 6 6H157", "sup"], ["M157 407H98q-6 0-6-6V371", "ret"]], "p-ext")}</g>`;
    s += part("dhw", tank(180, 262, 44, 84));
    s += '<path d="M166 246h34l-34 60zM300 246h40l-64 122h-30v-14z" fill="#fff" opacity=".045"/>';
    /* unità esterna */
    s += '<ellipse cx="78" cy="373" rx="68" ry="6" fill="url(#shad)"/><rect x="14" y="366" width="128" height="7" rx="1.5" fill="url(#slab)"/><ellipse cx="77" cy="366.5" rx="58" ry="2.6" fill="#000" opacity=".45"/>';
    s += vapor(110, 1, "translate(24 262)") + G("translate(42 264) scale(.89)", oblique());
    s += stream([282, 300, 318, 336].map((y) => `M98 ${y}c16 -3 20 7 34 5s16 5 24 5`), 98, 0, 156, 0) + drip([34, 56, 81, 102, 122], 364);
    return `${s}<rect y="430" width="420" height="22" fill="url(#vig)"/>`;
  };

  /* ---------- "fedele": casa in assonometria ---------- */

  const fedele = () => {
    const c = 0.888, sn = 0.46, HH = 76, RI = 50;
    const P = (x, y, z = 0) => [184 + (x - y) * c, 262 + (x + y) * sn - z];
    const seg = (a, b) => `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`;
    const poly = (fill, ...p) => `<polygon points="${pts(...p)}" fill="${fill}"/>`;
    const range = (a, b, st) => { const o = []; for (let v = a; v < b; v += st) o.push(v); return o; };
    let s = sky(420, 500, 300, 152, 188, 130, 26, 256, [[34, 250, 0.62, 110, 1], [396, 268, 0.6, 80, 1]], (x, y) => y < 155 || (x > 130 && x < 260)) + hills(420, 300);
    s += lg("gA", [[0, "var(--g0)", 1], [0.55, "var(--g1)", 1], [1, "var(--bg)", 1]]) + '<rect y="300" width="420" height="200" fill="url(#gA)"/>';
    s += lg("wL", [[0, "var(--w0)", 1], [1, "var(--w1)", 1]]) + lg("wR", [[0, "var(--w2)", 1], [1, "var(--w3)", 1]]) + lg("rR", [[0, "var(--r2)", 1], [1, "var(--r3)", 1]]) + lg("rL", [[0, "#2c343d", 1], [1, "#1f262d", 1]]);
    s += lg("in", [[0, "#ffcf8f", 1], [1, "#c97a3a", 1]]) + lg("wood", [[0, "#9a6a45", 1], [1, "#6d4730", 1]]) + lg("plat", [[0, "var(--p0)", 1], [1, "var(--p1)", 1]]);
    /* piattaforma */
    const a = [P(-24, -20), P(232, -20), P(232, 176), P(-24, 176)];
    const dn = (p) => [p[0], p[1] + 11];
    s += `<ellipse cx="${n((a[1][0] + a[3][0]) / 2)}" cy="${n(a[2][1] - 40)}" rx="190" ry="60" fill="url(#shad)"/>`;
    s += poly("#161d23", a[3], a[2], dn(a[2]), dn(a[3])) + poly("#0f151a", a[2], a[1], dn(a[1]), dn(a[2]));
    s += `<polygon points="${pts(...a)}" fill="url(#plat)" stroke="#7f8f9b" stroke-opacity=".5" stroke-width="1"/>`;
    s += `<path d="${range(6, 232, 30).map((x) => seg(P(x, -20), P(x, 176))).join("")}${range(10, 176, 30).map((y) => seg(P(-24, y), P(232, y))).join("")}" stroke="#fff" stroke-opacity=".05" stroke-width="1"/>`;
    /* ombra della casa e alone del pavimento caldo */
    s += `<polygon points="${pts(P(0, 150), P(120, 150), P(150, 140), P(150, -6), P(120, 0))}" fill="#000" style="opacity:var(--shd)" filter="url(#b4)"/>`;
    const e = pts(P(-7, 157), P(127, 157), P(127, -7));
    s += `<g class="s-heat"><polyline points="${e}" fill="none" stroke="#ff7a2a" stroke-width="13" opacity=".6" filter="url(#b4)"/><polyline class="fcg" points="${e}" fill="none" stroke-width="2.5"/></g>`;
    /* muri */
    s += poly("url(#wL)", P(0, 150), P(120, 150), P(120, 150, HH), P(60, 150, HH + RI), P(0, 150, HH)) + poly("url(#wR)", P(120, 150), P(120, 0), P(120, 0, HH), P(120, 150, HH));
    const win = (x, y, w, h, m) => {
      const r = (k, fill) => `<rect x="${x - k}" y="${y - k}" width="${w + 2 * k}" height="${h + 2 * k}" fill="${fill}"/>`;
      return r(1.5, "#20272e") + r(0, "url(#in)") + r(0, 'url(#skyw)" style="opacity:var(--wsk)')
        + times(m, (i) => `<path d="M${n(x + (w * (i + 1)) / (m + 1))} ${y}v${h}" stroke="#20272e" stroke-width="1.6"/>`)
        + `<path d="M${n(x + w * 0.08)} ${y + h}l${n(w * 0.38)}-${h}h${n(w * 0.16)}l-${n(w * 0.38)} ${h}z" fill="#fff" opacity=".28"/>`;
    };
    const L = P(0, 150, HH), R = P(120, 150, HH);
    s += G(`matrix(${c} ${sn} 0 1 ${n(L[0])} ${n(L[1])})`, `${win(12, 20, 52, 56, 2)}<rect x="76" y="0" width="44" height="76" fill="url(#wood)"/>${times(7, (i) => `<path d="M${n(76 + (i + 1) * 5.5)} 0v76" stroke="#4d3323" stroke-width=".7" opacity=".7"/>`)}<rect x="85" y="24" width="24" height="52" fill="#2a323a"/><rect x="87" y="26" width="20" height="50" fill="#38434d"/><path d="M104 46v12" stroke="#cfd6dd" stroke-width="1.5"/>${win(48, -26, 24, 18, 1)}<path d="M0 74.5h120" stroke="#000" stroke-opacity=".35" stroke-width="3"/>`);
    /* lato destro: finestre e vano tecnico vetrato con il bollitore */
    s += G(`matrix(${c} -${sn} 0 1 ${n(R[0])} ${n(R[1])})`, `${win(12, 20, 34, 28, 1)}<rect x="58" y="12" width="34" height="62" fill="#1b2228"/><rect x="60" y="14" width="30" height="58" fill="#33414d"/>${part("dhw", tank(64, 20, 22, 47))}<path d="M60 72l12-58h7l-12 58z" fill="#fff" opacity=".13"/>${win(106, 20, 32, 28, 1)}<path d="M0 74.5h150" stroke="#000" stroke-opacity=".35" stroke-width="3"/><rect width="150" height="10" fill="#000" opacity=".28"/>`);
    /* tetto */
    const z = (x, k = 0) => HH + RI + 3 - (RI / 60) * Math.abs(x - 60) + k;
    const T = (x, y, k = 0) => P(x, y, z(x, k));
    const f = 158, bk = -8;
    s += poly("url(#rL)", T(60, f), T(60, bk), T(-9, bk), T(-9, f)) + poly("url(#rR)", T(60, f), T(60, bk), T(129, bk), T(129, f));
    const ribs = (k) => range(4, 158, 14).map((y) => seg(T(60, y - k), T(129, y - k))).join("");
    s += `<path d="${ribs(0)}" stroke="#1c232a" stroke-width="1.1" opacity=".75"/><path d="${ribs(1.5)}" stroke="#aebac6" stroke-width=".6" opacity=".4"/>`;
    s += `<polygon points="${pts(T(78, 104, 1), T(78, 68, 1), T(108, 68, 1), T(108, 104, 1))}" fill="url(#skyw)" stroke="#1a2027" stroke-width="2.5"/><polygon points="${pts(T(78, 94, 1), T(78, 86, 1), T(108, 78, 1), T(108, 86, 1))}" fill="#fff" opacity=".25"/>`;
    /* pannelli ai lati del lucernario: due file sulla falda, u lungo il colmo e v verso la gronda */
    const o = T(60, f, 2.2), low = T(60, f, 0.4);
    const mods = [5, 26, 95.5, 116.5, 137.5].flatMap((u) => [[u, 5, 20, 28.5], [u, 34.5, 20, 28.5]]);
    const plane = (p) => `matrix(${c} -${sn} ${c} ${n4(sn + RI / 60)} ${n(p[0])} ${n(p[1])})`;
    s += `<g class="pv">${PV_DEFS}${G(plane(low), `<path d="${mods.map(([u, v, w, h]) => `M${n(u - 0.5)} ${v}h${w + 1}v${h + 1.5}h-${w + 1}z`).join("")}" fill="#000" opacity=".5"/>`)}${panels("pvA", plane(o), mods, 3, 5, 0.9)}${glints([T(66, 152, 2), T(94, 53, 2), T(66, 12, 2), T(122, 112, 2)])}</g>`;
    s += poly("#48535e", T(-9, f), T(60, f), T(60, f, -7), T(-9, f, -7)) + poly("#59656f", T(60, f), T(129, f), T(129, f, -7), T(60, f, -7)) + poly("#252d35", T(129, f), T(129, bk), T(129, bk, -5), T(129, f, -7));
    s += `<polyline points="${pts(T(-9, f), T(60, f), T(129, f))}" fill="none" stroke="#c3ced9" stroke-opacity=".75" stroke-width="1.1"/><path d="${seg(T(60, f), T(60, bk))}" stroke="#c3ced9" stroke-opacity=".6" stroke-width="1.3"/>`;
    /* linea dei pannelli: scende fra i moduli, segue la gronda e arriva al quadro sulla parete */
    const run = (y) => `M${[T(63, y, 3), T(126, y, 3), T(126, 101, 3), P(121, 101, HH - 12), P(121, 101, 52)].map((p) => p.map(n).join(" ")).join("L")}`;
    s += `<g class="pv">${beams(152, 188, [T(70, 146, 2), T(82, 122, 2), T(70, 52, 2), T(88, 26, 2)], [[T(62, 156, 2), T(123, 156, 2), T(123, 114, 2), T(62, 114, 2)], [T(62, 62, 2), T(123, 62, 2), T(123, 4, 2), T(62, 4, 2)]])}${energy([run(132.5), run(42)])}${G(`matrix(${c} -${sn} 0 1 ${n(R[0])} ${n(R[1])})`, box(47.5, 24, 9.5, 15))}</g>`;
    /* tubi a terra */
    s += pipe(seg(P(158, 62, 4), P(121, 62, 4)), "sup", "p-dhw p-heat p-ext", 5.5) + pipe(seg(P(121, 74, 4), P(158, 74, 4)), "ret", "p-dhw p-heat p-ext", 5.5);
    /* unità esterna */
    /* UNIT: grandezza dell'unità. Restano fermi il lato verso casa (x0), dove arrivano i tubi, e la mezzeria (yc);
       il resto si dà in misure a grandezza 1: U per le lunghezze, Y per le posizioni lungo la larghezza. */
    const UNIT = 0.85, yc = 53, U = (v) => v * UNIT, Y = (v) => yc + U(v - yc);
    const x0 = 158, x1 = x0 + U(DEPTH_ISO), y0 = Y(26), y1 = Y(80), uh = U(62), k = U(0.54);
    s += `<polygon points="${pts(P(x0 - U(3), y1 + U(5)), P(x1 + U(5), y1 + U(5)), P(x1 + U(12), y0), P(x0, y0))}" fill="#000" opacity=".55" filter="url(#b4)"/>`;
    s += G(`translate(${P(x0 + U(6), Y(65), uh).map(n).join(" ")}) scale(${n4(U(0.75))})`, vapor(86, 0.9));
    const top = pts(P(x0, y0, uh), P(x1, y0, uh), P(x1, y1, uh), P(x0, y1, uh));
    s += `<polygon points="${top}" fill="url(#uT)"/><polygon points="${top}" fill="#fff" opacity=".2"/><polygon class="s-ice" points="${top}" fill="#eef9ff" opacity=".55"/>`;
    const l = P(x0, y1, uh), r = P(x1, y1, uh), w = (x1 - x0) / k;
    s += G(`matrix(${n4(c * k)} ${n4(sn * k)} 0 ${n4(k)} ${n(l[0])} ${n(l[1])})`, side([0, 0], [w, 0], [w, 115], [0, 115]));
    s += G(`matrix(${n4(c * k)} -${n4(sn * k)} 0 ${n4(k)} ${n(r[0])} ${n(r[1])})`, front(22));
    s += `<polyline points="${pts(l, r, P(x1, y0, uh))}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".8"/>`;
    const air = [[70, 42], [58, 30], [46, 44], [35, 27]].map(([y, h]) => {
      const q = [[0, h], [16, h + 3], [30, h - 6], [46, h - 10]].map(([dx, z]) => P(x1 + U(dx), Y(y), U(z))).map((v) => v.map(n).join(" "));
      return `M${q[0]}C${q.slice(1).join(" ")}`;
    });
    const from = P(x1, yc, U(36)), to = P(x1 + U(46), yc, U(36)), foot = P(x1, yc, 0);
    s += stream(air, from[0] - U(20), from[1] - U(10), to[0] + U(14), to[1] + U(7)) + drip([-20, -4, 14].map((v) => foot[0] + U(v)), foot[1] - U(2));
    /* linee di richiamo verso i numeri */
    const lead = (name, x, y, d, col) => `<g class="lead l-${name}"><path d="M${n(x)} ${n(y)}${d}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1"/><circle cx="${n(x)}" cy="${n(y)}" r="6" fill="${col}" opacity=".25"/><circle cx="${n(x)}" cy="${n(y)}" r="2.6" fill="${col}"/></g>`;
    const t = P(120, 75, 40), v = P(26, 150, 2), u = P(x1, Y(50), U(4));
    s += lead("dhw", t[0] + 12, t[1], "V249H404", "#5aa9ff") + lead("floor", v[0], v[1], "V412", "#ff8a3c") + lead("hz", u[0], u[1], "V412", "#4ade80");
    return `${s}<rect y="470" width="420" height="30" fill="url(#vig)"/>`;
  };

  /* ---------- "schema": schema dell'impianto ---------- */

  const schema = () => {
    let s = lg("bgB", [[0, "#16222e", 1], [0.5, "#111a22", 1], [1, "#10161c", 1]]) + '<rect width="420" height="560" fill="url(#bgB)"/>';
    s += '<pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r=".8" fill="#fff" opacity=".1"/></pattern><rect width="420" height="560" fill="url(#dots)"/><ellipse cx="110" cy="235" rx="170" ry="110" fill="url(#aqua)" opacity=".25"/>';
    /* riquadro del cielo dietro l'unità */
    s += `<clipPath id="cs"><rect x="14" y="152" width="222" height="146" rx="14"/></clipPath><g clip-path="url(#cs)">${G("translate(14 152)", `${sky(222, 146, 130, 192, 32, 80, 198, 82, [[42, 26, 0.6, 80], [120, 10, 0.4, 100]])}${hills(420, 132, 'transform="scale(.53 1)" ')}<rect y="122" width="222" height="24" style="fill:var(--g0)"/>`)}</g><rect x="14" y="152" width="222" height="146" rx="14" fill="none" stroke="#fff" stroke-opacity=".16"/>`;
    const heat = pipe("M172 280V318q0 8 8 8H293q8 0 8 8V420", "sup", "p-heat", 9) + pipe("M226 455V350q0-8-8-8H148q-8 0-8-8V280", "ret", "p-heat", 9);
    const dhw = pipe("M172 280V318q0 8-8 8H112q-8 0-8 8V372", "sup", "p-dhw", 9) + pipe("M66 372V350q0-8 8-8H132q8 0 8-8V280", "ret", "p-dhw", 9);
    s += `${part("floor", heat)}${part("dhw", dhw)}<g class="s-heat">${heat}</g>`;
    s += `<linearGradient id="cb" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="cbM" maskUnits="userSpaceOnUse" x="120" y="270" width="80" height="48"><rect x="120" y="270" width="80" height="48" fill="url(#cb)"/></mask><g class="s-ice" mask="url(#cbM)">${pipe("M172 280V316", "sup", "p-ext", 9)}${pipe("M140 316V280", "ret", "p-ext", 9)}</g>`;
    s += `<ellipse cx="126" cy="287" rx="84" ry="7" fill="url(#shad)"/>${G("translate(86 167) scale(1.04)", oblique())}<g clip-path="url(#cs)">${stream([190, 210, 230, 250].map((y) => `M150 ${y}c20 -4 26 8 44 6s20 6 34 6`), 150, 0, 232, 0)}${vapor(150, 1, "translate(50 236)")}</g>${drip([72, 96, 120, 158, 182], 284)}`;
    s += part("dhw", `<ellipse cx="85" cy="521" rx="52" ry="6" fill="url(#shad)"/>${tank(52, 370, 66, 146)}`);
    /* pavimento radiante a strati, in assonometria */
    s += lg("ly1", [[0, "#d9b48c", 1], [1, "#a87d56", 1]]) + lg("ly2", [[0, "#7c858e", 1], [1, "#59626b", 1]]) + lg("ly3", [[0, "#d8c184", 1], [1, "#a8935c", 1]]);
    const c = 0.888, sn = 0.42, wx = 112, wy = 102, x0 = 62;
    const P = (x, y, z = 0) => [306 - ((wx - wy) / 2) * c + (x - y) * c, 458 + (x + y) * sn - ((wx + wy) / 2) * sn - z];
    const seg = (a, b) => `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`;
    const poly = (fill, ...p) => `<polygon points="${pts(...p)}" fill="${fill}"/>`;
    const layer = (z0, z1, top, a, b) => poly(a, P(0, wy, z1), P(wx, wy, z1), P(wx, wy, z0), P(0, wy, z0)) + poly(b, P(wx, wy, z1), P(wx, 0, z1), P(wx, 0, z0), P(wx, wy, z0)) + poly(top, P(0, 0, z1), P(wx, 0, z1), P(wx, wy, z1), P(0, wy, z1));
    let fl = `<polygon points="${pts(P(0, wy), P(wx, wy), P(wx, 0), P(0, 0))}" fill="#000" opacity=".5" filter="url(#b4)" transform="translate(0 26)"/>`;
    fl += layer(-26, -12, "url(#ly3)", "#8f7f52", "#6f6340") + layer(-12, 0, "url(#ly2)", "#59626b", "#424a52") + '<ellipse class="s-heat" cx="306" cy="452" rx="112" ry="62" fill="url(#warm)"/>';
    const d = times(8, (i) => { const y = 9 + ((wy - 18) * i) / 7; return (i % 2 ? [wx - 8, 8] : [8, wx - 8]).map((x, j) => `${i || j ? "L" : "M"}${P(x, y, 1).map(n).join(" ")}`).join(""); });
    fl += `<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" stroke="#22292f" stroke-width="5.5" transform="translate(0 1.5)"/><path class="fcg" d="${d}" stroke-width="7" filter="url(#b2)"/><path class="fc" d="${d}" stroke-width="4"/><path class="fcw" d="${d}" stroke-width="2"/><path d="${d}" stroke="#fff" stroke-opacity=".3" stroke-width=".8" transform="translate(-.6 -1.2)"/></g>`;
    /* parquet che copre una parte della serpentina */
    const wood = [P(x0, 0, 9), P(wx, 0, 9), P(wx, wy, 9), P(x0, wy, 9)];
    fl += poly("#7b5638", P(x0, wy, 9), P(wx, wy, 9), P(wx, wy, 5), P(x0, wy, 5)) + poly("#5f4229", P(wx, wy, 9), P(wx, 0, 9), P(wx, 0, 5), P(wx, wy, 5)) + poly("url(#ly1)", ...wood);
    fl += `<path d="${[72, 82, 92, 102].map((x) => seg(P(x, 0, 9), P(x, wy, 9))).join("")}${[[62, 30], [72, 70], [82, 22], [92, 58], [102, 84], [72, 12], [92, 14]].map(([x, y]) => seg(P(x, y, 9), P(x + 10, y, 9))).join("")}" stroke="#6b4a30" stroke-width=".8" opacity=".7"/>`;
    fl += `<polygon class="s-heat" points="${pts(...wood)}" fill="url(#warm)" opacity=".8"/>${waves([232, 258, 284, 310, 336, 362, 384], 448, 58, 2.4)}${sparks(230, 385, 446, 10)}`;
    return `${s}${part("floor", fl)}<rect y="530" width="420" height="30" fill="url(#vig)"/>`;
  };

  const SCENES = { mista: [mista, 452, "0 124 420 315"], fedele: [fedele, 500, "0 126 420 315"], schema: [schema, 560, "-50 142 520 390"] };
  const cache = {};
  const scene = (look, prefix, mini) => {
    const [draw, height, crop] = SCENES[look];
    if (!cache[look]) { seed = 7; cache[look] = `<defs>${DEFS}</defs>${draw()}`; }
    const body = cache[look].replace(/ id="/g, ` id="${prefix}-`).replace(/url\(#/g, `url(#${prefix}-`);
    return `<svg viewBox="${mini ? crop : `0 0 420 ${height}`}"${mini ? ' preserveAspectRatio="xMidYMid slice"' : ""} aria-hidden="true">${body}</svg>`;
  };
  return { icon, scene };
})();

/* ---------- consumi delle ultime 24 ore, nella scheda Base ---------- */

const CHART_STYLES = [["curva", "Curva"], ["barre", "Barre"], ["striscia", "Striscia"]];
const USE_SLOTS = 288; // intervalli di 5 minuti
const USE_STEP = 300000;
const USE_POINTS = 6; // con meno valori validi il grafico non c'è
const USE_FULL = 20; // ore: sotto, i dati sono parziali
const USE_REFRESH = 300000;
const USE_RETRY = 60000; // dopo un errore
const USE_STALE = 1800000; // un grafico più vecchio non si mostra: "ora" sarebbe sbagliato

/* Storico ({ s: stato, lu: secondi }) -> 24 ore a passi di 5 minuti, in W. k: quanti W vale l'unità del sensore.
   Ogni stato vale fino al successivo; quelli senza un numero sono un buco. slots: massimo, media e ora del massimo, null senza dati.
   L'energia è la somma di potenza per tempo, solo dove ci sono dati. null con troppo pochi valori. */
function useData(history, k, to) {
  const from = to - USE_SLOTS * USE_STEP;
  const list = (Array.isArray(history) ? history : [])
    .map((x) => ({ t: Math.max(from, Number(x && x.lu) * 1000), v: x && String(x.s).trim() !== "" ? Number(x.s) : NaN }))
    .filter((x) => x.t < to)
    .sort((a, b) => a.t - b.t);
  if (list.filter((x) => Number.isFinite(x.v)).length < USE_POINTS) return null;
  const sums = Array.from({ length: USE_SLOTS }, () => ({ max: -1, at: 0, area: 0, time: 0 }));
  list.forEach((x, i) => {
    if (!Number.isFinite(x.v)) return;
    const w = Math.max(0, x.v * k);
    const end = i + 1 < list.length ? list[i + 1].t : to;
    for (let t = x.t; t < end;) {
      const n = Math.floor((t - from) / USE_STEP);
      const stop = Math.min(end, from + (n + 1) * USE_STEP);
      const s = sums[n];
      if (w > s.max) { s.max = w; s.at = t; }
      s.area += w * (stop - t);
      s.time += stop - t;
      t = stop;
    }
  });
  const time = sums.reduce((a, s) => a + s.time, 0);
  const area = sums.reduce((a, s) => a + s.area, 0);
  if (!time) return null;
  const slots = sums.map((s) => (s.time ? { max: s.max, at: s.at, mean: s.area / s.time } : null));
  return { from, to, slots, max: Math.max(...slots.map((s) => (s ? s.max : 0))), avg: area / time, kwh: area / 3.6e9, hours: time / 3.6e6 };
}

/* I tre picchi più alti: massimi locali sopra il 60 % del massimo, distanti almeno 45 minuti e separati da un calo vero
   (almeno il 15 %), così le oscillazioni sul fianco di un picco non contano. i: posizione in slots. */
function usePeaks(data) {
  const v = data.slots.map((s) => (s ? s.max : 0));
  const out = [];
  v.map((w, i) => ({ i, w, at: data.slots[i] && data.slots[i].at }))
    .filter(({ i, w }) => w > 0 && w >= data.max * 0.6 && (i === 0 || w > v[i - 1]) && (i === v.length - 1 || w >= v[i + 1]))
    .sort((a, b) => b.w - a.w || a.i - b.i)
    .forEach((p) => {
      const apart = (q) => Math.abs(p.at - q.at) >= 45 * 60000 && Math.min(...v.slice(Math.min(p.i, q.i), Math.max(p.i, q.i) + 1)) <= p.w * 0.85;
      if (out.length < 3 && out.every(apart)) out.push(p);
    });
  return out;
}

/* Valori della scala: 1, 2, 2,5 o 5 per una potenza di dieci, al massimo `most` sotto il valore più alto. */
function useTicks(max, most) {
  if (!(max > 0)) return [];
  const ten = 10 ** Math.floor(Math.log10(max) - 1);
  const step = [1, 2, 2.5, 5, 10, 20, 25, 50, 100].map((x) => x * ten).find((x) => max / x <= most);
  return Array.from({ length: Math.floor(max / step + 1e-9) }, (_, i) => (i + 1) * step);
}

/* Prima posizione (x al centro, y della riga) in cui il testo sta nel grafico e non tocca gli altri; null se non ce n'è. */
function placeLabel(text, size, taken, spots, [left, right]) {
  const half = (text.length * size * 0.52) / 2;
  for (const [cx, y] of spots) {
    const x = Math.max(left + half, Math.min(right - half, cx));
    const box = [x - half - 2, y - size, x + half + 2, y + 3];
    if (taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
    taken.push(box);
    return { x, y };
  }
  return null;
}

/* Colore dal freddo al caldo, k da 0 a 1. */
const USE_RAMP = [[0, [31, 111, 139]], [0.25, [43, 184, 166]], [0.5, [255, 196, 77]], [0.72, [255, 138, 60]], [1, [255, 77, 64]]];
function useColor(k) {
  const x = Math.max(0, Math.min(1, k));
  const i = Math.max(1, USE_RAMP.findIndex(([a]) => x <= a));
  const [[a, c], [b, d]] = [USE_RAMP[i - 1], USE_RAMP[i]];
  return `#${c.map((v, n) => Math.round(v + ((d[n] - v) * (x - a)) / (b - a)).toString(16).padStart(2, "0")).join("")}`;
}

/* Curva monotona sui valori, interrotta dove mancano: tratti { d, from, to }. */
function useCurve(values, X, Y) {
  const n = (v) => v.toFixed(1);
  const out = [];
  for (let i = 0; i < values.length; i++) {
    if (values[i] === null) continue;
    const start = i;
    while (i < values.length && values[i] !== null) i++;
    const part = values.slice(start, i).map((v, k) => [X(start + k + 0.5), Y(v)]);
    const p = [[X(start), part[0][1]], ...part, [X(i), part[part.length - 1][1]]];
    const slope = p.slice(1).map((q, k) => (q[1] - p[k][1]) / (q[0] - p[k][0]));
    const tan = p.map((_, k) => { const [l, r] = [slope[k - 1], slope[k]]; return l * r > 0 ? (2 * l * r) / (l + r) : 0; });
    let d = `M${n(p[0][0])} ${n(p[0][1])}`;
    slope.forEach((_, k) => {
      const [[x0, y0], [x1, y1]] = [p[k], p[k + 1]];
      const h = (x1 - x0) / 3;
      d += `C${n(x0 + h)} ${n(y0 + tan[k] * h)} ${n(x1 - h)} ${n(y1 - tan[k + 1] * h)} ${n(x1)} ${n(y1)}`;
    });
    out.push({ d, from: p[0][0], to: X(i) });
  }
  return out;
}

/* Posizione nel grafico (0, 1, ...) sotto una coordinata x, nelle unità del disegno. */
function useSlotAt(x, { x0, x1, bins }) {
  return Math.max(0, Math.min(bins.length - 1, Math.floor(((x - x0) / (x1 - x0)) * bins.length)));
}

/* Potenza con l'unità del grafico; i valori minuscoli restano in W per non diventare "0 kW". */
function useValue(w, kw) {
  return kw && w >= 95 ? { n: String(Number((w / 1000).toFixed(1))).replace(".", ","), u: "kW" } : { n: String(Math.round(w)), u: "W" };
}

/* Sezione completa in uno dei tre stili, larga W pixel. view: quello che serve al cursore. */
function useSection(data, style, W, timeZone, draw) {
  const clock = (t) => fmt(nowMinutes(timeZone, new Date(t)));
  const kw = data.max >= 1000;
  const text = (w) => { const x = useValue(w, kw); return `${x.n} ${x.u}`; };
  const strong = (s) => `<strong>${s}</strong>`;
  const n = (v) => v.toFixed(1);
  const kwh = data.kwh >= 9.95 ? String(Math.round(data.kwh)) : String(Number(data.kwh.toFixed(1))).replace(".", ",");
  const hours = Math.max(1, Math.round(data.hours));
  const span = hours === 1 ? "1 ora" : `${hours} ore`;
  const partial = data.hours < USE_FULL;
  const peaks = usePeaks(data).map((p) => ({ ...p, hm: clock(p.at) }));
  const top = data.max || 1;
  const [x0, x1] = [36, W - 16];
  const { y0, high, svgH, most } = { curva: { y0: 142, high: 115, svgH: 164, most: 4 }, barre: { y0: 136, high: 110, svgH: 158, most: 4 }, striscia: { y0: 112, high: 48, svgH: 134, most: 2.9 } }[style];
  const X = (i) => x0 + (i / USE_SLOTS) * (x1 - x0);
  const Y = (w) => y0 - (w / top) * high;
  const yTop = Y(top);
  const values = data.slots.map((s) => (s ? s.max : null));
  /* Barre e striscia: 15 minuti, il valore più alto dei tre intervalli. */
  const quarters = Array.from({ length: USE_SLOTS / 3 }, (_, i) => data.slots.slice(i * 3, i * 3 + 3).reduce((a, s) => (s && (!a || s.max > a.max) ? s : a), null));
  const bins = style === "barre" ? quarters : data.slots;

  /* Righe della potenza, righe delle ore ogni 6 ore locali, "ora" a destra. */
  let o = useTicks(kw ? data.max / 1000 : data.max, most).map((v) => { const y = Y(kw ? v * 1000 : v); return `<path class="c-gh" d="M${x0} ${n(y)}H${x1}"/><text x="${x0 - 7}" y="${n(y + 4)}" text-anchor="end">${String(Number(v.toFixed(2))).replace(".", ",")}</text>`; }).join("");
  o += `<text x="${x0 - 7}" y="${y0 + 4}" text-anchor="end">${kw ? "kW" : "W"}</text>`;
  for (let t = Math.ceil(data.from / 900000) * 900000; t < data.to; t += 900000) {
    const min = nowMinutes(timeZone, new Date(t));
    if (min % 360) continue;
    const x = X((t - data.from) / USE_STEP);
    o += `<path class="c-gv" d="M${n(x)} ${n(yTop)}V${y0}"/>`;
    if (x1 - x >= 38) o += `<text class="c-h" x="${n(x)}" y="${y0 + 18}" text-anchor="middle">${fmt(min)}</text>`;
  }
  o += `<text class="c-h c-now" x="${x1}" y="${y0 + 18}" text-anchor="end">ora</text>`;

  const at = (p) => X(p.i + 0.5);
  const label = (cls, p, s) => `<text class="${cls}" x="${n(p.x)}" y="${n(p.y)}" text-anchor="middle">${s}</text>`;
  const [first, ...others] = peaks;
  let right = "";
  let above = "";
  let legend = "";
  if (style === "curva") {
    const stops = USE_RAMP.map(([k]) => `<stop offset="${k}" stop-color="${useColor(k)}"/>`).join("");
    o += `<defs><linearGradient id="csl" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y0}" y2="${n(yTop)}">${stops}</linearGradient><linearGradient id="csf" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fff" stop-opacity=".72"/><stop offset="1" stop-color="#fff" stop-opacity=".16"/></linearGradient><mask id="csm"><rect width="${W}" height="${y0}" fill="url(#csf)"/></mask></defs>`;
    for (const c of useCurve(values, X, Y)) o += `<path d="${c.d}V${y0}H${n(c.from)}z" fill="url(#csl)" mask="url(#csm)"/><path class="c-ln" d="${c.d}" stroke="url(#csl)"/>`;
    const taken = peaks.map((p, i) => { const r = i ? 4 : 9; return [at(p) - r, Y(p.w) - r, at(p) + r, Y(p.w) + r]; });
    const last = values[values.length - 1];
    if (last !== null && !peaks.some((p) => x1 - at(p) < 12)) {
      o += `<circle class="c-end" cx="${x1}" cy="${n(Y(last))}" r="3.5"/>`;
      taken.push([x1 - 4, Y(last) - 4, x1 + 4, Y(last) + 4]);
    }
    if (first) {
      const [x, y, say] = [at(first), Y(first.w), `picco ${text(first.w)} alle ${first.hm}`];
      o += `<path d="M${n(x)} ${n(y + 7)}V${y0}" stroke="#fff" stroke-opacity=".35" stroke-dasharray="2 3"/><circle cx="${n(x)}" cy="${n(y)}" r="9" fill="#ff4d40" opacity=".3"/><circle cx="${n(x)}" cy="${n(y)}" r="4.5" fill="#fff" stroke="#ff4d40" stroke-width="2.5"/>`;
      const p = placeLabel(say, 13, taken, [[x, y - 14]], [14, x1]);
      if (p) o += label("c-big", p, say);
    }
    for (const q of others) {
      const [x, y] = [at(q), Y(q.w)];
      o += `<circle class="c-dot" cx="${n(x)}" cy="${n(y)}" r="3"/>`;
      const p = placeLabel(q.hm, 11, taken, [[x, y - 9], [x + 23, y + 1], [x - 23, y + 1], [x + 23, y + 14], [x - 23, y + 14]], [x0 + 2, x1]);
      if (p) o += label("c-t", p, q.hm);
    }
    right = `media ${strong(text(data.avg))} · stima ${strong(`${kwh} kWh`)}`;
  } else if (style === "barre") {
    const colors = ["#35c98b", "#ffb938", "#ff5a4a"];
    const w = (x1 - x0) / quarters.length;
    quarters.forEach((s, i) => {
      if (!s) return;
      const level = s.max > 0.7 * top ? 2 : s.max > 0.35 * top ? 1 : 0;
      const x = x0 + i * w;
      if (level === 2) o += `<rect class="c-hi" x="${x.toFixed(2)}" y="${n(yTop)}" width="${(w + 0.05).toFixed(2)}" height="${high}"/>`;
      const r = Math.min(1.4, y0 - Y(s.max));
      if (r > 0) o += `<path class="c-b" d="M${(x + 0.45).toFixed(2)} ${y0}V${n(Y(s.max) + r)}q0-${n(r)} 1-${n(r)}h${Math.max(0, w - 2.9).toFixed(2)}q1 0 1 ${n(r)}V${y0}z" fill="${colors[level]}" opacity="${level === 2 ? 1 : 0.82}"/>`;
    });
    /* La scritta della media sta dove le barre sono più basse; sotto la linea se sopra ci sono le ore dei picchi. */
    const said = `media ${text(data.avg)}`;
    const wide = Math.ceil((said.length * 5.8) / w);
    const height = (i) => Math.max(...quarters.slice(i, i + wide).map((s) => (s ? s.max : 0)));
    const spots = Array.from({ length: Math.max(1, quarters.length - wide) }, (_, i) => i);
    const best = spots.reduce((a, i) => (height(i) < height(a) ? i : a), 0);
    const y = Y(data.avg);
    o += `<path class="c-base" d="M${x0} ${y0}H${x1}"/><path class="c-avg" d="M${x0} ${n(y)}H${x1}"/>${label("c-t c-m", { x: x0 + (best + wide / 2) * w, y: y - yTop < 18 ? y + 15 : y - 7 }, said)}`;
    const taken = [];
    peaks.forEach((p, i) => {
      const spot = placeLabel(p.hm, i ? 11 : 13, taken, [0, 6, -6, 12, -12, 18, -18].map((dx) => [at(p) + dx, yTop - 6]), [x0, x1]);
      if (spot) o += label(i ? "c-t c-pk" : "c-big", spot, p.hm);
    });
    if (first) right = `picco ${strong(text(first.w))} alle ${strong(first.hm)}`;
    legend = `<div class="c-lg">${["basso", "medio", "picco, oltre il 70% del massimo"].map((s, i) => `<span><i style="background:${colors[i]}"></i>${s}</span>`).join("")}</div>`;
  } else {
    const known = values.filter((v) => v !== null);
    const low = Math.min(top * 0.1, ...known);
    const w = (x1 - x0) / quarters.length;
    o += `<defs><clipPath id="csc"><rect x="${x0}" y="24" width="${x1 - x0}" height="30" rx="7"/></clipPath></defs><g clip-path="url(#csc)">${quarters.map((s, i) => `<rect class="c-q" x="${(x0 + i * w).toFixed(2)}" y="24" width="${(w + 0.3).toFixed(2)}" height="30" fill="${s ? useColor((s.max - low) / (top - low)) : "#26303a"}"/>`).join("")}</g>`;
    for (const c of useCurve(values, X, Y)) o += `<path d="${c.d}V${y0}H${n(c.from)}z" fill="#cbd5df" opacity=".12"/><path class="c-ln c-s" d="${c.d}"/>`;
    o += `<path class="c-base" d="M${x0} ${y0}H${x1}"/>`;
    /* Bollini numerati: se due picchi sono vicini si allargano, la linea torna sul suo picco. */
    const badges = peaks.map((p, rank) => ({ ...p, rank, x: at(p), b: at(p) })).sort((a, b) => a.x - b.x);
    badges.forEach((p, i) => { p.b = Math.max(p.b, i ? badges[i - 1].b + 19 : x0 + 8.5); });
    for (let i = badges.length - 1; i >= 0; i--) badges[i].b = Math.min(badges[i].b, i < badges.length - 1 ? badges[i + 1].b - 19 : x1 - 8.5);
    for (const p of badges) o += `<path d="M${n(p.b)} 18L${n(p.x)} 24V${n(Y(p.w))}" fill="none" stroke="#fff" stroke-opacity=".75"/><circle cx="${n(p.x)}" cy="${n(Y(p.w))}" r="2.5" fill="#fff"/><circle class="c-n" cx="${n(p.b)}" cy="10" r="8.5" fill="${useColor(p.w / top)}"/><text class="c-num" x="${n(p.b)}" y="14" text-anchor="middle">${p.rank + 1}</text>`;
    above = `<div class="c-md"><div><b>${kwh}<u>kWh</u></b><small>stima ${span}</small></div>${peaks.map((p, i) => { const x = useValue(p.w, kw); return `<div><small><i style="background:${useColor(p.w / top)}">${i + 1}</i>${p.hm}</small><b>${x.n}<u>${x.u}</u></b></div>`; }).join("")}</div>`;
    right = ["", "il picco più alto", "i 2 picchi più alti", "i 3 picchi più alti"][peaks.length];
  }
  o += `<g class="c-x" style="display:none"><path d="M0 ${n(style === "striscia" ? 24 : yTop)}V${y0}"/><circle r="3.5"/></g>`;

  /* Le stesse informazioni in parole: picchi nell'etichetta, media, stima e andamento nel testo nascosto. */
  const more = others.map((p) => `${text(p.w)} alle ${p.hm}`).join(" e ");
  const aria = `Grafico dei consumi delle ultime 24 ore${first ? `: picco ${text(first.w)} alle ${first.hm}` : ""}${more ? `, poi ${more}` : ""}. Con le frecce si leggono i valori.`;
  const quarter = USE_SLOTS / 4;
  const parts = [0, 1, 2, 3].map((i) => {
    const list = data.slots.slice(i * quarter, (i + 1) * quarter).filter(Boolean);
    return `dalle ${clock(data.from + i * quarter * USE_STEP)} ${list.length ? text(list.reduce((a, s) => a + s.mean, 0) / list.length) : "nessun dato"}`;
  });
  const said = `Media ${text(data.avg)}, energia stimata ${kwh} kWh${partial ? `, dati parziali: ${span} su 24` : ""}. Media ogni 6 ore: ${parts.join(", ")}.`;
  const html = `<section class="cs${draw ? " c-draw" : ""}" data-chart-style="${style}"><header><h3>${BASE_ART.icon("bolt")}Consumi ultime 24 ore</h3>${right ? `<span>${right}</span>` : ""}</header>${above}<div class="c-w"><div class="c-g" tabindex="0" role="img" aria-label="${esc(aria)}"><svg viewBox="0 0 ${W} ${svgH}" aria-hidden="true">${o}</svg></div><div class="c-tip" aria-hidden="true" hidden></div></div>${legend}${partial ? `<div class="c-par">dati parziali: ${span} su 24</div>` : ""}<p class="sr">${esc(said)}</p><span class="sr c-say" role="status"></span></section>`;
  return { html, view: { x0, x1, W, bins: bins.map((s) => (s ? { w: s.max, y: Y(s.max), hm: clock(s.at) } : null)), start: first ? (style === "barre" ? Math.floor(first.i / 3) : first.i) : bins.length - 1 } };
}

const USE_STYLE = `
.cs{border-top:1px solid var(--hair);padding:13px 0 12px}
.cs header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 12px;padding:0 16px 8px;font-size:12px;line-height:16px;color:#cbd5df;white-space:nowrap}
.cs h3{margin:0;display:flex;align-items:center;gap:5px;font-size:11px;font-weight:500;letter-spacing:.05em;text-transform:uppercase;color:var(--mut)}
.cs h3 .i{width:16px;height:16px;margin-left:-2px;color:#ffd166}
.cs strong{font-weight:500;color:#f2f5f8}
.c-w{position:relative}
.c-g{outline:0;touch-action:pan-y;cursor:crosshair}
.c-g:focus-visible{outline:2px solid #fff;outline-offset:-2px;border-radius:10px}
.c-g svg{width:100%;height:auto;overflow:visible}
.c-g text{paint-order:stroke;stroke:var(--bg);stroke-width:4px;stroke-linejoin:round;font-size:11px;fill:#a7b2be}
.c-g .c-t{fill:#dde5ed}.c-g .c-now{fill:#f2f5f8}
.c-g .c-big{font-size:13px;font-weight:500;fill:#f2f5f8}
.c-g .c-num{fill:#10161c;stroke:none;font-weight:700}
.c-gh{stroke:rgba(255,255,255,.1)}.c-gv{stroke:rgba(255,255,255,.06)}.c-base{stroke:rgba(255,255,255,.24)}
.c-ln{fill:none;stroke-width:2;stroke-linejoin:round}.c-s{stroke:#cbd5df;stroke-width:1.5}
.c-dot{fill:#10161c;stroke:#dde5ed;stroke-width:1.5}.c-end{fill:#f2f5f8}
.c-hi{fill:#ff5a4a;opacity:.13}
.c-avg{stroke:#f2f5f8;stroke-width:1.3;stroke-dasharray:4 3}
.c-x{pointer-events:none}.c-x path{stroke:#fff;stroke-opacity:.8}.c-x circle{fill:#fff;stroke:#10161c;stroke-width:1.5}
.c-tip{position:absolute;z-index:1;top:-6px;transform:translateX(-50%);padding:4px 9px;border-radius:8px;background:#26323d;box-shadow:0 0 0 1px rgba(255,255,255,.2),0 4px 12px rgba(0,0,0,.5);font-size:12px;font-weight:500;line-height:16px;white-space:nowrap;font-variant-numeric:tabular-nums;pointer-events:none}
.c-tip[hidden]{display:none}
/* il valore sotto il puntatore prende il posto delle scritte in alto */
.c-on :is(.c-big,.c-pk){visibility:hidden}
.c-lg{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 16px;padding:9px 12px 0;font-size:11px;color:var(--mut)}
.c-lg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.c-par{padding:6px 16px 0;font-size:11px;color:var(--mut);text-align:center}
.c-md{display:grid;grid-template-columns:1.25fr repeat(3,minmax(0,1fr));align-items:end;padding:2px 14px 10px}
.c-md>div{padding-left:12px;border-left:1px solid var(--hair)}
.c-md>div:first-child{padding-left:2px;border:0}
.c-md b{display:block;font-size:20px}.c-md div:first-child b{font-size:30px}
.c-md small{display:flex;align-items:center;gap:6px;margin-bottom:7px;font-size:12px;color:var(--mut);white-space:nowrap}
.c-md div:first-child small{margin:7px 0 0}
.c-md i{display:grid;place-items:center;width:17px;height:17px;border-radius:50%;font-style:normal;font-size:11px;font-weight:700;color:#10161c}
.c-draw .c-g svg{animation:csin .6s ease-out}
@keyframes csin{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}
@container (max-width:387px){
.c-md{grid-template-columns:repeat(3,minmax(0,1fr));row-gap:10px}
.c-md>div:first-child{grid-column:1/-1;display:flex;align-items:baseline;gap:8px}
.c-md div:first-child small{margin:0}
.c-md>div:nth-child(2){padding-left:2px;border:0}
}
`;

/* Miniature dei tre stili per la tavolozza e l'editor. */
const USE_THUMBS = {
  curva: '<path d="M6 38C14 37 16 34 20 33S24 18 27 18 31 32 36 33 46 36 50 34 54 8 58 8 62 28 67 31 74 34 78 34V42H6z" fill="#2bb8a6" opacity=".3"/><path d="M6 38C14 37 16 34 20 33S24 18 27 18 31 32 36 33 46 36 50 34 54 8 58 8 62 28 67 31 74 34 78 34" fill="none" stroke="#ffc44d" stroke-width="2"/><circle cx="58" cy="8" r="3" fill="#fff" stroke="#ff4d40" stroke-width="2"/>',
  barre: [12, 14, 20, 26, 18, 12, 10, 14, 24, 34, 30, 16].map((h, i) => `<rect x="${7 + i * 6}" y="${42 - h}" width="4" height="${h}" rx="1" fill="${h > 24 ? "#ff5a4a" : h > 13 ? "#ffb938" : "#35c98b"}"/>`).join(""),
  striscia: `${["#23899a", "#2bb8a6", "#ffc44d", "#ff8a3c", "#2bb8a6", "#1f6f8b", "#23899a", "#ffc44d", "#ff4d40", "#ffc44d", "#2bb8a6", "#23899a"].map((c, i) => `<rect x="${6 + i * 6}" y="9" width="6.2" height="13" fill="${c}"/>`).join("")}<path d="M6 39C16 38 22 31 27 31S36 38 42 38 52 27 57 27 66 37 78 38" fill="none" stroke="#cbd5df" stroke-width="1.5"/>`,
};
function pickCharts() {
  return `<div class="looks charts" role="radiogroup" aria-label="Stile del grafico dei consumi">${CHART_STYLES.map(([k, label]) => `<button type="button" role="radio" data-chart="${k}"><span class="th"><svg viewBox="0 0 84 48" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${USE_THUMBS[k]}</svg></span><em>${label}</em></button>`).join("")}</div>`;
}

/* ---------- scheda principale "Base" ---------- */

const BASE_LOOKS = [["fedele", "Fedele"], ["schema", "Schema impianto"], ["mista", "Mista"]];
const BASE_COLORS = [["grigio", "Grigio"], ["bianco", "Bianco"], ["antracite", "Antracite"]];
const PV_MIN = 20; // W: sotto, i pannelli stanno fermi
const PV_FULL = 6000; // W: da qui in su l'animazione è al massimo. Scala fissa, non dipende dall'impianto.
const BASE_CUSTOM = "#6f8a7a"; // proposta quando nessun colore personalizzato è ancora stato scelto

/* Colore valido (nome o #rrggbb), altrimenti null. */
function unitColor(value) {
  const v = String(value === undefined || value === null ? "" : value).trim().toLowerCase();
  if (BASE_COLORS.some(([k]) => k === v)) return v;
  if (/^#[0-9a-f]{3}$/.test(v)) return `#${[...v.slice(1)].map((x) => x + x).join("")}`;
  return /^#[0-9a-f]{6}$/.test(v) ? v : null;
}

/* Stile del grafico dei consumi, null se non esiste. */
const chartStyle = (v) => (CHART_STYLES.some(([k]) => k === v) ? v : null);

/* Aspetto, colore, pannelli, sensori e grafico scritti nella configurazione, con i valori predefiniti ("" = nessun sensore proprio). */
function baseConfigured(config) {
  const id = (v) => (typeof v === "string" ? v.trim() : "");
  return {
    look: config.style || "mista", color: unitColor(config.unit_color) || "grigio", solar: config.solar_panels === true,
    power: id(config.power_entity), out: id(config.outdoor_temp_entity), pv: id(config.pv_entity),
    chart: config.consumption_chart !== false, chartStyle: chartStyle(config.chart_style) || "curva",
  };
}

/* Le scelte fatte con la tavolozza stanno in una sola voce, che non dipende dalla configurazione: nel server di Home Assistant,
   nei dati dell'utente collegato, e in copia nel browser per disegnare subito la scheda.
   Ogni opzione è salvata come { v: scelta, c: valore configurato in quel momento } e vale finché la configurazione di
   quell'opzione è ancora c: chi la cambia nell'editor o nello YAML vince per quella, e le altre scelte restano.
   Se più schede hanno valori configurati diversi per la stessa opzione, al posto di una scelta c'è un elenco, una per ogni c.
   Limite: la voce è comune a tutte le schede Base dell'utente, quindi due schede con lo stesso valore configurato
   per un'opzione ne condividono la scelta. */
const BASE_STORE_KEY = "kronoterm-base-card:v2";
const BASE_SYNC_KEY = "kronoterm-base-card:sync"; // { u: utente, done: già allineato col server, ops: scelte da inviare }
const BASE_SERVER_KEY = "kronoterm_base_card";
const isDict = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const baseMemory = {}; // al posto di localStorage quando il browser lo blocca o è pieno
function readStored(key) {
  let text = baseMemory[key];
  try { if (text === undefined) text = localStorage.getItem(key); } catch (err) { /* niente memoria del browser */ }
  try {
    const x = JSON.parse(text);
    return isDict(x) ? x : {};
  } catch (err) {
    return {};
  }
}
function writeStored(key, value) {
  const text = Object.keys(value).length ? JSON.stringify(value) : null;
  try {
    if (text === null) localStorage.removeItem(key);
    else localStorage.setItem(key, text);
    delete baseMemory[key];
  } catch (err) {
    if (text === null) delete baseMemory[key];
    else baseMemory[key] = text;
  }
}
const sensorChoice = (v) => (v === "" || (typeof v === "string" && /^sensor\.[a-z0-9_]+$/.test(v)) ? v : null);
const BASE_VALID = {
  look: (v) => (BASE_LOOKS.some(([k]) => k === v) ? v : null),
  color: unitColor,
  solar: (v) => (typeof v === "boolean" ? v : null),
  power: sensorChoice,
  out: sensorChoice,
  pv: sensorChoice,
  chart: (v) => (typeof v === "boolean" ? v : null),
  chartStyle,
};
const baseEntries = (x) => (Array.isArray(x) ? x : [x]).filter((e) => e && typeof e === "object" && "c" in e);
function baseChoice(conf) {
  const saved = readStored(BASE_STORE_KEY);
  return Object.fromEntries(Object.keys(conf).map((k) => {
    const mine = baseEntries(saved[k]).find((e) => e.c === conf[k]);
    const v = mine ? BASE_VALID[k](mine.v) : null;
    return [k, v === null ? conf[k] : v];
  }));
}
/* Tornare al valore configurato (v uguale a c) toglie la scelta; le altre voci non si toccano.
   t e d: quando (ms) e su quale dispositivo è stata fatta la scelta. Mancano in quelle delle versioni precedenti. */
function putBaseChoice(saved, { k, v, c, t, d }) {
  const list = baseEntries(saved[k]).filter((e) => e.c !== c);
  if (v !== c) list.push(t ? { v, c, t, d } : { v, c });
  if (list.length) saved[k] = list.length > 1 ? list : list[0];
  else delete saved[k];
}
const entryOf = (saved, k, c) => baseEntries(saved[k]).find((e) => e.c === c);
/* Scelta fatta su un altro dispositivo dopo questa. */
const isNewer = (e, op) => !!e && e.d !== op.d && (e.t || 0) > (op.t || 0);

/* change: solo le opzioni appena scelte. Il browser si aggiorna subito, il server poco dopo l'ultima scelta. */
function saveBaseChoice(conf, change, hass) {
  const saved = readStored(BASE_STORE_KEY);
  const online = !!hass && !!hass.callWS;
  const state = online ? readSync(hass) : null;
  const ops = Object.keys(change).map((k) => {
    const op = { k, v: change[k], c: conf[k] };
    if (!online) return op;
    /* Sempre dopo la scelta che sostituisce, anche se l'orologio di questo dispositivo è indietro. */
    const old = entryOf(saved, k, conf[k]);
    return { ...op, t: Math.max(Date.now(), ((old && old.t) || 0) + 1), d: state.d };
  });
  for (const op of ops) putBaseChoice(saved, op);
  writeStored(BASE_STORE_KEY, saved);
  if (!online) return;
  state.ops = state.ops.filter((x) => !ops.some((op) => op.k === x.k && op.c === x.c)).concat(ops);
  writeStored(BASE_SYNC_KEY, state);
  startSync(hass);
  baseSync.failed = 0;
  scheduleSync(BASE_SYNC_WAIT);
  notifySync();
}

/* Copia sul server: comandi frontend/get_user_data e frontend/set_user_data, permessi a ogni utente per i propri dati.
   Prima di ogni scrittura si rilegge e si cambiano solo le opzioni scelte qui, così non si perdono quelle scritte intanto
   da un altro dispositivo; dopo la scrittura si rilegge per controllare che ci siano davvero. */
const BASE_SYNC_WAIT = 600; // ms dall'ultima scelta
const BASE_SYNC_RETRY = [3000, 15000, 60000, 300000]; // ms: attese dopo gli errori, poi sempre l'ultima
const BASE_SYNC_GAP = 15000; // ms: riletture non più fitte di così
const BASE_SYNC_POLL = 300000; // ms: rilettura periodica, solo con la pagina visibile
const BASE_SYNC_TIMEOUT = 15000; // ms: in una WebView sospesa la risposta può non arrivare mai
const baseSync = { cards: new Set(), hass: null, started: false, running: null, again: false, failed: 0, read: 0, at: 0, error: "", timer: 0, wake: 0 };

/* foreign: la copia nel browser è di un altro utente, quindi non si carica sul server di questo. */
function readSync(hass) {
  const x = readStored(BASE_SYNC_KEY);
  const u = (hass && hass.user && hass.user.id) || "";
  const foreign = x.u !== undefined && x.u !== u;
  const d = (typeof x.d === "string" && x.d) || Math.random().toString(36).slice(2, 8);
  if (foreign) return { u, d, foreign, ops: [] };
  return { ...x, u, d, ops: (Array.isArray(x.ops) ? x.ops : []).filter((op) => isDict(op) && op.k in BASE_VALID) };
}

function scheduleSync(ms) {
  clearTimeout(baseSync.timer);
  baseSync.timer = setTimeout(syncBase, ms);
}

const pageVisible = () => typeof document === "undefined" || document.visibilityState !== "hidden";

/* La scheda torna in vista, l'app riprende o la connessione è tornata: si rilegge, al massimo ogni 15 secondi.
   Il ritorno in vista manda più eventi insieme: contano come uno. */
function wakeSync() {
  const s = baseSync;
  if (!s.started || s.running || !pageVisible()) return;
  const age = Date.now() - s.read;
  clearTimeout(s.wake);
  if (age >= BASE_SYNC_GAP) syncBase();
  else if (age > 1000) s.wake = setTimeout(wakeSync, BASE_SYNC_GAP - age);
}

function startSync(hass) {
  const s = baseSync;
  const old = s.hass && s.hass.connection;
  const now = hass.connection;
  s.hass = hass;
  if (now !== old) {
    if (old && old.removeEventListener) old.removeEventListener("ready", wakeSync);
    if (now && now.addEventListener) now.addEventListener("ready", wakeSync);
  }
  if (s.started) { if (now !== old) wakeSync(); return false; }
  s.started = true;
  if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("visibilitychange", wakeSync);
  if (typeof window !== "undefined" && window.addEventListener) for (const type of ["focus", "pageshow", "online"]) window.addEventListener(type, wakeSync);
  return true;
}

/* Chiamata a ogni aggiornamento di hass e dall'orologio della scheda: legge la prima volta, poi ogni cinque minuti. */
function attachSync(hass) {
  if (!hass || !hass.callWS) return;
  if (startSync(hass)) syncBase();
  else if (!baseSync.failed && Date.now() - baseSync.read >= BASE_SYNC_POLL) wakeSync();
}

function callBase(hass, message) {
  let timer;
  const late = new Promise((ok, no) => { timer = setTimeout(() => no({ code: "timeout" }), BASE_SYNC_TIMEOUT); });
  return Promise.race([hass.callWS({ ...message, key: BASE_SERVER_KEY }), late]).finally(() => clearTimeout(timer));
}

async function readServer(hass) {
  const r = await callBase(hass, { type: "frontend/get_user_data" });
  if (!isDict(r) || !("value" in r)) throw { code: "answer" };
  return isDict(r.value) ? r.value : null;
}

/* Motivo breve di un errore. 3 è "connessione persa" nella libreria di Home Assistant. */
function syncReason(err) {
  const code = err && typeof err === "object" ? err.code : err;
  const known = { 3: "connessione assente", offline: "connessione assente", timeout: "Home Assistant non risponde", check: "la rilettura non corrisponde", answer: "risposta non valida", unknown_command: "comando non disponibile" };
  return known[code] || String((err && err.message) || "errore di Home Assistant").slice(0, 80);
}

/* all: pulsante Salva, si aggiungono anche le scelte presenti qui e assenti sul server. */
async function exchange(hass, all) {
  const server = await readServer(hass);
  const state = readSync(hass);
  const next = { ...server };
  /* Scelte rimaste solo in questo browser: si aggiungono dove il server non ha niente. Dopo la prima volta vale il server,
     altrimenti una scelta tolta da un altro dispositivo tornerebbe. */
  if (!state.foreign && (all || !state.done || !server)) {
    for (const [k, x] of Object.entries(readStored(BASE_STORE_KEY))) {
      if (!(k in BASE_VALID)) continue;
      for (const e of baseEntries(x)) if (BASE_VALID[k](e.v) !== null && !entryOf(next, k, e.c)) putBaseChoice(next, { ...e, k });
    }
  }
  for (const op of state.ops) if (!isNewer(entryOf(next, op.k, op.c), op)) putBaseChoice(next, op);
  writeStored(BASE_STORE_KEY, next);
  refreshBaseCards();
  if (JSON.stringify(next) !== JSON.stringify(server || {})) {
    await callBase(hass, { type: "frontend/set_user_data", value: next });
    const back = (await readServer(hass)) || {};
    const there = ({ k, v, c, t, d }) => {
      const e = entryOf(back, k, c);
      return isNewer(e, { t, d }) || (v === c ? !e : !!e && e.v === v);
    };
    const wanted = Object.keys(next).filter((k) => k in BASE_VALID).flatMap((k) => baseEntries(next[k]).map((e) => ({ ...e, k })));
    if (![...wanted, ...state.ops].every(there)) throw { code: "check" };
  }
  /* Restano da inviare solo le scelte fatte durante la scrittura. */
  const sent = state.ops.map((op) => JSON.stringify(op));
  writeStored(BASE_SYNC_KEY, { u: state.u, d: state.d, done: true, ops: readSync(hass).ops.filter((op) => !sent.includes(JSON.stringify(op))) });
}

function syncBase(all) {
  const s = baseSync;
  if (s.running) { s.again = true; return s.running; }
  clearTimeout(s.timer);
  clearTimeout(s.wake);
  s.again = false;
  s.read = Date.now();
  s.running = exchange(s.hass, all === true).then(() => {
    s.failed = 0;
    s.error = "";
    s.at = Date.now();
  }, (err) => {
    /* Le scelte non si toccano: quelle non inviate restano segnate nel browser. */
    s.error = syncReason(err);
    scheduleSync(BASE_SYNC_RETRY[Math.min(s.failed, BASE_SYNC_RETRY.length - 1)]);
    s.failed += 1;
  }).then(() => {
    s.running = null;
    if (s.again && !s.error) scheduleSync(BASE_SYNC_WAIT);
    notifySync();
    return !s.error;
  });
  return s.running;
}

/* Pulsante Salva (Riprova dopo un errore): subito, dopo l'eventuale scambio già in corso. true se il server ha tutto. */
async function saveNow(hass) {
  if (!hass || !hass.callWS) { baseSync.error = syncReason("offline"); notifySync(); return false; }
  startSync(hass);
  while (baseSync.running) await baseSync.running;
  baseSync.failed = 0;
  return syncBase(true);
}

/* Stato mostrato nella tavolozza. */
function syncStatus(hass) {
  const { error, at } = baseSync;
  const waiting = readSync(hass).ops.length > 0;
  const text = error ? "Non sincronizzato" : waiting ? "Non ancora salvato" : at ? `Sincronizzato ${new Date(at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}` : "Sincronizzazione…";
  return { state: error ? "bad" : waiting || !at ? "wait" : "ok", text, error: error && `${waiting ? "Non riesco a salvare" : "Non riesco a leggere le scelte salvate"}: ${error}` };
}
function notifySync() {
  for (const card of baseSync.cards) try { card._syncState(); } catch (err) { /* solo la scritta dello stato */ }
}

/* Ridisegna solo le schede che cambiano davvero. Senza scelta in memoria la scheda la leggerà al prossimo disegno. */
function refreshBaseCards() {
  for (const card of baseSync.cards) {
    if (!card._choice || card._preview) continue;
    const choice = baseChoice(baseConfigured(card._config));
    if (JSON.stringify(choice) === JSON.stringify(card._choice)) continue;
    card._choice = choice;
    try { card._refresh(); } catch (err) { /* una scheda che non si disegna non ferma il salvataggio */ }
  }
}

/* Configurazione completa della scheda con le scelte in uso, da incollare nell'editor di codice.
   I valori composti sono scritti in JSON, che è anche YAML valido. */
function baseYaml(config, look) {
  const out = { type: "custom:kronoterm-base-card", ...config, style: look.look, unit_color: look.color, solar_panels: look.solar, consumption_chart: look.chart, chart_style: look.chartStyle };
  for (const [key, id] of [["power_entity", look.power], ["outdoor_temp_entity", look.out], ["pv_entity", look.pv]]) {
    if (id) out[key] = id;
    else delete out[key];
  }
  const plain = (v) => typeof v === "string" && /^[a-z][a-z0-9_.:-]*[a-z0-9]$/i.test(v) && !/^(true|false|null|yes|no|on|off)$/i.test(v);
  return `${Object.entries(out).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${plain(v) ? v : JSON.stringify(v)}`).join("\n")}\n`;
}

/* Voci di un menu dei sensori: quelli del tipo richiesto (device_class) presenti in Home Assistant, per nome. Quello in uso c'è sempre. */
function powerOptions(states, none, current, kind = "power") {
  const list = Object.keys(states || {})
    .filter((id) => id.startsWith("sensor.") && ((states[id].attributes || {}).device_class === kind || id === current))
    .map((id) => [id, `${(states[id].attributes || {}).friendly_name || id} (${id})`])
    .sort((a, b) => a[1].localeCompare(b[1], "it"));
  if (current && !list.some(([id]) => id === current)) list.unshift([current, `${current} (non disponibile)`]);
  return [["", none], ...list].map(([id, text]) => `<option value="${esc(id)}"${id === (current || "") ? " selected" : ""}>${esc(text)}</option>`).join("");
}

/* Temperatura in °C di un sensore scelto dall'utente. Senza unità vale come °C; con un'altra unità o senza un numero è null. */
function ownCelsius(st) {
  const v = st && String(st.state).trim() !== "" ? Number(st.state) : NaN;
  const unit = String((st && st.attributes && st.attributes.unit_of_measurement) || "°C").trim().toUpperCase();
  if (!Number.isFinite(v)) return null;
  return unit === "°C" ? v : unit === "°F" ? ((v - 32) * 5) / 9 : null;
}

/* Alba, giorno, tramonto o notte. Da sun.sun; senza, alba alle 7:30 e tramonto alle 17:30. */
const TWILIGHT = 40;
function skyPhase(min, sun, timeZone) {
  const at = (key, fallback) => {
    const d = new Date((sun && sun.attributes && sun.attributes[key]) || NaN);
    return Number.isNaN(d.getTime()) ? fallback : nowMinutes(timeZone, d);
  };
  const rise = at("next_rising", 450), set = at("next_setting", 1050);
  const near = (t) => { const d = Math.abs(min - t); return Math.min(d, 1440 - d) <= TWILIGHT; };
  if (near(rise)) return "alba";
  if (near(set)) return "tramonto";
  return (rise < set ? min > rise && min < set : min > rise || min < set) ? "giorno" : "notte";
}

/* Funzione della pompa -> scena disegnata, testi e colore. */
function baseStatus(fn, defrost, off) {
  if (defrost) return { scene: "defrost", text: "Sbrinamento in corso", fn: "l'unità esterna si libera dal ghiaccio", acc: "#67d3f5" };
  const sys = systemStatus(fn);
  if (sys.active) {
    if (fn === "heating") return { scene: "heating", text: sys.text, fn: "riscaldamento a pavimento", acc: "#ff8a3c" };
    return { scene: sys.circuit === "dhw" ? "dhw" : "other", text: sys.text, fn: sys.fn, acc: sys.circuit === "dhw" ? "#5aa9ff" : "#4ade80" };
  }
  const idle = { scene: "standby", text: sys.text, fn: "", acc: "#a7b2be" };
  if (off) return { ...idle, text: "Pompa spenta" };
  if (fn === "standby") return { ...idle, fn: "nessuna richiesta in questo momento" };
  if (fn === "start") return { ...idle, text: "Pompa in avvio" };
  if (fn === "protection") return { ...idle, fn: "protezione del compressore" };
  return idle;
}

/* Scene: stati, colori del cielo, animazioni. Serve alla scheda e alle miniature. */
const SCENE_STYLE = `
*{box-sizing:border-box}
svg{display:block}
.i{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;flex:none}
[data-color]{--unit-body:#9d9c9a;--unit-front:#211f20;--unit-plinth:#45413e}
[data-color=bianco]{--unit-body:#eceeef;--unit-front:#33383d;--unit-plinth:#4a5056}
[data-color=antracite]{--unit-body:#474c52;--unit-front:#141618;--unit-plinth:#2a2e32}
[data-color=custom]{--unit-body:var(--unit-custom);--unit-front:#24282a;--unit-plinth:#3b4143}
.scn{--hz:45;--rip:calc(142s/var(--hz));--pw:calc(var(--hz)/71);--flow:calc(56.8s/var(--hz));--bg:#10161c;--s0:#0c1c30;--s1:#163e66;--s2:#3f7ba8;--s3:#b9cfd8;--sun:#fff0cf;--h1:#2c5470;--h2:#1c3b4c;--g0:#25373a;--g1:#121b20}
/* w: muri, r: tetto, b: interno, p: piattaforma, d: disco del sole, wsk: cielo riflesso nei vetri, shd: ombra della casa */
.scn{--w0:#f1ede6;--w1:#bbb5ab;--w2:#c9c3b9;--w3:#8f8a82;--r0:#4a5561;--r1:#232b33;--r2:#5b6773;--r3:#323b45;--b0:#6a5646;--b1:#a5866a;--p0:#3b474f;--p1:#222b32;--d0:#fffaf0;--d1:#fffaf0;--wsk:.22;--shd:.4}
.scn{--pv0:#2f67b4;--pv1:#122a57;--pvl:rgba(178,208,245,.5);--pvf:#b4c1cd;--pvr:.3}
.scn[data-sky=giorno]{--pv0:#4a97ee;--pv1:#1546a3;--pvl:rgba(214,234,255,.6);--pvf:#dde6ee;--pvr:.5;--s0:#1d7fd8;--s1:#3d9ce9;--s2:#86ccf6;--s3:#dcf4fb;--sun:#fff3b8;--d0:#fff6b8;--d1:#ffd23f;--h1:#8fc0c9;--h2:#659f72;--g0:#5b9157;--g1:#25352a;--cl:#fff;--w0:#fffdf8;--w1:#e2dbcd;--w2:#ece5d8;--w3:#bfb7a9;--r0:#76838f;--r1:#414c57;--r2:#8492a0;--r3:#55616d;--b0:#8d745e;--b1:#cdac8a;--p0:#8b9aa3;--p1:#46535c;--wsk:.78;--shd:.3}
.scn[data-sky=alba]{--pv0:#5a6fb0;--pv1:#28336a;--pvf:#c4b2bb;--pvr:.3;--s0:#4a5a9c;--s1:#9a7fb8;--s2:#f0a3ac;--s3:#ffdcae;--sun:#ffe3b0;--d0:#fff1cd;--d1:#ffc48a;--h1:#8a7296;--h2:#564c6c;--g0:#4d4c5c;--g1:#1c2029;--cl:#ffd3d3;--w0:#fdebe2;--w1:#d3b4ae;--w2:#dcc2be;--w3:#9b8589;--r0:#665f73;--r1:#332f40;--r2:#756c82;--r3:#423d51;--p0:#5b5a69;--p1:#2e303b;--wsk:.45;--shd:.34}
.scn[data-sky=tramonto]{--pv0:#5a5a9c;--pv1:#272450;--pvf:#c9a596;--pvr:.3;--s0:#3a3472;--s1:#8c4682;--s2:#ea6a55;--s3:#ffb95a;--sun:#ffc061;--d0:#ffe08a;--d1:#ff8a3a;--h1:#743f5c;--h2:#472c47;--g0:#4b3a40;--g1:#1d1b22;--cl:#ffa78c;--w0:#ffe3c6;--w1:#d09f82;--w2:#d9ab91;--w3:#8f6d66;--r0:#6a5560;--r1:#332935;--r2:#78606b;--r3:#443744;--p0:#5a4c54;--p1:#2c282f;--wsk:.35;--shd:.36}
.scn[data-sky=notte]{--pv0:#172a49;--pv1:#0a1428;--pvl:rgba(140,170,210,.28);--pvf:#5d6b7a;--pvr:.06;--s0:#04070f;--s1:#091528;--s2:#11263f;--s3:#1c3850;--sun:#bcd3ee;--h1:#0f2032;--h2:#0a1622;--g0:#121c24;--g1:#0b1116}
.s-heat,.s-dhw,.s-ice{display:none}
[data-fn=heating] .s-heat,[data-fn=dhw] .s-dhw,[data-fn=defrost] .s-ice{display:inline}
[data-run=off] .s-run,[data-fn=defrost] .s-run{display:none}
[data-none~=dhw]:not([data-fn=dhw]) .k-dhw,[data-none~=floor]:not([data-fn=heating]) .k-floor,[data-hide~=dhw] .l-dhw,[data-hide~=floor] .l-floor,[data-hide~=hz] .l-hz{display:none}
/* pannelli: --pvp è la potenza prodotta, da 0 a 1 */
.pv,.pvg,.pvb,.pvs,.pvk,.pvn,.pvy{display:none}
[data-solar=on] .pv,[data-pv=on] :is(.pvg,.pvb,.pvs,.pvk,.pvn){display:inline}
[data-pv=on][data-sky=giorno] .pvy{display:inline}
/* scintille: con più potenza sono più fitte e più veloci */
.pvn{--gap:calc(44px - 27px*var(--pvp,0))}
.pvl{stroke:#d9f25a;opacity:calc(.35 + .4*var(--pvp,0))}
.pvf{stroke:#f4ff9a;stroke-dasharray:.1px calc(var(--gap) - .1px);animation:pvf calc(1.6s/(.4 + 6*var(--pvp,0))) linear infinite}
.pvh{stroke:#c8f03c;opacity:calc(.55 + .45*var(--pvp,0))}
.pvd{fill:#8a95a1}[data-pv=on] .pvd{fill:#b6f03c}
.pvy{opacity:calc(.35 + .6*var(--pvp,0))}
.pvy path{stroke-dasharray:12px 10px;animation:pvy calc(2.4s - 1.4s*var(--pvp,0)) linear infinite}
.pvr{opacity:var(--pvr)}
.pvg{fill:#ffd45e;opacity:calc(.35 + .65*var(--pvp,0));animation:pvg 3.2s ease-in-out infinite}
.pvb{opacity:calc(.12 + .4*var(--pvp,0))}
.pvs{opacity:calc(.55 + .4*var(--pvp,0));animation:pvs calc(5s - 2.2s*var(--pvp,0)) linear infinite}
.pvk path{fill:#fff;transform-box:fill-box;transform-origin:center;animation:pvk 3.2s ease-in-out infinite}
.led,.ledg{fill:#4ade80}.ledg{opacity:.3}
[data-run=off] .led{fill:#8a95a1}[data-run=off] .ledg{display:none}
[data-fn=defrost] :is(.led,.ledg){display:inline;fill:#67d3f5}
.pipe .fl{stroke:#46515d}.pipe .fw,.pipe .gl{display:none}
.sup{--p:#e5482f;--q:#ffc2a3}.ret{--p:#2f6fe0;--q:#b5d6ff}
[data-fn=dhw] .p-dhw .fl,[data-fn=heating] .p-heat .fl,[data-fn=defrost] .p-ext .fl{stroke:var(--p)}
[data-fn=dhw] .p-dhw :is(.fw,.gl),[data-fn=heating] .p-heat :is(.fw,.gl),[data-fn=defrost] .p-ext :is(.fw,.gl){display:inline}
.pipe .fw{stroke:var(--q);stroke-dasharray:9 27;animation:flow var(--flow) linear infinite}
.pipe .gl{stroke:var(--p);opacity:.55}
[data-fn=defrost] .p-ext .fw{animation-direction:reverse}
.coil{stroke:#7f93b5}[data-fn=dhw] .coil{stroke:#ffb58c;stroke-dasharray:15 3;animation:coil var(--flow) linear infinite}
.fc{stroke:#a8673f}[data-fn=heating] .fc{stroke:#ff8a3c}
.fcw{display:none;stroke:#ffe0bd;stroke-dasharray:9 27;animation:flow var(--flow) linear infinite}[data-fn=heating] .fcw{display:inline}
.fcg{display:none;stroke:#ff6a1f}[data-fn=heating] .fcg{display:inline;animation:pulse 2s ease-in-out infinite}
.rip{opacity:clamp(.05,calc(.2*var(--pw)),.34);animation:rip var(--rip) linear infinite}
.airs{opacity:clamp(.15,calc(.6*var(--pw)),.9)}
.as{stroke-dasharray:55 45;animation:as var(--rip) linear infinite}
[data-run=on] :is(.led,.ledg){animation:led var(--rip) ease-in-out infinite}
.hw{animation:hw 2s ease-in-out infinite}
.sp{animation:sp 4s linear infinite}
.bub{fill:#fff;opacity:.7;animation:bub 2s linear infinite}
.mist{animation:mist 4s ease-out infinite}
.drip{animation:drip 1.333s ease-in infinite}
.halo{animation:halo 4s ease-in-out infinite}
.tw{animation:tw 4s ease-in-out infinite}
.stars{display:none}[data-sky=notte] .stars{display:inline}
.astro{transform:translate(var(--sx),var(--sy))}
.rays,.clouds{display:none}[data-sky=giorno] .rays{display:inline}.rays{fill:#ffe680;opacity:.85;animation:spin 90s linear infinite}
.clouds{fill:var(--cl);opacity:.55}[data-sky=giorno] .clouds{opacity:.88}:is([data-sky=giorno],[data-sky=alba],[data-sky=tramonto]) .clouds{display:inline}
.scn:not([data-sky=giorno]) .dayc{display:none}
.cl{animation:cl 80s ease-in-out infinite alternate}.cls{fill:#5f8fb8;opacity:.22}
:is([data-sky=alba],[data-sky=tramonto]) .astro{transform:translate(var(--lx),var(--ly))}
[data-sky=giorno] .lamp{opacity:.25}
.moon{display:none;fill:#e9f1fb}[data-sky=notte] .moon{display:inline}[data-sky=notte] .disc{display:none}
.hw,.mist{transform-box:fill-box;transform-origin:center}
@keyframes rip{to{transform:translateY(145px)}}
@keyframes as{from{stroke-dashoffset:55}to{stroke-dashoffset:-45}}
@keyframes pvs{to{transform:translateX(var(--pvd))}}
@keyframes pvk{0%,40%,100%{transform:scale(0);opacity:0}18%{transform:scale(1);opacity:.95}}
@keyframes pvg{50%{opacity:calc(.2 + .45*var(--pvp,0))}}
@keyframes pvf{to{stroke-dashoffset:calc(-1*var(--gap))}}
@keyframes pvy{to{stroke-dashoffset:-22px}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes cl{from{transform:translateX(-14px)}to{transform:translateX(14px)}}
@keyframes led{50%{opacity:.12}}
@keyframes flow{to{stroke-dashoffset:-36}}
@keyframes coil{to{stroke-dashoffset:-18}}
@keyframes hw{0%{transform:translateY(9px);opacity:0}35%{opacity:.85}100%{transform:translateY(-13px);opacity:0}}
@keyframes sp{0%{transform:translate(0,0);opacity:0}12%{opacity:1}70%{opacity:.6}100%{transform:translate(var(--dx),-74px);opacity:0}}
@keyframes bub{0%{transform:translateY(0);opacity:0}15%{opacity:.75}85%{opacity:.5}100%{transform:translateY(var(--up));opacity:0}}
@keyframes mist{0%{transform:translateY(12px) scale(.6);opacity:0}25%{opacity:.8}100%{transform:translate(12px,-74px) scale(1.5);opacity:0}}
@keyframes drip{0%{transform:translateY(-2px);opacity:0}30%{transform:translateY(0);opacity:1}100%{transform:translateY(12px);opacity:0}}
@keyframes halo{50%{opacity:.82}}
@keyframes tw{50%{opacity:.35}}
@keyframes pulse{0%,100%{opacity:.5}50%{opacity:1}}
@keyframes pi{50%{opacity:.72}}
.mini *{animation:none!important}
.mini .as{stroke-dasharray:none}
.mini .lead{display:none}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.hw{opacity:.7}.rip,[data-pv=on] :is(.pvs,.pvk){display:none}.pvy path{stroke-dasharray:none}.as{stroke-dasharray:none}.sp,.bub,.mist{opacity:.5}}
`;

/* Scelta di aspetto e colore: la stessa nella tavolozza sulla scheda e nell'editor. */
const PICK_STYLE = `
.looks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.cols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:16px}
.looks button,.cols button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:7px;min-width:0;border-radius:10px}
.cols button{padding:5px 0 2px}
.th{position:relative;display:block;width:100%;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:#131c25;box-shadow:0 0 0 1px var(--pl)}
.th svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.looks em,.cols em{font-style:normal;font-size:12.5px;line-height:1.2;color:var(--p2);text-align:center}
.looks [aria-checked=true] .th{box-shadow:0 0 0 2.5px var(--pa)}
.looks [aria-checked=true] em,.cols [aria-checked=true] em{color:var(--p1);font-weight:500}
.looks [aria-checked=true] .th::after{content:"";position:absolute;right:6px;top:6px;width:18px;height:18px;border-radius:50%;background:var(--pa) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 12.5l4 4 8-9'/%3E%3C/svg%3E") center/13px no-repeat}
.charts .th{aspect-ratio:2/1}
.charts[hidden]{display:none}
.dot{width:32px;height:32px;border-radius:50%;background:linear-gradient(90deg,var(--unit-body) 50%,var(--unit-front) 50%);box-shadow:0 0 0 1px var(--pl)}
.cols [aria-checked=true] .dot{box-shadow:0 0 0 3px var(--pb),0 0 0 5px var(--pa)}
.looks button:focus-visible,.cols button:focus-visible{outline:2px solid var(--p1);outline-offset:4px}
.tg{position:relative;width:46px;height:26px;border:0;border-radius:13px;background:var(--p2);cursor:pointer;flex:none}
.tg::before{content:"";position:absolute;inset:-8px}
.tg::after{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff}
.tg[aria-checked=true]{background:var(--pa)}
.tg[aria-checked=true]::after{left:23px}
.tg:focus-visible{outline:2px solid var(--p1);outline-offset:3px}
@container (max-width:387px){.looks em,.cols em{font-size:11px}.cols{gap:2px}}
`;

const BASE_STYLE = `
:host{display:block;container-type:inline-size}
${SCENE_STYLE}${PICK_STYLE}
ha-card{display:block;position:relative;overflow:hidden;max-width:600px;margin:0 auto;border-radius:var(--ha-card-border-radius,16px);background:#10161c;color:#f2f5f8;font-family:var(--paper-font-body1_-_font-family,Roboto,system-ui,sans-serif)}
.stage{--mut:#a7b2be;--hair:rgba(255,255,255,.13);background:var(--bg)}
.scene{display:flow-root;position:relative;background:var(--s0)}
[data-look=schema] .scene{background:#16222e}
.in{position:relative}
.in>svg{width:100%;height:auto}
.top{position:absolute;inset:0 0 auto;z-index:2}
.hd{display:grid;grid-template-columns:62px minmax(0,1fr) 62px;align-items:center;min-height:66px;padding:14px 14px 12px;text-align:center;text-shadow:0 1px 8px rgba(4,10,18,.6)}
.hd h2{margin:0;font-size:17px;font-weight:500;line-height:1.25;overflow-wrap:anywhere}
.hd p{margin:2px 0 0;font-size:13px;line-height:1.3;color:#cbd5df;text-wrap:balance}
.box{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;color:var(--acc);border:1px solid color-mix(in srgb,var(--acc) 45%,transparent);background:color-mix(in srgb,var(--acc) 16%,rgba(8,14,20,.45))}
.clk{font-size:23px;font-weight:300;text-align:right;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.quick .hd{min-height:74px}
.quick .clk{align-self:end;font-size:17px;font-weight:400;line-height:1}
/* Di giorno, all'alba e al tramonto il cielo è chiaro: testata e numeri sopra il disegno hanno uno sfondo scuro. */
.stage:not([data-sky=notte],[data-look=schema]) .top::before{content:"";position:absolute;z-index:-1;inset:0 0 -26px;background:linear-gradient(#10161c 48%,rgba(16,22,28,.72) 68%,rgba(16,22,28,0));pointer-events:none}
.stage:not([data-sky=notte],[data-look=schema]) .bar{background:rgba(14,22,32,.84)}
.stage:not([data-sky=notte]) .v.t::before{content:"";position:absolute;z-index:-1;inset:-7px -8px;border-radius:12px;background:rgba(12,24,38,.66);box-shadow:0 0 0 1px rgba(255,255,255,.14)}
/* stato dei pannelli: l'area copre il tetto per il lettore di schermo, il cartellino c'è solo se producono */
.roof{position:absolute;pointer-events:none;left:14%;right:28%;top:28%;height:32%}
[data-look=mista] .roof{left:34%;right:1%;top:30%;height:24%}
.fv{position:absolute;z-index:2;right:43%;bottom:calc(67% + 11px);display:inline-flex;align-items:center;gap:5px;padding:4px 9px 4px 6px;border-radius:99px;background:rgba(24,22,12,.86);box-shadow:0 0 0 1px rgba(255,209,82,.6),0 0 14px rgba(255,200,60,.4);color:#ffe08a;font-size:12px;font-weight:500;line-height:16px;white-space:nowrap;pointer-events:none}
[data-look=mista] .fv{right:47%;bottom:auto;top:max(31.5%,137px)}
/* "fedele" con i pannelli: posto per il cartellino fra la barra di stato e i numeri */
[data-look=fedele][data-solar=on] .in{margin-top:18px}
[data-look=fedele][data-solar=on][data-titled] .in{margin-top:36px}
.fv svg{width:16px;height:16px;flex:none;fill:#ffd23f;stroke:#ffd23f;stroke-width:2;stroke-linecap:round}
.fv i{width:26px;height:4px;margin-left:2px;border-radius:2px;background:linear-gradient(90deg,#ffd23f,#b6f03c) 0/calc(100%*var(--fill)) 100% no-repeat rgba(255,255,255,.2)}
.fv g{transform-origin:12px 12px;animation:spin 9s linear infinite}
.pal{position:absolute;z-index:3;top:14px;right:14px;display:grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:rgba(255,255,255,.1);color:#d5dee7;cursor:pointer}
.pal .i{width:18px;height:18px}
.pal::after{content:"";position:absolute;inset:-8px}
.pal[aria-expanded=true]{background:#2f6fb3;color:#fff}
.pal:focus-visible,.x:focus-visible{outline:2px solid #fff;outline-offset:2px}
.bar{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);margin:0 14px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:linear-gradient(180deg,rgba(16,26,38,.62),rgba(10,17,25,.5));backdrop-filter:blur(10px);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 6px 18px rgba(0,0,0,.25)}
.bar:empty{display:none}
.bar>div{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:9px 0 8px;font-size:11px;line-height:1;color:#8996a4}
.bar .on{color:#eef3f8}
.bar .on .i{color:var(--c);filter:drop-shadow(0 0 5px color-mix(in srgb,var(--c) 70%,transparent))}
.bar .on::after{content:"";position:absolute;bottom:-1px;width:20px;height:2px;border-radius:2px;background:var(--c)}
.bar .puls .i{animation:pi 2s ease-in-out infinite}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
b{font-weight:300;white-space:nowrap;line-height:1}
u{text-decoration:none;font-size:.46em;font-weight:400;color:var(--mut);margin-left:.18em}
.kv{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);border-top:1px solid var(--hair);padding:13px 0;text-align:center}
.kv>div{min-width:0;padding:0 4px}
.kv>div+div{border-left:1px solid var(--hair)}
.kv small{display:flex;align-items:center;justify-content:center;gap:5px;font-size:11px;font-weight:500;letter-spacing:.05em;text-transform:uppercase;color:var(--mut)}
.kv small .i{width:16px;height:16px;color:var(--c)}
.kv b{display:block;font-size:30px;margin-top:8px}
.kv.s b{font-size:23px}
.kv.l b{font-size:34px}
.kv span,.v span{display:block;font-size:12px;color:var(--mut);margin-top:6px}
.v{position:absolute;z-index:1;text-shadow:0 1px 8px rgba(5,10,16,.65)}
.v.t{top:33%}.v.d{top:82.5%}.v.a{left:16px}.v.z{right:16px;text-align:right}
.v small{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:500;color:#dde5ed}
.v small .i{width:17px;height:17px;color:var(--c)}
.v b{display:block;font-size:32px;margin-top:5px}
.v u{color:#d5dee7}
.v span{color:#d0d9e2;margin-top:4px}
/* "fedele": una riga in più sotto il pavimento, il disegno resta com'è */
[data-look=fedele][data-flow=on] .in{margin-bottom:18px}
[data-look=fedele][data-flow=on] .in::after{content:"";position:absolute;inset:auto 0 -1px;height:3px;background:var(--bg)}
[data-look=fedele] .scene{background:linear-gradient(var(--s0) 50%,var(--bg) 50%)}
.kv span+span{margin-top:3px}
.v span+span{margin-top:2px}
.node{position:absolute;left:59%;right:14px;top:27.143%;height:calc(8.69%*var(--rows));display:flex;flex-direction:column;border:1px solid rgba(255,255,255,.14);border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.02));box-shadow:inset 0 1px 0 rgba(255,255,255,.1)}
.node div{flex:1;display:flex;align-items:center;gap:10px;padding:0 10px}
.node div+div{border-top:1px solid var(--hair)}
.node .i{color:var(--c);width:20px;height:20px}
.node p{margin:0}
.node small{display:block;font-size:11px;color:var(--mut);margin-bottom:3px;white-space:nowrap}
.node b{font-size:21px;display:block}
${USE_STYLE}.warn{padding:12px 16px;border-top:1px solid var(--hair);font-size:13px;color:var(--mut);text-align:center}
.pop{--p1:#f2f5f8;--p2:#aab5c0;--pl:rgba(255,255,255,.2);--pa:#4f9df0;--pb:#1b242d;color-scheme:dark;max-height:calc(100% - 84px);overflow-y:auto;position:absolute;z-index:5;top:72px;left:14px;right:14px;padding:10px 14px 0;border-radius:14px;background:var(--pb);color:var(--p1);box-shadow:0 0 0 1px rgba(255,255,255,.12),0 16px 40px rgba(0,0,0,.6)}
.pop.light{--p1:#1b2127;--p2:#56616c;--pl:rgba(0,0,0,.22);--pa:#0b74c9;--pb:#fff;color-scheme:light}
.pop[hidden]{display:none}
.ph{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.ph strong{font-size:15px;font-weight:500}
.x{width:40px;height:40px;margin:-2px -10px -2px 0;display:grid;place-items:center;border:0;border-radius:10px;background:none;color:var(--p2);cursor:pointer}
.x .i{width:20px;height:20px}
.x:focus-visible{outline-color:var(--p1);outline-offset:-4px}
.pop p{margin:14px 0 0;font-size:12px;color:var(--p2);text-align:center}
.own{display:none;align-items:center;justify-content:center;gap:10px;margin-top:10px;font-size:13px;color:var(--p1)}
[data-color=custom]>.own{display:flex}
.own input{width:48px;height:40px;padding:3px;border:1px solid var(--pl);border-radius:10px;background:none;cursor:pointer}
.pvt{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:14px;padding-top:12px;border-top:1px solid var(--pl);font-size:14px}
.pvt small{display:block;margin-top:2px;font-size:12px;line-height:1.3;color:var(--p2)}
.pop .charts{margin-top:12px}
.st{display:flex;align-items:center;gap:6px;margin:0 4px 0 auto;font-size:12px;color:var(--p2);white-space:nowrap}
.st i{width:9px;height:9px;border-radius:50%;background:#e59a1c}
.st[data-s=ok] i{background:#2fa866}
.st[data-s=bad] i{background:#e5484d}
.act{position:sticky;bottom:0;z-index:1;display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px -14px 0;padding:10px 14px 14px;border-top:1px solid var(--pl);background:var(--pb)}
.act button{min-height:44px;padding:4px 10px;border:1px solid var(--pl);border-radius:10px;background:none;color:var(--p1);font:inherit;font-size:14px;cursor:pointer}
.act .save{border-color:#0b66b3;background:#0b66b3;color:#fff;font-weight:500}
.act button:focus-visible{outline:2px solid var(--p1);outline-offset:2px}
.act [hidden]{display:none}
.act .save.bad{border-color:#b91c1c;background:#b91c1c}
.note{align-self:center;grid-column:1/-1;font-size:13px;line-height:1.35}
.note:empty{display:none}
.note:not(.bad){color:#5fd394}
.light .note:not(.bad){color:#16794a}
.note.bad{color:#ff8f8f}
.light .note.bad{color:#b91c1c}
.act textarea{grid-column:1/-1;box-sizing:border-box;width:100%;padding:8px;border:1px solid var(--pl);border-radius:10px;background:var(--pb);color:var(--p1);font:12px/1.4 monospace;resize:vertical}
.sen{display:block;margin-top:12px;font-size:12px;color:var(--p2)}
.sen[hidden]{display:none}
.sen select{display:block;width:100%;height:40px;margin-top:5px;padding:0 10px;border:1px solid var(--pl);border-radius:10px;background:var(--pb);color:var(--p1);font:inherit;font-size:14px;text-overflow:ellipsis}
.sen select:focus-visible{outline:2px solid var(--p1);outline-offset:2px}
[data-titled] .in{margin-top:18px}
@container (max-width:387px){
.hd{grid-template-columns:52px minmax(0,1fr) 52px}
.hd p{font-size:12.5px}
.clk{font-size:20px}
.in{margin-top:36px}
[data-titled] .in{margin-top:54px}
[data-look=fedele][data-solar=on] .in{margin-top:50px}
[data-look=fedele][data-solar=on][data-titled] .in{margin-top:68px}
[data-look=mista] .fv{top:31.5%}
.kv small{letter-spacing:.02em;gap:4px}
.kv b{font-size:27px}
.v b{font-size:26px;margin-top:3px}
.v span{margin-top:1px}
.v small,.v span{font-size:11px}
.node b{font-size:18px}
.node div{gap:8px;padding:0 8px}
.node small{margin-bottom:1px}
}
`;

/* Gruppi di scelta (radio): aspetto e colore. Lo stato lo mette pickSync. */
function pickLooks(prefix) {
  return `<div class="looks" role="radiogroup" aria-label="Aspetto">${BASE_LOOKS.map(([k, label]) => `<button type="button" role="radio" data-look="${k}"><span class="th scn mini" data-fn="dhw" data-run="on" data-sky="giorno">${BASE_ART.scene(k, `${prefix}${k}`, true)}</span><em>${label}</em></button>`).join("")}</div>`;
}
function pickColors() {
  return `<div class="cols" role="radiogroup" aria-label="Colore dell'unità esterna">${[...BASE_COLORS, ["custom", "Personalizzato"]].map(([k, label]) => `<button type="button" role="radio" data-col="${k}"><i class="dot" data-color="${k}"></i><em>${label}</em></button>`).join("")}</div>`;
}
/* root ha il colore scelto (lo usano le miniature) e quello personalizzato (lo usa il suo pallino). */
function pickSync(root, { look, color, solar, chart, chartStyle: skin }, custom) {
  const name = color.startsWith("#") ? "custom" : color;
  root.dataset.color = name;
  root.dataset.solar = solar ? "on" : "off";
  root.style.setProperty("--unit-custom", custom);
  for (const [attr, value] of [["look", look], ["col", name], ["chart", skin]]) {
    root.querySelectorAll(`[data-${attr}]`).forEach((b) => {
      const on = b.dataset[attr] === value;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }
  root.querySelector("[data-key=consumption_chart]").setAttribute("aria-checked", String(chart));
  root.querySelector(".charts").hidden = !chart;
}
/* Frecce, Inizio e Fine come in ogni gruppo di scelta. */
function pickKey(e) {
  const group = e.target.closest && e.target.closest("[role=radiogroup]");
  if (!group) return;
  const list = [...group.querySelectorAll("[role=radio]")];
  const i = list.indexOf(e.target.closest("[role=radio]"));
  const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
  if (to === undefined || i < 0) return;
  e.preventDefault();
  const next = list[(to + list.length) % list.length];
  next.focus();
  next.click();
}

class KronotermBaseCard extends BaseElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  static getStubConfig() { return { style: "mista" }; }

  static getConfigElement() { return document.createElement("kronoterm-base-card-editor"); }

  setConfig(config) {
    const c = config || {};
    if (c.style && !BASE_LOOKS.some(([k]) => k === c.style)) throw new Error("'style' deve essere mista, fedele oppure schema.");
    if (c.chart_style && !chartStyle(c.chart_style)) throw new Error("'chart_style' deve essere curva, barre oppure striscia.");
    this._config = c;
    this._choice = null;
    this._shown = null;
    const quick = c.quick_switch !== false;
    this.shadowRoot.innerHTML = `<style>${BASE_STYLE}</style><ha-card${quick ? ' class="quick"' : ""}><div class="body"></div>${quick ? `<button type="button" class="pal" aria-label="Cambia aspetto della scheda" aria-haspopup="dialog" aria-expanded="false">${BASE_ART.icon("palette")}</button><div class="pop" role="dialog" aria-label="Aspetto della scheda" hidden></div>` : ""}</ha-card>`;
    this._card = this.shadowRoot.querySelector(".body");
    for (const type of ["pointermove", "pointerdown", "pointerleave", "pointercancel", "keydown", "focusout"]) this._card.addEventListener(type, (e) => this._cursor(e));
    this._pal = quick ? this.shadowRoot.querySelector(".pal") : null;
    this._pop = quick ? this.shadowRoot.querySelector(".pop") : null;
    if (quick) {
      this._pal.addEventListener("click", () => this._toggle());
      this._pop.addEventListener("click", (e) => this._pick(e));
      this._pop.addEventListener("input", (e) => { if (e.target.type === "color") this._choose({ color: e.target.value }); });
      this._pop.addEventListener("change", (e) => { if (e.target.dataset.sensor) this._choose({ [e.target.dataset.sensor]: e.target.value }); });
      this._pop.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.stopPropagation(); this._toggle(false); } else pickKey(e);
      });
    }
    if (this._hass) this._render();
  }

  getCardSize() { return this._config && !this._look().chart ? 12 : 16; }

  set hass(h) {
    this._hass = h;
    if (!this._config) return;
    this._render();
    if (this._config.quick_switch === false) return;
    if (this.isConnected !== false) baseSync.cards.add(this);
    attachSync(h);
  }

  /* Nell'anteprima dell'editor si vede la configurazione, non la scelta salvata.
     L'editor può togliere una scelta salvata: finita la modifica si rilegge. */
  set preview(on) { this._preview = !!on; if (on) this._choice = null; if (on && this._pop) this._toggle(false); if (this._hass && this._config) this._render(); }

  /* Orologio e cielo vanno avanti anche se in casa non cambia niente. */
  connectedCallback() {
    const render = () => { if (this._hass && this._config) this._render(); };
    this._timer = setInterval(() => { render(); if (this._config && this._config.quick_switch !== false) attachSync(this._hass); }, 20000);
    baseSync.cards.add(this);
    this._choice = null; // staccata dalla pagina non riceve le scelte nuove
    render();
    if (typeof ResizeObserver === "undefined") return;
    /* Il grafico si disegna sulla larghezza vera: i testi restano leggibili anche sulla scheda stretta. */
    this._sizes = new ResizeObserver(([x]) => {
      const width = Math.round(x.contentRect.width);
      if (!width || width === this._width) return;
      this._width = width;
      requestAnimationFrame(render);
    });
    this._sizes.observe(this);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._tipTimer);
    clearTimeout(this._noteTimer);
    baseSync.cards.delete(this);
    if (this._sizes) this._sizes.disconnect();
  }
}
KronotermBaseCard.prototype._find = KronotermScheduleCard.prototype._find;
KronotermBaseCard.prototype._findAny = KronotermScheduleCard.prototype._findAny;
KronotermBaseCard.prototype._num = KronotermScheduleCard.prototype._num;
KronotermBaseCard.prototype._statusEntity = KronotermScheduleCard.prototype._statusEntity;
KronotermBaseCard.prototype._power = KronotermCompressorCard.prototype._power;

/* Aspetto, colore, pannelli e sensori da usare: la scelta fatta con la tavolozza vince sulla configurazione. */
KronotermBaseCard.prototype._look = function () {
  const conf = baseConfigured(this._config);
  if (this._config.quick_switch === false || this._preview) return conf;
  return this._choice || (this._choice = baseChoice(conf));
};

KronotermBaseCard.prototype._custom = function () {
  return [this._look().color, baseConfigured(this._config).color, this._lastCustom, BASE_CUSTOM].find((x) => x && x.startsWith("#"));
};

KronotermBaseCard.prototype._toggle = function (open) {
  const show = open === undefined ? this._pop.hidden : open;
  if (show === !this._pop.hidden || (show && this._preview)) return;
  if (show) {
    this._pop.innerHTML = `<div class="ph"><strong>Aspetto della scheda</strong><span class="st"><i></i><span></span></span><button type="button" class="x" aria-label="Chiudi">${BASE_ART.icon("close")}</button></div>${pickLooks("q")}${pickColors()}<label class="own">Colore personalizzato<input type="color"></label><div class="pvt"><span>Pannelli FV<small>Sul tetto, negli aspetti con la casa.</small></span><button type="button" class="tg" role="switch" aria-label="Pannelli FV"></button></div><div class="pvt"><span>Consumi 24 ore<small>Grafico sotto i numeri.</small></span><button type="button" class="tg" data-key="consumption_chart" role="switch" aria-label="Grafico dei consumi delle ultime 24 ore"></button></div>${pickCharts()}${this._sensors()}<p>Salvato in Home Assistant per il tuo utente, su tutti i tuoi dispositivi. Per tutti gli utenti impostalo nell'editor della scheda.</p><div class="act"><div class="note" role="status" aria-live="polite"></div><button type="button" class="save" data-act="save">Salva</button><button type="button" class="copy" data-act="copy">Copia configurazione</button><textarea readonly hidden rows="6" aria-label="Configurazione da copiare"></textarea></div>`;
    this._note = null;
    this._pop.classList.toggle("light", !!(this._hass && this._hass.themes && this._hass.themes.darkMode === false));
    this._syncPop();
  }
  this._pop.hidden = !show;
  this._pal.setAttribute("aria-expanded", String(show));
  if (show) this._pop.querySelector("[data-look][aria-checked=true]").focus();
  else { this._pop.innerHTML = ""; this._pal.focus(); }
};

/* Menu dei sensori propri. L'elenco si legge quando si apre la tavolozza. */
KronotermBaseCard.prototype._sensors = function () {
  const states = this._hass && this._hass.states;
  const { power, out, pv } = this._look();
  const field = (key, label, none, current, kind) => `<label class="sen">${label}<select data-sensor="${key}">${powerOptions(states, none, current, kind)}</select></label>`;
  return field("power", "Sensore consumi", "Predefinito Kronoterm", power) + field("out", "Sensore temperatura esterna", "Predefinito Kronoterm", out, "temperature") + field("pv", "Sensore produzione FV", "Nessuno", pv);
};

KronotermBaseCard.prototype._syncPop = function () {
  const choice = this._look();
  pickSync(this._pop, choice, this._custom());
  this._pop.querySelector(".tg").setAttribute("aria-checked", String(choice.solar));
  this._pop.querySelector("[data-sensor=pv]").parentNode.hidden = !choice.solar;
  this._pop.querySelector("input[type=color]").value = this._custom();
  for (const s of this._pop.querySelectorAll("select")) if (s.value !== choice[s.dataset.sensor]) s.value = choice[s.dataset.sensor];
  this._syncState();
};

/* Punto e scritta accanto al titolo, esito sopra i pulsanti. Si tocca solo ciò che cambia. */
KronotermBaseCard.prototype._syncState = function () {
  if (!this._pop || this._pop.hidden && !this._pop.innerHTML) return;
  const { state, text, error } = syncStatus(this._hass);
  const find = (sel) => this._pop.querySelector(sel);
  const put = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  const mark = find(".st");
  if (mark.dataset.s !== state) mark.dataset.s = state;
  put(find(".st span"), text);
  /* L'esito di "Copia" copre per qualche secondo un errore di salvataggio; durante il salvataggio non si mostra quello vecchio. */
  const note = this._note || (error && !this._saving ? { text: error, bad: true } : { text: "", bad: false });
  const box = find(".note");
  put(box, note.text);
  box.classList.toggle("bad", note.bad);
  /* Un pulsante solo che cambia nome: chi lo ha appena premuto non perde il fuoco. */
  const save = find(".save");
  put(save, this._saving ? "Salvataggio…" : error ? "Riprova" : "Salva");
  save.classList.toggle("bad", !!error && !this._saving);
};

KronotermBaseCard.prototype._say = function (text, bad = false) {
  clearTimeout(this._noteTimer);
  this._note = { text, bad };
  this._noteTimer = setTimeout(() => { this._note = null; this._syncState(); }, 6000);
  this._syncState();
};

KronotermBaseCard.prototype._save = async function () {
  if (this._saving) return;
  this._saving = true;
  this._note = null;
  this._syncState();
  const ok = await saveNow(this._hass);
  this._saving = false;
  if (ok) this._say("Salvato su Home Assistant ✓");
  else this._syncState();
};

/* Negli indirizzi http il browser non dà navigator.clipboard: si seleziona il testo e si copia da lì. */
KronotermBaseCard.prototype._copy = async function () {
  const text = baseYaml(this._config, this._look());
  const area = this._pop.querySelector("textarea");
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (err) {
    area.hidden = false;
    area.value = text;
    area.focus();
    area.select();
    try { ok = document.execCommand("copy"); } catch (e) { /* si copia a mano */ }
  }
  if (ok) { if (!area.hidden) { area.hidden = true; this._pop.querySelector(".copy").focus(); } } else area.hidden = false;
  this._say(ok ? "Configurazione copiata ✓" : "Copia non riuscita: il testo è selezionato, copialo a mano.", !ok);
};

KronotermBaseCard.prototype._pick = function (e) {
  if (e.target.closest(".x")) { this._toggle(false); return; }
  const act = e.target.closest("[data-act]");
  if (act) { if (act.dataset.act === "copy") this._copy(); else this._save(); return; }
  const tg = e.target.closest(".tg");
  if (tg) {
    const key = tg.dataset && tg.dataset.key === "consumption_chart" ? "chart" : "solar";
    this._choose({ [key]: !this._look()[key] });
    return;
  }
  const b = e.target.closest("[role=radio]");
  if (!b) return;
  if (b.dataset.look) this._choose({ look: b.dataset.look });
  else if (b.dataset.chart) this._choose({ chartStyle: b.dataset.chart });
  else this._choose({ color: b.dataset.col === "custom" ? this._custom() : b.dataset.col });
};

KronotermBaseCard.prototype._choose = function (change) {
  const now = this._look();
  if (now.color.startsWith("#")) this._lastCustom = now.color;
  this._choice = { ...now, ...change };
  saveBaseChoice(baseConfigured(this._config), change, this._hass);
  this._refresh();
};

KronotermBaseCard.prototype._refresh = function () {
  if (this._pop && !this._pop.hidden) this._syncPop();
  if (this._hass) this._render();
};

/* Tutto quello che la scheda mostra, letto dalle entità. Un valore che manca è null e non viene disegnato. */
KronotermBaseCard.prototype._model = function () {
  const h = this._hass;
  const f = (k) => this._findAny("sensor", k);
  const bin = (k) => this._find("binary_sensor", k);
  const known = (st) => !!st && st.state !== "unavailable" && st.state !== "unknown";
  const { look, color, solar, power: ownPower, out: ownOut, pv } = this._look();
  const degree = (h.config && h.config.unit_system && h.config.unit_system.temperature) || "°C";
  const unitOf = (st, d) => (st && st.attributes && st.attributes.unit_of_measurement) || d;
  const nf = (v) => String(Number(v.toFixed(1))).replace(".", ",");
  const read = (st, unit) => { const v = this._num(st); return v === null ? null : { n: nf(v), u: unitOf(st, unit), v }; };

  const fnSt = this._statusEntity();
  const fn = fnSt ? fnSt.state : "";
  const fnExists = !!(fnSt || this._find("sensor", "working_function"));
  const defrostSt = bin("defrost_status");
  const sw = this._find("switch", "heatpump_switch");
  const status = baseStatus(fn, !!defrostSt && defrostSt.state === "on", !!sw && sw.state === "off");
  const active = status.scene !== "standby";

  const hz = read(f(["inverter_frequency", "inverter_history"]), "Hz");
  const run = bin("compressor_running");
  const running = known(run) ? run.state === "on" : hz ? hz.v >= HZ_RUNNING : active;

  /* Circuito: misura e temperatura a cui la pompa punta adesso, come nella scheda sistema. */
  const circuit = (climate, sensors, setpoints) => {
    const cl = this._find("climate", climate);
    const a = (cl && cl.attributes) || {};
    const measured = this._num({ state: a.current_temperature });
    const sensor = f(sensors);
    const value = measured !== null ? { n: nf(measured), u: degree } : read(sensor, degree);
    let set = this._num(f(setpoints));
    if (set === null || set >= 500) set = this._num({ state: a.temperature });
    const note = circuitMode(a.preset_mode) === "off" ? "spento" : set === null ? "" : `impostata ${nf(set)}`;
    return { exists: !!(cl || sensor), value, note };
  };
  const floor = circuit("loop_1_temperature", ["loop_1_temperature", "loop_1_temp", "loop_1_thermostat_temperature"], ["loop_1_room_current_setpoint", "loop_1_current_setpoint"]);
  /* Mandata: acqua che entra nel circuito del pavimento. */
  floor.flow = read(f(["loop_1_inlet_temperature", "loop_1_inlet_temp"]), degree);
  const dhw = circuit("dhw_temperature", ["dhw_temperature", "dhw_current_temperature"], "dhw_current_setpoint");
  const outC = ownCelsius(h.states[ownOut]);
  const out = outC === null ? read(f(["temperature_outside", "outdoor_temperature"]), degree) : { n: nf(outC), u: "°C", v: outC, own: "Temperatura esterna" };
  const { pwSt, pw, pwUnit, own } = this._power(ownPower);
  const power = fmtPower(pw, pwUnit);
  if (power && own) power.own = "Consumo";
  const gas = read(f("temperature_compressor_outlet"), degree);

  /* Barra di stato: un'icona c'è solo se c'è l'entità. on: true, false oppure null (stato non noto). */
  const flag = (st) => (known(st) ? st.state === "on" : null);
  const errSt = f(["error_warning", "error_status"]);
  const faultSt = bin("cloud_error");
  const alarm = (known(errSt) && ["warning", "error", "alarm"].includes(errSt.state)) || flag(faultSt) === true ? true : known(errSt) || known(faultSt) ? false : null;
  const cloud = bin("cloud_module_connection");
  const power1 = known(sw) ? sw.state === "on" : active ? true : fnSt ? fn !== "remote_deactivation" : null;
  const fnOn = (scene) => (status.scene === scene ? true : fnSt ? false : null);
  const bar = [
    (sw || fnExists) && ["power", power1 === false ? "Spenta" : "Accesa", "#4ade80", power1],
    fnExists && ["heat", "Riscald.", "#ff8a3c", fnOn("heating"), true],
    fnExists && ["tap", "Acqua", "#5aa9ff", fnOn("dhw"), true],
    defrostSt && ["ice", "Sbrin.", "#67d3f5", flag(defrostSt), true],
    (errSt || faultSt) && ["alarm", "Allarmi", "#f87171", alarm, true],
    cloud && ["cloud", "Cloud", "#4ade80", flag(cloud)],
  ].filter(Boolean);

  const zone = h.config && h.config.time_zone;
  const now = nowMinutes(zone);
  return {
    look, color, status, running,
    /* Nello schema non c'è un tetto. Senza pannelli il sensore non conta. */
    solar: solar && look !== "schema",
    pv: solar && look !== "schema" ? powerW(h.states[pv]) || 0 : 0,
    bar, hz, power, gas, out, floor, dhw, now,
    meter: pwSt, // il sensore da cui arriva il consumo: il grafico legge il suo storico
    sky: skyPhase(now, h.states["sun.sun"], zone),
    any: !!(fnExists || sw || hz || power || out || floor.exists || dhw.exists),
  };
};

const FV_SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.4"/><g><path d="M12 2.5v2.5M12 19v2.5M2.5 12h2.5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g></svg>';

/* Potenza dei pannelli: watt interi sotto 1 kW, poi kW con un decimale. */
function fmtPv(w) {
  const watt = Math.round(w);
  return watt < 1000 ? { n: String(watt), u: "W", say: "watt" } : { n: (watt / 1000).toFixed(1).replace(".", ","), u: "kW", say: "kilowatt" };
}

/* Quanto producono i pannelli, da 0 a 1 a passi di un decimo (piccole variazioni non fanno saltare l'animazione); null = fermi. */
const pvLevel = (w) => (w > PV_MIN ? Math.round(Math.min(1, w / PV_FULL) * 10) / 10 : null);

/* L'area sul tetto serve al lettore di schermo (il disegno è nascosto); il cartellino c'è solo se i pannelli producono. */
function pvPart(w) {
  const level = pvLevel(w);
  const area = (text) => `<div class="roof" role="img" aria-label="${text}"></div>`;
  if (level === null) return area("Fotovoltaico fermo");
  const p = fmtPv(w);
  return `${area(`Fotovoltaico in produzione, ${p.n} ${p.say}`)}<span class="fv" title="FV in produzione" aria-hidden="true">${FV_SUN}FV ${p.n} ${p.u}<i style="--fill:${Math.max(0.05, level)}"></i></span>`;
}

/* Modello -> pezzi di HTML. Ogni pezzo si aggiorna da solo, così le animazioni del disegno non ripartono. */
function baseParts(m, title) {
  const I = BASE_ART.icon;
  const value = (x) => `<b>${esc(x.n)}<u>${esc(x.u)}</u></b>`;
  const note = (...lines) => lines.filter(Boolean).map((text) => `<span>${esc(text)}</span>`).join("");
  const flow = m.floor.flow ? `mandata ${m.floor.flow.n} ${m.floor.flow.u}` : "";
  const data = {
    out: [m.out, "out", "#ffd38a", "aria"],
    floor: [m.floor.value, "heat", "#ff8a3c", m.floor.note, flow],
    dhw: [m.dhw.value, "tap", "#5aa9ff", m.dhw.note],
    hz: [m.hz, "wave", "#4ade80", ""],
    power: [m.power, "bolt", "#ffd166", ""],
    gas: [m.gas, "thermo", "#ff8a3c", ""],
  };
  const shown = (list) => list.filter(([k]) => data[k][0]);
  /* Valore letto da un sensore dell'utente: stessa etichetta, con la spiegazione per puntatore e lettore di schermo. */
  const from = (v) => (v.own ? ` title="da sensore proprio" role="group" aria-label="${v.own}, da sensore proprio"` : "");
  const row = (cls, icons, list) => {
    const cells = shown(list).map(([k, label]) => { const [v, ic, c, ...sub] = data[k]; return `<div style="--c:${c}"${from(v)}><small>${icons ? I(ic) : ""}${label}</small>${value(v)}${note(...sub)}</div>`; });
    return cells.length ? `<div class="kv${cls}">${cells.join("")}</div>` : "";
  };
  let over = "";
  let below = "";
  if (m.look === "fedele") {
    over = shown([["out", "Temp. esterna", "t a"], ["dhw", "Acqua calda sanit.", "t z"], ["floor", "Risc. pavimento", "d a"], ["hz", "Inverter", "d z"]]).map(([k, label, at]) => {
      const [v, ic, c, sub, more] = data[k];
      return `<div class="v ${at}" style="--c:${c}"${from(v)}><small>${I(ic)}${label}</small>${value(v)}${k === "out" ? "" : note(sub.startsWith("impostata") ? `${sub} ${v.u}` : sub, more)}</div>`;
    }).join("");
    below = row(" l", true, [["power", "Consumo"], ["gas", "Gas in uscita"]]);
  } else if (m.look === "schema") {
    const rows = shown([["hz", "Inverter"], ["power", "Consumo"], ["gas", "Gas in uscita"]]);
    if (rows.length) over = `<div class="node" style="--rows:${rows.length}">${rows.map(([k, label]) => `<div style="--c:${data[k][2]}"${from(data[k][0])}>${I(data[k][1])}<p><small>${label}</small>${value(data[k][0])}</p></div>`).join("")}</div>`;
    below = row("", true, [["dhw", "Acqua calda"], ["floor", "Pavimento"], ["out", "Esterna"]]);
  } else {
    below = row("", true, [["out", "Esterna"], ["floor", "Pavimento"], ["dhw", "Acqua calda"]]) + row(" s", false, [["hz", "Inverter"], ["power", "Consumo"], ["gas", "Gas in uscita"]]);
  }
  if (!m.any) below += '<div class="warn">Non trovo le entità Kronoterm.</div>';
  const s = m.status;
  const sub = title ? [s.text, s.fn].filter(Boolean).join(" · ") : s.fn;
  return {
    title: `<h2>${esc(title || s.text)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}`,
    clk: fmt(m.now),
    bar: m.bar.map(([ic, label, c, on, pulse]) => `<div role="listitem" class="${on ? `on${pulse ? " puls" : ""}` : ""}" style="--c:${c}">${I(ic)}${label}<span class="sr">: ${on === null ? "stato non disponibile" : on ? "sì" : "no"}</span></div>`).join(""),
    over, below,
    pv: m.solar ? pvPart(m.pv) : "",
  };
}

/* Attributi del contenitore: lo stato passa da qui al CSS. */
function baseAttributes(m, title) {
  const custom = m.color.startsWith("#");
  /* Frequenza per le animazioni: entro limiti ragionevoli, calma se non si conosce. */
  const hz = m.hz && m.hz.v >= HZ_RUNNING ? Math.round(Math.max(20, Math.min(120, m.hz.v))) : 45;
  const pv = pvLevel(m.pv);
  return {
    "data-solar": m.solar ? "on" : "off", "data-pv": pv === null ? "off" : "on",
    "data-look": m.look, "data-fn": m.status.scene, "data-run": m.running ? "on" : "off", "data-sky": m.sky, "data-color": custom ? "custom" : m.color,
    /* none: circuito che non esiste (si toglie dal disegno); hide: numero che manca (si toglie la sua linea). */
    "data-none": ["floor", "dhw"].filter((k) => m.any && !m[k].exists).join(" "),
    "data-hide": [["floor", m.floor.value], ["dhw", m.dhw.value], ["hz", m.hz]].filter(([, v]) => !v).map(([k]) => k).join(" "),
    "data-flow": m.floor.value && m.floor.flow ? "on" : "off",
    ...(title ? { "data-titled": "" } : {}),
    style: `--hz:${hz};--acc:${m.status.acc}${custom ? `;--unit-custom:${m.color}` : ""}${pv === null ? "" : `;--pvp:${pv}`}`,
  };
}

KronotermBaseCard.prototype._render = function () {
  const title = this._config.title;
  const m = this._model();
  const attrs = baseAttributes(m, title);
  const parts = { ...baseParts(m, title), chart: this._chart(m.meter) };
  const old = this._shown;
  this._shown = { look: m.look, attrs, parts };
  if (!old || old.look !== m.look) {
    const part = (tag, name, more) => `<${tag} ${more ? `${more} ` : ""}data-p="${name}">${parts[name]}</${tag}>`;
    this._card.innerHTML = `<div class="scn stage" ${Object.entries(attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(" ")}><div class="scene"><div class="in">${BASE_ART.scene(m.look, "m")}${part("div", "pv")}${part("div", "over")}</div><div class="top"><div class="hd"><span class="box">${BASE_ART.icon("unit")}</span>${part("div", "title")}${part("div", "clk", 'class="clk"')}</div>${part("div", "bar", 'class="bar" role="list" aria-label="Stato della pompa"')}</div></div>${part("div", "below")}${part("div", "chart")}</div>`;
    return;
  }
  const stage = this._card.firstElementChild;
  for (const [k, v] of Object.entries(attrs)) if (v !== old.attrs[k]) stage.setAttribute(k, v);
  /* Il grafico nuovo riprende fuoco e cursore di quello vecchio. */
  const slot = this._slot;
  const focus = parts.chart !== old.parts.chart && this.shadowRoot.activeElement && this.shadowRoot.activeElement.classList.contains("c-g");
  for (const [k, v] of Object.entries(parts)) if (v !== old.parts[k]) stage.querySelector(`[data-p=${k}]`).innerHTML = v;
  if (parts.chart === old.parts.chart) return;
  if (focus && this._view) stage.querySelector(".c-g").focus({ preventScroll: true });
  this._point(slot);
};

/* Storico del sensore dei consumi, con la stessa chiamata del grafico della frequenza: una lettura ogni 5 minuti per sensore,
   non a ogni aggiornamento di Home Assistant. Se la lettura non riesce resta il grafico di prima, ma non oltre mezz'ora. */
KronotermBaseCard.prototype._loadUse = function (st) {
  const h = this._hass;
  const unit = powerW({ state: "1", attributes: (st && st.attributes) || {} }, "W");
  if (!st || !unit || !h.callWS) return null;
  const id = st.entity_id;
  const key = `${id}|${unit}`;
  const now = Date.now();
  const all = this._uses = this._uses || {};
  const mine = all[key] = all[key] || { next: 0, at: 0, data: null };
  if (now >= mine.next && !mine.busy) {
    mine.busy = true;
    mine.next = now + USE_REFRESH;
    h.callWS({ type: "history/history_during_period", start_time: new Date(now - USE_SLOTS * USE_STEP).toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true })
      .then((r) => { mine.data = useData(r && r[id], unit, now); mine.at = now; })
      .catch(() => { mine.next = now + USE_RETRY; })
      .then(() => { mine.busy = false; if (this._hass && this._config) this._render(); });
  }
  return mine.data && now - mine.at < USE_STALE ? mine.data : null;
};

/* Sezione dei consumi; vuota se è spenta o senza storico. Si ridisegna solo con dati, stile o larghezza nuovi. */
KronotermBaseCard.prototype._chart = function (st) {
  const { chart, chartStyle: skin } = this._look();
  const data = chart ? this._loadUse(st) : null;
  if (!data) { this._drawn = this._view = null; return ""; }
  const width = Math.max(260, Math.min(600, this._width || this.offsetWidth || 420));
  const old = this._drawn;
  if (old && old.data === data && old.skin === skin && old.width === width) return old.html;
  const zone = this._hass.config && this._hass.config.time_zone;
  const { html, view } = useSection(data, skin, width, zone, !old || old.skin !== skin);
  /* Le posizioni cambiano con lo stile: il cursore riparte. */
  if (old && old.skin !== skin) this._slot = null;
  this._drawn = { data, skin, width, html };
  this._view = view;
  return html;
};

/* Cursore del grafico: posizione i, oppure null per toglierlo. say: letto dal lettore di schermo (solo da tastiera). */
KronotermBaseCard.prototype._point = function (i, say) {
  const view = this._view;
  const box = view && this._card.querySelector(".cs");
  this._slot = box && i !== null && i !== undefined ? i : null;
  if (!box) return;
  const line = box.querySelector(".c-x");
  const tip = box.querySelector(".c-tip");
  const off = this._slot === null;
  line.style.display = off ? "none" : "";
  tip.hidden = off;
  box.classList.toggle("c-on", !off);
  if (off) return;
  const bin = view.bins[i];
  const x = view.x0 + ((i + 0.5) / view.bins.length) * (view.x1 - view.x0);
  const v = bin && fmtPower(bin.w, "W");
  const text = bin ? `${bin.hm} · ${v.n} ${v.u}` : "nessun dato";
  line.setAttribute("transform", `translate(${x.toFixed(1)} 0)`);
  const dot = line.querySelector("circle");
  dot.style.display = bin ? "" : "none";
  if (bin) dot.setAttribute("cy", bin.y.toFixed(1));
  tip.textContent = text;
  tip.style.left = `${((Math.max(62, Math.min(view.W - 62, x)) / view.W) * 100).toFixed(2)}%`;
  if (say) box.querySelector(".c-say").textContent = text;
};

KronotermBaseCard.prototype._cursor = function (e) {
  const view = this._view;
  if (!view) return;
  const plot = e.target.closest && e.target.closest(".c-g");
  if (e.type === "keydown") {
    if (!plot) return;
    const last = view.bins.length - 1;
    const from = this._slot === null || this._slot === undefined ? null : this._slot;
    const hour = view.bins.length / 24;
    if (e.key === "Escape" && from !== null) { this._point(null); return; }
    const to = { ArrowRight: from + 1, ArrowUp: from + 1, ArrowLeft: from - 1, ArrowDown: from - 1, PageUp: from + hour, PageDown: from - hour, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    /* La prima freccia parte dal picco più alto. */
    this._point(from === null && e.key !== "Home" && e.key !== "End" ? view.start : Math.max(0, Math.min(last, to)), true);
    return;
  }
  clearTimeout(this._tipTimer);
  /* Il dito che si alza non toglie subito il valore: resta leggibile qualche secondo. */
  if (e.type === "pointerleave" && e.pointerType === "touch") { this._tipTimer = setTimeout(() => this._point(null), 4000); return; }
  if (!plot || e.type === "pointerleave" || e.type === "pointercancel" || e.type === "focusout") { if (this._slot !== null && this._slot !== undefined) this._point(null); return; }
  const r = plot.getBoundingClientRect();
  this._point(useSlotAt(((e.clientX - r.left) / r.width) * view.W, view));
};

/* ---------- editor visuale della scheda "Base" ---------- */

const EDITOR_STYLE = `
:host{display:block;container-type:inline-size;--p1:var(--primary-text-color,#1b2127);--p2:var(--secondary-text-color,#56616c);--pl:var(--divider-color,rgba(0,0,0,.22));--pa:var(--primary-color,#0b74c9);--pb:var(--card-background-color,#fff);color:var(--p1)}
${SCENE_STYLE}${PICK_STYLE}
.ed{padding:4px 4px 8px}
h3{margin:18px 0 10px;font-size:14px;font-weight:500}
h3:first-child{margin-top:4px}
h3+.cols{margin-top:0}
.fld{display:flex;align-items:center;gap:12px;margin-top:16px;min-height:54px;padding:6px 14px;border-radius:6px 6px 0 0;background:color-mix(in srgb,var(--p1) 7%,transparent);border-bottom:1px solid var(--p2)}
.fld:focus-within{border-bottom-color:var(--pa)}
.fld label{flex:1;font-size:12px;color:var(--p2)}
.fld input[type=text]{display:block;width:100%;min-height:26px;border:0;outline:0;background:none;color:var(--p1);font:inherit;font-size:16px;padding:2px 0 0}
.fld input[type=color]{width:40px;height:40px;padding:0;border:0;background:none;cursor:pointer}
.err{margin:6px 14px 0;font-size:12px;color:var(--error-color,#b91c1c)}
.err:empty{display:none}
.ent,.pve{margin:-4px 0 6px}
.ent{margin-top:16px}
.pve[hidden]{display:none}
.pve .fld,.ent .fld{margin-top:0}
ha-entity-picker{display:block}
.pve>small,.ent>small{display:block;margin:6px 14px 0;font-size:12.5px;line-height:1.35;color:var(--p2)}
.sw{display:flex;align-items:center;gap:14px;padding:18px 0}
.sw p{flex:1;margin:0;font-size:15px}
.sw small{display:block;margin-top:3px;font-size:12.5px;line-height:1.35;color:var(--p2)}
`;

class KronotermBaseCardEditor extends BaseElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  set hass(h) { this._hass = h; attachSync(h); for (const f of Object.values(this._fields || {})) if (f.picker) f.el.hass = h; }

  /* Home Assistant lo richiama dopo ogni modifica: la pagina si costruisce una volta, poi si aggiornano solo gli stati. */
  setConfig(config) {
    this._config = config || {};
    if (!this._root) this._build();
    this._sync();
  }
}

KronotermBaseCardEditor.prototype._build = function () {
  this.shadowRoot.innerHTML = `<style>${EDITOR_STYLE}</style><div class="ed"><h3>Aspetto</h3>${pickLooks("e")}<h3>Colore dell'unità esterna</h3>${pickColors()}<div class="fld"><label>Colore personalizzato (esadecimale)<input type="text" class="hex" maxlength="7" spellcheck="false" autocomplete="off"></label><input type="color" aria-label="Scegli il colore"></div><div class="err" role="alert"></div><div class="fld"><label>Titolo (facoltativo)<input type="text" class="name" autocomplete="off"></label></div><div class="ent"><div data-ent="power_entity"></div><small>Contatore o pinza amperometrica (W o kW): prende il posto del consumo Kronoterm. Senza un valore valido torna quello Kronoterm.</small></div><div class="ent"><div data-ent="outdoor_temp_entity"></div><small>Un tuo sensore di temperatura (°C o °F): prende il posto della temperatura esterna Kronoterm. Senza un valore valido torna quella Kronoterm.</small></div><div class="sw"><p>Pannelli FV<small>Disegna i pannelli fotovoltaici sul tetto, negli aspetti con la casa (fedele e mista).</small></p><button type="button" class="tg" role="switch" data-key="solar_panels" aria-label="Pannelli FV"></button></div><div class="pve" hidden><div data-ent="pv_entity"></div><small>Se scegli il sensore della potenza prodotta (W o kW), quando producono la scheda mostra la potenza e anima i pannelli.</small></div><div class="sw"><p>Consumi delle ultime 24 ore<small>Grafico sotto i numeri, dallo storico di Home Assistant del sensore dei consumi. Senza storico non si vede.</small></p><button type="button" class="tg" data-key="consumption_chart" role="switch" aria-label="Consumi delle ultime 24 ore"></button></div>${pickCharts()}<div class="sw"><p>Cambio rapido sulla scheda<small>Mostra il pulsante tavolozza in alto a destra. La scelta fatta da lì è salvata in Home Assistant e vale solo per il tuo utente.</small></p><button type="button" class="tg" data-key="quick_switch" role="switch" aria-label="Cambio rapido sulla scheda"></button></div></div>`;
  const root = this._root = this.shadowRoot.querySelector(".ed");
  root.addEventListener("keydown", pickKey);
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[role=radio]");
    if (b && b.dataset.look) this._set("style", b.dataset.look);
    else if (b && b.dataset.chart) this._set("chart_style", b.dataset.chart === "curva" ? undefined : b.dataset.chart);
    else if (b) this._set("unit_color", b.dataset.col === "custom" ? this._custom() : b.dataset.col);
    const key = !b && e.target.closest(".tg") && e.target.closest(".tg").dataset.key;
    if (key === "solar_panels") this._set(key, this._config.solar_panels === true ? undefined : true);
    else if (key) this._set(key, this._config[key] === false ? undefined : false);
  });
  /* "input" oltre a "change": premendo Salva senza uscire dal campo, "change" può non arrivare. */
  const edit = (e) => {
    const t = e.target;
    if (e.type === "input" && t.classList.contains("hex") && !/^#?[0-9a-f]{6}$/i.test(t.value.trim())) return;
    if (t.classList.contains("name")) this._set("title", t.value.trim() || undefined);
    else if (t.dataset && t.dataset.key) this._set(t.dataset.key, t.value.trim() || undefined);
    else if (t.classList.contains("hex") || t.type === "color") this._hex(t.value);
  };
  root.addEventListener("input", edit);
  root.addEventListener("change", edit);
  this._entityFields();
};

/* Sensori scelti dall'utente: il selettore di entità di Home Assistant, oppure un campo di testo se non c'è.
   Il selettore si carica con l'editor di un'altra scheda: se manca lo chiedo, e quando arriva prende il posto dei campi. */
const EDITOR_SENSORS = [["power_entity", "Sensore consumi (facoltativo)", "sensor.contatore_potenza", "power"], ["outdoor_temp_entity", "Sensore temperatura esterna (facoltativo)", "sensor.termometro_esterno", "temperature"], ["pv_entity", "Sensore produzione FV (facoltativo)", "sensor.fotovoltaico_potenza", "power"]];
KronotermBaseCardEditor.prototype._entityFields = function () {
  const place = (key) => this._root.querySelector(`[data-ent=${key}]`);
  const ready = () => typeof customElements !== "undefined" && !!customElements.get("ha-entity-picker");
  const pickers = () => {
    for (const [key, label, , kind] of EDITOR_SENSORS) {
      const p = document.createElement("ha-entity-picker");
      Object.assign(p, { hass: this._hass, label, includeDomains: ["sensor"], includeDeviceClasses: [kind], allowCustomEntity: true, value: this._config[key] || "" });
      p.addEventListener("value-changed", (e) => {
        e.stopPropagation();
        const value = (e.detail && e.detail.value) || undefined;
        if (value !== (this._config[key] || undefined)) this._set(key, value);
      });
      place(key).replaceChildren(p);
      this._fields[key] = { el: p, picker: true };
    }
  };
  this._fields = {};
  if (ready()) { pickers(); return; }
  for (const [key, label, hint] of EDITOR_SENSORS) {
    place(key).innerHTML = `<div class="fld"><label>${label}<input type="text" data-key="${key}" spellcheck="false" autocomplete="off" placeholder="${hint}"></label></div>`;
    this._fields[key] = { el: place(key).querySelector("input") };
  }
  if (typeof window === "undefined" || !window.loadCardHelpers) return;
  window.loadCardHelpers()
    .then((helpers) => helpers.createCardElement({ type: "entities", entities: [] }))
    .then((card) => card.constructor.getConfigElement && card.constructor.getConfigElement())
    .then(() => { if (ready()) pickers(); })
    .catch(() => { /* restano i campi di testo */ });
};

KronotermBaseCardEditor.prototype._custom = function () {
  const color = baseConfigured(this._config).color;
  if (color.startsWith("#")) this._last = color;
  return this._last || BASE_CUSTOM;
};

KronotermBaseCardEditor.prototype._hex = function (text) {
  const raw = String(text).trim();
  const color = unitColor(raw.startsWith("#") ? raw : `#${raw}`);
  this._root.querySelector(".err").textContent = color ? "" : "Scrivi il colore come #rrggbb, per esempio #6f8a7a.";
  if (color) this._set("unit_color", color);
};

/* Chiave della configurazione -> opzione che si può scegliere anche dalla tavolozza. */
const BASE_OPTIONS = { style: "look", unit_color: "color", solar_panels: "solar", power_entity: "power", outdoor_temp_entity: "out", pv_entity: "pv", consumption_chart: "chart", chart_style: "chartStyle" };

/* undefined toglie la chiave. Le altre chiavi della configurazione restano come sono.
   Il valore scelto qui vince: per questo utente si toglie la scelta della tavolozza fatta sopra lo stesso valore. */
KronotermBaseCardEditor.prototype._set = function (key, value) {
  this._custom();
  const config = { ...this._config };
  if (value === undefined) delete config[key];
  else config[key] = value;
  const option = BASE_OPTIONS[key];
  if (option) {
    const conf = baseConfigured(config);
    saveBaseChoice(conf, { [option]: conf[option] }, this._hass);
  }
  if (value === this._config[key]) { this._sync(); return; }
  this._config = config;
  this._sync();
  this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
};

KronotermBaseCardEditor.prototype._sync = function () {
  const conf = baseConfigured(this._config);
  const root = this._root;
  const custom = this._custom();
  pickSync(root, conf, custom);
  root.querySelector(".hex").value = custom;
  root.querySelector("input[type=color]").value = custom;
  root.querySelector(".err").textContent = "";
  /* mentre si scrive non si tocca il campo: uno spazio finale sparirebbe */
  const put = (el, value) => { if (String(el.value || "").trim() !== value) el.value = value; };
  put(root.querySelector(".name"), this._config.title || "");
  root.querySelector(".tg[data-key=quick_switch]").setAttribute("aria-checked", String(this._config.quick_switch !== false));
  root.querySelector(".tg[data-key=solar_panels]").setAttribute("aria-checked", String(conf.solar));
  root.querySelector(".pve").hidden = !conf.solar;
  for (const [key, f] of Object.entries(this._fields)) {
    if (f.picker) f.el.value = this._config[key] || "";
    else put(f.el, this._config[key] || "");
  }
};

if (typeof customElements !== "undefined" && !customElements.get("kronoterm-base-card")) {
  customElements.define("kronoterm-base-card", KronotermBaseCard);
  customElements.define("kronoterm-base-card-editor", KronotermBaseCardEditor);
  window.customCards = window.customCards || [];
  /* È la scheda principale: prima delle altre nell'elenco. */
  window.customCards.unshift({
    type: "kronoterm-base-card",
    name: "Kronoterm - Base",
    description: "Scheda principale: casa, unità esterna, pavimento e acqua calda animati secondo quello che fa la pompa, con temperature, frequenza, consumo e grafico delle ultime 24 ore.",
  });
}

if (typeof module !== "undefined") {
  module.exports = { fmtPv, toMin, fmt, segments, validateSlots, preview, circuitStatus, daysPreset, describeDay, levelTemps, fmtTemp, circuitIcon, circuitMode, clampStep, systemStatus, cardHead, tapIcon, fmtPower, compressorStatus, todayIso, defrostRows, defrostSection, hzBand, nowMinutes, durationParts, frequencyCurve, frequencyRows, frequencySection, dhwByDay, bandSection, loadRing, KronotermScheduleCard, KronotermControlCard, KronotermShortcutsCard, KronotermSystemCard, KronotermCompressorCard, KronotermBaseCard, KronotermBaseCardEditor, baseYaml, unitColor, powerW, powerOptions, skyPhase, baseStatus, useData, usePeaks, useTicks, useSection, useSlotAt, placeLabel };
}
