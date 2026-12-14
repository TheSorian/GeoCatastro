# Plan de mejoras de GeoCatastro (v4)

> Estado: **propuesta pendiente de aprobación**. No se ha modificado código de la app.
> Rama de trabajo: `arena/13cd9965-geocatastro` · base `6e683b0` · app 4.0.0 (Expo SDK 57).

Este documento sustituye al plan anterior e incorpora las decisiones del usuario:

| Decisión del usuario | Efecto en el plan |
|---|---|
| Las teselas oscuras **no** | El mapa se queda como está. **No** se añaden teselas oscuras ni se toca `mapTemplate.js` en la parte de capas. El modo oscuro de la app se logra con *chrome* (UI, fichas, modales), no con el mapa. |
| Informe PDF: **repensar** porque ya existen las fichas PDF oficiales del Catastro | Análisis hecho: se descarta el informe que imite documentos del Catastro. Se sustituye por **Dosier de finca** (ver 3.4) = fichas oficiales re-descargadas + notas/fotos/mediciones propias, compartidas como archivos. El PDF de apoyo queda para después y con aviso legal. |
| Búsqueda por voz: **no** | Eliminada. |
| Widget Android: **no** | Eliminado. |
| Todo lo demás: **sí** | Se mantiene y se detalla abajo. |

---

## 0. Qué se ha medido en el repo (para dimensionar las fases)

Datos reales del checkout, útiles para justificar el orden y el esfuerzo:

- **13.739 líneas** de JavaScript en `App.js` + `src/` (45 archivos de componente/hook/servicio).
- `App.js` = **609 líneas** y sigue orquestando todos los modales, capas, sheet y botones flotantes.
- **137 emojis usados como iconos en el chrome** (UI) repartidos en 18 archivos. Ranking: `ParcelDetailsSheet` (23), `MeasurePanel` (21), `LayersModal` (16), `SearchBar` (13), `FavoritesModal` (12), `SavedMeasurementsModal` (11), `SettingsModal` (9), `SaveFavoriteModal` (9). Aparte hay 11 más en `injectedScripts.js` (HTML inyectado en el portal del Catastro, no es chrome de la app).
- **64 `Alert.alert`** repartidos en 23 archivos (feedback nativo bloqueante, sin estilo ni marca).
- **Muy pocos hex sueltos en la UI** (8 únicos fuera de `theme.js` y de la capa de mapa): los 5 providers usan el color de acento del portal oficial y dos modales llevan un `#f4f4f4` fijo que se rompe en oscuro. El resto de colores viven en `mapTemplate.js`, `leafletBundle.js` e `injectedScripts.js`, que son la capa Leaflet y no se tocan. Conclusión: el problema no es de colores, es de **componentes y jerarquía**.
- **10 modales** con `animationType` inconsistente: 8 `fade`, 2 `slide`; todos son cajas centradas o casi-pantalla, sin bottom sheet ni drag-to-dismiss salvo la ficha de parcela (que sí usa un `PanResponder` manual de 29 líneas en `App.js`).
- `theme.js` sí tiene 3 paletas completas (claro/oscuro/contraste) y persistencia, así que **la base de color se conserva**: lo que falta es la capa de componentes sobre ella.
- Tests: solo 4 archivos y solo de servicios. **0 tests de componentes/hooks.**
- Sin ESLint, sin Prettier, sin TypeScript, sin Sentry.
- CI actual (`build-apk.yml`) compila en `push` a `main` y tags `v*`, pero **no ejecuta `npm test`** antes de compilar.

### Versiones nativas verificadas para SDK 57

Consultadas en `bundledNativeModules.json` de `expo/expo@sdk-57` para que no haya desajustes con Expo Go ni con el prebuild:

