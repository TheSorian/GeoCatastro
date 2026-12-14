# 🗺️ GeoCatastro

[![GitHub Release](https://img.shields.io/github/v/release/TheSorian/GeoCatastro?color=0066cc&label=Última%20Versión)](https://github.com/TheSorian/GeoCatastro/releases)
[![React Native](https://img.shields.io/badge/React%20Native-Expo-000000?logo=react&logoColor=61DAFB)](https://expo.dev/)
[![Licencia](https://img.shields.io/badge/Licencia-MIT-green.svg)](LICENSE)

**GeoCatastro** es una aplicación móvil nativa para Android e iOS diseñada para consultar, localizar e inspeccionar parcelas, fincas e inmuebles de los **Catastros de España** directamente sobre un mapa interactivo.

---

## 🌟 Características Principales

- 🗺️ **Visor de Mapas Offline-Ready y Capas Oficiales:**
  - Mapas base: Callejero (OSM), Topográfico (IGN), Ortofoto PNOA (IGN), Satélite (Esri) y **PNOA Histórico** (2006–2020).
  - Capa catastral interactiva (Estatal, Navarra, Bizkaia, Álava y Gipuzkoa) con polígono resaltado de la parcela seleccionada.
  - Capas superpuestas: **SIGPAC (Recintos agrícolas MAPA)**, **Curvas de Nivel (IGN MDT)** y **Rotulación de calles (IGN)**.
  - **🧭 Orientación con Brújula y Punto Azul:** Seguimiento GPS en tiempo real con halo pulsante, cono direccional y botón rápido de centrado.
- 📏 **Herramientas de Medición, SIG y GPS:**
  - Cálculo en tiempo real de distancias, áreas y perímetros con etiquetas por tramo y **vértices arrastrables**.
  - Ajuste magnético inteligente (_Snapping_) a los vértices oficiales de las parcelas.
  - **🚶‍♂️ Modo Medir Caminando:** Graba el perímetro físico de una finca en tiempo real con precisión GPS en vivo y umbral configurable (`8m / 15m / 25m`).
  - **📤 Exportación e 📥 Importación Multi-formato:** KML, GeoJSON, GPX y **GML INSPIRE (`cp:CadastralParcel`)**.
- ⭐ **Gestor de Favoritos y Fincas Guardadas:**
  - Guarda y edita tus parcelas con nombre personalizado, notas privadas y **📸 fotos adjuntas persistentes** con visor a pantalla completa y pines opcionales sobre el mapa.
  - **🚗 Botón "Cómo llegar"** (Google Maps, Waze, Apple Maps) y **📤 Compartir Ficha** (coordenadas WGS84 + ETRS89 UTM).
  - **📦 Copia de Seguridad Unificada (JSON v2.0):** Exporta e importa fincas, fotos embebidas y mediciones en un único archivo.
- 🔎 **Buscador Multi-Criterio y Rústico:**
  - **🌾 Búsqueda Rústica Directa:** Localización por Provincia, Municipio (con caché y autocompletado), Polígono y Parcela.
  - Búsqueda por dirección, Referencia Catastral (14, 16 o 20 caracteres) o coordenadas GPS.
- 📄 **Acceso Directo a Fichas e Inmuebles:**
  - Listado filtrable de subparcelas y división horizontal.
  - **Álava y Navarra:** Generación y visualización directa de la **Cédula Parcelaria Oficial en PDF** del inmueble seleccionado, con acceso opcional al portal web con la fila resaltada.
  - **Bizkaia:** Autorrelleno inteligente directo por **Número Fijo (`NF`)** o **Bien Inmueble (`BI` 16 dígitos)** con resaltado persistente y descarga de PDF nativo.
  - **Gipuzkoa y Estatal:** Apertura directa de fincas/inmuebles con detección automática urbana/rústica.
- 📚 **Dosier de finca e Historial:**
  - **📁 Dosier de finca:** genera un **PDF de apoyo** con los datos de la finca, tus notas, fotos y las **mediciones guardadas asociadas a esa parcela** (al medir desde una ficha, la medición queda vinculada a ella). Si la región ofrece ficha oficial en PDF (Álava, Navarra, Bizkaia), se re-descarga y se comparte aparte, sin modificar. Incluye aviso visible de que _no es una certificación catastral_.
  - **🕘 Parcelas recientes:** historial local de las últimas fincas abiertas, con marca de favorito y borrado individual.
  - **⚖️ Comparador:** dos fincas favoritas lado a lado con superficie, uso, tipo y distancia entre sus centros.
  - **🔔 Alertas de finca (Android):** aviso local al llegar o salir de una parcela guardada, con radio configurable.
- ⚙️ **Ajustes y Privacidad:**
  - Tema adaptable (**Sistema, Claro, Oscuro y Alto Contraste exterior**) y soporte de orientación vertical/horizontal.
  - Guardado cifrado del DNI/NIF mediante **Expo SecureStore**.
  - Actualizaciones automáticas (In-App) desde GitHub Releases y Expo Updates.
  - Sin backend ni analítica con datos catastrales: todo se queda en el dispositivo.

---

## 📱 Descarga e Instalación

Puedes descargar la última versión compilada y firmada para Android directamente desde la sección de lanzamientos:

👉 **[Descargar GeoCatastro APK (Releases)](https://github.com/TheSorian/GeoCatastro/releases)**

1. Descarga el archivo **`app-release.apk`** en tu móvil Android.
2. Ábrelo en tu teléfono e instálalo.
3. _(Si tenías una versión de prueba muy antigua, desinstálala primero por el cambio de firma)._

---

## 🛠️ Tecnologías Utilizadas

- **Framework:** React Native / Expo SDK 57
- **Mapas:** Leaflet.js (empaquetado localmente) + WMS/WMTS Catastro España, IGN, IDENA, GeoAraba, GeoBizkaia, b5m Gipuzkoa y SIGPAC
- **Parseador XML:** `fast-xml-parser` (modo estricto de preservación de ceros iniciales)
- **Persistencia y Seguridad:** `@react-native-async-storage/async-storage`, `expo-file-system`, `expo-secure-store`
- **Sistema de diseño propio:** `src/design/` con tokens, iconografía semántica y componentes (`Button`, `ModalSheet`, `Toast`, `ConfirmDialog`, `Fab`…)
- **Geolocalización:** `expo-location` + `expo-task-manager` para las alertas por geocerca
- **Calidad:** ESLint + Prettier + TypeScript (`allowJs`) + Jest y React Native Testing Library
- **Observabilidad:** Sentry opcional vía `EXPO_PUBLIC_SENTRY_DSN`, con scrubbing de referencias catastrales, DNI y coordenadas
- **CI/CD:** GitHub Actions (lint + tipos + tests + build APK firmado)

---

## 💻 Desarrollo Local

```bash
# Clonar el repositorio
git clone https://github.com/TheSorian/GeoCatastro.git

# Entrar en la carpeta
cd GeoCatastro

# Instalar dependencias
npm install

# Ejecutar tests (servicios + componentes)
npm test

# Lint y formato
npm run lint
npm run format:check

# Comprobación de tipos
npm run typecheck

# Iniciar el servidor de desarrollo
npm start
```

> **Nota:** las alertas por geocerca solo funcionan en Android y necesitan un
> build nativo (`npx expo prebuild` + APK o development build), no Expo Go.
> Para activar Sentry, define `EXPO_PUBLIC_SENTRY_DSN` en el entorno de build.
> Sin esa variable la app funciona igual.

---

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Consulta el archivo `LICENSE` para más detalles.
