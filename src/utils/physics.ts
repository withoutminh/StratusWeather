import {
  AqiStandard,
  MinutelyPoint,
  WeatherAdvisory,
  WeatherBundle,
} from '../types/weather';

const COMPASS_16 = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
];

export function degreesToCompass(deg: number): string {
  const idx = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return COMPASS_16[idx];
}

export interface BeaufortInfo {
  force: number;
  label: string;
  description: string;
}

export function getBeaufortScale(windKmh: number): BeaufortInfo {
  if (windKmh < 1) return { force: 0, label: 'Calm', description: 'Smoke rises vertically' };
  if (windKmh < 6) return { force: 1, label: 'Light air', description: 'Wind direction shown by smoke' };
  if (windKmh < 12) return { force: 2, label: 'Light breeze', description: 'Leaves rustle softly' };
  if (windKmh < 20) return { force: 3, label: 'Gentle breeze', description: 'Leaves and twigs in motion' };
  if (windKmh < 29) return { force: 4, label: 'Moderate breeze', description: 'Small branches move' };
  if (windKmh < 39) return { force: 5, label: 'Fresh breeze', description: 'Small trees sway' };
  if (windKmh < 50) return { force: 6, label: 'Strong breeze', description: 'Umbrellas hard to hold' };
  if (windKmh < 62) return { force: 7, label: 'Near gale', description: 'Resistance walking into wind' };
  if (windKmh < 75) return { force: 8, label: 'Gale', description: 'Twigs break off trees' };
  if (windKmh < 89) return { force: 9, label: 'Severe gale', description: 'Slight structural damage' };
  if (windKmh < 103) return { force: 10, label: 'Storm', description: 'Trees uprooted possible' };
  if (windKmh < 118) return { force: 11, label: 'Violent storm', description: 'Widespread damage risk' };
  return { force: 12, label: 'Hurricane force', description: 'Extreme destructive winds' };
}

/** Stull (2011) wet-bulb temperature approximation in °C */
export function calcWetBulbC(tempC: number, rh: number): number {
  const r = Math.max(5, Math.min(99, rh));
  return (
    tempC * Math.atan(0.151977 * Math.sqrt(r + 8.313659)) +
    Math.atan(tempC + r) -
    Math.atan(r - 1.676331) +
    0.00391838 * Math.pow(r, 1.5) * Math.atan(0.023101 * r) -
    4.686035
  );
}

/** Saturation vapor pressure (kPa) via Tetens equation */
function saturationVaporPressureKpa(tempC: number): number {
  return 0.61078 * Math.exp((17.27 * tempC) / (tempC + 237.3));
}

/** Vapor Pressure Deficit (kPa) */
export function calcVpdKpa(tempC: number, rh: number): number {
  const svp = saturationVaporPressureKpa(tempC);
  const avp = svp * (Math.max(0, Math.min(100, rh)) / 100);
  return Math.max(0, svp - avp);
}

/** Absolute humidity (g/m³) */
export function calcAbsoluteHumidity(tempC: number, rh: number): number {
  const svp = saturationVaporPressureKpa(tempC) * 10; // hPa
  return (svp * (rh / 100) * 2.1674) / (273.15 + tempC) * 100;
}

/** Lifting condensation level (estimated cloud base height in meters) */
export function calcCloudBaseMeters(tempC: number, dewPointC: number): number {
  return Math.max(0, Math.round(125 * (tempC - dewPointC)));
}

/** Moist air density (kg/m³) */
export function calcAirDensity(tempC: number, pressureHpa: number, rh: number): number {
  const tk = tempC + 273.15;
  const pv = saturationVaporPressureKpa(tempC) * 1000 * (rh / 100); // Pa
  const pd = pressureHpa * 100 - pv; // Pa
  return pd / (287.05 * tk) + pv / (461.495 * tk);
}

export function getHumidityComfort(dewPointC: number): { label: string; detail: string; color: string } {
  if (dewPointC < 10) return { label: 'Dry & crisp', detail: 'Very comfortable, low moisture', color: '#5CC8B8' };
  if (dewPointC < 16) return { label: 'Comfortable', detail: 'Pleasant air for outdoor activity', color: '#5EC28A' };
  if (dewPointC < 19) return { label: 'Slightly humid', detail: 'Noticeable moisture when active', color: '#F2C14E' };
  if (dewPointC < 22) return { label: 'Humid', detail: 'Sticky air; sweat evaporates slower', color: '#F09A57' };
  if (dewPointC < 25) return { label: 'Muggy', detail: 'Uncomfortable heat stress risk', color: '#E86B6B' };
  return { label: 'Oppressive', detail: 'High tropical moisture load', color: '#DC4C64' };
}