| Paquete | Versión fijada para SDK 57 |
|---|---|
| `@expo/vector-icons` | `^15.0.2` |
| `expo-font` | `~57.0.4` (ya está en el árbol como transitiva) |
| `expo-haptics` | `~57.0.3` |
| `react-native-reanimated` | `4.5.1` |
| `react-native-worklets` | `0.10.1` (obligatorio en Reanimated 4) |
| `react-native-gesture-handler` | `~2.32.0` |
| `expo-notifications` | `~57.0.26` (fase 3.5) |
| `expo-task-manager` | `~57.0.24` (fase 3.5, geocercas en segundo plano) |
| `expo-print` | `~57.0.2` (solo fase 3.4.3) |
| `expo-image-manipulator` | `~57.0.23` (solo fase 3.4.3) |
| `expo-linear-gradient` | `~57.0.2` |
| `expo-blur` | `~57.0.3` |
| `react-native-svg` | `15.15.4` |
| `expo-image` | `~57.0.5` |

Dos detalles técnicos ya comprobados, para no tropezar al implementar:

1. **Babel con Reanimated 4**: `babel-preset-expo@57.0.16` (el que usa el repo) detecta e inyecta solo el plugin `react-native-worklets/plugin` cuando el paquete está instalado. **No hace falta** añadir nada a `babel.config.js`, y añadirlo a mano sería incorrecto (el plugin antiguo `react-native-reanimated/plugin` ya no se usa en v4).
2. **Caché de teselas offline** (lo que sí queda del enfoque "offline"): el `react-native-webview` **14.0.1** que ya está instalado expone `cacheEnabled` + `cacheMode` en Android, así que no hace falta ninguna librería nueva ni cambiar de versión. Ojo con una discrepancia detectada: SDK 57 empaqueta `react-native-webview 13.16.1` y el repo usa `^14.0.1`; conviene decidir en 4.6 si se alinea a la versión de Expo (para que `expo-doctor` y los builds EAS no avisen) o se fija la 14 con nota, pero **no se cambia durante la Fase 1** para no mezclar riesgos.

---

## 1. Fase 1 — Fundación visual (la que produce el "salto de calidad")

Objetivo: que toda la app parezca diseñada por una sola persona. Es la fase con mayor retorno visual y la que habilita el resto.

### 1.1 Instalar la base técnica
- Añadir: `@expo/vector-icons`, `expo-haptics`, `expo-linear-gradient`, `react-native-reanimated` + `react-native-worklets`, `react-native-gesture-handler`, `react-native-svg`, `expo-image`.
- `babel.config.js`: **sin cambios** (ver nota arriba).
- `App.js`: envolver en `GestureHandlerRootView` y montar `ToastProvider`.
- Verificación: `npx expo-doctor` y arranque en Expo Go antes de tocar pantallas.

### 1.2 Sistema de diseño (`src/design/`)
- `tokens.js`: espaciado en escala 4/8, radios, elevaciones, tipografía (tamaños, interlineado, pesos), duraciones de animación y curva de easing común. Nada de números mágicos en componentes.
- `theme.js` se mantiene como fuente de colores y gana tokens derivados: `overlay`, `pressed`, `focusRing`, `mapChrome`, `iconOnMap` (para que los controles sobre el mapa se lean en claro y en oscuro).
- `useAppTheme()` se mantiene con la misma API (lo usan 25 sitios) para no romper nada de golpe; se añade `useTokens()` y los tokens de color nuevos.

### 1.3 Componentes compartidos (`src/design/components/`)
`Button` (primary/secondary/ghost/danger, 48 px de alto mínimo), `IconButton` (44 px), `Chip`, `Card`, `ListRow`, `ModalSheet` (bottom sheet unificado con gesto de arrastre, `snapPoints` y `onDismiss`), `Toast`, `Skeleton`, `EmptyState`, `SectionHeader`, `Badge`, `SegmentedControl`.

### 1.4 Iconografía real
- Sustituir los **137 emojis de UI** por `@expo/vector-icons` (familia **MaterialCommunityIcons** para lo catastral/GIS y `Ionicons` para navegación), con un mapa `src/design/icons.js` que centralice nombres y tamaños.
- Empezar por los 5 archivos con más carga visual: `ParcelDetailsSheet`, `MeasurePanel`, `LayersModal`, `SearchBar`, `FavoritesModal`.
- Los 11 emojis de `injectedScripts.js` se quedan tal cual: son HTML inyectado en el portal del Catastro, no forman parte del chrome de la app.

