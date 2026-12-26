# Kartice Kronoterm za Home Assistant

[English](README.en.md) · [Italiano](README.it.md) · [Deutsch](README.de.md) · **Slovenščina**

Integracija vključuje **šest kartic**. Zasnovane so po vzoru portala Kronoterm, zato vse najdete na znanih mestih. Ničesar ni treba prenesti ali dodati kot vir: kartice se namestijo skupaj z integracijo.

## Pred začetkom

1. V HACS posodobite integracijo na najnovejšo različico.
2. **Znova zaženite Home Assistant.**
3. Stran v brskalniku osvežite s **Ctrl+F5** (sicer brskalnik morda še kaže staro kartico).
4. Uredite nadzorno ploščo, **Dodaj kartico → Ročno** in prilepite YAML kodo želene kartice.

> Urniki delujejo **samo prek oblaka (Cloud API)** (Modbus nima registrov za časovne okvire). Druge kartice delujejo z obema povezavama.

Entitete (temperature, odmiki, načini, stikala) se **najdejo samodejno**. Vsaka kartica sprejme tudi neobvezne ključe za določitev posamezne entitete, če samodejno iskanje ne zadošča.

## 1. Kartica urnika (talno ogrevanje in topla voda)

Prikaže tedenski urnik enega kroga in omogoča njegovo spreminjanje.

- **Naslovna vrstica:** animirana ikona + temperature. Ikona se premika samo, ko ta krog deluje (tla: dvigajoča se toplota; topla voda: dvigajoča se para). Sicer je siva in mirna.
- **Izmerjena in izračunana temperatura:** npr. *Ambiente 21,2 °C · Impostata calcolata 21,3 °C*: trenutno izmerjena temperatura in temperatura, ki jo toplotna črpalka trenutno dosega (OFF med premorom).
- **Legenda:** Comfort, Normal in Eco z njihovo **dejansko temperaturo** (Normal = nastavljena vrednost; Comfort/Eco = Normal plus odmik). Stopnja, ki jo trenutno določa urnik, je označena in **utripa le, ko črpalka res dela za ta krog**; v pripravljenosti ostane označena brez utripanja.
- **Sedem 24-urnih palic**, po ena na dan, današnji dan je poudarjen, trenutni čas je označen.
- Gumb **Modifica orari**: odpre vodeno okno za urejanje.

**Talno ogrevanje**

