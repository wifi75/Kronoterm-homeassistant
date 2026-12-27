# Kronoterm Enhanced per Home Assistant

[English](README.md) · **Italiano** · [Deutsch (Kartenanleitung)](docs/cards/README.de.md) · [Slovenščina (vodnik po karticah)](docs/cards/README.sl.md) · [Français (guide des cartes)](docs/cards/README.fr.md) · [Español (guía de las tarjetas)](docs/cards/README.es.md)

> **Questa è la documentazione completa in italiano.** Per le schede della dashboard c'è anche la [guida alle schede](docs/cards/README.it.md).

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![License](https://img.shields.io/github/license/wifi75/Kronoterm-homeassistant)](LICENSE)
[![Release](https://img.shields.io/github/v/release/wifi75/Kronoterm-homeassistant)](https://github.com/wifi75/Kronoterm-homeassistant/releases)

Una versione derivata (fork), curata e aggiornata da **Tiziano Cassone** ([@wifi75](https://github.com/wifi75)), dell'integrazione originale [Favio25/Kronoterm-homeassistant](https://github.com/Favio25/Kronoterm-homeassistant). Collega a Home Assistant le pompe di calore Kronoterm tramite **Cloud API**, **Modbus TCP** e **Modbus RTU**, con migrazione automatica delle entità delle versioni precedenti.

## Le sei schede a colpo d'occhio

Queste sono le schede che l'integrazione aggiunge a Home Assistant, con il nome esatto che trovi in *Aggiungi scheda*.

| Anteprima | Nome nell'elenco delle schede | Tipo YAML | A cosa serve |
| --- | --- | --- | --- |
| <img src="docs/images/cards/thumb-base.png" alt="Anteprima della scheda Kronoterm - Base" width="180"> | **[Kronoterm - Base](docs/cards/README.it.md#1-scheda-base-scheda-principale)** | `custom:kronoterm-base-card` | La scheda principale: tutto l'impianto in un disegno animato, con temperature, frequenza dell'inverter, consumo e grafico delle ultime 24 ore. |
| <img src="docs/images/cards/thumb-system.png" alt="Anteprima della scheda Kronoterm - controllo del sistema" width="180"> | **[Kronoterm - controllo del sistema](docs/cards/README.it.md#2-scheda-sistema-come-controllo-del-sistema-del-portale)** | `custom:kronoterm-system-card` | Cosa sta facendo la pompa adesso, mandata, ritorno e pressione, e lo stato di serbatoio, pavimento e acqua calda. |
| <img src="docs/images/cards/thumb-control-floor.png" alt="Anteprima della scheda Kronoterm - comandi circuito" width="180"> | **[Kronoterm - comandi circuito](docs/cards/README.it.md#3-scheda-comandi-riscaldamento-a-pavimento-come-la-pagina-base-del-portale)** | `custom:kronoterm-control-card`<br>richiede `circuit: floor` o `circuit: dhw` | Temperatura impostata, scostamenti Comfort ed Eco e modo OFF / AUTO / ON di un circuito. Capitolo: [pavimento](docs/cards/README.it.md#3-scheda-comandi-riscaldamento-a-pavimento-come-la-pagina-base-del-portale), [acqua calda](docs/cards/README.it.md#4-scheda-comandi-acqua-calda-sanitaria). |
| <img src="docs/images/cards/thumb-shortcuts.png" alt="Anteprima della scheda Kronoterm - scorciatoie" width="180"> | **[Kronoterm - scorciatoie](docs/cards/README.it.md#5-scheda-scorciatoie-come-scorciatoie-del-portale)** | `custom:kronoterm-shortcuts-card` | Pulsanti rotondi per accendere o spegnere la pompa, antilegionella, riscaldamento rapido dell'acqua, circolazione e fonti di calore. |
| <img src="docs/images/cards/thumb-schedule.png" alt="Anteprima della scheda Kronoterm - orari" width="180"> | **[Kronoterm - orari](docs/cards/README.it.md#6-scheda-orari-riscaldamento-a-pavimento)** | `custom:kronoterm-schedule-card`<br>richiede `circuit: floor` o `circuit: dhw` | L'orario settimanale di un circuito, con modifica guidata (solo Cloud). Capitolo: [pavimento](docs/cards/README.it.md#6-scheda-orari-riscaldamento-a-pavimento), [acqua calda](docs/cards/README.it.md#7-scheda-orari-acqua-calda-sanitaria). |
| <img src="docs/images/cards/thumb-compressor.png" alt="Anteprima della scheda Kronoterm - compressore" width="180"> | **[Kronoterm - compressore](docs/cards/README.it.md#8-scheda-compressore)** | `custom:kronoterm-compressor-card` | Carico, consumo, cicli, frequenza dell'inverter e sbrinamenti degli ultimi 6 giorni. |

> **Tutte e sei arrivano con l'integrazione:** non c'è altro da installare. Per trovarle apri *Modifica dashboard → Aggiungi scheda* e cerca "Kronoterm". Dopo un aggiornamento riavvia Home Assistant e ricarica la pagina del browser con **Ctrl+Maiusc+R** (Ctrl+Shift+R); nell'app per telefono, azzera la cache del frontend dalle impostazioni dell'app. Le anteprime usano dati di esempio; quella del compressore mostra solo la parte alta della scheda.

## Cosa migliora questo fork

- Aggiorna sul posto gli identificativi delle vecchie entità: dashboard, nomi personalizzati e storico restano, e i doppioni nel registro vengono tolti.
- Tiene separati i cookie del cloud per ogni configurazione, così più account Kronoterm non si sovrascrivono a vicenda.
- Durante la configurazione accetta sia l'accesso Basic Auth sia quello della sessione web di Kronoterm, e riconosce da solo se l'impianto è di riscaldamento o di sola acqua calda.
- Riconosce i circuiti presenti sia dai dati di installazione sia dai valori che arrivano dal vivo.
- Dà a ogni entità dell'energia un identificativo unico legato all'account.
- Ha limiti più precisi sulle versioni delle dipendenze, controllo automatico del codice e file che si scaricano correttamente su ogni sistema operativo.

## Funzioni

### 🌐 Più modi di collegarsi
- **Cloud API**: collegamento via Internet con le credenziali dell'app Kronoterm per telefono
- **Modbus TCP**: collegamento in rete locale tramite un adattatore da RS485 a Ethernet
- **Modbus RTU**: collegamento seriale diretto via RS485 (USB o GPIO)
- **Passaggio senza perdite**: puoi cambiare modo di collegamento senza perdere lo storico delle entità

### 🌡️ Entità climate (con Modbus)
- **6 controlli climate**: acqua calda sanitaria, circuiti di riscaldamento 1-4, serbatoio
- **Scelta intelligente della temperatura**: usa in automatico la temperatura del termostato, se c'è, al posto di quella del circuito
- **Comando diretto**: imposti la temperatura desiderata e vedi subito il risultato
- Esempio: il circuito 2 mostra la temperatura ambiente (23.2°C) del termostato invece di quella in uscita dal circuito (27.8°C)

### 📊 Monitoraggio completo
- **Oltre 100 sensori**: temperature, pressioni, consumi di energia, ore di funzionamento
- **Sensori binari**: stato di pompe, compressore, fonti di calore, sbrinamento, antigelo e altro
- **Interruttori**: accensione del sistema, fonte di riserva, fonte aggiuntiva, con **risposta immediata nell'interfaccia**
- **Entità number**: per regolare scostamenti e temperature impostate
- **Entità select**: per cambiare modi di funzionamento e funzioni operative

**Valori letti dalle pagine del cloud** (Cloud API, impianti di riscaldamento). Un'entità viene creata solo se il tuo impianto ha quel circuito e il cloud pubblica quel dato per il tuo account:

| Gruppo | Entità |
|---|---|
| Temperature | esterna, mandata e ritorno, ingresso e uscita del compressore, circuiti 1-4 (misurata, ingresso, termostato), acqua calda, piscina, serbatoio |
| Circuiti, acqua calda, serbatoio | temperatura impostata calcolata, livello in uso (off / normal / eco / comfort), modo di funzionamento, scostamenti Comfort ed Eco |
| Curva di riscaldamento | temperatura di mandata nel primo punto (-15 °C) e nel secondo (+15 °C) per i circuiti e il serbatoio; curva adattiva attiva per i circuiti |
| Compressore | in funzione, ore e avvii del compressore, potenza elettrica, frequenza dell'inverter (Hz) \* |
| Stato | funzione operativa, errore segnalato dal cloud, modalità inverno, modalità e giorni di vacanza, raffrescamento passivo, programma antigelo, segnale fotovoltaico, asciugatura del massetto, riempimento dell'impianto, modulo web collegato |
| Fonti di calore | fonte aggiuntiva, entrambe le fonti aggiuntive, fonte di riserva, fonte alternativa, resistenza elettrica |
| Impostazioni avanzate | disinfezione termica (temperatura, periodo in giorni, ora di inizio in minuti dalla mezzanotte), pressione di sistema impostata |
| Informazioni sul dispositivo | modello della pompa di calore, firmware, bootloader, versione del controllore, modello e firmware del termostato, termostato KT attivo |
| Sbrinamenti | avvii nelle ultime 24 ore; ultimo sbrinamento (ora di inizio), con gli sbrinamenti di oggi e dei 6 giorni precedenti nell'attributo `episodes` |
| Frequenza dell'inverter | frequenza attuale (Hz), con gli ultimi 6 giorni nell'attributo `days`; carico stimato (%); nelle ultime 24 ore: cicli del compressore, durata media dei cicli, ore a bassa, media e alta frequenza |
| Avvisi del compressore | carico alto, cicli brevi (sensori binari, *problem*) |
| Ore di funzionamento \* | raffrescamento, pompa principale, pompa dell'acqua calda, fonte aggiuntiva 2, fonte alternativa, fonte di calore, passivo, totale degli avvii di sbrinamento |
| Ultimo allarme \* | descrizione dell'allarme più recente, che può non essere più attivo; attributi `number`, `date`, `status` (codice originale del cloud) e `count_total` |

\* Il sensore Inverter Frequency segnato qui, queste ore di funzionamento e l'ultimo allarme arrivano da pagine che vengono lette solo mentre il cloud rifiuta la sua pagina principale: vedi [Accesso al cloud negato](#accesso-al-cloud-negato-dal-23122026).

**La pressione di sistema** è il valore misurato. Il cloud la pubblica solo ogni tanto, quindi l'ultimo valore viene conservato fino a 6 ore. Il valore del registro 2325 è la pressione *impostata*, una cosa diversa, e con il Cloud non viene mai mostrato come misura.

**Lo storico degli sbrinamenti e della frequenza dell'inverter** arriva dalle Tendenze del cloud e non dipende dalla pagina principale. Serve una richiesta per aggiornamento, la stessa per entrambi. I giorni passati vengono salvati su disco e ripristinati all'avvio: dopo un riavvio i valori ci sono già dal primo aggiornamento e si rilegge solo oggi (più i giorni finiti mentre Home Assistant era spento). Solo la prima installazione, o il primo avvio dopo l'aggiornamento alla v1.26.3, richiede un breve recupero: i 6 giorni passati vengono letti nel primo aggiornamento, uno alla volta con una pausa di 2 secondi, in meno di un minuto. Se il cloud non risponde per un giorno, la lettura si ferma e riprende all'aggiornamento successivo. I valori delle 24 ore hanno bisogno di ieri: finché non è stato letto restano senza valore. Negli attributi dell'ultimo sbrinamento, `episodes` elenca `start` ed `end` di ogni sbrinamento (`end` è vuoto mentre è in corso, o se il cloud non lo comunica) e `missing_days` i giorni non ancora letti. L'elenco non viene salvato nello storico di Home Assistant.

**Frequenza dell'inverter.** Il cloud ha un punto ogni 5 minuti, in Hz; 0 vuol dire che il compressore è fermo.

- *Inverter Frequency (history)* (in italiano *Compressore · Frequenza inverter (storico)*): lo stato è la frequenza di adesso (nessun valore se l'ultimo punto ha più di 30 minuti). L'attributo `days` ha un elemento per giorno, dal più vecchio: `date`, `hz` (medie di 5 minuti dalla mezzanotte, vuote dove non ci sono dati), `cycles`, `hours_low`, `hours_medium`, `hours_high`. Non viene salvato nello storico di Home Assistant.
- *Compressor Load (estimated)* (*Compressore · Carico stimato*): la frequenza di adesso in percentuale rispetto alla più alta di oggi e dei 6 giorni precedenti, mai meno di 100 Hz. È una stima: il carico reale è un altro valore, che il cloud può non pubblicare.
- *Cicli*: da quando il compressore parte a quando si ferma, compreso quello in corso. Un ciclo a cavallo della mezzanotte conta in tutti e due i giorni. La media usa la durata intera dei cicli, anche se sono cominciati prima delle 24 ore. Un buco nei dati fino a 30 minuti non interrompe un ciclo.
- *Ore per fascia*: bassa fino a 40 Hz, media fino a 70 Hz, alta oltre 70 Hz. Conta solo il tempo con dati noti.
- *Compressor High Load Alert* (*Compressore · Avviso carico alto*): acceso quando la frequenza è sopra 90 Hz da almeno 3 ore senza interruzioni. Con molto freddo può essere normale.
- *Compressor Short Cycles Alert* (*Compressore · Avviso cicli brevi*): acceso con 6 o più cicli brevi nelle ultime 24 ore. Un ciclo è breve se dura meno di 10 minuti; con un punto ogni 5 minuti la durata è approssimativa, e gli avvii più corti possono non vedersi.

Le soglie sono costanti all'inizio di `custom_components/kronoterm/regs.py`. Una pompa di calore per cui il cloud non ha la frequenza non riceve queste entità.

**Gli avvii del compressore** (riscaldamento, raffrescamento, acqua calda) sono totali dalla messa in servizio, almeno sull'impianto dove sono stati controllati, anche se il nome dell'entità dice "24 h".

### ⚡ Prestazioni e altre funzioni
- **Aggiornamento frequente**: intervallo configurabile (5-600 secondi con Modbus, almeno 30 secondi con la Cloud API)
- **Aggiornamento immediato**: gli interruttori cambiano subito quando li tocchi (con Modbus)
- **Orari settimanali (Cloud)**: leggi e modifichi gli orari del riscaldamento a pavimento e dell'acqua calda, con schede già pronte per la dashboard
- **Riconoscimento automatico del controllore**: TT3000/TT4000 riconosciuti e configurati da soli
- **Resistenza ai problemi di rete**: nuovi tentativi automatici, sempre più distanziati, per l'accesso al cloud

## Orari (solo Cloud)

Gli orari settimanali che vedi nel portale Kronoterm (pagina **Orari**) sono disponibili in Home Assistant per il **riscaldamento a pavimento** e l'**acqua calda sanitaria**. Funzionano solo con la **Cloud API**: il Modbus non ha registri per le fasce orarie.

> **Guida completa a tutte le schede, con immagini, YAML e opzioni:** [English](docs/cards/README.en.md) · [Italiano](docs/cards/README.it.md) · [Deutsch](docs/cards/README.de.md) · [Slovenščina](docs/cards/README.sl.md) · [Français](docs/cards/README.fr.md) · [Español](docs/cards/README.es.md)

Cosa ottieni:

- un sensore per circuito (`Orario riscaldamento pavimento`, `Orario acqua calda sanitaria`) il cui stato è il livello attivo in questo momento: `off`, `normal`, `eco` o `comfort`; l'attributo `schedule` contiene tutta la settimana;
- **schede grafiche** incluse nell'integrazione (niente da scaricare, nessuna risorsa da aggiungere): una scheda principale animata con tutto l'impianto, il riepilogo del sistema, i comandi, le scorciatoie e gli orari, fatte come il portale Kronoterm, più quella del compressore;
- il servizio `kronoterm.set_schedule`, che **sostituisce tutto l'orario dei giorni scelti**.

| Livello | Significato |
| --- | --- |
| 👑 `comfort` | Temperatura Comfort |
| **N** `normal` | Temperatura normale |
| 🌿 `eco` | Temperatura Eco |
| `off` | Circuito spento (tutte le ore non coperte da una fascia) |

Le fasce vanno a passi di 15 minuti, fino a 3 al giorno nella scheda. Il portale limita il numero di cambi in un giorno; l'integrazione rifiuta prima dell'invio tutto ciò che il portale non accetterebbe.

### Le schede

L'integrazione ha sei tipi di scheda; una dashboard completa ne ha otto, in quest'ordine:

1. [Base](#scheda-base), la scheda principale
2. [Sistema](#scheda-sistema)
3. [Comandi riscaldamento a pavimento](#schede-comandi) (`circuit: floor`)
4. [Comandi acqua calda](#schede-comandi) (`circuit: dhw`)
5. [Scorciatoie](#scheda-scorciatoie)
6. [Orari riscaldamento a pavimento](#schede-orari) (`circuit: floor`)
7. [Orari acqua calda](#schede-orari) (`circuit: dhw`)
8. [Compressore](#scheda-compressore)

Dopo l'installazione o un aggiornamento, **riavvia Home Assistant** e ricarica la pagina del browser (Ctrl+F5). Poi apri la dashboard → *Modifica dashboard* → *Aggiungi scheda*, cerca "Kronoterm" e scegli una scheda, oppure scegli *Manuale* e incolla uno dei blocchi qui sotto. La scheda Base ha anche un editor visuale. Passo per passo, con un blocco per ogni scheda: [Come aggiungere le schede alla dashboard](docs/cards/README.it.md#come-aggiungere-le-schede-alla-dashboard).

> Le schede sono in italiano.

### Scheda Base

La scheda principale: casa, unità esterna, bollitore dell'acqua calda e riscaldamento a pavimento, animati secondo quello che sta facendo la pompa (acqua calda, riscaldamento, sbrinamento, attesa), con le temperature esterna, del pavimento (misurata, impostata e di mandata) e dell'acqua calda, la frequenza dell'inverter, il consumo e il gas in uscita dal compressore. I numeri arrivano dai tuoi sensori, e quello che manca non viene mostrato.

![Scheda Base](docs/images/base/base-solare-produzione.png)

```yaml
type: custom:kronoterm-base-card
style: mista
```

- `style`: `mista` (casa in sezione, predefinito), `fedele` (casa vista dall'alto) o `schema` (schema dell'impianto).
- `unit_color`: colore dell'unità esterna, `grigio` (predefinito), `bianco`, `antracite` o un codice esadecimale tra virgolette, per esempio `"#6f8a7a"`. `bianco` e `antracite` sono esempi, non colori ufficiali del produttore.
- `solar_panels: true` disegna i pannelli fotovoltaici sul tetto (`fedele` e `mista`). Con `pv_entity`, un sensore della potenza prodotta in W o kW, si animano mentre producono.
- `power_entity`: un tuo sensore di potenza elettrica (W o kW) al posto del consumo Kronoterm.
- `outdoor_temp_entity`: un tuo sensore di temperatura esterna (°C o °F) al posto di quello Kronoterm.
- `chart_style`: stile del grafico dei consumi delle ultime 24 ore, `curva` (predefinito), `barre` o `striscia`. `consumption_chart: false` toglie il grafico. Serve lo storico del sensore dei consumi in Home Assistant.
- `quick_switch: false` nasconde il pulsante tavolozza, che cambia aspetto, colore, pannelli, grafico e sensori per l'utente di Home Assistant collegato, su tutti i suoi dispositivi.

Il cielo segue l'ora del giorno, e i pannelli solari mostrano quanto producono. Tutti gli aspetti e le scene sono nella guida:

| Giorno | Notte | Pannelli solari |
| --- | --- | --- |
| [<img src="docs/images/base/base-giorno.png" alt="Scheda Base di giorno: cielo azzurro con sole e nuvole" width="250">](docs/cards/README.it.md#1-scheda-base-scheda-principale) | [<img src="docs/images/base/base-notte.png" alt="Scheda Base di notte: cielo scuro con luna e stelle" width="250">](docs/cards/README.it.md#1-scheda-base-scheda-principale) | [<img src="docs/images/base/base-solare-produzione.png" alt="Scheda Base con i pannelli solari: cartellino FV 3,4 kW, raggi di sole e scintille fitte" width="250">](docs/cards/README.it.md#1-scheda-base-scheda-principale) |

Aspetto e colore si possono scegliere anche nell'editor visuale. Cosa serve a ogni elemento: [guida, capitolo 1](docs/cards/README.it.md#1-scheda-base-scheda-principale).

### Scheda sistema

Come la pagina "Controllo del sistema" del portale: cosa sta facendo la pompa (con un'icona animata: il rubinetto con la goccia che cade per l'acqua calda, il pavimento con il calore che sale per il riscaldamento), temperature di mandata e ritorno e pressione, e un riquadro per circuito (serbatoio, pavimento, acqua calda) con modo, livello in uso, temperatura misurata e calcolata. Un serbatoio senza una sua sonda mostra la temperatura calcolata, con la scritta `calc.`. I riquadri compaiono solo per i circuiti trovati; `show_reservoir: false` nasconde il serbatoio.

![Scheda sistema](docs/images/system.png)

```yaml
type: custom:kronoterm-system-card
```

### Schede comandi

Due schede, come la pagina "Base" di ogni circuito nel portale Kronoterm: temperatura impostata (su/giù), scostamenti Comfort ed ECO, temperatura impostata calcolata e modo del circuito **OFF / AUTO / ON**.

**Riscaldamento a pavimento:**

![Scheda comandi - riscaldamento a pavimento](docs/images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Acqua calda sanitaria:**

![Scheda comandi - acqua calda](docs/images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

Cosa significano i modi: **AUTO** segue gli orari (e applica gli scostamenti Comfort/ECO alla temperatura impostata); **ON** tiene il circuito sempre acceso alla temperatura impostata; **OFF** lo tiene spento. Le modifiche partono circa un secondo dopo l'ultimo tocco. Chiavi facoltative: `title`, `normal_entity`, `comfort_offset_entity`, `eco_offset_entity`, `current_setpoint_entity`, `schedule_entity`.

### Scheda scorciatoie

Come la pagina "Scorciatoie" del portale: accensione e spegnimento della pompa di calore, antilegionella, riscaldamento rapido dell'acqua, circolazione dell'acqua sanitaria, modalità vacanza, fonte aggiuntiva e di riserva, e regime riscaldamento/OFF/raffrescamento. Un pulsante compare solo se nel tuo impianto esiste l'entità corrispondente.

![Scheda scorciatoie](docs/images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

### Schede orari

Una scheda per circuito.

**Riscaldamento a pavimento:**

![Scheda orari - riscaldamento a pavimento](docs/images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Acqua calda sanitaria:**

![Scheda orari - acqua calda](docs/images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

Il sensore dell'orario viene trovato in automatico: aggiungi `entity: sensor.…` solo se la scheda dice che non lo trova.

Il pulsante **Modifica orari** apre la finestra di modifica guidata:

<img src="docs/images/schedule-edit.png" alt="Finestra di modifica degli orari" width="320">

La legenda mostra la temperatura reale di ogni livello (Normal = il valore impostato; Comfort ed Eco = Normal più il loro scostamento), trovata in automatico dalle entità della pompa di calore. Se manca qualcosa, indica alla scheda le entità con `normal_entity`, `comfort_offset_entity`, `eco_offset_entity` e `temperature_entity`.

L'icona animata accanto al titolo si muove solo mentre quel circuito sta lavorando (icona del pavimento: la pompa sta riscaldando; icona dell'acqua calda: sta scaldando l'acqua). Usa il sensore **Funzione della pompa adesso**, trovato in automatico. Se l'icona resta grigia e ferma, aggiungi alla scheda `status_entity: sensor.your_function_sensor`, con il nome del tuo sensore.

**Modifica orari** apre una finestra guidata: 1) scegli i giorni, 2) scegli fino a tre fasce (da, a, livello), poi controlla l'anteprima e premi **Salva su Kronoterm**. Il nuovo orario sostituisce il vecchio per i giorni scelti; fuori dalle fasce il circuito resta spento.

Dopo un riavvio gli orari vengono letti dal portale in background (circa 14 richieste), quindi la scheda può dire **Non disponibile** per un po': aspetta un minuto e si riempie da sola. Una modifica fatta sul portale compare entro circa 10 minuti (con l'intervallo di aggiornamento predefinito); per leggerla subito chiama `homeassistant.update_entity` sul sensore dell'orario. Nella finestra, **Lun–Ven**, **Sab–Dom** e **Tutti** selezionano i giorni con un tocco. Quando chiami il servizio da YAML, metti sempre gli orari tra virgolette (`"12:00"`): senza virgolette YAML li trasforma in numeri.

### Scheda compressore

Carico e consumo istantaneo, potenza resa e COP quando la pompa li pubblica, con le temperature del compressore, le ore di funzionamento e gli avvii in riscaldamento. Con la Cloud API anche la frequenza dell'inverter degli ultimi 6 giorni, un grafico per giorno con gli sbrinamenti segnati sulla stessa scala delle ore, i cicli delle ultime 24 ore e le ore per fascia di frequenza di ogni giorno. Segue il tema chiaro o scuro.

Con il collegamento Cloud il consumo è una stima (potenza resa / COP); mentre il cloud rifiuta la sua pagina principale, è la potenza dell'inverter presa dalle Tendenze del portale.

Potenza resa e COP compaiono solo quando hanno un valore: oggi il cloud non li pubblica, il Modbus sì. Gli altri riquadri restano al loro posto e mostrano **N/A** finché manca il valore. In entrambi i casi il valore torna da solo. Senza il carico, la scheda mostra quello stimato dalla frequenza dell'inverter (*Carico stimato*), e lo stato in funzione / fermo arriva dal sensore *Compressor Running* (*Compressore · In funzione*).

![Scheda compressore](docs/images/compressor.png)

```yaml
type: custom:kronoterm-compressor-card
# power_entity: sensor.your_power_meter   (optional: a real electric power sensor)
```

### Usare il livello attuale nelle automazioni

```yaml
triggers:
  - trigger: state
    entity_id: sensor.pompa_di_calore_kronoterm_orario_acqua_calda_sanitaria
    to: comfort
actions:
  - action: notify.notify
    data:
      message: "L'acqua calda è passata in Comfort"
```

### Chiamare direttamente il servizio

```yaml
action: kronoterm.set_schedule
data:
  circuit: dhw            # floor or dhw
  days: [monday, tuesday] # monday ... sunday
  slots:                  # an empty list switches the whole day off
    - { start: "12:00", end: "18:00", mode: comfort }
    - { start: "20:00", end: "23:00", mode: eco }
```

`circuit` è `floor` (pavimento) o `dhw` (acqua calda); i giorni vanno da `monday` (lunedì) a `sunday` (domenica); un elenco `slots` vuoto spegne tutto il giorno. Con più di un account Cloud aggiungi `config_entry:` con l'identificativo della configurazione.

## Automazioni

### Avvisi del compressore (blueprint)

Un'automazione già pronta che manda una notifica quando *Compressor High Load Alert* (*Compressore · Avviso carico alto*) o *Compressor Short Cycles Alert* (*Compressore · Avviso cicli brevi*) resta acceso per almeno 10 minuti. Servono la Cloud API e Home Assistant 2024.10 o successivo.

[![Importa il blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fwifi75%2FKronoterm-homeassistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fkronoterm%2Fcompressor_alerts.yaml)

1. Usa il pulsante qui sopra, oppure *Impostazioni → Automazioni e scenari → Blueprint → Importa blueprint* con l'indirizzo di [`compressor_alerts.yaml`](blueprints/automation/kronoterm/compressor_alerts.yaml). Senza accesso a Internet, copia il file in `config/blueprints/automation/kronoterm/`.
2. Scegli *Crea automazione* e compila i campi.

| Campo | Significato |
|---|---|
| Compressor alerts | uno o entrambi i sensori di avviso |
| Notify service | l'azione che manda il messaggio, per esempio `notify.mobile_app_my_phone` (predefinito `notify.notify`) |
| Wait | per quanti minuti l'avviso deve restare acceso, almeno 10 |
| Title, Message | il testo; `{{ alert }}` è il nome dell'avviso, `{{ minutes }}` l'attesa |

HACS installa solo l'integrazione, quindi il blueprint va importato a mano una volta.

## Accesso al cloud negato (dal 23/12/2026)

Questa sezione riguarda la **Cloud API** degli impianti di riscaldamento. Il Modbus non è interessato.

**Cosa è successo.** L'integrazione leggeva la maggior parte dei valori da una sola pagina del cloud Kronoterm (`TopPage=5`, `Subpage=3`). È una pagina nascosta: non c'è nel menu del portale. Dalla sera del 23/12/2026 il cloud risponde `Access denied!` a quella pagina per alcuni account, con entrambi i modi di accesso. La password è giusta e rifare l'accesso non serve. Il motivo non è noto, e solo Kronoterm può riaprire la pagina.

**Cosa fa l'integrazione.** Gli ultimi dati validi vengono conservati per 3 aggiornamenti, poi i valori vengono ricostruiti dalle pagine che il portale mostra. Un valore viene compilato solo quando significato, unità e scala sono certi. La pagina principale viene comunque provata a ogni aggiornamento, e i suoi dati tornano a essere usati appena risponde.

### Cosa viene ricostruito

| Valori | Registri | Pagina del cloud |
|---|---|---|
| Funzione operativa, temperatura esterna, sbrinamento, fonte alternativa, circolazione dei circuiti 1-4 | 2001, 2103, 2011, 2004, 2045 / 2055 / 2065 / 2075 | Controllo del sistema (`1/2`) |
| Temperature di mandata e ritorno, temperature di ingresso e uscita del compressore | 2104, 2101, 2105, 2106 | Controllo del sistema (`1/2`) |
| Modo di funzionamento, scostamenti Comfort ed Eco | circuiti: 2042 / 2052 / 2062 / 2072, 2047-2048, 2057-2058, 2067-2068, 2077-2078; acqua calda: 2026, 2030-2031 | Circuiti e acqua calda (`1/5`-`1/9`) |
| Temperatura del termostato dei circuiti 1-4 | 2160-2163 | Circuiti (`1/5`-`1/8`) |
| Ore del compressore (riscaldamento, acqua calda), ore della fonte aggiuntiva 1, avvii del compressore | 2090, 2091, 2095, 2155-2157 | Ore di funzionamento (`3/5`) |
| Potenza elettrica (inverter), usata solo se ha al massimo 10 minuti | 2129 | Tendenze (`4/1`), serie V29 |
| Fonte aggiuntiva e fonte di riserva attive | 2002 (bit 0), 2003 | Tendenze (`4/1`), serie acceso/spento D70 e D8 |

Questi invece non dipendono dalla pagina principale e funzionano in entrambi i casi: pressione di sistema, temperature impostate, livello in uso, indicatori di stato e delle fonti di calore, informazioni sul dispositivo, impostazioni avanzate (`1/1`, `1/2`, `1/4`-`1/9`, `3/11`), gli interruttori (Scorciatoie, `1/3`), l'energia giornaliera (`4/4`), lo storico degli sbrinamenti e della frequenza dell'inverter (`4/1`, serie D24 e V27) e gli orari settimanali.

Carico in più sul cloud, solo mentre la pagina è rifiutata: due richieste per aggiornamento (ore di funzionamento e tendenze) e una ogni 30 minuti (allarmi, `1/11`).

### Cosa resta non disponibile

| Valori | Perché |
|---|---|
| Carico del compressore (%) | non si trova in nessuna pagina del portale; *Compressor Load (estimated)* (*Compressore · Carico stimato*) è calcolato dalla frequenza dell'inverter |
| COP e SCOP | non si trovano in nessuna pagina del portale |
| Potenza resa | non si trova in nessuna pagina del portale |
| Energia elettrica e termica totale | il portale ha solo il consumo giornaliero teorico, che è una stima |
| Errore / avviso | il portale ha un indicatore di errore (disponibile come entità a parte) ma non distingue un avviso da un errore |
| Regime di funzionamento (riscaldamento / raffrescamento / spento) | i codici del portale non corrispondono con certezza a quelli del registro |
| Activations Defrost (24 h) (*Attivazioni sbrinamento (24 h)*) | il portale dà un totale, disponibile come entità a parte; per le ultime 24 ore usa *Defrosts in the Last 24 Hours* (*Sbrinamenti nelle ultime 24 ore*), contati dalle tendenze |
| Pompa principale, pompa di circolazione, pompa dell'acqua calda, pompa della fonte alternativa | nessun dato del portale corrisponde con certezza a queste pompe |
| Scostamenti Comfort ed Eco della pompa di calore (e della piscina, se c'è) | non sono nelle pagine che vengono lette |
| Temperatura della fonte alternativa (se c'è) | la scala del valore non è confermata |

Queste entità non vengono tolte: **i valori tornano da soli se Kronoterm riapre la pagina**, senza bisogno di aggiornare. Se Home Assistant è stato avviato mentre la pagina era rifiutata, alcune entità (pompe, scostamenti della pompa di calore) non si sono potute creare: ricarica l'integrazione quando la pagina è tornata (*Impostazioni → Dispositivi e servizi → Kronoterm → ⋮ → Ricarica*).

Vale il contrario per il sensore *Inverter Frequency* (*Compressore · Frequenza inverter*, non per il suo storico), le ore di funzionamento aggiuntive e l'ultimo allarme: vengono creati se la pagina è rifiutata quando l'integrazione parte, e diventano non disponibili quando la pagina torna a funzionare.

Se i valori che mancano ti servono adesso, usa il [Modbus](#configurazione-modbus): li legge direttamente dalla pompa di calore, per quanto il tuo controllore lo permette.

## Compatibilità

### Controllori supportati
- **TT4000** (elenco di registri esteso) - riconosciuto in automatico
- **TT3000** (elenco di registri ridotto) - riconosciuto in automatico
- Riconoscimento del controllore e scelta dell'elenco dei registri automatici

### Pompe di calore provate
- **Hydro S** + Adapt 0416-K3 HT / HK 3F

## Installazione

### Con HACS (consigliata)

1. Apri HACS → Integrazioni → ⋮ (menu) → Archivi digitali personalizzati
2. Aggiungi l'archivio: `https://github.com/wifi75/Kronoterm-homeassistant`
3. Categoria: Integrazione
4. Cerca "Kronoterm" e installa
5. Riavvia Home Assistant
6. Vai in Impostazioni → Dispositivi e servizi → Aggiungi integrazione → Kronoterm

### Installazione manuale

1. Copia la cartella `custom_components/kronoterm` nella cartella `custom_components` del tuo Home Assistant
2. Riavvia Home Assistant
3. Vai in Impostazioni → Dispositivi e servizi → Aggiungi integrazione → Kronoterm

## Configurazione

### Configurazione Cloud API
![Configurazione Cloud API](images/form.png)

1. Scegli **Cloud API** come tipo di connessione
2. Inserisci nome utente e password dell'app Kronoterm per telefono
3. Imposta l'intervallo di aggiornamento (predefinito: 5 minuti, almeno 30 secondi)

### Configurazione Modbus

L'integrazione funziona sia con **Modbus TCP** (rete) sia con **Modbus RTU** (seriale).

#### Dove collegarsi (ADAPT, VERSI, WPLV, ETERA, ADAPT MAX con controllore KSM)

**Modelli a cui si riferisce questo collegamento:** i sistemi a pompa di calore **ADAPT** (tutte le taglie, con unità interna HYDRO C2 o HYDRO S2), **VERSI**, **WPLV**, **ETERA** e **ADAPT MAX**, tutti con il controllore **KSM** (manuale per il software KSM V3.14-1). Altri controllori (per esempio i più vecchi TT3000 / Termotronic 3000) non sono trattati in quel manuale: consulta la loro documentazione.

Il manuale BMS di Kronoterm ([Installation and operating manual for the BMS system, KSM V3.14-1](https://nau-gmbh.ch/wp-content/uploads/2025/03/Installation-and-Operating-Manual-for-BMS-System-Datenpunktliste.pdf), sezione 2, figura 1; BMS è il sistema di gestione dell'edificio, qui Home Assistant) dice:

- Il BMS si collega ai morsetti **TEX** della scheda del controllore KSM: **A+**, **B-** e **GND** (tre fili). L'altro morsetto Modbus, **TE2**, è per i termostati ambiente (KT-1, KT-2): non usarlo per Home Assistant.
- Impostazioni: **8 bit di dati, nessuna parità, 1 bit di stop**, **velocità (baud rate) 115200 (impostazione di fabbrica)** o 19200 (selezionabile con il registro 4270 dalla versione software 3.09-1; alcuni controllori vengono consegnati a 19200), **indirizzo Modbus 20** (impostazione di fabbrica, modificabile con il registro 4268). Qualunque valore usi il controllore, l'adattatore deve usare gli stessi.
- La scheda ha anche un morsetto **12 V / GND** con la scritta "P. SUPPLY". Il manuale non dice che può alimentare un adattatore, quindi alimenta l'adattatore con il suo alimentatore.
- I registri della tabella BMS comprendono i valori che il Cloud non pubblica più (dal 23/12/2026) nella pagina principale: carico della pompa di calore (2327), potenza resa (2329), COP (2371), SCOP (2372), energia elettrica (2361), energia termica (2363), pressione misurata (2326).

Prima di collegare i fili controlla dove sono i morsetti TEX sulla tua scheda. Questo collegamento non è ancora stato provato su una pompa di calore reale.

#### Opzione 1: Modbus TCP (con adattatore da RS485 a Ethernet)

**⚠️ Hardware necessario:**  
Le pompe di calore Kronoterm usano di serie **Modbus RTU** (RS-485) e non hanno il Modbus TCP integrato. Per usare il Modbus in rete serve un **adattatore da Modbus RTU a TCP**.

**Adattatori consigliati:**
- [USR-TCP232-410S](https://www.aliexpress.com/item/1005008374731458.html) (Ethernet)
- Elfin EW11 (versione WiFi)
- Waveshare RS485-to-Ethernet
- Qualsiasi convertitore da RS485 a TCP con parametri seriali configurabili

**Configurazione dell'adattatore:**
- Velocità (baud rate): la stessa del controllore (115200 di fabbrica, oppure 19200: vedi sopra)
- Bit di dati: 8
- Parità: nessuna (N)
- Bit di stop: 1
- Protocollo: Modbus RTU

Quando è collegato, configura l'integrazione:

1. Scegli **Modbus TCP** come tipo di trasporto
2. Inserisci l'indirizzo IP dell'adattatore
3. Porta: `502` (predefinita)
4. Unit ID: `20` (predefinito)
5. Intervallo di aggiornamento: `5-600` secondi

**Come trovare l'indirizzo IP dell'adattatore:**
- Guarda la documentazione dell'adattatore (interfaccia web o display LED)
- Oppure cercalo nell'elenco DHCP del router

#### Opzione 2: Modbus RTU (collegamento seriale diretto)

**Hardware necessario:**  
Un collegamento RS-485 diretto dal dispositivo su cui gira Home Assistant alla pompa di calore.

**Cosa serve:**
- Un adattatore da USB a RS485 (per esempio Waveshare USB to RS485)
- Oppure una scheda RS485 (HAT) per i pin GPIO del Raspberry Pi

**Configurazione:**

1. Scegli **Modbus RTU** come tipo di trasporto
2. Porta seriale: `/dev/ttyUSB0` (o il percorso del tuo dispositivo)
3. Velocità (baud rate): `19200` (predefinita; imposta il valore usato dal controllore, 115200 di fabbrica secondo il manuale BMS di Kronoterm)
4. Bit di dati: `8`
5. Parità: `None` (nessuna)
6. Bit di stop: `1`
7. Unit ID: `20` (predefinito)
8. Intervallo di aggiornamento: `5-600` secondi

**Come trovare il dispositivo seriale:**
```bash
ls /dev/tty* | grep -E "USB|AMA"
# Common paths: /dev/ttyUSB0, /dev/ttyAMA0, /dev/ttyS0
```

**Nota:** Home Assistant deve avere il permesso di usare la porta seriale (con Docker o una macchina virtuale può servire la modalità host o l'assegnazione del dispositivo).

#### Opzioni Modbus

Impostazioni → Dispositivi e servizi → Kronoterm → **Configura** (solo per le configurazioni Modbus):

- **Intervallo di scansione**: 5-600 secondi
- **Moltiplicatore energia termica**: `auto`, `0.1` o `1.0`

**Scala automatica dell'energia termica.** Alcuni controllori contano l'energia termica (registri 2363/2364) in kWh, altri in decimi di kWh. Con `auto` l'integrazione confronta il rapporto tra energia termica ed elettrica totali con lo SCOP e sceglie il moltiplicatore che corrisponde entro il 5% per tre aggiornamenti di fila (servono almeno 10 kWh di energia elettrica e uno SCOP tra 1 e 10). La scelta viene salvata e non cambia mai da sola. Finché non è stata fatta, il sensore dell'energia termica non ha valore. Se resta così, imposta il moltiplicatore a mano: la scelta manuale non ha bisogno dello SCOP.

**I sensori dell'energia dopo l'aggiornamento.** Con il Modbus i totali elettrico e termico erano scambiati e venivano letti solo i 16 bit bassi. Ora sono corretti, quindi entrambe le letture cambiano una volta; le statistiche già registrate non vengono riparate.

**Diagnostica.** **Scarica diagnostica** dà una fotografia dei registri e della scelta del moltiplicatore, senza credenziali né indirizzi. Per le configurazioni Modbus ci sono cinque sensori di connessione (stato, trasporto, profilo, ultimo aggiornamento, tempo di risposta), disattivati in partenza.

## Differenze principali: Cloud API e Modbus

| Caratteristica | Cloud API | Modbus TCP | Modbus RTU |
|---------|-----------|------------|------------|
| **Collegamento** | Serve Internet | Rete locale (adattatore) | Seriale diretto (RS485) |
| **Velocità** | 5 min predefinito, almeno 30s | 5-600s configurabile | 5-600s configurabile |
| **Affidabilità** | Dipende dal cloud | Collegamento diretto | Collegamento diretto |
| **Hardware** | Nessuno | Da RS485 a Ethernet | Adattatore RS485 USB/GPIO |
| **Entità climate** | Limitate | Supporto completo (4 entità) | Supporto completo (4 entità) |
| **Sensori** | ~80 entità, secondo cosa pubblica il cloud | ~120 entità | ~120 entità |
| **Funziona senza Internet** | ❌ No | ✅ Sì | ✅ Sì |

## Funzioni avanzate

### Supporto del controllore TT3000
L'integrazione riconosce da sola il tipo di controllore (TT3000 o TT4000) e carica l'elenco di registri adatto:
- **TT3000**: elenco ridotto, con oltre 100 sensori
- **TT4000**: elenco esteso, con oltre 120 sensori
- **Riconoscimento automatico**: non c'è niente da configurare, funziona subito

**Nota**: i controllori TT3000 possono avere registri diversi (per esempio, senza gli interruttori per l'antilegionella o la circolazione dell'acqua sanitaria).

### Aggiornamento immediato degli interruttori (Modbus)
Quando tocchi un interruttore con il Modbus, l'interfaccia si aggiorna **subito**, senza aspettare la lettura successiva:
- Riscontro visivo immediato
- Dati interni aggiornati dopo che la scrittura è riuscita
- Nessun ritardo tra il tocco e la risposta dell'interfaccia

### Resistenza ai problemi del cloud
I problemi temporanei di collegamento vengono gestiti con nuovi tentativi automatici:
- Accesso: fino a 3 tentativi (dopo 1.5s e 3s, oppure dopo 5s e 15s se il cloud ha interrotto il collegamento)
- Al massimo 2 richieste insieme, per non sovraccaricare il cloud
- Una pagina che non risponde conserva i suoi ultimi dati validi per 3 aggiornamenti
- Nuovi accessi distanziati di almeno 2 minuti, fino a 30 minuti finché i problemi durano
- Pausa di 15 minuti se il cloud non è raggiungibile all'accesso durante l'avvio
- Passaggio automatico da un metodo di accesso all'altro

### Cambiare tipo di collegamento
Puoi passare da Cloud API a Modbus e viceversa senza perdere lo storico delle entità:
1. Impostazioni → Dispositivi e servizi → Kronoterm
2. Premi **Riconfigura**
3. Scegli il nuovo tipo di connessione
4. ID delle entità, storico e riferimenti nelle dashboard restano tutti

### Quale temperatura mostrano le entità climate
Le entità climate del Modbus scelgono da sole il sensore di temperatura:
- **Priorità 1**: temperatura del termostato (temperatura ambiente)
- **Priorità 2**: temperatura del circuito (in uscita)
- **Risultato**: per ogni circuito vedi la temperatura più utile

Esempio:
- Circuito 1 (senza termostato): mostra la temperatura in uscita dal circuito (38.9°C)
- Circuito 2 (con termostato): mostra la temperatura ambiente (23.2°C) ✨

### Registri scrivibili
Con il Modbus si può scrivere direttamente nei registri:
- Temperature impostate, tramite le entità climate
- Scostamenti di temperatura, tramite le entità number
- Comandi del sistema, tramite le entità switch

## Risoluzione dei problemi

### L'integrazione non compare
- Controlla che i file siano in `custom_components/kronoterm/`
- Riavvia Home Assistant
- Guarda i log: Impostazioni → Sistema → Log

### Problemi con la Cloud API
- Controlla che le credenziali siano quelle dell'app Kronoterm per telefono
- Controlla il collegamento a Internet
- Alcuni sensori possono risultare non disponibili: vedi [Accesso al cloud negato](#accesso-al-cloud-negato-dal-23122026)

### "Server disconnected" nel log
Il cloud ha chiuso il collegamento senza rispondere. Tende a farlo quando riceve molte richieste o molti accessi ravvicinati.
- L'integrazione smette di fare richieste per quell'aggiornamento, conserva gli ultimi dati validi per 3 aggiornamenti e rifà l'accesso solo dopo una pausa.
- Se succede all'accesso mentre l'integrazione parte, **per 15 minuti non viene fatta nessuna chiamata**, poi riprova una volta. Il log dice `Kronoterm cloud not reachable, next attempt in … s`. Aspetta: riavviare Home Assistant azzera la pausa e manda nuovi accessi, e questo può far durare di più il blocco.
- Evita intervalli di aggiornamento brevi e altri programmi che usano lo stesso account nello stesso momento. I 5 minuti predefiniti sono una buona scelta.
- Dalla v1.24.10 le richieste al cloud usano uno `User-Agent` simile a quello di un browser (`Mozilla/5.0`). È una precauzione: non è dimostrato che quello precedente causasse le disconnessioni. Non c'è niente da configurare.

### Leggere il log
*Impostazioni → Sistema → Log*, cerca `kronoterm`.

| Messaggio | Significato |
|---|---|
| `The Kronoterm cloud denies access to page 'main'` | La pagina principale è rifiutata. Ripetuto al massimo ogni 6 ore |
| `Kronoterm page 'main' is available again` | La pagina funziona di nuovo |
| `Kronoterm pages not available, last valid data kept…` | Alcune pagine non hanno risposto in questo aggiornamento; segue il motivo |
| `Kronoterm cloud not reachable, next attempt in … s` | Pausa dopo che l'accesso non è riuscito a raggiungere il cloud |
| `Kronoterm alarms page not available` | Non hanno risposto solo gli allarmi; prossimo tentativo dopo 30 minuti |
| `Invalid Kronoterm cloud credentials` | Nome utente o password sbagliati |

Per avere più dettagli, aggiungi questo a `configuration.yaml` e riavvia. Togli i dati personali prima di condividere il log.

```yaml
logger:
  logs:
    custom_components.kronoterm: debug
```

### La scheda non si aggiorna
Dopo un aggiornamento il browser può conservare la scheda vecchia:
1. **Riavvia Home Assistant**: ricaricare l'integrazione non basta.
2. Ricarica la pagina con **Ctrl+F5** (**Cmd+Maiusc+R** su Mac).
3. C'è ancora quella vecchia? Nelle impostazioni del browser cancella i dati del sito per l'indirizzo del tuo Home Assistant, poi rifai l'accesso.
4. Nell'app di Home Assistant per telefono, azzera la cache del frontend dalle impostazioni dell'app (app Companion, sezione debug / risoluzione dei problemi), poi chiudi e riapri l'app.

Per sapere quale versione è caricata, apri `http://<your-home-assistant>:8123/kronoterm_static/kronoterm-schedule-card.js` (al posto di `<your-home-assistant>` metti l'indirizzo del tuo Home Assistant) e cerca `CARD_VERSION` vicino all'inizio: deve essere uguale alla versione dell'integrazione.

### Il collegamento Modbus non riesce
- Controlla che l'indirizzo IP sia giusto
- Controlla che la porta 502 sia raggiungibile (firewall)
- Controlla che l'Unit ID sia 20 (predefinito)
- Prova a fare un ping all'indirizzo IP della pompa di calore

### Entità non disponibili
- **Cloud API**: alcuni registri non sono disponibili dal cloud (è normale)
- **Cloud API, "Access denied" nel log**: il cloud rifiuta la sua pagina principale. In [Accesso al cloud negato](#accesso-al-cloud-negato-dal-23122026) trovi cosa funziona ancora, cosa no e perché
- **Cloud API, interruttore "sconosciuto"** (per esempio antilegionella o circolazione dell'acqua calda): il cloud non pubblica quel dato per il tuo account, quindi lo stato reale non è noto
- **Circuiti non installati**: le loro temperature non sono disponibili perché il cloud comunica circa -60 °C quando manca la sonda
- **Modbus**: controlla il collegamento di rete e l'Unit ID
- Usa **Riconfigura** per aggiornare il collegamento

## Contribuire

I contributi sono benvenuti:
1. Crea un fork del repository
2. Crea un branch per la tua modifica
3. Invia una pull request

**Segnalazione di problemi**: apri una issue con:
- Versione di Home Assistant
- Versione dell'integrazione
- Tipo di collegamento (Cloud API / Modbus)
- Righe del log che riguardano il problema

## Riconoscimenti

- Integrazione originale: [Favio25](https://github.com/Favio25)
- Manutenzione di questo fork: [Tiziano Cassone (@wifi75)](https://github.com/wifi75)
- Supporto Modbus TCP ed entità climate: contributi della comunità
- Basata sulla documentazione ufficiale dei registri Kronoterm

## Licenza

Questo progetto è distribuito con licenza MIT: i dettagli sono nel file [LICENSE](LICENSE).

## Avvertenza

Questa integrazione non è ufficialmente approvata da Kronoterm. La usi a tuo rischio.

---

**Modelli supportati**: tutte le pompe di calore Kronoterm con interfaccia Modbus TCP  
**Versione di Home Assistant**: 2023.1.0 o successiva  
**Versione di Python**: 3.11+