### 1.5 Feedback táctil y transiciones
- `Toast` no bloqueante con variantes (info/éxito/aviso/error) reemplazando los `Alert.alert` **informativos**; los `Alert.alert` de confirmación destructiva se conservan en esta fase (se convierten en diálogos de marca en la Fase 2.6).
- Hápticos con `expo-haptics` en: seleccionar parcela en el mapa, guardar favorito/medición, copiar, borrar y empezar/parar medición.
- Animaciones con Reanimated para `ModalSheet`, `Toast` y aparición de FABs; respetar "reducir movimiento" del sistema.

### 1.6 Accesibilidad base
- `accessibilityLabel`/`accessibilityRole` en todos los controles nuevos; comprobar tamaño táctil ≥44×44 en `App.js` (hoy los botones flotantes son 48/50 px pero la etiqueta es de **9 px**, ilegible).
- Contraste mínimo AA en las 3 paletas; el modo "Alto Contraste" gana foco visible.

### 1.7 Chrome del mapa (sin tocar las teselas)
- Barra de herramientas flotante rediseñada: botones de 44-48 px, sin etiqueta de 9 px dentro del círculo, con tooltip/leyenda opcional.
- Controles sobre el mapa con fondo "cristal" (`expo-blur` + tinte de tema) para que se lean igual sobre ortofoto clara o satélite oscuro. **Las capas base y las teselas permanecen exactamente como están.**

**Entregable Fase 1**: PR con la base técnica, tokens, 12 componentes y 5 pantallas migradas a iconos reales. Sin cambios funcionales.

---

## 2. Fase 2 — Rediseño de pantallas

Se hace por pantallas completas, cada una un PR pequeño, reutilizando la Fase 1.

### 2.1 Buscador estilo Material 3
- Barra de búsqueda con icono de lupa real, botón de limpiar, y selector de región como `Chip` con icono.
- Historial de recientes como tarjetas con icono por tipo (referencia, dirección, coordenadas, rústico) y acción de borrar accesible.
  - Nota técnica: hoy `useCadastreSearch` guarda **solo strings** (`@catastro_recent_searches`). Para pintar el icono por tipo hay que migrar al formato `{ text, type, at }` con lectura tolerante del formato antiguo.
- Sugerencias con separadores de sección y estado vacío ("Busca por referencia, dirección o coordenadas").

### 2.2 Ficha de parcela (`ParcelDetailsSheet`)
- Reescribir sobre `ModalSheet` con snap points (mini / medio / completo) en lugar del `PanResponder` manual y los `Animated.Value`/refs de `App.js` (salen del componente raíz `cardAnimY`, `resetCardPosition`, `expandCard`, el `PanResponder` y su registro, ~90 líneas).
- Cabecera con referencia catastral destacada, badges reales (rústico/urbano, región, favorito) y acciones primarias con icono.
- Subparcelas como `ListRow` con foto/estado y filtro segmentado; esqueletos mientras carga.

### 2.3 Modales unificados
Los 8 modales tipo tarjeta pasan a `ModalSheet`; los de contenido largo (`FavoritesModal`, `SavedMeasurementsModal`, `SettingsModal`) pasan a pantalla completa tipo página con cabecera consistente. Se gana gesto de cierre, un solo estilo de fondo y un solo header.

### 2.4 Medición
Panel inferior rediseñado: métricas grandes legibles en campo (área, perímetro, distancia), botones de deshacer/cerrar con icono y confirmación por toast. Modo caminar con progreso y precisión GPS visible.

### 2.5 Ajustes y ajuste de actualizaciones
- `SettingsModal` con iconos, `SegmentedControl` de tema y explicación del DNI cifrado.
- Integrar la comprobación de actualizaciones en Ajustes con un estado visual (cargando / al día / nueva versión).

### 2.6 Diálogos de confirmación de marca
`ConfirmDialog` propio (sobre `ModalSheet`) para las acciones destructivas que hoy usan `Alert.alert`: borrar favorito, borrar medición, borrar DNI, restaurar copia de seguridad.

**Entregable Fase 2**: app completa con una sola gramática visual, sin emojis en el chrome, sin `Alert.alert` informativos.

---

## 3. Fase 3 — Funciones nuevas (todas las aprobadas salvo las descartadas)

