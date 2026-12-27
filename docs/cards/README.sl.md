# Kartice Kronoterm za Home Assistant

[English](README.en.md) · [Italiano](README.it.md) · [Deutsch](README.de.md) · **Slovenščina** · [Français](README.fr.md) · [Español](README.es.md)

Integracija vključuje **šest vrst kartic**, osem kartic na popolni nadzorni plošči. Zasnovane so po vzoru portala Kronoterm, zato vse najdete na znanih mestih. Ničesar ni treba prenesti ali dodati kot vir: kartice se namestijo skupaj z integracijo.

## Šest kartic na kratko

To so kartice, ki jih integracija doda v Home Assistant. Imena so v italijanščini, natanko taka, kot jih vidite v izbirniku kartic.

| Predogled | Ime v izbirniku kartic | Vrsta YAML | Čemu je namenjena |
| --- | --- | --- | --- |
| <img src="../images/cards/thumb-base.png" alt="Predogled kartice Kronoterm - Base" width="180"> | **[Kronoterm - Base](#1-kartica-base-glavna-kartica)** | `custom:kronoterm-base-card` | Glavna kartica: ves sistem na animirani risbi, s temperaturami, frekvenco inverterja, porabo in grafom zadnjih 24 ur. |
| <img src="../images/cards/thumb-system.png" alt="Predogled kartice Kronoterm - controllo del sistema" width="180"> | **[Kronoterm - controllo del sistema](#2-sistemska-kartica-kot-controllo-del-sistema-na-portalu)** | `custom:kronoterm-system-card` | Kaj črpalka trenutno dela, temperaturi dvižnega in povratnega voda, tlak ter stanje zalogovnika, talnega ogrevanja in tople vode. |
| <img src="../images/cards/thumb-control-floor.png" alt="Predogled kartice Kronoterm - comandi circuito" width="180"> | **[Kronoterm - comandi circuito](#3-kartica-upravljanja-talno-ogrevanje-kot-stran-base-na-portalu)** | `custom:kronoterm-control-card`<br>zahteva `circuit: floor` ali `circuit: dhw` | Nastavljena temperatura, odmika Comfort in Eco ter način OFF / AUTO / ON enega kroga. Poglavje: [talno ogrevanje](#3-kartica-upravljanja-talno-ogrevanje-kot-stran-base-na-portalu), [topla voda](#4-kartica-upravljanja-topla-sanitarna-voda). |
| <img src="../images/cards/thumb-shortcuts.png" alt="Predogled kartice Kronoterm - scorciatoie" width="180"> | **[Kronoterm - scorciatoie](#5-kartica-bližnjic-kot-scorciatoie-na-portalu)** | `custom:kronoterm-shortcuts-card` | Okrogli gumbi za vklop in izklop črpalke, antilegionelo, hitro segrevanje vode, cirkulacijo in vire toplote. |
| <img src="../images/cards/thumb-schedule.png" alt="Predogled kartice Kronoterm - orari" width="180"> | **[Kronoterm - orari](#6-kartica-urnika-talno-ogrevanje)** | `custom:kronoterm-schedule-card`<br>zahteva `circuit: floor` ali `circuit: dhw` | Tedenski urnik enega kroga z vodenim urejanjem (samo Cloud). Poglavje: [talno ogrevanje](#6-kartica-urnika-talno-ogrevanje), [topla voda](#7-kartica-urnika-topla-sanitarna-voda). |
| <img src="../images/cards/thumb-compressor.png" alt="Predogled kartice Kronoterm - compressore" width="180"> | **[Kronoterm - compressore](#8-kartica-kompresorja)** | `custom:kronoterm-compressor-card` | Obremenitev, poraba, cikli, frekvenca inverterja in odtaljevanja v zadnjih 6 dneh. |

> **Vseh šest je del integracije:** ničesar drugega ni treba namestiti. Odprite *Uredi nadzorno ploščo → Dodaj kartico* in poiščite "Kronoterm". Po posodobitvi znova zaženite Home Assistant in stran v brskalniku osvežite s **Ctrl+Shift+R**; v mobilni aplikaciji ponastavite predpomnilnik vmesnika v nastavitvah aplikacije. Predogledi prikazujejo vzorčne podatke; pri kartici kompresorja je prikazan le zgornji del.

## Pred začetkom

1. V HACS posodobite integracijo na najnovejšo različico.
2. **Znova zaženite Home Assistant.**
3. Stran v brskalniku osvežite s **Ctrl+F5** (sicer brskalnik morda še kaže staro kartico).
4. Dodajte kartice: glejte [Kako dodati kartice na nadzorno ploščo](#kako-dodati-kartice-na-nadzorno-ploščo).

> Urniki delujejo **samo prek oblaka (Cloud API)** (Modbus nima registrov za časovne okvire). Druge kartice delujejo z obema povezavama.

Entitete (temperature, odmiki, načini, stikala) se **najdejo samodejno**. Vsaka kartica sprejme tudi neobvezne ključe za določitev posamezne entitete, če samodejno iskanje ne zadošča.

## Kako dodati kartice na nadzorno ploščo

1. **Namestite integracijo.** S HACS: *HACS → ⋮ → Custom repositories*, dodajte `https://github.com/wifi75/Kronoterm-homeassistant` (kategorija *Integration*), nato poiščite "Kronoterm" in jo prenesite. Ročno: prenesite `kronoterm.zip` iz [zadnje izdaje](https://github.com/wifi75/Kronoterm-homeassistant/releases/latest) in ga razširite v `config/custom_components/kronoterm`.
2. **Znova zaženite Home Assistant** in prvič dodajte integracijo v *Nastavitve → Naprave in storitve*.
3. **Osvežite stran s Ctrl+F5** (Cmd+Shift+R na Macu).
4. Odprite nadzorno ploščo in izberite **Uredi nadzorno ploščo** (svinčnik zgoraj desno), nato **Dodaj kartico**.
5. **Poiščite "Kronoterm"** in izberite kartico. Kartica Base ima vizualni urejevalnik s predogledom. Druge kartice ga nimajo: odpre se že izpolnjen urejevalnik YAML. Za toplo vodo spremenite `circuit: floor` v `circuit: dhw`.
6. Ali pa izberite **Ročno** in prilepite enega od spodnjih blokov. Nato **Shrani** in ponovite za vsako kartico.

**Priporočeni vrstni red:** Base, sistem, upravljanje talnega ogrevanja, upravljanje tople vode, bližnjice, urnik talnega ogrevanja, urnik tople vode, kompresor. Najprej kartica Base, ki povzame ves sistem, nato podrobneje to, kaj črpalka dela, nato vsakodnevno upravljanje, nato urniki in na koncu zgodovina kompresorja, ki je najvišja kartica. Ta vodnik sledi istemu vrstnemu redu.

`circuit` je obvezen za kartice upravljanja in urnika (`floor` ali `dhw`); `title` je vedno neobvezen. Drugi ključi so v poglavju posamezne kartice.

```yaml
# 1 - Base (glavna kartica)
type: custom:kronoterm-base-card
style: mista
```

```yaml
# 2 - Sistem
type: custom:kronoterm-system-card
title: Toplotna črpalka
show_reservoir: true
```

```yaml
# 3 - Upravljanje talnega ogrevanja
type: custom:kronoterm-control-card
circuit: floor
title: Talno ogrevanje
```

```yaml
# 4 - Upravljanje tople vode
type: custom:kronoterm-control-card
circuit: dhw
title: Topla sanitarna voda
```

```yaml
# 5 - Bližnjice
type: custom:kronoterm-shortcuts-card
title: Bližnjice
```

```yaml
# 6 - Urnik talnega ogrevanja
type: custom:kronoterm-schedule-card
circuit: floor
title: Urnik talnega ogrevanja
```

```yaml
# 7 - Urnik tople vode
type: custom:kronoterm-schedule-card
circuit: dhw
title: Urnik tople vode
```

```yaml
# 8 - Kompresor
type: custom:kronoterm-compressor-card
title: Kompresor
```

## 1. Kartica Base (glavna kartica)

Ves sistem na en pogled: hiša, zunanja enota, zalogovnik tople vode in talno ogrevanje, animirani glede na to, kaj črpalka dela. Številke so prave vrednosti vaših senzorjev; risba okoli njih je okrasna.

![Kartica Base, videz "mista"](../images/base.png)

```yaml
type: custom:kronoterm-base-card
style: mista
```

**Možnosti** (vse neobvezne):

| Možnost | Vrednosti | Privzeto | Kaj naredi |
| --- | --- | --- | --- |
| `style` | `mista`, `fedele`, `schema` | `mista` | videz risbe |
| `unit_color` | `grigio`, `bianco`, `antracite` ali `"#rrggbb"` | `grigio` | barva zunanje enote |
| `solar_panels` | `true`, `false` | `false` | fotovoltaični paneli na strehi (samo `fedele` in `mista`) |
| `pv_entity` | entiteta | brez | senzor proizvedene moči v W ali kW: dokler paneli proizvajajo, kartica kaže moč in jih animira. Brez `solar_panels: true` nima učinka |
| `quick_switch` | `true`, `false` | `true` | gumb s paleto zgoraj desno |
| `title` | besedilo | brez | nadomesti stanje v naslovu; stanje se premakne pod naslov |
| `status_entity` | entiteta | samodejno | senzor *Working function* |
| `power_entity` | entiteta | samodejno | vaš senzor električne moči v W ali kW (števec, tokovne klešče ali vtičnica): nadomesti porabo Kronoterm |
| `outdoor_temp_entity` | entiteta | samodejno | vaš senzor zunanje temperature v °C ali °F (prikazano v °C): nadomesti vrednost Kronoterm |
| `consumption_chart` | `true`, `false` | `true` | graf porabe zadnjih 24 ur, pod številkami |
| `chart_style` | `curva`, `barre`, `striscia` | `curva` | slog tega grafa |

**Trije videzi**

- `mista` - hiša v prerezu, z enoto zunaj, zalogovnikom v tehničnem prostoru in ogrevanimi tlemi v dnevni sobi; vse številke so spodaj.
- `fedele` - hiša, vidna poševno od zgoraj, s številkami okoli nje.
- `schema` - shema sistema: enota, cevi, zalogovnik in plasti ogrevanih tal.

| `fedele` | `mista` | `schema` |
| --- | --- | --- |
| <img src="../images/base/base-fedele.png" alt="Kartica Base, videz 'fedele', podnevi" width="250"> | <img src="../images/base/base-giorno.png" alt="Kartica Base, videz 'mista', podnevi" width="250"> | <img src="../images/base/base-schema.png" alt="Kartica Base, videz 'schema', podnevi" width="250"> |

**Dan in noč**

Nebo ter svetloba na hiši in tleh se spreminjajo glede na uro dneva, v vseh treh videzih. Faze so štiri:

- **zora**, rožnata, od 40 minut pred sončnim vzhodom do 40 minut po njem;
- **dan**, modro nebo s soncem in oblaki;
- **sončni zahod**, oranžen, od 40 minut pred zahodom do 40 minut po njem;
- **noč**, temno nebo z luno in zvezdami.

Čas sončnega vzhoda in zahoda določa `sun.sun`, v časovnem pasu Home Assistanta. Brez `sun.sun` kartica uporabi 7:30 in 17:30. Ničesar ni treba nastaviti, vreme pa ni prikazano.

| Dan | Sončni zahod | Noč |
| --- | --- | --- |
| <img src="../images/base/base-giorno.png" alt="Kartica Base podnevi: modro nebo s soncem in oblaki" width="250"> | <img src="../images/base/base-alba-tramonto.png" alt="Kartica Base ob sončnem zahodu: oranžno in vijolično nebo, nizko sonce" width="250"> | <img src="../images/base/base-notte.png" alt="Kartica Base ponoči: temno nebo z luno in zvezdami" width="250"> |

**Barva enote.** `grigio` (svetlo siva stranica, antracitna sprednja stran) je privzeta. `bianco` (bela) in `antracite` (antracitna) sta samo primera, ne uradni barvi proizvajalca. Za drugo barvo zapišite šestnajstiško kodo **v narekovajih**: brez njih YAML znak `#` prebere kot komentar. Neveljavna koda velja kot `grigio`.

```yaml
# te vrstice dodajte kartici
style: schema
unit_color: "#6f8a7a"
quick_switch: false
```

**Sončni paneli**

Z `solar_panels: true` so na strehi paneli, podnevi svetli in ponoči temni. V `schema` strehe ni, zato možnost tam ničesar ne spremeni. Če dodate `pv_entity`, oznaka nad streho kaže moč (`FV 850 W`, `FV 3,4 kW`) z majhnim stolpcem, dokler je proizvodnja nad 20 W: sončni žarki padajo na panele, čeznje potuje odsev, iskrice pa se ob strehi spuščajo do električne omarice hiše. Pri večji moči so iskrice gostejše in hitrejše, sij pa močnejši; lestvica je stalna, polna pri 6 kW. Pri manj kot 20 W, brez številke ali z enoto, ki ni W ali kW, oznake ni in paneli mirujejo.

| Velika proizvodnja, 3,4 kW | Majhna proizvodnja, 0,4 kW |
| --- | --- |
| <img src="../images/base/base-solare-produzione.png" alt="Kartica Base s sončnimi paneli: oznaka FV 3,4 kW, sončni žarki in goste iskrice" width="320"> | <img src="../images/base/base-solare-poca.png" alt="Kartica Base s sončnimi paneli: oznaka FV 400 W, kratek stolpec in malo iskric" width="320"> |

Tok energije v gibanju, pri 3,4 kW:

<img src="../images/base/base-solare-flusso.webp" alt="Animacija kartice Base: iskrice se spuščajo od sončnih panelov do električne omarice hiše" width="420">

```yaml
# te vrstice dodajte kartici
solar_panels: true
pv_entity: sensor.fotovoltaico_potenza
```

**Vaš senzor porabe.** Z `power_entity` ploščica *Consumo* kaže vaš senzor namesto vrednosti Kronoterm; ob kazalcu se izpiše "da sensore proprio" (iz lastnega senzorja). Če senzor nima veljavne številke, se vrednost Kronoterm vrne sama.

```yaml
# to vrstico dodajte kartici
power_entity: sensor.contatore_potenza
```

**Vaš senzor zunanje temperature.** Z `outdoor_temp_entity` zunanja temperatura prihaja iz vašega senzorja, z istim napisom "da sensore proprio". Vrednost v °F se pretvori v °C. Brez veljavne številke ali z drugo enoto se vrednost Kronoterm vrne sama.

```yaml
# to vrstico dodajte kartici
outdoor_temp_entity: sensor.termometro_esterno
```

**Poraba zadnjih 24 ur**

Pod številkami graf v vseh treh videzih kaže, koliko je črpalka porabila v zadnjih 24 urah in kdaj so bile konice. `chart_style` izbere enega od treh slogov:

- `curva` - krivulja od hladnih do toplih barv, z močjo in uro najvišje konice, uro drugih konic, povprečjem in ocenjeno energijo;
- `barre` - en stolpec na 15 minut, zelen, rumen in nad 70 % največje vrednosti rdeč, s povprečjem kot črtkano črto;
- `striscia` - ocenjena energija in tri najvišje konice z uro in močjo, barvni trak 24 ur in pod njim majhna krivulja.

| `curva` | `barre` | `striscia` |
| --- | --- | --- |
| <img src="../images/base/base-consumi-curva.png" alt="Kartica Base, graf 'curva': barvna krivulja s konico 2,4 kW ob 07:40" width="250"> | <img src="../images/base/base-consumi-barre.png" alt="Kartica Base, graf 'barre': zeleni, rumeni in rdeči stolpci s črto povprečja" width="250"> | <img src="../images/base/base-consumi-striscia.png" alt="Kartica Base, graf 'striscia': 19 kWh, tri oštevilčene konice, barvni trak in krivulja" width="250"> |

```yaml
# dodajte to vrstico kartici
chart_style: barre
```

Z `consumption_chart: false` graf ni prikazan.

- **Podatki:** zgodovina, ki jo Home Assistant hrani za senzor ploščice *Consumo* (`power_entity`, če ga nastavite, sicer senzor Kronoterm), v W ali kW. Znova se prebere približno vsakih 5 minut. Vsaka točka je najvišja vrednost v 5 minutah (15 pri stolpcih in traku).
- **Energija (kWh)** je ocena, izračunana iz moči, ne odčitek števca.
- **Konice:** največ tri, vsaj 45 minut narazen in nad 60 % največje vrednosti. Če bi se dva napisa prekrivala, eden ni prikazan.
- **Branje vrednosti:** premaknite kazalec ali prst po grafu ali pa ga izberite s tipko Tab in uporabite puščice (Page Up in Page Down premakneta za eno uro, Esc zapre).
- **Brez zgodovine:** če je senzor izključen iz recorderja, ima v 24 urah manj kot 6 vrednosti ali drugo enoto, grafa ni. Z manj kot 20 urami podatkov se izpiše "dati parziali" (nepopolni podatki).
- **V paleti** lahko graf vklopite ali izklopite in spremenite njegov slog; tako kot druge izbire iz palete to velja za vašega uporabnika Home Assistanta, na vseh vaših napravah.

**Kako izbrati videz in barvo**

- **V urejevalniku:** *Uredi nadzorno ploščo*, nato svinčnik kartice. Videz izberite s sličicami, barvo pa s pikami ali v šestnajstiškem polju. Spodaj so senzor porabe (*Sensore consumi*), senzor zunanje temperature (*Sensore temperatura esterna*), stikalo *Pannelli FV* in, ko so paneli vklopljeni, senzor proizvodnje (*Sensore produzione FV*). Velja za vse.
- **Na kartici:** gumb s paleto zgoraj desno odpre iste izbire: videz, barvo, stikalo *Pannelli FV*, stikalo *Consumi 24 ore* s tremi slogi grafa in tri menije s senzorji iz Home Assistanta: *Sensore consumi*, *Sensore temperatura esterna* in, ko so paneli vklopljeni, *Sensore produzione FV*. *Predefinito Kronoterm* vrne vrednost Kronoterm, *Nessuno* odstrani senzor proizvodnje. Izbira se shrani **na strežnik Home Assistant za prijavljenega uporabnika** in ima prednost pred nastavitvijo. Odstranite jo tako, da se vrnete na nastavljeno vrednost. Izbire iz palete ostanejo tudi, če spremenite druge možnosti kartice; vrednost, zapisana v urejevalniku ali v YAML, ima prednost za to možnost. Vrednost, izbrana v urejevalniku, za vašega uporabnika takoj odstrani izbiro iz palete, ki jo je prekrivala, tudi če urejanje nato prekličete. Kartice Base istega uporabnika si te izbire delijo pri možnostih, ki so nastavljene na isto vrednost. Z `quick_switch: false` gumb izgine in shranjene izbire ne veljajo. Med urejanjem nadzorne plošče kartica vedno kaže nastavitev.

**Kje so shranjene izbire iz palete**

- **Ohranijo se** po posodobitvah, ponovnih zagonih in brisanju predpomnilnika brskalnika ali aplikacije ter veljajo na vsaki napravi, kjer se prijavite z **istim uporabnikom Home Assistanta** (aplikacija na telefonu in brskalnik). Druga naprava jih prevzame, ko se vrnete na kartico, najpozneje pa v približno 5 minutah, dokler je vidna.
- **Vsaka izbira se shrani sama.** Gumb **Salva** (shrani) jo takoj zapiše, jo prebere nazaj s strežnika in izpiše **Salvato su Home Assistant ✓** ali **Non riesco a salvare** z razlogom; gumb se takrat spremeni v **Riprova** (poskusi znova). Brez povezave izbira ostane na napravi in se pošlje pozneje.
- **Pika ob naslovu** je zelena, ko je vse na strežniku (*Sincronizzato* z uro), oranžna, ko izbira še ni shranjena, in rdeča, ko strežnik ni dosegljiv.
- **Različni uporabniki imajo različne izbire.** Stenska tablica s svojim uporabnikom ima svoje.

> **Za deljenje izbir z vsemi uporabniki** pritisnite **Copia configurazione** (kopiraj nastavitve), nato *Uredi nadzorno ploščo* → svinčnik kartice → *Prikaži urejevalnik kode*, zamenjajte besedilo s kopiranim in shranite. Kartica nikoli sama ne spremeni nastavitev nadzorne plošče.

<img src="../images/base/base-tavolozza.png" alt="Paleta kartice Base: videzi, barve, stikalo za panele, stanje sinhronizacije ter gumba Salva in Copia configurazione" width="420">

**Kaj kaže posamezen element in kaj potrebuje**

Element brez svoje entitete ali številka brez vrednosti se ne prikaže: praznih ploščic ni.

| Element | Kaj kaže | Entiteta (ključ) |
| --- | --- | --- |
| Naslov | kaj črpalka dela | `working_function`, `defrost_status` |
| *Accesa* / *Spenta* | črpalka vklopljena ali izklopljena | `heatpump_switch`; če stanje ni znano, funkcija črpalke |
| *Riscald.*, *Acqua* | trenutna funkcija (ogrevanje, voda), vedno samo ena | `working_function` |
| *Sbrin.* | odtaljevanje poteka | `defrost_status` |
| *Allarmi* | rdeče ob opozorilu, napaki ali alarmu | `error_warning`, `cloud_error` |
| *Cloud* | modul za oblak na črpalki je povezan (samo Cloud API) | `cloud_module_connection` |
| Zunanja temperatura | zrak zunaj | `temperature_outside`; `outdoor_temp_entity` ima prednost |
| Talno ogrevanje | izmerjena temperatura in tista, ki jo črpalka dosega | climate `loop_1_temperature`, `loop_1_room_current_setpoint` ali `loop_1_current_setpoint` |
| *mandata* (pod talnim ogrevanjem) | temperatura dvižnega voda: voda na vstopu v talni krog | `loop_1_inlet_temperature` |
| Topla voda | enako za zalogovnik | climate ali senzor `dhw_temperature`, `dhw_current_setpoint` |
| Inverter | frekvenca kompresorja v Hz | `inverter_frequency` |
| Poraba (*Consumo*) | trenutna električna moč | `current_heating_cooling_power` ali oddana moč ÷ COP; `power_entity` ima prednost |
| *Gas in uscita* | plin na izstopu iz kompresorja, **ne voda** | `temperature_compressor_outlet` |

**Animacije**

- **Topla voda:** zasvetijo cevi do zalogovnika in cevna kača. **Ogrevanje:** cevi do tal in tla. Vedno samo eno, ker črpalka naenkrat dela le eno stvar.
- **Zrak in lamele** se premikajo, dokler kompresor deluje (`compressor_running`). Hitrost sledi frekvenci inverterja.
- **Odtaljevanje:** v vseh videzih je enota prekrita z ivjem, s paro in kapljicami. To ni videz, ki bi ga izbrali: pojavi se sam.
- **Fotovoltaični paneli:** sončni žarki, odsev in tok iskric proti hiši, dokler `pv_entity` kaže proizvodnjo, pri večji moči živahneje.
- **Nebo:** zora, dan, sončni zahod in noč, glejte *Dan in noč* zgoraj.
- Če naprava zahteva manj gibanja, vse miruje; oznaka fotovoltaike z močjo ostane, graf pa se pojavi brez učinka izrisovanja.

Kartica med odtaljevanjem:

<img src="../images/base/base-sbrinamento.png" alt="Kartica Base med odtaljevanjem: zunanja enota je prekrita z ivjem, s kapljicami in ledenimi svečami" width="420">

Če krog ne obstaja (na primer ni tople vode), izgine tudi z risbe.

Kartica je vedno temna, tudi s svetlo temo.

## 2. Sistemska kartica (kot *Controllo del sistema* na portalu)

- **Glava:** kaj trenutno dela črpalka, z animirano ikono: pipa s **padajočo kapljico** za toplo vodo, tla z dvigajočo se toploto za ogrevanje. Spodaj v treh stolpcih: temperatura dvižnega voda (*Mandata*), temperatura povratnega voda (*Ritorno*; senzorja Cloud `hp_outlet_temperature` / `hp_inlet_temperature`) in tlak sistema (*Pressione*). S ključem `title` je stanje pod naslovom.
- **Ploščice** (zalogovnik, talno ogrevanje, topla voda): način, stopnja v uporabi, obtočna črpalka (se vrti, ko deluje), izmerjena in izračunana temperatura. Talno ogrevanje kaže tudi temperaturo dvižnega voda kroga. Zalogovnik kaže izmerjeno temperaturo, če ima tipalo; sicer kaže izračunano z oznako `calc.`, *N/A* pa samo, če manjkata obe.

![Sistemska kartica](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Neobvezni ključi:**

- `title` - naslov kartice
- `show_reservoir` - `false` skrije zalogovnik
- `status_entity` - senzor *Funzione della pompa adesso*

## 3. Kartica upravljanja: talno ogrevanje (kot stran *Base* na portalu)

Ena kartica na krog z enakimi štirimi polji kot na portalu:

- **Nastavljena temperatura** s puščicama gor/dol (0,1 °C tla, 1 °C topla voda).
- **Odmika Comfort in ECO** s puščicami.
- **Izračunana nastavljena temperatura:** vrednost, ki jo črpalka trenutno dosega, s stopnjo v uporabi (N, krona, list) ali OFF. Obarvana je po stopnji: Comfort oranžna, Eco zelena, Normal modra.
- **Način OFF / AUTO / ON:** OFF rdeča, AUTO oker, ON zelena. Način v uporabi je zapolnjen s svojo barvo.

**Kaj pomenijo OFF / AUTO / ON**

- **AUTO** - krog sledi urnikom in uporablja odmika Comfort/ECO na nastavljeni temperaturi.
- **ON** - vedno vklopljen pri nastavljeni temperaturi (urniki se ne upoštevajo).
- **OFF** - vedno izklopljen.

Spremembe se pošljejo približno sekundo po zadnjem dotiku (več dotikov pošlje en sam ukaz). Preklop na OFF zahteva potrditev v oknu nad kartico, z gumboma **Spegni** (izklopi) in **Annulla** (prekliči): ukaz se pošlje šele po pritisku na **Spegni**. Deluje tudi v aplikaciji Home Assistant.

![Kartica upravljanja - tla](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Neobvezni ključi:**

- `title` - naslov kartice
- `normal_entity` - entiteta climate kroga
- `comfort_offset_entity` - odmik Comfort (number)
- `eco_offset_entity` - odmik Eco (number)
- `current_setpoint_entity` - senzor izračunane temperature
- `schedule_entity` - senzor urnika (za stopnjo v uporabi)

## 4. Kartica upravljanja: topla sanitarna voda

Ista kartica kot v [poglavju 3](#3-kartica-upravljanja-talno-ogrevanje-kot-stran-base-na-portalu), z istimi ploščicami in neobveznimi ključi, za krog tople vode.

![Kartica upravljanja - topla voda](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

## 5. Kartica bližnjic (kot *Scorciatoie* na portalu)

Okrogli gumbi, modri, ko so aktivni. Gumb se pojavi **samo, če ustrezna entiteta obstaja** v vašem sistemu:

- Vklop/izklop toplotne črpalke (pred izklopom okno nad kartico zahteva potrditev z gumboma **Spegni** (izklopi) in **Annulla** (prekliči); deluje tudi v aplikaciji Home Assistant. Vklop je takojšen)
- Antilegionela
- Hitro segrevanje tople vode
- Cirkulacija tople vode
- Način dopusta
- Dodatni in rezervni vir
- Režim ogrevanje / OFF / hlajenje (če izbirnik obstaja) Preklop na OFF zahteva potrditev z istim oknom nad kartico (**Metti su OFF** / **Annulla**); drugi načini veljajo takoj.

![Kartica bližnjic](../images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Neobvezni ključi:**

- `title` - naslov kartice

## 6. Kartica urnika: talno ogrevanje

Prikaže tedenski urnik enega kroga in omogoča njegovo spreminjanje.

- **Glava:** animirana ikona na levi, naslov na sredini, temperature spodaj. Ikona se premika samo, ko ta krog deluje (tla: dvigajoča se toplota; topla voda: dvigajoča se para). Sicer je siva in mirna.
- **Izmerjena in izračunana temperatura:** v dveh stolpcih, npr. *Ambiente* 21,2 °C in *Impostata calcolata* 21,3 °C: trenutno izmerjena temperatura in temperatura, ki jo toplotna črpalka trenutno dosega (OFF med premorom).
- **Legenda:** Comfort, Normal in Eco z njihovo **dejansko temperaturo** (Normal = nastavljena vrednost; Comfort/Eco = Normal plus odmik). Stopnja, ki jo trenutno določa urnik, je označena in **utripa le, ko črpalka res dela za ta krog**; v pripravljenosti ostane označena brez utripanja.
- **Sedem 24-urnih palic**, po ena na dan, današnji dan je poudarjen, trenutni čas je označen.
- Gumb **Modifica orari**: odpre vodeno okno za urejanje.

![Kartica urnika - talno ogrevanje](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Neobvezni ključi:**

- `entity` - senzor urnika (najden samodejno; potreben le, če iskanje ne uspe)
- `title` - naslov kartice
- `status_entity` - senzor *Funzione della pompa adesso* (za animirano ikono)
- `normal_entity` - entiteta climate kroga (nastavljena temperatura)
- `comfort_offset_entity` - entiteta odmika Comfort
- `eco_offset_entity` - entiteta odmika Eco
- `temperature_entity` - entiteta izmerjene temperature

## 7. Kartica urnika: topla sanitarna voda

Ista kartica kot v [poglavju 6](#6-kartica-urnika-talno-ogrevanje), z istimi neobveznimi ključi, za krog tople vode.

![Kartica urnika - topla voda](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

## Okno za urejanje

Odpre se z gumbom **Modifica orari**. Koraki: izberite dneve (hitri gumbi *Lun–Ven*, *Sab–Dom*, *Tutti*), nastavite do 3 časovne okvire (od, do, stopnja z njeno temperaturo), preverite predogled in pritisnite **Salva su Kronoterm**.

<img src="../images/schedule-edit.png" alt="Okno za urejanje" width="320">

- Kar shranite, **nadomesti ves urnik izbranih dni**; ure, ki jih okvir ne pokriva, ostanejo **izklopljene**.
- Koraki po 15 minut; portal dovoljuje največje število menjav na dan: kartica pred pošiljanjem zavrne tisto, česar portal ne bi sprejel.
- Končni čas *00:00* pomeni polnoč (24:00).
- Sprememba na portalu se prikaže v približno 10 minutah (pri privzetem intervalu osveževanja). Za takojšnje branje pokličite `homeassistant.update_entity` na senzorju urnika: to storite pred urejanjem tukaj, ker shranjevanje nadomesti ves dan.

## 8. Kartica kompresorja

Kako močno dela kompresor in koliko porabi, na prvi pogled:

- glava z napisom **Kompresor deluje** (ali *stoji*) in trenutno funkcijo; ikona je zelena, ko kompresor deluje. Spodaj v treh stolpcih: vstopna (*Ingresso*) in izstopna temperatura kompresorja (*Uscita*) ter frekvenca inverterja (*Inverter*)
- **Obremenitev kompresorja** v odstotkih, z obročem. Če je oblak ne objavi, obroč kaže **ocenjeno obremenitev** in naslov to pove (*Carico stimato*): trenutna frekvenca inverterja glede na najvišjo v zadnjih dneh (najmanj 100 Hz)
- **Cikli** kompresorja v zadnjih 24 urah, s povprečnim trajanjem
- **Trenutna poraba** (električna)
- **Oddana moč** (proizvedena toplota) in **trenutni COP**, v drugi vrstici, samo kadar ju črpalka objavi: oblak ju danes ne objavlja, lokalna povezava Modbus pa ju. Brez vrednosti sta ploščici skriti in se sami vrneta
- obratovalne ure in zagoni pri ogrevanju (števec)
- opozorilo, ko je vklopljen eden od obeh alarmov kompresorja
- frekvenca inverterja in odtaljevanja zadnjih 6 dni ter ure po frekvenčnih pasovih (samo Cloud, glej spodaj)

> **Od kod poraba.** Pri povezavi Cloud jo integracija običajno izračuna kot *oddana moč ÷ COP*: to je ocena, ne vrednost merilnika. Ko oblak zavrača glavno stran, je to električna moč inverterja iz trendov portala, stara največ 10 minut.
>
> **Deluje ali stoji.** Kompresor deluje, ko je obremenitev nad 0 %. Če obremenitve ni, kartica uporabi senzor *Kompresor deluje*; če manjka tudi ta, pove samo, kaj dela črpalka.

![Kartica kompresorja](../images/compressor.png)

```yaml
type: custom:kronoterm-compressor-card
```

**Neobvezni ključi:**

- `title` - naslov kartice
- `status_entity` - senzor *Trenutna funkcija* (če se trenutna funkcija ne prikaže)
- `power_entity` - vaš senzor električne moči (merilnik ali pametna vtičnica): ima prednost pred porabo Kronoterm, ki se vrne, če vaš senzor nima veljavne številke v W ali kW

**Frekvenca inverterja in odtaljevanja**

Pri povezavi Cloud kartica pokaže en graf na dan, danes na vrhu, skupaj 6 dni, od 0 do 24 h s črto za vsako uro.

- Višina je **frekvenca v Hz** (povprečja 5 minut, povezana s krivuljo; lestvica sega do 100 Hz, po potrebi višje), barva pa se spreminja z višino glede na pas: do 40 Hz, 40-70 Hz, nad 70 Hz. Ravna črta pri 0 pomeni, da je kompresor stal, siva šrafura, da ni podatkov. Z miško ali prstom se pomaknite po grafu, da preberete uro in vrednost.
- Vsaka **zelena oznaka** je eno odtaljevanje na isti časovni lestvici: začne se ob uri začetka in je široka toliko, kolikor je trajalo (tanka oznaka, če konec ni znan).
- Obdobja **sanitarne vode** so v krivulji obarvana svetlo modro, prebrana iz zgodovine senzorja *Delovna funkcija* za zadnjih 6 dni (snemalnik Home Assistant jo mora hraniti: pri krajši zgodovini so obarvani samo razpoložljivi dnevi). Legenda prikaže »acqua sanitaria« samo, če taka obdobja obstajajo.
- Pod **Vstop** in **Izstop** je majhna opomba: gre za *plin* kompresorja, ne za vodo; plin na izstopu lahko doseže 100 °C in več.
- Število na desni pove, koliko odtaljevanj se je ta dan **začelo**; odtaljevanje čez polnoč je narisano v obeh dneh in šteto v prvem. Zgoraj desno je število v zadnjih 24 urah.
- Navpična črta v današnji vrstici je trenutni čas.
- **non ancora letto** in **–** pomenita, da dan še ni prebran: zgodovina se shrani in ob zagonu obnovi, zato je po ponovnem zagonu takoj na voljo. Samo ob prvi namestitvi jo je treba prebrati iz oblaka, v približno eni minuti; če se oblak ne odzove, se branje nadaljuje ob naslednji posodobitvi.

**Ure po pasovih (Ore per frequenza)**

En trak na dan, dolg 24 ur, z urami v vsakem pasu; na desni skupne ure delovanja in število ciklov. Cikel čez polnoč šteje v obeh dneh. Spodaj so ure zadnjih 24 ur.

Oblak ima eno točko na 5 minut: krajši postanek ali zagon morda ni viden. Podatki prihajajo iz trendov oblaka, prek senzorjev *Frekvenca inverterja (zgodovina)* in *Zadnje odtaljevanje*, ki ju kartica najde sama. Brez prvega se prikaže samo časovnica odtaljevanj (Sbrinamenti), brez obeh noben razdelek.

## Ko kartica kaže N/A

**N/A** pomeni, da oblak te vrednosti trenutno ne objavlja: kartica ni pokvarjena in ničesar ni treba nastaviti. Ploščica ostane na svojem mestu in se sama izpolni, ko se vrednost vrne. Izjema sta oddana moč in COP na kartici kompresorja: brez vrednosti sta skrita. V glavi kartic je manjkajoča vrednost črtica (**–**).

Od 23. 12. 2026 oblak Kronoterm nekaterim računom zavrača svojo glavno stran. V tem primeru:

- **Kartica kompresorja:** oddana moč in COP se ne prikažeta, ker ju nima nobena stran portala (lokalna povezava Modbus ju zagotavlja), namesto obremenitve pa je ocena iz frekvence inverterja. Stanje, poraba, temperature, frekvenca inverterja, ure in zagoni delujejo naprej.
- **Sistemska kartica:** trenutna funkcija, temperature, načini in stopnje delujejo naprej. Tlak postane **–**, če ga oblak ni objavil 6 ur. Obtočna črpalka tople vode je lahko prikazana kot ustavljena, ker njeno stanje ni znano.
- **Kartice urnika, upravljanja in bližnjic:** delujejo naprej. Pri bližnjicah gumb funkcije, katere stanja oblak ne objavi, ostane aktiven in deluje, vendar ne prikazuje pravega stanja (je »neznano«).

Podrobnosti in celoten seznam manjkajočih vrednosti so v [glavnem README](../../README.md#cloud-access-denied-since-23122026) (v angleščini).

## Če se kaj ne prikaže

- Star videz ali manjkajoča kartica: posodobite v HACS, znova zaženite Home Assistant, **Ctrl+F5**. V mobilni aplikaciji ponastavite predpomnilnik vmesnika v nastavitvah aplikacije.
- Animirana ikona ostaja siva: dodajte `status_entity: sensor.…` s senzorjem *Funzione della pompa adesso*.
- Manjka temperatura: dodajte ustrezen ključ `*_entity` (glej neobvezne ključe).
- Manjka gumb bližnjice: vaš sistem te entitete ne ponuja (npr. način dopusta obstaja samo pri sistemih samo s toplo vodo).

## Storitev za avtomatizacije

Urnik lahko zapišete tudi iz avtomatizacij s storitvijo `kronoterm.set_schedule` (primeri v glavnem README).

Če želite obvestilo, ko kompresor ure dolgo dela z visoko obremenitvijo ali se prepogosto zaganja in ustavlja, uvozite pripravljen blueprint: glejte [Automations](../../README.md#automations) v glavnem README (v angleščini).
