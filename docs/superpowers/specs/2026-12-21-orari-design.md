# Gestione degli orari (Cloud) – progetto

Data: 2026-12-21 · Stato: **approvato dall'utente** (disegno confermato in chat)

## Intento

Poter vedere e modificare da Home Assistant i programmi settimanali che il portale Kronoterm Cloud mostra nella pagina **Orari**, per usarli da dashboard e automazioni senza aprire il portale.

## Obiettivi

- Solo **Riscaldamento a pavimento** (circuito 1) e **Acqua calda sanitaria** (circuito 5).
- Solo modalità **Cloud**.
- Lettura della settimana intera e modifica di uno o più giorni.

## Non-obiettivi

- Ricircolo acqua sanitaria, modalità pompa di calore, altri circuiti.
- Modbus (non ha registri per le fasce orarie).
- Entità Calendario e scheda Lovelace personalizzata in JavaScript (il disegno grafico del portale).
- Anti-obiettivo: nessuna scrittura che possa lasciare un giorno a metà o con fasce non valide.

## Protocollo del portale (ricavato dal browser dell'utente)

Endpoint `jsoncgi.php`, richieste POST con parametri in query e dati in form.

| Operazione | Query | Dati form |
|---|---|---|
| Leggere un giorno | `TopPage=2&Subpage=N&Action=1` | `day=0..6` (0 = lunedì) |
| Salvare un giorno | `TopPage=2&Subpage=N&Action=2` | `ScheduleData`, `Circle`, `Day` |

- `N`: 3 = pavimento, 7 = acqua calda. `Circle = N − 2` (1 e 5).
- Risposta di lettura: `ScheduleData` = punti di cambio `{id, day, hour, minute, status}`, più `LastSetIntervalMode` (livello a inizio giorno) e `current_day`.
- Livelli: 0 OFF, 1 Normal, 2 Eco, 3 Comfort. Passo di 15 minuti.
- `ScheduleData` in scrittura è testo JSON: `{"schedule_intervals":[{"id":0,"hour":5,"minutes":30,"mode":1}, …]}`. `minutes` è `'00'`, 15, 30 o 45. Il punto delle 00:00 va aggiunto solo se il livello iniziale differisce da `LastSetIntervalMode`.
- Il portale salva sempre **l'intero giorno** e ha un massimo di cambi al giorno (`SCHEDULE_CHANGES_LIMIT`, valore da ricavare).
- `tableName` nella risposta è inaffidabile (dice "Circuito riscaldamento" anche per l'acqua calda): usare `id`.

## Approcci considerati

- **A. Sensori + servizio (scelto):** semplice, stabile, usabile nelle automazioni. Nessun editor grafico.
- B. Entità Calendario: bella da vedere, scomoda per modificare e non esprime i livelli.
- C. Scheda Lovelace personalizzata: secondo progetto in JavaScript, rimandato.

## Disegno

- **Sensori**, uno per circuito: stato = fascia attuale (Comfort / Normal / Eco / OFF); attributi = settimana intera con le fasce `{da, a, livello}`.
- **Servizio `kronoterm.set_schedule`:** circuito, giorni, elenco di fasce (`da`, `a`, `livello`). Sostituisce l'intero giorno. Validazione: multipli di 15 minuti, senza sovrapposizioni, entro il limite dei cambi. Prima legge il giorno per ottenere `LastSetIntervalMode`; dopo il salvataggio rilegge e verifica.
- **Schede nel README (richieste dall'utente il 2026-12-21):** una scheda Lovelace in YAML per **ciascun circuito** (pavimento e acqua calda), pronta da copiare, curata e chiara. Solo componenti standard di Home Assistant: una scheda Markdown con la settimana letta dall'attributo `schedule` del sensore, la fascia attuale, e un pulsante che apre uno script con campi (giorni, fasce, livelli) che chiama `kronoterm.set_schedule`. Ogni scheda ha l'esempio dello script e le istruzioni per sostituire gli `entity_id`.
- **Frequenza di lettura:** all'avvio, circa ogni 30 minuti e dopo ogni scrittura (14 richieste per lettura completa), non a ogni aggiornamento.
- **Integrazione con il codice esistente:** usare il coordinatore Cloud e `_request_with_retries`; i nuovi endpoint vanno in `const.py`. Entità non create in modalità Modbus.
- **Test:** funzioni pure di conversione (punti di cambio ↔ fasce) con i dati reali catturati come esempi. La prima scrittura reale si fa con l'utente su un solo giorno, poi si ripristina.

## Lasciato al realizzatore

- Valore di `SCHEDULE_CHANGES_LIMIT` e come ricavarlo prima di scrivere.
- Nomi esatti di entità, servizio e traduzioni (italiano e inglese, come il resto dell'integrazione).
- Gestione di errori di rete e sessione scaduta, in linea con le altre scritture.

## Scelte mie, da verificare

- Un solo sensore per circuito invece di uno per giorno.
- Rilettura di verifica dopo ogni scrittura.
- Intervallo di lettura di circa 30 minuti.