![Kartica urnika - talno ogrevanje](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Topla sanitarna voda**

![Kartica urnika - topla voda](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

**Neobvezni ključi:**

- `entity` - senzor urnika (najden samodejno; potreben le, če iskanje ne uspe)
- `title` - naslov kartice
- `status_entity` - senzor *Funzione della pompa adesso* (za animirano ikono)
- `normal_entity` - entiteta climate kroga (nastavljena temperatura)
- `comfort_offset_entity` - entiteta odmika Comfort
- `eco_offset_entity` - entiteta odmika Eco
- `temperature_entity` - entiteta izmerjene temperature

## 2. Okno za urejanje

Odpre se z gumbom **Modifica orari**. Koraki: izberite dneve (hitri gumbi *Lun–Ven*, *Sab–Dom*, *Tutti*), nastavite do 3 časovne okvire (od, do, stopnja z njeno temperaturo), preverite predogled in pritisnite **Salva su Kronoterm**.

<img src="../images/schedule-edit.png" alt="Okno za urejanje" width="320">

- Kar shranite, **nadomesti ves urnik izbranih dni**; ure, ki jih okvir ne pokriva, ostanejo **izklopljene**.
- Koraki po 15 minut; portal dovoljuje največje število menjav na dan: kartica pred pošiljanjem zavrne tisto, česar portal ne bi sprejel.
- Končni čas *00:00* pomeni polnoč (24:00).

## 3. Kartica upravljanja (kot stran *Base* na portalu)

Ena kartica na krog z enakimi štirimi polji kot na portalu:

- **Nastavljena temperatura** s puščicama gor/dol (0,1 °C tla, 1 °C topla voda).
- **Odmika Comfort in ECO** s puščicami.
- **Izračunana nastavljena temperatura:** vrednost, ki jo črpalka trenutno dosega, s stopnjo v uporabi (N, krona, list) ali OFF. Obarvana je po stopnji: Comfort oranžna, Eco zelena, Normal modra.
- **Način OFF / AUTO / ON.**

**Kaj pomenijo OFF / AUTO / ON**

- **AUTO** - krog sledi urnikom in uporablja odmika Comfort/ECO na nastavljeni temperaturi.
- **ON** - vedno vklopljen pri nastavljeni temperaturi (urniki se ne upoštevajo).
- **OFF** - vedno izklopljen.

Spremembe se pošljejo približno sekundo po zadnjem dotiku (več dotikov pošlje en sam ukaz). Preklop na OFF zahteva potrditev.

**Talno ogrevanje**

![Kartica upravljanja - tla](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Topla sanitarna voda**

![Kartica upravljanja - topla voda](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

**Neobvezni ključi:**

- `title` - naslov kartice
- `normal_entity` - entiteta climate kroga
- `comfort_offset_entity` - odmik Comfort (number)
- `eco_offset_entity` - odmik Eco (number)
- `current_setpoint_entity` - senzor izračunane temperature
- `schedule_entity` - senzor urnika (za stopnjo v uporabi)

## 4. Sistemska kartica (kot *Controllo del sistema* na portalu)

- **Pas na vrhu:** kaj trenutno dela črpalka, z animirano ikono: pipa s **padajočo kapljico** za toplo vodo, tla z dvigajočo se toploto za ogrevanje. Poleg tega temperatura dvižnega in povratnega voda (senzorja Cloud `hp_outlet_temperature` / `hp_inlet_temperature`) ter tlak sistema.
- **Ploščice** (zalogovnik, talno ogrevanje, topla voda): način, stopnja v uporabi, obtočna črpalka (se vrti, ko deluje), izmerjena in izračunana temperatura. Talno ogrevanje kaže tudi temperaturo dvižnega voda kroga. Zalogovnik kaže izmerjeno temperaturo, če ima tipalo; sicer kaže izračunano z oznako `calc.`, *N/A* pa samo, če manjkata obe.

![Sistemska kartica](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Neobvezni ključi:**

- `title` - naslov kartice
- `show_reservoir` - `false` skrije zalogovnik
- `status_entity` - senzor *Funzione della pompa adesso*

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

## 6. Kartica kompresorja

Kako močno dela kompresor in koliko porabi, na prvi pogled:

- zelena pika in **Kompresor deluje** (ali *stoji*), s trenutno funkcijo
- **Obremenitev kompresorja** v odstotkih, s trakom
- **Trenutna poraba** (električna), **oddana moč** (proizvedena toplota) in **trenutni COP**
- vstopna in izstopna temperatura kompresorja, frekvenca inverterja (samo, kadar jo oblak objavi), obratovalne ure in zagoni pri ogrevanju (števec)
- časovnica odtaljevanj zadnjih 6 dni (samo Cloud, glej spodaj)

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

**Časovnica odtaljevanj (Sbrinamenti)**

Pri povezavi Cloud kartica pokaže tudi, kdaj je črpalka odtaljevala: ena vrstica na dan, danes na vrhu, skupaj 6 dni, od 0 do 24 h s črto za vsako uro.

- Vsaka modra oznaka je eno odtaljevanje: začne se ob uri začetka in je široka toliko, kolikor je trajalo (tanka oznaka, če konec ni znan). Za ogled ur se z miško postavite nanjo.
- Število na desni pove, koliko odtaljevanj se je ta dan **začelo**; odtaljevanje čez polnoč je narisano v obeh dneh in šteto v prvem. Zgoraj desno je število v zadnjih 24 urah.
- **–** namesto števila pomeni, da dan še ni prebran: po ponovnem zagonu pretekli dnevi prihajajo po eden na posodobitev, s privzetim intervalom v približno pol ure.

Podatki prihajajo iz trendov oblaka, prek senzorjev *Zadnje odtaljevanje* in *Odtaljevanja v zadnjih 24 urah*, ki ju kartica najde sama. Če prvega ni ali ni na voljo, se razdelek ne prikaže.

## Ko kartica kaže N/A

**N/A** pomeni, da oblak te vrednosti trenutno ne objavlja: kartica ni pokvarjena in ničesar ni treba nastaviti. Ploščica ostane na svojem mestu in se sama izpolni, ko se vrednost vrne.

Od 23. 12. 2026 oblak Kronoterm nekaterim računom zavrača svojo glavno stran. V tem primeru:

- **Kartica kompresorja:** obremenitev, oddana moč in COP kažejo *N/A*, ker jih nima nobena stran portala. Stanje, poraba, temperature, frekvenca inverterja, ure in zagoni delujejo naprej.
- **Sistemska kartica:** trenutna funkcija, temperature, načini in stopnje delujejo naprej. Tlak izgine, če ga oblak ni objavil 6 ur. Obtočna črpalka tople vode je lahko prikazana kot ustavljena, ker njeno stanje ni znano.
- **Kartice urnika, upravljanja in bližnjic:** delujejo naprej. Pri bližnjicah gumb funkcije, katere stanja oblak ne objavi, ostane aktiven in deluje, vendar ne prikazuje pravega stanja (je »neznano«).

Podrobnosti in celoten seznam manjkajočih vrednosti so v [glavnem README](../../README.md#cloud-access-denied-since-23122026) (v angleščini).

## Če se kaj ne prikaže

- Star videz ali manjkajoča kartica: posodobite v HACS, znova zaženite Home Assistant, **Ctrl+F5**. V mobilni aplikaciji ponastavite predpomnilnik vmesnika v nastavitvah aplikacije.
- Animirana ikona ostaja siva: dodajte `status_entity: sensor.…` s senzorjem *Funzione della pompa adesso*.
- Manjka temperatura: dodajte ustrezen ključ `*_entity` (glej neobvezne ključe).
- Manjka gumb bližnjice: vaš sistem te entitete ne ponuja (npr. način dopusta obstaja samo pri sistemih samo s toplo vodo).

## Storitev za avtomatizacije

Urnik lahko zapišete tudi iz avtomatizacij s storitvijo `kronoterm.set_schedule` (primeri v glavnem README).
