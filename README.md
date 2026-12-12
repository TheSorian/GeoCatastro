# 🗺️ GeoCatastro

[![GitHub Release](https://img.shields.io/github/v/release/TheSorian/GeoCatastro?color=0066cc&label=Última%20Versión)](https://github.com/TheSorian/GeoCatastro/releases)
[![React Native](https://img.shields.io/badge/React%20Native-Expo-000000?logo=react&logoColor=61DAFB)](https://expo.dev/)
[![Licencia](https://img.shields.io/badge/Licencia-MIT-green.svg)](LICENSE)

**GeoCatastro** es una aplicación móvil nativa para Android e iOS diseñada para consultar, localizar e inspeccionar parcelas, fincas e inmuebles de los **Catastros de España** directamente sobre un mapa interactivo.

---

## 🌟 Características Principales

* 🗺️ **Visor de Mapas Offline-Ready y Capas Oficiales:**
  - Mapas base: Callejero (OSM), Topográfico (IGN), Ortofoto PNOA (IGN), Satélite (Esri) y **PNOA Histórico** (2006–2020).
  - Capa catastral interactiva (Estatal, Navarra, Bizkaia, Álava y Gipuzkoa) con polígono resaltado de la parcela seleccionada.
  - Capas superpuestas: **SIGPAC (Recintos agrícolas MAPA)**, **Curvas de Nivel (IGN MDT)** y **Rotulación de calles (IGN)**.
  - **🧭 Orientación con Brújula y Punto Azul:** Seguimiento GPS en tiempo real con halo pulsante, cono direccional y botón rápido de centrado.
* 📏 **Herramientas de Medición, SIG y GPS:**
  - Cálculo en tiempo real de distancias, áreas y perímetros con etiquetas por tramo y **vértices arrastrables**.
  - Ajuste magnético inteligente (*Snapping*) a los vértices oficiales de las parcelas.
  - **🚶‍♂️ Modo Medir Caminando:** Graba el perímetro físico de una finca en tiempo real con precisión GPS en vivo y umbral configurable (`8m / 15m / 25m`).
  - **📤 Exportación e 📥 Importación Multi-formato:** KML, GeoJSON, GPX y **GML INSPIRE (`cp:CadastralParcel`)**.
* ⭐ **Gestor de Favoritos y Fincas Guardadas:**
  - Guarda y edita tus parcelas con nombre personalizado, notas privadas y **📸 fotos adjuntas persistentes** con visor a pantalla completa y pines opcionales sobre el mapa.
  - **🚗 Botón "Cómo llegar"** (Google Maps, Waze, Apple Maps) y **📤 Compartir Ficha** (coordenadas WGS84 + ETRS89 UTM).
  - **📦 Copia de Seguridad Unificada (JSON v2.0):** Exporta e importa fincas, fotos embebidas y mediciones en un único archivo.
* 🔎 **Buscador Multi-Criterio y Rústico:**
  - **🌾 Búsqueda Rústica Directa:** Localización por Provincia, Municipio (con caché y autocompletado), Polígono y Parcela.
  - Búsqueda por dirección, Referencia Catastral (14, 16 o 20 caracteres) o coordenadas GPS.
* 📄 **Acceso Directo a Fichas e Inmuebles:**
  - Listado filtrable de subparcelas y división horizontal.
  - **Álava y Navarra:** Generación y visualización directa de la **Cédula Parcelaria Oficial en PDF** del inmueble seleccionado, con acceso opcional al portal web con la fila resaltada.
  - **Bizkaia:** Autorrelleno inteligente directo por **Número Fijo (`NF`)** o **Bien Inmueble (`BI` 16 dígitos)** con resaltado persistente y descarga de PDF nativo.
  - **Gipuzkoa y Estatal:** Apertura directa de fincas/inmuebles con detección automática urbana/rústica.
* ⚙️ **Ajustes y Privacidad:**
  - Tema adaptable (**Sistema, Claro, Oscuro y Alto Contraste exterior**) y soporte de orientación vertical/horizontal.
  - Guardado cifrado del DNI/NIF mediante **Expo SecureStore**.
  - Actualizaciones automáticas (In-App) desde GitHub Releases y Expo Updates.

---

## 📱 Descarga e Instalación

Puedes descargar la última versión compilada y firmada para Android directamente desde la sección de lanzamientos:

👉 **[Descargar GeoCatastro APK (Releases)](https://github.com/TheSorian/GeoCatastro/releases)**

1. Descarga el archivo **`app-release.apk`** en tu móvil Android.
2. Ábrelo en tu teléfono e instálalo.
3. *(Si tenías una versión de prueba muy antigua, desinstálala primero por el cambio de firma).*

---

## 🛠️ Tecnologías Utilizadas

* **Framework:** React Native / Expo SDK 57
* **Mapas:** Leaflet.js (empaquetado localmente) + WMS/WMTS Catastro España, IGN, IDENA, GeoAraba, GeoBizkaia, b5m Gipuzkoa y SIGPAC
* **Parseador XML:** `fast-xml-parser` (modo estricto de preservación de ceros iniciales)
* **Persistencia y Seguridad:** `@react-native-async-storage/async-storage`, `expo-file-system`, `expo-secure-store`
* **CI/CD:** GitHub Actions + Gradle Android Release Signing

---

## 💻 Desarrollo Local

```bash
# Clonar el repositorio
git clone https://github.com/TheSorian/GeoCatastro.git

# Entrar en la carpeta
cd GeoCatastro

# Instalar dependencias
npm install

# Ejecutar tests unitarios
npm test

# Iniciar el servidor de desarrollo
npm start
```

---

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Consulta el archivo `LICENSE` para más detalles.