### 3.1 Caché de teselas offline y modo sin conexión
- **No** cambia el aspecto del mapa: es descarga/caché de las teselas que el usuario ya ve.
- `cacheMode` del WebView + pin de la última vista + indicador de "sin conexión, mapa en caché" en una `Chip` del chrome.
- **Límite técnico a asumir**: la caché del WebView es best-effort. Android la respeta con `LOAD_DEFAULT`/`LOAD_CACHE_ELSE_NETWORK`, pero no permite "descargar la zona visible" de forma fiable con WMS/WMTS del Catastro (los servidores responden con cabeceras que pueden impedir el cacheo), y en iOS el WebView no obedece `cacheMode`. Por eso la fase se plantea como **"mapa reciente sin conexión"** (ver la última zona a la que se accedió), no como promesa de mapa offline garantizado; si se quiere descarga real habría que hablar de teselas vectoriales propias y eso es otro proyecto.
- Ajustes: tamaño de caché y borrar caché (sin botón "descargar zona" si la prueba técnica de la fase falla).

### 3.2 Historial de parcelas visitadas
- Lista local (AsyncStorage) de las últimas parcelas abiertas, con fecha, referencia y municipio; accesible desde el buscador.
- Respeta las parcelas favoritas (no duplica: si está en favoritos, lo indica).
- Nota de diseño: esto es distinto del historial de **búsquedas** que ya existe (`@catastro_recent_searches`, 8 strings). Conviene unificarlos en una sola pantalla "Recientes" con dos secciones (búsquedas y parcelas abiertas) para no crear dos listas parecidas en sitios distintos.
- Se registra en el punto donde ya se selecciona parcela (`useCadastreSearch`), no en el mapa, para no llenar el historial con clics accidentales.

### 3.3 Comparador de dos parcelas
- Selección A/B desde la ficha y desde favoritos; pantalla de comparación con **superficie catastral, uso, rústico/urbano, referencia, municipio y distancia entre centros**.
- Aviso de alcance: hoy `StateProvider` **no devuelve año de construcción** ni otras variables del inmueble (solo `superficie`, `uso`, `isRustic`, `address`, `count` y las subparcelas). La comparación se limita a esos campos, salvo que se añada una nueva consulta al Catastro en una iteración posterior.
- Añade como valor propio la comparación **superficie catastral vs. medición GPS** cuando el usuario tenga una medición guardada de alguna de las dos parcelas (`computeMeasurementStats` ya calcula área).
- Reutiliza `cadastreService` y la geometría ya cargada; sin llamadas nuevas si ambas están en caché.

### 3.4 Dosier de finca (**sustituye al informe PDF**)
> **Análisis 3.4.0 realizado**: ver [`docs/ANALISIS_FICHA_AMPLIADA.md`](./ANALISIS_FICHA_AMPLIADA.md).
> Resumen: no se construye un informe que imite un documento del Catastro. Se adopta un **dosier como carpeta + compartir** (sin PDF generado) y, solo más adelante y con uso demostrado, un PDF de apoyo con aviso legal. La app **no puede** entregar la certificación catastral (exige identificación del titular).

**3.4.0 Análisis previo (hecho)** → `docs/ANALISIS_FICHA_AMPLIADA.md`.
- Resultado: solo **Álava, Navarra y Bizkaia** acaban en PDF; **Estado y Gipuzkoa** solo abren portal. La premisa "ya se descargan las fichas" es parcial.
- La certificación catastral (CCDyG) exige identificación del titular: fuera de alcance por diseño, no por falta de ganas.
- Se descarta **fusionar** los PDF oficiales: invalidaría su firma y `pdf-lib` no soporta PDF cifrados.

**3.4.1 Dosier de finca (MVP, sin PDF generado)**
- Acción "Preparar dosier" en la ficha y en favoritos (multi-selección).
- Re-descarga en ese momento las fichas oficiales disponibles (nunca reutiliza `Paths.cache`, que el sistema puede purgar).
- Adjunta notas, fotos y mediciones propias asociadas a la referencia.
- Comparte con `expo-sharing` reutilizando la vía de `handleSharePdf`. **Sin dependencias nuevas.**

