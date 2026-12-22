import AsyncStorage from '@react-native-async-storage/async-storage';
import { SavedLocation, UserSettings, WeatherBundle } from '../types/weather';

const STORAGE_VERSION = 'v1';
const SETTINGS_KEY = `@stratus:${STORAGE_VERSION}:settings`;
const LOCATIONS_KEY = `@stratus:${STORAGE_VERSION}:locations`;
const ACTIVE_ID_KEY = `@stratus:${STORAGE_VERSION}:activeId`;
const CACHE_PREFIX = `@stratus:${STORAGE_VERSION}:wx:`;

export const DEFAULT_SETTINGS: UserSettings = {
  tempUnit: 'C',
  windUnit: 'kmh',
  pressureUnit: 'hPa',
  precipUnit: 'mm',
  distanceUnit: 'km',
  timeFormat: '24h',
  aqiStandard: 'us',
  performanceMode: 'auto',
};

export const CACHE_FRESH_TTL_MS = 10 * 60 * 1000; // 10 min fresh
export const CACHE_STALE_TTL_MS = 48 * 60 * 60 * 1000; // 48h offline fallback

export async function loadSettings(): Promise<UserSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage quota or unavailable; ignore gracefully
  }
}

export async function loadLocations(): Promise<SavedLocation[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveLocations(locations: SavedLocation[]): Promise<void> {
  try {
    await AsyncStorage.setItem(LOCATIONS_KEY, JSON.stringify(locations));
  } catch {
    // Ignore write failure
  }
}

export async function loadActiveLocationId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export async function saveActiveLocationId(id: string): Promise<void> {
  try {
    await AsyncStorage.setItem(ACTIVE_ID_KEY, id);
  } catch {
    // Ignore
  }
}

export async function loadCachedWeather(locationId: string): Promise<WeatherBundle | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + locationId);
    if (!raw) return null;
    const bundle = JSON.parse(raw) as WeatherBundle;
    if (!bundle?.current || !bundle.fetchedAt) return null;
    if (Date.now() - bundle.fetchedAt > CACHE_STALE_TTL_MS) return null;
    return bundle;
  } catch {
    return null;
  }
}

export async function saveCachedWeather(bundle: WeatherBundle): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_PREFIX + bundle.locationId, JSON.stringify(bundle));
  } catch {
    // Ignore quota issues
  }
}

export async function clearWeatherCache(): Promise<number> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const wxKeys = keys.filter((k) => k.startsWith(CACHE_PREFIX));
    if (wxKeys.length > 0) {
      await AsyncStorage.multiRemove(wxKeys);
    }
    return wxKeys.length;
  } catch {
    return 0;
  }
}
