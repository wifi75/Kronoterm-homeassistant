/* Kronoterm - scheda orari (acqua calda sanitaria e riscaldamento a pavimento).
 * Fornita dall'integrazione: non serve aggiungere nessuna risorsa a mano.
 *
 *   type: custom:kronoterm-schedule-card
 *   circuit: floor            # floor | dhw
 *   entity: sensor.pompa_di_calore_kronoterm_orario_riscaldamento_pavimento
 *   title: Orari riscaldamento   # facoltativo
 *   status_entity: sensor.xxx    # facoltativo: di solito viene trovato da solo
 */

const CARD_VERSION = "1.19.0";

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

const MODE_ORDER = ["comfort", "normal", "eco", "off"];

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
ha-card{padding:16px;display:flex;flex-direction:column;gap:12px;font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
*{box-sizing:border-box}
h2{margin:0;font-size:18px;font-weight:700;color:var(--primary-text-color)}
.head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.pill{display:inline-flex;align-items:center;gap:6px;color:#fff;border-radius:999px;padding:4px 10px;font-size:13px;font-weight:700;line-height:1.2}
.pill.big{padding:6px 12px;font-size:14px}
.pill .n{display:inline-flex;width:14px;height:14px;border-radius:3px;background:#fff;color:#2563eb;font:800 10px/14px system-ui;justify-content:center}
.cicon{flex:none}
.ttl{display:flex;align-items:center;gap:10px;min-width:0}
@keyframes rise{0%{transform:translateY(5px);opacity:0}30%{opacity:1}100%{transform:translateY(-6px);opacity:0}}
.rise.on{animation:rise 1.8s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.rise.on{animation:none;opacity:1}}
.status{border:1px solid var(--divider-color,#e5e7eb);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
.status small{font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--secondary-text-color)}
.status b{font-size:16px}
.status span{font-size:13px;color:var(--primary-text-color)}
.status span.fn{font-size:12px;color:var(--secondary-text-color)}
.legend{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding:8px 6px;border-radius:12px;background:var(--secondary-background-color,#f3f4f6)}
.legend>span{display:flex;align-items:center;justify-content:center;gap:5px;font-size:12px;font-weight:600;color:var(--primary-text-color);min-width:0}
.lt{display:flex;flex-direction:column;line-height:1.15;min-width:0}
.lt small{font-size:11px;font-weight:600;color:var(--secondary-text-color)}
.tt{min-width:0}
.sub{font-size:13px;color:var(--secondary-text-color);margin-top:2px}
.sub b{font-size:15px;color:var(--primary-text-color)}
.legend i{flex:none;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:7px;color:#fff;font-style:normal}
.legend i .n{display:inline-flex;width:14px;height:14px;border-radius:3px;background:#fff;color:#2563eb;font:800 10px/14px system-ui;justify-content:center}
@keyframes blink{0%,100%{opacity:1;box-shadow:0 0 0 0 rgba(37,99,235,.0)}50%{opacity:.35;box-shadow:0 0 0 4px rgba(37,99,235,.25)}}
.legend .cur i{animation:blink 1.4s ease-in-out infinite;outline:2px solid var(--primary-text-color);outline-offset:2px}
@media (prefers-reduced-motion:reduce){.legend .cur i{animation:none}}
.cmode{display:flex;border:1px solid var(--divider-color,#d1d5db);border-radius:10px;overflow:hidden}
.cmode button{flex:1;min-height:34px;border:0;background:transparent;color:var(--primary-text-color);font-size:13px;font-weight:600;cursor:pointer}
.cmode button+button{border-left:1px solid var(--divider-color,#d1d5db)}
.cmode button[aria-pressed=true]{background:var(--primary-color,#2563eb);color:#fff}
.week.dim .wbar{opacity:.35}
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

/* ---------- la scheda ---------- */

const BaseElement = typeof HTMLElement !== "undefined" ? HTMLElement : class {};

class KronotermScheduleCard extends BaseElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._dialog = null;
  }

  static getStubConfig() {
    return { circuit: "floor", entity: "" };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("Manca 'entity': il sensore orario Kronoterm.");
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
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card></ha-card><div class="dlgroot"></div>`;
    this._card = this.shadowRoot.querySelector("ha-card");
    this._dlgRoot = this.shadowRoot.querySelector(".dlgroot");
    this._card.addEventListener("click", (e) => {
      const b = e.target.closest("button.main");
      if (b) { this._opener = b; this._focused = false; this._openDialog(); return; }
      const m = e.target.closest("button[data-cm]");
      if (m) this._setCircuitMode(m.dataset.cm);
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
    const target = this._num(this._find("sensor", dhw ? "dhw_current_setpoint" : "loop_1_room_current_setpoint"));
    return { levels, actual: Number.isFinite(actual) ? actual : null, target };
  }

  _renderMain() {
    const st = this._hass.states[this._config.entity];
    if (!st) {
      this._card.innerHTML = `<div class="warn">Sensore ${esc(this._config.entity)} non trovato.</div>`;
      return;
    }
    const week = st.attributes.schedule;
    const unavailable = st.state === "unavailable" || st.state === "unknown" || !week;
    const mode = MODES[st.state] ? st.state : null;
    const T = this._temps();
    const fnState = this._statusEntity();
    let icon = "";
    if (fnState) {
      const cs = circuitStatus(this._config.circuit, fnState.state);
      icon = circuitIcon(this._config.circuit, cs.active, cs.title + (cs.note ? ". " + cs.note : ""));
    } else {
      icon = circuitIcon(this._config.circuit, false, "Stato del circuito non disponibile");
    }
    const cl = this._climate();
    const cm = cl && cl.attributes ? circuitMode(cl.attributes.preset_mode) : null;
    const follows = cm === null || cm === "auto";
    const modeBar = cm ? `<div class="cmode" role="group" aria-label="Modalità del circuito">${CIRCUIT_MODES.map(([k, l]) => `<button data-cm="${k}" aria-pressed="${k === cm}">${l}</button>`).join("")}</div>` : "";
    const legend = `<div class="legend">${MODE_ORDER.map((m) => `<span class="${m === mode && follows ? "cur" : ""}"${m === mode && follows ? ' title="Livello attivo adesso"' : ""}><i style="background:${MODES[m].color}">${ICONS[m]}</i><span class="lt"><b>${MODES[m].label}</b>${m !== "off" && T.levels[m] !== null ? `<small>${fmtTemp(T.levels[m])}</small>` : ""}</span></span>`).join("")}</div>`;
    const what = this._config.circuit === "dhw" ? "Temperatura dell'acqua" : "Temperatura ambiente";
    const sub = unavailable || !mode ? `<div class="sub">Non disponibile</div>` : T.actual !== null ? `<div class="sub">${what} <b>${fmtTemp(T.actual)}</b></div>` : "";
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
    this._card.innerHTML = `<div class="head"><div class="ttl">${icon}<div class="tt"><h2>${esc(this._title())}</h2>${sub}</div></div></div>${modeBar}${legend}<div class="week${follows ? "" : " dim"}"${follows ? "" : ' title="Gli orari valgono solo in modalità AUTO"'}>${rows}</div><button class="main" ${unavailable ? "disabled" : ""}>${ICONS.edit}Modifica orari</button>`;
  }

  /* ---------- finestra di modifica ---------- */

  _openDialog() {
    const st = this._hass.states[this._config.entity];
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
ha-card{background:#111418;color:#fff;padding:14px;display:flex;flex-direction:column;gap:10px;font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
h2{margin:0;font-size:18px;font-weight:600;letter-spacing:.02em;color:#e5e7eb}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px}
.tile{background:#1b1f25;border:1px solid #2b3139;border-radius:14px;padding:14px 10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;min-height:170px}
.tile .cap{font-size:12px;color:#9ca3af;line-height:1.25}
.pair{display:flex;gap:12px;justify-content:space-around;width:100%}
.pair>div{display:flex;flex-direction:column;align-items:center;gap:6px;flex:1}
.stepper{display:flex;flex-direction:column;align-items:center;gap:2px}
.stepper button{background:transparent;border:0;color:#d1d5db;cursor:pointer;padding:6px 18px;min-height:36px;display:flex;justify-content:center}
.stepper button:disabled{opacity:.3;cursor:default}
.stepper button svg{width:22px;height:14px}
.val{font-size:40px;font-weight:300;line-height:1;border-top:1px solid #4b5563;border-bottom:1px solid #4b5563;padding:6px 14px;white-space:nowrap}
.val small{font-size:16px;vertical-align:top;margin-left:2px}
.pair .val{font-size:26px;padding:4px 10px}
.calc{display:flex;align-items:center;gap:8px;color:#38bdf8;font-size:34px;font-weight:300}
.calc .lv{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;border:2px solid #38bdf8;color:#38bdf8}
.calc .lv svg{width:18px;height:18px}
.calc small{font-size:16px}
.calc .lv .n{font:800 15px system-ui;color:#38bdf8}
.seg3{display:flex;border:1px solid #2b3139;border-radius:10px;overflow:hidden;width:100%;max-width:300px}
.seg3 button{flex:1;min-height:48px;border:0;background:#14171c;color:#d1d5db;font-size:15px;font-weight:600;cursor:pointer}
.seg3 button+button{border-left:1px solid #2b3139}
.seg3 button[aria-pressed=true]{background:#4b5563;color:#fff}
.warn{font-size:13px;color:#9ca3af;padding:8px 0}
`;

const UP = '<svg viewBox="0 0 22 14" aria-hidden="true"><path d="M2 12L11 2l9 10z" fill="currentColor"/></svg>';
const DOWN = '<svg viewBox="0 0 22 14" aria-hidden="true"><path d="M2 2l9 10 9-10z" fill="currentColor"/></svg>';
const HOUSE = '<svg viewBox="0 0 48 48" width="52" height="52" aria-hidden="true"><path d="M6 24L24 8l18 16" fill="none" stroke="#3b82f6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 22v18h24V22" fill="#e5e7eb" stroke="#e5e7eb" stroke-width="2"/><rect x="30" y="28" width="14" height="14" rx="2" fill="#111418" stroke="#e5e7eb" stroke-width="2"/><text x="37" y="39.5" text-anchor="middle" font-size="12" font-weight="800" fill="#fff" font-family="system-ui">1</text></svg>';
const TAP = '<svg viewBox="0 0 48 48" width="52" height="52" aria-hidden="true"><path d="M12 40V20c0-7 5-12 12-12h10v8H26c-3 0-5 2-5 5v19z" fill="#d1d5db"/><path d="M38 28c-3 4-5 6-5 9a5 5 0 0 0 10 0c0-3-2-5-5-9z" fill="#38bdf8"/></svg>';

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
    this._timers = {};
  }

  static getStubConfig() { return { circuit: "floor" }; }

  setConfig(config) {
    if (!config || !["floor", "dhw"].includes(config.circuit)) throw new Error("'circuit' deve essere floor oppure dhw.");
    this._config = config;
    this.shadowRoot.innerHTML = `<style>${CTRL_STYLE}</style><ha-card></ha-card>`;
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
    calc: ovr("current_setpoint_entity") || this._find("sensor", dhw ? "dhw_current_setpoint" : "loop_1_room_current_setpoint"),
    sched: ovr("schedule_entity") || this._find("sensor", dhw ? "schedule_dhw" : "schedule_floor"),
  };
};

/* Valore mostrato: se c'è una modifica in attesa di invio, quella. */
KronotermControlCard.prototype._value = function (kind, E) {
  if (this._pending[kind] !== undefined) return this._pending[kind];
  if (kind === "temp") {
    const v = E.climate && E.climate.attributes ? Number(E.climate.attributes.temperature) : NaN;
    return Number.isFinite(v) ? v : null;
  }
  return this._num(kind === "comfort" ? E.comfort : E.eco);
};

KronotermControlCard.prototype._bump = function (kind, dir) {
  const E = this._ents();
  const cur = this._value(kind, E);
  if (cur === null) return;
  const src = kind === "temp" ? E.climate : kind === "comfort" ? E.comfort : E.eco;
  const a = (src && src.attributes) || {};
  const step = kind === "temp" ? (E.dhw ? 1 : 0.5) : Number(a.step) >= 0.5 ? Number(a.step) : E.dhw ? 1 : 0.5;
  const next = clampStep(cur + dir * step, Number(kind === "temp" ? a.min_temp : a.min), Number(kind === "temp" ? a.max_temp : a.max), step);
  if (next === cur) return;
  this._pending[kind] = next;
  this._render();
  clearTimeout(this._timers[kind]);
  this._timers[kind] = setTimeout(async () => {
    const val = this._pending[kind];
    try {
      if (kind === "temp") await this._hass.callService("climate", "set_temperature", { entity_id: E.climate.entity_id, temperature: val });
      else await this._hass.callService("number", "set_value", { entity_id: src.entity_id, value: val });
    } finally {
      delete this._pending[kind];
      this._render();
    }
  }, 900);
};

KronotermControlCard.prototype._render = function () {
  const h = this._hass;
  const E = this._ents();
  if (!E.climate) {
    this._card.innerHTML = `<h2>${esc(this._title())}</h2><div class="warn">Non trovo i comandi Kronoterm di questo circuito.</div>`;
    return;
  }
  const cm = circuitMode(E.climate.attributes.preset_mode);
  const temp = this._value("temp", E);
  const cmf = this._value("comfort", E);
  const eco = this._value("eco", E);
  const calcRaw = this._num(E.calc);
  const lvl = cm === "auto" ? (E.sched && MODES[E.sched.state] ? E.sched.state : "normal") : "normal";
  const calcOff = cm === "off" || calcRaw === null || calcRaw >= 500 || (cm === "auto" && lvl === "off");
  const stepper = (kind, value, fmtv, label) => `<div class="stepper"><button data-act="${kind}:1" aria-label="Aumenta ${label}">${UP}</button><div class="val">${value === null ? "–" : fmtv(value)}</div><button data-act="${kind}:-1" aria-label="Diminuisci ${label}">${DOWN}</button></div>`;
  const nf = (v) => String(Number(v.toFixed(1))).replace(".", ",");
  const deg = (v) => `${nf(v)}<small>°C</small>`;
  const sign = (v) => `${v > 0 ? "+" : ""}${nf(v)}<small>°C</small>`;
  const mk = (cmode, label) => `<button data-act="mode:${cmode}" aria-pressed="${cm === cmode}">${label}</button>`;
  this._card.innerHTML = `<h2>${esc(this._title())}</h2><div class="grid">
<div class="tile">${E.dhw ? TAP : HOUSE}${stepper("temp", temp, deg, "temperatura impostata")}<div class="cap">Temperatura impostata</div></div>
<div class="tile"><div class="pair">
<div><span style="color:#f97316">${ICONS.comfort.replace(/width="\d+"/, 'width="34"').replace(/height="\d+"/, 'height="34"')}</span>${stepper("comfort", cmf, sign, "scostamento Comfort")}<div class="cap">Scostamento della temperatura in modo COMFORT</div></div>
<div><span style="color:#22c55e">${ICONS.eco.replace(/width="\d+"/, 'width="34"').replace(/height="\d+"/, 'height="34"')}</span>${stepper("eco", eco, sign, "scostamento ECO")}<div class="cap">Scostamento della temperatura in modo ECO</div></div>
</div></div>
<div class="tile"><div class="calc">${calcOff ? "OFF" : `<span class="lv" title="Livello in uso: ${MODES[lvl].label}">${ICONS[lvl]}</span>${nf(calcRaw)}<small>°C</small>`}</div><div class="cap">Temperatura impostata calcolata</div></div>
<div class="tile"><div class="seg3" role="group" aria-label="Modo di operare del circuito">${mk("off", "OFF")}${mk("auto", "AUTO")}${mk("on", "ON")}</div><div class="cap">Modo di operare del circuito ${E.dhw ? "acqua calda" : "riscaldamento"}</div></div>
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

if (typeof module !== "undefined") {
  module.exports = { toMin, fmt, segments, validateSlots, preview, circuitStatus, daysPreset, describeDay, levelTemps, fmtTemp, circuitIcon, circuitMode, clampStep };
}
