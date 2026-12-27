# Stato del progetto

## Stato attuale

- **Aggiornato:** 2026-12-27, versione pubblicata 1.27.4, branch `main`
- **Fatto per ultimo:** 1.27.4; galleria giorno/notte/solare nelle guide; commit `4cd2232` con AGENTS.md, memory.md, TODO.md
- **In corso:** niente; la 1.27.4 è pubblicata (conferma per il regime OFF nelle scorciatoie, scelte della tavolozza Base stabili, campi di testo dell'editor salvati subito)
- **Prossimo passo:** installazione della 1.27.4 sull'impianto dell'utente (Home-Assistant-SSH, dopo il suo ok), poi controllo di un amico che non vedeva la scheda Base e del sensore FV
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
