import {
  AirQualityData,
  CitySummary,
  GeocodingResult,
  MarineData,
  NearbyGridPoint,
  RainViewerMaps,
  SavedLocation,
  WeatherBundle,
} from '../types/weather';
import { getNearbyOffsets } from '../utils/radar';

const FETCH_TIMEOUT_MS = 12000;

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}

export async function searchLocations(query: string, signal?: AbortSignal): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=12&language=en&format=json`;
  const data = await fetchJson<{ results?: GeocodingResult[] }>(url, signal);
  return data.results ?? [];
}

export async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<{ name: string; admin1?: string; country: string; countryCode?: string }> {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}&localityLanguage=en`;
    const data = await fetchJson<{
      city?: string;
      locality?: string;
      principalSubdivision?: string;
      countryName?: string;
      countryCode?: string;
    }>(url, signal);

    const name = data.city || data.locality || data.principalSubdivision || 'Current location';
    return {
      name,
      admin1: data.principalSubdivision || undefined,
      country: data.countryName || '',
      countryCode: data.countryCode || undefined,
    };
  } catch {
    return {
      name: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
      country: 'GPS coordinates',
    };
  }
}

interface RawForecastResponse {
  latitude: number;
  longitude: number;
  elevation: number;
  timezone: string;
  timezone_abbreviation: string;
  utc_offset_seconds: number;
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    precipitation: number;
    rain: number;
    showers: number;
    snowfall: number;
    weather_code: number;
    cloud_cover: number;
    pressure_msl: number;
    surface_pressure: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    wind_gusts_10m: number;
  };
  minutely_15?: {
    time: string[];
    precipitation: number[];
    rain: number[];
    weather_code: number[];
    temperature_2m: number[];
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    relative_humidity_2m: number[];
    dew_point_2m: number[];
    apparent_temperature: number[];
    precipitation_probability: number[];
    precipitation: number[];
    rain: number[];
    snowfall: number[];
    weather_code: number[];
    pressure_msl: number[];
    surface_pressure: number[];
    cloud_cover: number[];
    cloud_cover_low: number[];
    cloud_cover_mid: number[];
    cloud_cover_high: number[];
    visibility: number[];
    wind_speed_10m: number[];
    wind_direction_10m: number[];
    wind_gusts_10m: number[];
    uv_index: number[];
    is_day: number[];
    cape: number[];
    shortwave_radiation: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    apparent_temperature_max: number[];
    apparent_temperature_min: number[];
    sunrise: string[];
    sunset: string[];
    daylight_duration: number[];
    sunshine_duration: number[];
    uv_index_max: number[];
    precipitation_sum: number[];
    rain_sum: number[];
    showers_sum: number[];
    snowfall_sum: number[];
    precipitation_hours: number[];
    precipitation_probability_max: number[];
    wind_speed_10m_max: number[];
    wind_gusts_10m_max: number[];
    wind_direction_10m_dominant: number[];
    shortwave_radiation_sum: number[];
    et0_fao_evapotranspiration: number[];
  };
}

interface RawAirQualityResponse {
  current?: {
    time: string;
    us_aqi: number | null;
    european_aqi: number | null;
    pm2_5: number | null;
    pm10: number | null;
    carbon_monoxide: number | null;
    nitrogen_dioxide: number | null;
    sulphur_dioxide: number | null;
    ozone: number | null;
    dust: number | null;
    ammonia: number | null;
    uv_index: number | null;
    uv_index_clear_sky: number | null;
    alder_pollen?: number | null;
    birch_pollen?: number | null;
    grass_pollen?: number | null;
    mugwort_pollen?: number | null;
    olive_pollen?: number | null;
    ragweed_pollen?: number | null;
  };
  hourly?: {
    time: string[];
    us_aqi: (number | null)[];
    european_aqi: (number | null)[];
    pm2_5: (number | null)[];
    ozone: (number | null)[];
    uv_index: (number | null)[];
    uv_index_clear_sky: (number | null)[];
  };
}

