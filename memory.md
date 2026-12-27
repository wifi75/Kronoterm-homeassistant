# Stato del progetto

## Stato attuale

- **Aggiornato:** 2026-12-27, versione pubblicata 1.28.0, branch `main`
- **Fatto per ultimo:** 1.28.0 (grafico consumi 24 ore nella scheda Base, tre aspetti)
- **In corso:** 1.28.1 pronta ma non committata né pubblicata: scelte della tavolozza salvate sul server di Home Assistant (tasto Salva verificato, sincronizzazione tra dispositivi dello stesso utente, Copia configurazione); rilettura degli orari ogni 10 minuti e `update_entity` immediato; avviso nei log se la lettura degli orari fallisce; finestra "Modifica orari" non perde più il fuoco scrivendo l'ora
- **Prossimo passo:** dopo il via dell'utente, commit, tag `v1.28.1`, release con `kronoterm.zip`, avviso a Home-Assistant-SSH; poi far provare Salva sul telefono
- **Da verificare o in attesa:**
  - orari acqua calda: l'utente dice di avere impostato Normal 8-18 + Eco 18-19 sul portale, ma l'API del cloud restituisce ancora i vecchi orari (Comfort 12-18, Normal 20-23) in tutti i giorni: non è un difetto nostro; chiedere di ricontrollare il portale dopo un nuovo accesso e di non salvare da "Modifica orari" finché Home Assistant mostra orari vecchi;
  - un amico non vede la scheda Base (errore "Custom element doesn't exist"): serve riavvio e cache;
  - grafico consumi: provato solo con storico simulato; i colori sono relativi al massimo del giorno (con la pompa sempre a riposo, circa 35 W, esce tutto rosso); un sensore che cambia ogni secondo rende pesante la lettura;
  - foto dei colori reali della pompa: bianco e antracite nella scheda Base sono solo esempi;
  - pagina principale del cloud (`TopPage=5`, `Subpage=3`) negata dal 2026-12-23: ricontrollare ogni tanto;
  - adattatore Modbus (RS485 su Ethernet o Wi-Fi) sui morsetti TEX del regolatore: non ancora acquistato
- **Per ripartire:** eseguire i tre comandi di `AGENTS.md`; elenco dei lavori aperti in `TODO.md`

## Contesto che non si ricava dal codice

- Il cloud Kronoterm non pubblica più i registri della pagina principale: carico, COP, potenza resa e energie totali non sono disponibili via cloud. Le schede lo gestiscono nascondendo ciò che manca. Con il Modbus sono leggibili (registri 2327, 2329, 2371, 2372).
- Le grandezze mostrate dalla scheda compressore (carico stimato, cicli, ore per frequenza, sbrinamenti) sono ricavate dallo storico delle tendenze del cloud, non dal controllore.
- Il modulo Wi-Fi del cloud non offre Modbus TCP: per il Modbus serve un convertitore sul bus RS485 del regolatore (morsetti TEX, 115200 baud di fabbrica, indirizzo 20).
- Le schede che usano un sensore proprio dell'utente (consumi, produzione fotovoltaica, temperatura esterna) lo scelgono dall'editor (vale per tutti i dispositivi e tutti gli utenti) o dalla tavolozza (salvata sul server di Home Assistant per l'utente che la usa, con tasto Salva verificato e sincronizzazione tra i suoi dispositivi; una scheda non può scrivere la configurazione della dashboard).
