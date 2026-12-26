# Schede Kronoterm per Home Assistant

[English](README.en.md) · **Italiano** · [Deutsch](README.de.md) · [Slovenščina](README.sl.md)

L'integrazione include **sei schede**. Sono fatte come il portale Kronoterm, così trovi le stesse cose negli stessi posti. Non devi scaricare niente né aggiungere risorse: si installano insieme all'integrazione.

## Prima di iniziare

1. Aggiorna l'integrazione all'ultima versione da HACS.
2. **Riavvia Home Assistant.**
3. Ricarica la pagina del browser con **Ctrl+F5** (altrimenti il browser può mostrare ancora la scheda vecchia).
4. Modifica la dashboard, **Aggiungi scheda → Manuale** e incolla il codice YAML della scheda che vuoi.

> Gli orari funzionano **solo con la connessione Cloud** (il Modbus non ha registri per le fasce orarie). Le altre schede funzionano con entrambe le connessioni.

Le entità (temperature, scostamenti, modi, interruttori) vengono **trovate in automatico**. Ogni scheda accetta anche chiavi facoltative per indicare un'entità precisa se la ricerca automatica non basta.

## 1. Scheda orari (riscaldamento a pavimento e acqua calda)

Mostra l'orario settimanale di un circuito e permette di modificarlo.

- **Riga del titolo:** icona animata + temperature. L'icona si muove solo mentre quel circuito sta lavorando (pavimento: calore che sale; acqua: vapore che sale). Altrimenti è grigia e ferma.
- **Temperatura misurata e calcolata:** per esempio *Ambiente 21,2 °C · Impostata calcolata 21,3 °C*: la temperatura misurata adesso e quella a cui la pompa punta in questo momento (OFF in una pausa).
- **Legenda:** Comfort, Normal ed Eco con la loro **temperatura reale** (Normal = valore impostato; Comfort/Eco = Normal più lo scostamento). Il livello previsto dall'orario in questo momento è evidenziato e **lampeggia solo quando la pompa sta davvero lavorando su quel circuito**; in attesa resta segnato senza lampeggiare.
- **Sette barre da 24 ore**, una per giorno, con oggi evidenziato e un segno all'ora attuale.
- Pulsante **Modifica orari**: apre la finestra guidata.

**Riscaldamento a pavimento**