export function getUvInfo(uv: number): { label: string; advice: string; color: string } {
  if (uv < 3) return { label: 'Low', advice: 'Minimal protection needed outdoors.', color: '#5EC28A' };
  if (uv < 6) return { label: 'Moderate', advice: 'Wear sunglasses and SPF 30+ at midday.', color: '#F2C14E' };
  if (uv < 8) return { label: 'High', advice: 'Limit direct sun 11:00–15:00; use SPF 30+.', color: '#F09A57' };
  if (uv < 11) return { label: 'Very high', advice: 'Seek shade, wear hat and SPF 50+.', color: '#E86B6B' };
  return { label: 'Extreme', advice: 'Avoid midday sun; exposed skin burns fast.', color: '#C06CE8' };
}

export function getAqiInfo(
  value: number | null,
  standard: AqiStandard
): { label: string; advice: string; color: string; maxScale: number } {
  if (value == null) return { label: 'Unavailable', advice: 'No station reading available.', color: '#7D90A6', maxScale: 100 };
  if (standard === 'eu') {
    if (value <= 20) return { label: 'Good', advice: 'Clean air for all outdoor activity.', color: '#5EC28A', maxScale: 100 };
    if (value <= 40) return { label: 'Fair', advice: 'Generally acceptable air quality.', color: '#8ED06C', maxScale: 100 };
    if (value <= 60) return { label: 'Moderate', advice: 'Sensitive individuals take light breaks.', color: '#F2C14E', maxScale: 100 };
    if (value <= 80) return { label: 'Poor', advice: 'Reduce intense outdoor exertion.', color: '#F09A57', maxScale: 100 };
    if (value <= 100) return { label: 'Very poor', advice: 'Limit time outdoors if sensitive.', color: '#E86B6B', maxScale: 100 };
    return { label: 'Extremely poor', advice: 'Stay indoors and keep windows closed.', color: '#C06CE8', maxScale: 120 };
  }
  if (value <= 50) return { label: 'Good', advice: 'Clean air; ideal for outdoor exercise.', color: '#5EC28A', maxScale: 300 };
  if (value <= 100) return { label: 'Moderate', advice: 'Acceptable; very sensitive groups monitor symptoms.', color: '#F2C14E', maxScale: 300 };
  if (value <= 150) return { label: 'Sensitive', advice: 'Sensitive groups should cut prolonged outdoor activity.', color: '#F09A57', maxScale: 300 };
  if (value <= 200) return { label: 'Unhealthy', advice: 'Everyone should limit prolonged outdoor exertion.', color: '#E86B6B', maxScale: 300 };
  if (value <= 300) return { label: 'Very unhealthy', advice: 'Avoid outdoor activity; consider indoor filtration.', color: '#C06CE8', maxScale: 300 };
  return { label: 'Hazardous', advice: 'Health warning: stay indoors with filtered air.', color: '#A63A50', maxScale: 500 };
}

export function getVisibilityLabel(meters: number): { label: string; color: string } {
  if (meters >= 10000) return { label: 'Clear', color: '#5EC28A' };
  if (meters >= 5000) return { label: 'Moderate', color: '#F2C14E' };
  if (meters >= 2000) return { label: 'Hazy', color: '#F09A57' };
  if (meters >= 1000) return { label: 'Mist / Poor', color: '#E86B6B' };
  return { label: 'Dense fog', color: '#DC4C64' };
}

export function getPressureTrend(
  bundle: WeatherBundle
): { trend: 'Rising' | 'Falling' | 'Steady'; delta3h: number; note: string } {
  const idx = findCurrentHourlyIndex(bundle);
  const current = bundle.current.pressureMsl;
  const futureIdx = Math.min(bundle.hourly.length - 1, idx + 3);
  const pastIdx = Math.max(0, idx - 3);
  const reference = idx >= 3 ? bundle.hourly[pastIdx]?.pressureMsl : bundle.hourly[futureIdx]?.pressureMsl;
  const delta = reference != null ? current - reference : 0;

  if (delta >= 1.5) return { trend: 'Rising', delta3h: delta, note: 'High pressure building; clearer skies likely.' };
  if (delta <= -1.5) return { trend: 'Falling', delta3h: delta, note: 'Pressure dropping; clouds or rain may approach.' };
  return { trend: 'Steady', delta3h: delta, note: 'Atmosphere is stable over the next few hours.' };
}

export function getMoonPhase(date = new Date()): {
  phase: number; // 0..1
  illumination: number; // 0..100
  name: string;
  isWaxing: boolean;
} {
  // Known New Moon epoch: 2000-01-06 18:14 UTC
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
  const synodicMs = 29.53058867 * 86400000;
  const diff = date.getTime() - knownNewMoon;
  const phase = ((diff % synodicMs) + synodicMs) % synodicMs / synodicMs;
  const illumination = Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100);
  const isWaxing = phase < 0.5;

  let name = 'New moon';
  if (phase < 0.03 || phase > 0.97) name = 'New moon';
  else if (phase < 0.22) name = 'Waxing crescent';
  else if (phase < 0.28) name = 'First quarter';
  else if (phase < 0.47) name = 'Waxing gibbous';
  else if (phase < 0.53) name = 'Full moon';
  else if (phase < 0.72) name = 'Waning gibbous';
  else if (phase < 0.78) name = 'Last quarter';
  else name = 'Waning crescent';

  return { phase, illumination, name, isWaxing };
}

