# Lavori aperti

- [ ] Rilasciare la 1.28.1 (salvataggio sul server, orari riletti più spesso, finestra orari).
- [ ] Orari acqua calda: capire perché il portale mostra orari che l'API non restituisce.
- [ ] Grafico consumi: colori relativi al massimo del giorno; valutare una soglia minima in watt perché con consumi minimi non esca tutto rosso.
- [ ] Grafico consumi: provarlo su un Home Assistant reale e con un sensore molto frequente.
- [ ] Un amico non vede la scheda Base ("Custom element doesn't exist"): attendere versione installata e riavvio; sensore FV aggiunto ma non salvato: da capire con nome e unità del sensore.
- [ ] `climate.py`: avvisi di Home Assistant per la versione 2027.11 (`target_temperature`, `temperature_unit`, `current_temperature`).
- [ ] Scheda comandi a 320 px: il riquadro degli scostamenti sfiora il bordo destro.
- [ ] Cloud: i registri 2362 e 2364 (energie) sono probabilmente scambiati; da verificare.
- [ ] README: le entità climate con Modbus risultano 6 in "Features" e 4 nella tabella di confronto; decidere il numero giusto.
- [ ] Guide in tedesco e sloveno: farle rileggere a un madrelingua.
- [ ] Scheda Base: sostituire i colori d'esempio (bianco, antracite) con quelli reali della pompa.
- [ ] Immagine `docs/images/base-solar.png` non più usata: rimuoverla se nessun collegamento esterno la richiede.
- [ ] Modbus: provare il collegamento reale quando l'adattatore è montato (letture 2327, 2329, 2371).
- [ ] Rilevare di nuovo la pagina principale del cloud (`TopPage=5`, `Subpage=3`) e, se riapre, ripristinare i sensori che oggi mancano.
