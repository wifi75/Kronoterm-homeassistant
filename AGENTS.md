# Istruzioni di progetto

## Scopo

Integrazione per Home Assistant che collega le pompe di calore Kronoterm: Cloud API, Modbus TCP e Modbus RTU. Include sei schede per la dashboard (Base, orari, comandi circuito, controllo del sistema, compressore, scorciatoie). Fork mantenuto di Favio25/Kronoterm-homeassistant; remote `origin` = fork, remote `upstream` = originale.

## Struttura

- `custom_components/kronoterm/`: integrazione (Python).
  - `coordinator.py`, `regs.py`, `cloud_data.py`, `trend_cache.py`: lettura dal cloud, registri sintetici, storico dei trend (frequenza inverter, sbrinamenti).
  - `modbus_*.py`, `register_map.py`, `config_flow*.py`: percorso Modbus.
  - `frontend/kronoterm-schedule-card.js`: **tutte** le schede in un solo file JavaScript (disegni in SVG, animazioni in CSS).
  - `manifest.json`: versione dell'integrazione.
- `tests/`: test Python (pytest) e test delle schede (`card.test.js`, Node).
- `docs/cards/README.{en,it,de,sl}.md`: guida alle schede in quattro lingue; `docs/images/`: screenshot.
- `README.md` (inglese) e `README.it.md` (italiano): pagina principale; devono restare allineati.
- `blueprints/`: automazioni pronte da importare.
- `hacs.json`: `zip_release: true`, la release deve avere l'asset `kronoterm.zip`.

## Comandi

```
ruff check custom_components tests
pytest tests -q
node --test tests/card.test.js
```

Serve un ambiente con `homeassistant`, `pytest` e `ruff` installati.

## Regole del progetto

- `CARD_VERSION` nel file JS deve essere uguale alla versione in `manifest.json` (lo verifica un test).
- Nessun dato inventato: un elemento senza sensore non si mostra, niente "N/A" inutili.
- Nel codice, nei test e negli screenshot nessun nome di entità, indirizzo, credenziale o dato personale dell'impianto di chi sviluppa. Gli screenshot si generano dal codice con dati finti.
- Nessun marchio, logo o foto del produttore nei file pubblicati.
- Ogni funzione nuova di una scheda si documenta nelle quattro guide e nel CHANGELOG.
- Le credenziali del cloud e dei moduli non stanno mai nel repository.
- Messaggi di commit nello stile `feat:`, `fix:`, `docs:`, senza trailer; i commit già pubblicati non si riscrivono.

## Rilascio

1. `ruff`, `pytest` e `node --test` verdi.
2. Versione in `manifest.json` e `CARD_VERSION`, voce nel CHANGELOG, guide e README aggiornati.
3. Commit, tag annotato `vX.Y.Z`, push di `main` e del tag.
4. Archivio `kronoterm.zip` con i file di `custom_components/kronoterm/` alla radice dello zip, poi `gh release create vX.Y.Z kronoterm.zip -R wifi75/Kronoterm-homeassistant`.
5. Push e release solo dopo conferma dell'utente.
