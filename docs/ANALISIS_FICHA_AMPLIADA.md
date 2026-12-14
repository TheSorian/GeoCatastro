# Análisis 3.4.0 — ¿Tiene sentido un informe PDF propio en GeoCatastro?

> Punto de partida: el usuario descarta el "informe PDF" porque **la app ya descarga fichas PDF del Catastro**, y pide pensarlo con detalle antes de construir nada.
> Conclusión corta: **tenía razón, pero la premisa es solo medio cierta**. Hoy solo dos de las cinco regiones descargan un PDF; en el resto se abre un portal. Y lo que sí falta no es un PDF: es **reunir** el documento oficial con los datos propios y con datos del Catastro que ya llegan y se están tirando.
>
> Fecha: 2026-12-13 · Rama `arena/13cd9965-geocatastro` · Sin cambios de código.

---

## 1. Resumen ejecutivo

1. **No construir un informe que "imite" un documento del Catastro.** Todo lo que contendría (referencia, superficie, uso, dirección, croquis) ya lo entrega el Catastro, gratis y con más autoridad. Un PDF propio con esos datos es un duplicado peor.
2. **La app no puede entregar la certificación catastral** (CCDyG). Ese documento exige identificación del titular (certificado o cl@ve) y, además, es el único con eficacia acreditativa. El techo legal de GeoCatastro es la **consulta descriptiva y gráfica** de libre acceso, que el propio Catastro advierte que **no es una certificación y no tiene validez legal** ([ayuda SEC, acceso libre](https://www.catastro.hacienda.gob.es/ayuda/ayuda_cl.htm)). Cualquier nombre tipo "certificado", "cédula oficial" o "informe legal" dentro de la app es un riesgo de confianza, no una mejora.
3. **Hay un hueco real y asimétrico por región.** Álava y Navarra descargan la cédula parcelaria; Bizkaia abre su ficha y puede capturar el PDF; pero **Estado (la mayor parte de España) y Gipuzkoa no descargan ningún PDF**: abren un portal en el navegador. Ahí "ya se descargan las fichas" no es verdad.
4. **Hay datos que ya vienen en la respuesta del Catastro y se descartan** (`debi.ant` antigüedad, `debi.cpt` coeficiente de participación, `lcons` unidades constructivas, subparcelas de cultivo). Recuperarlos es más valioso que fabricar un PDF, y alimenta directamente el comparador de parcelas.
5. **Recomendación:** sustituir "Informe PDF" por **"Dosier de finca"** = *selección de documentos oficiales ya obtenidos + aportes propios (notas, fotos, mediciones, superficie GPS vs. catastro)*, compartido como **varios archivos** o (fase 2, opcional) **un PDF de trabajo con marca de agua "documento de apoyo, no oficial"**. Y antes de eso, dos *spikes* de un día para saber con certeza qué PDF se puede obtener por región.

---

## 2. Qué entrega hoy el Catastro (y con qué valor legal)

Distinción crítica que condiciona todo el diseño:

| Documento | Quién lo da | Requiere identificarse | ¿Vale como prueba? |
|---|---|---|---|
| **Certificación Catastral Descriptiva y Gráfica (CCDyG)** | Sede Electrónica del Catastro | **Sí**: certificado electrónico, cl@ve o clave concertada; solo el titular | **Sí** (se incorpora a escrituras y al Registro) |
| **Consulta descriptiva y gráfica (PDF libre)** | Sede Electrónica, acceso libre | No | **No**: el Catastro lo dice literalmente, *"no es una certificación y no tiene validez alguna a efectos legales"* |
| **Cédula parcelaria foral** (Álava, Navarra, Bizkaia, Gipuzkoa) | Catastros forales | No en los flujos que usa la app | Documento del catastro foral; su eficacia la fija cada normativa foral — **no equiparar a CCDyG sin comprobarlo** |

Fuentes: [Guía de la Certificación Catastral](https://www.catastro.hacienda.gob.es/ayuda/Guia_Certificacion_Catastral_Descriptiva_Grafica.pdf), [Guía de servicios de la SEC](https://www.catastro.hacienda.gob.es/ayuda/Guia_de_servicios_SEC_ciudadanos.pdf), [ayuda de acceso libre](https://www.catastro.hacienda.gob.es/ayuda/ayuda_cl.htm).

**Consecuencia de producto:** GeoCatastro nunca podrá ser la vía para obtener una certificación. Lo máximo que puede hacer, y ya es útil, es **llevar al usuario a la consulta correcta con la referencia ya puesta** y **guardar lo que obtenga junto a sus propios datos**.

---

## 3. Qué hace hoy GeoCatastro, región por región

Cadena real: `useOfficialFicha.executeOpenOfficialFicha` → `cadastreService.getFichaConfig(region, …)` → proveedor concreto → `FichaWebViewModal`.

| Región | `mode` del proveedor | Qué pasa de verdad | ¿PDF en el dispositivo? |
|---|---|---|---|
| **Álava (`VI`)** | `pdf_or_web` | `POST` a `cedula.aspx`, regex `fin_cedula.ashx?file=…pdf`, descarga y guarda en **`Paths.cache`** | **Sí**, automático |
| **Navarra (`NA`)** | `pdf_or_web` | Igual, `allUnits: !uuId` (sin unidad → todas las unidades) | **Sí**, automático |
| **Bizkaia (`BI`)** | `web` | WebView con JS inyectado que rellena el formulario **con el DNI del usuario** y captura el PDF por `fetch` → `PDF_BASE64` → `postMessage` | **Sí**, si el portal responde como espera el script |
| **Gipuzkoa (`SS`)** | `web` | Abre `tooltip/urbana.aspx`/`rustica.aspx` + JS de autorrelleno | **No**: solo portal |
| **Estado (`ES`)** | *(sin `getFichaConfig`)* | `getFichaConfig` cae a `{ mode: 'browser' }` → `openOfficialFicha` → `WebBrowser.openBrowserAsync` a `OVCConCiud.aspx`/`mapa.aspx` | **No**: solo navegador externo |

Verificado en `src/services/cadastre/providers/{Alava,Navarra,Bizkaia,Gipuzkoa,State}Provider.js`, `src/services/cadastre/CadastreService.js:115-121` y `src/hooks/useOfficialFicha.js:37-118`.

**Tres detalles que importan para el diseño:**

- Los PDF de Álava y Navarra se guardan en **caché** (`Paths.cache`). El sistema puede purgarlos: un "dosier" no puede apoyarse en esos ficheros como si fueran permanentes.
- El visor de PDF (`getPdfViewerHtml`) carga **pdf.js desde cdnjs**. Sin conexión, la vista previa cae al mensaje de respaldo aunque el PDF esté descargado.
- El modal de ficha ya sabe **compartir** el PDF (`handleSharePdf`: escribe en `Paths.document` y abre `expo-sharing`). Toda propuesta debe reutilizar eso, no reinventarlo.

---

## 4. Qué se duplicaría si hiciéramos un informe propio

Si el "informe PDF" incluyera los campos que hoy pinta la ficha de parcela (`ParcelDetailsSheet`: referencia, dirección, superficie, uso, nº de inmuebles, coordenadas, lista de subparcelas), estaríamos **reproduciendo una consulta descriptiva** que el Catastro ya entrega mejor, con su cartografía, su formato y su fecha de emisión. Añadiría:

- Riesgo de **datos desactualizados** respecto a la base catastral.
- Riesgo de **confusión**: un PDF con logo propio y datos del Catastro parece un documento del Catastro.
- **Mantenimiento** de una plantilla que persigue cambios de formato ajenos.
- **Cero valor** que el usuario no tenga ya en la ficha oficial.

Por eso la propuesta inicial de "informe PDF de finca favorita" **se descarta como concepto** y se sustituye por lo de la sección 6.

---

## 5. Datos oficiales que ya recibimos y no usamos

Revisando el XML de `Consulta_DNPRC` frente a lo que parsea `StateProvider.fetchFullParcelDetails`:

| Campo del Catastro | Qué es | ¿Se usa hoy? |
|---|---|---|
| `debi.sfc` | superficie | Sí (`superficie`) |
| `debi.luso` | uso | Sí (`uso`) |
| `idbi.cn` | urbano/rústico | Sí (`isRustic`) |
| `dir.tv/nv/pnp`, `loint.es/pt/pu` | dirección y planta/puerta | Sí (texto) |
| **`debi.ant`** | **antigüedad / año de construcción** | **No** |
| **`debi.cpt`** | **coeficiente de participación** | **No** |
| **`lcons[].dfcons.stl`** | **superficie construida por unidad constructiva** | **No** |
| **`lcons[].lcd`** | uso/descripción de cada unidad constructiva | **No** |
| **subparcelas rústicas** (código, cultivo, intensidad, superficie) | desglose de cultivos | **No** |

Evidencia de que los campos vienen en la respuesta: los structs de `Consulta_DNPRC`/`Consulta_DNPPP` documentan `Luso/Sfc/Cpt/Ant` y el bloque `Lcons{Lcd, Dfcons.Stl}` ([go-catastro en pkg.go.dev](https://pkg.go.dev/github.com/alejndr0/go-catastro/catastro)); la descripción oficial de los servicios web libres añade antigüedad, unidades constructivas y listado de subparcelas ([Webservices libres, SEC](https://www.catastro.hacienda.gob.es/ws/Webservices_Libres.pdf)).

**Matiz importante y comprobado:** en las fincas **rústicas de un solo inmueble** la respuesta suele venir sin `lcons` y sin antigüedad, y la localización está en `lorus` (polígono/parcela). Es decir, la antigüedad sirve para **urbanas**, no para todo. Cualquier función que la use debe tolerar `undefined`.

Esto corrige algo que dije en el plan anterior: **el año de construcción sí está disponible**; no lo devuelve el proveedor porque no lo lee. El comparador puede mostrarlo en urbanas casi gratis.

---

## 6. Huecos de valor reales (lo que el Catastro no hace por ti)

Ordenados por relación valor/esfuerzo, y todos dentro de lo que la app ya sabe hacer:

| # | Hueco | Por qué el Catastro no lo cubre | Datos que ya tenemos |
|---|---|---|---|
| 1 | **Varias fincas en un solo envío** | El Catastro emite documento por inmueble | Favoritos + `useOfficialFicha` por cada uno |
| 2 | **Superficie catastral vs. superficie medida con GPS** | El Catastro no conoce tu medición | `measurements` (área/perímetro) + `superficie` |
| 3 | **Tus notas y fotos junto al documento** | Dato privado del usuario | `favorites` (notas, fotos) + `photoStorage` |
| 4 | **Antigüedad, coeficiente de participación y unidades constructivas** | Están en la API, no en la ficha que muestra la app | `Consulta_DNPRC` (sin parsear) |
| 5 | **Croquis propio georreferenciado** (KML/GML/GeoJSON del perímetro medido) | El Catastro da su cartografía, no tu levantamiento | `geoExporter` (KML, GeoJSON, GPX, GML INSPIRE) |
| 6 | **Comparar dos fincas** | No existe | Todo lo anterior |

Ninguno de estos requiere generar un documento que *parezca* catastral. Todos requieren **reunir**.

---

## 7. Opciones de arquitectura

| Opción | Qué es | Coste | Riesgo | Veredicto |
|---|---|---|---|---|
| **A. PDF propio** (`expo-print` + HTML → PDF) | Documento generado con datos del Catastro + aportes propios | Medio | Alto de confusión si se parece a un documento oficial | **Solo** como "documento de apoyo" con marca de agua, y **después** de C |
| **B. Fusionar los PDF oficiales** (`pdf-lib`) | Un único PDF = cédula oficial + páginas propias | Medio-alto | **Rompe la firma/CSV** del documento oficial si la lleva; `pdf-lib` **no soporta PDF cifrado** | **No por defecto**; solo si el spike demuestra que los PDF son fusionables y que la firma no se invalida |
| **C. Dosier como carpeta + compartir múltiples archivos** | Se eligen las fichas oficiales ya obtenidas + los ficheros propios y se comparten juntos | **Bajo** | Bajo | **MVP recomendado** |
| **D. ZIP de todo** | Un `.zip` con PDFs + fotos + mediciones | Medio | Necesita dependencia nueva de compresión; no hay módulo en Expo | Aparcado |

Detalles técnicos que sostienen el veredicto:

- **`expo-print`** (`printToFileAsync({ html, base64 })`) genera el PDF en caché y admite HTML. Limitación documentada: en iOS el HTML no puede referenciar assets locales, así que **las fotos deben ir incrustadas en base64** ([tipos de `expo-print` en sdk-57](https://github.com/expo/expo/blob/sdk-57/packages/expo-print/src/Print.types.ts)). Ya tenemos `photoToBase64Async`, pero **descarta fotos de más de 4 MB**: un dosier con fotos del móvil se quedaría sin ellas salvo que se redimensionen (haría falta `expo-image-manipulator`, `~57.0.23`).
- **`pdf-lib`** funciona en React Native, pero **no soporta documentos cifrados** y **no verifica firmas** ([README de pdf-lib](https://www.npmjs.com/package/pdf-lib)). Fusionar un PDF firmado (PAdES) con páginas nuevas **invalida la firma**: si la cédula foral llega firmada, el resultado deja de ser el documento que era. Es exactamente el tipo de función que genera confianza falsa.
- **Los PDF oficiales caducan**: Álava y Navarra los dejan en `Paths.cache`. Un dosier que "guarda" documentos debería **re-descargarlos** al generarse, no reutilizar caché.
- **La vista previa no es offline**: `getPdfViewerHtml` usa pdf.js desde CDN. Un dosier para llevar al campo debería abrir el PDF **en el visor nativo** (`expo-sharing`), no en el WebView.

---

## 8. Riesgos legales, de confianza y de datos

1. **Nunca llamarlo certificado, cédula oficial ni informe legal** si lo genera la app. Nombre propuesto: **"Dosier de finca (documento de apoyo)"**.
2. **Aviso obligatorio en el propio documento**, calcado del criterio del Catastro: *"Este documento no es una certificación catastral y no tiene validez legal. Los datos oficiales son los de la Sede Electrónica del Catastro / catastro foral."*
3. **No reutilizar logotipos ni sellos** del Catastro; tipografía y color propios pero sobrios.
4. **No modificar jamás un PDF oficial.** Si se comparte, se comparte **tal cual**, como archivo independiente (lo que refuerza la opción C frente a B).
5. **Datos personales**: notas, fotos, DNI y coordenadas no salen del dispositivo. El dosier se genera y se comparte **localmente**; nada de backend ni analítica con contenido. Los PDF de Álava/Navarra contienen datos del titular → al compartir hay que decírselo en el diálogo.
6. **Bizkaia y el DNI**: el flujo inyecta el DNI guardado en un portal de terceros. Ya existe hoy, pero cualquier dosier que lo use debe explicar qué se envía y a dónde.

---

## 9. Plan de ejecución propuesto

### Spike 0 — gratis, antes de decidir (0,5 día)
Confirmar en dispositivo real qué PDF llega y cuál no: Álava, Navarra, Bizkaia, Gipuzkoa, Estado. Y si las cédulas forales llevan firma. **Salida:** tabla de "PDF disponible sí/no por región y por tipo de inmueble".

### Spike 1 — PDF libre del Estado (1 día, decide el alcance grande)
Comprobar si la "consulta descriptiva y gráfica" del Estado se puede obtener por URL con la referencia ya cargada (y si no, si al menos se puede **encadenar el flujo con menos toques** dentro del WebView actual). Si sale: cubre el 80 % del territorio. Si no sale: el dosier se limita a "abrir la consulta con la RC puesta" y a adjuntar lo que el usuario descargue a mano.

### MVP — Dosier como carpeta (2-3 días)
- Acción "Preparar dosier" en la ficha de parcela y en favoritos (multi-selección).
- Contenido: fichas oficiales ya obtenidas **en ese momento** + notas + fotos + mediciones asociadas (por referencia).
- Compartir: `expo-sharing` con varios archivos o uno a uno; en su defecto, guardar una carpeta en `Paths.document`.
- **Sin PDF generado.** Sin dependencias nuevas.
- Criterio de aceptación: desde un favorito, en ≤3 toques, obtengo todo lo que tengo de esa finca fuera de la app.

### Fase 2 (opcional, solo si el MVP se usa) — PDF de apoyo
- `expo-print` + `expo-image-manipulator` (redimensionar fotos antes de incrustar).
- Una página por finca, con el aviso legal en cada página y sin imitar el formato del Catastro.
- Nunca incluir los PDF oficiales dentro: se listan como "documentos adjuntos obtenidos del Catastro el <fecha>".

### Fase 3 (solo con dato de uso) — fusionar oficial + propio
Solo si el spike demuestra que no hay firma que romper. Si hay firma: **no hacerlo**.

---

## 10. Qué hacer además, que vale más que el PDF

De la sección 5 sale una mejora barata que conviene colar en el comparador (3.3) y en la ficha:

- Parsear **`debi.ant`** (antigüedad) → mostrarla cuando exista (urbanas).
- Parsear **`debi.cpt`** (coeficiente de participación) → imprescindible en división horizontal.
- Parsear **`lcons`** → desglose de superficies construidas por unidad.
- Parsear **subparcelas de cultivo** en rústicas → la ficha rústica gana el desglose que hoy no tiene.

Coste: bajo (mismo parser, mismos tests que ya existen en `__tests__/providers.test.js`). Valor: alto, y **no duplica nada**.

---

## 11. Veredicto

| Pregunta | Respuesta |
|---|---|
| ¿Hacemos un informe PDF propio? | **No por defecto.** Sí un "Dosier de finca" (carpeta + compartir) como MVP, y un PDF de apoyo más adelante si se usa. |
| ¿Se justifica porque "ya se descargan las fichas"? | La premisa es **parcial**: solo Álava, Navarra (y Bizkaia vía captura) dan PDF. Estado y Gipuzkoa solo abren portal. |
| ¿Podemos entregar la certificación? | **No.** Exige identificación del titular. Nunca llamarlo certificado. |
| ¿Fusionamos los PDF oficiales? | **Solo si no están firmados**; en caso contrario, jamás. |
| ¿Qué hacemos primero? | Recuperar `ant`, `cpt`, `lcons` y subparcelas de cultivo; luego el dosier-carpeta; el PDF, después. |

**Una sola frase:** el proyecto no necesita otro PDF del Catastro; necesita **dejar de tirar los datos que ya recibe** y **reunir** lo oficial con lo propio sin disfrazarlo.

---

## Anexo — Mapa de código

| Pieza | Archivo / función |
|---|---|
| Orquestación de ficha | `src/hooks/useOfficialFicha.js` (`executeOpenOfficialFicha`, `handleSharePdf`, `switchToPortalView`) |
| Selección de proveedor | `src/services/cadastre/CadastreService.js:115-121` (`getFichaConfig`) |
| Cédula Álava / Navarra | `AlavaProvider.fetchOfficialCedulaPdf` + `getFichaConfig` (Alava 346-458, Navarra 348-470) |
| Captura de PDF Bizkaia | `BizkaiaProvider.getFichaConfig` (533-576) + `getBizkaiaInjectedJs` (213+) |
| Gipuzkoa / Estado (portal) | `GipuzkoaProvider.getFichaConfig` (397-445), `StateProvider.openOfficialFicha` (234-256) |
| Visor | `src/components/Modals/FichaWebViewModal.js`, `getPdfViewerHtml` en `injectedScripts.js:682` |
| Parser a ampliar | `StateProvider.fetchFullParcelDetails` (8-169) |
| Tests existentes | `__tests__/providers.test.js` (fixtures de `<lrcdnp>` y `<bico>`) |
| Datos propios | `favoritesStorage.js`, `measurementsStorage.js`, `photoStorage.js` |
| Exportación ya existente | `src/services/export/geoExporter.js` (KML, GeoJSON, GPX, GML INSPIRE) |
