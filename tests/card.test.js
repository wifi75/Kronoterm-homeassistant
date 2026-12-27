const test = require("node:test");
const assert = require("node:assert");
const L = require("../custom_components/kronoterm/frontend/kronoterm-schedule-card.js");

test("toMin e fmt convertono gli orari, 24:00 incluso", () => {
  assert.strictEqual(L.toMin("05:30"), 330);
  assert.strictEqual(L.toMin("24:00"), 1440);
  assert.strictEqual(L.fmt(330), "05:30");
  assert.strictEqual(L.fmt(1440), "24:00");
});

test("segments riempie i buchi con off e copre le 24 ore", () => {
  const s = L.segments([{ start: "05:30", end: "16:30", mode: "normal" }]);
  assert.deepStrictEqual(s, [
    { start: 0, end: 330, mode: "off" },
    { start: 330, end: 990, mode: "normal" },
    { start: 990, end: 1440, mode: "off" },
  ]);
});

test("segments con giorno vuoto e' tutto off", () => {
  assert.deepStrictEqual(L.segments([]), [{ start: 0, end: 1440, mode: "off" }]);
});

test("validateSlots rifiuta fine <= inizio, sovrapposizioni e piu' di 3 fasce", () => {
  const ok = { start: "06:00", end: "08:00", mode: "normal" };
  assert.strictEqual(L.validateSlots([ok]), null);
  assert.match(L.validateSlots([{ start: "08:00", end: "08:00", mode: "eco" }]), /dopo/);
  assert.match(L.validateSlots([ok, { start: "07:00", end: "09:00", mode: "eco" }]), /sovrapp/);
  assert.match(L.validateSlots([ok, ok, ok, ok]), /massimo/);
});

test("validateSlots accetta fasce non in ordine se non si sovrappongono", () => {
  assert.strictEqual(L.validateSlots([
    { start: "20:00", end: "23:00", mode: "normal" },
    { start: "12:00", end: "18:00", mode: "comfort" }]), null);
});

test("preview descrive giorni e fasce", () => {
  const t = L.preview(["monday", "tuesday"], [{ start: "12:00", end: "18:00", mode: "comfort" }]);
  assert.match(t, /Lun/);
  assert.match(t, /Comfort 12:00–18:00/);
  assert.match(t, /resto spento/);
});

test("preview senza fasce dice tutto spento", () => {
  assert.match(L.preview(["monday"], []), /tutto il giorno spento/);
});

test("circuitStatus: ogni circuito dice cosa succede a lui, non la funzione generale", () => {
  const f = L.circuitStatus("floor", "heating");
  assert.strictEqual(f.active, true);
  assert.match(f.title, /riscaldando il pavimento/i);
  const d = L.circuitStatus("dhw", "heating");
  assert.strictEqual(d.active, false);
  assert.match(d.title, /non sta scaldando/i);
  assert.match(d.note, /pavimento/i);
});