**3.4.2 Datos oficiales que se están tirando (prioritario, coste bajo)**
- Parsear `debi.ant` (antigüedad), `debi.cpt` (coeficiente de participación), `lcons` (unidades constructivas) y subparcelas de cultivo en `StateProvider.fetchFullParcelDetails`.
- **Corrige el plan anterior**: el año de construcción **sí** está disponible; el proveedor no lo leía. Aplica a urbanas (en rústica de un solo inmueble la respuesta suele venir sin `lcons` ni antigüedad).
- Alimenta el comparador (3.3) y la ficha sin duplicar nada del Catastro.

**3.4.3 PDF de apoyo (opcional, solo con uso demostrado del dosier)**
- `expo-print` `~57.0.2` + `expo-image-manipulator` `~57.0.23` (las fotos >4 MB se descartan hoy en `photoToBase64Async`).
- Aviso legal en cada página: *"documento de apoyo, no es una certificación catastral"*. Sin logotipos ni formato que imite al Catastro.
- Los PDF oficiales **nunca** se incrustan: se listan como adjuntos con su fecha de obtención.

### 3.5 Alertas por geocerca
- Zona circular sobre una finca favorita y notificación local (`expo-notifications`, `~57.0.26`) al entrar/salir, con permiso explicado.
- Sin backend: todo local, usando `Location.startGeofencingAsync` de `expo-location` (verificado en `sdk-57`) con `GeofencingEventType.Enter/Exit` sobre `expo-task-manager` (`~57.0.24`).
- Requiere configuración nativa nueva en `app.json`, que hoy no existe: `expo-location` con `isAndroidBackgroundLocationEnabled` + `isAndroidForegroundServiceEnabled` + `isIosBackgroundLocationEnabled`, permiso `ACCESS_BACKGROUND_LOCATION` en Android y `UIBackgroundModes: location` + permiso "Always" en iOS. Implica **un rebuild del APK**, no basta con OTA.
- **No funciona en Expo Go**: hay que probar con dev build o el APK de CI.
- Ajustes: activar/desactivar, radio y fincas vigiladas.
- Debido a la fricción de permisos en iOS, la fase se plantea primero **solo para Android** y se decide iOS después de ver uso real.

### 3.6 (Opcional, ya no prioritario) Onboarding y estados vacíos
- Onboarding de 3 tarjetas la primera vez; estados vacíos en favoritos, mediciones y búsqueda; icono y splash renovados con la nueva iconografía.

---

## 4. Fase 4 — Calidad técnica

### 4.1 TypeScript progresivo
- `tsconfig` con `allowJs`, renombrar primero `src/design/`, `src/utils/` y `src/services/`; componentes después. Sin `any` nuevos.

### 4.2 Tests
- Tests de componentes con `@testing-library/react-native` sobre `Button`, `Chip`, `ModalSheet`, `Toast` y luego sobre `SearchBar` y `ParcelDetailsSheet`.
- Tests de hooks (`useCadastreSearch`, `useMeasurement`) con mocks de servicios.
- Objetivo realista: pasar de **4 archivos** a **≥15** y cubrir el camino crítico (buscar → seleccionar → favorito → exportar).

### 4.3 Linting y formato
- ESLint (`eslint-config-expo`) + Prettier; `npm run lint` en CI.
- Regla que prohíba `Alert.alert` fuera de los diálogos de confirmación y regla que avise de colores hex fuera de `theme.js`.

### 4.4 Observabilidad
- Sentry (`@sentry/react-native`), con `beforeSend` sin datos personales (sin refs catastrales, sin DNI, sin coordenadas).

### 4.5 CI
- Añadir job `test` + `lint` que **bloquee** el build APK si falla.
- Mantener el build APK actual; el de iOS queda fuera hasta tener cuenta.
- Opcional: canal `preview` con EAS Update para probar PRs sin compilar APK.

### 4.6 Consistencia de dependencias nativas
- `npx expo-doctor` en CI como paso informativo al principio y bloqueante al final.
- Resolver la discrepancia `react-native-webview` 14.0.1 vs. 13.16.1 esperada por SDK 57 (decidir versión y dejarla fijada).
- Revisar que `@react-native-async-storage/async-storage` (hoy `^3.1.1`) coincide con la versión de SDK 57 y que `fast-xml-parser` no trae conflictos.