interface RawMarineResponse {
  current?: {
    time: string;
    wave_height: number | null;
    wave_direction: number | null;
    wave_period: number | null;
    wind_wave_height: number | null;
    swell_wave_height: number | null;
    swell_wave_period: number | null;
    sea_surface_temperature?: number | null;
  };
}

export async function fetchWeatherBundle(
  location: SavedLocation,
  signal?: AbortSignal
): Promise<WeatherBundle> {
  const lat = location.latitude.toFixed(4);
  const lon = location.longitude.toFixed(4);

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&minutely_15=precipitation,rain,weather_code,temperature_2m` +
    `&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,rain,snowfall,weather_code,pressure_msl,surface_pressure,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day,cape,shortwave_radiation` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,daylight_duration,sunshine_duration,uv_index_max,precipitation_sum,rain_sum,showers_sum,snowfall_sum,precipitation_hours,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,shortwave_radiation_sum,et0_fao_evapotranspiration` +
    `&timezone=auto&past_days=1&forecast_days=14&forecast_minutely_15=24`;

  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&current=us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,dust,ammonia,uv_index,uv_index_clear_sky,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen` +
    `&hourly=us_aqi,european_aqi,pm2_5,ozone,uv_index,uv_index_clear_sky` +
    `&timezone=auto&forecast_days=2`;

  const marineUrl =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lon}` +
    `&current=wave_height,wave_direction,wave_period,wind_wave_height,swell_wave_height,swell_wave_period,sea_surface_temperature` +
    `&timezone=auto`;

  // Fetch all 3 APIs in parallel — zero request waterfall!
  const [forecastRes, aqRes, marineRes] = await Promise.allSettled([
    fetchJson<RawForecastResponse>(forecastUrl, signal),
    fetchJson<RawAirQualityResponse>(aqUrl, signal),
    fetchJson<RawMarineResponse>(marineUrl, signal),
  ]);

  if (forecastRes.status === 'rejected') {
    throw forecastRes.reason;
  }

  const raw = forecastRes.value;
  const curHourKey = raw.current.time.slice(0, 13);
  const allHourly = raw.hourly.time.map((time, i) => ({
    time,
    temperature: raw.hourly.temperature_2m[i] ?? 0,
    apparentTemperature: raw.hourly.apparent_temperature[i] ?? 0,
    humidity: raw.hourly.relative_humidity_2m[i] ?? 0,
    dewPoint: raw.hourly.dew_point_2m[i] ?? 0,
    precipProbability: raw.hourly.precipitation_probability[i] ?? 0,
    precipitation: raw.hourly.precipitation[i] ?? 0,
    rain: raw.hourly.rain[i] ?? 0,
    snowfall: raw.hourly.snowfall[i] ?? 0,
    weatherCode: raw.hourly.weather_code[i] ?? 0,
    pressureMsl: raw.hourly.pressure_msl[i] ?? 1013,
    surfacePressure: raw.hourly.surface_pressure[i] ?? 1013,
    cloudCover: raw.hourly.cloud_cover[i] ?? 0,
    cloudCoverLow: raw.hourly.cloud_cover_low[i] ?? 0,
    cloudCoverMid: raw.hourly.cloud_cover_mid[i] ?? 0,
    cloudCoverHigh: raw.hourly.cloud_cover_high[i] ?? 0,
    visibility: raw.hourly.visibility[i] ?? 10000,
    windSpeed: raw.hourly.wind_speed_10m[i] ?? 0,
    windDirection: raw.hourly.wind_direction_10m[i] ?? 0,
    windGusts: raw.hourly.wind_gusts_10m[i] ?? 0,
    uvIndex: raw.hourly.uv_index[i] ?? 0,
    isDay: (raw.hourly.is_day[i] ?? 1) === 1,
    cape: raw.hourly.cape[i] ?? 0,
    shortwaveRadiation: raw.hourly.shortwave_radiation[i] ?? 0,
  }));

  const currentIdx = Math.max(
    0,
    allHourly.findIndex((h) => h.time.slice(0, 13) === curHourKey)
  );
  const currentHour = allHourly[currentIdx];
  const yesterdayHour = currentIdx >= 24 ? allHourly[currentIdx - 24] : null;

  // Keep hourly window from current hour - 3h to +96h to keep memory lean on weak phones
  const hourly = allHourly.slice(Math.max(0, currentIdx - 3), Math.min(allHourly.length, currentIdx + 96));

  // Separate yesterday from today+future daily records (past_days=1 puts yesterday at index 0)
  const todayDate = raw.current.time.slice(0, 10);
  const todayDailyIdx = Math.max(
    0,
    raw.daily.time.findIndex((d) => d === todayDate)
  );
  const yesterdayIdx = todayDailyIdx > 0 ? todayDailyIdx - 1 : -1;

  const daily = raw.daily.time.slice(todayDailyIdx).map((date, offset) => {
    const i = todayDailyIdx + offset;
    return {
      date,
      weatherCode: raw.daily.weather_code[i] ?? 0,
      tempMax: raw.daily.temperature_2m_max[i] ?? 0,
      tempMin: raw.daily.temperature_2m_min[i] ?? 0,
      apparentTempMax: raw.daily.apparent_temperature_max[i] ?? 0,
      apparentTempMin: raw.daily.apparent_temperature_min[i] ?? 0,
      sunrise: raw.daily.sunrise[i] ?? '',
      sunset: raw.daily.sunset[i] ?? '',
      daylightDuration: raw.daily.daylight_duration[i] ?? 43200,
      sunshineDuration: raw.daily.sunshine_duration[i] ?? 0,
      uvIndexMax: raw.daily.uv_index_max[i] ?? 0,
      precipSum: raw.daily.precipitation_sum[i] ?? 0,
      rainSum: raw.daily.rain_sum[i] ?? 0,
      showersSum: raw.daily.showers_sum[i] ?? 0,
      snowfallSum: raw.daily.snowfall_sum[i] ?? 0,
      precipHours: raw.daily.precipitation_hours[i] ?? 0,
      precipProbMax: raw.daily.precipitation_probability_max[i] ?? 0,
      windSpeedMax: raw.daily.wind_speed_10m_max[i] ?? 0,
      windGustsMax: raw.daily.wind_gusts_10m_max[i] ?? 0,
      windDirectionDominant: raw.daily.wind_direction_10m_dominant[i] ?? 0,
      shortwaveRadiationSum: raw.daily.shortwave_radiation_sum[i] ?? 0,
      et0Evapotranspiration: raw.daily.et0_fao_evapotranspiration[i] ?? 0,
    };
  });

  const minutely = raw.minutely_15
    ? raw.minutely_15.time.map((time, i) => ({
        time,
        precipitation: raw.minutely_15!.precipitation[i] ?? 0,
        rain: raw.minutely_15!.rain[i] ?? 0,
        weatherCode: raw.minutely_15!.weather_code[i] ?? 0,
        temperature: raw.minutely_15!.temperature_2m[i] ?? raw.current.temperature_2m,
      }))
    : [];

  let airQuality: AirQualityData | null = null;
  if (aqRes.status === 'fulfilled' && aqRes.value.current) {
    const a = aqRes.value.current;
    const ah = aqRes.value.hourly;
    airQuality = {
      time: a.time,
      usAqi: a.us_aqi ?? null,
      europeanAqi: a.european_aqi ?? null,
      pm2_5: a.pm2_5 ?? null,
      pm10: a.pm10 ?? null,
      carbonMonoxide: a.carbon_monoxide ?? null,
      nitrogenDioxide: a.nitrogen_dioxide ?? null,
      sulphurDioxide: a.sulphur_dioxide ?? null,
      ozone: a.ozone ?? null,
      dust: a.dust ?? null,
      ammonia: a.ammonia ?? null,
      uvIndex: a.uv_index ?? null,
      uvIndexClearSky: a.uv_index_clear_sky ?? null,
      pollen: {
        alder: a.alder_pollen ?? null,
        birch: a.birch_pollen ?? null,
        grass: a.grass_pollen ?? null,
        mugwort: a.mugwort_pollen ?? null,
        olive: a.olive_pollen ?? null,
        ragweed: a.ragweed_pollen ?? null,
      },
      hourly: ah
        ? ah.time.map((time, i) => ({
            time,
            usAqi: ah.us_aqi[i] ?? null,
            europeanAqi: ah.european_aqi[i] ?? null,
            pm2_5: ah.pm2_5[i] ?? null,
            ozone: ah.ozone[i] ?? null,
            uvIndex: ah.uv_index[i] ?? null,
            uvIndexClearSky: ah.uv_index_clear_sky[i] ?? null,
          }))
        : [],
    };
  }

  let marine: MarineData | null = null;
  if (marineRes.status === 'fulfilled' && marineRes.value.current) {
    const m = marineRes.value.current;
    const hasValues =
      m.wave_height != null || m.swell_wave_height != null || m.sea_surface_temperature != null;
    marine = {
      available: hasValues,
      time: m.time,
      waveHeight: m.wave_height ?? null,
      waveDirection: m.wave_direction ?? null,
      wavePeriod: m.wave_period ?? null,
      windWaveHeight: m.wind_wave_height ?? null,
      swellWaveHeight: m.swell_wave_height ?? null,
      swellWavePeriod: m.swell_wave_period ?? null,
      seaSurfaceTemperature: m.sea_surface_temperature ?? null,
    };
  }

  return {
    locationId: location.id,
    fetchedAt: Date.now(),
    latitude: raw.latitude,
    longitude: raw.longitude,
    elevation: raw.elevation,
    timezone: raw.timezone,
    timezoneAbbreviation: raw.timezone_abbreviation,
    utcOffsetSeconds: raw.utc_offset_seconds,
    current: {
      time: raw.current.time,
      temperature: raw.current.temperature_2m,
      apparentTemperature: raw.current.apparent_temperature,
      relativeHumidity: raw.current.relative_humidity_2m,
      dewPoint: currentHour?.dewPoint ?? raw.current.temperature_2m - (100 - raw.current.relative_humidity_2m) / 5,
      precipitation: raw.current.precipitation,
      rain: raw.current.rain,
      showers: raw.current.showers,
      snowfall: raw.current.snowfall,
      weatherCode: raw.current.weather_code,
      cloudCover: raw.current.cloud_cover,
      pressureMsl: raw.current.pressure_msl,
      surfacePressure: raw.current.surface_pressure,
      windSpeed: raw.current.wind_speed_10m,
      windDirection: raw.current.wind_direction_10m,
      windGusts: raw.current.wind_gusts_10m,
      isDay: raw.current.is_day === 1,
      visibility: currentHour?.visibility ?? 10000,
      uvIndex: currentHour?.uvIndex ?? airQuality?.uvIndex ?? 0,
    },
    yesterdayTempMax: yesterdayIdx >= 0 ? raw.daily.temperature_2m_max[yesterdayIdx] ?? null : null,
    yesterdayTempMin: yesterdayIdx >= 0 ? raw.daily.temperature_2m_min[yesterdayIdx] ?? null : null,
    yesterdayCurrentTemp: yesterdayHour?.temperature ?? null,
    minutely,
    hourly,
    daily,
    airQuality,
    marine,
  };
}