![Scheda orari - riscaldamento a pavimento](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Acqua calda sanitaria**

![Scheda orari - acqua calda](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

**Chiavi facoltative:**

- `entity` - sensore dell'orario (trovato in automatico; serve solo se la ricerca non basta)
- `title` - titolo della scheda
- `status_entity` - sensore *Funzione della pompa adesso* (per l'icona animata)
- `normal_entity` - entità climate del circuito (temperatura impostata)
- `comfort_offset_entity` - entità dello scostamento Comfort
- `eco_offset_entity` - entità dello scostamento Eco
- `temperature_entity` - entità della temperatura misurata

## 2. Finestra di modifica

Si apre con **Modifica orari**. Passi: scegli i giorni (pulsanti rapidi *Lun–Ven*, *Sab–Dom*, *Tutti*), imposta fino a 3 fasce (da, a, livello con la sua temperatura), controlla l'anteprima e premi **Salva su Kronoterm**.

<img src="../images/schedule-edit.png" alt="Finestra di modifica" width="320">

- Quello che salvi **sostituisce tutto l'orario dei giorni scelti**; le ore non coperte da una fascia restano **spente**.
- Passi di 15 minuti; il portale ammette un numero massimo di cambi al giorno: la scheda rifiuta prima dell'invio ciò che il portale non accetterebbe.
- Orario di fine *00:00* significa mezzanotte (24:00).

## 3. Scheda comandi (come la pagina *Base* del portale)

Una scheda per circuito, con le stesse quattro caselle del portale:

- **Temperatura impostata** con le frecce su/giù (0,1 °C pavimento, 1 °C acqua calda).
- **Scostamenti Comfort ed ECO** con le frecce.
- **Temperatura impostata calcolata:** il valore a cui la pompa punta adesso, con il livello in uso (N, corona, foglia) oppure OFF. È colorata in base al livello: Comfort arancione, Eco verde, Normal azzurro.
- **Modo OFF / AUTO / ON.**

**Cosa significano OFF / AUTO / ON**

- **AUTO** - il circuito segue gli orari e applica gli scostamenti Comfort/ECO alla temperatura impostata.
- **ON** - sempre acceso, alla temperatura impostata (gli orari vengono ignorati).
- **OFF** - sempre spento.

Le modifiche partono circa un secondo dopo l'ultimo tocco (tanti tocchi inviano un solo comando). Passare a OFF chiede conferma.

**Riscaldamento a pavimento**

![Scheda comandi - pavimento](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Acqua calda sanitaria**

![Scheda comandi - acqua calda](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

**Chiavi facoltative:**

- `title` - titolo della scheda
- `normal_entity` - entità climate del circuito
- `comfort_offset_entity` - scostamento Comfort (number)
- `eco_offset_entity` - scostamento Eco (number)
- `current_setpoint_entity` - sensore della temperatura calcolata
- `schedule_entity` - sensore dell'orario (per conoscere il livello in uso)

## 4. Scheda sistema (come *Controllo del sistema* del portale)

- **Riquadro in alto:** cosa sta facendo la pompa, con un'icona animata: rubinetto con **goccia che cade** per l'acqua calda, pavimento con calore che sale per il riscaldamento. Più temperatura di mandata e di ritorno (sensori Cloud `hp_outlet_temperature` / `hp_inlet_temperature`) e pressione del sistema.
- **Riquadri** (serbatoio, pavimento, acqua calda): modo, livello in uso, pompa di circolazione (gira quando è in funzione), temperatura misurata e calcolata. Il pavimento mostra anche la temperatura di mandata del circuito. Il serbatoio mostra la temperatura misurata se ha una sonda; altrimenti mostra quella calcolata, con la scritta `calc.`, e *N/A* solo se mancano tutte e due.

![Scheda sistema](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Chiavi facoltative:**

- `title` - titolo della scheda
- `show_reservoir` - `false` nasconde il serbatoio
- `status_entity` - sensore *Funzione della pompa adesso*

## 5. Scheda scorciatoie (come *Scorciatoie* del portale)

Pulsanti rotondi, blu quando sono attivi. Un pulsante compare **solo se esiste l'entità corrispondente** nel tuo impianto:

- Accendi / spegni la pompa di calore (chiede conferma prima di spegnere)
- Antilegionella
- Rapido riscaldamento dell'acqua
- Circolazione dell'acqua sanitaria
- Modalità vacanza
- Fonte aggiuntiva e fonte di riserva
- Regime riscaldamento / OFF / raffrescamento (se esiste il selettore)

![Scheda scorciatoie](../images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Chiavi facoltative:**

- `title` - titolo della scheda

## 6. Scheda compressore

Quanto lavora il compressore e quanto consuma, in un colpo d'occhio:

- pallina verde e scritta **Compressore in funzione** (o *fermo*), con la funzione in corso
- **Carico del compressore** in percentuale, con barra
- **Consumo istantaneo** (elettrico), **potenza resa** (calore prodotto) e **COP istantaneo**
- temperature di ingresso e uscita del compressore, frequenza dell'inverter (solo quando il cloud la pubblica), ore di funzionamento e avvii in riscaldamento (contatore)
- linea del tempo degli sbrinamenti degli ultimi 6 giorni (solo Cloud, vedi sotto)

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
- `power_entity` - tuo sensore di potenza elettrica (contatore o presa misuratrice): ha la precedenza sul consumo calcolato

**Linea del tempo degli sbrinamenti**

Con la connessione Cloud la scheda mostra anche quando la pompa ha sbrinato: una riga per giorno, oggi in alto, 6 giorni in tutto, da 0 a 24 h con una linea ogni ora.

- Ogni segno azzurro è uno sbrinamento: comincia all'ora di inizio ed è largo quanto è durato (un segno sottile se la fine non è nota). Passa sopra con il mouse per leggere gli orari.
- Il numero a destra dice quanti sbrinamenti sono **iniziati** quel giorno; uno a cavallo della mezzanotte è disegnato in tutti e due i giorni e contato nel primo. In alto a destra c'è il conteggio delle ultime 24 ore.
- **–** al posto del numero vuol dire che il giorno non è ancora stato letto: dopo un riavvio i giorni passati arrivano uno per aggiornamento, in circa mezz'ora con l'intervallo predefinito.

I dati arrivano dalle Tendenze del cloud, con i sensori *Ultimo sbrinamento* e *Sbrinamenti nelle ultime 24 ore*, trovati da soli. Se il primo manca o non è disponibile, la sezione non compare.

## Quando una scheda mostra N/A

**N/A** vuol dire che in questo momento il cloud non pubblica quel valore: la scheda non è guasta e non c'è niente da configurare. Il riquadro resta al suo posto e si riempie da solo quando il valore torna.

Dal 23/12/2026 il cloud Kronoterm rifiuta la sua pagina principale ad alcuni account. In questo caso:

- **Scheda compressore:** carico, potenza resa e COP mostrano *N/A*, perché nessuna pagina del portale li contiene. Stato, consumo, temperature, frequenza dell'inverter, ore e avvii continuano a funzionare.
- **Scheda sistema:** funzione in corso, temperature, modi e livelli continuano a funzionare. La pressione sparisce se il cloud non la pubblica da 6 ore. La pompa di circolazione dell'acqua calda può sembrare ferma, perché il suo stato non è noto.
- **Schede orari, comandi e scorciatoie:** continuano a funzionare. Nelle scorciatoie, il pulsante di una funzione di cui il cloud non pubblica lo stato resta attivo e funziona, ma non mostra lo stato reale (è «sconosciuto»).

I dettagli e l'elenco completo dei valori mancanti sono nel [README principale](../../README.md#cloud-access-denied-since-23122026) (in inglese).

## Se qualcosa non compare

- Aspetto vecchio o scheda assente: aggiorna da HACS, riavvia Home Assistant, **Ctrl+F5**. Nell'app per telefono, azzera la cache del frontend dalle impostazioni dell'app.
- L'icona animata resta grigia: aggiungi `status_entity: sensor.…` con il sensore *Funzione della pompa adesso*.
- Manca una temperatura: aggiungi la chiave `*_entity` corrispondente (vedi chiavi facoltative).
- Manca un pulsante delle scorciatoie: il tuo impianto non ha quell'entità (per esempio la modalità vacanza esiste solo negli impianti con la sola acqua calda).

## Servizio per le automazioni

L'orario si può scrivere anche dalle automazioni con il servizio `kronoterm.set_schedule` (esempi nel README principale).
