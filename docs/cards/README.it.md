# Schede Kronoterm per Home Assistant

[English](README.en.md) · **Italiano** · [Deutsch](README.de.md) · [Slovenščina](README.sl.md)

L'integrazione include **cinque tipi di scheda**, sette schede in una dashboard completa. Sono fatte come il portale Kronoterm, così trovi le stesse cose negli stessi posti. Non devi scaricare niente né aggiungere risorse: si installano insieme all'integrazione.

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
5. **Cerca "Kronoterm"** e scegli una scheda. Le schede non hanno un editor visuale: si apre l'editor YAML già compilato. Per l'acqua calda cambia `circuit: floor` in `circuit: dhw`.
6. Oppure scegli **Manuale** e incolla uno dei blocchi qui sotto. Poi **Salva**, e ripeti per ogni scheda.

**Ordine consigliato:** sistema, comandi pavimento, comandi acqua calda, scorciatoie, orari pavimento, orari acqua calda, compressore. Prima cosa sta facendo la pompa, poi i comandi di tutti i giorni, poi gli orari e per ultimo lo storico del compressore, che è la scheda più alta. Questa guida segue lo stesso ordine.

`circuit` è obbligatorio per le schede comandi e orari (`floor` o `dhw`); `title` è sempre facoltativo. Le altre chiavi sono nel capitolo di ogni scheda.

```yaml
# 1 - Sistema
type: custom:kronoterm-system-card
title: Pompa di calore
show_reservoir: true
```

```yaml
# 2 - Comandi riscaldamento a pavimento
type: custom:kronoterm-control-card
circuit: floor
title: Riscaldamento a pavimento
```

```yaml
# 3 - Comandi acqua calda
type: custom:kronoterm-control-card
circuit: dhw
title: Acqua calda sanitaria
```

```yaml
# 4 - Scorciatoie
type: custom:kronoterm-shortcuts-card
title: Scorciatoie
```

```yaml
# 5 - Orari riscaldamento a pavimento
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

```yaml
# 6 - Orari acqua calda
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

```yaml
# 7 - Compressore
type: custom:kronoterm-compressor-card
title: Compressore
```

## 1. Scheda sistema (come *Controllo del sistema* del portale)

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

## 2. Scheda comandi: riscaldamento a pavimento (come la pagina *Base* del portale)

Una scheda per circuito, con le stesse quattro caselle del portale:

- **Temperatura impostata** con le frecce su/giù (0,1 °C pavimento, 1 °C acqua calda).
- **Scostamenti Comfort ed ECO** con le frecce.
- **Temperatura impostata calcolata:** il valore a cui la pompa punta adesso, con il livello in uso (N, corona, foglia) oppure OFF. È colorata in base al livello: Comfort arancione, Eco verde, Normal azzurro.
- **Modo OFF / AUTO / ON:** OFF rosso, AUTO ocra, ON verde. Solo il modo in uso è riempito con il suo colore; gli altri due restano spenti.

**Cosa significano OFF / AUTO / ON**

- **AUTO** - il circuito segue gli orari e applica gli scostamenti Comfort/ECO alla temperatura impostata.
- **ON** - sempre acceso, alla temperatura impostata (gli orari vengono ignorati).
- **OFF** - sempre spento.

Le modifiche partono circa un secondo dopo l'ultimo tocco (tanti tocchi inviano un solo comando). Passare a OFF chiede conferma.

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

## 3. Scheda comandi: acqua calda sanitaria

La stessa scheda del [capitolo 2](#2-scheda-comandi-riscaldamento-a-pavimento-come-la-pagina-base-del-portale), con le stesse caselle e le stesse chiavi facoltative, per il circuito dell'acqua calda.

![Scheda comandi - acqua calda](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

## 4. Scheda scorciatoie (come *Scorciatoie* del portale)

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

## 5. Scheda orari: riscaldamento a pavimento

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

## 6. Scheda orari: acqua calda sanitaria

La stessa scheda del [capitolo 5](#5-scheda-orari-riscaldamento-a-pavimento), con le stesse chiavi facoltative, per il circuito dell'acqua calda.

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

## 7. Scheda compressore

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
- `power_entity` - tuo sensore di potenza elettrica (contatore o presa misuratrice): ha la precedenza sul consumo calcolato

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

I dettagli e l'elenco completo dei valori mancanti sono nel [README principale](../../README.md#cloud-access-denied-since-23122026) (in inglese).

## Se qualcosa non compare

- Aspetto vecchio o scheda assente: aggiorna da HACS, riavvia Home Assistant, **Ctrl+F5**. Nell'app per telefono, azzera la cache del frontend dalle impostazioni dell'app.
- L'icona animata resta grigia: aggiungi `status_entity: sensor.…` con il sensore *Funzione della pompa adesso*.
- Manca una temperatura: aggiungi la chiave `*_entity` corrispondente (vedi chiavi facoltative).
- Manca un pulsante delle scorciatoie: il tuo impianto non ha quell'entità (per esempio la modalità vacanza esiste solo negli impianti con la sola acqua calda).

## Servizio per le automazioni

L'orario si può scrivere anche dalle automazioni con il servizio `kronoterm.set_schedule` (esempi nel README principale).

Per ricevere una notifica quando il compressore lavora per ore a carico alto, o parte e si ferma troppo spesso, importa il blueprint già pronto: vedi [Automations](../../README.md#automations) nel README principale (in inglese).
