import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo } from 'react-native';
import { DEFAULT_LOCATION } from '../constants/cities';
import { resolveSkyMood } from '../constants/weatherCodes';
import { getCurrentGpsLocation } from '../services/locationService';
import {
  CACHE_FRESH_TTL_MS,
  DEFAULT_SETTINGS,
  clearWeatherCache,
  loadActiveLocationId,
  loadCachedWeather,
  loadLocations,
  loadSettings,
  saveActiveLocationId,
  saveCachedWeather,
  saveLocations,
  saveSettings,
} from '../services/storage';
import { fetchBatchCitySummaries, fetchWeatherBundle } from '../services/weatherApi';
import { SKY_PALETTES, ThemePalette } from '../theme/palettes';
import {
  CitySummary,
  SavedLocation,
  UserSettings,
  WeatherBundle,
} from '../types/weather';

interface SettingsContextValue {
  settings: UserSettings;
  isLiteMode: boolean;
  updateSettings: (partial: Partial<UserSettings>) => void;
  clearCache: () => Promise<number>;
}

interface LocationsContextValue {
  locations: SavedLocation[];
  activeLocation: SavedLocation;
  summaries: Record<string, CitySummary>;
  gpsLoading: boolean;
  gpsError: string | null;
  selectLocation: (id: string) => void;
  addLocation: (loc: Omit<SavedLocation, 'addedAt'>, select?: boolean) => void;
  removeLocation: (id: string) => void;
  moveLocation: (id: string, direction: 'up' | 'down') => void;
  locateCurrentGps: (autoSelect?: boolean) => Promise<boolean>;
  refreshSummaries: () => Promise<void>;
  dismissGpsError: () => void;
}

interface WeatherContextValue {
  bundle: WeatherBundle | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  isStale: boolean;
  refreshWeather: (force?: boolean) => Promise<void>;
  getCachedOrFetchBundle: (loc: SavedLocation) => Promise<WeatherBundle | null>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);
