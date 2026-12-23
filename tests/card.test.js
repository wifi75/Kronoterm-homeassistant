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