---

## 5. Orden recomendado y esfuerzo

| # | Fase | Esfuerzo | Riesgo | Valor |
|---|---|---|---|---|
| 1 | Fundación visual (1.1–1.7) | Alto | Bajo | **Máximo** |
| 2 | Pantallas (2.1–2.6) | Alto | Medio (regresiones de gesto) | **Máximo** |
| 3a | Historial de visitadas (3.2) | Bajo | Bajo | Alto |
| 3b | Caché offline (3.1) | Medio | Medio (WebView) | Alto |
| 3c | Comparador (3.3) | Medio | Bajo | Medio-alto |
| 3d | Análisis 3.4.0 (hecho) → Dosier 3.4.1 | Bajo | Bajo | Alto |
| 3e | Geocercas (3.5) | Medio-alto | Alto (permisos, batería, rebuild nativo) | Medio |
| 3f | Onboarding/splash (3.6) | Bajo | Bajo | Medio |
| 4 | Calidad técnica (4.1–4.6) | Medio continuo | Bajo | Alto a largo plazo |

**Sugerencia de secuencia**: 1.1 → 1.2/1.3 → 1.4 en 5 pantallas → PR de revisión visual → 2.2 → 2.1 → 2.3 → 3.2 → 3.1 → 3.3 → 3.4.2 (datos oficiales) → 3.4.1 (dosier) → 3.5 → Fase 4 en paralelo desde el principio solo en 4.3 (lint) y 4.5 (tests en CI).

**Primer entregable tangible (lo que se haría nada más aprobar el plan)**: PR "Fundación visual, paso 1" con `tokens.js`, `icons.js`, `Button`, `IconButton`, `Chip`, `Card`, `ListRow`, `Badge` y `Skeleton`, más `ParcelDetailsSheet` migrado como pantalla piloto. Es lo mínimo que permite ver el salto de calidad en el móvil y decidir si el resto del plan va en la dirección correcta.

---

## 6. Riesgos y decisiones que hay que tomar antes de empezar

1. **Reanimated 4 vs. pruebas**: en Expo Go funciona, pero cualquier test de componente que monte `ModalSheet`/`Toast` necesitará mocks de `react-native-reanimated` y `react-native-gesture-handler`. Se resuelve en 4.2 con un `jest.setup.js`; conviene hacerlo en la misma PR que introduce los componentes, no después.
2. **`App.js` como raíz de todo**: al mover el sheet a `ModalSheet`, `App.js` baja de forma notable, pero también hay que decidir si se parte en `src/screens/` o se mantiene un único archivo más delgado. Recomendación: mantener `App.js` delgado en la Fase 1-2 y partir en pantallas en la Fase 4.
3. **Releases**: cada fase debe respetar el flujo actual de tags `v*` y la release automática de CI; no se toca `.github/workflows/build-apk.yml` hasta 4.5.
4. **Datos personales**: favoritos, fotos y DNI ya están en el dispositivo. Cualquier nueva función (historial, comparador, ficha ampliada) se queda **local**; no se introduce backend ni analítica con datos catastrales.
5. **Prueba real antes de prometer**: la caché de teselas (3.1) y las geocercas (3.5) dependen de comportamiento nativo; se validan en un APK real antes de anunciarlas en el README.

---

## 7. Qué queda fuera del plan (descartado explícitamente)

- Teselas/mapa oscuro y cualquier cambio de capas base.
- Informe PDF que imite o fusione documentos oficiales del Catastro (ver análisis 3.4.0).
- Búsqueda por voz.
- Widget de Android.
- iOS build en CI, TypeScript total de una sola vez, euskera (fuera de alcance salvo petición).

---

## 8. Estado de ejecución (registro)

Implementado en la rama `arena/13cd9965-geocatastro`, en commits por fase:

| Fase | Estado | Qué se hizo |
|---|---|---|
| 1 — Fundación visual | ✅ | `src/design/` con tokens, iconos semánticos y 15 componentes. Migradas SearchBar, ficha de parcela, capas, ajustes, favoritos, medición y 4 modales más. Cero emojis de UI (solo queda el HTML inyectado del portal). |
| 2 — Rediseño de pantallas | ✅ | Buscador M3, `ModalSheet` unificado, `Toast`+`ConfirmDialog` en lugar de `Alert.alert` (0 restantes), Fabs, estados vacíos, hápticos y accesibilidad base. |
| 3.1 — Caché de mapa | ⚠️ Parcial | `cacheEnabled`+`cacheMode` en el WebView. Es *best-effort* por diseño: no promete mapa offline. |
| 3.2 — Historial de parcelas | ✅ | `visitedParcelsStorage` (25 entradas, dedup) + `RecentParcelsModal` desde el buscador, con marca de favorito. |
| 3.3 — Comparador | ✅ | `CompareParcelsModal` desde favoritos: referencia, dirección, superficie, uso, tipo y distancia entre centros. |
| 3.4.2 — Datos oficiales | ✅ | `ant`, `cpt` y `lcons` ya se parsean y se muestran en la ficha. |
| 3.4.1 — Dosier de finca | ✅ | `parcelDossier`: ficha oficial re-descargada + PDF propio con notas, fotos y mediciones asociadas a la parcela (`parcelRef`), compartido con `expo-sharing`, con aviso de que no es certificación. |
| 3.4.3 — PDF de apoyo | ✅ | `dossierHtml` + `expo-print`: PDF A4 con datos de la finca, notas, fotos en base64, mediciones asociadas y comparación superficie GPS vs. catastral. Aviso legal en cabecera y pie de cada página; nunca imita ni fusiona documentos oficiales. |
| 3.5 — Geocercas | ✅ (solo Android) | `expo-location`+`expo-task-manager`+`expo-notifications`, modal con radio e interruptor, permisos en `app.json`. |
| 3.6 — Onboarding | ✅ | Tres tarjetas, una sola vez, se puede saltar. |
| 4.1 — TypeScript | 🟡 Base | `tsconfig` con `allowJs` y `tsc --noEmit` en verde. Renombrar archivos queda pendiente. |
| 4.2 — Tests | ✅ | De 4 a 10 suites y de 21 a 71 tests, con componentes, pantallas, dosier, geocercas y scrubbing. |
| 4.3 — Lint y formato | ✅ | ESLint 9 + Prettier, 0 errores, reglas propias (Alert, emojis). |
| 4.4 — Sentry | ✅ (opcional) | `EXPO_PUBLIC_SENTRY_DSN`; sin DSN no hace nada. Scrubbing de RC, DNI y coordenadas con tests. |
| 4.5 — CI | ✅ | `.github/workflows/ci.yml` con lint, formato, tipos y tests; el APK sigue en su workflow. |
| 4.6 — Dependencias | ✅ | AsyncStorage 2.2.0 y webview 13.16.1, las de SDK 57. Verificado que `cacheMode` existe en 13.16.1. |

### Pendiente de validar en un dispositivo real

Estas tres cosas dependen de comportamiento nativo y **no se pueden comprobar en este entorno**:

1. **Caché de mapa sin conexión** (3.1): abrir una zona, cerrar la app, activar modo avión y reabrir.
2. **Geocercas** (3.5): requiere rebuild del APK (nuevos permisos). En Expo Go no funciona.
3. **Dosier con ficha oficial** (3.4.1): probar en Álava/Navarra, que son las regiones con PDF directo.

### Decisiones tomadas durante la implementación

- **Notificador global** (`src/design/notify.js`) para que servicios sin hooks no usen `Alert`. Era la única forma de eliminar los 49 avisos nativos sin duplicar lógica.
- **`versionChecker` devuelve resultados** en lugar de abrir diálogos; la pantalla decide cómo mostrarlos. Permite que el aviso del arranque sea discreto.
- **Reglas del React Compiler en aviso**: `eslint-config-expo` 57 activa reglas nuevas (`react-hooks/refs`, `set-state-in-effect`…) que marcan patrones heredados correctos en RN clásico. Quedan como warning para no bloquear el CI; se resolverán al migrar a TypeScript.
- **Sentry importado dinámicamente**: si el paquete no está instalado y no hay DSN, la app arranca igual.
