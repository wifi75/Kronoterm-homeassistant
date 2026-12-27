# Schede Kronoterm per Home Assistant

[English](README.en.md) · **Italiano** · [Deutsch](README.de.md) · [Slovenščina](README.sl.md) · [Français](README.fr.md) · [Español](README.es.md)

L'integrazione include **sei tipi di scheda**, otto schede in una dashboard completa. Sono fatte come il portale Kronoterm, così trovi le stesse cose negli stessi posti. Non devi scaricare niente né aggiungere risorse: si installano insieme all'integrazione.

## Le sei schede a colpo d'occhio

Queste sono le schede che l'integrazione aggiunge a Home Assistant, con il nome esatto che trovi in *Aggiungi scheda*.

| Anteprima | Nome nell'elenco delle schede | Tipo YAML | A cosa serve |
| --- | --- | --- | --- |
| <img src="../images/cards/thumb-base.png" alt="Anteprima della scheda Kronoterm - Base" width="180"> | **[Kronoterm - Base](#1-scheda-base-scheda-principale)** | `custom:kronoterm-base-card` | La scheda principale: tutto l'impianto in un disegno animato, con temperature, frequenza dell'inverter, consumo e grafico delle ultime 24 ore. |
| <img src="../images/cards/thumb-system.png" alt="Anteprima della scheda Kronoterm - controllo del sistema" width="180"> | **[Kronoterm - controllo del sistema](#2-scheda-sistema-come-controllo-del-sistema-del-portale)** | `custom:kronoterm-system-card` | Cosa sta facendo la pompa adesso, mandata, ritorno e pressione, e lo stato di serbatoio, pavimento e acqua calda. |
| <img src="../images/cards/thumb-control-floor.png" alt="Anteprima della scheda Kronoterm - comandi circuito" width="180"> | **[Kronoterm - comandi circuito](#3-scheda-comandi-riscaldamento-a-pavimento-come-la-pagina-base-del-portale)** | `custom:kronoterm-control-card`<br>richiede `circuit: floor` o `circuit: dhw` | Temperatura impostata, scostamenti Comfort ed Eco e modo OFF / AUTO / ON di un circuito. Capitolo: [pavimento](#3-scheda-comandi-riscaldamento-a-pavimento-come-la-pagina-base-del-portale), [acqua calda](#4-scheda-comandi-acqua-calda-sanitaria). |
| <img src="../images/cards/thumb-shortcuts.png" alt="Anteprima della scheda Kronoterm - scorciatoie" width="180"> | **[Kronoterm - scorciatoie](#5-scheda-scorciatoie-come-scorciatoie-del-portale)** | `custom:kronoterm-shortcuts-card` | Pulsanti rotondi per accendere o spegnere la pompa, antilegionella, riscaldamento rapido dell'acqua, circolazione e fonti di calore. |
| <img src="../images/cards/thumb-schedule.png" alt="Anteprima della scheda Kronoterm - orari" width="180"> | **[Kronoterm - orari](#6-scheda-orari-riscaldamento-a-pavimento)** | `custom:kronoterm-schedule-card`<br>richiede `circuit: floor` o `circuit: dhw` | L'orario settimanale di un circuito, con modifica guidata (solo Cloud). Capitolo: [pavimento](#6-scheda-orari-riscaldamento-a-pavimento), [acqua calda](#7-scheda-orari-acqua-calda-sanitaria). |
| <img src="../images/cards/thumb-compressor.png" alt="Anteprima della scheda Kronoterm - compressore" width="180"> | **[Kronoterm - compressore](#8-scheda-compressore)** | `custom:kronoterm-compressor-card` | Carico, consumo, cicli, frequenza dell'inverter e sbrinamenti degli ultimi 6 giorni. |

> **Tutte e sei arrivano con l'integrazione:** non c'è altro da installare. Per trovarle apri *Modifica dashboard → Aggiungi scheda* e cerca "Kronoterm". Dopo un aggiornamento riavvia Home Assistant e ricarica la pagina del browser con **Ctrl+Maiusc+R** (Ctrl+Shift+R); nell'app per telefono, azzera la cache del frontend dalle impostazioni dell'app. Le anteprime usano dati di esempio; quella del compressore mostra solo la parte alta della scheda.

## Prima di iniziare

1. Aggiorna l'integrazione all'ultima versione da HACS.
2. **Riavvia Home Assistant.**
3. Ricarica la pagina del browser con **Ctrl+F5** (altrimenti il browser può mostrare ancora la scheda vecchia).
4. Aggiungi le schede: vedi [Come aggiungere le schede alla dashboard](#come-aggiungere-le-schede-alla-dashboard).

> Gli orari funzionano **solo con la connessione Cloud** (il Modbus non ha registri per le fasce orarie). Le altre schede funzionano con entrambe le connessioni.

Le entità (temperature, scostamenti, modi, interruttori) vengono **trovate in automatico**. Ogni scheda accetta anche chiavi facoltative per indicare un'entità precisa se la ricerca automatica non basta.

## Come aggiungere le schede alla dashboard

1. **Installa l'integrazione.** Con HACS: *HACS → ⋮ → Archivi digitali personalizzati*, aggiungi `https://github.com/wifi75/Kronoterm-homeassistant` (categoria *Integrazione*), poi cerca "Kronoterm" e scaricala. A mano: scarica `kronoterm.zip` dall'[ultima versione](https://github.com/wifi75/Kronoterm-homeassistant/releases/latest) ed estrailo in `config/custom_components/kronoterm`.
2. **Riavvia Home Assistant** e, la prima volta, aggiungi l'integrazione in *Impostazioni → Dispositivi e servizi*.
3. **Ricarica la pagina con Ctrl+F5** (Cmd+Maiusc+R su Mac).
4. Apri la dashboard e scegli **Modifica dashboard** (la matita in alto a destra), poi **Aggiungi scheda**.
5. **Cerca "Kronoterm"** e scegli una scheda. La scheda Base ha un editor visuale, con l'anteprima. Le altre non ce l'hanno: si apre l'editor YAML già compilato. Per l'acqua calda cambia `circuit: floor` in `circuit: dhw`.
6. Oppure scegli **Manuale** e incolla uno dei blocchi qui sotto. Poi **Salva**, e ripeti per ogni scheda.

**Ordine consigliato:** Base, sistema, comandi pavimento, comandi acqua calda, scorciatoie, orari pavimento, orari acqua calda, compressore. Prima la scheda Base, che riassume tutto l'impianto, poi cosa sta facendo la pompa nel dettaglio, poi i comandi di tutti i giorni, poi gli orari e per ultimo lo storico del compressore, che è la scheda più alta. Questa guida segue lo stesso ordine.

`circuit` è obbligatorio per le schede comandi e orari (`floor` o `dhw`); `title` è sempre facoltativo. Le altre chiavi sono nel capitolo di ogni scheda.

```yaml
# 1 - Base (scheda principale)
type: custom:kronoterm-base-card
style: mista
```

```yaml
# 2 - Sistema
type: custom:kronoterm-system-card
title: Pompa di calore
show_reservoir: true
```

```yaml
# 3 - Comandi riscaldamento a pavimento
type: custom:kronoterm-control-card
circuit: floor
title: Riscaldamento a pavimento
```

```yaml
# 4 - Comandi acqua calda
type: custom:kronoterm-control-card
circuit: dhw
title: Acqua calda sanitaria
```

```yaml
# 5 - Scorciatoie
type: custom:kronoterm-shortcuts-card
title: Scorciatoie
```

```yaml
# 6 - Orari riscaldamento a pavimento
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

```yaml
# 7 - Orari acqua calda
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

```yaml
# 8 - Compressore
type: custom:kronoterm-compressor-card
title: Compressore
```

## 1. Scheda Base (scheda principale)

Tutto l'impianto a colpo d'occhio: la casa, l'unità esterna, il bollitore e il pavimento, animati secondo quello che sta facendo la pompa. I numeri sono quelli veri dei tuoi sensori; il disegno intorno è decorativo.

![Scheda Base, aspetto "mista"](../images/base.png)

```yaml
type: custom:kronoterm-base-card
style: mista
```

**Opzioni** (tutte facoltative):

| Opzione | Valori | Predefinito | Cosa fa |
| --- | --- | --- | --- |
| `style` | `mista`, `fedele`, `schema` | `mista` | aspetto del disegno |
| `unit_color` | `grigio`, `bianco`, `antracite` oppure `"#rrggbb"` | `grigio` | colore dell'unità esterna |
| `solar_panels` | `true`, `false` | `false` | pannelli fotovoltaici disegnati sul tetto (solo `fedele` e `mista`) |
| `pv_entity` | entità | nessuna | sensore della potenza prodotta, in W o kW: mentre producono la scheda mostra la potenza e anima i pannelli. Senza `solar_panels: true` non ha effetto |
| `quick_switch` | `true`, `false` | `true` | pulsante tavolozza in alto a destra |
| `title` | testo | nessuno | prende il posto dello stato, che passa sotto |
| `status_entity` | entità | automatica | sensore *Funzione della pompa adesso* |
| `power_entity` | entità | automatica | un tuo sensore di potenza elettrica, in W o kW (contatore, pinza amperometrica o presa): prende il posto del consumo Kronoterm |
| `outdoor_temp_entity` | entità | automatica | un tuo sensore di temperatura esterna, in °C o °F (mostrato in °C): prende il posto del valore Kronoterm |
| `consumption_chart` | `true`, `false` | `true` | grafico dei consumi delle ultime 24 ore, sotto i numeri |
| `chart_style` | `curva`, `barre`, `striscia` | `curva` | stile di quel grafico |

**I tre aspetti**

- `mista` - casa in sezione, con l'unità fuori, il bollitore nel locale tecnico e il pavimento riscaldato in soggiorno; tutti i numeri sono sotto.
- `fedele` - la casa vista dall'alto in assonometria, con i numeri intorno.
- `schema` - schema dell'impianto: unità, tubi, bollitore e strati del pavimento riscaldato.

| `fedele` | `mista` | `schema` |
| --- | --- | --- |
| <img src="../images/base/base-fedele.png" alt="Scheda Base, aspetto 'fedele', di giorno" width="250"> | <img src="../images/base/base-giorno.png" alt="Scheda Base, aspetto 'mista', di giorno" width="250"> | <img src="../images/base/base-schema.png" alt="Scheda Base, aspetto 'schema', di giorno" width="250"> |

**Giorno e notte**

Il cielo, e la luce sulla casa e sul terreno, cambiano con l'ora del giorno in tutti e tre gli aspetti. Le fasi sono quattro:

- **alba**, rosa, da 40 minuti prima a 40 minuti dopo il sorgere del sole;
- **giorno**, azzurro con sole e nuvole;
- **tramonto**, arancione, da 40 minuti prima a 40 minuti dopo il calare del sole;
- **notte**, scuro con luna e stelle.

Gli orari del sole arrivano da `sun.sun`, nel fuso orario di Home Assistant. Senza `sun.sun` la scheda usa le 7:30 e le 17:30. Non c'è niente da impostare, e il meteo non è mostrato.

| Giorno | Tramonto | Notte |
| --- | --- | --- |
| <img src="../images/base/base-giorno.png" alt="Scheda Base di giorno: cielo azzurro con sole e nuvole" width="250"> | <img src="../images/base/base-alba-tramonto.png" alt="Scheda Base al tramonto: cielo arancione e viola, sole basso" width="250"> | <img src="../images/base/base-notte.png" alt="Scheda Base di notte: cielo scuro con luna e stelle" width="250"> |

**Colore dell'unità.** `grigio` (fianco grigio chiaro, frontale antracite) è quello predefinito. `bianco` e `antracite` sono solo esempi, non i colori ufficiali del produttore. Per un altro colore scrivi il codice esadecimale **tra virgolette**: senza, YAML legge `#` come un commento. Un codice non valido vale come `grigio`.

```yaml
# aggiungi queste righe alla scheda
style: schema
unit_color: "#6f8a7a"
quick_switch: false
```

**Pannelli solari**

Con `solar_panels: true` sul tetto ci sono i pannelli, luminosi di giorno e scuri di notte. In `schema` non c'è un tetto, quindi l'opzione lì non cambia niente. Se aggiungi `pv_entity`, quando la produzione supera 20 W un cartellino sopra il tetto mostra la potenza (`FV 850 W`, `FV 3,4 kW`) con una piccola barra, i raggi del sole arrivano sui pannelli, un riflesso li attraversa e delle scintille scendono lungo il tetto fino al quadro elettrico della casa. Con più potenza le scintille sono più fitte e più veloci e il bagliore è più forte; la scala è fissa, piena a 6 kW. Con meno di 20 W, senza un numero o con un'unità diversa da W e kW non c'è il cartellino e i pannelli stanno fermi.

| Molta produzione, 3,4 kW | Poca produzione, 0,4 kW |
| --- | --- |
| <img src="../images/base/base-solare-produzione.png" alt="Scheda Base con i pannelli solari: cartellino FV 3,4 kW, raggi di sole e scintille fitte" width="320"> | <img src="../images/base/base-solare-poca.png" alt="Scheda Base con i pannelli solari: cartellino FV 400 W, barra corta e poche scintille" width="320"> |

Il flusso in movimento, a 3,4 kW:

<img src="../images/base/base-solare-flusso.webp" alt="Animazione della scheda Base: le scintille scendono dai pannelli solari al quadro elettrico della casa" width="420">

```yaml
# aggiungi queste righe alla scheda
solar_panels: true
pv_entity: sensor.fotovoltaico_potenza
```

**Un tuo sensore dei consumi.** Con `power_entity` il riquadro *Consumo* mostra il tuo sensore al posto del valore Kronoterm; passandoci sopra si legge "da sensore proprio". Se il sensore non ha un numero valido, torna da solo il valore Kronoterm.

```yaml
# aggiungi questa riga alla scheda
power_entity: sensor.contatore_potenza
```

**Un tuo sensore della temperatura esterna.** Con `outdoor_temp_entity` la temperatura esterna arriva dal tuo sensore, con la stessa indicazione "da sensore proprio". Un valore in °F è convertito in °C. Senza un numero valido, o con un'altra unità, torna da solo il valore Kronoterm.

```yaml
# aggiungi questa riga alla scheda
outdoor_temp_entity: sensor.termometro_esterno
```

**Consumi delle ultime 24 ore**

Sotto i numeri, in tutti e tre gli aspetti, un grafico mostra quanto ha consumato la pompa nelle ultime 24 ore e quando ci sono stati i picchi. `chart_style` sceglie uno di tre stili:

- `curva` - una curva dai colori freddi a quelli caldi, con potenza e ora del picco più alto, ora degli altri picchi, media ed energia stimata;
- `barre` - una barra ogni 15 minuti, verde, gialla, e rossa oltre il 70% del massimo, con la media tratteggiata;
- `striscia` - l'energia stimata e i tre picchi più alti con ora e potenza, una striscia di colore delle 24 ore e sotto una piccola curva.

| `curva` | `barre` | `striscia` |
| --- | --- | --- |
| <img src="../images/base/base-consumi-curva.png" alt="Scheda Base, grafico 'curva': curva colorata con il picco di 2,4 kW alle 07:40" width="250"> | <img src="../images/base/base-consumi-barre.png" alt="Scheda Base, grafico 'barre': barre verdi, gialle e rosse con la linea della media" width="250"> | <img src="../images/base/base-consumi-striscia.png" alt="Scheda Base, grafico 'striscia': 19 kWh, tre picchi numerati, striscia di colore e curva" width="250"> |

```yaml
# aggiungi questa riga alla scheda
chart_style: barre
```

Con `consumption_chart: false` il grafico non si vede.

- **Dati:** lo storico che Home Assistant conserva per il sensore usato da *Consumo* (`power_entity` se lo imposti, altrimenti quello Kronoterm), in W o kW. Si rilegge circa ogni 5 minuti. Ogni punto è il valore più alto di 5 minuti (15 nelle barre e nella striscia).
- **Energia (kWh):** è una stima ricavata dalla potenza, non la lettura di un contatore.
- **Picchi:** al massimo tre, distanti almeno 45 minuti e sopra il 60% del massimo. Se due scritte si sovrapporrebbero, una non si mostra.
- **Leggere un valore:** passa il puntatore o il dito sul grafico, oppure selezionalo con Tab e usa le frecce (Pag su e Pag giù spostano di un'ora, Esc chiude).
- **Senza storico:** se il sensore è escluso dal recorder, ha meno di 6 valori in 24 ore o un'altra unità, il grafico non c'è. Con meno di 20 ore di dati compare "dati parziali".
- **Dalla tavolozza** puoi accendere o spegnere il grafico e cambiarne lo stile; come le altre scelte della tavolozza, vale per il tuo utente di Home Assistant, su tutti i tuoi dispositivi.

**Come scegliere aspetto e colore**

- **Dall'editor:** *Modifica dashboard*, poi la matita della scheda. Scegli l'aspetto dalle miniature e il colore dai pallini o con il campo esadecimale. Sotto ci sono il sensore dei consumi, quello della temperatura esterna, l'interruttore *Pannelli FV* e, con i pannelli accesi, il sensore di produzione. Vale per tutti.
- **Dalla scheda:** il pulsante tavolozza in alto a destra apre le stesse scelte: aspetto, colore, interruttore *Pannelli FV*, interruttore *Consumi 24 ore* con i tre stili del grafico, e tre menu con i sensori di Home Assistant: *Sensore consumi*, *Sensore temperatura esterna* e, con i pannelli accesi, *Sensore produzione FV*. *Predefinito Kronoterm* torna al valore Kronoterm, *Nessuno* toglie il sensore di produzione. La scelta è salvata **sul server di Home Assistant, per l'utente collegato**, e vince sulla configurazione. Si toglie tornando al valore configurato. Le scelte della tavolozza restano anche se modifichi altre opzioni della scheda; un valore scritto nell'editor o nello YAML vince per quell'opzione. Un valore scelto nell'editor toglie subito, per il tuo utente, la scelta della tavolozza che lo copriva, anche se poi annulli la modifica. Le schede Base dello stesso utente condividono queste scelte per le opzioni configurate con lo stesso valore. Con `quick_switch: false` il pulsante sparisce e le scelte salvate non contano. Mentre modifichi la dashboard la scheda mostra sempre la configurazione.

**Dove sono salvate le scelte della tavolozza**

- **Restano** dopo aggiornamenti, riavvii e pulizia della cache del browser o dell'app, e ti seguono su ogni dispositivo in cui entri con lo **stesso utente di Home Assistant** (app sul telefono e browser). Un altro dispositivo le riceve quando torni sulla scheda, e comunque entro circa 5 minuti se è visibile.
- **Ogni scelta si salva da sola.** Il pulsante **Salva** la scrive subito, la rilegge dal server e dice **Salvato su Home Assistant ✓** oppure **Non riesco a salvare** con il motivo; in quel caso il pulsante diventa **Riprova**. Senza connessione la scelta resta sul dispositivo e parte più tardi.
- **Il punto accanto al titolo** è verde quando tutto è sul server (*Sincronizzato* con l'ora), arancione quando una scelta non è ancora salvata, rosso quando il server non si raggiunge.
- **Utenti diversi hanno scelte diverse.** Un tablet a parete con un suo utente ha le sue.

> **Per condividere le scelte con tutti gli utenti** premi **Copia configurazione**, poi *Modifica dashboard* → matita della scheda → *Mostra editor di codice*, sostituisci il testo con quello copiato e salva. La scheda non cambia mai da sola la configurazione della dashboard.

<img src="../images/base/base-tavolozza.png" alt="Tavolozza della scheda Base: aspetti, colori, interruttore dei pannelli, lo stato della sincronizzazione e i pulsanti Salva e Copia configurazione" width="420">

**Cosa mostra ogni elemento e cosa gli serve**

Un elemento senza la sua entità, o un numero senza valore, non si vede: nessun riquadro vuoto.

| Elemento | Cosa mostra | Entità (chiave) |
| --- | --- | --- |
| Titolo | cosa sta facendo la pompa | `working_function`, `defrost_status` |
| *Accesa* / *Spenta* | pompa accesa o spenta | `heatpump_switch`; se lo stato non è noto, la funzione della pompa |
| *Riscald.*, *Acqua* | la funzione in corso, una alla volta | `working_function` |
| *Sbrin.* | sbrinamento in corso | `defrost_status` |
| *Allarmi* | rosso con un avviso, un errore o un allarme | `error_warning`, `cloud_error` |
| *Cloud* | il modulo cloud della pompa è collegato (solo Cloud) | `cloud_module_connection` |
| Temperatura esterna | aria fuori | `temperature_outside`; `outdoor_temp_entity` ha la precedenza |
| Pavimento | temperatura misurata e quella a cui punta la pompa | climate `loop_1_temperature`, `loop_1_room_current_setpoint` o `loop_1_current_setpoint` |
| *mandata* (sotto il pavimento) | temperatura dell'acqua in ingresso al circuito del pavimento | `loop_1_inlet_temperature` (*Circuito 1 · Temperatura ingresso*) |
| Acqua calda | lo stesso, per il bollitore | climate o sensore `dhw_temperature`, `dhw_current_setpoint` |
| Inverter | frequenza del compressore in Hz | `inverter_frequency` |
| Consumo | potenza elettrica adesso | `current_heating_cooling_power`, oppure potenza resa ÷ COP; `power_entity` ha la precedenza |
| Gas in uscita | gas che esce dal compressore, **non acqua** | `temperature_compressor_outlet` |

**Animazioni**

- **Acqua calda:** si accendono i tubi verso il bollitore e la serpentina. **Riscaldamento:** i tubi verso il pavimento e il pavimento. Uno solo alla volta, perché la pompa fa una cosa alla volta.
- **Aria e lamelle** si muovono quando il compressore gira (`compressor_running`). La velocità segue la frequenza dell'inverter.
- **Sbrinamento:** in tutti gli aspetti l'unità si copre di brina, con vapore e gocce. Non è un aspetto da scegliere: compare da solo.
- **Pannelli fotovoltaici:** raggi di sole, riflesso e un flusso di scintille verso la casa quando `pv_entity` dice che stanno producendo, più vivaci con più potenza.
- **Cielo:** alba, giorno, tramonto e notte, vedi *Giorno e notte* qui sopra.
- Se il dispositivo chiede di ridurre le animazioni, tutto resta fermo; il cartellino del fotovoltaico con la potenza rimane, e il grafico compare senza effetto d'ingresso.

La scena dello sbrinamento:

<img src="../images/base/base-sbrinamento.png" alt="Scheda Base durante uno sbrinamento: l'unità esterna è coperta di brina, con gocce e ghiaccioli" width="420">

Se un circuito non esiste (per esempio l'acqua calda), sparisce anche dal disegno.

La scheda è sempre scura, anche con un tema chiaro.

## 2. Scheda sistema (come *Controllo del sistema* del portale)

- **Testata:** cosa sta facendo la pompa, con un'icona animata: rubinetto con **goccia che cade** per l'acqua calda, pavimento con calore che sale per il riscaldamento. Sotto, in tre colonne: **Mandata** e **Ritorno** (sensori Cloud `hp_outlet_temperature` / `hp_inlet_temperature`) e **Pressione** del sistema. Con `title` lo stato passa sotto il titolo.
- **Riquadri** (serbatoio, pavimento, acqua calda): modo, livello in uso, pompa di circolazione (gira quando è in funzione), temperatura misurata e calcolata. Il pavimento mostra anche la temperatura di mandata del circuito. Il serbatoio mostra la temperatura misurata se ha una sonda; altrimenti mostra quella calcolata, con la scritta `calc.`, e *N/A* solo se mancano tutte e due.

![Scheda sistema](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Chiavi facoltative:**

- `title` - titolo della scheda
- `show_reservoir` - `false` nasconde il serbatoio
- `status_entity` - sensore *Funzione della pompa adesso*

## 3. Scheda comandi: riscaldamento a pavimento (come la pagina *Base* del portale)

Una scheda per circuito, con le stesse quattro caselle del portale:

- **Temperatura impostata** con le frecce su/giù (0,1 °C pavimento, 1 °C acqua calda).
- **Scostamenti Comfort ed ECO** con le frecce.
- **Temperatura impostata calcolata:** il valore a cui la pompa punta adesso, con il livello in uso (N, corona, foglia) oppure OFF. È colorata in base al livello: Comfort arancione, Eco verde, Normal azzurro.
- **Modo OFF / AUTO / ON:** OFF rosso, AUTO ocra, ON verde. Solo il modo in uso è riempito con il suo colore; gli altri due restano spenti.

**Cosa significano OFF / AUTO / ON**

- **AUTO** - il circuito segue gli orari e applica gli scostamenti Comfort/ECO alla temperatura impostata.
- **ON** - sempre acceso, alla temperatura impostata (gli orari vengono ignorati).
- **OFF** - sempre spento.

Le modifiche partono circa un secondo dopo l'ultimo tocco (tanti tocchi inviano un solo comando). Passare a OFF chiede conferma in un pannello sopra la scheda, con **Spegni** e **Annulla**: non parte niente finché non premi **Spegni**. Funziona anche nell'app di Home Assistant.

![Scheda comandi - pavimento](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Chiavi facoltative:**

- `title` - titolo della scheda
- `normal_entity` - entità climate del circuito
- `comfort_offset_entity` - scostamento Comfort (number)
- `eco_offset_entity` - scostamento Eco (number)
- `current_setpoint_entity` - sensore della temperatura calcolata
- `schedule_entity` - sensore dell'orario (per conoscere il livello in uso)

## 4. Scheda comandi: acqua calda sanitaria

La stessa scheda del [capitolo 3](#3-scheda-comandi-riscaldamento-a-pavimento-come-la-pagina-base-del-portale), con le stesse caselle e le stesse chiavi facoltative, per il circuito dell'acqua calda.

![Scheda comandi - acqua calda](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

## 5. Scheda scorciatoie (come *Scorciatoie* del portale)

Pulsanti rotondi, blu quando sono attivi. Un pulsante compare **solo se esiste l'entità corrispondente** nel tuo impianto:

- Accendi / spegni la pompa di calore (prima di spegnere, un pannello sopra la scheda chiede conferma con **Spegni** e **Annulla**; funziona anche nell'app di Home Assistant. L'accensione è immediata)
- Antilegionella
- Rapido riscaldamento dell'acqua
- Circolazione dell'acqua sanitaria
- Modalità vacanza
- Fonte aggiuntiva e fonte di riserva
- Regime riscaldamento / OFF / raffrescamento (se esiste il selettore). Passare a OFF chiede conferma con lo stesso pannello sopra la scheda (**Metti su OFF** e **Annulla**); gli altri regimi partono subito.

![Scheda scorciatoie](../images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Chiavi facoltative:**

- `title` - titolo della scheda

## 6. Scheda orari: riscaldamento a pavimento

Mostra l'orario settimanale di un circuito e permette di modificarlo.

- **Testata:** icona animata a sinistra, titolo al centro, temperature sotto. L'icona si muove solo mentre quel circuito sta lavorando (pavimento: calore che sale; acqua: vapore che sale). Altrimenti è grigia e ferma.
- **Temperatura misurata e calcolata:** in due colonne, per esempio *Ambiente* 21,2 °C e *Impostata calcolata* 21,3 °C: la temperatura misurata adesso e quella a cui la pompa punta in questo momento (OFF in una pausa).
- **Legenda:** Comfort, Normal ed Eco con la loro **temperatura reale** (Normal = valore impostato; Comfort/Eco = Normal più lo scostamento). Il livello previsto dall'orario in questo momento è evidenziato e **lampeggia solo quando la pompa sta davvero lavorando su quel circuito**; in attesa resta segnato senza lampeggiare.
- **Sette barre da 24 ore**, una per giorno, con oggi evidenziato e un segno all'ora attuale.
- Pulsante **Modifica orari**: apre la finestra guidata.

![Scheda orari - riscaldamento a pavimento](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Chiavi facoltative:**

- `entity` - sensore dell'orario (trovato in automatico; serve solo se la ricerca non basta)
- `title` - titolo della scheda
- `status_entity` - sensore *Funzione della pompa adesso* (per l'icona animata)
- `normal_entity` - entità climate del circuito (temperatura impostata)
- `comfort_offset_entity` - entità dello scostamento Comfort
- `eco_offset_entity` - entità dello scostamento Eco
- `temperature_entity` - entità della temperatura misurata

## 7. Scheda orari: acqua calda sanitaria

La stessa scheda del [capitolo 6](#6-scheda-orari-riscaldamento-a-pavimento), con le stesse chiavi facoltative, per il circuito dell'acqua calda.

![Scheda orari - acqua calda](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

## Finestra di modifica

Si apre con **Modifica orari**. Passi: scegli i giorni (pulsanti rapidi *Lun–Ven*, *Sab–Dom*, *Tutti*), imposta fino a 3 fasce (da, a, livello con la sua temperatura), controlla l'anteprima e premi **Salva su Kronoterm**.

<img src="../images/schedule-edit.png" alt="Finestra di modifica" width="320">

- Quello che salvi **sostituisce tutto l'orario dei giorni scelti**; le ore non coperte da una fascia restano **spente**.
- Passi di 15 minuti; il portale ammette un numero massimo di cambi al giorno: la scheda rifiuta prima dell'invio ciò che il portale non accetterebbe.
- Orario di fine *00:00* significa mezzanotte (24:00).
- Una modifica fatta sul portale compare entro circa 10 minuti (con l'intervallo di aggiornamento predefinito). Per leggerla subito chiama `homeassistant.update_entity` sul sensore dell'orario: fallo prima di modificare da qui, perché il salvataggio sostituisce tutto il giorno.

## 8. Scheda compressore

Quanto lavora il compressore e quanto consuma, in un colpo d'occhio:

- testata con **Compressore in funzione** (o *fermo*) e la funzione in corso; l'icona è verde quando il compressore gira. Sotto, in tre colonne: temperatura di **Ingresso** e di **Uscita** del compressore e frequenza dell'**Inverter**
- **Carico del compressore** in percentuale, con un anello. Se il cloud non lo pubblica, l'anello mostra il **carico stimato** e il titolo lo dice: è la frequenza dell'inverter adesso, rispetto alla più alta degli ultimi giorni (almeno 100 Hz)
- **Cicli** del compressore nelle ultime 24 ore, con la durata media
- **Consumo istantaneo** (elettrico)
- **Potenza resa** (calore prodotto) e **COP istantaneo**, in una seconda riga, solo quando la pompa li pubblica: oggi il cloud non li pubblica, la connessione locale Modbus sì. Senza un valore i due riquadri sono nascosti, e tornano da soli
- ore di funzionamento e avvii in riscaldamento (contatore)
- un avviso quando è acceso uno dei due allarmi del compressore
- frequenza dell'inverter e sbrinamenti degli ultimi 6 giorni, e ore per fascia di frequenza (solo Cloud, vedi sotto)

> **Da dove arriva il consumo.** Con la connessione Cloud di norma l'integrazione lo calcola come *potenza resa ÷ COP*: è una stima, non il valore di un contatore. Quando il cloud rifiuta la pagina principale, è la potenza elettrica dell'inverter presa dalle Tendenze del portale, vecchia al massimo di 10 minuti.
>
> **In funzione o fermo.** Il compressore è in funzione quando il carico è sopra 0 %. Se il carico manca, la scheda usa il sensore *Compressore · In funzione*; se manca anche quello, dice solo cosa sta facendo la pompa.

![Scheda compressore](../images/compressor.png)

```yaml
type: custom:kronoterm-compressor-card
```

**Chiavi facoltative:**

- `title` - titolo della scheda
- `status_entity` - sensore *Funzione della pompa adesso* (se la funzione in corso non compare)
- `power_entity` - tuo sensore di potenza elettrica (contatore o presa misuratrice): ha la precedenza sul consumo Kronoterm, che torna se il tuo sensore non ha un numero valido in W o kW

**Frequenza dell'inverter e sbrinamenti**

Con la connessione Cloud la scheda mostra un grafico per giorno, oggi in alto, 6 giorni in tutto, da 0 a 24 h con una linea ogni ora.

- L'altezza è la **frequenza in Hz** (medie di 5 minuti, unite da una curva; la scala arriva a 100 Hz, o più su se serve) e il colore cambia con l'altezza, secondo la fascia: fino a 40 Hz, 40-70 Hz, oltre 70 Hz. La linea piatta a 0 vuol dire compressore fermo, il tratteggio grigio che non ci sono dati. Passa il mouse o il dito sul grafico per leggere ora e valore.
- Ogni **segno verde** è uno sbrinamento, sulla stessa scala delle ore: comincia all'ora di inizio ed è largo quanto è durato (un segno sottile se la fine non è nota).
- I tratti di **acqua sanitaria** sono colorati di azzurro nella curva, letti dallo storico del sensore *Funzione operativa* sugli ultimi 6 giorni (il registratore di Home Assistant deve conservarlo: con meno storico si colorano solo i giorni disponibili). La legenda mostra "acqua sanitaria" solo se ci sono questi tratti.
- Sotto **Ingresso** e **Uscita** una piccola nota dice che sono il *gas* del compressore, non acqua: il gas in uscita può arrivare a 100 °C e oltre.
- Il numero a destra dice quanti sbrinamenti sono **iniziati** quel giorno; uno a cavallo della mezzanotte è disegnato in tutti e due i giorni e contato nel primo. In alto a destra c'è il conteggio delle ultime 24 ore.
- La linea verticale nella riga di oggi è l'ora attuale.
- **non ancora letto** e **–** vogliono dire che il giorno non è ancora stato letto: lo storico viene salvato e ripristinato all'avvio, quindi dopo un riavvio c'è subito. Solo alla prima installazione va letto dal cloud, in circa un minuto; se il cloud non risponde, la lettura riprende all'aggiornamento successivo.

**Ore per frequenza**

Una barra per giorno, lunga 24 ore, con le ore passate in ogni fascia; a destra le ore totali di marcia e il numero di cicli. Un ciclo a cavallo della mezzanotte conta in tutti e due i giorni. Sotto, le ore delle ultime 24 ore.

Il cloud ha un punto ogni 5 minuti: una fermata o un avvio più breve può non vedersi. I dati arrivano dalle Tendenze del cloud, con i sensori *Compressore · Frequenza inverter (storico)* e *Ultimo sbrinamento*, trovati da soli. Senza il primo compare solo la linea del tempo degli sbrinamenti; senza tutti e due, nessuna sezione.

## Quando una scheda mostra N/A

**N/A** vuol dire che in questo momento il cloud non pubblica quel valore: la scheda non è guasta e non c'è niente da configurare. Il riquadro resta al suo posto e si riempie da solo quando il valore torna. Fanno eccezione potenza resa e COP nella scheda compressore: senza un valore sono nascosti. Nella testata delle schede un valore che manca è un trattino (**–**).

Dal 23/12/2026 il cloud Kronoterm rifiuta la sua pagina principale ad alcuni account. In questo caso:

- **Scheda compressore:** potenza resa e COP non compaiono, perché nessuna pagina del portale li contiene (la connessione locale Modbus li fornisce), e al posto del carico c'è la stima dalla frequenza dell'inverter. Stato, consumo, temperature, frequenza dell'inverter, ore e avvii continuano a funzionare.
- **Scheda sistema:** funzione in corso, temperature, modi e livelli continuano a funzionare. La pressione diventa **–** se il cloud non la pubblica da 6 ore. La pompa di circolazione dell'acqua calda può sembrare ferma, perché il suo stato non è noto.
- **Schede orari, comandi e scorciatoie:** continuano a funzionare. Nelle scorciatoie, il pulsante di una funzione di cui il cloud non pubblica lo stato resta attivo e funziona, ma non mostra lo stato reale (è «sconosciuto»).

I dettagli e l'elenco completo dei valori mancanti sono nel [README in italiano](../../README.it.md#accesso-al-cloud-negato-dal-23122026).

## Se qualcosa non compare

- Aspetto vecchio o scheda assente: aggiorna da HACS, riavvia Home Assistant, **Ctrl+F5**. Nell'app per telefono, azzera la cache del frontend dalle impostazioni dell'app.
- L'icona animata resta grigia: aggiungi `status_entity: sensor.…` con il sensore *Funzione della pompa adesso*.
- Manca una temperatura: aggiungi la chiave `*_entity` corrispondente (vedi chiavi facoltative).
- Manca un pulsante delle scorciatoie: il tuo impianto non ha quell'entità (per esempio la modalità vacanza esiste solo negli impianti con la sola acqua calda).

## Servizio per le automazioni

L'orario si può scrivere anche dalle automazioni con il servizio `kronoterm.set_schedule` (esempi nel README principale).

Per ricevere una notifica quando il compressore lavora per ore a carico alto, o parte e si ferma troppo spesso, importa il blueprint già pronto: vedi [Automazioni](../../README.it.md#automazioni) nel README in italiano.
