# Stratus Weather

A detailed, cross-platform mobile weather app built with **React Native**, **Expo (SDK 58)**, and **TypeScript**.  
Designed from the ground up to stay **fast, smooth, and battery-friendly even on low-CPU budget phones** while packing deep meteorological data — with **no API keys required**.

---

## Features at a Glance

| Tab | What it does |
| --- | --- |
| **Today** | Dynamic sky-mood theme (clear day, dusk/golden hour, overcast, rain, storm, snow, fog, clear night), live temp, feels like, high/low, delta vs yesterday, auto-generated weather advisories, next 2-hour 15-min precipitation bar strip, hourly forecast with 7 metric switchers (`Temp`, `Rain`, `Wind`, `UV`, `Humid`, `Press`, `Cloud`), interactive condition tiles with deep-dive sheets, solar arc & golden hour, moon phase, and 7-day preview. |
| **Forecast** | **14-day outlook** with proportional temperature range bars and expandable day accordions (precipitation breakdown, wind/gusts, UV, solar energy, ET₀, daylight/sunshine, and 24h temperature curve), **72-hour list** (`48h` in Lite mode), and a **Charts deck** (Temperature vs Feels Like, Precipitation Probability, Wind vs Gusts, Barometric Pressure Trend, Cloud Layers `Low/Mid/High`, and CAPE Storm Instability). |
| **Radar & Wind** | Zero-SDK lightweight Web Mercator tile radar displaying **RainViewer live precipitation radar** and **infrared satellite** layers over **OpenStreetMap** tiles with play/pause timeline scrubbing and zoom (`z4`–`z8`). Includes a **9-point surrounding conditions grid** (`±35 / 55 / 110 km` in 1 batched API call) and storm/cloud-base (LCL) flight ceiling metrics. |
| **Air & Sky** | Switchable **US AQI (EPA)** and **European AQI** hero with 24h trend bars, 8 pollutants with WHO guideline progress bars (`PM2.5`, `PM10`, `O₃`, `NO₂`, `SO₂`, `CO`, `Dust`, `NH₃`), UV vs clear-sky curve, regional pollen counts, coastal/marine data (wave height/period/direction, swell, sea surface temp when available), and atmospheric physics (wet-bulb temperature, VPD, absolute humidity, LCL cloud base, moist air density). |
| **Cities & Settings** | **Current GPS location** tracking (`Balanced` accuracy), debounced **global location search**, reorderable saved cities refreshed in **one single batched request**, **side-by-side 2-city weather comparison**, full unit customization (`°C/°F`, `km/h|mph|m/s|kt`, `hPa|inHg|mmHg`, `mm|in`, `km|mi`, `24h|12h`, `US|EU AQI`), **Performance Mode (`Auto / Full / Lite`)**, and offline cache management. |

---

## Built for Low-CPU Phones

Stratus deliberately avoids heavy mobile dependencies that drain battery or stutter on entry-level hardware:

- **Zero heavy blurs or particle loops**: No `expo-blur`, no Lottie, no 60fps rain particle engines.
- **Zero Map SDK bloat**: Radar uses a tiny 3×3 (`1×1` in Lite Mode) `<Image>` Web Mercator tile grid instead of Mapbox or Google Maps SDKs.
- **Custom low-node SVG icons & charts**: Memoized `react-native-svg` components with 0.5px rounded coordinates and no per-frame animations.
- **Built-in Lite (Low-CPU) Mode**: Automatically follows the device's Reduce Motion setting in `Auto` mode, or can be forced on in **Cities & settings** to switch radar to 1×1 tile, hide secondary sparklines, trim forecast lists, and slow radar playback.
- **Offline-first caching & minimal wakeups**:
  - Split React Contexts prevent unrelated re-renders.
  - `FlatList` uses `getItemLayout`, `windowSize={3}`, and `removeClippedSubviews`.
  - Parallel `Promise.allSettled` API calls + `AbortController` cancellation + in-memory & `AsyncStorage` caching (10-min fresh / 48-hour offline fallback).
  - Saved city summaries and the 9-point radar grid each use **a single batched HTTP request**.
  - Secondary tabs are lazily mounted only when visited, and radar playback stops when switching tabs.

