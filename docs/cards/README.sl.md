# Kartice Kronoterm za Home Assistant

[English](README.en.md) · [Italiano](README.it.md) · [Deutsch](README.de.md) · **Slovenščina**

Integracija vključuje **šest vrst kartic**, osem kartic na popolni nadzorni plošči. Zasnovane so po vzoru portala Kronoterm, zato vse najdete na znanih mestih. Ničesar ni treba prenesti ali dodati kot vir: kartice se namestijo skupaj z integracijo.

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
| `quick_switch` | `true`, `false` | `true` | gumb s paleto zgoraj desno |
| `title` | besedilo | brez | nadomesti stanje v naslovu; stanje se premakne pod naslov |
| `status_entity` | entiteta | samodejno | senzor *Working function* |
| `power_entity` | entiteta | samodejno | vaš senzor električne moči (števec ali vtičnica) |

**Trije videzi**

- `mista` - hiša v prerezu, z enoto zunaj, zalogovnikom v tehničnem prostoru in ogrevanimi tlemi v dnevni sobi; vse številke so spodaj.
- `fedele` - hiša, vidna poševno od zgoraj, s številkami okoli nje.
- `schema` - shema sistema: enota, cevi, zalogovnik in plasti ogrevanih tal.

**Barva enote.** `grigio` (svetlo siva stranica, antracitna sprednja stran) je privzeta. `bianco` (bela) in `antracite` (antracitna) sta samo primera, ne uradni barvi proizvajalca. Za drugo barvo zapišite šestnajstiško kodo **v narekovajih**: brez njih YAML znak `#` prebere kot komentar. Neveljavna koda velja kot `grigio`.

```yaml
# te vrstice dodajte kartici
style: schema
unit_color: "#6f8a7a"
quick_switch: false
```

**Kako izbrati videz in barvo**

- **V urejevalniku:** *Uredi nadzorno ploščo*, nato svinčnik kartice. Videz izberite s sličicami, barvo pa s pikami ali v šestnajstiškem polju. Velja za vse.
- **Na kartici:** gumb s paleto zgoraj desno odpre iste izbire. Izbira se shrani v brskalnik in velja **samo na tej napravi**, kjer ima prednost pred nastavitvijo. Odstranite jo tako, da znova izberete nastavljeni videz in barvo ali ju spremenite v urejevalniku. Z `quick_switch: false` gumb izgine in shranjene izbire ne veljajo. Med urejanjem nadzorne plošče kartica vedno kaže nastavitev.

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
| Zunanja temperatura | zrak zunaj | `temperature_outside` |
| Talno ogrevanje | izmerjena temperatura in tista, ki jo črpalka dosega | climate `loop_1_temperature`, `loop_1_room_current_setpoint` ali `loop_1_current_setpoint` |
| *mandata* (pod talnim ogrevanjem) | temperatura dvižnega voda: voda na vstopu v talni krog | `loop_1_inlet_temperature` |
| Topla voda | enako za zalogovnik | climate ali senzor `dhw_temperature`, `dhw_current_setpoint` |
| Inverter | frekvenca kompresorja v Hz | `inverter_frequency` |
| Poraba (*Consumo*) | trenutna električna moč | `current_heating_cooling_power` ali oddana moč ÷ COP |
| *Gas in uscita* | plin na izstopu iz kompresorja, **ne voda** | `temperature_compressor_outlet` |

**Animacije**

- **Topla voda:** zasvetijo cevi do zalogovnika in cevna kača. **Ogrevanje:** cevi do tal in tla. Vedno samo eno, ker črpalka naenkrat dela le eno stvar.
- **Zrak in lamele** se premikajo, dokler kompresor deluje (`compressor_running`). Hitrost sledi frekvenci inverterja.
- **Odtaljevanje:** v vseh videzih je enota prekrita z ivjem, s paro in kapljicami. To ni videz, ki bi ga izbrali: pojavi se sam.
- **Nebo:** zora, dan, sončni zahod in noč sledijo `sun.sun` v časovnem pasu Home Assistanta; brez `sun.sun` je sončni vzhod ob 7:30, zahod pa ob 17:30. Vreme ni prikazano.
- Če naprava zahteva manj gibanja, vse miruje.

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

Spremembe se pošljejo približno sekundo po zadnjem dotiku (več dotikov pošlje en sam ukaz). Preklop na OFF zahteva potrditev.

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

- Vklop/izklop toplotne črpalke (pred izklopom vpraša)
- Antilegionela
- Hitro segrevanje tople vode
- Cirkulacija tople vode
- Način dopusta
- Dodatni in rezervni vir
- Režim ogrevanje / OFF / hlajenje (če izbirnik obstaja)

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
- `power_entity` - vaš senzor električne moči (merilnik ali pametna vtičnica): ima prednost pred izračunano porabo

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
