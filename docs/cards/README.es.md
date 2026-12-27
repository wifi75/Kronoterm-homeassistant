# Tarjetas Kronoterm para Home Assistant

[English](README.en.md) · [Italiano](README.it.md) · [Deutsch](README.de.md) · [Slovenščina](README.sl.md) · [Français](README.fr.md) · **Español**

La integración incluye **seis tipos de tarjeta**, ocho tarjetas en un panel completo. Se parecen al portal de Kronoterm, así que encuentras las mismas cosas en los mismos sitios. No hay nada que descargar ni recursos que añadir: se instalan junto con la integración.

## Las seis tarjetas de un vistazo

Estas son las tarjetas que la integración añade a Home Assistant. Los nombres están en italiano, exactamente como aparecen en el selector de tarjetas.

| Vista previa | Nombre en el selector de tarjetas | Tipo YAML | Para qué sirve |
| --- | --- | --- | --- |
| <img src="../images/cards/thumb-base.png" alt="Vista previa de la tarjeta Kronoterm - Base" width="180"> | **[Kronoterm - Base](#1-tarjeta-base-tarjeta-principal)** | `custom:kronoterm-base-card` | La tarjeta principal: toda la instalación en un dibujo animado, con temperaturas, frecuencia del inverter, consumo y un gráfico de las últimas 24 horas. |
| <img src="../images/cards/thumb-system.png" alt="Vista previa de la tarjeta Kronoterm - controllo del sistema" width="180"> | **[Kronoterm - controllo del sistema](#2-tarjeta-del-sistema-como-controllo-del-sistema-en-el-portal)** | `custom:kronoterm-system-card` | Qué está haciendo la bomba ahora, impulsión, retorno y presión, y el estado del depósito, del suelo radiante y del agua caliente. |
| <img src="../images/cards/thumb-control-floor.png" alt="Vista previa de la tarjeta Kronoterm - comandi circuito" width="180"> | **[Kronoterm - comandi circuito](#3-tarjeta-de-control-suelo-radiante-como-la-página-base-del-portal)** | `custom:kronoterm-control-card`<br>requiere `circuit: floor` o `circuit: dhw` | Temperatura de consigna, compensaciones Comfort y Eco y modo OFF / AUTO / ON de un circuito. Capítulo: [suelo radiante](#3-tarjeta-de-control-suelo-radiante-como-la-página-base-del-portal), [agua caliente](#4-tarjeta-de-control-agua-caliente). |
| <img src="../images/cards/thumb-shortcuts.png" alt="Vista previa de la tarjeta Kronoterm - scorciatoie" width="180"> | **[Kronoterm - scorciatoie](#5-tarjeta-de-accesos-directos-como-scorciatoie-en-el-portal)** | `custom:kronoterm-shortcuts-card` | Botones redondos para encender y apagar la bomba, la función antilegionela, el calentamiento rápido del agua, la recirculación y las fuentes de calor. |
| <img src="../images/cards/thumb-schedule.png" alt="Vista previa de la tarjeta Kronoterm - orari" width="180"> | **[Kronoterm - orari](#6-tarjeta-de-horarios-suelo-radiante)** | `custom:kronoterm-schedule-card`<br>requiere `circuit: floor` o `circuit: dhw` | El horario semanal de un circuito, con edición guiada (solo Cloud). Capítulo: [suelo radiante](#6-tarjeta-de-horarios-suelo-radiante), [agua caliente](#7-tarjeta-de-horarios-agua-caliente). |
| <img src="../images/cards/thumb-compressor.png" alt="Vista previa de la tarjeta Kronoterm - compressore" width="180"> | **[Kronoterm - compressore](#8-tarjeta-del-compresor)** | `custom:kronoterm-compressor-card` | Carga, consumo, ciclos, frecuencia del inverter y desescarches de los últimos 6 días. |

> **Las seis vienen con la integración:** no hay nada más que instalar. Para encontrarlas, abre *Editar panel de control → Añadir tarjeta* y busca «Kronoterm». Después de una actualización, reinicia Home Assistant y recarga el navegador con **Ctrl+Mayús+R**; en la aplicación móvil, restablece la caché de la interfaz desde los ajustes de la aplicación. Las vistas previas usan datos de ejemplo; la del compresor muestra solo la parte superior de la tarjeta.

## Antes de empezar

1. Actualiza la integración a la última versión en HACS.
2. **Reinicia Home Assistant.**
3. Recarga la página del navegador con **Ctrl+F5** (si no, el navegador puede seguir mostrando la tarjeta antigua).
4. Añade las tarjetas: consulta [Cómo añadir las tarjetas a tu panel](#cómo-añadir-las-tarjetas-a-tu-panel).

> Los horarios funcionan **solo con la API Cloud** (Modbus no tiene registros para las franjas horarias). Las demás tarjetas funcionan con ambas conexiones.

Las entidades (temperaturas, compensaciones, modos, interruptores) se **encuentran automáticamente**. Cada tarjeta admite además claves opcionales para indicar una entidad concreta si la búsqueda automática falla.

## Cómo añadir las tarjetas a tu panel

1. **Instala la integración.** Con HACS: *HACS → ⋮ → Repositorios personalizados*, añade `https://github.com/wifi75/Kronoterm-homeassistant` (categoría *Integración*), luego busca «Kronoterm» y descárgala. A mano: descarga `kronoterm.zip` de la [última versión](https://github.com/wifi75/Kronoterm-homeassistant/releases/latest) y extráelo en `config/custom_components/kronoterm`.
2. **Reinicia Home Assistant** y, la primera vez, añade la integración en *Ajustes → Dispositivos y servicios*.
3. **Recarga la página con Ctrl+F5** (Cmd+Mayús+R en un Mac).
4. Abre el panel y elige **Editar panel de control** (el lápiz de arriba a la derecha), luego **Añadir tarjeta**.
5. **Busca «Kronoterm»** y elige una tarjeta. La tarjeta Base tiene un editor visual, con vista previa. Las demás no lo tienen: se abre el editor YAML, ya rellenado. Para el agua caliente, cambia `circuit: floor` por `circuit: dhw`.
6. O elige **Manual** y pega uno de los bloques siguientes. Después pulsa **Guardar** y repite con cada tarjeta.

**Orden recomendado:** Base, sistema, controles del suelo radiante, controles del agua caliente, accesos directos, horarios del suelo radiante, horarios del agua caliente, compresor. La tarjeta Base va primero porque resume toda la instalación; después, lo que está haciendo la bomba en detalle, los controles de uso diario, los horarios y, por último, el historial del compresor, que es la tarjeta más alta. Esta guía sigue el mismo orden.

`circuit` es obligatorio en las tarjetas de control y de horarios (`floor` o `dhw`); `title` es siempre opcional. Las demás claves están en el capítulo de cada tarjeta.

```yaml
# 1 - Base (tarjeta principal)
type: custom:kronoterm-base-card
style: mista
```

```yaml
# 2 - Sistema
type: custom:kronoterm-system-card
title: Bomba de calor
show_reservoir: true
```

```yaml
# 3 - Controles del suelo radiante
type: custom:kronoterm-control-card
circuit: floor
title: Suelo radiante
```

```yaml
# 4 - Controles del agua caliente
type: custom:kronoterm-control-card
circuit: dhw
title: Agua caliente
```

```yaml
# 5 - Accesos directos
type: custom:kronoterm-shortcuts-card
title: Accesos directos
```

```yaml
# 6 - Horarios del suelo radiante
type: custom:kronoterm-schedule-card
circuit: floor
title: Horarios del suelo radiante
```

```yaml
# 7 - Horarios del agua caliente
type: custom:kronoterm-schedule-card
circuit: dhw
title: Horarios del agua caliente
```

```yaml
# 8 - Compresor
type: custom:kronoterm-compressor-card
title: Compresor
```

## 1. Tarjeta Base (tarjeta principal)

Toda la instalación de un vistazo: la casa, la unidad exterior, el depósito de agua caliente y el suelo radiante, animados según lo que esté haciendo la bomba. Los números son los valores reales de tus sensores; el dibujo que los rodea es decorativo.

![Tarjeta Base, aspecto «mista»](../images/base.png)

```yaml
type: custom:kronoterm-base-card
style: mista
```

**Opciones** (todas opcionales):

| Opción | Valores | Por defecto | Qué hace |
| --- | --- | --- | --- |
| `style` | `mista`, `fedele`, `schema` | `mista` | aspecto del dibujo |
| `unit_color` | `grigio`, `bianco`, `antracite` o `"#rrggbb"` | `grigio` | color de la unidad exterior |
| `solar_panels` | `true`, `false` | `false` | paneles fotovoltaicos dibujados en el tejado (solo `fedele` y `mista`) |
| `pv_entity` | entidad | ninguna | sensor de la potencia producida, en W o kW: mientras producen, la tarjeta muestra la potencia y anima los paneles. Sin efecto sin `solar_panels: true` |
| `quick_switch` | `true`, `false` | `true` | botón de la paleta arriba a la derecha |
| `title` | texto | ninguno | sustituye al estado como título; el estado pasa debajo |
| `status_entity` | entidad | automática | sensor *Working function* |
| `power_entity` | entidad | automática | tu propio sensor de potencia eléctrica, en W o kW (contador, pinza amperimétrica o enchufe inteligente): sustituye al consumo de Kronoterm |
| `outdoor_temp_entity` | entidad | automática | tu propio sensor de temperatura exterior, en °C o °F (se muestra en °C): sustituye al valor de Kronoterm |
| `consumption_chart` | `true`, `false` | `true` | gráfico del consumo de las últimas 24 horas, debajo de los números |
| `chart_style` | `curva`, `barre`, `striscia` | `curva` | estilo de ese gráfico |

**Los tres aspectos**

- `mista` - casa en sección, con la unidad fuera, el depósito en el cuarto técnico y el suelo radiante en el salón; todos los números están debajo.
- `fedele` - la casa vista desde arriba en ángulo, con los números alrededor.
- `schema` - esquema de la instalación: unidad, tuberías, depósito y las capas del suelo radiante.

| `fedele` | `mista` | `schema` |
| --- | --- | --- |
| <img src="../images/base/base-fedele.png" alt="Tarjeta Base, aspecto 'fedele', de día" width="250"> | <img src="../images/base/base-giorno.png" alt="Tarjeta Base, aspecto 'mista', de día" width="250"> | <img src="../images/base/base-schema.png" alt="Tarjeta Base, aspecto 'schema', de día" width="250"> |

**Día y noche**

El cielo, y la luz sobre la casa y el terreno, cambian con la hora del día en los tres aspectos. Hay cuatro fases:

- **amanecer**, rosa, desde 40 minutos antes de la salida del sol hasta 40 minutos después;
- **día**, azul con sol y nubes;
- **atardecer**, naranja, desde 40 minutos antes de la puesta del sol hasta 40 minutos después;
- **noche**, oscura con luna y estrellas.

La salida y la puesta del sol se toman de `sun.sun`, en la zona horaria de Home Assistant. Sin `sun.sun`, la tarjeta usa las 7:30 y las 17:30. No hay nada que configurar, y el tiempo meteorológico no se muestra.

| Día | Atardecer | Noche |
| --- | --- | --- |
| <img src="../images/base/base-giorno.png" alt="Tarjeta Base de día: cielo azul con sol y nubes" width="250"> | <img src="../images/base/base-alba-tramonto.png" alt="Tarjeta Base al atardecer: cielo naranja y violeta, sol bajo" width="250"> | <img src="../images/base/base-notte.png" alt="Tarjeta Base de noche: cielo oscuro con luna y estrellas" width="250"> |

**Color de la unidad.** `grigio` (lateral gris claro, frontal antracita) es el valor por defecto. `bianco` (blanco) y `antracite` (antracita) son solo ejemplos, no los colores oficiales del fabricante. Para cualquier otro color, escribe el código hexadecimal **entre comillas**: sin ellas, YAML lee `#` como un comentario. Un código no válido equivale a `grigio`.

```yaml
# añade estas líneas a la tarjeta
style: schema
unit_color: "#6f8a7a"
quick_switch: false
```

**Paneles solares**

Con `solar_panels: true` el tejado tiene paneles, claros de día y oscuros de noche. En `schema` no hay tejado, así que allí la opción no cambia nada. Si además indicas `pv_entity`, mientras la producción supera los 20 W una etiqueta sobre el tejado muestra la potencia (`FV 850 W`, `FV 3,4 kW`) con una pequeña barra, la luz del sol llega a los paneles, un reflejo los recorre y unas chispas bajan por el tejado hasta el cuadro eléctrico de la casa. Con más potencia, las chispas van más juntas y más rápidas y el resplandor es más intenso; la escala es fija, llena a 6 kW. Por debajo de esos 20 W, sin un número o con una unidad distinta de W y kW, no hay etiqueta y los paneles se quedan quietos.

| Producción alta, 3,4 kW | Producción baja, 0,4 kW |
| --- | --- |
| <img src="../images/base/base-solare-produzione.png" alt="Tarjeta Base con paneles solares: etiqueta FV 3,4 kW, rayos de sol y chispas muy juntas" width="320"> | <img src="../images/base/base-solare-poca.png" alt="Tarjeta Base con paneles solares: etiqueta FV 400 W, barra corta y pocas chispas" width="320"> |

El flujo en movimiento, a 3,4 kW:

<img src="../images/base/base-solare-flusso.webp" alt="Animación de la tarjeta Base: unas chispas bajan de los paneles solares al cuadro eléctrico de la casa" width="420">

```yaml
# añade estas líneas a la tarjeta
solar_panels: true
pv_entity: sensor.fotovoltaico_potenza
```

**Tu propio sensor de consumo.** Con `power_entity`, el recuadro *Consumo* muestra tu sensor en lugar del valor de Kronoterm; al pasar el puntero por encima aparece «da sensore proprio» (de tu propio sensor). Si el sensor no tiene un número válido, el valor de Kronoterm vuelve por sí solo.

```yaml
# añade esta línea a la tarjeta
power_entity: sensor.contatore_potenza
```

**Tu propio sensor de temperatura exterior.** Con `outdoor_temp_entity`, la temperatura exterior viene de tu sensor, con la misma indicación «da sensore proprio». Un valor en °F se convierte a °C. Sin un número válido, o con otra unidad, el valor de Kronoterm vuelve por sí solo.

```yaml
# añade esta línea a la tarjeta
outdoor_temp_entity: sensor.termometro_esterno
```

**Consumo de las últimas 24 horas**

Debajo de los números, en los tres aspectos, un gráfico muestra cuánto ha consumido la bomba en las últimas 24 horas y cuándo se produjeron los picos. `chart_style` elige uno de los tres estilos:

- `curva` - una curva de colores fríos a cálidos, con la potencia y la hora del pico más alto, la hora de los demás picos, la media y la energía estimada;
- `barre` - una barra cada 15 minutos, verde, ámbar y, por encima del 70 % del máximo, roja, con la media como línea discontinua;
- `striscia` - la energía estimada y los tres picos más altos con hora y potencia, una franja de color de las 24 horas y una pequeña curva debajo.

| `curva` | `barre` | `striscia` |
| --- | --- | --- |
| <img src="../images/base/base-consumi-curva.png" alt="Tarjeta Base, gráfico 'curva': curva de colores con el pico de 2,4 kW a las 07:40" width="250"> | <img src="../images/base/base-consumi-barre.png" alt="Tarjeta Base, gráfico 'barre': barras verdes, ámbar y rojas con la línea de la media" width="250"> | <img src="../images/base/base-consumi-striscia.png" alt="Tarjeta Base, gráfico 'striscia': 19 kWh, tres picos numerados, franja de color y curva" width="250"> |

```yaml
# añade esta línea a la tarjeta
chart_style: barre
```

Con `consumption_chart: false` el gráfico no se muestra.

- **Datos:** el historial que Home Assistant guarda del sensor usado por *Consumo* (`power_entity` si lo has indicado; si no, el de Kronoterm), en W o kW. Se vuelve a leer cada 5 minutos aproximadamente. Cada punto es el valor más alto de 5 minutos (15 en las barras y en la franja).
- **La energía (kWh)** es una estimación calculada a partir de la potencia, no una lectura de contador.
- **Picos:** hasta tres, separados al menos 45 minutos y por encima del 60 % del máximo. Si dos etiquetas se fueran a superponer, se omite una.
- **Leer un valor:** mueve el puntero o el dedo sobre el gráfico, o selecciónalo con Tab y usa las teclas de flecha (Re Pág y Av Pág avanzan o retroceden una hora, Esc cierra).
- **Sin historial:** si el sensor está excluido del registro de Home Assistant (recorder), tiene menos de 6 valores en 24 horas o usa otra unidad, el gráfico no aparece. Con menos de 20 horas de datos indica «dati parziali» (datos parciales).
- **Desde la paleta** puedes activar o desactivar el gráfico y cambiar su estilo; como las demás elecciones de la paleta, se aplica a tu usuario de Home Assistant, en todos tus dispositivos.

**Cómo elegir el aspecto y el color**

- **En el editor:** *Editar panel de control* y luego el lápiz de la tarjeta. Elige el aspecto en las miniaturas y el color con los puntos o con el campo hexadecimal. Debajo están el sensor de consumo (*Sensore consumi*), el sensor de temperatura exterior (*Sensore temperatura esterna*), el interruptor *Pannelli FV* y, con los paneles activados, el sensor de producción (*Sensore produzione FV*). Se aplica a todos.
- **Desde la tarjeta:** el botón de la paleta, arriba a la derecha, abre las mismas opciones: aspecto, color, el interruptor *Pannelli FV*, el interruptor *Consumi 24 ore* con los tres estilos de gráfico y tres menús con los sensores de Home Assistant: *Sensore consumi*, *Sensore temperatura esterna* y, con los paneles activados, *Sensore produzione FV*. *Predefinito Kronoterm* recupera el valor de Kronoterm, *Nessuno* quita el sensor de producción. La elección se guarda **en el servidor de Home Assistant, para el usuario que ha iniciado sesión**, y prevalece sobre la configuración. Volver al valor configurado la elimina. Las elecciones de la paleta se conservan aunque cambies las demás opciones de la tarjeta; un valor escrito en el editor o en YAML prevalece para esa opción. Un valor elegido en el editor elimina de inmediato, para tu usuario, la elección de la paleta que lo tapaba, aunque después canceles la edición. Las tarjetas Base del mismo usuario comparten estas elecciones en las opciones configuradas con el mismo valor. Con `quick_switch: false` el botón desaparece y las elecciones guardadas se ignoran. Mientras editas el panel, la tarjeta muestra siempre la configuración.

**Dónde se guardan las elecciones de la paleta**

- **Se conservan** tras las actualizaciones, los reinicios y el borrado de la caché del navegador o de la aplicación, y te siguen en cada dispositivo donde inicies sesión con el **mismo usuario de Home Assistant** (aplicación del teléfono y navegador). Otro dispositivo las recoge cuando vuelves a la tarjeta y, en cualquier caso, en unos 5 minutos mientras esté visible.
- **Cada elección se guarda sola.** El botón **Salva** (guardar) la escribe al momento, la vuelve a leer del servidor e indica **Salvato su Home Assistant ✓** o **Non riesco a salvare** con el motivo; el botón pasa entonces a ser **Riprova** (reintentar). Sin conexión, la elección se queda en el dispositivo y se envía más tarde.
- **El punto junto al título** es verde cuando todo está en el servidor (*Sincronizzato* con la hora), naranja cuando una elección aún no se ha guardado y rojo cuando no se puede acceder al servidor.
- **Usuarios distintos tienen elecciones distintas.** Una tableta de pared con su propio usuario tiene las suyas.

> **Para compartir las elecciones con todos los usuarios**, pulsa **Copia configurazione** (copiar configuración), luego *Editar panel de control* → lápiz de la tarjeta → *Mostrar editor de código*, sustituye el texto por el copiado y guarda. La tarjeta nunca cambia por sí sola la configuración del panel.

<img src="../images/base/base-tavolozza.png" alt="Paleta de la tarjeta Base: aspectos, colores, interruptor de los paneles, estado de la sincronización y botones Salva y Copia configurazione" width="420">

**Qué muestra cada elemento y qué necesita**

Un elemento sin su entidad, o un número sin valor, no se muestra: no hay recuadros vacíos.

| Elemento | Qué muestra | Entidad (clave) |
| --- | --- | --- |
| Título | qué está haciendo la bomba | `working_function`, `defrost_status` |
| *Accesa* / *Spenta* | bomba encendida o apagada | `heatpump_switch`; si no se conoce su estado, la función en curso |
| *Riscald.*, *Acqua* | la función en uso ahora (calefacción, agua), una cada vez | `working_function` |
| *Sbrin.* | desescarche en curso | `defrost_status` |
| *Allarmi* | rojo con un aviso, un error o una alarma | `error_warning`, `cloud_error` |
| *Cloud* | el módulo cloud de la bomba está conectado (solo API Cloud) | `cloud_module_connection` |
| Temperatura exterior | aire de fuera | `temperature_outside`; `outdoor_temp_entity` tiene prioridad |
| Suelo radiante | temperatura medida y la que la bomba intenta alcanzar | climate `loop_1_temperature`, `loop_1_room_current_setpoint` o `loop_1_current_setpoint` |
| *mandata* (debajo del suelo radiante) | temperatura de impulsión: el agua que entra en el circuito del suelo | `loop_1_inlet_temperature` (*Loop 1 Inlet Temperature*) |
| Agua caliente | lo mismo, para el depósito | climate o sensor `dhw_temperature`, `dhw_current_setpoint` |
| Inverter | frecuencia del compresor en Hz | `inverter_frequency` |
| Consumo (*Consumo*) | potencia eléctrica actual | `current_heating_cooling_power`, o potencia térmica ÷ COP; `power_entity` tiene prioridad |
| *Gas in uscita* | gas que sale del compresor, **no agua** | `temperature_compressor_outlet` |

**Animaciones**

- **Agua caliente:** se iluminan las tuberías hacia el depósito y el serpentín. **Calefacción:** las tuberías hacia el suelo y el propio suelo. Solo una cada vez, porque la bomba hace una cosa a la vez.
- **El aire y las lamas** se mueven mientras el compresor funciona (`compressor_running`). La velocidad sigue la frecuencia del inverter.
- **Desescarche:** en todos los aspectos la unidad se cubre de escarcha, con vapor y gotas. No es un aspecto que se elija: aparece por sí solo.
- **Paneles fotovoltaicos:** rayos de sol, reflejo y un flujo de chispas hacia la casa mientras `pv_entity` indica que producen, más vivo con más potencia.
- **Cielo:** amanecer, día, atardecer y noche, consulta *Día y noche* más arriba.
- Si tu dispositivo pide reducir el movimiento, todo se queda quieto; la etiqueta fotovoltaica con la potencia permanece, y el gráfico aparece sin el efecto de trazado.

La escena del desescarche:

<img src="../images/base/base-sbrinamento.png" alt="Tarjeta Base durante un desescarche: la unidad exterior está cubierta de escarcha, con gotas y carámbanos" width="420">

Si un circuito no existe (por ejemplo, no hay agua caliente), también desaparece del dibujo.

La tarjeta es siempre oscura, también con un tema claro.

## 2. Tarjeta del sistema (como *Controllo del sistema* en el portal)

- **Cabecera:** qué está haciendo la bomba, con un icono animado: grifo con una **gota que cae** para el agua caliente, suelo con calor que sube para la calefacción. Debajo, en tres columnas: temperatura de impulsión (*Mandata*), temperatura de retorno (*Ritorno*; sensores Cloud `hp_outlet_temperature` / `hp_inlet_temperature`) y presión de la instalación (*Pressione*). Con `title`, el estado pasa debajo del título.
- **Recuadros** (depósito, suelo radiante, agua caliente): modo, nivel en uso, bomba de circulación (gira cuando está en marcha), temperatura medida y calculada. El suelo radiante muestra también la temperatura de impulsión del circuito. El depósito muestra su temperatura medida si tiene sonda; si no, muestra la calculada, marcada con `calc.`, y *N/A* solo si faltan ambas.

![Tarjeta del sistema](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Claves opcionales:**

- `title` - título de la tarjeta
- `show_reservoir` - `false` oculta el recuadro del depósito
- `status_entity` - sensor *Funzione della pompa adesso*

## 3. Tarjeta de control: suelo radiante (como la página *Base* del portal)

Una tarjeta por circuito, con los mismos cuatro recuadros que el portal:

- **Temperatura de consigna** con flechas arriba/abajo (0,1 °C para el suelo, 1 °C para el agua caliente).
- **Compensaciones Comfort y ECO** con flechas.
- **Temperatura de consigna calculada:** el valor que la bomba intenta alcanzar ahora, con el nivel en uso (N, corona, hoja) u OFF. Su color depende del nivel: Comfort naranja, Eco verde, Normal azul.
- **Modo OFF / AUTO / ON:** OFF rojo, AUTO ocre, ON verde. Solo el modo en uso se rellena con su color; los otros dos quedan neutros.

**Qué significan OFF / AUTO / ON**

- **AUTO** - el circuito sigue los horarios y aplica las compensaciones Comfort/ECO a la temperatura de consigna.
- **ON** - siempre encendido, a la temperatura de consigna (se ignoran los horarios).
- **OFF** - siempre apagado.

Los cambios se envían aproximadamente un segundo después de la última pulsación (así, muchas pulsaciones envían una sola orden). El paso a OFF pide confirmación en un cuadro sobre la tarjeta, con **Spegni** (apagar) y **Annulla** (cancelar): no se envía nada hasta que pulses **Spegni**. También funciona en la aplicación de Home Assistant.

![Tarjeta de control del suelo radiante](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Claves opcionales:**

- `title` - título de la tarjeta
- `normal_entity` - entidad climate del circuito
- `comfort_offset_entity` - compensación Comfort (number)
- `eco_offset_entity` - compensación Eco (number)
- `current_setpoint_entity` - sensor de la temperatura de consigna calculada
- `schedule_entity` - sensor de horarios (para conocer el nivel en uso)

## 4. Tarjeta de control: agua caliente

La misma tarjeta del [capítulo 3](#3-tarjeta-de-control-suelo-radiante-como-la-página-base-del-portal), con los mismos recuadros y las mismas claves opcionales, para el circuito de agua caliente.

![Tarjeta de control del agua caliente](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

## 5. Tarjeta de accesos directos (como *Scorciatoie* en el portal)

Botones redondos, azules cuando están activos. Un botón aparece **solo si la entidad correspondiente existe** en tu instalación:

- Encendido y apagado de la bomba de calor (antes de apagar, un cuadro sobre la tarjeta pide confirmación con **Spegni** (apagar) y **Annulla** (cancelar); también funciona en la aplicación de Home Assistant. El encendido es inmediato)
- Función antilegionela
- Calentamiento rápido del agua caliente
- Recirculación del agua caliente
- Modo vacaciones
- Fuente adicional y fuente de reserva
- Régimen calefacción / OFF / refrigeración (si existe el selector). El paso a OFF pide confirmación en el mismo cuadro sobre la tarjeta (**Metti su OFF** / **Annulla**); los demás regímenes se aplican al momento.

![Tarjeta de accesos directos](../images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Claves opcionales:**

- `title` - título de la tarjeta

## 6. Tarjeta de horarios: suelo radiante

Muestra el horario semanal de un circuito y permite cambiarlo.

- **Cabecera:** icono animado a la izquierda, título centrado, temperaturas debajo. El icono se mueve solo mientras ese circuito está funcionando (suelo: calor que sube; agua caliente: vapor que sube). En los demás casos está gris y quieto.
- **Temperatura medida y calculada:** en dos columnas, p. ej. *Ambiente* 21,2 °C e *Impostata calcolata* 21,3 °C: la temperatura medida ahora y la que la bomba de calor intenta alcanzar en este momento (OFF en una pausa).
- **Leyenda:** Comfort, Normal y Eco con su **temperatura real** (Normal = el valor ajustado; Comfort/Eco = Normal más la compensación). El nivel que marca el horario en este momento aparece resaltado y **parpadea solo mientras la bomba trabaja realmente en ese circuito**; en espera sigue marcado sin parpadear.
- **Siete barras de 24 horas**, una por día, con el día de hoy resaltado y una marca en la hora actual.
- Botón **Modifica orari**: abre la ventana de edición guiada.

![Tarjeta de horarios del suelo radiante](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Claves opcionales:**

- `entity` - sensor de horarios (se encuentra automáticamente; solo hace falta si la búsqueda falla)
- `title` - título de la tarjeta
- `status_entity` - sensor *Funzione della pompa adesso* (para el icono animado)
- `normal_entity` - entidad climate del circuito (temperatura de consigna)
- `comfort_offset_entity` - entidad de la compensación Comfort
- `eco_offset_entity` - entidad de la compensación Eco
- `temperature_entity` - entidad de la temperatura medida

## 7. Tarjeta de horarios: agua caliente

La misma tarjeta del [capítulo 6](#6-tarjeta-de-horarios-suelo-radiante), con las mismas claves opcionales, para el circuito de agua caliente.

![Tarjeta de horarios del agua caliente](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

## Ventana de edición

Se abre con **Modifica orari**. Pasos: elige los días (botones rápidos *Lun–Ven*, *Sab–Dom*, *Tutti*), define hasta 3 franjas horarias (desde, hasta, nivel con su temperatura), comprueba la vista previa y pulsa **Salva su Kronoterm**.

<img src="../images/schedule-edit.png" alt="Ventana de edición" width="320">

- Lo que guardas **sustituye todo el horario de los días elegidos**; las horas no cubiertas por una franja quedan **apagadas**.
- Pasos de 15 minutos; el portal permite un número máximo de cambios al día: la tarjeta rechaza, antes de enviarlo, todo lo que el portal no aceptaría.
- La hora final *00:00* significa medianoche (24:00).
- Un cambio hecho en el portal aparece en unos 10 minutos (con el intervalo de actualización por defecto). Para leerlo al momento, llama a `homeassistant.update_entity` sobre el sensor de horarios: hazlo antes de editar aquí, porque al guardar se sustituye el día entero.

## 8. Tarjeta del compresor

Cuánto trabaja el compresor y cuánto consume, de un vistazo:

- cabecera con **Compresor en marcha** (o *parado*) y la función actual; el icono es verde mientras el compresor funciona. Debajo, en tres columnas: temperatura de entrada del compresor (*Ingresso*), temperatura de salida (*Uscita*) y frecuencia del inverter (*Inverter*)
- **Carga del compresor** en porcentaje, con un anillo. Si el cloud no la publica, el anillo muestra la **carga estimada** y el título lo indica (*Carico stimato*): es la frecuencia actual del inverter, comparada con la más alta de los últimos días (al menos 100 Hz)
- **Ciclos** del compresor en las últimas 24 horas, con su duración media
- **Consumo instantáneo** (eléctrico)
- **Potencia térmica** y **COP instantáneo**, en una segunda fila, solo cuando la bomba los publica: hoy el cloud no lo hace, una conexión Modbus local sí. Sin valor, los dos recuadros se ocultan, y vuelven por sí solos
- horas de funcionamiento y arranques en calefacción (contador)
- un aviso cuando una de las dos alertas del compresor está activa
- frecuencia del inverter y desescarches de los últimos 6 días, y horas por banda de frecuencia (solo Cloud, ver más abajo)

> **De dónde sale el consumo.** Con la conexión Cloud, la integración normalmente lo calcula como *potencia térmica ÷ COP*: es una estimación, no una lectura de contador. Mientras el cloud rechaza su página principal, es la potencia eléctrica del inverter tomada de las tendencias del portal, con 10 minutos de antigüedad como máximo.
>
> **En marcha o parado.** El compresor está en marcha cuando la carga supera el 0 %. Si falta la carga, la tarjeta usa el sensor *Compressor Running*; si también falta, solo dice qué está haciendo la bomba.

![Tarjeta del compresor](../images/compressor.png)

```yaml
type: custom:kronoterm-compressor-card
```

**Claves opcionales:**

- `title` - título de la tarjeta
- `status_entity` - sensor *Working function* (si la función actual no aparece)
- `power_entity` - tu propio sensor de potencia eléctrica (contador o enchufe inteligente): tiene prioridad sobre el consumo de Kronoterm, que vuelve si tu sensor no tiene un número válido en W o kW

**Frecuencia del inverter y desescarches**

Con la conexión Cloud, la tarjeta muestra un gráfico por día, hoy arriba, 6 días en total, de 0 a 24 h con una línea cada hora.

- La altura es la **frecuencia en Hz** (medias de 5 minutos, unidas por una curva; la escala llega a 100 Hz, o más si hace falta) y el color cambia con la altura, por banda: hasta 40 Hz, 40-70 Hz, más de 70 Hz. Una línea plana en 0 significa que el compresor estaba parado; un rayado gris, que no hay datos. Mueve el ratón o el dedo sobre el gráfico para leer la hora y el valor.
- Cada **marca verde** es un desescarche, en la misma escala de tiempo: empieza a la hora de inicio y es tan ancha como duró el desescarche (una marca fina si no se conoce el final).
- Los tramos de **agua caliente sanitaria** se tiñen de azul claro en la curva, según el historial del sensor *Working function* de los últimos 6 días (el registro de Home Assistant debe conservarlo: con menos historial solo se tiñen los días disponibles). La leyenda muestra «acqua sanitaria» solo cuando existen esos tramos.
- Debajo de **Entrada** y **Salida**, una pequeña nota indica que se trata del *gas* del compresor, no de agua: el gas de salida puede alcanzar los 100 °C y más.
- El número de la derecha indica cuántos desescarches **empezaron** ese día; uno que cruza la medianoche se dibuja en ambos días y se cuenta en el primero. Arriba a la derecha, el recuento de las últimas 24 horas.
- La línea vertical en la fila de hoy es la hora actual.
- **non ancora letto** y **–** significan que el día aún no se ha leído: el historial se guarda y se restaura al arrancar, así que después de un reinicio está disponible al momento. Solo en la primera instalación hay que leerlo del cloud, en un minuto aproximadamente; si el cloud no responde, la lectura continúa en la siguiente actualización.

**Horas por banda (Ore per frequenza)**

Una barra por día, de 24 horas de largo, con las horas pasadas en cada banda; a la derecha, el total de horas en marcha y el número de ciclos. Un ciclo que cruza la medianoche cuenta en ambos días. Debajo, las horas de las últimas 24 horas.

El cloud tiene un punto cada 5 minutos: una parada o un arranque más corto puede no verse. Los datos vienen de las tendencias del cloud, a través de los sensores *Inverter Frequency (history)* y *Last Defrost*, que se encuentran automáticamente. Sin el primero solo aparece la línea de tiempo de los desescarches (Sbrinamenti); sin ambos, ninguna de las dos secciones.

## Cuando una tarjeta muestra N/A

**N/A** significa que el cloud no está publicando ese valor en este momento: la tarjeta no está averiada y no hay nada que configurar. El recuadro permanece en su sitio y se rellena por sí solo cuando el valor vuelve. La potencia térmica y el COP de la tarjeta del compresor son la excepción: sin valor se ocultan. En la cabecera de las tarjetas, un valor que falta es un guion (**–**).

Desde el 23/12/2026 el cloud de Kronoterm rechaza su página principal a algunas cuentas. En ese caso:

- **Tarjeta del compresor:** la potencia térmica y el COP no aparecen, porque ninguna página del portal los contiene (una conexión Modbus local los proporciona), y la carga se sustituye por la estimación a partir de la frecuencia del inverter. El estado, el consumo, las temperaturas, la frecuencia del inverter, las horas y los arranques siguen funcionando.
- **Tarjeta del sistema:** la función en curso, las temperaturas, los modos y los niveles siguen funcionando. La presión pasa a **–** si el cloud no la ha publicado en 6 horas. La bomba de circulación del agua caliente puede parecer parada, porque no se conoce su estado.
- **Tarjetas de horarios, de control y de accesos directos:** siguen funcionando. En los accesos directos, el botón de una función cuyo estado no publica el cloud sigue activo y funciona, pero no muestra el estado real (es «desconocido»).

Los detalles y la lista completa de los valores que faltan están en el [README principal](../../README.md#cloud-access-denied-since-23122026) (en inglés).

## Si algo no aparece

- Aspecto antiguo o tarjeta ausente: actualiza en HACS, reinicia Home Assistant, **Ctrl+F5**. En la aplicación móvil, restablece la caché de la interfaz desde los ajustes de la aplicación.
- El icono animado sigue gris: añade `status_entity: sensor.…` indicando el sensor *Funzione della pompa adesso*.
- Falta una temperatura: añade la clave `*_entity` correspondiente (consulta las claves opcionales).
- Falta un botón de acceso directo: tu instalación no ofrece esa entidad (por ejemplo, el modo vacaciones solo existe en las instalaciones con solo agua caliente).

## Servicio para automatizaciones

El horario también se puede escribir desde las automatizaciones con el servicio `kronoterm.set_schedule` (consulta los ejemplos en el README principal).

Para recibir un aviso cuando el compresor trabaja con carga alta durante horas, o arranca y se para con demasiada frecuencia, importa el blueprint ya preparado: consulta [Automations](../../README.md#automations) en el README principal (en inglés).
