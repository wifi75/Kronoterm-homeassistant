# Cartes Kronoterm pour Home Assistant

[English](README.en.md) · [Italiano](README.it.md) · [Deutsch](README.de.md) · [Slovenščina](README.sl.md) · **Français** · [Español](README.es.md)

L'intégration fournit **six types de cartes**, soit huit cartes sur un tableau de bord complet. Elles ressemblent au portail Kronoterm : vous retrouvez les mêmes choses aux mêmes endroits. Rien à télécharger et aucune ressource à ajouter : elles s'installent avec l'intégration.

## Les six cartes en un coup d'œil

Voici les cartes que l'intégration ajoute à Home Assistant. Les noms sont en italien, exactement comme dans le sélecteur de cartes.

| Aperçu | Nom dans le sélecteur de cartes | Type YAML | À quoi elle sert |
| --- | --- | --- | --- |
| <img src="../images/cards/thumb-base.png" alt="Aperçu de la carte Kronoterm - Base" width="180"> | **[Kronoterm - Base](#1-carte-base-carte-principale)** | `custom:kronoterm-base-card` | La carte principale : toute l'installation dans un dessin animé, avec les températures, la fréquence de l'inverter, la consommation et un graphique des dernières 24 heures. |
| <img src="../images/cards/thumb-system.png" alt="Aperçu de la carte Kronoterm - controllo del sistema" width="180"> | **[Kronoterm - controllo del sistema](#2-carte-système-comme-controllo-del-sistema-dans-le-portail)** | `custom:kronoterm-system-card` | Ce que fait la pompe en ce moment, le départ, le retour et la pression, et l'état du ballon, du chauffage au sol et de l'eau chaude. |
| <img src="../images/cards/thumb-control-floor.png" alt="Aperçu de la carte Kronoterm - comandi circuito" width="180"> | **[Kronoterm - comandi circuito](#3-carte-de-commande--chauffage-au-sol-comme-la-page-base-du-portail)** | `custom:kronoterm-control-card`<br>nécessite `circuit: floor` ou `circuit: dhw` | Température de consigne, décalages Comfort et Eco et mode OFF / AUTO / ON d'un circuit. Chapitre : [chauffage au sol](#3-carte-de-commande--chauffage-au-sol-comme-la-page-base-du-portail), [eau chaude](#4-carte-de-commande--eau-chaude). |
| <img src="../images/cards/thumb-shortcuts.png" alt="Aperçu de la carte Kronoterm - scorciatoie" width="180"> | **[Kronoterm - scorciatoie](#5-carte-des-raccourcis-comme-scorciatoie-dans-le-portail)** | `custom:kronoterm-shortcuts-card` | Boutons ronds pour la marche/arrêt de la pompe, la fonction anti-légionelles, le chauffage rapide de l'eau, la circulation et les sources de chaleur. |
| <img src="../images/cards/thumb-schedule.png" alt="Aperçu de la carte Kronoterm - orari" width="180"> | **[Kronoterm - orari](#6-carte-des-horaires--chauffage-au-sol)** | `custom:kronoterm-schedule-card`<br>nécessite `circuit: floor` ou `circuit: dhw` | Le programme hebdomadaire d'un circuit, avec modification guidée (Cloud uniquement). Chapitre : [chauffage au sol](#6-carte-des-horaires--chauffage-au-sol), [eau chaude](#7-carte-des-horaires--eau-chaude). |
| <img src="../images/cards/thumb-compressor.png" alt="Aperçu de la carte Kronoterm - compressore" width="180"> | **[Kronoterm - compressore](#8-carte-du-compresseur)** | `custom:kronoterm-compressor-card` | Charge, consommation, cycles, fréquence de l'inverter et dégivrages des 6 derniers jours. |

> **Les six cartes sont incluses dans l'intégration :** il n'y a rien d'autre à installer. Pour les trouver, ouvrez *Modifier le tableau de bord → Ajouter une carte* et cherchez « Kronoterm ». Après une mise à jour, redémarrez Home Assistant et actualisez le navigateur avec **Ctrl+Maj+R** ; dans l'application mobile, réinitialisez le cache de l'interface depuis les paramètres de l'application. Les aperçus utilisent des données d'exemple ; celui du compresseur ne montre que la partie supérieure de la carte.

## Avant de commencer

1. Mettez à jour l'intégration vers la dernière version dans HACS.
2. **Redémarrez Home Assistant.**
3. Rechargez la page du navigateur avec **Ctrl+F5** (sinon, le navigateur peut continuer à afficher l'ancienne carte).
4. Ajoutez les cartes : voir [Comment ajouter les cartes à votre tableau de bord](#comment-ajouter-les-cartes-à-votre-tableau-de-bord).

> Les horaires fonctionnent **uniquement avec l'API Cloud** (Modbus n'a pas de registres pour les plages horaires). Les autres cartes fonctionnent avec les deux connexions.

Les entités (températures, décalages, modes, interrupteurs) sont **trouvées automatiquement**. Chaque carte accepte aussi des clés facultatives pour indiquer une entité précise si la recherche automatique échoue.

## Comment ajouter les cartes à votre tableau de bord

1. **Installez l'intégration.** Avec HACS : *HACS → ⋮ → Dépôts personnalisés*, ajoutez `https://github.com/wifi75/Kronoterm-homeassistant` (catégorie *Intégration*), puis cherchez « Kronoterm » et téléchargez-la. À la main : téléchargez `kronoterm.zip` depuis la [dernière version](https://github.com/wifi75/Kronoterm-homeassistant/releases/latest) et extrayez-le dans `config/custom_components/kronoterm`.
2. **Redémarrez Home Assistant** et, la première fois, ajoutez l'intégration dans *Paramètres → Appareils et services*.
3. **Rechargez la page avec Ctrl+F5** (Cmd+Maj+R sur Mac).
4. Ouvrez le tableau de bord et choisissez **Modifier le tableau de bord** (le crayon en haut à droite), puis **Ajouter une carte**.
5. **Cherchez « Kronoterm »** et choisissez une carte. La carte Base a un éditeur visuel, avec un aperçu. Les autres cartes n'en ont pas : l'éditeur YAML s'ouvre, déjà rempli. Pour l'eau chaude, remplacez `circuit: floor` par `circuit: dhw`.
6. Ou choisissez **Manuel** et collez l'un des blocs ci-dessous. Puis **Enregistrer**, et recommencez pour chaque carte.

**Ordre conseillé :** Base, système, commandes du chauffage au sol, commandes de l'eau chaude, raccourcis, horaires du chauffage au sol, horaires de l'eau chaude, compresseur. La carte Base vient en premier parce qu'elle résume toute l'installation ; viennent ensuite le détail de ce que fait la pompe, les commandes de tous les jours, les horaires et enfin l'historique du compresseur, qui est la carte la plus haute. Ce guide suit le même ordre.

`circuit` est obligatoire pour les cartes de commande et des horaires (`floor` ou `dhw`) ; `title` est toujours facultatif. Les autres clés sont décrites dans le chapitre de chaque carte.

```yaml
# 1 - Base (carte principale)
type: custom:kronoterm-base-card
style: mista
```

```yaml
# 2 - Système
type: custom:kronoterm-system-card
title: Pompe à chaleur
show_reservoir: true
```

```yaml
# 3 - Commandes du chauffage au sol
type: custom:kronoterm-control-card
circuit: floor
title: Chauffage au sol
```

```yaml
# 4 - Commandes de l'eau chaude
type: custom:kronoterm-control-card
circuit: dhw
title: Eau chaude
```

```yaml
# 5 - Raccourcis
type: custom:kronoterm-shortcuts-card
title: Raccourcis
```

```yaml
# 6 - Horaires du chauffage au sol
type: custom:kronoterm-schedule-card
circuit: floor
title: Horaires du chauffage au sol
```

```yaml
# 7 - Horaires de l'eau chaude
type: custom:kronoterm-schedule-card
circuit: dhw
title: Horaires de l'eau chaude
```

```yaml
# 8 - Compresseur
type: custom:kronoterm-compressor-card
title: Compresseur
```

## 1. Carte Base (carte principale)

Toute l'installation en un coup d'œil : la maison, l'unité extérieure, le ballon d'eau chaude et le chauffage au sol, animés selon ce que fait la pompe. Les chiffres sont les valeurs réelles de vos capteurs ; le dessin qui les entoure est décoratif.

![Carte Base, aspect « mista »](../images/base.png)

```yaml
type: custom:kronoterm-base-card
style: mista
```

**Options** (toutes facultatives) :

| Option | Valeurs | Par défaut | Effet |
| --- | --- | --- | --- |
| `style` | `mista`, `fedele`, `schema` | `mista` | aspect du dessin |
| `unit_color` | `grigio`, `bianco`, `antracite` ou `"#rrggbb"` | `grigio` | couleur de l'unité extérieure |
| `solar_panels` | `true`, `false` | `false` | panneaux photovoltaïques dessinés sur le toit (`fedele` et `mista` uniquement) |
| `pv_entity` | entité | aucune | capteur de la puissance produite, en W ou kW : pendant la production, la carte affiche la puissance et anime les panneaux. Sans effet sans `solar_panels: true` |
| `quick_switch` | `true`, `false` | `true` | bouton de la palette en haut à droite |
| `title` | texte | aucun | remplace l'état comme titre ; l'état passe en dessous |
| `status_entity` | entité | automatique | capteur *Working function* |
| `power_entity` | entité | automatique | votre propre capteur de puissance électrique, en W ou kW (compteur, pince ampèremétrique ou prise connectée) : il remplace la consommation Kronoterm |
| `outdoor_temp_entity` | entité | automatique | votre propre capteur de température extérieure, en °C ou °F (affichée en °C) : il remplace la valeur Kronoterm |
| `consumption_chart` | `true`, `false` | `true` | graphique de la consommation des dernières 24 heures, sous les chiffres |
| `chart_style` | `curva`, `barre`, `striscia` | `curva` | style de ce graphique |

**Les trois aspects**

- `mista` - maison en coupe, avec l'unité à l'extérieur, le ballon dans le local technique et le sol chauffé dans le séjour ; tous les chiffres sont en dessous.
- `fedele` - la maison vue d'en haut, de biais, avec les chiffres tout autour.
- `schema` - schéma de l'installation : unité, tuyaux, ballon et couches du sol chauffé.

| `fedele` | `mista` | `schema` |
| --- | --- | --- |
| <img src="../images/base/base-fedele.png" alt="Carte Base, aspect 'fedele', de jour" width="250"> | <img src="../images/base/base-giorno.png" alt="Carte Base, aspect 'mista', de jour" width="250"> | <img src="../images/base/base-schema.png" alt="Carte Base, aspect 'schema', de jour" width="250"> |

**Jour et nuit**

Le ciel, ainsi que la lumière sur la maison et le terrain, changent avec l'heure de la journée dans les trois aspects. Il y a quatre phases :

- **aube**, rose, de 40 minutes avant le lever du soleil à 40 minutes après ;
- **jour**, bleu avec soleil et nuages ;
- **crépuscule**, orange, de 40 minutes avant le coucher du soleil à 40 minutes après ;
- **nuit**, sombre avec lune et étoiles.

Le lever et le coucher du soleil proviennent de `sun.sun`, dans le fuseau horaire de Home Assistant. Sans `sun.sun`, la carte utilise 7 h 30 et 17 h 30. Il n'y a rien à régler, et la météo n'est pas représentée.

| Jour | Crépuscule | Nuit |
| --- | --- | --- |
| <img src="../images/base/base-giorno.png" alt="Carte Base de jour : ciel bleu avec soleil et nuages" width="250"> | <img src="../images/base/base-alba-tramonto.png" alt="Carte Base au coucher du soleil : ciel orange et violet, soleil bas" width="250"> | <img src="../images/base/base-notte.png" alt="Carte Base de nuit : ciel sombre avec lune et étoiles" width="250"> |

**Couleur de l'unité.** `grigio` (côté gris clair, façade anthracite) est la valeur par défaut. `bianco` (blanc) et `antracite` (anthracite) ne sont que des exemples, pas les couleurs officielles du fabricant. Pour toute autre couleur, écrivez le code hexadécimal **entre guillemets** : sans eux, YAML lit `#` comme un commentaire. Un code non valide équivaut à `grigio`.

```yaml
# ajoutez ces lignes à la carte
style: schema
unit_color: "#6f8a7a"
quick_switch: false
```

**Panneaux solaires**

Avec `solar_panels: true`, le toit porte des panneaux, clairs le jour et sombres la nuit. Dans `schema` il n'y a pas de toit : l'option n'y change rien. Si vous ajoutez `pv_entity`, tant que la production dépasse 20 W, une étiquette au-dessus du toit affiche la puissance (`FV 850 W`, `FV 3,4 kW`) avec une petite barre, les rayons du soleil atteignent les panneaux, un reflet les parcourt et des étincelles descendent le long du toit jusqu'au tableau électrique de la maison. Plus la puissance est élevée, plus les étincelles sont rapprochées et rapides et plus la lueur est forte ; l'échelle est fixe, pleine à 6 kW. En dessous de ce seuil de 20 W, sans valeur numérique ou avec une unité autre que W et kW, il n'y a pas d'étiquette et les panneaux restent immobiles.

| Production élevée, 3,4 kW | Production faible, 0,4 kW |
| --- | --- |
| <img src="../images/base/base-solare-produzione.png" alt="Carte Base avec panneaux solaires : étiquette FV 3,4 kW, rayons du soleil et étincelles rapprochées" width="320"> | <img src="../images/base/base-solare-poca.png" alt="Carte Base avec panneaux solaires : étiquette FV 400 W, barre courte et peu d'étincelles" width="320"> |

Le flux en mouvement, à 3,4 kW :

<img src="../images/base/base-solare-flusso.webp" alt="Animation de la carte Base : des étincelles descendent des panneaux solaires jusqu'au tableau électrique de la maison" width="420">

```yaml
# ajoutez ces lignes à la carte
solar_panels: true
pv_entity: sensor.fotovoltaico_potenza
```

**Votre propre capteur de consommation.** Avec `power_entity`, la tuile *Consumo* affiche votre capteur au lieu de la valeur Kronoterm ; au survol apparaît « da sensore proprio » (depuis votre propre capteur). Si le capteur n'a pas de valeur numérique valide, la valeur Kronoterm revient d'elle-même.

```yaml
# ajoutez cette ligne à la carte
power_entity: sensor.contatore_potenza
```

**Votre propre capteur de température extérieure.** Avec `outdoor_temp_entity`, la température extérieure provient de votre capteur, avec la même indication « da sensore proprio ». Une valeur en °F est convertie en °C. Sans valeur numérique valide, ou avec une autre unité, la valeur Kronoterm revient d'elle-même.

```yaml
# ajoutez cette ligne à la carte
outdoor_temp_entity: sensor.termometro_esterno
```

**Consommation des dernières 24 heures**

Sous les chiffres, dans les trois aspects, un graphique montre combien la pompe a consommé au cours des dernières 24 heures et à quels moments se sont produits les pics. `chart_style` permet de choisir l'un des trois styles :

- `curva` - une courbe allant des couleurs froides aux couleurs chaudes, avec la puissance et l'heure du pic le plus élevé, l'heure des autres pics, la moyenne et l'énergie estimée ;
- `barre` - une barre toutes les 15 minutes, verte, ambre, et rouge au-dessus de 70 % du maximum, avec la moyenne en ligne pointillée ;
- `striscia` - l'énergie estimée et les trois pics les plus élevés avec heure et puissance, une bande de couleur des 24 heures et une petite courbe en dessous.

| `curva` | `barre` | `striscia` |
| --- | --- | --- |
| <img src="../images/base/base-consumi-curva.png" alt="Carte Base, graphique 'curva' : courbe colorée avec le pic de 2,4 kW à 07:40" width="250"> | <img src="../images/base/base-consumi-barre.png" alt="Carte Base, graphique 'barre' : barres vertes, ambre et rouges avec la ligne de la moyenne" width="250"> | <img src="../images/base/base-consumi-striscia.png" alt="Carte Base, graphique 'striscia' : 19 kWh, trois pics numérotés, bande de couleur et courbe" width="250"> |

```yaml
# ajoutez cette ligne à la carte
chart_style: barre
```

Avec `consumption_chart: false`, le graphique n'est pas affiché.

- **Données :** l'historique que Home Assistant conserve pour le capteur utilisé par *Consumo* (`power_entity` si vous l'avez défini, sinon celui de Kronoterm), en W ou kW. Il est relu toutes les 5 minutes environ. Chaque point est la valeur la plus élevée de 5 minutes (15 dans les barres et dans la bande).
- **L'énergie (kWh)** est une estimation calculée à partir de la puissance, pas un relevé de compteur.
- **Pics :** trois au maximum, espacés d'au moins 45 minutes et supérieurs à 60 % du maximum. Si deux étiquettes devaient se chevaucher, l'une est omise.
- **Lire une valeur :** déplacez le pointeur ou le doigt sur le graphique, ou sélectionnez-le avec Tab et utilisez les touches fléchées (Page précédente et Page suivante déplacent d'une heure, Échap ferme).
- **Sans historique :** si le capteur est exclu de l'enregistreur (recorder), s'il a moins de 6 valeurs en 24 heures ou s'il a une autre unité, le graphique est absent. Avec moins de 20 heures de données, il indique « dati parziali » (données partielles).
- **Depuis la palette**, vous pouvez activer ou désactiver le graphique et changer son style ; comme les autres choix de la palette, cela vaut pour votre utilisateur Home Assistant, sur tous vos appareils.

**Comment choisir l'aspect et la couleur**

- **Dans l'éditeur :** *Modifier le tableau de bord*, puis le crayon de la carte. Choisissez l'aspect à partir des vignettes et la couleur avec les pastilles ou le champ hexadécimal. En dessous se trouvent le capteur de consommation (*Sensore consumi*), le capteur de température extérieure (*Sensore temperatura esterna*), l'interrupteur *Pannelli FV* et, si les panneaux sont activés, le capteur de production (*Sensore produzione FV*). Cela vaut pour tout le monde.
- **Depuis la carte :** le bouton de la palette en haut à droite ouvre les mêmes choix : l'aspect, la couleur, l'interrupteur *Pannelli FV*, l'interrupteur *Consumi 24 ore* avec les trois styles de graphique, et trois menus avec les capteurs de Home Assistant : *Sensore consumi*, *Sensore temperatura esterna* et, si les panneaux sont activés, *Sensore produzione FV*. *Predefinito Kronoterm* rétablit la valeur Kronoterm, *Nessuno* retire le capteur de production. Le choix est enregistré **sur le serveur Home Assistant, pour l'utilisateur connecté**, et l'emporte sur la configuration. Revenir à la valeur configurée le supprime. Les choix de la palette sont conservés quand vous modifiez les autres options de la carte ; une valeur écrite dans l'éditeur ou en YAML l'emporte pour cette option. Une valeur choisie dans l'éditeur supprime immédiatement, pour votre utilisateur, le choix de la palette qui la masquait, même si vous annulez ensuite la modification. Les cartes Base d'un même utilisateur partagent ces choix pour les options configurées avec la même valeur. Avec `quick_switch: false`, le bouton disparaît et les choix enregistrés sont ignorés. Pendant que vous modifiez le tableau de bord, la carte montre toujours la configuration.

**Où sont enregistrés les choix de la palette**

- **Ils sont conservés** après les mises à jour, les redémarrages et l'effacement du cache du navigateur ou de l'application, et ils vous suivent sur chaque appareil où vous vous connectez avec le **même utilisateur Home Assistant** (application du téléphone et navigateur). Un autre appareil les récupère quand vous revenez à la carte et, dans tous les cas, en 5 minutes environ tant qu'elle est visible.
- **Chaque choix s'enregistre tout seul.** Le bouton **Salva** (enregistrer) l'écrit tout de suite, le relit depuis le serveur et affiche **Salvato su Home Assistant ✓** ou **Non riesco a salvare** avec la raison ; le bouton devient alors **Riprova** (réessayer). Sans connexion, le choix reste sur l'appareil et est envoyé plus tard.
- **Le point à côté du titre** est vert quand tout est sur le serveur (*Sincronizzato* avec l'heure), orange quand un choix n'est pas encore enregistré, rouge quand le serveur est injoignable.
- **Des utilisateurs différents ont des choix différents.** Une tablette murale avec son propre utilisateur a les siens.

> **Pour partager les choix avec tous les utilisateurs**, appuyez sur **Copia configurazione** (copier la configuration), puis *Modifier le tableau de bord* → crayon de la carte → *Afficher l'éditeur de code*, remplacez le texte par celui que vous avez copié et enregistrez. La carte ne modifie jamais d'elle-même la configuration du tableau de bord.

<img src="../images/base/base-tavolozza.png" alt="Palette de la carte Base : aspects, couleurs, interrupteur des panneaux, état de la synchronisation et boutons Salva et Copia configurazione" width="420">

**Ce que montre chaque élément et ce qu'il lui faut**

Un élément sans son entité, ou un chiffre sans valeur, n'est pas affiché : pas de tuiles vides.

| Élément | Ce qu'il montre | Entité (clé) |
| --- | --- | --- |
| Titre | ce que fait la pompe | `working_function`, `defrost_status` |
| *Accesa* / *Spenta* | pompe en marche ou à l'arrêt | `heatpump_switch` ; si son état est inconnu, la fonction en cours |
| *Riscald.*, *Acqua* | la fonction en cours (chauffage, eau), une seule à la fois | `working_function` |
| *Sbrin.* | dégivrage en cours | `defrost_status` |
| *Allarmi* | rouge en cas d'avertissement, d'erreur ou d'alarme | `error_warning`, `cloud_error` |
| *Cloud* | le module cloud de la pompe est connecté (API Cloud uniquement) | `cloud_module_connection` |
| Température extérieure | air extérieur | `temperature_outside` ; `outdoor_temp_entity` est prioritaire |
| Chauffage au sol | température mesurée et température visée par la pompe | climate `loop_1_temperature`, `loop_1_room_current_setpoint` ou `loop_1_current_setpoint` |
| *mandata* (sous le chauffage au sol) | température de départ : l'eau qui entre dans le circuit du sol | `loop_1_inlet_temperature` (*Loop 1 Inlet Temperature*) |
| Eau chaude | la même chose, pour le ballon | climate ou capteur `dhw_temperature`, `dhw_current_setpoint` |
| Inverter | fréquence du compresseur en Hz | `inverter_frequency` |
| Consommation (*Consumo*) | puissance électrique actuelle | `current_heating_cooling_power`, ou puissance thermique ÷ COP ; `power_entity` est prioritaire |
| *Gas in uscita* | gaz à la sortie du compresseur, **pas de l'eau** | `temperature_compressor_outlet` |

**Animations**

- **Eau chaude :** les tuyaux vers le ballon et le serpentin s'illuminent. **Chauffage :** les tuyaux vers le sol et le sol lui-même. Un seul à la fois, car la pompe ne fait qu'une chose à la fois.
- **L'air et les ailettes** bougent tant que le compresseur tourne (`compressor_running`). La vitesse suit la fréquence de l'inverter.
- **Dégivrage :** dans tous les aspects, l'unité se couvre de givre, avec de la vapeur et des gouttes. Ce n'est pas un aspect à choisir : il apparaît tout seul.
- **Panneaux photovoltaïques :** rayons du soleil, reflet et flux d'étincelles vers la maison tant que `pv_entity` indique une production, plus animés quand la puissance augmente.
- **Ciel :** aube, jour, crépuscule et nuit, voir *Jour et nuit* ci-dessus.
- Si votre appareil demande de réduire les animations, tout reste immobile ; l'étiquette photovoltaïque avec la puissance reste, et le graphique apparaît sans l'effet de tracé.

La scène du dégivrage :

<img src="../images/base/base-sbrinamento.png" alt="Carte Base pendant un dégivrage : l'unité extérieure est couverte de givre, avec des gouttes et des glaçons" width="420">

Si un circuit n'existe pas (par exemple pas d'eau chaude), il disparaît aussi du dessin.

La carte est toujours sombre, même avec un thème clair.

## 2. Carte système (comme *Controllo del sistema* dans le portail)

- **En-tête :** ce que fait la pompe, avec une icône animée : robinet avec une **goutte qui tombe** pour l'eau chaude, sol avec chaleur qui monte pour le chauffage. En dessous, sur trois colonnes : température de départ (*Mandata*), température de retour (*Ritorno* ; capteurs Cloud `hp_outlet_temperature` / `hp_inlet_temperature`) et pression de l'installation (*Pressione*). Avec `title`, l'état passe sous le titre.
- **Tuiles** (ballon, chauffage au sol, eau chaude) : mode, niveau en cours, pompe de circulation (elle tourne quand elle est en marche), température mesurée et calculée. Le chauffage au sol affiche aussi la température de départ du circuit. Le ballon affiche sa température mesurée s'il a une sonde ; sinon il affiche la température calculée, marquée `calc.`, et *N/A* seulement si les deux manquent.

![Carte système](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Clés facultatives :**

- `title` - titre de la carte
- `show_reservoir` - `false` masque la tuile du ballon
- `status_entity` - capteur *Funzione della pompa adesso*

## 3. Carte de commande : chauffage au sol (comme la page *Base* du portail)

Une carte par circuit, avec les quatre mêmes tuiles que le portail :

- **Température de consigne** avec flèches haut/bas (0,1 °C pour le sol, 1 °C pour l'eau chaude).
- **Décalages Comfort et ECO** avec flèches.
- **Température de consigne calculée :** la valeur que la pompe vise en ce moment, avec le niveau en cours (N, couronne, feuille) ou OFF. Sa couleur dépend du niveau : Comfort orange, Eco vert, Normal bleu.
- **Mode OFF / AUTO / ON :** OFF rouge, AUTO ocre, ON vert. Seul le mode en cours est rempli de sa couleur ; les deux autres restent neutres.

**Ce que signifient OFF / AUTO / ON**

- **AUTO** - le circuit suit les horaires et applique les décalages Comfort/ECO à la température de consigne.
- **ON** - toujours en marche, à la température de consigne (horaires ignorés).
- **OFF** - toujours à l'arrêt.

Les modifications sont envoyées environ une seconde après votre dernier appui (plusieurs appuis n'envoient donc qu'une commande). Le passage sur OFF demande une confirmation dans un panneau au-dessus de la carte, avec **Spegni** (éteindre) et **Annulla** (annuler) : rien n'est envoyé tant que vous n'appuyez pas sur **Spegni**. Cela fonctionne aussi dans l'application Home Assistant.

![Carte de commande du chauffage au sol](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Clés facultatives :**

- `title` - titre de la carte
- `normal_entity` - entité climate du circuit
- `comfort_offset_entity` - décalage Comfort (number)
- `eco_offset_entity` - décalage Eco (number)
- `current_setpoint_entity` - capteur de la température de consigne calculée
- `schedule_entity` - capteur des horaires (pour connaître le niveau en cours)

## 4. Carte de commande : eau chaude

La même carte qu'au [chapitre 3](#3-carte-de-commande--chauffage-au-sol-comme-la-page-base-du-portail), avec les mêmes tuiles et les mêmes clés facultatives, pour le circuit d'eau chaude.

![Carte de commande de l'eau chaude](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

## 5. Carte des raccourcis (comme *Scorciatoie* dans le portail)

Boutons ronds, bleus quand ils sont actifs. Un bouton n'apparaît **que si l'entité correspondante existe** sur votre installation :

- Marche/arrêt de la pompe à chaleur (avant l'arrêt, un panneau au-dessus de la carte demande une confirmation avec **Spegni** (éteindre) et **Annulla** (annuler) ; cela fonctionne aussi dans l'application Home Assistant. La mise en marche est immédiate)
- Fonction anti-légionelles
- Chauffage rapide de l'eau chaude
- Circulation de l'eau chaude
- Mode vacances
- Source supplémentaire et source de réserve
- Régime chauffage / OFF / refroidissement (si le sélecteur existe). Le passage sur OFF demande une confirmation dans le même panneau au-dessus de la carte (**Metti su OFF** / **Annulla**) ; les autres régimes s'appliquent tout de suite.

![Carte des raccourcis](../images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Clés facultatives :**

- `title` - titre de la carte

## 6. Carte des horaires : chauffage au sol

Affiche le programme hebdomadaire d'un circuit et permet de le modifier.

- **En-tête :** icône animée à gauche, titre centré, températures en dessous. L'icône ne bouge que lorsque ce circuit fonctionne (sol : chaleur qui monte ; eau chaude : vapeur qui monte). Sinon elle est grise et immobile.
- **Température mesurée et calculée :** sur deux colonnes, p. ex. *Ambiente* 21,2 °C et *Impostata calcolata* 21,3 °C : la température mesurée maintenant et celle que la pompe à chaleur vise en ce moment (OFF pendant une pause).
- **Légende :** Comfort, Normal et Eco avec leur **température réelle** (Normal = la valeur réglée ; Comfort/Eco = Normal plus le décalage). Le niveau prévu par le programme en ce moment est mis en évidence et **ne clignote que lorsque la pompe travaille réellement pour ce circuit** ; en veille, il reste marqué sans clignoter.
- **Sept barres de 24 heures**, une par jour, avec le jour actuel mis en évidence et un repère à l'heure actuelle.
- Bouton **Modifica orari** : ouvre la fenêtre de modification guidée.

![Carte des horaires du chauffage au sol](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Clés facultatives :**

- `entity` - capteur des horaires (trouvé automatiquement ; nécessaire seulement si la recherche échoue)
- `title` - titre de la carte
- `status_entity` - capteur *Funzione della pompa adesso* (pour l'icône animée)
- `normal_entity` - entité climate du circuit (température de consigne)
- `comfort_offset_entity` - entité du décalage Comfort
- `eco_offset_entity` - entité du décalage Eco
- `temperature_entity` - entité de la température mesurée

## 7. Carte des horaires : eau chaude

La même carte qu'au [chapitre 6](#6-carte-des-horaires--chauffage-au-sol), avec les mêmes clés facultatives, pour le circuit d'eau chaude.

![Carte des horaires de l'eau chaude](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

## Fenêtre de modification

Elle s'ouvre avec **Modifica orari**. Étapes : choisissez les jours (boutons rapides *Lun–Ven*, *Sab–Dom*, *Tutti*), définissez jusqu'à 3 plages horaires (de, à, niveau avec sa température), vérifiez l'aperçu et appuyez sur **Salva su Kronoterm**.

<img src="../images/schedule-edit.png" alt="Fenêtre de modification" width="320">

- Ce que vous enregistrez **remplace tout le programme des jours choisis** ; les heures non couvertes par une plage restent **à l'arrêt**.
- Pas de 15 minutes ; le portail autorise un nombre maximal de changements par jour : la carte refuse, avant l'envoi, tout ce que le portail n'accepterait pas.
- L'heure de fin *00:00* signifie minuit (24:00).
- Une modification faite sur le portail apparaît en 10 minutes environ (avec l'intervalle de mise à jour par défaut). Pour la lire tout de suite, appelez `homeassistant.update_entity` sur le capteur des horaires : faites-le avant de modifier ici, car l'enregistrement remplace toute la journée.

## 8. Carte du compresseur

L'effort du compresseur et ce qu'il consomme, en un coup d'œil :

- en-tête avec **Compresseur en marche** (ou *arrêté*) et la fonction en cours ; l'icône est verte tant que le compresseur tourne. En dessous, sur trois colonnes : température d'entrée du compresseur (*Ingresso*), température de sortie (*Uscita*) et fréquence de l'inverter (*Inverter*)
- **Charge du compresseur** en pourcentage, avec un anneau. Si le cloud ne la publie pas, l'anneau montre la **charge estimée** et le titre le précise (*Carico stimato*) : c'est la fréquence actuelle de l'inverter, comparée à la plus élevée des derniers jours (au moins 100 Hz)
- **Cycles** du compresseur au cours des dernières 24 heures, avec leur durée moyenne
- **Consommation instantanée** (électrique)
- **Puissance thermique** et **COP instantané**, sur une deuxième ligne, seulement quand la pompe les publie : aujourd'hui le cloud ne le fait pas, une connexion Modbus locale oui. Sans valeur, les deux tuiles sont masquées, et elles reviennent d'elles-mêmes
- heures de fonctionnement et démarrages en chauffage (compteur)
- un avertissement quand l'une des deux alertes du compresseur est active
- fréquence de l'inverter et dégivrages des 6 derniers jours, et heures par plage de fréquence (Cloud uniquement, voir ci-dessous)

> **D'où vient la consommation.** Avec la connexion Cloud, l'intégration la calcule normalement comme *puissance thermique ÷ COP* : c'est une estimation, pas un relevé de compteur. Tant que le cloud refuse sa page principale, c'est la puissance électrique de l'inverter tirée des tendances du portail, vieille de 10 minutes au maximum.
>
> **En marche ou arrêté.** Le compresseur est en marche quand la charge est supérieure à 0 %. Si la charge manque, la carte utilise le capteur *Compressor Running* ; s'il manque lui aussi, elle indique seulement ce que fait la pompe.

![Carte du compresseur](../images/compressor.png)

```yaml
type: custom:kronoterm-compressor-card
```

**Clés facultatives :**

- `title` - titre de la carte
- `status_entity` - capteur *Working function* (si la fonction en cours ne s'affiche pas)
- `power_entity` - votre propre capteur de puissance électrique (compteur ou prise connectée) : il est prioritaire sur la consommation Kronoterm, qui revient si votre capteur n'a pas de valeur numérique valide en W ou kW

**Fréquence de l'inverter et dégivrages**

Avec la connexion Cloud, la carte affiche un graphique par jour, aujourd'hui en haut, 6 jours en tout, de 0 à 24 h avec une ligne par heure.

- La hauteur est la **fréquence en Hz** (moyennes de 5 minutes, reliées par une courbe ; l'échelle va jusqu'à 100 Hz, ou plus si nécessaire) et la couleur change avec la hauteur, par plage : jusqu'à 40 Hz, 40-70 Hz, plus de 70 Hz. Une ligne plate à 0 signifie que le compresseur était arrêté, des hachures grises qu'il n'y a pas de données. Déplacez la souris ou le doigt sur le graphique pour lire l'heure et la valeur.
- Chaque **repère vert** est un dégivrage, sur la même échelle de temps : il commence à l'heure de début et sa largeur correspond à la durée du dégivrage (un repère fin si la fin n'est pas connue).
- Les périodes d'**eau chaude sanitaire** sont teintées de bleu clair dans la courbe, d'après l'historique du capteur *Working function* sur les 6 derniers jours (l'enregistreur de Home Assistant doit le conserver : avec un historique plus court, seuls les jours disponibles sont teintés). La légende n'affiche « acqua sanitaria » que s'il existe de telles périodes.
- Sous **Entrée** et **Sortie**, une petite note précise qu'il s'agit du *gaz* du compresseur, pas de l'eau : le gaz en sortie peut atteindre 100 °C et plus.
- Le chiffre à droite indique combien de dégivrages ont **commencé** ce jour-là ; un dégivrage à cheval sur minuit est dessiné sur les deux jours et compté le premier. En haut à droite, le total des dernières 24 heures.
- La ligne verticale dans la rangée d'aujourd'hui est l'heure actuelle.
- **non ancora letto** et **–** signifient que le jour n'a pas encore été lu : l'historique est enregistré et restauré au démarrage, il est donc là tout de suite après un redémarrage. Seule une première installation doit le lire depuis le cloud, en une minute environ ; si le cloud ne répond pas, la lecture continue à la mise à jour suivante.

**Heures par plage (Ore per frequenza)**

Une barre par jour, longue de 24 heures, avec les heures passées dans chaque plage ; à droite, le total des heures de marche et le nombre de cycles. Un cycle à cheval sur minuit compte pour les deux jours. En dessous, les heures des dernières 24 heures.

Le cloud a un point toutes les 5 minutes : un arrêt ou un démarrage plus court peut passer inaperçu. Les données proviennent des tendances du cloud, par les capteurs *Inverter Frequency (history)* et *Last Defrost*, trouvés automatiquement. Sans le premier, seule la chronologie des dégivrages (Sbrinamenti) apparaît ; sans les deux, aucune des deux sections.

## Quand une carte affiche N/A

**N/A** signifie que le cloud ne publie pas cette valeur en ce moment : la carte n'est pas en panne et il n'y a rien à configurer. La tuile reste à sa place et se remplit d'elle-même quand la valeur revient. La puissance thermique et le COP de la carte du compresseur font exception : sans valeur, ils sont masqués. Dans l'en-tête des cartes, une valeur manquante est un tiret (**–**).

Depuis le 23/12/2026, le cloud Kronoterm refuse sa page principale à certains comptes. Dans ce cas :

- **Carte du compresseur :** la puissance thermique et le COP n'apparaissent pas, car aucune page du portail ne les contient (une connexion Modbus locale les fournit), et la charge est remplacée par l'estimation tirée de la fréquence de l'inverter. L'état, la consommation, les températures, la fréquence de l'inverter, les heures et les démarrages continuent de fonctionner.
- **Carte système :** la fonction en cours, les températures, les modes et les niveaux continuent de fonctionner. La pression devient **–** si le cloud ne l'a pas publiée depuis 6 heures. La pompe de circulation de l'eau chaude peut sembler arrêtée, car son état n'est pas connu.
- **Cartes des horaires, de commande et des raccourcis :** elles continuent de fonctionner. Dans les raccourcis, le bouton d'une fonction dont le cloud ne publie pas l'état reste actif et fonctionne, mais il ne montre pas l'état réel (il est « inconnu »).

Les détails et la liste complète des valeurs manquantes se trouvent dans le [README principal](../../README.md#cloud-access-denied-since-23122026) (en anglais).

## Si quelque chose ne s'affiche pas

- Ancien aspect ou carte absente : mettez à jour dans HACS, redémarrez Home Assistant, **Ctrl+F5**. Dans l'application mobile, réinitialisez le cache de l'interface depuis les paramètres de l'application.
- L'icône animée reste grise : ajoutez `status_entity: sensor.…` en indiquant le capteur *Funzione della pompa adesso*.
- Il manque une température : ajoutez la clé `*_entity` correspondante (voir les clés facultatives).
- Il manque un bouton de raccourci : votre installation ne fournit pas cette entité (par exemple, le mode vacances n'existe que sur les installations avec eau chaude seule).

## Service pour les automatisations

Le programme horaire peut aussi être écrit depuis les automatisations avec le service `kronoterm.set_schedule` (voir les exemples dans le README principal).

Pour être averti quand le compresseur travaille à forte charge pendant des heures, ou démarre et s'arrête trop souvent, importez le blueprint prêt à l'emploi : voir [Automations](../../README.md#automations) dans le README principal (en anglais).
