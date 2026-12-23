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
- **Riquadri** (serbatoio, pavimento, acqua calda): modo, livello in uso, pompa di circolazione (gira quando è in funzione), temperatura misurata e calcolata. Il pavimento mostra anche la temperatura di mandata del circuito. Il serbatoio mostra *N/A* se non ha una temperatura misurata, come il portale.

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
- temperature di ingresso e uscita del compressore, ore di funzionamento e avvii nelle ultime 24 ore

> **Da dove arriva il consumo.** Con la connessione Cloud la pompa non misura i watt: l'integrazione li calcola come *potenza resa ÷ COP*. È una stima, non il valore di un contatore. Il compressore non ha un sensore acceso/spento: la scheda lo considera acceso quando il carico è sopra 0 %. I dati che mancano nel tuo impianto non vengono mostrati.

![Scheda compressore](../images/compressor.png)

```yaml
type: custom:kronoterm-compressor-card
```

**Chiavi facoltative:**

- `title` - titolo della scheda
- `status_entity` - sensore *Funzione della pompa adesso* (se la funzione in corso non compare)
- `power_entity` - tuo sensore di potenza elettrica (contatore o presa misuratrice): ha la precedenza sul consumo calcolato

## Se qualcosa non compare

- Aspetto vecchio o scheda assente: aggiorna da HACS, riavvia Home Assistant, **Ctrl+F5**.
- L'icona animata resta grigia: aggiungi `status_entity: sensor.…` con il sensore *Funzione della pompa adesso*.
- Manca una temperatura: aggiungi la chiave `*_entity` corrispondente (vedi chiavi facoltative).
- Manca un pulsante delle scorciatoie: il tuo impianto non ha quell'entità (per esempio la modalità vacanza esiste solo negli impianti con la sola acqua calda).

## Servizio per le automazioni

L'orario si può scrivere anche dalle automazioni con il servizio `kronoterm.set_schedule` (esempi nel README principale).
