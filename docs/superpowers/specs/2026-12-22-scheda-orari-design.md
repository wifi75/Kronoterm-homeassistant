# Scheda grafica degli orari: design (approvato dall'utente sulla bozza grafica)

## Perché
Le schede YAML (markdown + script) erano poco leggibili: mancavano la legenda
delle modalità, lo stato reale della pompa e una modifica chiara. L'utente ha
approvato la bozza grafica (due schede con badge "Adesso", riquadro "Cosa sta
facendo la pompa", legenda Comfort/Normal/Eco/Spento, barra 24 ore per giorno,
pulsante "Modifica orari" che apre una finestra guidata).

## Approcci considerati
1. Scheda con card di terze parti (button-card, card-mod): richiede HACS frontend, fragile.
2. **Scheda personalizzata fornita dall'integrazione (scelta)**: un file JS servito
   dall'integrazione e registrato da sola; l'utente incolla 3 righe di YAML.
3. Markdown + script (stato precedente): non può avere barre e legenda colorate.

## Decisioni
- Il file `frontend/kronoterm-schedule-card.js` è servito su `/kronoterm_static/` e caricato
  su ogni dashboard con `frontend.add_extra_js_url` (nessuna risorsa da aggiungere a mano).
  Il manifest aggiunge le dipendenze `http` e `frontend`.
- Configurazione: `type: custom:kronoterm-schedule-card`, `circuit: floor|dhw`,
  `entity` (sensore orario), opzionali `title`, `status_entity`.
- Stato pompa: sensore "Funzione Operativa" (`working_function`) trovato da solo
  (piattaforma kronoterm + translation_key); se manca, il riquadro non appare.
  Il testo è quello già tradotto da Home Assistant.
- Modifica (opzione A, scelta per default perché l'utente non ha scelto): finestra
  guidata nella scheda: 1 giorni, 2-3 fasce (dalle/alle/livello), anteprima, "Salva".
  Chiama `kronoterm.set_schedule`; nessuno script da creare. Fino a 3 fasce per giorno
  (il servizio rifiuta oltre il limite di 6 cambi).
- Colori con contrasto >= 4,5:1: Comfort #b45309, Normal #2563eb, Eco #15803d, Spento #4b5563.
- La logica pura (segmenti della barra, validazione fasce, anteprima) è testata con
  `node --test tests/`; il resto (DOM) si verifica a occhio in Home Assistant.

## Fuori scopo
Altri circuiti, Modbus, modifica per singolo punto orario.