const LocationsContext = createContext<LocationsContextValue | null>(null);
const WeatherContext = createContext<WeatherContextValue | null>(null);
const ThemeContext = createContext<ThemePalette>(SKY_PALETTES['clear-night']);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [reduceMotion, setReduceMotion] = useState(false);

  const [locations, setLocations] = useState<SavedLocation[]>([DEFAULT_LOCATION]);
  const [activeId, setActiveId] = useState<string>(DEFAULT_LOCATION.id);
  const [summaries, setSummaries] = useState<Record<string, CitySummary>>({});
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [bundle, setBundle] = useState<WeatherBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // In-memory LRU-like Map cache for instant switching between locations
  const memCacheRef = useRef<Map<string, WeatherBundle>>(new Map());
  const abortRef = useRef<AbortController | null>(null);
  const inflightRef = useRef<Map<string, Promise<WeatherBundle>>>(new Map());

  const activeLocation = useMemo(
    () => locations.find((l) => l.id === activeId) ?? locations[0] ?? DEFAULT_LOCATION,
    [locations, activeId]
  );

  // Respect system Reduce Motion preference automatically in 'auto' mode
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => {
        if (mounted) setReduceMotion(val);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (val) => {
      if (mounted) setReduceMotion(val);
    });
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  const isLiteMode = useMemo(() => {
    if (settings.performanceMode === 'lite') return true;
    if (settings.performanceMode === 'full') return false;
    return reduceMotion;
  }, [settings.performanceMode, reduceMotion]);

  // Hydrate persisted state in parallel on startup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [loadedSettings, loadedLocs, savedActiveId] = await Promise.all([
        loadSettings(),
        loadLocations(),
        loadActiveLocationId(),
      ]);
      if (cancelled) return;
      setSettings(loadedSettings);
      const nextLocs = loadedLocs.length > 0 ? loadedLocs : [DEFAULT_LOCATION];
      setLocations(nextLocs);
      const nextActive =
        savedActiveId && nextLocs.some((l) => l.id === savedActiveId)
          ? savedActiveId
          : nextLocs[0].id;
      setActiveId(nextActive);

      // Load cached bundle immediately for instant first paint
      const cached = await loadCachedWeather(nextActive);
      if (!cancelled && cached) {
        memCacheRef.current.set(nextActive, cached);
        setBundle(cached);
        setLoading(false);
      }
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchForLocation = useCallback(async (loc: SavedLocation, signal?: AbortSignal) => {
    const existing = inflightRef.current.get(loc.id);
    if (existing) return existing;

    const promise = fetchWeatherBundle(loc, signal)
      .then((data) => {
        memCacheRef.current.set(loc.id, data);
        saveCachedWeather(data);
        inflightRef.current.delete(loc.id);
        return data;
      })
      .catch((err) => {
        inflightRef.current.delete(loc.id);
        throw err;
      });

    inflightRef.current.set(loc.id, promise);
    return promise;
  }, []);

  const loadActiveWeather = useCallback(
    async (loc: SavedLocation, force = false, isPull = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setError(null);
      if (isPull) {
        setRefreshing(true);
      }

      // Check memory cache first, then AsyncStorage cache
      let cached = memCacheRef.current.get(loc.id) ?? null;
      if (!cached) {
        cached = await loadCachedWeather(loc.id);
        if (cached && !controller.signal.aborted) {
          memCacheRef.current.set(loc.id, cached);
        }
      }

      if (cached && !controller.signal.aborted) {
        setBundle(cached);
        setLoading(false);
        const isFresh = Date.now() - cached.fetchedAt < CACHE_FRESH_TTL_MS;
        if (isFresh && !force) {
          setRefreshing(false);
          return;
        }
      } else if (!isPull) {
        // Clear stale data from a previously viewed city so headers and metrics always match
        setBundle((prev) => (prev?.locationId === loc.id ? prev : null));
        setLoading(true);
      }

      try {
        const fresh = await fetchForLocation(loc, controller.signal);
        if (!controller.signal.aborted) {
          setBundle(fresh);
          setError(null);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setError(
            cached
              ? 'Offline or slow connection — showing saved forecast.'
              : 'Could not load weather data. Check your internet connection and retry.'
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetchForLocation]
  );

  // Fetch active location weather whenever hydrated or activeLocation changes
  useEffect(() => {
    if (!hydrated) return;
    loadActiveWeather(activeLocation, false, false);
    return () => {
      abortRef.current?.abort();
    };
  }, [hydrated, activeLocation, loadActiveWeather]);

  const refreshSummaries = useCallback(async () => {
    if (locations.length === 0) return;
    try {
      const results = await fetchBatchCitySummaries(locations);
      const map: Record<string, CitySummary> = {};
      for (const s of results) map[s.locationId] = s;
      setSummaries(map);
    } catch {
      // Keep previous summaries silently
    }
  }, [locations]);

  // Update batch city summaries after hydration when list changes
  useEffect(() => {
    if (!hydrated) return;
    refreshSummaries();
  }, [hydrated, locations.length, refreshSummaries]);

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettings(next);
      return next;
    });
  }, []);

  const clearCache = useCallback(async () => {
    memCacheRef.current.clear();
    return clearWeatherCache();
  }, []);

  const selectLocation = useCallback((id: string) => {
    setActiveId(id);
    saveActiveLocationId(id);
  }, []);

  const addLocation = useCallback(
    (loc: Omit<SavedLocation, 'addedAt'>, select = true) => {
      setLocations((prev) => {
        const existsIdx = prev.findIndex(
          (l) =>
            l.id === loc.id ||
            (Math.abs(l.latitude - loc.latitude) < 0.02 &&
              Math.abs(l.longitude - loc.longitude) < 0.02 &&
              !loc.isCurrentGps)
        );
        if (existsIdx >= 0) {
          const existing = prev[existsIdx];
          if (select) {
            setActiveId(existing.id);
            saveActiveLocationId(existing.id);
          }
          return prev;
        }
        const entry: SavedLocation = { ...loc, addedAt: Date.now() };
        const next = loc.isCurrentGps ? [entry, ...prev] : [...prev, entry];
        saveLocations(next);
        if (select) {
          setActiveId(entry.id);
          saveActiveLocationId(entry.id);
        }
        return next;
      });
    },
    []
  );

  const removeLocation = useCallback((id: string) => {
    setLocations((prev) => {
      if (prev.length <= 1) return prev; // Keep at least one location
      const next = prev.filter((l) => l.id !== id);
      saveLocations(next);
      setActiveId((curr) => {
        if (curr === id) {
          const fallback = next[0].id;
          saveActiveLocationId(fallback);
          return fallback;
        }
        return curr;
      });
      return next;
    });
    memCacheRef.current.delete(id);
  }, []);

  const moveLocation = useCallback((id: string, direction: 'up' | 'down') => {
    setLocations((prev) => {
      const idx = prev.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = prev.slice();
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      saveLocations(next);
      return next;
    });
  }, []);

  const locateCurrentGps = useCallback(async (autoSelect = true): Promise<boolean> => {
    setGpsLoading(true);
    setGpsError(null);
    const res = await getCurrentGpsLocation();
    setGpsLoading(false);

    if (!res.location) {
      setGpsError(res.error ?? 'Could not determine your location.');
      return false;
    }

    const gpsLoc = res.location;
    setLocations((prev) => {
      const filtered = prev.filter((l) => !l.isCurrentGps && l.id !== 'gps-current');
      const next = [gpsLoc, ...filtered];
      saveLocations(next);
      return next;
    });
    if (autoSelect) {
      setActiveId(gpsLoc.id);
      saveActiveLocationId(gpsLoc.id);
    }
    return true;
  }, []);

  const dismissGpsError = useCallback(() => setGpsError(null), []);

  const refreshWeather = useCallback(
    async (force = true) => {
      await loadActiveWeather(activeLocation, force, true);
    },
    [activeLocation, loadActiveWeather]
  );

  const getCachedOrFetchBundle = useCallback(
    async (loc: SavedLocation): Promise<WeatherBundle | null> => {
      const mem = memCacheRef.current.get(loc.id);
      if (mem && Date.now() - mem.fetchedAt < CACHE_FRESH_TTL_MS) return mem;
      try {
        return await fetchForLocation(loc);
      } catch {
        return mem ?? (await loadCachedWeather(loc.id));
      }
    },
    [fetchForLocation]
  );

  const isStale = useMemo(() => {
    if (!bundle) return false;
    return Date.now() - bundle.fetchedAt > CACHE_FRESH_TTL_MS;
  }, [bundle]);

  const themePalette = useMemo(() => {
    if (!bundle) return SKY_PALETTES['clear-night'];
    const today = bundle.daily[0];
    const mood = resolveSkyMood(
      bundle.current.weatherCode,
      bundle.current.isDay,
      today?.sunrise,
      today?.sunset,
      bundle.current.time
    );
    return SKY_PALETTES[mood];
  }, [bundle]);

  const settingsValue = useMemo<SettingsContextValue>(
    () => ({ settings, isLiteMode, updateSettings, clearCache }),
    [settings, isLiteMode, updateSettings, clearCache]
  );

  const locationsValue = useMemo<LocationsContextValue>(
    () => ({
      locations,
      activeLocation,
      summaries,
      gpsLoading,
      gpsError,
      selectLocation,
      addLocation,
      removeLocation,
      moveLocation,
      locateCurrentGps,
      refreshSummaries,
      dismissGpsError,
    }),
    [
      locations,
      activeLocation,
      summaries,
      gpsLoading,
      gpsError,
      selectLocation,
      addLocation,
      removeLocation,
      moveLocation,
      locateCurrentGps,
      refreshSummaries,
      dismissGpsError,
    ]
  );

  const weatherValue = useMemo<WeatherContextValue>(
    () => ({
      bundle,
      loading,
      refreshing,
      error,
      isStale,
      refreshWeather,
      getCachedOrFetchBundle,
    }),
    [bundle, loading, refreshing, error, isStale, refreshWeather, getCachedOrFetchBundle]
  );

  return (
    <SettingsContext.Provider value={settingsValue}>
      <LocationsContext.Provider value={locationsValue}>
        <WeatherContext.Provider value={weatherValue}>
          <ThemeContext.Provider value={themePalette}>{children}</ThemeContext.Provider>
        </WeatherContext.Provider>
      </LocationsContext.Provider>
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside AppProvider');
  return ctx;
}

export function useLocations() {
  const ctx = useContext(LocationsContext);
  if (!ctx) throw new Error('useLocations must be used inside AppProvider');
  return ctx;
}

export function useWeather() {
  const ctx = useContext(WeatherContext);
  if (!ctx) throw new Error('useWeather must be used inside AppProvider');
  return ctx;
}

export function useTheme() {
  return useContext(ThemeContext);
}
