# Stato del progetto

## Stato attuale

- **Aggiornato:** 2026-12-27, versione pubblicata 1.27.3 (installata sull'impianto dell'utente), branch `main`
- **Fatto per ultimo:** 1.27.3 (conferma di spegnimento in un pannello dentro la scheda); galleria giorno/notte/solare nelle guide; commit `4cd2232` con AGENTS.md, memory.md, TODO.md
- **In corso:** versione 1.27.4 pronta ma non committata né pubblicata, contiene: conferma anche per il regime OFF nelle scorciatoie; scelte della tavolozza della scheda Base non più perse quando cambia la configurazione (chiave fissa `kronoterm-base-card:v2`, ogni voce con il valore configurato a cui si riferisce); verifica del salvataggio di tutte le scelte (editor, tavolozza, sensore FV) ancora in corso
- **Prossimo passo:** a verifica finita e dopo il via dell'utente, commit, tag `v1.27.4`, release con `kronoterm.zip`, poi avvisare Home-Assistant-SSH
- **Da verificare o in attesa:**
  - foto dei colori reali della pompa: bianco e antracite nella scheda Base sono solo esempi;
  - pagina principale del cloud (`TopPage=5`, `Subpage=3`) negata dal 2026-12-23: ricontrollare ogni tanto;
  - adattatore Modbus (RS485 su Ethernet o Wi-Fi) sui morsetti TEX del regolatore: non ancora acquistato
- **Per ripartire:** eseguire i tre comandi di `AGENTS.md`; elenco dei lavori aperti in `TODO.md`

## Contesto che non si ricava dal codice

- Il cloud Kronoterm non pubblica più i registri della pagina principale: carico, COP, potenza resa e energie totali non sono disponibili via cloud. Le schede lo gestiscono nascondendo ciò che manca. Con il Modbus sono leggibili (registri 2327, 2329, 2371, 2372).
- Le grandezze mostrate dalla scheda compressore (carico stimato, cicli, ore per frequenza, sbrinamenti) sono ricavate dallo storico delle tendenze del cloud, non dal controllore.
- Il modulo Wi-Fi del cloud non offre Modbus TCP: per il Modbus serve un convertitore sul bus RS485 del regolatore (morsetti TEX, 115200 baud di fabbrica, indirizzo 20).
- Le schede che usano un sensore proprio dell'utente (consumi, produzione fotovoltaica, temperatura esterna) lo scelgono dall'editor (vale per tutti i dispositivi) o dalla tavolozza (solo quel dispositivo, perché una scheda non può scrivere la configurazione della dashboard).
