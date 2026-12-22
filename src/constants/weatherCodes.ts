import { SkyMood, WeatherIconKey } from '../types/weather';

export interface WeatherCodeInfo {
  label: string;
  shortLabel: string;
  dayIcon: WeatherIconKey;
  nightIcon: WeatherIconKey;
  dayMood: SkyMood;
  nightMood: SkyMood;
}

const DEFAULT_INFO: WeatherCodeInfo = {
  label: 'Variable clouds',
  shortLabel: 'Cloudy',
  dayIcon: 'cloud',
  nightIcon: 'cloud',
  dayMood: 'overcast',
  nightMood: 'clear-night',
};

export const WMO_CODES: Record<number, WeatherCodeInfo> = {
  0: { label: 'Clear sky', shortLabel: 'Clear', dayIcon: 'sun', nightIcon: 'moon', dayMood: 'clear-day', nightMood: 'clear-night' },
  1: { label: 'Mainly clear', shortLabel: 'Mostly clear', dayIcon: 'partly-day', nightIcon: 'partly-night', dayMood: 'clear-day', nightMood: 'clear-night' },
  2: { label: 'Partly cloudy', shortLabel: 'Partly cloudy', dayIcon: 'partly-day', nightIcon: 'partly-night', dayMood: 'clear-day', nightMood: 'clear-night' },
  3: { label: 'Overcast', shortLabel: 'Overcast', dayIcon: 'cloud', nightIcon: 'cloud', dayMood: 'overcast', nightMood: 'overcast' },
  45: { label: 'Fog', shortLabel: 'Fog', dayIcon: 'fog', nightIcon: 'fog', dayMood: 'fog', nightMood: 'fog' },
  48: { label: 'Rime fog', shortLabel: 'Rime fog', dayIcon: 'fog', nightIcon: 'fog', dayMood: 'fog', nightMood: 'fog' },
  51: { label: 'Light drizzle', shortLabel: 'Drizzle', dayIcon: 'drizzle', nightIcon: 'drizzle', dayMood: 'rain', nightMood: 'rain' },
  53: { label: 'Moderate drizzle', shortLabel: 'Drizzle', dayIcon: 'drizzle', nightIcon: 'drizzle', dayMood: 'rain', nightMood: 'rain' },
  55: { label: 'Dense drizzle', shortLabel: 'Heavy drizzle', dayIcon: 'rain', nightIcon: 'rain', dayMood: 'rain', nightMood: 'rain' },
  56: { label: 'Freezing drizzle', shortLabel: 'Ice drizzle', dayIcon: 'sleet', nightIcon: 'sleet', dayMood: 'snow', nightMood: 'snow' },
  57: { label: 'Dense freezing drizzle', shortLabel: 'Ice drizzle', dayIcon: 'sleet', nightIcon: 'sleet', dayMood: 'snow', nightMood: 'snow' },
  61: { label: 'Slight rain', shortLabel: 'Light rain', dayIcon: 'drizzle', nightIcon: 'drizzle', dayMood: 'rain', nightMood: 'rain' },
  63: { label: 'Moderate rain', shortLabel: 'Rain', dayIcon: 'rain', nightIcon: 'rain', dayMood: 'rain', nightMood: 'rain' },
  65: { label: 'Heavy rain', shortLabel: 'Heavy rain', dayIcon: 'heavy-rain', nightIcon: 'heavy-rain', dayMood: 'rain', nightMood: 'rain' },
  66: { label: 'Light freezing rain', shortLabel: 'Freezing rain', dayIcon: 'sleet', nightIcon: 'sleet', dayMood: 'snow', nightMood: 'snow' },
  67: { label: 'Heavy freezing rain', shortLabel: 'Freezing rain', dayIcon: 'sleet', nightIcon: 'sleet', dayMood: 'snow', nightMood: 'snow' },
  71: { label: 'Slight snow', shortLabel: 'Light snow', dayIcon: 'snow', nightIcon: 'snow', dayMood: 'snow', nightMood: 'snow' },
  73: { label: 'Moderate snow', shortLabel: 'Snow', dayIcon: 'snow', nightIcon: 'snow', dayMood: 'snow', nightMood: 'snow' },
  75: { label: 'Heavy snow', shortLabel: 'Heavy snow', dayIcon: 'snow', nightIcon: 'snow', dayMood: 'snow', nightMood: 'snow' },
  77: { label: 'Snow grains', shortLabel: 'Snow grains', dayIcon: 'snow', nightIcon: 'snow', dayMood: 'snow', nightMood: 'snow' },
  80: { label: 'Slight rain showers', shortLabel: 'Showers', dayIcon: 'drizzle', nightIcon: 'drizzle', dayMood: 'rain', nightMood: 'rain' },
  81: { label: 'Moderate rain showers', shortLabel: 'Showers', dayIcon: 'rain', nightIcon: 'rain', dayMood: 'rain', nightMood: 'rain' },
  82: { label: 'Violent rain showers', shortLabel: 'Downpour', dayIcon: 'heavy-rain', nightIcon: 'heavy-rain', dayMood: 'storm', nightMood: 'storm' },
  85: { label: 'Slight snow showers', shortLabel: 'Snow showers', dayIcon: 'snow', nightIcon: 'snow', dayMood: 'snow', nightMood: 'snow' },
  86: { label: 'Heavy snow showers', shortLabel: 'Heavy snow', dayIcon: 'snow', nightIcon: 'snow', dayMood: 'snow', nightMood: 'snow' },
  95: { label: 'Thunderstorm', shortLabel: 'Storm', dayIcon: 'storm', nightIcon: 'storm', dayMood: 'storm', nightMood: 'storm' },
  96: { label: 'Thunderstorm with hail', shortLabel: 'Hail storm', dayIcon: 'storm', nightIcon: 'storm', dayMood: 'storm', nightMood: 'storm' },
  99: { label: 'Severe thunderstorm', shortLabel: 'Severe storm', dayIcon: 'storm', nightIcon: 'storm', dayMood: 'storm', nightMood: 'storm' },
};

export function getWeatherInfo(code: number): WeatherCodeInfo {
  return WMO_CODES[code] ?? DEFAULT_INFO;
}

export function getWeatherIcon(code: number, isDay: boolean): WeatherIconKey {
  const info = getWeatherInfo(code);
  return isDay ? info.dayIcon : info.nightIcon;
}

export function resolveSkyMood(
  code: number,
  isDay: boolean,
  sunriseIso?: string,
  sunsetIso?: string,
  currentIso?: string
): SkyMood {
  const info = getWeatherInfo(code);
  const base = isDay ? info.dayMood : info.nightMood;

  // Apply golden hour / dusk palette within ~50 min of sunrise or sunset on calm skies
  if ((base === 'clear-day' || base === 'clear-night') && sunriseIso && sunsetIso && currentIso) {
    const nowMin = extractMinutesOfDay(currentIso);
    const riseMin = extractMinutesOfDay(sunriseIso);
    const setMin = extractMinutesOfDay(sunsetIso);
    if (Math.abs(nowMin - riseMin) <= 45 || Math.abs(nowMin - setMin) <= 50) {
      return 'dusk';
    }
  }
  return base;
}

function extractMinutesOfDay(iso: string): number {
  const tIndex = iso.indexOf('T');
  if (tIndex === -1) return 720;
  const hh = parseInt(iso.slice(tIndex + 1, tIndex + 3), 10) || 0;
  const mm = parseInt(iso.slice(tIndex + 4, tIndex + 6), 10) || 0;
  return hh * 60 + mm;
}
