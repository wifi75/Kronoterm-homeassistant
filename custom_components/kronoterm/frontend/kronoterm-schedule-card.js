/* Kronoterm - scheda orari (acqua calda sanitaria e riscaldamento a pavimento).
 * Fornita dall'integrazione: non serve aggiungere nessuna risorsa a mano.
 *
 *   type: custom:kronoterm-schedule-card
 *   circuit: floor            # floor | dhw
 *   entity: sensor.pompa_di_calore_kronoterm_orario_riscaldamento_pavimento
 *   title: Orari riscaldamento   # facoltativo
 *   status_entity: sensor.xxx    # facoltativo: di solito viene trovato da solo
 */

const CARD_VERSION = "1.26.6";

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
  const stats = (o.stats || []).filter((x) => x && x.length > 1).map(([label, v, unit, note]) => {
    const text = v === null ? "–" : typeof v === "number" ? String(Number(v.toFixed(1))).replace(".", ",") : v;
    return `<div><small>${esc(label)}</small><b>${esc(text)}${v !== null && unit ? `<u>${esc(unit)}</u>` : ""}</b>${note ? `<span style="display:block;font-size:10px;line-height:1.3;opacity:.65;margin-top:2px">${esc(note)}</span>` : ""}</div>`;
  });
  return `<div class="kh${o.acc ? ` ${o.acc}` : ""}"><div class="kt"><span class="ki">${o.icon}</span><div class="kn"><h2>${esc(o.title)}</h2>${lines}</div></div>${stats.length ? `<div class="kv k${stats.length}">${stats.join("")}</div>` : ""}</div>`;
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

  _setCircuitMode(cm) {
    const cl = this._climate();
    if (!cl || cl.attributes.preset_mode === undefined) return;
    if (circuitMode(cl.attributes.preset_mode) === cm) return;
    const what = this._config.circuit === "dhw" ? "l'acqua calda sanitaria" : "il riscaldamento a pavimento";
    if (cm === "off" && !window.confirm(`Mettere su OFF ${what}? Gli orari non verranno più seguiti finché non torni su AUTO.`)) return;
    const preset = (cl.attributes.preset_modes || []).find((x) => String(x).toLowerCase() === cm) || cm.toUpperCase();
    this._hass.callService("climate", "set_preset_mode", { entity_id: cl.entity_id, preset_mode: preset });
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

  _renderDialog() {
    const d = this._d;
    const circuitName = this._config.circuit === "dhw" ? "acqua calda" : "riscaldamento a pavimento";
    const chips = DAYS.map(([k, n]) => `<button class="chip" data-day="${k}" aria-pressed="${d.days.has(k)}">${n}</button>`).join("");
    const fasce = d.slots.map((s, i) => `<div class="fascia"><div class="step" style="font-size:14px">Fascia ${i + 1}</div>
      <div class="times"><label>Dalle<input type="time" step="900" data-i="${i}" data-f="start" value="${s.start}"></label>
      <label>Alle<input type="time" step="900" data-i="${i}" data-f="end" value="${s.end === "24:00" ? "00:00" : s.end}"></label></div>
      <div class="seg" role="group" aria-label="Livello fascia ${i + 1}">${["comfort", "normal", "eco"].map((m) => `<button data-i="${i}" data-m="${m}" aria-pressed="${s.mode === m}" style="${s.mode === m ? "background:" + MODES[m].color : ""}">${MODES[m].label}${this._temps().levels[m] !== null ? `<br><small>${fmtTemp(this._temps().levels[m])}</small>` : ""}</button>`).join("")}</div>
      ${d.slots.length > 1 ? `<button class="link" data-del="${i}">Togli questa fascia</button>` : ""}</div>`).join("");
    const slots = this._slotsForService();
    const problem = d.days.size ? validateSlots(slots) : "Scegli almeno un giorno.";
    const prev = !problem ? preview([...d.days], slots) : "";
    this._dlgRoot.innerHTML = `<div class="overlay"><div class="dlg" role="dialog" aria-modal="true" aria-label="Modifica orari">
      <h3>Orari ${circuitName}: modifica</h3>
      <p>Quello che imposti <b>sostituisce</b> l'orario dei giorni scelti. Fuori dalle fasce la pompa resta <b>spenta</b>.</p>
      <div class="step"><span>1</span>Quali giorni cambiare</div>
      <div class="chips presets"><button class="link" data-preset="weekdays">Lun–Ven</button><button class="link" data-preset="weekend">Sab–Dom</button><button class="link" data-preset="all">Tutti</button></div>
      <div class="chips">${chips}</div>
      <div class="step"><span>2</span>Le fasce (da ${1} a ${MAX_SLOTS})</div>${fasce}
      ${d.slots.length < MAX_SLOTS ? `<button class="link" data-add="1">+ Aggiungi una fascia</button>` : ""}
      ${prev ? `<div class="prev"><b>Anteprima</b> · ${esc(prev)}</div>` : ""}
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
    root.querySelectorAll("input[type=time]").forEach((inp) => inp.addEventListener("change", () => {
      d.slots[+inp.dataset.i][inp.dataset.f] = inp.value || "00:00"; d.error = ""; this._renderDialog();
    }));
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

  set hass(h) { this._hass = h; if (this._config) this._render(); }

  _title() {
    return this._config.title || (this._config.circuit === "dhw" ? "Acqua calda sanitaria" : "Riscaldamento a pavimento");
  }
}
KronotermControlCard.prototype._find = KronotermScheduleCard.prototype._find;
KronotermControlCard.prototype._num = KronotermScheduleCard.prototype._num;
KronotermControlCard.prototype._climate = KronotermScheduleCard.prototype._climate;
KronotermControlCard.prototype._setMode = function (cm) { KronotermScheduleCard.prototype._setCircuitMode.call(this, cm); };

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

KronotermCompressorCard.prototype._render = function () {
  const f = (k) => this._findAny("sensor", k);
  const nf = (v) => String(Number(v.toFixed(1))).replace(".", ",");
  const unitOf = (st, d) => (st && st.attributes && st.attributes.unit_of_measurement) || d;
  const loadSt = f("hp_load");
  const load = this._num(loadSt);
  const fnSt = this._statusEntity();
  const runSt = this._find("binary_sensor", "compressor_running");
  const st = compressorStatus(load, fnSt ? fnSt.state : "", runSt ? runSt.state : "");

  const capSt = f("current_heating_cooling_capacity");
  const cap = this._num(capSt);
  const copSt = f("cop_value");
  let cop = this._num(copSt);
  /* Consumo: il sensore della pompa; se manca lo ricavo da potenza resa / COP. Nel cloud il sensore è già calcolato così dall'integrazione. */
  const pwSt = (this._config.power_entity && this._hass.states[this._config.power_entity]) || f(["current_heating_cooling_power", "calculated_power_capacity_cop"]);
  let pw = this._num(pwSt);
  let pwUnit = unitOf(pwSt, "W");
  if (pw === null && cap !== null && cop !== null) {
    pw = cop > 0 ? (String(unitOf(capSt, "W")).toLowerCase() === "kw" ? cap * 1000 : cap) / cop : 0;
    pwUnit = "W";
  }
  if (cop === null && cap !== null && pw !== null && pw > 0) {
    const capW = String(unitOf(capSt, "W")).toLowerCase() === "kw" ? cap * 1000 : cap;
    const pwW = String(pwUnit).toLowerCase() === "kw" ? pw * 1000 : pw;
    cop = capW / pwW;
  }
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

  set hass(h) { this._hass = h; if (this._config) this._render(); }
}
KronotermShortcutsCard.prototype._find = KronotermScheduleCard.prototype._find;

KronotermShortcutsCard.prototype._press = function (id, confirm) {
  const st = this._hass.states[id];
  if (!st) return;
  const on = st.state === "on";
  if (confirm && on && !window.confirm("Spegnere la pompa di calore?")) return;
  this._hass.callService("switch", on ? "turn_off" : "turn_on", { entity_id: id });
};

KronotermShortcutsCard.prototype._render = function () {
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
  this._card.querySelectorAll("button[data-r]").forEach((b) => b.addEventListener("click", () => {
    this._hass.callService("select", "select_option", { entity_id: reg.entity_id, option: b.dataset.r });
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

if (typeof module !== "undefined") {
  module.exports = { toMin, fmt, segments, validateSlots, preview, circuitStatus, daysPreset, describeDay, levelTemps, fmtTemp, circuitIcon, circuitMode, clampStep, systemStatus, cardHead, tapIcon, fmtPower, compressorStatus, todayIso, defrostRows, defrostSection, hzBand, nowMinutes, durationParts, frequencyCurve, frequencyRows, frequencySection, dhwByDay, bandSection, loadRing, KronotermScheduleCard, KronotermControlCard, KronotermSystemCard, KronotermCompressorCard };
}