/**
 * Single batched HTTP request for all saved cities — saves radio wakeups and battery on mobile!
 */
export async function fetchBatchCitySummaries(
  locations: SavedLocation[],
  signal?: AbortSignal
): Promise<CitySummary[]> {
  if (!locations.length) return [];
  const lats = locations.map((l) => l.latitude.toFixed(4)).join(',');
  const lons = locations.map((l) => l.longitude.toFixed(4)).join(',');
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}` +
    `&current=temperature_2m,weather_code,is_day,wind_speed_10m,relative_humidity_2m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=1`;

  interface BatchItem {
    timezone: string;
    utc_offset_seconds: number;
    current: {
      temperature_2m: number;
      weather_code: number;
      is_day: number;
      wind_speed_10m: number;
      relative_humidity_2m: number;
    };
    daily: {
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      precipitation_probability_max: number[];
    };
  }

  const raw = await fetchJson<BatchItem | BatchItem[]>(url, signal);
  const items = Array.isArray(raw) ? raw : [raw];
  const now = Date.now();

  return locations.map((loc, i) => {
    const item = items[i];
    if (!item) {
      return {
        locationId: loc.id,
        temperature: 0,
        weatherCode: 0,
        isDay: true,
        tempMax: 0,
        tempMin: 0,
        precipProb: 0,
        windSpeed: 0,
        humidity: 0,
        timezone: loc.timezone ?? 'UTC',
        utcOffsetSeconds: 0,
        fetchedAt: now,
      };
    }
    return {
      locationId: loc.id,
      temperature: item.current.temperature_2m,
      weatherCode: item.current.weather_code,
      isDay: item.current.is_day === 1,
      tempMax: item.daily.temperature_2m_max[0] ?? item.current.temperature_2m,
      tempMin: item.daily.temperature_2m_min[0] ?? item.current.temperature_2m,
      precipProb: item.daily.precipitation_probability_max[0] ?? 0,
      windSpeed: item.current.wind_speed_10m,
      humidity: item.current.relative_humidity_2m,
      timezone: item.timezone,
      utcOffsetSeconds: item.utc_offset_seconds,
      fetchedAt: now,
    };
  });
}

/**
 * Single batched 9-point regional grid fetch for lightweight wind/temp radar matrix.
 */
export async function fetchNearbyGrid(
  latitude: number,
  longitude: number,
  kmSpacing = 55,
  signal?: AbortSignal
): Promise<NearbyGridPoint[]> {
  const coords = getNearbyOffsets(latitude, longitude, kmSpacing);
  const lats = coords.map((p) => p.latitude).join(',');
  const lons = coords.map((p) => p.longitude).join(',');
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}` +
    `&current=temperature_2m,wind_speed_10m,wind_direction_10m,precipitation,weather_code,pressure_msl,cloud_cover,is_day` +
    `&timezone=auto&forecast_days=1`;

  interface GridItem {
    current: {
      temperature_2m: number;
      wind_speed_10m: number;
      wind_direction_10m: number;
      precipitation: number;
      weather_code: number;
      pressure_msl: number;
      cloud_cover: number;
      is_day: number;
    };
  }

  const raw = await fetchJson<GridItem[]>(url, signal);
  const arr = Array.isArray(raw) ? raw : [raw];
  return coords.map((c, i) => {
    const cur = arr[i]?.current;
    return {
      ...c,
      temperature: cur?.temperature_2m ?? 0,
      windSpeed: cur?.wind_speed_10m ?? 0,
      windDirection: cur?.wind_direction_10m ?? 0,
      precipitation: cur?.precipitation ?? 0,
      weatherCode: cur?.weather_code ?? 0,
      pressureMsl: cur?.pressure_msl ?? 1013,
      cloudCover: cur?.cloud_cover ?? 0,
      isDay: (cur?.is_day ?? 1) === 1,
    };
  });
}

export async function fetchRainViewerMaps(signal?: AbortSignal): Promise<RainViewerMaps> {
  interface RawRV {
    version: string;
    generated: number;
    host: string;
    radar?: {
      past?: Array<{ time: number; path: string }>;
      nowcast?: Array<{ time: number; path: string }>;
    };
    satellite?: {
      infrared?: Array<{ time: number; path: string }>;
    };
  }
  const raw = await fetchJson<RawRV>('https://api.rainviewer.com/public/weather-maps.json', signal);
  return {
    host: raw.host || 'https://tilecache.rainviewer.com',
    generated: raw.generated || Math.floor(Date.now() / 1000),
    radarPast: raw.radar?.past ?? [],
    radarNowcast: raw.radar?.nowcast ?? [],
    satelliteInfrared: raw.satellite?.infrared ?? [],
  };
}