test("circuitStatus: con funzione ACS e' il pavimento a essere in pausa", () => {
  const d = L.circuitStatus("dhw", "dhw");
  assert.strictEqual(d.active, true);
  assert.match(d.title, /scaldando l'acqua/i);
  const f = L.circuitStatus("floor", "dhw");
  assert.strictEqual(f.active, false);
  assert.match(f.note, /acqua sanitaria/i);
});

test("circuitStatus: standby e funzioni sconosciute", () => {
  assert.match(L.circuitStatus("floor", "standby").title, /attesa/i);
  assert.strictEqual(L.circuitStatus("dhw", "standby").active, false);
  assert.strictEqual(L.circuitStatus("dhw", "qualcosa").active, false);
});

test("daysPreset restituisce i giorni delle scorciatoie", () => {
  assert.deepStrictEqual(L.daysPreset("weekdays"), ["monday", "tuesday", "wednesday", "thursday", "friday"]);
  assert.deepStrictEqual(L.daysPreset("weekend"), ["saturday", "sunday"]);
  assert.strictEqual(L.daysPreset("all").length, 7);
  assert.deepStrictEqual(L.daysPreset("sconosciuto"), []);
});

test("describeDay elenca le fasce con livello e orario, o dice spento", () => {
  assert.strictEqual(
    L.describeDay([{ start: "12:00", end: "18:00", mode: "comfort" }, { start: "20:00", end: "23:00", mode: "normal" }]),
    "Comfort 12:00–18:00, Normal 20:00–23:00");
  assert.strictEqual(L.describeDay([]), "spento tutto il giorno");
});

test("levelTemps calcola Comfort ed Eco dal valore Normal e dagli offset", () => {
  assert.deepStrictEqual(L.levelTemps(45, 6, -5), { comfort: 51, normal: 45, eco: 40 });
  assert.deepStrictEqual(L.levelTemps(21, 0.5, -2), { comfort: 21.5, normal: 21, eco: 19 });
});

test("levelTemps con dati mancanti restituisce null solo dove non si sa", () => {
  assert.deepStrictEqual(L.levelTemps(45, null, -5), { comfort: null, normal: 45, eco: 40 });
  assert.deepStrictEqual(L.levelTemps(null, 6, -5), { comfort: null, normal: null, eco: null });
  assert.deepStrictEqual(L.levelTemps(45, NaN, undefined), { comfort: null, normal: 45, eco: null });
});

test("fmtTemp usa la virgola e toglie gli zeri inutili", () => {
  assert.strictEqual(L.fmtTemp(45), "45 °C");
  assert.strictEqual(L.fmtTemp(21.5), "21,5 °C");
  assert.strictEqual(L.fmtTemp(20.04), "20 °C");
  assert.strictEqual(L.fmtTemp(null), "");
});

test("circuitIcon anima le onde solo quando il circuito sta lavorando", () => {
  for (const circuit of ["floor", "dhw"]) {
    const on = L.circuitIcon(circuit, true, "attivo");
    const off = L.circuitIcon(circuit, false, "fermo");
    assert.strictEqual((on.match(/class="rise on"/g) || []).length, 3);
    assert.strictEqual((off.match(/class="rise on"/g) || []).length, 0);
    assert.match(on, /<title>attivo<\/title>/);
  }
});

test("circuitMode riconosce Spento/Automatico/Acceso e ignora i preset sconosciuti", () => {
  const { circuitMode } = require("../custom_components/kronoterm/frontend/kronoterm-schedule-card.js");
  assert.equal(circuitMode("AUTO"), "auto");
  assert.equal(circuitMode("off"), "off");
  assert.equal(circuitMode("ON"), "on");
  assert.equal(circuitMode("eco"), null);
  assert.equal(circuitMode(undefined), null);
});

test("clampStep arrotonda al passo e rispetta minimo e massimo", () => {
  assert.equal(L.clampStep(21.3 + 0.5, 10, 90, 0.5), 22);
  assert.equal(L.clampStep(89.6, 10, 90, 1), 90);
  assert.equal(L.clampStep(91, 10, 90, 1), 90);
  assert.equal(L.clampStep(5, 10, 90, 1), 10);
  assert.equal(L.clampStep(-5.5, -10, 0, 0.5), -5.5);
  assert.equal(L.clampStep(21.5 + 0.1, 10, 30, 0.1), 21.6);
  assert.equal(L.clampStep(21.6 - 0.1, 10, 30, 0.1), 21.5);
});

test("systemStatus descrive cosa sta facendo la pompa", () => {
  assert.equal(L.systemStatus("dhw").circuit, "dhw");
  assert.equal(L.systemStatus("dhw").active, true);
  assert.equal(L.systemStatus("dhw").text, "Pompa in funzione");
  assert.equal(L.systemStatus("dhw").fn, "produzione acqua calda sanitaria");
  assert.equal(L.systemStatus("heating").circuit, "floor");
  assert.equal(L.systemStatus("standby").active, false);
  assert.match(L.systemStatus("sconosciuto").text, /attesa/);
  // Senza lo stato non dico che la pompa è in attesa
  for (const fn of ["", "unavailable", "unknown"]) assert.equal(L.systemStatus(fn).text, "Pompa: stato non disponibile");
});

test("fmtPower usa watt sotto 1 kW e kW sopra, accetta anche kW", () => {
  assert.deepEqual(L.fmtPower(820, "W"), { n: "820", u: "W" });
  assert.deepEqual(L.fmtPower(1340, "W"), { n: "1,34", u: "kW" });
  assert.deepEqual(L.fmtPower(5.6, "kW"), { n: "5,60", u: "kW" });
  assert.equal(L.fmtPower(null, "W"), null);
});

test("compressorStatus: acceso se il carico è sopra 0, sconosciuto se manca", () => {
  assert.equal(L.compressorStatus(62, "dhw").on, true);
  assert.match(L.compressorStatus(62, "dhw").fn, /acqua calda/);
  assert.equal(L.compressorStatus(0, "dhw").on, false);
  assert.match(L.compressorStatus(0, "dhw").text, /fermo/);
  assert.equal(L.compressorStatus(null, "dhw").known, false);
});

test("compressorStatus: senza carico usa il sensore del compressore, poi la funzione", () => {
  assert.equal(L.compressorStatus(null, "heating", "on").on, true);
  assert.equal(L.compressorStatus(null, "heating", "on").text, "Compressore in funzione");
  assert.match(L.compressorStatus(null, "heating", "on").fn, /riscaldamento/);
  assert.equal(L.compressorStatus(null, "standby", "off").text, "Compressore fermo");
  // Il carico, quando c'è, vince sempre
  assert.equal(L.compressorStatus(0, "heating", "on").on, false);
  assert.equal(L.compressorStatus(62, "heating", "off").on, true);
  // Solo la funzione: dice cosa fa la pompa, non che il compressore gira
  for (const running of [undefined, "unavailable", "unknown"]) {
    const st = L.compressorStatus(null, "heating", running);
    assert.deepEqual([st.known, st.on, st.text, st.fn], [false, false, "Pompa in funzione", "riscaldamento"]);
  }
  assert.match(L.compressorStatus(null, "", "").text, /non disponibile/);
});

/* Disegna una scheda senza browser. entities: "dominio.translation_key" -> stato, oppure [stato, attributi]. */
function render(Card, entities, config) {
  const hass = { states: {}, entities: {} };
  for (const [id, value] of Object.entries(entities)) {
    const [state, attributes] = Array.isArray(value) ? value : [value, {}];
    hass.states[id] = { entity_id: id, state, attributes };
    hass.entities[id] = { platform: "kronoterm", translation_key: id.split(".")[1] };
  }
  const card = Object.create(Card.prototype);
  Object.assign(card, { _hass: hass, _config: config || {}, _card: { innerHTML: "" } });
  card._render();
  return card._card.innerHTML;
}
const count = (html, text) => html.split(text).length - 1;

/* Titoli dei riquadri, nell'ordine in cui compaiono. */
const tilesOf = (html) => [...html.matchAll(/<div class="t"><h4>(.*?)<\/h4>/g)].map((m) => m[1]);

/* Testata di una scheda: colore, icona, titolo, righe sotto il titolo e colonne [etichetta, valore con unità]. */
function headOf(html) {
  const m = html.match(/^<div class="kh ?(\w*)"><div class="kt"><span class="ki"><svg .*?<\/svg><\/span><div class="kn"><h2>(.*?)<\/h2>(.*?)<\/div><\/div>(?:<div class="kv k(\d)">(.*?<\/(?:b|span)><\/div>)<\/div>)?<\/div>/);
  assert.ok(m, "la scheda comincia con la testata: icona, poi titolo, poi valori");
  const stats = [...(m[5] || "").matchAll(/<div><small>(.*?)<\/small><b>(.*?)<\/b>(?:<span[^>]*>.*?<\/span>)?<\/div>/g)].map((x) => [x[1], x[2].replace(/<u>(.*)<\/u>/, " $1")]);
  assert.equal(stats.length, Number(m[4] || 0));
  return { acc: m[1], title: m[2], lines: [...m[3].matchAll(/<small>(.*?)<\/small>/g)].map((x) => x[1]), stats };
}

/* Impianto reale con la pagina principale rifiutata dal cloud. */
const COMPRESSOR_DENIED = {
  "sensor.hp_load": "unavailable",
  "sensor.current_heating_cooling_capacity": "unavailable",
  "sensor.cop_value": "unavailable",
  "sensor.operation_regime": "unavailable",
  "sensor.current_heating_cooling_power": ["2394", { unit_of_measurement: "W" }],
  "sensor.working_function": "heating",
  "sensor.temperature_compressor_inlet": "-2.5",
  "sensor.temperature_compressor_outlet": "85.4",
  "sensor.operating_hours_compressor_heating": "4469",
  "sensor.operating_hours_compressor_dhw": "1038",
  "sensor.compressor_activations_heating": "755",
  "sensor.inverter_frequency": "100",
  "binary_sensor.compressor_running": "on",
};

test("scheda compressore con main negata: stato e frequenza noti, potenza resa e COP non compaiono", () => {
  const html = render(L.KronotermCompressorCard, COMPRESSOR_DENIED);
  assert.deepEqual(headOf(html), {
    acc: "on", title: "Compressore in funzione", lines: ["riscaldamento"],
    stats: [["Ingresso", "-2,5 °C"], ["Uscita", "85,4 °C"], ["Inverter", "100 Hz"]],
  });
  assert.doesNotMatch(html, /stato non disponibile/);
  assert.match(html, /2,39<small>kW/);
  assert.deepEqual(tilesOf(html), ["Carico compressore", "Consumo istantaneo"]);
  assert.match(html, /class="grid n2"/);
  assert.equal(count(html, "N/A"), 1); // il carico: il sensore c'è, senza valore
});

test("scheda compressore: un sensore senza valore lascia il trattino, uno assente toglie la colonna", () => {
  for (const state of ["unavailable", "unknown"]) {
    const html = render(L.KronotermCompressorCard, { ...COMPRESSOR_DENIED, "sensor.inverter_frequency": state });
    assert.deepEqual(headOf(html).stats, [["Ingresso", "-2,5 °C"], ["Uscita", "85,4 °C"], ["Inverter", "–"]]);
  }
  const { "sensor.inverter_frequency": _, ...without } = COMPRESSOR_DENIED;
  assert.deepEqual(headOf(render(L.KronotermCompressorCard, without)).stats.map(([label]) => label), ["Ingresso", "Uscita"]);
});

test("scheda compressore con main valida: niente N/A e il carico decide lo stato", () => {
  const html = render(L.KronotermCompressorCard, {
    ...COMPRESSOR_DENIED,
    "sensor.hp_load": "62",
    "sensor.current_heating_cooling_capacity": ["5600", { unit_of_measurement: "W" }],
    "sensor.cop_value": "4.2",
    "sensor.inverter_frequency": "unavailable",
    "binary_sensor.compressor_running": "off",
  });
  assert.equal(count(html, "N/A"), 0);
  assert.equal(headOf(html).acc, "on");
  assert.match(html, /62<small>%/);
});

const SYSTEM_DENIED = {
  "sensor.working_function": "heating",
  "climate.reservoir_temperature": ["heat", { current_temperature: 39.8, temperature: 19.9, preset_mode: "AUTO" }],
  "sensor.reservoir_current_setpoint": "39.8",
  "climate.loop_1_temperature": ["heat", { current_temperature: 21.4, temperature: 21.3, preset_mode: "AUTO" }],
  "sensor.loop_1_current_setpoint": "21.3",
  "climate.dhw_temperature": ["heat", { current_temperature: 42.7, temperature: 45, preset_mode: "AUTO" }],
};

test("scheda sistema: il serbatoio senza sonda mostra il valore calcolato, e lo dice", () => {
  const html = render(L.KronotermSystemCard, SYSTEM_DENIED);
  assert.equal(count(html, "N/A"), 0);
  assert.match(html, /class="cur">39,8<small>°C calc\.<\/small>/);
  assert.equal(count(html, "calc."), 1);
});

test("scheda sistema: la temperatura misurata del serbatoio vince su quella calcolata", () => {
  const html = render(L.KronotermSystemCard, { ...SYSTEM_DENIED, "sensor.reservoir_temperature": "37.2" });
  assert.match(html, /class="cur">37,2<small>°C<\/small>/);
  assert.match(html, /39,8<small>°C<\/small>/);
});

test("scheda sistema: sensore calcolato assente o senza valore, uso il termostato", () => {
  const { "sensor.reservoir_current_setpoint": _, ...without } = SYSTEM_DENIED;
  for (const states of [without, { ...without, "sensor.reservoir_current_setpoint": "unavailable" }]) {
    assert.equal(count(render(L.KronotermSystemCard, states), "39,8"), 2);
  }
  const none = { ...without, "climate.reservoir_temperature": ["heat", { current_temperature: null, preset_mode: "AUTO" }] };
  assert.equal(count(render(L.KronotermSystemCard, none), "N/A"), 1);
});

test("un'entità non disponibile non nasconde quella che ha il valore", () => {
  const html = render(L.KronotermSystemCard, {
    ...SYSTEM_DENIED,
    "sensor.supply_temperature": "unavailable",
    "sensor.hp_outlet_temperature": "38.6",
    "sensor.loop_1_room_current_setpoint": "unavailable",
  });
  assert.deepEqual(headOf(html).stats, [["Mandata", "38,6 °C"]]);
  assert.match(html, /21,3<small>/);
});

/* Sbrinamenti: orari già nell'ora di Home Assistant. */
const DEFROSTS = {
  days: 6,
  missing_days: ["2026-12-22"],
  episodes: [
    { start: "2026-12-23T23:58:00+01:00", end: "2026-12-24T00:06:00+01:00" },
    { start: "2026-12-26T06:00:00+01:00", end: "2026-12-26T06:07:12+01:00" },
    { start: "2026-12-26T18:00:00+01:00", end: null },
  ],
};
const TODAY = "2026-12-26";
const marksOf = (html) => [...html.matchAll(/<i style="left:([\d.]+)%;width:([\d.]+)%"/g)].map((m) => [Number(m[1]), Number(m[2])]);

test("sbrinamenti: 6 righe, oggi in alto, con posizione e larghezza dei segni", () => {
  const rows = L.defrostRows(DEFROSTS, TODAY);
  assert.deepEqual(rows.map((r) => r.label), ["Oggi", "Ven 25", "Gio 24", "Mer 23", "Mar 22", "Lun 21"]);
  assert.deepEqual(rows.map((r) => r.count), [2, 0, 0, 1, null, 0]);
  const html = L.defrostSection({ state: "2026-12-26T17:00:00+00:00", attributes: DEFROSTS }, TODAY, 2);
  // 06:00 = 25 %, 7,2 minuti = 0,5 %; 18:00 senza fine = solo il segno; a cavallo di mezzanotte: una parte per giorno
  assert.deepEqual(marksOf(html), [[25, 0.5], [75, 0], [0, 0.417], [99.861, 0.139]]);
  assert.match(html, /Sbrinamenti/);
  assert.match(html, /ultime 24 ore: <b>2<\/b>/);
  assert.match(html, /title="06:00–06:07"/);
  assert.match(html, /aria-label="oggi: 06:00–06:07, 18:00"/);
});

test("sbrinamenti: giorno vuoto e giorno non ancora letto sono diversi", () => {
  const html = L.defrostSection({ state: "unknown", attributes: { episodes: [], missing_days: ["2026-12-25"] } }, TODAY, null);
  assert.equal(marksOf(html).length, 0);
  assert.equal(count(html, "<b>0</b>"), 5);
  assert.equal(count(html, "<b>–</b>"), 1);
  assert.match(html, /aria-label="oggi: nessuno sbrinamento"/);
  assert.match(html, /aria-label="venerdì 25: non ancora letto"/);
  assert.doesNotMatch(html, /ultime 24 ore/);
});

test("sbrinamenti: entità assente, non disponibile o senza elenco, nessuna sezione", () => {
  for (const st of [null, undefined, { state: "unavailable", attributes: {} }, { state: "unknown", attributes: {} }, { state: "x" }]) {
    assert.equal(L.defrostSection(st, TODAY, 3), "");
  }
  const bad = { state: "x", attributes: { episodes: [null, {}, { start: "boh", end: 3 }] } };
  assert.equal(marksOf(L.defrostSection(bad, TODAY, null)).length, 0);
});

test("scheda compressore: la sezione sbrinamenti compare solo con l'entità", () => {
  assert.doesNotMatch(render(L.KronotermCompressorCard, COMPRESSOR_DENIED), /Sbrinamenti/);
  const today = L.todayIso(undefined);
  const html = render(L.KronotermCompressorCard, {
    ...COMPRESSOR_DENIED,
    "sensor.defrosts_24h": "1",
    "sensor.defrost_history": ["x", { episodes: [{ start: `${today}T12:00:00+01:00`, end: null }], missing_days: [] }],
  });
  assert.deepEqual(marksOf(html), [[50, 0]]);
  assert.match(html, /ultime 24 ore: <b>1<\/b>/);
  const gone = render(L.KronotermCompressorCard, { ...COMPRESSOR_DENIED, "sensor.defrost_history": "unavailable" });
  assert.doesNotMatch(gone, /Sbrinamenti/);
});

test("todayIso usa il fuso di Home Assistant, cambio di mese incluso", () => {
  const now = new Date("2026-12-31T23:30:00Z");
  assert.equal(L.todayIso("Europe/Rome", now), "2027-01-01");
  assert.equal(L.todayIso("America/New_York", now), "2026-12-31");
  assert.match(L.todayIso("fuso/sbagliato", now), /^202[67]-/);
  assert.equal(L.defrostRows({ episodes: [] }, "2027-01-01")[1].label, "Gio 31");
});

/* Frequenza dell'inverter: un giorno con dati, uno con buchi, uno fermo, uno non letto. */
const slots = (...parts) => parts.flatMap(([n, v]) => Array(n).fill(v));
const FREQUENCY = {
  days: [
    { date: "2026-12-23", hz: null, cycles: null, hours_low: null, hours_medium: null, hours_high: null },
    { date: "2026-12-24", hz: slots([288, 0]), cycles: 0, hours_low: 0, hours_medium: 0, hours_high: 0 },
    { date: "2026-12-25", hz: slots([72, 60], [6, null], [210, 0]), cycles: 1, hours_low: 0, hours_medium: 6, hours_high: 0 },
    { date: "2026-12-26", hz: slots([12, 40], [12, 70], [12, 100]), cycles: 2, hours_low: 1, hours_medium: 1, hours_high: 1.25 },
  ],
};
const HZ = { state: "100", attributes: FREQUENCY };
const DF = { state: "x", attributes: DEFROSTS };

const gapsOf = (html) => [...html.matchAll(/<s class="gap" style="left:([\d.]+)%;width:([\d.]+)%"/g)].map((m) => [Number(m[1]), Number(m[2])]);

test("hzBand: soglie comprese nella fascia più bassa, sotto 1 Hz è fermo", () => {
  assert.deepEqual([0, 0.9, 1, 40, 40.1, 70, 70.1, 120].map(L.hzBand), [null, null, "low", "low", "medium", "medium", "high", "high"]);
  for (const v of [null, undefined, NaN, "50"]) assert.equal(L.hzBand(v), null);
});

/* Punti del tracciato, con quelli intermedi di ogni curva cubica. */
function trace(d) {
  const out = [];
  let [x, y] = [0, 0];
  for (const [, cmd, args] of d.matchAll(/([MCHV])([^MCHVz]*)/g)) {
    const a = args.trim().split(" ").map(Number);
    if (cmd === "C") {
      for (let k = 1; k <= 20; k++) {
        const u = k / 20;
        const at = (p0, p1, p2, p3) => (1 - u) ** 3 * p0 + 3 * (1 - u) ** 2 * u * p1 + 3 * (1 - u) * u * u * p2 + u ** 3 * p3;
        out.push([at(x, a[0], a[2], a[4]), at(y, a[1], a[3], a[5])]);
      }
      [x, y] = [a[4], a[5]];
    } else {
      if (cmd === "M") [x, y] = a;
      else if (cmd === "H") [x] = a;
      else [y] = a;
      out.push([x, y]);
    }
  }
  return out;
}

test("frequencyCurve: passa per i punti e non va mai oltre quelli vicini", () => {
  const hz = [0, 0, 30, 95, 100, 100, 97, 99, 22, 0, 48, 61, 60, 0, 0, 100, 0, 35];
  const c = L.frequencyCurve(hz, 100);
  const pts = trace(c.line);
  hz.forEach((v, i) => { if (v) assert.ok(pts.some(([x, y]) => Math.abs(x - (i * 5 + 2.5)) < 0.06 && Math.abs(y - (100 - v)) < 0.06), `punto ${i}`); });
  for (const [x, y] of pts) {
    const k = (x - 2.5) / 5;
    const near = [hz[Math.max(0, Math.floor(k + 1e-6))], hz[Math.min(hz.length - 1, Math.max(0, Math.ceil(k - 1e-6)))]];
    assert.ok(100 - y >= Math.min(...near) - 0.1 && 100 - y <= Math.max(...near) + 0.1, `${x}: ${100 - y} fuori da ${near}`);
  }
  assert.ok(pts.every(([, y]) => y >= 0 && y <= 100));
});

test("frequencyCurve: oltre la scala si ferma al bordo, oltre le 24 ore non disegna", () => {
  assert.ok(trace(L.frequencyCurve([50, 150, 50], 100).line).every(([, y]) => y >= 0));
  assert.equal(L.frequencyCurve(Array(400).fill(50), 100).line.match(/H([\d.]+)$/)[1], "1440");
});

test("frequencyCurve: un buco interrompe la curva, il compressore fermo è una linea a 0 senza riempimento", () => {
  const c = L.frequencyCurve([40, 50, null, null, null, 60, 0, 0, 0], 100);
  assert.deepEqual(c.gaps, [[10, 25]]);
  assert.equal(count(c.line, "M"), 2);
  assert.ok(trace(c.line).every(([x]) => x <= 10 || x >= 25));
  assert.ok(trace(c.area).every(([x]) => x <= 10 || x >= 25));
  assert.equal(c.off, "M32.5 100H45");
  assert.deepEqual(L.frequencyCurve(Array(288).fill(0), 100), { line: "", area: "", off: "M0 100H1440", gaps: [] });
  for (const none of [null, []]) assert.deepEqual(L.frequencyCurve(none, 100), { line: "", area: "", off: "", gaps: [] });
  assert.equal(L.frequencyCurve([70], 100).line, "M0 30H2.5H5"); // un punto solo: 5 minuti piatti
});

test("grafico della frequenza: sbrinamenti e ora attuale sulla stessa scala", () => {
  const html = L.frequencySection(HZ, DF, TODAY, 720, 2);
  assert.equal(count(html, 'class="pl"'), 6);
  assert.deepEqual(marksOf(html), [[25, 0.5], [75, 0], [0, 0.417], [99.861, 0.139]]);
  assert.equal(count(html, 'class="now" style="left:50.000%"'), 1); // solo oggi
  assert.match(html, /Sbrinamenti in 24 ore <b>2<\/b>/);
  assert.match(html, /aria-label="oggi: massimo 100 Hz; sbrinamenti: 06:00–06:07, 18:00"/);
  assert.match(html, /aria-label="giovedì 24: compressore sempre fermo; sbrinamenti: 23:58–00:06"/);
  assert.match(html, /aria-label="mercoledì 23: frequenza non ancora letta/);
  assert.equal(count(html, "<em>non ancora letto</em>"), 3); // 23, più 22 e 21 che non sono nell'elenco
  assert.equal(count(html, "senza dati"), 1);
  assert.deepEqual(gapsOf(html), [[25, 2.083]]); // il giorno 25; dopo l'ultimo dato di oggi niente
  assert.equal(count(html, 'id="fqg"'), 1); // una sfumatura sola per tutte le righe
  assert.equal(count(html, 'fill="url(#fqg)"'), 2); // oggi e il 25: il giorno fermo non ha riempimento
});

test("grafico della frequenza: un giorno passato con i dati interrotti è senza dati fino alle 24", () => {
  const st = { state: "50", attributes: { days: [{ date: "2026-12-25", hz: Array(144).fill(50) }, { date: TODAY, hz: Array(144).fill(50) }] } };
  const html = L.frequencySection(st, null, TODAY, 720, null);
  assert.deepEqual(gapsOf(html), [[50, 50]]);
  assert.match(html, /senza dati/);
});

test("grafico della frequenza: la scala cresce sopra 100 Hz", () => {
  const st = { state: "118", attributes: { days: [{ date: TODAY, hz: [118], cycles: 1 }] } };
  const html = L.frequencySection(st, null, TODAY, 0, null);
  assert.equal(count(html, 'viewBox="0 0 1440 120"'), 6);
  assert.match(html, /<span>120<\/span><span>0<\/span>/);
});

test("grafico della frequenza senza sbrinamenti: niente segni, conteggi e legenda", () => {
  for (const defrosts of [null, { state: "unavailable", attributes: {} }]) {
    const html = L.frequencySection(HZ, defrosts, TODAY, 720, 3);
    assert.equal(marksOf(html).length, 0);
    assert.doesNotMatch(html, /[Ss]brinament/);
  }
});

test("senza storico della frequenza le due sezioni non compaiono; dati malformati non rompono", () => {
  for (const st of [null, undefined, { state: "unavailable", attributes: {} }, { state: "50", attributes: {} }, { state: "50" }]) {
    assert.equal(L.frequencySection(st, DF, TODAY, 0, 1), "");
    assert.equal(L.bandSection(st, TODAY, {}), "");
  }
  const bad = { state: "x", attributes: { days: [null, {}, { date: TODAY, hz: ["boh", null], cycles: "x" }] } };
  assert.match(L.frequencySection(bad, null, TODAY, 0, null), /nessun dato/);
  assert.doesNotMatch(L.frequencySection(bad, null, TODAY, 0, null) + L.bandSection(bad, TODAY, null), /NaN|undefined/);
});

test("ore per fascia: larghezza su 24 ore, totale e cicli del giorno", () => {
  const html = L.bandSection(HZ, TODAY, { low: 1.5, medium: 6, high: null });
  assert.match(html, /class="low" style="width:4\.17%" title="Bassa: 1 h"/);
  assert.match(html, /class="medium" style="width:25\.00%" title="Media: 6 h"/);
  assert.match(html, /<b>3,3<small> h<\/small><\/b><b>2<\/b>/);
  assert.match(html, /aria-label="giovedì 24: compressore sempre fermo"/);
  assert.equal(count(html, "<b>–</b><b>–</b>"), 3);
  assert.match(html, /Bassa <b>1,5 h<\/b>/);
  assert.doesNotMatch(html, /Alta <b>/); // sensore senza valore
  assert.doesNotMatch(L.bandSection(HZ, TODAY, {}), /Ultime 24 ore/);
});

test("durationParts e nowMinutes", () => {
  assert.deepEqual(L.durationParts(174), [[2, "h"], [54, "min"]]);
  assert.deepEqual(L.durationParts(120), [[2, "h"]]);
  assert.deepEqual(L.durationParts(0), [[0, "min"]]);
  assert.deepEqual(L.durationParts(null), []);
  const now = new Date("2026-12-26T23:30:00Z");
  assert.equal(L.nowMinutes("Europe/Rome", now), 30);
  assert.equal(L.nowMinutes("UTC", now), 1410);
  assert.ok(L.nowMinutes("fuso/sbagliato", now) >= 0);
});

test("anello del carico: arco proporzionale e colore della fascia", () => {
  assert.match(L.loadRing(50, "50"), /--c:var\(--medium\).*stroke-dasharray="138\.2 276\.5"/s);
  assert.match(L.loadRing(130, "130"), /stroke-dasharray="276\.5 276\.5"/);
  assert.equal(count(L.loadRing(0, "0"), "<circle"), 1);
});

const today = L.todayIso(undefined);
const WITH_HISTORY = {
  ...COMPRESSOR_DENIED,
  "sensor.inverter_frequency": "unavailable",
  "sensor.inverter_history": ["95", { days: [{ date: today, hz: [95], cycles: 1, hours_low: 0, hours_medium: 0, hours_high: 0.25 }] }],
  "sensor.estimated_load": "95",
  "sensor.compressor_cycles_24h": "4",
  "sensor.compressor_avg_cycle_minutes_24h": "174",
  "sensor.compressor_hours_high_24h": "9.03",
  "sensor.defrosts_24h": "1",
  "sensor.defrost_history": ["x", { episodes: [{ start: `${today}T12:00:00+01:00`, end: null }], missing_days: [] }],
};

test("scheda compressore con lo storico: stima al posto del carico, sbrinamenti disegnati una volta sola", () => {
  const html = render(L.KronotermCompressorCard, WITH_HISTORY);
  assert.match(html, /Carico stimato/);
  assert.match(html, /95<small>%/);
  assert.equal(count(html, "N/A"), 0);
  assert.deepEqual(tilesOf(html), ["Carico stimato", "Consumo istantaneo", "Cicli in 24 ore"]);
  assert.match(html, /class="grid n3"/);
  assert.deepEqual(headOf(html).stats.at(-1), ["Inverter", "95 Hz"]);
  assert.match(html, /Cicli in 24 ore<\/h4><div class="v">4<\/div><div class="lab">durata media 2\u00a0h\u00a054\u00a0min/);
  assert.deepEqual(marksOf(html), [[50, 0]]);
  assert.doesNotMatch(html, /<h4>Sbrinamenti/);
  assert.doesNotMatch(html, /class="al"/);
});

test("scheda compressore: il carico misurato vince sulla stima, che resta scritta sotto", () => {
  const html = render(L.KronotermCompressorCard, { ...WITH_HISTORY, "sensor.hp_load": "62" });
  assert.match(html, /<h4>Carico compressore/);
  assert.match(html, /62<small>%/);
  assert.match(html, /stima dalla frequenza: 95 %/);
});

test("scheda compressore: sensori senza valore N/A, sensori assenti nessun riquadro, sbrinamenti da soli", () => {
  const off = Object.fromEntries(Object.entries(WITH_HISTORY).map(([k, v]) => [k, /cycle|estimated|inverter/.test(k) ? "unavailable" : v]));
  const html = render(L.KronotermCompressorCard, off);
  assert.match(html, /Cicli in 24 ore<\/h4><div class="v">N\/A/);
  assert.equal(count(html, "N/A"), 2); // carico e cicli
  assert.deepEqual(tilesOf(html), ["Carico compressore", "Consumo istantaneo", "Cicli in 24 ore"]);
  assert.match(html, /<h4>Sbrinamenti/);
  assert.doesNotMatch(html, /Frequenza inverter|Ore per frequenza/);
  assert.doesNotMatch(render(L.KronotermCompressorCard, COMPRESSOR_DENIED), /Cicli|stima|Ore per frequenza/);
});

const CORE = ["Carico stimato", "Consumo istantaneo", "Cicli in 24 ore"];
const WATT = { unit_of_measurement: "W" };

test("scheda compressore: potenza resa e COP compaiono solo con un numero e tornano da soli", () => {
  for (const state of ["unavailable", "unknown", ""]) {
    const html = render(L.KronotermCompressorCard, { ...WITH_HISTORY, "sensor.current_heating_cooling_capacity": [state, WATT], "sensor.cop_value": state });
    assert.deepEqual(tilesOf(html), CORE);
    assert.doesNotMatch(html, /Potenza resa|COP istantaneo/);
  }
  const both = render(L.KronotermCompressorCard, { ...WITH_HISTORY, "sensor.current_heating_cooling_capacity": ["5600", WATT], "sensor.cop_value": "4.2" });
  assert.deepEqual(tilesOf(both), [...CORE, "Potenza resa", "COP istantaneo"]);
  assert.match(both, /class="grid n5"/);
  assert.match(both, /5,60<small>kW/);
  assert.match(both, /<div class="v">4,2<\/div>/);
  // Zero è un numero: compressore fermo
  const zero = render(L.KronotermCompressorCard, { ...WITH_HISTORY, "sensor.current_heating_cooling_capacity": ["0", WATT], "sensor.cop_value": "0" });
  assert.deepEqual(tilesOf(zero), [...CORE, "Potenza resa", "COP istantaneo"]);
});

test("scheda compressore: uno solo dei due valori, il COP si calcola solo da resa e consumo reali", () => {
  const cop = render(L.KronotermCompressorCard, { ...WITH_HISTORY, "sensor.cop_value": "4.2" });
  assert.deepEqual(tilesOf(cop), [...CORE, "COP istantaneo"]);
  assert.match(cop, /class="grid n4"/);
  // 5600 W resi / 2394 W assorbiti
  const cap = render(L.KronotermCompressorCard, { ...WITH_HISTORY, "sensor.current_heating_cooling_capacity": ["5600", WATT] });
  assert.match(cap, /COP istantaneo<\/h4><div class="v">2,3</);
  const noPower = render(L.KronotermCompressorCard, { ...WITH_HISTORY, "sensor.current_heating_cooling_capacity": ["5600", WATT], "sensor.current_heating_cooling_power": "unavailable" });
  assert.deepEqual(tilesOf(noPower), [...CORE, "Potenza resa"]);
  assert.match(noPower, /Consumo istantaneo<\/h4><div class="v">N\/A/);
});

test("scheda compressore: senza le entità nessun riquadro vuoto", () => {
  const html = render(L.KronotermCompressorCard, { "binary_sensor.compressor_running": "on" });
  assert.match(html, /Compressore in funzione/);
  assert.doesNotMatch(html, /N\/A|class="grid|class="t"/);
  assert.match(render(L.KronotermCompressorCard, {}), /Non trovo i sensori/);
});

test("scheda compressore: carico intero nell'anello", () => {
  assert.match(render(L.KronotermCompressorCard, { ...WITH_HISTORY, "sensor.estimated_load": "92.5" }), /93<small>%/);
});

test("scheda compressore: gli avvisi compaiono solo quando sono accesi", () => {
  const html = render(L.KronotermCompressorCard, { ...WITH_HISTORY, "binary_sensor.compressor_high_load_alert": "on", "binary_sensor.compressor_short_cycles_alert": "off" });
  assert.match(html, /Carico alto da almeno 3 ore/);
  assert.doesNotMatch(html, /Troppi cicli/);
});

/* Testate centrate: sistema, comandi, orari. */
const cssOf = (Card, config) => {
  const root = { innerHTML: "", querySelector: () => ({ addEventListener() {} }) };
  const card = Object.create(Card.prototype);
  Object.defineProperty(card, "shadowRoot", { value: root });
  card.setConfig(config);
  return root.innerHTML;
};

/* Regole comuni: icona nella prima colonna, titolo centrato fra due colonne uguali, valori in colonne uguali con un filetto in mezzo. */
const checkHeadCss = (css) => {
  assert.match(css, /\.kh\{[^}]*border-bottom:1px solid var\(--hair\)[^}]*text-align:center/);
  assert.match(css, /\.kt\{[^}]*grid-template-columns:38px minmax\(0,1fr\) 38px/);
  assert.match(css, /\.kv\{[^}]*grid-auto-columns:minmax\(0,1fr\)[^}]*border-top:1px solid var\(--hair\)/);
  assert.match(css, /\.kv>div\+div\{border-left:1px solid var\(--hair\)\}/);
  assert.match(css, /\.kv small\{[^}]*text-transform:uppercase/);
  assert.doesNotMatch(css, /\.(head|ttl|btop|led|banner)\b/);
};

const SYSTEM_DHW = {
  ...SYSTEM_DENIED,
  "sensor.working_function": "dhw",
  "sensor.supply_temperature": "41.2",
  "sensor.return_temperature": "37.7",
  "sensor.heating_system_pressure": ["1.1", { unit_of_measurement: "bar" }],
};

test("scheda sistema: testata con stato, funzione e tre valori con etichette corte", () => {
  assert.deepEqual(headOf(render(L.KronotermSystemCard, SYSTEM_DHW)), {
    acc: "dhw", title: "Pompa in funzione", lines: ["produzione acqua calda sanitaria"],
    stats: [["Mandata", "41,2 °C"], ["Ritorno", "37,7 °C"], ["Pressione", "1,1 bar"]],
  });
  checkHeadCss(cssOf(L.KronotermSystemCard, {}));
});

test("scheda sistema: valori mancanti, pompa in attesa e stato non disponibile", () => {
  const html = render(L.KronotermSystemCard, { ...SYSTEM_DHW, "sensor.working_function": "standby", "sensor.heating_system_pressure": "unavailable" });
  assert.deepEqual(headOf(html), { acc: "", title: "Pompa in attesa", lines: [], stats: [["Mandata", "41,2 °C"], ["Ritorno", "37,7 °C"], ["Pressione", "–"]] });
  assert.equal(headOf(render(L.KronotermSystemCard, { ...SYSTEM_DHW, "sensor.working_function": "unavailable" })).title, "Pompa: stato non disponibile");
  // Nessun sensore: niente striscia dei valori
  assert.deepEqual(headOf(render(L.KronotermSystemCard, SYSTEM_DENIED)).stats, []);
});

test("titolo facoltativo: prende il posto dello stato, che passa sotto; il testo è protetto", () => {
  const sys = headOf(render(L.KronotermSystemCard, SYSTEM_DHW, { title: "Pompa <b>" }));
  assert.deepEqual([sys.title, sys.lines], ["Pompa &lt;b&gt;", ["Pompa in funzione", "produzione acqua calda sanitaria"]]);
  const cmp = render(L.KronotermCompressorCard, COMPRESSOR_DENIED, { title: "Compressore" });
  assert.deepEqual([headOf(cmp).title, headOf(cmp).lines], ["Compressore", ["Compressore in funzione", "riscaldamento"]]);
  assert.equal(count(cmp, "<h2>"), 1);
});

test("scheda compressore: fermo e stato non disponibile senza il verde, avviso subito sotto la testata", () => {
  const off = headOf(render(L.KronotermCompressorCard, { ...COMPRESSOR_DENIED, "binary_sensor.compressor_running": "off", "sensor.inverter_frequency": "0" }));
  assert.deepEqual([off.acc, off.title, off.lines, off.stats[2]], ["", "Compressore fermo", [], ["Inverter", "0 Hz"]]);
  const gone = Object.fromEntries(Object.keys(COMPRESSOR_DENIED).map((k) => [k, "unavailable"]));
  const na = headOf(render(L.KronotermCompressorCard, gone));
  assert.deepEqual([na.acc, na.title], ["", "Compressore: stato non disponibile"]);
  assert.deepEqual(na.stats.map(([, v]) => v), ["–", "–", "–"]);
  assert.match(render(L.KronotermCompressorCard, { ...COMPRESSOR_DENIED, "binary_sensor.compressor_high_load_alert": "on" }), /<\/b><span[^>]*>&nbsp;<\/span><\/div><\/div><\/div><div class="al"><svg /);
  assert.equal(headOf(render(L.KronotermCompressorCard, {})).title, "Compressore");
  checkHeadCss(cssOf(L.KronotermCompressorCard, {}));
});

test("scheda comandi: testata con icona e titolo, senza valori, per i due circuiti", () => {
  for (const [circuit, key, title] of [["floor", "loop_1_temperature", "Riscaldamento a pavimento"], ["dhw", "dhw_temperature", "Acqua calda sanitaria"]]) {
    const draw = (states) => {
      const card = Object.create(L.KronotermControlCard.prototype);
      const id = `climate.${key}`;
      Object.assign(card, {
        _pending: {}, _sent: {}, _hold: {}, _config: { circuit }, _card: { innerHTML: "" },
        _hass: { states: states ? { [id]: { entity_id: id, state: "heat", attributes: { temperature: 21, preset_mode: "AUTO" } } } : {}, entities: { [id]: { platform: "kronoterm", translation_key: key } } },
      });
      card._render();
      return card._card.innerHTML;
    };
    const head = { acc: circuit, title, lines: [], stats: [] };
    assert.deepEqual(headOf(draw(true)), head);
    assert.match(draw(true), /<\/div><div class="grid">/);
    assert.deepEqual(headOf(draw(false)), head);
    checkHeadCss(cssOf(L.KronotermControlCard, { circuit }));
  }
});

test("scheda orari: testata con i due valori, trattino se ne manca uno", () => {
  const cases = [
    ["floor", "loop_1_temperature", "schedule_floor", "Orari riscaldamento a pavimento", "Ambiente"],
    ["dhw", "dhw_temperature", "schedule_dhw", "Orari acqua calda sanitaria", "Acqua"],
  ];
  for (const [circuit, climate, schedule, title, what] of cases) {
    const draw = (state, temps) => {
      const card = Object.create(L.KronotermScheduleCard.prototype);
      const hass = { states: {}, entities: {} };
      for (const [id, st, attributes] of [[`climate.${climate}`, "heat", temps], [`sensor.${schedule}`, state, { schedule: {} }]]) {
        hass.states[id] = { entity_id: id, state: st, attributes };
        hass.entities[id] = { platform: "kronoterm", translation_key: id.split(".")[1] };
      }
      Object.assign(card, { _hass: hass, _config: { circuit }, _card: { innerHTML: "" } });
      card._renderMain();
      return headOf(card._card.innerHTML);
    };
    const temps = { temperature: 21.1, current_temperature: 21.3 };
    assert.deepEqual(draw("normal", temps), { acc: circuit, title, lines: [], stats: [[what, "21,3 °C"], ["Impostata calcolata", "21,1 °C"]] });
    assert.deepEqual(draw("off", temps).stats[1], ["Impostata calcolata", "OFF"]);
    assert.deepEqual(draw("normal", { temperature: 21.1 }).stats, [[what, "–"], ["Impostata calcolata", "21,1 °C"]]);
    assert.deepEqual(draw("normal", { current_temperature: 21.3 }).stats, [[what, "21,3 °C"], ["Impostata calcolata", "–"]]);
    assert.deepEqual(draw("normal", {}).stats, []);
    const na = draw("unavailable", temps);
    assert.deepEqual([na.lines, na.stats], [["Non disponibile"], []]);
    checkHeadCss(cssOf(L.KronotermScheduleCard, { circuit }));
  }
});

/* Selettore del modo: [classi, modo, aria-pressed, disabilitato] per ogni pulsante. */
function modeButtons(circuit, attributes, state = "heat") {
  const card = Object.create(L.KronotermControlCard.prototype);
  const key = circuit === "dhw" ? "dhw_temperature" : "loop_1_temperature";
  const id = `climate.${key}`;
  Object.assign(card, {
    _pending: {}, _sent: {}, _hold: {}, _config: { circuit }, _card: { innerHTML: "" },
    _hass: { states: { [id]: { entity_id: id, state, attributes } }, entities: { [id]: { platform: "kronoterm", translation_key: key } } },
  });
  card._render();
  return [...card._card.innerHTML.matchAll(/<button class="(m-[^"]*)" data-act="mode:(\w+)" aria-pressed="(\w+)"( disabled)?>(\w+)<\/button>/g)]
    .map((m) => [m[1], m[2], m[3], !!m[4], m[5]]);
}

test("scheda comandi: OFF, AUTO e ON hanno il loro colore e solo quello in uso è pieno", () => {
  for (const circuit of ["floor", "dhw"]) {
    for (const sel of ["off", "auto", "on"]) {
      assert.deepEqual(modeButtons(circuit, { temperature: 21, preset_mode: sel.toUpperCase() }),
        ["off", "auto", "on"].map((k) => [`m-${k}${k === sel ? " sel" : ""}`, k, String(k === sel), false, k.toUpperCase()]));
    }
  }
  const css = cssOf(L.KronotermControlCard, { circuit: "floor" });
  for (const [k, color] of [["off", "#e5484d"], ["auto", "#d9a03a"], ["on", "#30a46c"]]) {
    assert.ok(css.includes(`.seg3 .m-${k}{--mc:var(--kronoterm-mode-${k},${color})`));
  }
  assert.match(css, /\.seg3 button\.sel\{[^}]*background:var\(--mc\)/);
  /* i due modi non in uso restano spenti, neutri come prima */
  assert.match(css, /\.seg3 button\{[^}]*border:1px solid #2b3139[^}]*background:#14171c;color:#d1d5db/);
});

test("scheda comandi: senza il modo i pulsanti sono grigi e disabilitati, con un modo sconosciuto nessuno è pieno", () => {
  const plain = (disabled) => ["off", "auto", "on"].map((k) => [`m-${k}`, k, "false", disabled, k.toUpperCase()]);
  assert.deepEqual(modeButtons("floor", {}, "unavailable"), plain(true));
  assert.deepEqual(modeButtons("floor", { temperature: 21 }), plain(true));
  assert.deepEqual(modeButtons("floor", { temperature: 21, preset_mode: "AUTO" }, "unavailable"), plain(true));
  assert.deepEqual(modeButtons("floor", { temperature: 21, preset_mode: "none" }), plain(false));
  assert.match(cssOf(L.KronotermControlCard, { circuit: "floor" }), /\.seg3 button:disabled\{[^}]*color:#6b7280/);
});

test("acqua sanitaria sul grafico: tratti dallo storico della funzione, anche a cavallo della mezzanotte", () => {
  const lu = (iso) => Date.parse(iso) / 1000;
  const hist = [
    { s: "heating", lu: lu("2026-12-25T22:00:00Z") },
    { s: "dhw", lu: lu("2026-12-25T23:30:00Z") },
    { s: "heating", lu: lu("2026-12-26T00:30:00Z") },
    { s: "thermal_disinfection", lu: lu("2026-12-26T10:00:00Z") },
  ];
  const out = L.dhwByDay(hist, "UTC", Date.parse("2026-12-26T11:00:00Z"));
  assert.deepEqual(out, { "2026-12-25": [[1410, 1440]], "2026-12-26": [[0, 30], [600, 660]] });
  assert.deepEqual(L.dhwByDay(null, "UTC", 0), {});
});

test("grafico della frequenza: acqua sanitaria in azzurro con la voce in legenda, solo se c'e'", () => {
  const dhw = { [TODAY]: [[360, 480]] };
  const html = L.frequencySection(HZ, DF, TODAY, 720, 2, dhw);
  assert.equal(count(html, 'class="wt"'), 1);
  assert.match(html, /<s class="wat"><\/s>acqua sanitaria/);
  const plain = L.frequencySection(HZ, DF, TODAY, 720, 2, {});
  assert.doesNotMatch(plain, /acqua sanitaria|class="wt"/);
});

test("scheda compressore: sotto Ingresso e Uscita la nota dice che e' gas, non acqua", () => {
  const html = render(L.KronotermCompressorCard, WITH_HISTORY);
  assert.match(html, /Ingresso<\/small><b>.*?<\/b><span[^>]*>gas in entrata<\/span>/);
  assert.match(html, /Uscita<\/small><b>.*?<\/b><span[^>]*>gas, non acqua<\/span>/);
});

test("scheda compressore: gli sbrinamenti sono verdi, distinti dall'azzurro dell'acqua", () => {
  const css = cssOf(L.KronotermCompressorCard, {});
  assert.match(css, /--ice:#16a34a/);
  assert.doesNotMatch(css, /--ice:#0369a1|--ice:#38bdf8/);
});

test("legenda del grafico: centrata, con la sola voce sbrinamenti", () => {
  const html = L.frequencySection(HZ, DF, TODAY, 720, 2, {});
  assert.match(html, /<s class="ice"><\/s>sbrinamenti<\/span>/);
  assert.doesNotMatch(html, /a destra quanti/);
  assert.match(cssOf(L.KronotermCompressorCard, {}), /\.lg\{[^}]*justify-content:center/);
});

test("legenda delle ore per frequenza: allineata a destra, quella del grafico al centro", () => {
  const html = L.bandSection(HZ, TODAY, { low: 0.2, medium: 2.5, high: 9.2 });
  assert.match(html, /<div class="lg r"><span>Ultime 24 ore:/);
  assert.match(cssOf(L.KronotermCompressorCard, {}), /\.lg\.r\{justify-content:flex-end\}/);
});

/* ---------- scheda Base ---------- */

const BASE_HOME = {
  "sensor.working_function": "dhw",
  "binary_sensor.compressor_running": "on",
  "binary_sensor.defrost_status": "off",
  "switch.heatpump_switch": "on",
  "sensor.error_warning": "no_error",
  "binary_sensor.cloud_error": "off",
  "binary_sensor.cloud_module_connection": "on",
  "sensor.temperature_outside": ["5.3", { unit_of_measurement: "°C" }],
  "climate.loop_1_temperature": ["heat", { current_temperature: 21.5, temperature: 21, preset_mode: "AUTO" }],
  "sensor.loop_1_room_current_setpoint": "21.2",
  "climate.dhw_temperature": ["heat", { current_temperature: 51.2, temperature: 48, preset_mode: "AUTO" }],
  "sensor.dhw_current_setpoint": "45",
  "sensor.inverter_frequency": ["71", { unit_of_measurement: "Hz" }],
  "sensor.current_heating_cooling_power": ["1600", { unit_of_measurement: "W" }],
  "sensor.temperature_compressor_outlet": ["79.7", { unit_of_measurement: "°C" }],
};
const base = (over, config) => render(L.KronotermBaseCard, { ...BASE_HOME, ...over }, config);
const stageOf = (html) => Object.fromEntries([...html.match(/^<div class="scn stage" ([^>]*)>/)[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const without = (...keys) => Object.fromEntries(Object.entries(BASE_HOME).filter(([k]) => !keys.includes(k)));
/* Numeri mostrati, con etichetta e nota: "Esterna 5,3 °C aria". */
const numbersOf = (html) => [...html.matchAll(/<small>(?:<svg .*?<\/svg>)?([^<]+)<\/small><b>([^<]+)<u>([^<]+)<\/u><\/b>(?:<span>([^<]+)<\/span>)?/g)].map((m) => [m[1], `${m[2]} ${m[3]}`, m[4] || ""].join("|"));
/* Barra di stato: "Accesa: sì". */
const barOf = (html) => [...html.matchAll(/<div role="listitem"[^>]*>.*?<\/svg>([^<]+)<span class="sr">([^<]+)<\/span>/g)].map((m) => m[1] + m[2]);
const store = (data) => { global.localStorage = { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } }; return data; };

test("scheda Base: i tre aspetti mostrano gli stessi dati, senza valori rotti", () => {
  const all = {
    mista: ["Esterna|5,3 °C|aria", "Pavimento|21,5 °C|impostata 21,2", "Acqua calda|51,2 °C|impostata 45", "Inverter|71 Hz|", "Consumo|1,60 kW|", "Gas in uscita|79,7 °C|"],
    fedele: ["Temp. esterna|5,3 °C|", "Acqua calda sanit.|51,2 °C|impostata 45 °C", "Risc. pavimento|21,5 °C|impostata 21,2 °C", "Inverter|71 Hz|", "Consumo|1,60 kW|", "Gas in uscita|79,7 °C|"],
    schema: ["Inverter|71 Hz|", "Consumo|1,60 kW|", "Gas in uscita|79,7 °C|", "Acqua calda|51,2 °C|impostata 45", "Pavimento|21,5 °C|impostata 21,2", "Esterna|5,3 °C|aria"],
  };
  for (const [style, numbers] of Object.entries(all)) {
    for (const fn of ["dhw", "heating", "standby", "cooling", "unavailable"]) {
      const html = base({ "sensor.working_function": fn }, { style });
      assert.equal(stageOf(html)["data-look"], style);
      assert.deepEqual(numbersOf(html), numbers);
      assert.doesNotMatch(html, /NaN|undefined|null|N\/A|Infinity/);
    }
    /* ogni riferimento interno del disegno esiste */
    const html = base({}, { style });
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const [, id] of html.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.has(id), id);
  }
  assert.equal(stageOf(base({}, {}))["data-look"], "mista");
});

test("scheda Base: aspetto sconosciuto rifiutato, configurazione vuota accettata", () => {
  assert.throws(() => cssOf(L.KronotermBaseCard, { style: "defrost" }), /mista, fedele oppure schema/);
  assert.ok(cssOf(L.KronotermBaseCard, {}));
  assert.deepEqual(L.KronotermBaseCard.getStubConfig(), { style: "mista" });
});

test("scheda Base: colore dell'unità, nomi, esadecimale e valori non validi", () => {
  const color = (unit_color) => { const s = stageOf(base({}, { unit_color })); return [s["data-color"], (s.style.match(/--unit-custom:([^;]+)/) || [])[1]]; };
  assert.deepEqual(color(undefined), ["grigio", undefined]);
  assert.deepEqual(color("bianco"), ["bianco", undefined]);
  assert.deepEqual(color("Antracite"), ["antracite", undefined]);
  assert.deepEqual(color("#6F8A7A"), ["custom", "#6f8a7a"]);
  assert.deepEqual(color("#abc"), ["custom", "#aabbcc"]);
  for (const bad of ["#12", "rosso", "#zzzzzz", '#fff"><script>', 12, null]) assert.deepEqual(color(bad), ["grigio", undefined]);
});

test("scheda Base: una scena alla volta secondo la funzione, lo sbrinamento vince", () => {
  const at = (over) => { const h = base(over); const s = stageOf(h); return [s["data-fn"], s["data-run"], (h.match(/<h2>(.*?)<\/h2>(?:<p>(.*?)<\/p>)?/) || []).slice(1).join("|")]; };
  assert.deepEqual(at({}), ["dhw", "on", "Pompa in funzione|produzione acqua calda sanitaria"]);
  assert.deepEqual(at({ "sensor.working_function": "thermal_disinfection" })[0], "dhw");
  assert.deepEqual(at({ "sensor.working_function": "heating" }), ["heating", "on", "Pompa in funzione|riscaldamento a pavimento"]);
  assert.deepEqual(at({ "sensor.working_function": "cooling" }).slice(0, 2), ["other", "on"]);
  assert.deepEqual(at({ "sensor.working_function": "standby", "binary_sensor.compressor_running": "off" }), ["standby", "off", "Pompa in attesa|nessuna richiesta in questo momento"]);
  assert.equal(at({ "sensor.working_function": "standby", "switch.heatpump_switch": "off" })[2], "Pompa spenta|");
  assert.equal(at({ "sensor.working_function": "unavailable" })[2], "Pompa: stato non disponibile|");
  for (const style of ["mista", "fedele", "schema"]) {
    const html = base({ "sensor.working_function": "heating", "binary_sensor.defrost_status": "on" }, { style });
    assert.equal(stageOf(html)["data-fn"], "defrost");
    assert.match(html, /<h2>Sbrinamento in corso<\/h2>/);
    assert.match(html, /class="s-ice"/);
    assert.deepEqual(barOf(html).slice(1, 4), ["Riscald.: no", "Acqua: no", "Sbrin.: sì"]);
  }
  /* senza il sensore del compressore decide la frequenza, poi la funzione */
  assert.equal(stageOf(base({ "binary_sensor.compressor_running": "unknown", "sensor.inverter_frequency": "0" }))["data-run"], "off");
  assert.equal(stageOf(render(L.KronotermBaseCard, without("binary_sensor.compressor_running", "sensor.inverter_frequency")))["data-run"], "on");
});

test("scheda Base: la frequenza regola le animazioni, entro i limiti", () => {
  const hz = (v) => stageOf(base({ "sensor.inverter_frequency": v })).style.match(/--hz:([^;]+)/)[1];
  assert.deepEqual(["71", "100", "5", "400", "0", "unavailable"].map(hz), ["71", "100", "20", "120", "45", "45"]);
  assert.match(cssOf(L.KronotermBaseCard, {}), /--rip:calc\(142s\/var\(--hz\)\)/);
});

test("scheda Base: quello che manca non si vede, e il suo circuito sparisce dal disegno", () => {
  const html = render(L.KronotermBaseCard, without("climate.dhw_temperature", "sensor.dhw_current_setpoint", "binary_sensor.cloud_module_connection", "sensor.temperature_outside"), { style: "fedele" });
  assert.deepEqual(numbersOf(html).map((x) => x.split("|")[0]), ["Risc. pavimento", "Inverter", "Consumo", "Gas in uscita"]);
  assert.equal(stageOf(render(L.KronotermBaseCard, { ...without("climate.dhw_temperature"), "sensor.working_function": "heating" }))["data-none"], "dhw");
  assert.equal(stageOf(html)["data-hide"], "dhw");
  assert.deepEqual(barOf(html), ["Accesa: sì", "Riscald.: no", "Acqua: sì", "Sbrin.: no", "Allarmi: no"]);
  /* esiste ma non ha un valore: numero nascosto, disegno intero */
  const na = stageOf(base({ "climate.loop_1_temperature": "unavailable" }));
  assert.deepEqual([na["data-none"], na["data-hide"]], ["", "floor"]);
  const none = render(L.KronotermBaseCard, {});
  assert.deepEqual([numbersOf(none), barOf(none)], [[], []]);
  assert.match(none, /Non trovo le entità Kronoterm/);
  assert.doesNotMatch(none, /NaN|undefined|null|N\/A/);
});

test("scheda Base: barra di stato dagli stati reali", () => {
  assert.deepEqual(barOf(base({})), ["Accesa: sì", "Riscald.: no", "Acqua: sì", "Sbrin.: no", "Allarmi: no", "Cloud: sì"]);
  assert.match(base({}), /class="bar" role="list" aria-label="Stato della pompa"/);
  assert.ok(barOf(base({ "sensor.error_warning": "error" })).includes("Allarmi: sì"));
  assert.ok(barOf(base({ "binary_sensor.cloud_error": "on" })).includes("Allarmi: sì"));
  assert.ok(barOf(base({ "sensor.error_warning": "unavailable", "binary_sensor.cloud_error": "unavailable" })).includes("Allarmi: stato non disponibile"));
  const off = barOf(base({ "switch.heatpump_switch": "off", "sensor.working_function": "standby", "binary_sensor.cloud_module_connection": "off" }));
  assert.deepEqual([off[0], off[5]], ["Spenta: no", "Cloud: no"]);
});

test("scheda Base: impostata OFF, temperatura calcolata non valida, consumo ricavato e nomi Modbus", () => {
  const off = base({ "climate.loop_1_temperature": ["off", { current_temperature: 20, preset_mode: "OFF" }] });
  assert.ok(numbersOf(off).includes("Pavimento|20 °C|spento"));
  assert.ok(numbersOf(base({ "sensor.dhw_current_setpoint": "500" })).includes("Acqua calda|51,2 °C|impostata 48"));
  const derived = { ...without("sensor.current_heating_cooling_power"), "sensor.current_heating_cooling_capacity": ["6000", { unit_of_measurement: "W" }], "sensor.cop_value": "4" };
  assert.ok(numbersOf(render(L.KronotermBaseCard, derived)).includes("Consumo|1,50 kW|"));
  const modbus = { ...without("climate.dhw_temperature", "sensor.temperature_outside"), "sensor.dhw_temperature": ["50", { unit_of_measurement: "°C" }], "sensor.outdoor_temperature": ["-3.4", { unit_of_measurement: "°C" }] };
  const seen = numbersOf(render(L.KronotermBaseCard, modbus));
  assert.ok(seen.includes("Esterna|-3,4 °C|aria") && seen.includes("Acqua calda|50 °C|impostata 45"));
});

test("scheda Base: mandata del pavimento sotto misurata e impostata, solo se c'è un valore", () => {
  const notes = (html) => { const m = html.match(/(?:Pavimento|Risc\. pavimento)<\/small><b>.*?<\/b>((?:<span>[^<]*<\/span>)*)/); return [...m[1].matchAll(/<span>([^<]*)</g)].map((x) => x[1]); };
  for (const [style, set] of [["mista", "impostata 21,2"], ["schema", "impostata 21,2"], ["fedele", "impostata 21,2 °C"]]) {
    for (const key of ["loop_1_inlet_temperature", "loop_1_inlet_temp"]) {
      const html = base({ [`sensor.${key}`]: ["37.5", { unit_of_measurement: "°C" }] }, { style });
      assert.deepEqual(notes(html), [set, "mandata 37,5 °C"]);
      assert.equal(stageOf(html)["data-flow"], "on");
    }
    for (const over of [{}, { "sensor.loop_1_inlet_temperature": "unavailable" }, { "sensor.loop_1_inlet_temperature": "unknown" }]) {
      const html = base(over, { style });
      assert.deepEqual(notes(html), [set]);
      assert.doesNotMatch(html, /mandata|N\/A|NaN/);
      assert.equal(stageOf(html)["data-flow"], "off");
    }
  }
});

test("scheda Base: titolo facoltativo e testo protetto", () => {
  const html = base({}, { title: 'Casa <img src=x onerror="1">' });
  assert.match(html, /<h2>Casa &lt;img src=x onerror=&quot;1&quot;&gt;<\/h2><p>Pompa in funzione · produzione acqua calda sanitaria<\/p>/);
  assert.match(base({ "sensor.inverter_frequency": ["71", { unit_of_measurement: "<i>" }] }), /<u>&lt;i&gt;<\/u>/);
});

test("skyPhase: orari fissi senza sun.sun, altrimenti alba e tramonto veri nel fuso di Home Assistant", () => {
  const at = (hhmm, sun) => L.skyPhase(L.toMin(hhmm), sun, "Europe/Rome");
  assert.deepEqual(["03:00", "07:30", "12:00", "17:30", "22:00"].map((t) => at(t)), ["notte", "alba", "giorno", "tramonto", "notte"]);
  const june = { attributes: { next_rising: "2026-06-21T03:35:00+00:00", next_setting: "2026-06-20T19:10:00+00:00" } };
  assert.deepEqual(["05:30", "07:30", "17:30", "21:00", "23:00"].map((t) => at(t, june)), ["alba", "giorno", "giorno", "tramonto", "notte"]);
  assert.equal(at("12:00", { attributes: { next_rising: "x" } }), "giorno");
});

test("scheda Base: la tavolozza si può togliere", () => {
  const shell = (config) => cssOf(L.KronotermBaseCard, config).split("</style>")[1];
  assert.match(shell({}), /<button type="button" class="pal" aria-label="[^"]+" aria-haspopup="dialog" aria-expanded="false">/);
  assert.match(shell({}), /class="pop" role="dialog"/);
  assert.doesNotMatch(shell({ quick_switch: false }), /class="pal"|class="pop"/);
});

const BASE_KEY = "kronoterm-base-card:v2";
/* Scelte salvate: { opzione: [scelta, valore configurato in quel momento] }. */
const saved = (choices) => JSON.stringify(Object.fromEntries(Object.entries(choices).map(([k, [v, c]]) => [k, { v, c }])));
/* Scheda appena caricata con questa configurazione. */
const loaded = (config) => Object.assign(Object.create(L.KronotermBaseCard.prototype), { _config: config });

test("scheda Base: la scelta salvata nel browser vince sulla configurazione, opzione per opzione", () => {
  const data = store({ [BASE_KEY]: saved({ look: ["schema", "mista"], color: ["#112233", "grigio"] }) });
  try {
    const look = (config) => { const s = stageOf(base({}, config)); return [s["data-look"], s["data-color"]]; };
    assert.deepEqual(look({}), ["schema", "custom"]);
    assert.deepEqual(look({ style: "mista" }), ["schema", "custom"]);
    assert.deepEqual(look({ style: "fedele" }), ["fedele", "custom"]);
    assert.deepEqual(look({ unit_color: "bianco" }), ["schema", "bianco"]);
    assert.deepEqual(look({ quick_switch: false }), ["mista", "grigio"]);
    /* scegliere salva; tornare alla configurazione toglie la voce */
    delete data[BASE_KEY];
    const card = loaded({});
    card._choose({ look: "fedele" });
    card._choose({ color: "bianco" });
    assert.deepEqual(data, { [BASE_KEY]: saved({ look: ["fedele", "mista"], color: ["bianco", "grigio"] }) });
    card._preview = true;
    assert.deepEqual(card._look(), { look: "mista", color: "grigio", solar: false, power: "", out: "", pv: "", chart: true, chartStyle: "curva" });
    card._preview = false;
    card._choose({ look: "mista" });
    assert.deepEqual(data, { [BASE_KEY]: saved({ color: ["bianco", "grigio"] }) });
    card._choose({ color: "grigio" });
    assert.deepEqual(data, {});
  } finally { delete global.localStorage; }
});

test("scheda Base: cambiare la configurazione non fa perdere le altre scelte della tavolozza", () => {
  const data = store({});
  try {
    const card = loaded({});
    for (const change of [{ look: "schema" }, { color: "antracite" }, { solar: true }, { power: METER }, { out: OUT }, { pv: PV }, { chart: false }, { chartStyle: "barre" }]) card._choose(change);
    const all = { look: "schema", color: "antracite", solar: true, power: METER, out: OUT, pv: PV, chart: false, chartStyle: "barre" };
    const before = data[BASE_KEY];
    /* due ricaricamenti: stesse scelte, voce intatta */
    assert.deepEqual(loaded({})._look(), all);
    assert.deepEqual(loaded({})._look(), all);
    assert.equal(data[BASE_KEY], before);
    /* vince la configurazione solo per l'opzione cambiata */
    assert.deepEqual(loaded({ style: "fedele" })._look(), { ...all, look: "fedele" });
    assert.deepEqual(loaded({ power_entity: "sensor.altro" })._look(), { ...all, power: "sensor.altro" });
    assert.deepEqual(loaded({ title: "Casa" })._look(), all);
    /* una scelta fatta con un'altra configurazione tocca solo la sua opzione */
    loaded({ style: "fedele", power_entity: "sensor.altro" })._choose({ solar: false });
    const { solar, ...rest } = all;
    assert.deepEqual(loaded({})._look(), { ...rest, solar: false });
  } finally { delete global.localStorage; }
});

test("scheda Base: dati salvati rovinati o di una versione precedente non contano e non danno errori", () => {
  const old = { "kronoterm-base-card:mista:grigio": '{"look":"schema","color":"bianco","solar":true}' };
  const data = store({ ...old });
  const conf = { look: "mista", color: "grigio", solar: false, power: "", out: "", pv: "", chart: true, chartStyle: "curva" };
  try {
    assert.deepEqual(loaded({})._look(), conf);
    const broken = ["{rotto", "null", "7", '"testo"', "[1]", '{"look":"schema","color":null,"solar":true}',
      saved({ look: ["boh", "mista"], color: ["x", "grigio"], solar: ["no", false], power: ["<b>", ""], out: [7, ""], pv: [["sensor.x"], ""] })];
    for (const text of broken) {
      data[BASE_KEY] = text;
      assert.deepEqual(loaded({})._look(), conf, text);
      loaded({})._choose({ look: "fedele" });
      assert.deepEqual(loaded({})._look(), { ...conf, look: "fedele" }, text);
    }
    /* una voce rovinata non impedisce di leggere le altre */
    data[BASE_KEY] = saved({ look: ["boh", "mista"], power: [METER, ""] });
    assert.deepEqual(loaded({})._look(), { ...conf, power: METER });
    assert.equal(data["kronoterm-base-card:mista:grigio"], old["kronoterm-base-card:mista:grigio"]);
  } finally { delete global.localStorage; }
});

test("scheda Base: animazioni ferme con prefers-reduced-motion, larghezza con container query", () => {
  const css = cssOf(L.KronotermBaseCard, {});
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\*\{animation:none!important\}/);
  assert.match(css, /:host\{display:block;container-type:inline-size\}/);
  assert.match(css, /@container \(max-width:387px\)/);
  /* pulsante di 28 px con 8 px di bordo sensibile per lato: 44 px */
  assert.match(css, /\.pal\{[^}]*width:28px;height:28px/);
  assert.match(css, /\.pal::after\{content:"";position:absolute;inset:-8px\}/);
});

/* Editor con elementi finti: si inviano gli eventi e si raccolgono le configurazioni emesse. */
function editor(config, from = L) {
  const on = {};
  const el = () => ({ dataset: {}, style: { setProperty() {} }, setAttribute() {}, querySelector: el, querySelectorAll: () => [], addEventListener: (type, fn) => { on[type] = fn; } });
  const ed = Object.create(from.KronotermBaseCardEditor.prototype);
  const root = el();
  const out = [];
  Object.defineProperty(ed, "shadowRoot", { value: root });
  ed.dispatchEvent = (e) => out.push(e);
  ed.setConfig(Object.freeze(config));
  const click = (dataset, tg) => on.click({ target: { closest: (sel) => (sel === ".tg" ? (tg ? { dataset: { key: tg } } : null) : dataset ? { dataset } : null) } });
  const change = (cls, value) => on.change({ target: { type: "text", value, dataset: cls.includes("_") ? { key: cls } : {}, classList: { contains: (c) => c === cls } } });
  const type = (cls, value) => on.input({ type: "input", target: { type: "text", value, dataset: cls.includes("_") ? { key: cls } : {}, classList: { contains: (c) => c === cls } } });
  return { ed, out, click, change, type, html: () => root.innerHTML, last: () => out[out.length - 1].detail.config };
}

test("editor della scheda Base: ogni scelta emette config-changed e conserva le altre chiavi", () => {
  const e = editor({ type: "custom:kronoterm-base-card", style: "mista", power_entity: "sensor.x" });
  e.click({ look: "fedele" });
  assert.deepEqual([e.out[0].type, e.out[0].bubbles, e.out[0].composed], ["config-changed", true, true]);
  assert.deepEqual(e.last(), { type: "custom:kronoterm-base-card", style: "fedele", power_entity: "sensor.x" });
  e.click({ col: "bianco" });
  assert.equal(e.last().unit_color, "bianco");
  e.change("hex", "335577");
  assert.equal(e.last().unit_color, "#335577");
  const sent = e.out.length;
  e.change("hex", "boh");
  assert.equal(e.out.length, sent);
  e.click({ col: "grigio" });
  e.click({ col: "custom" });
  assert.equal(e.last().unit_color, "#335577");
  e.click(null, "quick_switch");
  assert.equal(e.last().quick_switch, false);
  e.click(null, "quick_switch");
  assert.ok(!("quick_switch" in e.last()));
  e.change("name", "  Casa ");
  assert.equal(e.last().title, "Casa");
  e.change("name", "");
  assert.ok(!("title" in e.last()));
  assert.equal(count(e.html(), 'role="radiogroup"'), 3);
  assert.equal(count(e.html(), 'role="radio"'), 10);
  assert.match(e.html(), /role="switch"/);
});

test("scheda Base: due schede configurate diversamente non si cancellano le scelte", () => {
  const data = store({});
  try {
    loaded({ style: "mista" })._choose({ look: "schema" });
    loaded({ style: "fedele" })._choose({ look: "mista" });
    assert.equal(loaded({ style: "mista" })._look().look, "schema");
    assert.equal(loaded({ style: "fedele" })._look().look, "mista");
    /* togliere una scelta non tocca l'altra */
    loaded({ style: "fedele" })._choose({ look: "fedele" });
    assert.deepEqual(data, { [BASE_KEY]: saved({ look: ["schema", "mista"] }) });
    loaded({ style: "mista" })._choose({ look: "mista" });
    assert.deepEqual(data, {});
  } finally { delete global.localStorage; }
});

test("editor della scheda Base: il valore scelto nell'editor vince sulla tavolozza, solo per quell'opzione", () => {
  store({});
  try {
    const card = loaded({});
    for (const change of [{ look: "schema" }, { color: "antracite" }, { solar: true }, { power: METER }, { out: OUT }, { pv: PV }, { chart: false }, { chartStyle: "barre" }]) card._choose(change);
    const all = { look: "schema", color: "antracite", solar: true, power: METER, out: OUT, pv: PV, chart: false, chartStyle: "barre" };
    const e = editor({});
    e.change("name", "Casa");
    assert.deepEqual(loaded(e.last())._look(), all);
    e.click({ look: "fedele" });
    assert.deepEqual(loaded(e.last())._look(), { ...all, look: "fedele" });
    /* si torna al valore di prima: la vecchia scelta non deve ricomparire */
    e.click({ look: "mista" });
    assert.deepEqual(loaded(e.last())._look(), { ...all, look: "mista" });
    e.click({ col: "grigio" });
    e.click(null, "solar_panels");
    e.click(null, "solar_panels");
    for (const key of ["power_entity", "outdoor_temp_entity", "pv_entity"]) { e.change(key, "sensor.altro"); e.change(key, ""); }
    e.click(null, "consumption_chart");
    e.click(null, "consumption_chart");
    e.click({ chart: "striscia" });
    e.click({ chart: "curva" });
    assert.deepEqual(loaded(e.last())._look(), { look: "mista", color: "grigio", solar: false, power: "", out: "", pv: "", chart: true, chartStyle: "curva" });
    /* premere il valore già configurato: la scheda sulla pagina lo riprende dopo la modifica della dashboard */
    const same = loaded({ style: "mista" });
    same._choose({ look: "schema" });
    same.preview = true;
    editor({ style: "mista" }).click({ look: "mista" });
    same.preview = false;
    assert.equal(same._look().look, "mista");
  } finally { delete global.localStorage; }
});

/* ---------- scheda Base: scelte della tavolozza conservate nel server ---------- */

const CARD_PATH = require.resolve("../custom_components/kronoterm/frontend/kronoterm-schedule-card.js");
/* Pagina appena aperta: modulo nuovo, senza niente in memoria. */
const page = () => { delete require.cache[CARD_PATH]; return require(CARD_PATH); };
const SERVER_KEY = "kronoterm_base_card";
const SYNC_KEY = "kronoterm-base-card:sync";
const bare = (x) => (x === null ? null : JSON.parse(JSON.stringify(x, (k, v) => (k === "t" || k === "d" ? undefined : v))));
/* Server finto con la stessa risposta di Home Assistant: get -> { value }, null se la chiave non c'è. Una copia dei dati per utente. */
function fakeServer(value = null) {
  const s = { value, calls: [], fail: 0, id: "u1" };
  s.callWS = async (m) => {
    s.calls.push(m.type);
    if (s.fail > 0) { s.fail -= 1; throw { code: "unknown_error" }; }
    assert.equal(m.key, SERVER_KEY);
    if (m.type === "frontend/get_user_data") return { value: s.value === null ? null : structuredClone(s.value) };
    assert.equal(m.type, "frontend/set_user_data");
    s.value = JSON.parse(JSON.stringify(m.value));
    return null;
  };
  s.hass = (more) => ({ states: {}, entities: {}, user: { id: s.id }, callWS: s.callWS, ...more });
  /* Contenuto senza data e dispositivo: { opzione: { v, c } }. */
  s.plain = () => bare(s.value);
  s.sets = () => s.calls.filter((c) => c === "frontend/set_user_data").length;
  return s;
}
/* Scheda sulla pagina, che conta i disegni. */
function live(page, server, config = {}) {
  const card = Object.assign(Object.create(page.KronotermBaseCard.prototype), { _config: config, drawn: 0, _render() { this.drawn += 1; } });
  card.hass = server.hass();
  return card;
}
const settled = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const GET = "frontend/get_user_data";
const SET = "frontend/set_user_data";
function serverTest(name, fn) {
  test(name, async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1e12 });
    const data = store({});
    const tick = async (ms) => { t.mock.timers.tick(ms); await settled(); };
    try { await fn({ data, tick }); } finally { delete global.localStorage; }
  });
}
const choices = (x) => JSON.parse(saved(x));

serverTest("scelte sul server: una lettura sola, un solo ridisegno, e restano anche svuotando il browser", async ({ data, tick }) => {
  const server = fakeServer(choices({ look: ["schema", "mista"], chartStyle: ["barre", "curva"] }));
  const card = live(page(), server);
  assert.equal(card._look().look, "mista"); // subito, senza aspettare il server
  await settled();
  assert.deepEqual([card._look().look, card._look().chartStyle, card.drawn], ["schema", "barre", 2]);
  for (let i = 0; i < 20; i++) card.hass = server.hass();
  assert.deepEqual(server.calls, [GET]);
  assert.equal(card.drawn, 22);
  /* poi una rilettura ogni cinque minuti, che non ridisegna se non è cambiato niente */
  await tick(300000);
  card.hass = server.hass();
  card.hass = server.hass();
  await settled();
  assert.deepEqual(server.calls, [GET, GET]);
  assert.equal(card.drawn, 24);
  card._choose({ power: METER });
  await tick(700);
  for (const k of Object.keys(data)) delete data[k];
  const again = live(page(), server);
  await settled();
  assert.deepEqual([again._look().look, again._look().chartStyle, again._look().power], ["schema", "barre", METER]);
});

serverTest("scelte sul server: più scelte di fila, una sola scrittura; tornare al valore configurato la toglie da entrambi", async ({ data, tick }) => {
  const server = fakeServer();
  const card = live(page(), server);
  await settled();
  assert.equal(server.sets(), 0); // niente da salvare
  card._choose({ look: "schema" });
  await tick(300);
  card._choose({ look: "fedele" });
  card._choose({ solar: true });
  assert.deepEqual(bare(JSON.parse(data[BASE_KEY])), choices({ look: ["fedele", "mista"], solar: [true, false] }));
  await tick(599);
  assert.equal(server.sets(), 0);
  await tick(1);
  assert.equal(server.sets(), 1);
  assert.deepEqual(server.plain(), choices({ look: ["fedele", "mista"], solar: [true, false] }));
  card._choose({ look: "mista" });
  card._choose({ solar: false });
  await tick(600);
  assert.deepEqual(server.value, {});
  assert.ok(!(BASE_KEY in data));
});

serverTest("scelte sul server: quelle che stavano solo nel browser si caricano, senza valori rovinati", async ({ data }) => {
  data[BASE_KEY] = JSON.stringify({ ...choices({ look: ["schema", "mista"], power: [METER, ""] }), color: { v: "boh", c: "grigio" }, altro: 1 });
  const server = fakeServer();
  const card = live(page(), server);
  await settled();
  assert.deepEqual(server.plain(), choices({ look: ["schema", "mista"], power: [METER, ""] }));
  assert.deepEqual(server.calls, [GET, SET, GET]); // scrittura e controllo
  assert.equal(card.drawn, 1); // era già tutto a schermo
});

serverTest("scelte sul server: vince il server; un dispositivo mai collegato aggiunge solo ciò che manca", async ({ data, tick }) => {
  const server = fakeServer(choices({ look: ["fedele", "mista"] }));
  data[BASE_KEY] = saved({ look: ["schema", "mista"], solar: [true, false] });
  const card = live(page(), server);
  await settled();
  assert.deepEqual([card._look().look, card._look().solar], ["fedele", true]);
  assert.deepEqual(server.plain(), choices({ look: ["fedele", "mista"], solar: [true, false] }));
  /* scelta tolta da un altro dispositivo: qui non deve tornare */
  server.value = {};
  const later = live(page(), server);
  await settled();
  await tick(1000);
  assert.deepEqual([later._look().look, later._look().solar], ["mista", false]);
  assert.deepEqual(server.plain(), {});
});

serverTest("scelte sul server: due schede e un altro dispositivo non si cancellano le scelte", async ({ tick }) => {
  const server = fakeServer({ futuro: { v: 1, c: 2 } });
  const L1 = page();
  const a = live(L1, server, { style: "mista" });
  const b = live(L1, server, { style: "fedele" });
  const twin = live(L1, server, { style: "mista" });
  await settled();
  assert.deepEqual(server.calls, [GET]);
  server.value.solar = { v: true, c: false }; // scritto intanto da un altro dispositivo
  a._choose({ look: "schema" });
  b._choose({ look: "mista" });
  await tick(600);
  assert.equal(server.sets(), 1);
  assert.deepEqual(server.plain(), { futuro: { v: 1, c: 2 }, solar: { v: true, c: false }, look: [{ v: "schema", c: "mista" }, { v: "mista", c: "fedele" }] });
  assert.deepEqual([a._look().look, b._look().look, twin._look().look, a._look().solar], ["schema", "mista", "schema", true]);
});

serverTest("scelte sul server: una scelta fatta mentre si legge o si scrive non si perde", async ({ data, tick }) => {
  const server = fakeServer(choices({ look: ["fedele", "mista"], color: ["bianco", "grigio"] }));
  const card = live(page(), server);
  card._choose({ look: "schema" }); // la lettura non è ancora finita
  await settled();
  assert.deepEqual([card._look().look, card._look().color], ["schema", "bianco"]);
  await tick(600);
  assert.deepEqual(server.plain(), choices({ look: ["schema", "mista"], color: ["bianco", "grigio"] }));
  const write = server.callWS;
  let during = true;
  const slow = { ...server.hass(), callWS: async (m) => { if (m.type === SET && during) { during = false; card._choose({ solar: true }); } return write(m); } };
  card.hass = slow;
  card._choose({ look: "mista" });
  await tick(600);
  assert.equal(JSON.parse(data[SYNC_KEY]).ops.length, 1);
  await tick(600);
  assert.equal(JSON.parse(data[SYNC_KEY]).ops.length, 0);
  assert.deepEqual(server.plain(), choices({ color: ["bianco", "grigio"], solar: [true, false] }));
});

serverTest("scelte sul server: dopo un errore si riprova sempre più di rado, e la scelta resta da inviare", async ({ data, tick }) => {
  const server = fakeServer(choices({ look: ["fedele", "mista"] }));
  const card = live(page(), server);
  await settled();
  server.fail = 1;
  card._choose({ look: "schema" });
  await tick(600);
  assert.equal(server.value.look.v, "fedele");
  await tick(3000);
  assert.equal(server.value.look.v, "schema");
  /* server irraggiungibile: dopo 3 e 15 secondi, non a ogni aggiornamento */
  server.fail = Infinity;
  const before = server.calls.length;
  card._choose({ look: "mista" });
  await tick(600);
  await tick(3000);
  await tick(14000);
  for (let i = 0; i < 20; i++) card.hass = server.hass();
  await settled();
  assert.equal(server.calls.length, before + 2);
  await tick(1000);
  assert.equal(server.calls.length, before + 3);
  assert.equal(card._look().look, "mista");
  /* pagina ricaricata: la scelta non inviata vince sul vecchio valore del server */
  server.fail = 0;
  const later = live(page(), server);
  await settled();
  assert.equal(later._look().look, "mista");
  assert.deepEqual(server.plain(), {});
  assert.deepEqual(JSON.parse(data[SYNC_KEY]).ops, []);
});

serverTest("scelte sul server: una lettura fallita o senza risposta non tocca le scelte locali, e poi si riprende", async ({ data, tick }) => {
  const server = fakeServer(choices({ solar: [true, false] }));
  data[BASE_KEY] = saved({ look: ["schema", "mista"] });
  server.fail = 1;
  const read = server.callWS;
  let hang = true;
  server.callWS = (m) => (hang && server.fail === 0 ? new Promise(() => {}) : read(m));
  const card = live(page(), server);
  await settled();
  assert.deepEqual([card._look().look, data[BASE_KEY]], ["schema", saved({ look: ["schema", "mista"] })]);
  await tick(3000); // non risponde
  hang = false;
  await tick(15000); // tempo scaduto
  assert.equal(data[BASE_KEY], saved({ look: ["schema", "mista"] }));
  await tick(15000);
  assert.deepEqual([card._look().look, card._look().solar], ["schema", true]);
  assert.deepEqual(server.plain(), choices({ solar: [true, false], look: ["schema", "mista"] }));
});

/* Due dispositivi dello stesso utente: ognuno con la sua pagina e la sua memoria, un solo server. */
function device(server, over) {
  const data = {};
  const mod = page();
  const listeners = {};
  const on = { addEventListener: (type, fn) => { listeners[type] = fn; } };
  const dev = { data, listeners, visible: "visible" };
  dev.use = (fn) => { store(data); global.document = { ...on, visibilityState: dev.visible }; global.window = on; return fn(); };
  dev.card = dev.use(() => live(mod, server, over));
  return dev;
}
const noPage = () => { delete global.document; delete global.window; };

serverTest("due dispositivi: scelte diverse non si cancellano, e si vedono tornando sulla scheda", async ({ tick }) => {
  const server = fakeServer();
  try {
    const a = device(server);
    await settled();
    const b = device(server);
    await settled();
    a.use(() => a.card._choose({ color: "bianco" }));
    await tick(600);
    b.use(() => b.card._choose({ power: METER }));
    await tick(600);
    assert.deepEqual(server.plain(), choices({ color: ["bianco", "grigio"], power: [METER, ""] }));
    assert.deepEqual([b.card._look().color, b.card._look().power], ["bianco", METER]);
    assert.equal(a.card._look().power, "");
    assert.ok(server.value.color.t >= 1e12 && server.value.color.d && server.value.color.d !== server.value.power.d);
    /* pagina nascosta: non legge; tornando in vista una lettura sola per tutti gli eventi */
    await tick(20000);
    const n = server.calls.length;
    a.visible = "hidden";
    a.use(() => a.listeners.visibilitychange());
    await settled();
    assert.equal(server.calls.length, n);
    a.visible = "visible";
    a.use(() => { for (const type of ["visibilitychange", "pageshow", "focus"]) a.listeners[type](); });
    await settled();
    assert.equal(server.calls.length, n + 1);
    assert.deepEqual([a.card._look().color, a.card._look().power], ["bianco", METER]);
    /* subito di nuovo: si aspetta che passino quindici secondi */
    await tick(5000);
    a.use(() => a.listeners.focus());
    await tick(9000);
    assert.equal(server.calls.length, n + 1);
    await tick(1000);
    assert.equal(server.calls.length, n + 2);
  } finally { noPage(); }
});

serverTest("due dispositivi: vince la scelta più recente, anche con l'orologio indietro", async ({ tick }) => {
  const server = fakeServer({ look: { v: "fedele", c: "mista", t: 2e12, d: "altro" } });
  const card = live(page(), server);
  await settled();
  card._choose({ look: "schema" });
  await tick(600);
  assert.equal(server.value.look.v, "schema");
  /* scelta rimasta da inviare, mentre un altro dispositivo ne ha fatta una dopo */
  server.fail = 1;
  card._choose({ look: "mista" });
  await tick(600);
  server.value = { look: { v: "fedele", c: "mista", t: 3e12, d: "altro" } };
  await tick(3000);
  assert.equal(server.value.look.v, "fedele");
  assert.equal(card._look().look, "fedele");
});

serverTest("due dispositivi: si rilegge quando torna la connessione", async ({ tick }) => {
  const server = fakeServer();
  const conn = () => ({ on: {}, addEventListener(type, fn) { this.on[type] = fn; }, removeEventListener(type) { delete this.on[type]; } });
  const first = conn();
  const card = live(page(), { hass: () => server.hass({ connection: first }) });
  await settled();
  await tick(20000);
  server.value = choices({ look: ["schema", "mista"] });
  first.on.ready();
  await settled();
  assert.equal(card._look().look, "schema");
  await tick(20000);
  server.value = choices({ look: ["fedele", "mista"] });
  const second = conn();
  card.hass = server.hass({ connection: second });
  await settled();
  assert.equal(card._look().look, "fedele");
  assert.deepEqual([Object.keys(first.on), Object.keys(second.on)], [[], ["ready"]]);
});

/* Tavolozza aperta con elementi finti. */
function openPalette(card) {
  const made = {};
  const el = () => ({ textContent: "", hidden: false, disabled: false, value: "", dataset: {}, style: { setProperty() {} }, cls: {}, classList: { toggle() {} }, setAttribute() {}, focus() {}, select() {}, parentNode: {} });
  const find = (sel) => made[sel] || (made[sel] = el());
  find(".note").classList.toggle = (k, on) => { find(".note").bad = on; };
  card._pal = el();
  card._pop = { ...el(), innerHTML: "", hidden: true, querySelector: find, querySelectorAll: () => [] };
  card._toggle(true);
  const press = (act) => card._pick({ target: { closest: (sel) => (sel === "[data-act]" ? { dataset: { act } } : null) } });
  return { find, press, state: () => [find(".st").dataset.s, find(".st span").textContent], note: () => [find(".note").textContent, !!find(".note").bad], retry: () => find(".save").textContent === "Riprova" };
}

serverTest("pulsante Salva: scrive subito, rilegge per controllare e mostra l'esito", async ({ tick }) => {
  const server = fakeServer();
  const card = live(page(), server);
  await settled();
  const p = openPalette(card);
  assert.match(card._pop.innerHTML, /<div class="note" role="status" aria-live="polite">.*data-act="save">Salva<\/button>.*Copia configurazione/);
  assert.match(cssOf(L.KronotermBaseCard, {}), /\.act button\{min-height:44px/);
  assert.equal(p.state()[0], "ok");
  assert.match(p.state()[1], /^Sincronizzato \d\d:\d\d$/);
  card._choose({ look: "schema" });
  assert.deepEqual(p.state(), ["wait", "Non ancora salvato"]);
  server.calls.length = 0;
  p.press("save");
  assert.equal(p.find(".save").textContent, "Salvataggio…");
  await settled();
  assert.deepEqual(server.calls, [GET, SET, GET]);
  assert.equal(server.value.look.v, "schema");
  assert.deepEqual([p.state()[0], p.note(), p.find(".save").textContent], ["ok", ["Salvato su Home Assistant ✓", false], "Salva"]);
  await tick(6000);
  assert.deepEqual(p.note(), ["", false]);
  /* una scelta sparita dal server torna premendo Salva */
  server.value = {};
  p.press("save");
  await settled();
  assert.equal(server.value.look.v, "schema");
  assert.equal(card._look().look, "schema");
});

serverTest("pulsante Salva: se la scrittura o il controllo falliscono lo dice, con Riprova", async ({ data, tick }) => {
  const server = fakeServer();
  const card = live(page(), server);
  await settled();
  const p = openPalette(card);
  const good = server.callWS;
  /* il server risponde bene ma non scrive */
  server.callWS = (m) => (m.type === SET ? Promise.resolve(null) : good(m));
  card.hass = server.hass();
  card._choose({ look: "schema" });
  p.press("save");
  await settled();
  assert.deepEqual([p.state(), p.note(), p.retry()], [["bad", "Non sincronizzato"], ["Non riesco a salvare: la rilettura non corrisponde", true], true]);
  assert.equal(JSON.parse(data[SYNC_KEY]).ops.length, 1);
  assert.equal(card._look().look, "schema");
  for (const [error, text] of [[3, "connessione assente"], [{ code: "x", message: "motivo" }, "motivo"], [{ code: "unknown_command" }, "comando non disponibile"]]) {
    server.callWS = () => Promise.reject(error);
    card.hass = server.hass();
    p.press("save");
    await settled();
    assert.deepEqual(p.note(), [`Non riesco a salvare: ${text}`, true]);
  }
  server.callWS = good;
  card.hass = server.hass();
  p.press("save"); // Riprova
  await settled();
  assert.deepEqual([p.state()[0], p.note(), p.retry()], ["ok", ["Salvato su Home Assistant ✓", false], false]);
  assert.equal(server.value.look.v, "schema");
  await tick(1000);
});

serverTest("Copia configurazione: YAML completo negli appunti, con ripiego sul testo selezionato", async ({ tick }) => {
  const had = Object.getOwnPropertyDescriptor(global, "navigator");
  const clip = [];
  const nav = (value) => Object.defineProperty(global, "navigator", { value, configurable: true });
  try {
    const card = live(page(), fakeServer(), { type: "custom:kronoterm-base-card", title: "Casa: \"mia\"", quick_switch: true, pv_entity: PV, grid_options: { columns: 12 } });
    await settled();
    for (const change of [{ look: "schema" }, { color: "#112233" }, { power: METER }, { pv: "" }, { chart: false }]) card._choose(change);
    const p = openPalette(card);
    nav({ clipboard: { writeText: async (x) => { clip.push(x); } } });
    p.press("copy");
    await settled();
    assert.equal(clip[0], `type: custom:kronoterm-base-card\ntitle: "Casa: \\"mia\\""\nquick_switch: true\ngrid_options: {"columns":12}\nstyle: schema\nunit_color: "#112233"\nsolar_panels: false\nconsumption_chart: false\nchart_style: curva\npower_entity: ${METER}\n`);
    assert.deepEqual(p.note(), ["Configurazione copiata ✓", false]);
    nav({});
    for (const [done, note] of [[true, ["Configurazione copiata ✓", false]], [false, ["Copia non riuscita: il testo è selezionato, copialo a mano.", true]]]) {
      global.document = { execCommand: () => done };
      p.press("copy");
      await settled();
      assert.equal(p.find("textarea").value, clip[0]);
      assert.deepEqual([p.note(), p.find("textarea").hidden], [note, done]);
    }
    await tick(600);
  } finally { delete global.document; if (had) Object.defineProperty(global, "navigator", had); else delete global.navigator; }
});

serverTest("scelte sul server: un altro utente nello stesso browser non eredita le scelte", async ({ data }) => {
  const server = fakeServer();
  data[BASE_KEY] = saved({ look: ["schema", "mista"] });
  live(page(), server);
  await settled();
  const other = fakeServer();
  other.id = "u2";
  const card = live(page(), other);
  await settled();
  assert.equal(other.value, null);
  assert.equal(card._look().look, "mista");
});

serverTest("scelte sul server: l'editor toglie anche lì la scelta che copriva il valore, e la configurazione vince per opzione", async ({ tick }) => {
  const server = fakeServer(choices({ look: ["schema", "mista"], solar: [true, false] }));
  const P1 = page();
  const card = live(P1, server);
  await settled();
  assert.equal(Object.assign(Object.create(P1.KronotermBaseCard.prototype), { _config: { style: "fedele" } })._look().look, "fedele");
  const e = editor({}, P1);
  e.ed.hass = server.hass();
  e.click({ look: "mista" });
  await tick(600);
  assert.deepEqual(server.plain(), choices({ solar: [true, false] }));
  assert.equal(card._look().look, "mista");
});

serverTest("scelte sul server: risposte strane, hass senza callWS o memoria del browser bloccata non danno errori", async ({ tick }) => {
  for (const value of ["testo", 7, [1], { look: null, solar: [3, { v: "x", c: false }] }]) {
    const card = live(page(), fakeServer(value));
    await settled();
    assert.equal(card._look().look, "mista");
  }
  const none = live(page(), { hass: () => ({ states: {} }) });
  none._choose({ look: "schema" });
  assert.equal(none._look().look, "schema");
  const no = () => { throw new Error("bloccata"); };
  global.localStorage = { getItem: no, setItem: no, removeItem: no };
  const server = fakeServer(choices({ look: ["fedele", "mista"] }));
  const card = live(page(), server);
  await settled();
  assert.equal(card._look().look, "fedele");
  card._choose({ solar: true });
  await tick(600);
  assert.deepEqual(server.plain(), choices({ look: ["fedele", "mista"], solar: [true, false] }));
});

test("editor della scheda Base: i campi di testo valgono mentre si scrive, senza uscire dal campo", () => {
  const e = editor({ type: "x", status_entity: "sensor.stato" });
  e.type("name", "Casa ");
  assert.deepEqual(e.last(), { type: "x", status_entity: "sensor.stato", title: "Casa" });
  e.type("power_entity", METER);
  assert.equal(e.last().power_entity, METER);
  const sent = e.out.length;
  e.change("power_entity", METER);
  /* colore incompleto: si aspetta, senza errori e senza prendere #abc per #aabbcc */
  for (const v of ["#", "#a1b", "#a1b2c"]) e.type("hex", v);
  assert.equal(e.out.length, sent);
  e.type("hex", "#a1b2c3");
  assert.equal(e.last().unit_color, "#a1b2c3");
  e.type("name", "");
  assert.deepEqual(e.last(), { type: "x", status_entity: "sensor.stato", power_entity: METER, unit_color: "#a1b2c3" });
});

/* ---------- scheda Base: pannelli fotovoltaici, profondità dell'unità, testata del compressore ---------- */

const PV = "sensor.fotovoltaico_potenza";
const METER = "sensor.contatore_potenza";
const OUT = "sensor.termometro_esterno";
const solarOf = (html) => { const s = stageOf(html); return [s["data-solar"], s["data-pv"], (s.style.match(/--pvp:([^;]+)/) || [])[1]]; };
const pvAt = (state, unit, config) => solarOf(base({ [PV]: [state, unit === undefined ? {} : { unit_of_measurement: unit }] }, { solar_panels: true, pv_entity: PV, ...config }));

test("pannelli FV: spenti se non richiesti, disegnati solo negli aspetti con la casa", () => {
  const css = cssOf(L.KronotermBaseCard, {});
  assert.match(css, /\.pv,\.pvg,\.pvb,\.pvs,\.pvk,\.pvn,\.pvy\{display:none\}/);
  assert.match(css, /\[data-solar=on\] \.pv,\[data-pv=on\] :is\(\.pvg,\.pvb,\.pvs,\.pvk,\.pvn\)\{display:inline\}/);
  for (const [style, drawn] of [["mista", 1], ["fedele", 1], ["schema", 0]]) {
    assert.deepEqual(solarOf(base({}, { style })), ["off", "off", undefined]);
    const html = base({}, { style, solar_panels: true });
    assert.deepEqual(solarOf(html), [drawn ? "on" : "off", "off", undefined]);
    assert.equal(count(html, 'class="pv"'), 2 * drawn); // pannelli e linea dell'energia
    assert.doesNotMatch(html, /NaN|undefined|N\/A/);
  }
  for (const bad of ["true", "on", 1, null, {}]) assert.equal(solarOf(base({}, { solar_panels: bad }))[0], "off");
});

test("pannelli FV: la scelta del browser vince sulla configurazione, tranne con quick_switch false", () => {
  const data = store({ [BASE_KEY]: saved({ solar: [true, false] }) });
  try {
    const on = (config) => solarOf(base({}, config))[0];
    assert.equal(on({}), "on");
    assert.equal(on({ quick_switch: false }), "off");
    data[BASE_KEY] = saved({ solar: [false, true] });
    assert.equal(on({ solar_panels: true }), "off");
    assert.equal(on({ solar_panels: true, quick_switch: false }), "on");
    /* scelta rovinata, o assente: vale la configurazione */
    data[BASE_KEY] = saved({ look: ["fedele", "mista"], solar: ["no", true] });
    assert.equal(on({ solar_panels: true }), "on");
    data[BASE_KEY] = saved({ look: ["fedele", "mista"], color: ["bianco", "grigio"] });
    assert.equal(on({}), "off");
  } finally { delete global.localStorage; }
});

test("pannelli FV: l'interruttore nella tavolozza accende e spegne, e salva", () => {
  const data = store({});
  try {
    const card = Object.create(L.KronotermBaseCard.prototype);
    card._config = {};
    const press = () => card._pick({ target: { closest: (sel) => (sel === ".tg" ? {} : null) } });
    press();
    assert.deepEqual(card._look(), { look: "mista", color: "grigio", solar: true, power: "", out: "", pv: "", chart: true, chartStyle: "curva" });
    assert.deepEqual(data, { [BASE_KEY]: saved({ solar: [true, false] }) });
    press();
    assert.deepEqual(data, {});
    /* il contenuto della tavolozza */
    const el = () => ({ dataset: {}, style: { setProperty() {} }, classList: { toggle() {} }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() {} });
    const tg = el();
    const pvRow = {};
    card._hass = { states: { [METER]: { state: "1", attributes: { device_class: "power", friendly_name: "Contatore <casa>" } }, "sensor.energia": { state: "1", attributes: { device_class: "energy" } }, [OUT]: { state: "7", attributes: { device_class: "temperature", friendly_name: "Termometro" } }, "number.limite": { state: "1", attributes: { device_class: "power" } } } };
    card._render = () => {};
    card._pal = el();
    card._pop = { ...el(), hidden: true, querySelector: (sel) => (sel === ".tg" ? tg : sel === "[data-sensor=pv]" ? { parentNode: pvRow } : el()), querySelectorAll: () => [] };
    card._toggle(true);
    assert.match(card._pop.innerHTML, /<button type="button" class="tg" role="switch" aria-label="Pannelli FV">/);
    assert.equal(tg.attrs["aria-checked"], "false");
    assert.equal(pvRow.hidden, true);
    const menus = [...card._pop.innerHTML.matchAll(/<label class="sen">([^<]+)<select data-sensor="(\w+)">(.*?)<\/select>/g)].map((m) => [m[1], m[2], [...m[3].matchAll(/<option value="([^"]*)"( selected)?>([^<]*)</g)].map((o) => [o[1], !!o[2], o[3]])]);
    const meter = [METER, false, `Contatore &lt;casa&gt; (${METER})`];
    assert.deepEqual(menus, [["Sensore consumi", "power", [["", true, "Predefinito Kronoterm"], meter]], ["Sensore temperatura esterna", "out", [["", true, "Predefinito Kronoterm"], [OUT, false, `Termometro (${OUT})`]]], ["Sensore produzione FV", "pv", [["", true, "Nessuno"], meter]]]);
    assert.ok(card._pop.innerHTML.includes("Salvato in Home Assistant per il tuo utente, su tutti i tuoi dispositivi. Per tutti gli utenti impostalo nell'editor della scheda."));
    press();
    assert.equal(tg.attrs["aria-checked"], "true");
    assert.equal(pvRow.hidden, false);
    assert.equal(card._pop.dataset.solar, "on");
  } finally { delete global.localStorage; }
});

test("pannelli FV: si animano sopra la soglia, in W o kW, con intensità su scala fissa", () => {
  assert.deepEqual(pvAt("3000", "W"), ["on", "on", "0.5"]);
  assert.deepEqual(pvAt("3", "kW"), ["on", "on", "0.5"]);
  assert.deepEqual(pvAt("400", "W"), ["on", "on", "0.1"]);
  assert.deepEqual(pvAt("6000", "W"), ["on", "on", "1"]);
  assert.deepEqual(pvAt("21", "W"), ["on", "on", "0"]);
  assert.deepEqual(pvAt("0.021", "kW"), ["on", "on", "0"]);
  assert.deepEqual(pvAt("90000", "W"), ["on", "on", "1"]);
  assert.deepEqual(pvAt("3000", "W", { style: "fedele" }), ["on", "on", "0.5"]);
});

test("pannelli FV: fermi e senza errori con poca potenza, stati non validi, unità sconosciute o sensore assente", () => {
  const still = ["on", "off", undefined];
  for (const v of ["20", "0", "-300", "unavailable", "unknown", "", " ", "abc", "Infinity"]) assert.deepEqual(pvAt(v, "W"), still, v);
  assert.deepEqual(pvAt("0.02", "kW"), still);
  for (const unit of ["Wh", "kWh", "MW", "VA", "", undefined]) assert.deepEqual(pvAt("2500", unit), still, String(unit));
  for (const pv_entity of [undefined, null, "", 5, "sensor.non_esiste"]) assert.deepEqual(solarOf(base({}, { solar_panels: true, pv_entity })), still);
  /* senza pannelli, o senza tetto, il sensore non conta */
  assert.deepEqual(pvAt("2500", "W", { solar_panels: false }), ["off", "off", undefined]);
  assert.deepEqual(pvAt("2500", "W", { style: "schema" }), ["off", "off", undefined]);
});

/* Cartellino della produzione (testo) ed etichetta per il lettore di schermo. */
const chipOf = (state, unit, config) => {
  const html = base({ [PV]: [state, { unit_of_measurement: unit }] }, { solar_panels: true, pv_entity: PV, ...config });
  assert.doesNotMatch(html, /NaN|undefined|null|N\/A|Infinity/);
  const chip = html.match(/<span class="fv"[^>]*>.*?<\/svg>([^<]+)<i style="--fill:([\d.]+)"><\/i><\/span>/);
  return [chip && chip[1], (html.match(/<div class="roof" role="img" aria-label="([^"]+)">/) || [])[1]];
};

test("fotovoltaico: potenza in watt interi sotto 1 kW, poi kW con un decimale", () => {
  const text = (w) => { const p = L.fmtPv(w); return `${p.n} ${p.u}`; };
  assert.deepEqual([21, 849.6, 999.4, 999.6, 1000, 3449, 12345].map(text), ["21 W", "850 W", "999 W", "1,0 kW", "1,0 kW", "3,4 kW", "12,3 kW"]);
});

test("fotovoltaico: cartellino con la potenza solo se i pannelli producono, etichette per il lettore di schermo", () => {
  for (const style of ["mista", "fedele"]) {
    assert.deepEqual(chipOf("3400", "W", { style }), ["FV 3,4 kW", "Fotovoltaico in produzione, 3,4 kilowatt"]);
    assert.deepEqual(chipOf("3.4", "kW", { style }), ["FV 3,4 kW", "Fotovoltaico in produzione, 3,4 kilowatt"]);
    assert.deepEqual(chipOf("0.85", "kW", { style }), ["FV 850 W", "Fotovoltaico in produzione, 850 watt"]);
    assert.deepEqual(chipOf("21", "W", { style }), ["FV 21 W", "Fotovoltaico in produzione, 21 watt"]);
    for (const v of ["20", "0", "-300", "unavailable", "unknown", "", "abc"]) assert.deepEqual(chipOf(v, "W", { style }), [null, "Fotovoltaico fermo"], v);
    assert.deepEqual(chipOf("3400", "kWh", { style }), [null, "Fotovoltaico fermo"]);
    assert.deepEqual(chipOf("3400", "W", { style, pv_entity: undefined }), [null, "Fotovoltaico fermo"]);
    assert.deepEqual(chipOf("3400", "W", { style, solar_panels: false }), [null, undefined]);
  }
  assert.deepEqual(chipOf("3400", "W", { style: "schema" }), [null, undefined]);
});

test("cielo: la scena segue l'ora, con e senza sun.sun", (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  /* attributi veri di sun.sun: sempre la prossima alba e il prossimo tramonto, quindi spesso di giorni diversi */
  const sun = (rise, set) => ({ "sun.sun": ["x", { next_rising: rise, next_setting: set }] });
  const day = sun("2026-12-28T06:45:00+00:00", "2026-12-27T15:55:00+00:00");
  const night = sun("2026-12-28T06:45:00+00:00", "2026-12-28T15:56:00+00:00");
  const before = sun("2026-12-27T06:45:00+00:00", "2026-12-27T15:55:00+00:00");
  const sky = (utc, over, style) => { t.mock.timers.setTime(Date.parse(`2026-12-27T${utc}:00Z`)); const html = render(L.KronotermBaseCard, { ...BASE_HOME, ...over }, { style }); assert.doesNotMatch(html, /NaN|undefined/); return stageOf(html)["data-sky"]; };
  /* il fuso orario arriva da Home Assistant: si cerca l'ora UTC che nella scheda vale 14:40 e 22:40 */
  t.mock.timers.setTime(Date.parse("2026-12-27T12:00:00Z"));
  const shift = L.toMin(base({}).match(/data-p="clk">([\d:]+)</)[1]) - 720;
  const at = (hhmm) => { const m = L.toMin(hhmm) - shift; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  for (const style of ["mista", "fedele", "schema"]) {
    assert.deepEqual(["07:30", "14:40", "17:30", "22:40"].map((h) => sky(at(h), {}, style)), ["alba", "giorno", "tramonto", "notte"]);
    assert.deepEqual([sky("06:30", before, style), sky("13:40", day, style), sky("15:40", day, style), sky("21:40", night, style), sky("03:00", before, style)], ["alba", "giorno", "tramonto", "notte", "notte"]);
  }
});

test("skyPhase: bordi di alba e tramonto (40 minuti) e tramonto oltre la mezzanotte", () => {
  const at = (hhmm, sun, zone = "Europe/Rome") => L.skyPhase(L.toMin(hhmm), sun, zone);
  assert.deepEqual(["06:49", "06:50", "08:10", "08:11", "16:49", "16:50", "18:10", "18:11"].map((x) => at(x)), ["notte", "alba", "alba", "giorno", "giorno", "tramonto", "tramonto", "notte"]);
  /* tramonto alle 00:10, alba alle 03:00 */
  const north = { attributes: { next_rising: "2026-06-21T03:00:00Z", next_setting: "2026-06-22T00:10:00Z" } };
  assert.deepEqual(["23:20", "23:45", "00:40", "01:30", "02:30", "12:00"].map((x) => at(x, north, "UTC")), ["giorno", "tramonto", "tramonto", "notte", "alba", "giorno"]);
});

test("cielo: sole e nuvole di giorno, stelle e luna solo di notte, quattro cieli diversi", () => {
  const css = cssOf(L.KronotermBaseCard, {});
  assert.match(css, /\.stars\{display:none\}\[data-sky=notte\] \.stars\{display:inline\}/);
  assert.match(css, /\.moon\{display:none;[^}]*\}\[data-sky=notte\] \.moon\{display:inline\}\[data-sky=notte\] \.disc\{display:none\}/);
  assert.match(css, /\.rays,\.clouds\{display:none\}\[data-sky=giorno\] \.rays\{display:inline\}/);
  const skies = ["alba", "giorno", "tramonto", "notte"].map((k) => css.match(new RegExp(`\\.scn\\[data-sky=${k}\\]\\{[^}]*--s1:(#[0-9a-f]{6})`))[1]);
  assert.equal(new Set(skies).size, 4);
});

test("pannelli FV: con prefers-reduced-motion la luce non scorre", () => {
  const css = cssOf(L.KronotermBaseCard, {});
  assert.match(css, /\.pvs\{[^}]*animation:pvs /);
  const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion:reduce)"));
  assert.match(reduced, /^[^\n]*\*\{animation:none!important\}[^\n]*\[data-pv=on\] :is\(\.pvs,\.pvk\)\{display:none\}/);
  /* il cartellino resta */
  assert.doesNotMatch(reduced.split("\n")[0], /\.fv/);
});

test("editor della scheda Base: pannelli FV e sensore di produzione, con campo di testo se manca il selettore", () => {
  const e = editor({ type: "custom:kronoterm-base-card", power_entity: "sensor.x" });
  assert.match(e.html(), /role="switch" data-key="solar_panels" aria-label="Pannelli FV"/);
  e.click(null, "solar_panels");
  assert.equal(e.out[0].type, "config-changed");
  assert.deepEqual(e.last(), { type: "custom:kronoterm-base-card", power_entity: "sensor.x", solar_panels: true });
  e.change("pv_entity", ` ${PV} `);
  assert.equal(e.last().pv_entity, PV);
  e.change("pv_entity", "");
  assert.ok(!("pv_entity" in e.last()));
  e.click(null, "solar_panels");
  assert.ok(!("solar_panels" in e.last()));
  e.change("power_entity", METER);
  assert.equal(e.last().power_entity, METER);
  e.change("power_entity", " ");
  assert.ok(!("power_entity" in e.last()));
});

test("editor della scheda Base: con ha-entity-picker solo sensori di potenza, e ogni scelta emette config-changed", () => {
  const pickers = [];
  global.customElements = { get: (k) => (k === "ha-entity-picker" ? class {} : undefined) };
  global.document = { createElement: (tag) => { assert.equal(tag, "ha-entity-picker"); const p = { on: {}, addEventListener: (type, fn) => { p.on[type] = fn; } }; pickers.push(p); return p; } };
  try {
    const el = () => ({ dataset: {}, style: { setProperty() {} }, setAttribute() {}, querySelector: el, querySelectorAll: () => [], addEventListener() {}, replaceChildren() {} });
    const ed = Object.create(L.KronotermBaseCardEditor.prototype);
    const out = [];
    Object.defineProperty(ed, "shadowRoot", { value: el() });
    ed.dispatchEvent = (x) => out.push(x.detail.config);
    ed.setConfig({ solar_panels: true, pv_entity: PV });
    const hass = {};
    ed.hass = hass;
    const [meter, outdoor, picker] = pickers;
    assert.equal(pickers.length, 3);
    assert.deepEqual(pickers.map((p) => [p.hass === hass, p.includeDomains, p.includeDeviceClasses]), ["power", "temperature", "power"].map((k) => [true, ["sensor"], [k]]));
    assert.deepEqual([meter.value, outdoor.value, picker.value], ["", "", PV]);
    const pick = (value, p = picker) => p.on["value-changed"]({ stopPropagation() {}, detail: { value } });
    pick(PV);
    assert.equal(out.length, 0);
    pick("sensor.altro_potenza");
    assert.deepEqual(out.pop(), { solar_panels: true, pv_entity: "sensor.altro_potenza" });
    pick("");
    assert.deepEqual(out.pop(), { solar_panels: true });
    pick(METER, meter);
    assert.deepEqual(out.pop(), { solar_panels: true, power_entity: METER });
    pick("", meter);
    out.length = 0;
    pick(OUT, outdoor);
    assert.deepEqual(out.pop(), { solar_panels: true, outdoor_temp_entity: OUT });
  } finally { delete global.customElements; delete global.document; }
});

test("unità esterna: fianco ridotto di almeno il 20 %, frontale invariato", () => {
  /* larghezza del fianco sul frontale di 100: era 25 */
  for (const style of ["mista", "schema"]) {
    const [, x] = base({}, { style }).match(/<polygon points="(-[\d.]+),[^"]*" fill="url\(#m-uB\)"/);
    assert.ok(-x > 0 && -x <= 25 * 0.8, `${style} ${x}`);
  }
  /* in assonometria l'unità è all'85 % di 35 (profondità) x 54 (larghezza) x 62 (altezza): scala del frontale 0,54 x 0,85 */
  const html = base({}, { style: "fedele" });
  const k = 0.54 * 0.85;
  const side = html.match(/<polygon points="0,0 ([\d.]+),0 [^"]*" fill="url\(#m-uB\)"/)[1];
  assert.ok(Math.abs(side * k - 35 * 0.85) < 0.1, side);
  const [, kx, ky, kz] = html.match(/<g transform="matrix\(([\d.]+) -([\d.]+) 0 ([\d.]+) [^"]*"><rect width="100" height="115"/).map(Number);
  [[kx, 0.888 * k], [ky, 0.46 * k], [kz, k]].forEach(([v, want]) => assert.ok(Math.abs(v - want) < 0.001, `${v} ${want}`));
  for (const style of ["mista", "schema", "fedele"]) assert.match(base({}, { style }), /<rect width="100" height="115" style="fill:/);
});

test("testata: se una colonna ha la nota, le altre tengono la riga vuota", () => {
  const spans = (stats) => [...L.cardHead({ icon: "", title: "x", stats }).matchAll(/<\/b>(?:<span( aria-hidden="true")?[^>]*>([^<]*)<\/span>)?<\/div>/g)].map((m) => [m[2], !!m[1]]);
  assert.deepEqual(spans([["A", 1, "°C", "nota"], ["B", 2, "Hz"]]), [["nota", false], ["&nbsp;", true]]);
  assert.deepEqual(spans([["A", 1, "°C"], ["B", 2, "Hz"]]), [[undefined, false], [undefined, false]]);
  const html = render(L.KronotermCompressorCard, WITH_HISTORY);
  assert.match(html, /Inverter<\/small><b>[^/]*<u>Hz<\/u><\/b><span aria-hidden="true"/);
});

/* ---------- sensori propri: consumo e produzione ---------- */

const powerOf = (html) => { const m = html.match(/<div style="[^"]*"([^>]*)>(?:<svg (?:(?!<\/svg>).)*<\/svg><p>)?<small>(?:<svg (?:(?!<\/svg>).)*<\/svg>)?Consumo<\/small><b>([^<]+)<u>([^<]+)</); return m && [`${m[2]} ${m[3]}`, m[1].includes('title="da sensore proprio"') && m[1].includes('aria-label="Consumo, da sensore proprio"')]; };
const meterAt = (state, unit, config) => powerOf(base({ [METER]: [state, unit === undefined ? {} : { unit_of_measurement: unit }] }, { power_entity: METER, ...config }));

test("consumo: il sensore proprio sostituisce quello Kronoterm in ogni aspetto, in W o kW", () => {
  assert.deepEqual(powerOf(base({}, {})), ["1,60 kW", false]);
  for (const style of ["mista", "fedele", "schema"]) {
    assert.deepEqual(meterAt("2400", "W", { style }), ["2,40 kW", true], style);
    assert.deepEqual(meterAt("0.45", "kW", { style }), ["450 W", true], style);
  }
  assert.deepEqual(meterAt("0", "W"), ["0 W", true]);
  assert.deepEqual(meterAt("300"), ["300 W", true]);
});

test("consumo: senza un valore valido torna quello Kronoterm, senza N/A", () => {
  for (const v of ["unavailable", "unknown", "", "abc", "12 W"]) assert.deepEqual(meterAt(v, "W"), ["1,60 kW", false], v);
  for (const unit of ["Wh", "kWh", "A"]) assert.deepEqual(meterAt("2400", unit), ["1,60 kW", false], unit);
  for (const power_entity of ["", null, 5, "sensor.non_esiste"]) assert.deepEqual(powerOf(base({}, { power_entity })), ["1,60 kW", false]);
  /* nessun consumo da nessuna parte: il numero non c'è */
  const none = render(L.KronotermBaseCard, { ...without("sensor.current_heating_cooling_power"), [METER]: "unavailable" }, { power_entity: METER });
  assert.equal(powerOf(none), null);
  assert.doesNotMatch(none, /N\/A|NaN|undefined/);
});

test("scheda compressore: stessa logica per power_entity, con ripiego sul sensore della pompa", () => {
  const cons = (state, unit) => render(L.KronotermCompressorCard, { ...BASE_HOME, [METER]: [state, { unit_of_measurement: unit }] }, { power_entity: METER }).match(/Consumo istantaneo<\/h4><div class="v">([^<]+)<small>([^<]+)</).slice(1).join(" ");
  assert.equal(cons("2.4", "kW"), "2,40 kW");
  assert.equal(cons("500", "W"), "500 W");
  assert.equal(cons("unavailable", "W"), "1,60 kW");
});

test("sensori propri: la scelta del browser vince sulla configurazione, e Predefinito torna a Kronoterm", () => {
  const data = store({ [BASE_KEY]: saved({ power: [METER, ""], pv: [PV, ""], solar: [true, false] }) });
  const over = { [METER]: ["500", { unit_of_measurement: "W" }], "sensor.altro": ["700", { unit_of_measurement: "W" }], [PV]: ["2.5", { unit_of_measurement: "kW" }] };
  try {
    assert.deepEqual(powerOf(base(over, {})), ["500 W", true]);
    assert.deepEqual(solarOf(base(over, {})), ["on", "on", "0.4"]);
    assert.deepEqual(powerOf(base(over, { quick_switch: false })), ["1,60 kW", false]);
    assert.deepEqual(solarOf(base(over, { quick_switch: false })), ["off", "off", undefined]);
    assert.deepEqual(powerOf(base(over, { power_entity: METER })), ["500 W", true]);
    data[BASE_KEY] = saved({ power: ["sensor.altro", METER] });
    assert.deepEqual(powerOf(base(over, { power_entity: METER })), ["700 W", true]);
    assert.deepEqual(powerOf(base(over, { power_entity: METER, quick_switch: false })), ["500 W", true]);
    data[BASE_KEY] = saved({ power: ["", METER] });
    assert.deepEqual(powerOf(base(over, { power_entity: METER })), ["1,60 kW", false]);
    /* voce rovinata: vale la configurazione */
    data[BASE_KEY] = saved({ power: ["<b>", METER], pv: [7, ""] });
    assert.deepEqual(powerOf(base(over, { power_entity: METER })), ["500 W", true]);
  } finally { delete global.localStorage; }
});

test("menu dei sensori: quello in uso resta nell'elenco anche se Home Assistant non lo ha", () => {
  const html = L.powerOptions({}, "Nessuno", "sensor.vecchio");
  assert.equal(html, '<option value="">Nessuno</option><option value="sensor.vecchio" selected>sensor.vecchio (non disponibile)</option>');
  assert.equal(L.powerOptions(undefined, "Nessuno", ""), '<option value="" selected>Nessuno</option>');
});

/* ---------- scheda Base: sensore proprio della temperatura esterna ---------- */

/* Temperatura esterna mostrata, e se è segnata come "da sensore proprio". */
const outOf = (html) => {
  assert.doesNotMatch(html, /NaN|undefined|null|N\/A|Infinity/);
  const m = html.match(/<small>(?:<svg [^>]*>(?:(?!<\/svg>).)*<\/svg>)?(?:Esterna|Temp\. esterna)<\/small><b>([^<]+)<u>([^<]+)<\/u>/);
  return [m && `${m[1]} ${m[2]}`, /title="da sensore proprio" role="group" aria-label="Temperatura esterna, da sensore proprio"/.test(html)];
};
const outAt = (state, unit, config) => outOf(base({ [OUT]: [state, unit === undefined ? {} : { unit_of_measurement: unit }] }, { outdoor_temp_entity: OUT, ...config }));

test("temperatura esterna: il sensore proprio prende il posto di quello Kronoterm, in °C o °F", () => {
  for (const style of ["mista", "fedele", "schema"]) {
    assert.deepEqual(outAt("7.4", "°C", { style }), ["7,4 °C", true]);
    assert.deepEqual(outAt("50", "°F", { style }), ["10 °C", true]);
    assert.deepEqual(outAt("unavailable", "°C", { style }), ["5,3 °C", false]);
    assert.deepEqual(outOf(base({}, { style })), ["5,3 °C", false]);
  }
  assert.deepEqual(outAt("14", "°F"), ["-10 °C", true]);
  assert.deepEqual(outAt("0", "°C"), ["0 °C", true]);
  assert.deepEqual(outAt("-3.2"), ["-3,2 °C", true]);
});

test("temperatura esterna: ripiego sul valore Kronoterm con stati, unità o entità non validi", () => {
  for (const v of ["unavailable", "unknown", "", " ", "abc", "Infinity"]) assert.deepEqual(outAt(v, "°C"), ["5,3 °C", false], v);
  for (const unit of ["K", "%", "W"]) assert.deepEqual(outAt("7", unit), ["5,3 °C", false], unit);
  for (const outdoor_temp_entity of ["", null, 5, "sensor.non_esiste"]) assert.deepEqual(outOf(base({}, { outdoor_temp_entity })), ["5,3 °C", false]);
  /* senza neanche il valore Kronoterm il riquadro non c'è */
  assert.deepEqual(outOf(render(L.KronotermBaseCard, { ...without("sensor.temperature_outside"), [OUT]: "unavailable" }, { outdoor_temp_entity: OUT })), [null, false]);
});

test("temperatura esterna: la scelta della tavolozza vince solo se quick_switch non è false", () => {
  const over = { [OUT]: ["7", { unit_of_measurement: "°C" }], "sensor.altro_termometro": ["9", { unit_of_measurement: "°C" }] };
  const data = store({ [BASE_KEY]: saved({ out: [OUT, ""] }) });
  try {
    assert.deepEqual(outOf(base(over, {})), ["7 °C", true]);
    assert.deepEqual(outOf(base(over, { quick_switch: false })), ["5,3 °C", false]);
    const conf = { outdoor_temp_entity: OUT };
    data[BASE_KEY] = saved({ out: ["sensor.altro_termometro", OUT] });
    assert.deepEqual(outOf(base(over, conf)), ["9 °C", true]);
    assert.deepEqual(outOf(base(over, { ...conf, quick_switch: false })), ["7 °C", true]);
    /* "Predefinito Kronoterm" scelto a mano, poi una scelta rovinata */
    data[BASE_KEY] = saved({ out: ["", OUT] });
    assert.deepEqual(outOf(base(over, conf)), ["5,3 °C", false]);
    data[BASE_KEY] = saved({ out: ["<b>", OUT] });
    assert.deepEqual(outOf(base(over, conf)), ["7 °C", true]);
  } finally { delete global.localStorage; }
});

/* ---------- conferma sopra la scheda ---------- */

const CONFIRM_CASES = [
  {
    name: "scorciatoie", Card: "KronotermShortcutsCard", config: {}, id: "switch.heatpump_switch", dataset: { e: "switch.heatpump_switch", confirm: "1" },
    on: { state: "on", attributes: {} }, off: { state: "off", attributes: {} }, title: "Spegnere la pompa di calore?", text: "La pompa si ferma finché non la riaccendi.",
    call: ["switch", "turn_off", { entity_id: "switch.heatpump_switch" }],
  },
  ...[["floor", "loop_1_temperature", "il riscaldamento a pavimento"], ["dhw", "dhw_temperature", "l&#39;acqua calda sanitaria"]].map(([circuit, key, what]) => ({
    name: `comandi ${circuit}`, Card: "KronotermControlCard", config: { circuit }, id: `climate.${key}`, dataset: { act: "mode:off" },
    on: { state: "heat", attributes: { preset_mode: "AUTO", preset_modes: ["OFF", "AUTO", "ON"] } }, off: { state: "heat", attributes: { preset_mode: "OFF", preset_modes: ["OFF", "AUTO", "ON"] } },
    title: `Mettere su OFF ${what}?`, text: "Gli orari non verranno più seguiti finché non torni su AUTO.",
    call: ["climate", "set_preset_mode", { entity_id: `climate.${key}`, preset_mode: "OFF" }],
  })),
];

/* Scheda vera con un DOM finto ridotto a quello che serve al pannello. */
function confirmCard(t, c, start = c.on) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const node = (extra) => {
    const n = { on: {}, style: {}, addEventListener: (k, fn) => { (n.on[k] = n.on[k] || []).push(fn); }, fire: (k, e = {}) => (n.on[k] || []).forEach((fn) => fn({ target: n, preventDefault() {}, stopPropagation() {}, ...e })), focus: () => { root.activeElement = n; }, ...extra };
    return n;
  };
  const root = { layers: [], innerHTML: "", append: (el) => root.layers.push(el) };
  const ha = node({ querySelectorAll: () => [] });
  const trigger = node();
  const asked = [];
  root.querySelector = (sel) => { if (sel === "ha-card") return ha; asked.push(sel); return trigger; };
  const saved = { document: global.document, window: global.window, getComputedStyle: global.getComputedStyle };
  const win = {};
  global.window = { innerHeight: 800, addEventListener: (k, fn) => { win[k] = fn; }, removeEventListener: (k) => { delete win[k]; } };
  global.getComputedStyle = () => ({ getPropertyValue: () => "" });
  global.document = { createElement: () => {
    const parts = { ".askp": node({ offsetHeight: 160 }), ".no": node(), ".yes": node() };
    const el = node({ querySelector: (sel) => parts[sel], getBoundingClientRect: () => ({ top: 0, bottom: 300, height: 300 }), remove: () => root.layers.splice(root.layers.indexOf(el), 1) });
    return el;
  } };
  const card = Object.create(L[c.Card].prototype);
  Object.defineProperty(card, "shadowRoot", { value: root });
  Object.assign(card, { _pending: {}, _sent: {}, _hold: {} });
  t.after(() => { card.disconnectedCallback(); Object.assign(global, saved); });
  const calls = [];
  const update = (st) => {
    card.hass = { states: { [c.id]: { entity_id: c.id, ...st } }, entities: { [c.id]: { platform: "kronoterm", translation_key: c.id.split(".")[1] } }, callService: (...a) => { calls.push(a); } };
  };
  card.setConfig(c.config);
  update(start);
  const press = (dataset = c.dataset) => ha.fire("click", { target: { closest: () => ({ dataset, disabled: false }) } });
  const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
  return { card, root, ha, trigger, asked, calls, win, update, press, flush, arm: () => t.mock.timers.tick(400), dlg: () => root.layers[0], btn: (x) => root.layers[0].querySelector(x) };
}

for (const c of CONFIRM_CASES) {
  test(`conferma ${c.name}: il tocco apre il pannello e non invia niente; ruoli, testi e fuoco su Annulla`, async (t) => {
    const k = confirmCard(t, c);
    k.press(); await k.flush();
    assert.equal(k.root.layers.length, 1);
    assert.deepEqual(k.calls, []);
    const html = k.dlg().innerHTML;
    assert.match(html, /role="alertdialog" aria-modal="true" aria-labelledby="ask-t" aria-describedby="ask-d"/);
    assert.ok(html.includes(`<h3 id="ask-t">${c.title}</h3><p id="ask-d">${c.text}</p>`));
    assert.match(html, /class="no">Annulla<\/button><button type="button" class="yes">Spegni</);
    assert.equal(k.root.activeElement, k.btn(".no"));
    assert.equal(k.ha.inert, true);
  });

  test(`conferma ${c.name}: Annulla, Esc e tocco sul velo chiudono senza inviare e ridanno il fuoco`, async (t) => {
    const k = confirmCard(t, c);
    for (const cancel of [() => k.btn(".no").fire("click"), () => k.dlg().fire("keydown", { key: "Escape" }), () => k.dlg().fire("click")]) {
      k.press(); k.arm(); cancel(); await k.flush();
      assert.equal(k.root.layers.length, 0);
      assert.equal(k.root.activeElement, k.trigger);
      assert.equal(k.ha.inert, false);
      assert.equal(k.ha.style.minHeight, "");
      assert.deepEqual(k.win, {});
    }
    assert.deepEqual(k.calls, []);
    assert.ok(k.asked.every((s) => s === (c.dataset.e ? `button[data-e="${c.id}"]` : 'button[data-act="mode:off"]')));
  });

  test(`conferma ${c.name}: Spegni invia un solo comando, anche con un doppio tocco`, async (t) => {
    const k = confirmCard(t, c);
    k.press();
    const yes = k.btn(".yes");
    yes.fire("click"); k.dlg().fire("click"); await k.flush();
    assert.equal(k.root.layers.length, 1, "il secondo tocco immediato non conferma e non chiude");
    assert.deepEqual(k.calls, []);
    k.arm(); yes.fire("click"); yes.fire("click"); await k.flush();
    assert.deepEqual(k.calls, [c.call]);
    assert.equal(k.root.layers.length, 0);
  });

  test(`conferma ${c.name}: resta aperta quando la scheda si aggiorna, si annulla se è già spento o non disponibile`, async (t) => {
    const k = confirmCard(t, c);
    k.press(); k.arm();
    const el = k.dlg();
    k.btn(".yes").focus();
    k.update(c.on); k.update({ ...c.on }); await k.flush();
    assert.equal(k.dlg(), el);
    assert.equal(k.root.activeElement, k.btn(".yes"));
    k.update(c.off); await k.flush();
    assert.equal(k.root.layers.length, 0);
    k.update(c.on); k.press();
    k.update({ ...c.on, state: "unavailable" }); await k.flush();
    assert.equal(k.root.layers.length, 0);
    k.update(c.on); k.press();
    k.card.setConfig(c.config); await k.flush();
    assert.equal(k.root.layers.length, 0);
    assert.deepEqual(k.calls, []);
  });

  test(`conferma ${c.name}: Tab resta tra i due pulsanti, un solo pannello alla volta`, async (t) => {
    const k = confirmCard(t, c);
    k.press(); k.press(); await k.flush();
    assert.equal(k.root.layers.length, 1);
    for (const want of [".yes", ".no", ".yes"]) {
      k.dlg().fire("keydown", { key: "Tab" });
      assert.equal(k.root.activeElement, k.btn(want));
    }
  });
}

test("conferma: accendere è immediato, senza pannello", (t) => {
  const [sc, floor] = CONFIRM_CASES;
  const a = confirmCard(t, sc, sc.off);
  a.press();
  assert.equal(a.root.layers.length, 0);
  assert.deepEqual(a.calls, [["switch", "turn_on", { entity_id: sc.id }]]);
  t.mock.timers.reset();
  const b = confirmCard(t, floor, floor.off);
  b.press({ act: "mode:auto" }); b.press({ act: "mode:on" }); b.press({ act: "mode:off" });
  assert.equal(b.root.layers.length, 0);
  assert.deepEqual(b.calls.map((x) => x[2].preset_mode), ["AUTO", "ON"]);
});

test("conferma: nessuna finestra del browser nel sorgente, pulsanti da almeno 44 px, dissolvenza solo se ammessa", () => {
  const src = require("node:fs").readFileSync(require.resolve("../custom_components/kronoterm/frontend/kronoterm-schedule-card.js"), "utf8");
  assert.equal((src.match(/window\.confirm/g) || []).length, 0);
  assert.doesNotMatch(src, /(?<![\w.])(confirm|alert|prompt)\(/);
  assert.match(src, /\.askb button\{[^}]*min-height:44px/);
  assert.match(src, /@media \(prefers-reduced-motion:no-preference\)\{\.ask\{animation:askin/);
  assert.equal((src.match(/animation:askin/g) || []).length, 1);
});

test("scorciatoie: il regime su OFF chiede conferma nel pannello, gli altri regimi partono subito", async (t) => {
  const c = CONFIRM_CASES[0];
  const k = confirmCard(t, c);
  const reg = { entity_id: "select.system_regime", state: "heat", attributes: { options: ["heat", "off", "cool"] } };
  const btns = {};
  k.ha.querySelectorAll = (sel) => {
    if (sel !== "button[data-r]") return [];
    return ["heat", "off", "cool"].map((o) => (btns[o] = { dataset: { r: o }, addEventListener: (ev, fn) => { btns[o].fn = fn; } }));
  };
  const calls = [];
  k.card.hass = { states: { [reg.entity_id]: reg }, entities: { [reg.entity_id]: { platform: "kronoterm", translation_key: "system_regime" } }, callService: (...a) => calls.push(a) };
  await k.flush();
  btns.cool.fn(); await k.flush();
  assert.deepEqual(calls, [["select", "select_option", { entity_id: reg.entity_id, option: "cool" }]]);
  btns.off.fn(); await k.flush();
  assert.equal(k.root.layers.length, 1);
  assert.equal(calls.length, 1, "OFF non invia finché non si conferma");
  assert.ok(k.dlg().innerHTML.includes("Mettere il regime su OFF?"));
  k.arm(); k.btn(".yes").fire("click"); await k.flush();
  assert.deepEqual(calls[1], ["select", "select_option", { entity_id: reg.entity_id, option: "off" }]);
  assert.equal(k.root.layers.length, 0);
  /* già su OFF: nessun pannello */
  k.card.hass = { states: { [reg.entity_id]: { ...reg, state: "off" } }, entities: k.card._hass.entities, callService: (...a) => calls.push(a) };
  btns.off.fn(); await k.flush();
  assert.equal(k.root.layers.length, 0);
});

/* ---------- scheda Base: consumi delle ultime 24 ore ---------- */

const CHART_TO = Date.parse("2026-12-27T13:40:00Z"); // 14:40 a Roma
const ROME = "Europe/Rome";
/* Storico finto: [ore fa, stato]. */
const past = (list, to = CHART_TO) => list.map(([h, s]) => ({ s: String(s), lu: (to - h * 3600000) / 1000 }));
/* Una giornata a passi di 5 minuti: 400 W di fondo e i picchi [ora fa, W], larghi 30 minuti. */
const dayOf = (peaks, k = 1, hours = 24) => Array.from({ length: hours * 12 }, (_, i) => hours - i / 12).map((h) => {
  const w = Math.max(400, ...peaks.map(([p, top]) => (Math.abs(h - p) < 0.25 ? top - Math.abs(h - p) * 2000 : 0)));
  return [h, w * k];
});
const THREE = [[7, 2400], [19.84, 1900], [17.17, 1740]];
const useOf = (peaks = THREE, ...more) => L.useData(past(dayOf(peaks, ...more)), 1, CHART_TO);
const STYLES = ["curva", "barre", "striscia"];
const near = (a, b, d, text) => assert.ok(Math.abs(a - b) <= d, `${text || ""} ${a} ~ ${b}`);

test("consumi: gli intervalli di 5 minuti tengono il picco breve, la media è pesata sul tempo", () => {
  /* 20 secondi a 3000 W in mezzo a 300 W */
  const d = L.useData(past([[24, 300], [20, 300], [12, 300], [10 - 60 / 3600, 3000], [10 - 80 / 3600, 300], [5, 300]]), 1, CHART_TO);
  assert.equal(d.slots.length, 288);
  assert.equal(d.max, 3000);
  const i = d.slots.findIndex((s) => s.max === 3000);
  assert.equal(i, 14 * 12);
  near(d.slots[i].mean, 300 + (2700 * 20) / 300, 0.01);
  assert.equal(d.slots[i].at, CHART_TO - 10 * 3600000 + 60000);
  near(d.kwh, 0.3 * 24 + (2.7 * 20) / 3600, 1e-6);
  assert.equal(d.hours, 24);
});

test("consumi: energia per tempi irregolari, i buchi non contano, gli stati non validi si ignorano", () => {
  const d = L.useData(past([[30, 1000], [23, 2000], [22, "unavailable"], [12, 500], [8, "unknown"], [7, ""], [6, 1000], [5.5, "abc"], [5, 1000], [4, -50]]), 1, CHART_TO);
  /* 1 h a 1000 (lo stato di prima dell'inizio), 1 h a 2000, 4 h a 500, 0,5 h e 1 h a 1000, 4 h a 0 */
  near(d.kwh, 1 + 2 + 2 + 0.5 + 1, 1e-9);
  near(d.hours, 11.5, 1e-9);
  near(d.avg, 6500 / 11.5, 1e-6);
  assert.equal(d.slots[36], null);
  assert.equal(d.slots[287].max, 0);
});

test("consumi: W e kW danno lo stesso grafico, la scala segue i valori", () => {
  const w = useOf();
  const kw = L.useData(past(dayOf(THREE, 0.001)), 1000, CHART_TO);
  near(kw.max, w.max, 1e-6);
  for (const style of STYLES) assert.equal(L.useSection(kw, style, 420, ROME).html, L.useSection(w, style, 420, ROME).html);
  assert.match(L.useSection(w, "curva", 420, ROME).html, />kW<\/text>/);
  const small = L.useSection(useOf(THREE, 0.3), "curva", 420, ROME).html;
  assert.match(small, /text-anchor="end">W<\/text>/);
  assert.match(small, /picco 720 W alle 07:40/);
  assert.doesNotMatch(small, /\d kW</);
  assert.deepEqual(L.useTicks(2.4, 4), [1, 2]);
  assert.deepEqual(L.useTicks(720, 4), [200, 400, 600]);
  assert.deepEqual(L.useTicks(0, 4), []);
  for (let max = 0.03; max < 90000; max *= 1.07) for (const most of [4, 2.9]) { const n = L.useTicks(max, most).length; assert.ok(n >= 1 && n <= most, `${max}: ${n}`); }
});

test("consumi: niente dati, meno di 6 valori validi o storico rovinato non danno un grafico", () => {
  for (const bad of [undefined, null, {}, [], [null], past([[5, 1], [4, 1], [3, 1], [2, 1], [1, 1]]), past(Array.from({ length: 20 }, (_, i) => [20 - i, "unavailable"]))]) assert.equal(L.useData(bad, 1, CHART_TO), null);
  assert.ok(L.useData(past([[6, 1], [5, 1], [4, 1], [3, 1], [2, 1], [1, 1]]), 1, CHART_TO));
  /* tutto a zero: nessun picco e nessun valore rotto */
  const zero = L.useData(past(Array.from({ length: 24 }, (_, i) => [24 - i, 0])), 1, CHART_TO);
  assert.deepEqual(L.usePeaks(zero), []);
  for (const style of STYLES) assert.doesNotMatch(L.useSection(zero, style, 420, ROME).html, /NaN|undefined|null|Infinity|picco \d/);
});

test("consumi: i tre picchi più alti, distanti almeno 45 minuti, sopra il 60 % del massimo", () => {
  const at = (list) => L.usePeaks(useOf(list)).map((p) => [Math.round(p.w), Number(((CHART_TO - p.at) / 3600000).toFixed(1))]);
  assert.deepEqual(at(THREE).map((x) => x[1]), [7, 19.8, 17.2]);
  assert.equal(at([...THREE, [12, 1600]]).length, 3);
  assert.deepEqual(at([[7, 2400], [12, 1300]]), [[2400, 7]]); // 54 %
  assert.equal(at([[7, 2400], [7.6, 2300]]).length, 1); // 36 minuti
  assert.equal(at([[7, 2400], [8, 2300]]).length, 2);
  /* un'oscillazione sul fianco non è un picco */
  const side = Array.from({ length: 288 }, (_, i) => [24 - i / 12, 2400 - Math.abs(i - 100) * 8 + (i % 10 === 0 ? 30 : 0)]);
  assert.equal(L.usePeaks(L.useData(past(side), 1, CHART_TO)).length, 1);
});

/* Scritte del disegno con il riquadro stimato: [testo, sinistra, destra, y]. */
const textsOf = (html) => [...html.matchAll(/<text(?: class="([^"]*)")? x="([\d.-]+)" y="([\d.-]+)" text-anchor="(\w+)">([^<]+)</g)].map(([, cls, x, y, anchor, text]) => {
  const w = text.length * (/c-big/.test(cls) ? 13 : 11) * 0.5;
  const left = Number(x) - (anchor === "middle" ? w / 2 : w);
  return [text, left, left + w, Number(y)];
});

test("consumi: le scritte non si sovrappongono e restano nella scheda, anche con picchi ai bordi o vicini", () => {
  const cases = [THREE, [[24, 2400], [0.1, 1900]], [[0.05, 2400], [23.9, 1800]], [[7, 2400], [7.8, 2390], [8.6, 2380]], [[23, 2400], [23.9, 2350], [22.1, 2300]], []];
  for (const list of cases) for (const style of STYLES) for (const W of [300, 320, 420, 520]) {
    const texts = textsOf(L.useSection(useOf(list), style, W, ROME).html);
    assert.ok(texts.length > 4);
    texts.forEach(([text, l, r, y], i) => {
      assert.ok(l >= 0 && r <= W, `${style} ${W}: "${text}" ${l}-${r}`);
      for (const [other, l2, r2, y2] of texts.slice(i + 1)) assert.ok(r <= l2 || r2 <= l || Math.abs(y - y2) >= 9, `${style} ${W}: "${text}" e "${other}"`);
    });
  }
  const taken = [[0, 0, 100, 20]];
  assert.equal(L.placeLabel("07:40", 11, taken, [[50, 15]], [0, 200]), null);
  assert.deepEqual(L.placeLabel("07:40", 11, taken, [[50, 15], [150, 15]], [0, 200]), { x: 150, y: 15 });
  assert.equal(taken.length, 2);
});

test("consumi: ogni stile ha i suoi elementi, con ore locali ogni 6 e il segno ora", () => {
  const html = Object.fromEntries(STYLES.map((s) => [s, L.useSection(useOf(), s, 420, ROME).html]));
  for (const s of STYLES) {
    assert.match(html[s], new RegExp(`data-chart-style="${s}"`));
    assert.deepEqual([...html[s].matchAll(/<text class="c-h[^>]*>([^<]+)</g)].map((m) => m[1]), ["18:00", "00:00", "06:00", "12:00", "ora"]);
    assert.doesNotMatch(html[s], /NaN|undefined|null|N\/A|Infinity|dati parziali/);
    const ids = new Set([...html[s].matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const [, id] of html[s].matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.has(id), id);
    /* la scala della potenza c'è in tutti e tre */
    assert.match(html[s], /text-anchor="end">2<\/text>.*text-anchor="end">kW<\/text>/);
  }
  assert.match(html.curva, /class="c-big"[^>]*>picco 2,4 kW alle 07:40</);
  assert.equal(count(html.curva, 'class="c-dot"'), 2);
  assert.match(html.curva, /media <strong>[\d,]+ (kW|W)<\/strong> · stima <strong>\d+ kWh<\/strong>/);
  assert.equal(count(html.barre, 'class="c-b"'), 96);
  assert.match(html.barre, /class="c-avg".*media [\d,]+ kW/);
  assert.match(html.barre, /basso.*medio.*picco, oltre il 70% del massimo/);
  /* rosse solo le barre sopra il 70 % del massimo */
  const red = L.useSection(useOf(), "barre", 420, ROME).view.bins.filter((b) => b.w > 0.7 * 2400).length;
  assert.equal(count(html.barre, 'fill="#ff5a4a"'), red);
  assert.equal(count(html.striscia, 'class="c-q"'), 96);
  assert.equal(count(html.striscia, 'class="c-n"'), 3);
  assert.match(html.striscia, /<b>\d+<u>kWh<\/u><\/b><small>stima 24 ore<\/small>/);
  assert.deepEqual([...html.striscia.matchAll(/<\/i>(\d\d:\d\d)<\/small><b>([\d,]+)<u>kW/g)].map((m) => [m[1], m[2]]), [["07:40", "2,4"], ["18:50", "1,9"], ["21:30", "1,7"]]);
  /* bollini vicini: si allargano */
  const x = [...L.useSection(useOf([[7, 2400], [7.8, 2390], [8.6, 2380]]), "striscia", 320, ROME).html.matchAll(/class="c-n" cx="([\d.]+)"/g)].map((m) => Number(m[1]));
  assert.equal(x.length, 3);
  for (let i = 1; i < 3; i++) assert.ok(x[i] - x[i - 1] >= 18.9);
});

test("consumi: dati parziali sotto 20 ore, e un buco interrompe la curva", () => {
  const short = useOf([[7, 2400]], 1, 9);
  for (const style of STYLES) assert.match(L.useSection(short, style, 420, ROME).html, /<div class="c-par">dati parziali: 9 ore su 24<\/div>/);
  assert.match(L.useSection(short, "striscia", 420, ROME).html, /stima 9 ore/);
  assert.doesNotMatch(L.useSection(useOf([], 1, 21), "curva", 420, ROME).html, /dati parziali/);
  const hole = L.useData(past(dayOf(THREE).map(([h, w]) => [h, h > 10 && h < 12 ? "unavailable" : w])), 1, CHART_TO);
  assert.equal(count(L.useSection(hole, "curva", 420, ROME).html, 'class="c-ln"'), 2);
});

test("consumi: etichetta con i picchi e testo equivalente per il lettore di schermo", () => {
  const html = L.useSection(useOf(), "curva", 420, ROME).html;
  assert.match(html, /tabindex="0" role="img" aria-label="Grafico dei consumi delle ultime 24 ore: picco 2,4 kW alle 07:40, poi 1,9 kW alle 18:50 e 1,7 kW alle 21:30\. Con le frecce si leggono i valori\."><svg [^>]*aria-hidden="true"/);
  assert.match(html, /<p class="sr">Media [\d,]+ k?W, energia stimata \d+ kWh\. Media ogni 6 ore: dalle 14:40 [\d,]+ k?W, dalle 20:40 .*, dalle 02:40 .*, dalle 08:40 .*\.<\/p>/);
  assert.match(html, /role="status"/);
});

test("consumi: posizione del cursore dalla coordinata", () => {
  const { view } = L.useSection(useOf(), "curva", 420, ROME);
  assert.deepEqual([view.x0, view.x1, view.bins.length], [36, 404, 288]);
  assert.equal(L.useSlotAt(-50, view), 0);
  assert.equal(L.useSlotAt(36, view), 0);
  assert.equal(L.useSlotAt(220, view), 144);
  assert.equal(L.useSlotAt(404, view), 287);
  assert.equal(L.useSlotAt(9999, view), 287);
  assert.deepEqual([view.bins[view.start].hm, Math.round(view.bins[view.start].w)], ["07:40", 2400]);
  assert.equal(L.useSection(useOf(), "barre", 420, ROME).view.bins.length, 96);
});

/* Scheda viva: conta le letture dello storico, l'orologio è finto. */
function chartCard(t, config, over, history) {
  t.mock.timers.enable({ apis: ["Date"], now: CHART_TO });
  const calls = [];
  let kept = null; // dati dell'utente sul server
  const card = Object.create(page().KronotermBaseCard.prototype);
  const hass = (changes) => {
    const h = { states: {}, entities: {}, config: { time_zone: ROME }, callWS: (m) => { if (m.type.startsWith("frontend/")) { if ("value" in m) kept = m.value; return Promise.resolve({ value: kept }); } calls.push(m); return history(m.entity_ids[0]); } };
    for (const [id, v] of Object.entries({ ...BASE_HOME, ...over, ...changes })) {
      const [state, attributes] = Array.isArray(v) ? v : [v, {}];
      h.states[id] = { entity_id: id, state, attributes };
      h.entities[id] = { platform: "kronoterm", translation_key: id.split(".")[1] };
    }
    return h;
  };
  const part = { innerHTML: "", setAttribute() {}, querySelector: () => part };
  Object.assign(card, { _config: config, _card: { innerHTML: "", firstElementChild: part, querySelector: () => null } });
  Object.defineProperty(card, "shadowRoot", { value: { activeElement: null } });
  const settle = () => new Promise((r) => setImmediate(r));
  return { card, calls, settle, update: (changes) => { card.hass = hass(changes); }, chart: () => card._shown.parts.chart };
}
const POWER = "sensor.current_heating_cooling_power";
const serve = (id) => Promise.resolve({ [id]: past(dayOf(THREE), Date.now()) });

test("consumi: una lettura sola per 24 ore, non a ogni aggiornamento, poi ogni 5 minuti", async (t) => {
  const c = chartCard(t, {}, {}, serve);
  c.update();
  assert.equal(c.chart(), "");
  assert.deepEqual(c.calls, [{ type: "history/history_during_period", start_time: "2026-12-26T13:40:00.000Z", entity_ids: [POWER], minimal_response: true, no_attributes: true }]);
  await c.settle();
  const first = c.chart();
  assert.match(first, /data-chart-style="curva"/);
  for (let i = 0; i < 20; i++) c.update({ [POWER]: [String(1500 + i), { unit_of_measurement: "W" }] });
  await c.settle();
  assert.equal(c.calls.length, 1);
  assert.equal(c.chart(), first);
  t.mock.timers.setTime(CHART_TO + 299000);
  c.update();
  assert.equal(c.calls.length, 1);
  t.mock.timers.setTime(CHART_TO + 301000);
  c.update();
  c.update();
  assert.equal(c.calls.length, 2);
  await c.settle();
  assert.match(c.chart(), /data-chart-style="curva"/);
});

test("consumi: con un altro sensore si rilegge, tornando al primo si usa quello già letto", async (t) => {
  store({});
  try {
    const c = chartCard(t, {}, { [METER]: ["1.2", { unit_of_measurement: "kW" }] }, serve);
    c.update();
    await c.settle();
    c.card._choose({ power: METER });
    assert.deepEqual(c.calls.map((m) => m.entity_ids[0]), [POWER, METER]);
    await c.settle();
    assert.match(c.chart(), /class="cs/);
    c.card._choose({ power: "" });
    c.card._choose({ chartStyle: "barre" });
    assert.match(c.chart(), /data-chart-style="barre"/);
    assert.equal(c.calls.length, 2);
    c.card._choose({ chart: false });
    assert.equal(c.chart(), "");
  } finally { delete global.localStorage; }
});

test("consumi: senza storico, con errori, unità sconosciute o opzione spenta la sezione non c'è", async (t) => {
  const c = chartCard(t, { consumption_chart: false }, {}, serve);
  c.update();
  assert.equal(c.calls.length, 0);
  assert.equal(c.chart(), "");
  t.mock.timers.reset();
  for (const history of [() => Promise.resolve({}), () => Promise.resolve(null), (id) => Promise.resolve({ [id]: past([[3, 1], [2, 1]]) })]) {
    const x = chartCard(t, {}, {}, history);
    x.update();
    await x.settle();
    assert.equal(x.chart(), "");
    t.mock.timers.reset();
  }
  const energy = chartCard(t, {}, { [POWER]: ["12", { unit_of_measurement: "kWh" }] }, serve);
  energy.update();
  assert.equal(energy.calls.length, 0);
  t.mock.timers.reset();
  /* errore: si riprova dopo un minuto; il grafico già letto resta, ma non oltre mezz'ora */
  let ok = true;
  const e = chartCard(t, {}, {}, (id) => (ok ? serve(id) : Promise.reject(new Error("no"))));
  e.update();
  await e.settle();
  ok = false;
  t.mock.timers.setTime(CHART_TO + 301000);
  e.update();
  await e.settle();
  assert.equal(e.calls.length, 2);
  assert.notEqual(e.chart(), "");
  e.update();
  assert.equal(e.calls.length, 2);
  t.mock.timers.setTime(CHART_TO + 362000);
  e.update();
  assert.equal(e.calls.length, 3);
  await e.settle();
  t.mock.timers.setTime(CHART_TO + 1801000);
  e.update();
  assert.equal(e.chart(), "");
});

test("consumi: configurazione, predefiniti e valori non validi", () => {
  assert.deepEqual([loaded({})._look().chart, loaded({})._look().chartStyle], [true, "curva"]);
  assert.deepEqual([loaded({ consumption_chart: false })._look().chart, loaded({ chart_style: "striscia" })._look().chartStyle], [false, "striscia"]);
  for (const style of STYLES) assert.ok(cssOf(L.KronotermBaseCard, { chart_style: style }));
  assert.throws(() => cssOf(L.KronotermBaseCard, { chart_style: "torta" }), /curva, barre oppure striscia/);
  assert.equal(loaded({}).getCardSize(), 16);
  assert.equal(loaded({ consumption_chart: false }).getCardSize(), 12);
});

test("consumi: la tavolozza salva grafico e stile senza perdere le altre scelte", () => {
  const data = store({ [BASE_KEY]: saved({ look: ["schema", "mista"], power: [METER, ""] }) });
  try {
    const card = loaded({});
    card._pick({ target: { closest: (sel) => (sel === "[role=radio]" ? { dataset: { chart: "striscia" } } : null) } });
    card._pick({ target: { closest: (sel) => (sel === ".tg" ? { dataset: { key: "consumption_chart" } } : null) } });
    assert.deepEqual(JSON.parse(data[BASE_KEY]), JSON.parse(saved({ look: ["schema", "mista"], power: [METER, ""], chartStyle: ["striscia", "curva"], chart: [false, true] })));
    const { look, power, solar, chart, chartStyle } = loaded({})._look();
    assert.deepEqual([look, power, solar, chart, chartStyle], ["schema", METER, false, false, "striscia"]);
    /* la configurazione vince solo per l'opzione cambiata */
    assert.deepEqual([loaded({ chart_style: "barre" })._look().chartStyle, loaded({ chart_style: "barre" })._look().chart, loaded({ chart_style: "barre" })._look().look], ["barre", false, "schema"]);
    assert.deepEqual([loaded({ quick_switch: false })._look().chartStyle, loaded({ quick_switch: false })._look().chart], ["curva", true]);
    data[BASE_KEY] = saved({ chart: ["no", true], chartStyle: ["torta", "curva"], look: ["fedele", "mista"] });
    assert.deepEqual([loaded({})._look().chart, loaded({})._look().chartStyle, loaded({})._look().look], [true, "curva", "fedele"]);
  } finally { delete global.localStorage; }
});

test("editor della scheda Base: grafico dei consumi e stile, le chiavi uguali al predefinito spariscono", () => {
  const e = editor({ type: "x", power_entity: METER });
  assert.match(e.html(), /data-key="consumption_chart" role="switch"/);
  assert.deepEqual([...e.html().matchAll(/role="radio" data-chart="(\w+)"/g)].map((m) => m[1]), STYLES);
  e.click(null, "consumption_chart");
  assert.deepEqual(e.last(), { type: "x", power_entity: METER, consumption_chart: false });
  e.click(null, "consumption_chart");
  assert.deepEqual(e.last(), { type: "x", power_entity: METER });
  e.click({ chart: "barre" });
  assert.deepEqual(e.last(), { type: "x", power_entity: METER, chart_style: "barre" });
  e.click({ chart: "curva" });
  assert.deepEqual(e.last(), { type: "x", power_entity: METER });
});

test("consumi: l'animazione d'ingresso si ferma con prefers-reduced-motion e il grafico si usa da tastiera", () => {
  const css = cssOf(L.KronotermBaseCard, {});
  assert.match(css, /\.c-draw \.c-g svg\{animation:csin/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\*\{animation:none!important\}/);
  assert.match(css, /\.c-g:focus-visible\{outline:2px/);
  const card = loaded({});
  const moves = [];
  card._view = L.useSection(useOf(), "curva", 420, ROME).view;
  card._point = function (i) { this._slot = i; moves.push(i); };
  const press = (key) => card._cursor({ type: "keydown", key, preventDefault() {}, target: { closest: () => ({}) } });
  ["ArrowLeft", "ArrowRight", "ArrowLeft", "PageUp", "End", "ArrowRight", "Home", "ArrowLeft", "Escape", "Tab"].forEach(press);
  const p = card._view.start;
  assert.deepEqual(moves, [p, p + 1, p, p + 12, 287, 287, 0, 0, null]);
});

const EVENING = [
  { start: "08:00", end: "18:00", mode: "normal" },
  { start: "18:00", end: "19:00", mode: "eco" },
  { start: "19:00", end: "21:00", mode: "comfort" },
];

test("scheda orari: fasce attaccate con livelli diversi tengono ognuna il suo colore", () => {
  for (const circuit of ["dhw", "floor"]) {
    const card = Object.create(L.KronotermScheduleCard.prototype);
    const states = { "sensor.x": { state: "eco", attributes: { schedule: { monday: EVENING } } } };
    Object.assign(card, { _hass: { states, entities: {} }, _config: { circuit, entity: "sensor.x" }, _card: { innerHTML: "" } });
    card._renderMain();
    const monday = card._card.innerHTML.split('<div class="track">')[1].split('<div class="wrow')[0];
    assert.deepEqual([...monday.matchAll(/title="([^"]+)" style="width:[\d.]+%;background:(#\w+)"/g)].map((m) => [m[1], m[2]]), [
      ["Spento 00:00–08:00", "#d1d5db"],
      ["Normal 08:00–18:00", "#2563eb"],
      ["Eco 18:00–19:00", "#15803d"],
      ["Comfort 19:00–21:00", "#b45309"],
      ["Spento 21:00–24:00", "#d1d5db"],
    ]);
  }
});

/* Finestra di modifica senza browser: conta i ridisegni e tiene i gestori registrati sugli elementi. */
function scheduleEditor(circuit, slots) {
  const found = {};
  const node = (dataset = {}) => ({ dataset, on: {}, focus() {}, addEventListener(type, fn) { this.on[type] = fn; } });
  const root = {
    draws: 0,
    set innerHTML(html) {
      this.html = html;
      this.draws++;
      for (const k of Object.keys(found)) delete found[k];
      found["input[type=time]"] = [...html.matchAll(/<input type="time"[^>]*data-i="(\d)" data-f="(\w+)"/g)].map((m) => node({ i: m[1], f: m[2] }));
      found["[data-m]"] = [...html.matchAll(/<button data-i="(\d)" data-m="(\w+)"/g)].map((m) => node({ i: m[1], m: m[2] }));
    },
    querySelectorAll(sel) { return found[sel] || []; },
    querySelector(sel) { return (found[sel] = found[sel] || node()); },
  };
  const card = Object.create(L.KronotermScheduleCard.prototype);
  const calls = [];
  Object.assign(card, {
    _config: { circuit }, _dlgRoot: root, _focused: true,
    _hass: { states: {}, entities: {}, callService: async (...a) => { calls.push(a); } },
    _d: { days: new Set(["monday"]), slots: slots.map((s) => ({ ...s })), error: "", saving: false },
  });
  card._renderDialog();
  return {
    card, root, calls,
    time(i, f, value) {
      const inp = found["input[type=time]"].find((n) => n.dataset.i === String(i) && n.dataset.f === f);
      inp.value = value;
      inp.on.change();
    },
    level(i, m) { found["[data-m]"].find((n) => n.dataset.i === String(i) && n.dataset.m === m).on.click(); },
  };
}

test("editor orari: cambiare un'ora non ridisegna la finestra e aggiorna errore, anteprima e Salva", () => {
  const ed = scheduleEditor("dhw", [{ start: "12:00", end: "18:00", mode: "comfort" }, { start: "20:00", end: "23:00", mode: "normal" }]);
  const draws = ed.root.draws;
  const [err, prev, save] = [".err", ".prev", "[data-save]"].map((s) => ed.root.querySelector(s));
  ed.time(1, "start", "01:00"); // valore intermedio mentre si scrive 18
  assert.match(err.textContent, /sovrapporsi/);
  assert.strictEqual(prev.hidden, true);
  assert.strictEqual(save.disabled, true);
  ed.time(1, "start", "18:00");
  ed.time(1, "end", "19:00");
  assert.strictEqual(err.textContent, "");
  assert.strictEqual(prev.hidden, false);
  assert.match(prev.innerHTML, /Comfort 12:00–18:00 · Normal 18:00–19:00/);
  assert.strictEqual(save.disabled, false);
  assert.strictEqual(ed.root.draws, draws, "il ridisegno toglie il fuoco al campo e perde il tocco sul livello");
});

test("editor orari: Normal 08-18, Eco 18-19 e Comfort 19-21 arrivano al servizio con il loro livello", async () => {
  for (const circuit of ["dhw", "floor"]) {
    const ed = scheduleEditor(circuit, EVENING.map((s) => ({ ...s, mode: "normal" })));
    ed.time(1, "end", "19:00");
    ed.level(1, "eco");
    ed.level(2, "comfort");
    await ed.card._save();
    assert.deepEqual(ed.calls, [["kronoterm", "set_schedule", { circuit, days: ["monday"], slots: EVENING }]]);
  }
});