export function findCurrentHourlyIndex(bundle: WeatherBundle): number {
  const curHour = bundle.current.time.slice(0, 13); // YYYY-MM-DDTHH
  const exact = bundle.hourly.findIndex((h) => h.time.slice(0, 13) === curHour);
  if (exact !== -1) return exact;
  return 0;
}

export function findCurrentMinutelyIndex(bundle: WeatherBundle): number {
  const curKey = bundle.current.time.slice(0, 16);
  const idx = bundle.minutely.findIndex((m) => m.time.slice(0, 16) >= curKey);
  return idx === -1 ? 0 : idx;
}

export function summarizeNext2HoursRain(
  points: MinutelyPoint[]
): { headline: string; subline: string; hasRain: boolean; peakMm: number } {
  if (!points.length) {
    return { headline: 'No radar stream yet', subline: 'Pull to refresh minute-by-minute data', hasRain: false, peakMm: 0 };
  }
  const slice = points.slice(0, 8); // 8 x 15m = 2h
  let firstWet = -1;
  let lastWet = -1;
  let peakMm = 0;

  for (let i = 0; i < slice.length; i++) {
    const p = slice[i].precipitation;
    if (p > peakMm) peakMm = p;
    if (p >= 0.05) {
      if (firstWet === -1) firstWet = i;
      lastWet = i;
    }
  }

  if (firstWet === -1) {
    return {
      headline: 'Dry for the next 2 hours',
      subline: 'No measurable precipitation expected',
      hasRain: false,
      peakMm: 0,
    };
  }

  const intensity = peakMm >= 2.0 ? 'Heavy rain' : peakMm >= 0.5 ? 'Rain' : 'Light rain';
  if (firstWet === 0) {
    const stopMin = (lastWet + 1) * 15;
    if (lastWet === slice.length - 1) {
      return {
        headline: `${intensity} continuing past 2 hours`,
        subline: `Peak rate around ${peakMm.toFixed(1)} mm / 15 min`,
        hasRain: true,
        peakMm,
      };
    }
    return {
      headline: `${intensity} easing in ~${stopMin} min`,
      subline: `Peak rate around ${peakMm.toFixed(1)} mm / 15 min`,
      hasRain: true,
      peakMm,
    };
  }

  const startMin = firstWet * 15;
  return {
    headline: `${intensity} starting in ~${startMin} min`,
    subline: `Peak rate around ${peakMm.toFixed(1)} mm / 15 min`,
    hasRain: true,
    peakMm,
  };
}

export function getSunProgress(
  currentIso: string,
  sunriseIso: string,
  sunsetIso: string
): { progress: number; isDaytime: boolean; goldenMorning: string; goldenEvening: string } {
  const toMin = (iso: string) => {
    const t = iso.indexOf('T');
    if (t === -1) return 0;
    return (parseInt(iso.slice(t + 1, t + 3), 10) || 0) * 60 + (parseInt(iso.slice(t + 4, t + 6), 10) || 0);
  };
  const fmt = (mins: number) => {
    const m = ((mins % 1440) + 1440) % 1440;
    return `${Math.floor(m / 60).toString().padStart(2, '0')}:${(m % 60).toString().padStart(2, '0')}`;
  };

  const now = toMin(currentIso);
  const rise = toMin(sunriseIso);
  const set = toMin(sunsetIso);
  const dayLen = Math.max(1, set - rise);
  const raw = (now - rise) / dayLen;
  return {
    progress: Math.max(0, Math.min(1, raw)),
    isDaytime: raw >= 0 && raw <= 1,
    goldenMorning: `${fmt(rise)}–${fmt(rise + 50)}`,
    goldenEvening: `${fmt(set - 50)}–${fmt(set)}`,
  };
}

