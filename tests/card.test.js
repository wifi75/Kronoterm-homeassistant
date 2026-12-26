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
  assert.match(L.systemStatus("dhw").text, /acqua calda sanitaria/);
  assert.equal(L.systemStatus("heating").circuit, "floor");
  assert.equal(L.systemStatus("standby").active, false);
  assert.match(L.systemStatus("sconosciuto").text, /attesa/);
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
    assert.deepEqual([st.known, st.on, st.text], [false, false, "Pompa in funzione riscaldamento"]);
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

test("scheda compressore con main negata: stato e frequenza noti, i campi mancanti restano N/A", () => {
  const html = render(L.KronotermCompressorCard, COMPRESSOR_DENIED);
  assert.match(html, /class="led on"/);
  assert.match(html, /Compressore in funzione<small>riscaldamento/);
  assert.doesNotMatch(html, /stato non disponibile/);
  assert.match(html, /Freq\. inverter<b>100 Hz/);
  assert.match(html, /2,39<small>kW/);
  for (const name of ["Carico compressore", "Consumo istantaneo", "Potenza resa", "COP istantaneo"]) assert.ok(html.includes(name));
  assert.equal(count(html, "N/A"), 3); // carico, potenza resa, COP
});

test("scheda compressore: la frequenza senza valore non compare", () => {
  for (const state of ["unavailable", "unknown"]) {
    const html = render(L.KronotermCompressorCard, { ...COMPRESSOR_DENIED, "sensor.inverter_frequency": state });
    assert.doesNotMatch(html, /inverter/);
  }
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
  assert.match(html, /class="led on"/);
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
  assert.match(html, /38,6 °C/);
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
const quarters = (...parts) => parts.flatMap(([n, v]) => Array(n).fill(v));
const FREQUENCY = {
  days: [
    { date: "2026-12-23", hz: null, cycles: null, hours_low: null, hours_medium: null, hours_high: null },
    { date: "2026-12-24", hz: quarters([96, 0]), cycles: 0, hours_low: 0, hours_medium: 0, hours_high: 0 },
    { date: "2026-12-25", hz: quarters([24, 60], [2, null], [70, 0]), cycles: 1, hours_low: 0, hours_medium: 6, hours_high: 0 },
    { date: "2026-12-26", hz: quarters([4, 40], [4, 70], [4, 100]), cycles: 2, hours_low: 1, hours_medium: 1, hours_high: 1.25 },
  ],
};
const HZ = { state: "100", attributes: FREQUENCY };
const DF = { state: "x", attributes: DEFROSTS };

test("hzBand: soglie comprese nella fascia più bassa, sotto 1 Hz è fermo", () => {
  assert.deepEqual([0, 0.9, 1, 40, 40.1, 70, 70.1, 120].map(L.hzBand), [null, null, "low", "low", "medium", "medium", "high", "high"]);
  for (const v of [null, undefined, NaN, "50"]) assert.equal(L.hzBand(v), null);
});

test("frequencyPaths: gradini di 15 minuti alla loro ora, buchi separati dal compressore fermo", () => {
  const p = L.frequencyPaths([40, 0, null, 70, 150], 100);
  assert.equal(p.low, "M0 100V60h15V100z");
  assert.equal(p.gap, "M30 0h15V100h-15z");
  assert.equal(p.medium, "M45 100V30h15V100z");
  assert.equal(p.high, "M60 100V0h15V100z"); // non esce dal riquadro
  assert.deepEqual(L.frequencyPaths(null, 100), { low: "", medium: "", high: "", gap: "" });
  assert.equal(count(L.frequencyPaths(Array(200).fill(50), 100).medium, "M"), 96);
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
  assert.equal(count(html, "N/A"), 2); // potenza resa e COP
  assert.match(html, /Freq\. inverter<b>95 Hz/);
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
  assert.equal(count(html, "N/A"), 4);
  assert.match(html, /<h4>Sbrinamenti/);
  assert.doesNotMatch(html, /Frequenza inverter|Ore per frequenza/);
  assert.doesNotMatch(render(L.KronotermCompressorCard, COMPRESSOR_DENIED), /Cicli|stima|Ore per frequenza/);
});

test("scheda compressore: gli avvisi compaiono solo quando sono accesi", () => {
  const html = render(L.KronotermCompressorCard, { ...WITH_HISTORY, "binary_sensor.compressor_high_load_alert": "on", "binary_sensor.compressor_short_cycles_alert": "off" });
  assert.match(html, /Carico alto da almeno 3 ore/);
  assert.doesNotMatch(html, /Troppi cicli/);
});