---

## Free Live Data Sources (No API Keys)

- **Forecast, Minutely Rain, Marine & Geocoding**: [Open-Meteo](https://open-meteo.com/)
- **Air Quality & UV Clear-Sky**: [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api)
- **Live Radar & IR Satellite Tiles**: [RainViewer API](https://www.rainviewer.com/api.html)
- **Map Basemap Tiles**: [OpenStreetMap](https://www.openstreetmap.org/)
- **Reverse Geocoding (GPS city name)**: [BigDataCloud Client API](https://www.bigdatacloud.com/)

---

## Project Structure

```text
App.tsx                         # SafeAreaProvider, ErrorBoundary, lazy tab host & bottom bar
app.json                        # Expo config, permissions, Android package & iOS bundle ID
eas.json                        # Optional EAS Build profiles (preview APK / prod AAB)
.github/workflows/
  build-android-apk.yml         # Automated GitHub Actions workflow to build & release .apk
src/
  types/weather.ts              # Shared TypeScript models
  constants/
    weatherCodes.ts             # WMO codes -> labels, icons, sky moods
    cities.ts                   # Default location & quick-jump cities
  utils/
    units.ts                    # Unit conversions & locale-safe formatting
    physics.ts                  # Wet-bulb, VPD, LCL cloud base, air density, Beaufort, moon phase, advisories
    radar.ts                    # Web Mercator tile math & 9-point regional offset grid
  services/
    weatherApi.ts               # Open-Meteo, RainViewer, geocoding & batched fetchers
    storage.ts                  # Versioned AsyncStorage cache & settings persistence
    locationService.ts          # Cross-platform GPS helper (Balanced accuracy)
  theme/palettes.ts             # Atmospheric sky palettes & semantic data colors
  context/AppContext.tsx        # Split contexts: Settings, Locations, Weather, Theme
  components/
    Icons.tsx                   # Minimalist SVG icons & weather condition glyphs
    Charts.tsx                  # Lightweight SVG charts, compass, sun arc & moon glyph
    Primitives.tsx              # Cards, headers, segmented tabs, bottom sheet, data rows
    LocationSearchModal.tsx     # Debounced global city search & GPS button
    MetricDetailSheet.tsx       # Deep-dive modal sheets for every atmospheric metric
  screens/
    TodayScreen.tsx
    ForecastScreen.tsx
    RadarScreen.tsx
    AirSkyScreen.tsx
    CitiesScreen.tsx
```

---

## Running Locally

### Prerequisites
- Node.js 20+ (tested on Node 22 & 24)
- [Expo Go](https://expo.dev/go) on your phone (or an Android/iOS emulator)

### Commands
```bash
npm install
npx expo start          # Scan the QR code with Expo Go
npx expo start --web    # Run in browser
npx expo start --android
npx tsc --noEmit        # Typecheck
```

---

## Getting the Android `.apk`

### Option 1: GitHub Actions (Automatic & Free — Recommended)
This repo includes `.github/workflows/build-android-apk.yml`:
1. Push to `main`, or go to **Actions → Build Android APK → Run workflow** (choose `release` or `debug`).
2. When the build finishes (~5–8 minutes), download the `StratusWeather-v1.0.0.apk` artifact from the run summary.
3. Pushing a version tag like `v1.0.0` automatically publishes a **GitHub Release** with the `.apk` attached.

> **Installing on Android:** Transfer the `.apk` to your phone, open it, and allow *"Install unknown apps"* for your browser/file manager if prompted.

### Option 2: EAS Cloud Build
```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

---

## License

MIT — see [LICENSE](LICENSE).