export function buildAdvisories(bundle: WeatherBundle, aqiStandard: AqiStandard): WeatherAdvisory[] {
  const list: WeatherAdvisory[] = [];
  const cur = bundle.current;
  const idx = findCurrentHourlyIndex(bundle);
  const next12 = bundle.hourly.slice(idx, idx + 12);
  const maxGust = next12.reduce((m, h) => Math.max(m, h.windGusts), cur.windGusts);
  const maxRain = next12.reduce((m, h) => Math.max(m, h.precipitation), cur.precipitation);
  const maxCape = next12.reduce((m, h) => Math.max(m, h.cape), 0);
  const pressureTrend = getPressureTrend(bundle);

  if (cur.weatherCode >= 95 || maxCape >= 1500) {
    list.push({
      id: 'storm',
      title: cur.weatherCode >= 95 ? 'Active thunderstorm' : 'Elevated storm instability',
      summary: cur.weatherCode >= 95 ? 'Lightning and gusty squalls nearby' : `CAPE reaches ${Math.round(maxCape)} J/kg in next 12h`,
      detail: 'Avoid open ridges, tall isolated trees, and water surfaces until convective cells pass. Expect sudden wind shifts and brief downpours.',
      severity: cur.weatherCode >= 96 ? 'danger' : 'warning',
      metricTag: `${Math.round(maxCape)} J/kg`,
    });
  }

  if (cur.apparentTemperature >= 38) {
    list.push({
      id: 'heat',
      title: 'Extreme heat load',
      summary: 'High apparent temperature outdoors',
      detail: 'Hydrate proactively, limit strenuous midday exertion, and watch for signs of heat exhaustion.',
      severity: cur.apparentTemperature >= 42 ? 'danger' : 'warning',
      metricTag: `Feels ${Math.round(cur.apparentTemperature)}°C`,
    });
  } else if (cur.apparentTemperature <= -5) {
    list.push({
      id: 'cold',
      title: 'Bitter wind chill',
      summary: 'Exposed skin cools rapidly',
      detail: 'Wear layered insulation and wind-blocking outer shells. Protect hands, ears, and face during gusts.',
      severity: cur.apparentTemperature <= -15 ? 'danger' : 'warning',
      metricTag: `Feels ${Math.round(cur.apparentTemperature)}°C`,
    });
  }

  if (maxGust >= 50) {
    list.push({
      id: 'wind',
      title: 'Strong wind gusts',
      summary: `Gusts up to ${Math.round(maxGust)} km/h expected`,
      detail: 'Secure loose outdoor items and watch for crosswinds while driving or cycling on open roads.',
      severity: maxGust >= 75 ? 'danger' : 'caution',
      metricTag: `${Math.round(maxGust)} km/h`,
    });
  }

  if (maxRain >= 5) {
    list.push({
      id: 'rain',
      title: 'Heavy rainfall expected',
      summary: `Peak hourly rate ~${maxRain.toFixed(1)} mm/h`,
      detail: 'Localized street pooling and reduced braking visibility are likely during peak showers.',
      severity: maxRain >= 12 ? 'warning' : 'caution',
      metricTag: `${maxRain.toFixed(1)} mm/h`,
    });
  }

  if (cur.uvIndex >= 8) {
    list.push({
      id: 'uv',
      title: 'Very high UV radiation',
      summary: 'Sun protection required outdoors',
      detail: 'Use broad-spectrum SPF 50+, UV-blocking sunglasses, and seek shade between late morning and mid-afternoon.',
      severity: cur.uvIndex >= 11 ? 'danger' : 'caution',
      metricTag: `UV ${cur.uvIndex.toFixed(1)}`,
    });
  }

  if (cur.visibility < 1500) {
    list.push({
      id: 'fog',
      title: 'Low visibility',
      summary: `Down to ${(cur.visibility / 1000).toFixed(1)} km`,
      detail: 'Use low-beam headlights or fog lights and increase following distance while traveling.',
      severity: cur.visibility < 600 ? 'warning' : 'caution',
      metricTag: `${(cur.visibility / 1000).toFixed(1)} km`,
    });
  }

  const aqiVal = aqiStandard === 'eu' ? bundle.airQuality?.europeanAqi : bundle.airQuality?.usAqi;
  if (aqiVal != null && ((aqiStandard === 'eu' && aqiVal > 60) || (aqiStandard === 'us' && aqiVal > 100))) {
    const info = getAqiInfo(aqiVal, aqiStandard);
    list.push({
      id: 'aqi',
      title: `Air quality: ${info.label}`,
      summary: info.advice,
      detail: `Measured at ${aqiVal} (${aqiStandard.toUpperCase()} AQI). PM2.5 is ${bundle.airQuality?.pm2_5?.toFixed(1) ?? '--'} µg/m³.`,
      severity: aqiVal > 150 && aqiStandard === 'us' ? 'warning' : 'caution',
      metricTag: `AQI ${Math.round(aqiVal)}`,
    });
  }

  if (pressureTrend.delta3h <= -3.5) {
    list.push({
      id: 'pressure',
      title: 'Rapid pressure drop',
      summary: `${pressureTrend.delta3h.toFixed(1)} hPa shift in 3 hours`,
      detail: 'Steep barometric falls often signal an approaching frontal system, wind shifts, or developing precipitation.',
      severity: 'info',
      metricTag: `${pressureTrend.delta3h.toFixed(1)} hPa`,
    });
  }

  return list;
}
