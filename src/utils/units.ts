import {
  DistanceUnit,
  PrecipUnit,
  PressureUnit,
  TempUnit,
  TimeFormat,
  WindUnit,
} from '../types/weather';

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function convertTemp(c: number, unit: TempUnit): number {
  return unit === 'F' ? c * 1.8 + 32 : c;
}

export function formatTemp(c: number | null | undefined, unit: TempUnit, includeUnit = false): string {
  if (c == null || Number.isNaN(c)) return '--';
  const val = Math.round(convertTemp(c, unit));
  return includeUnit ? `${val}°${unit}` : `${val}°`;
}

export function formatTempDelta(deltaC: number, unit: TempUnit): string {
  const val = unit === 'F' ? deltaC * 1.8 : deltaC;
  const rounded = Math.round(val);
  if (rounded === 0) return 'Same';
  return rounded > 0 ? `+${rounded}°` : `${rounded}°`;
}

export function convertWind(kmh: number, unit: WindUnit): number {
  switch (unit) {
    case 'mph': return kmh * 0.621371;
    case 'ms': return kmh / 3.6;
    case 'kt': return kmh * 0.539957;
    default: return kmh;
  }
}

export function windUnitLabel(unit: WindUnit): string {
  switch (unit) {
    case 'mph': return 'mph';
    case 'ms': return 'm/s';
    case 'kt': return 'kt';
    default: return 'km/h';
  }
}

export function formatWind(kmh: number | null | undefined, unit: WindUnit, decimals = 0): string {
  if (kmh == null || Number.isNaN(kmh)) return '--';
  const v = convertWind(kmh, unit);
  const str = decimals > 0 ? v.toFixed(decimals) : Math.round(v).toString();
  return `${str} ${windUnitLabel(unit)}`;
}

export function convertPressure(hpa: number, unit: PressureUnit): number {
  switch (unit) {
    case 'inHg': return hpa * 0.02952998;
    case 'mmHg': return hpa * 0.75006168;
    default: return hpa;
  }
}

export function formatPressure(hpa: number | null | undefined, unit: PressureUnit): string {
  if (hpa == null || Number.isNaN(hpa)) return '--';
  const v = convertPressure(hpa, unit);
  if (unit === 'inHg') return `${v.toFixed(2)} inHg`;
  if (unit === 'mmHg') return `${Math.round(v)} mmHg`;
  return `${Math.round(v)} hPa`;
}

export function formatPrecip(mm: number | null | undefined, unit: PrecipUnit): string {
  if (mm == null || Number.isNaN(mm)) return '--';
  if (unit === 'in') {
    const val = mm / 25.4;
    return val > 0 && val < 0.01 ? '<0.01 in' : `${val.toFixed(2)} in`;
  }
  return mm > 0 && mm < 0.1 ? '<0.1 mm' : `${mm.toFixed(1)} mm`;
}

export function formatVisibility(meters: number | null | undefined, unit: DistanceUnit): string {
  if (meters == null || Number.isNaN(meters)) return '--';
  if (unit === 'mi') {
    const mi = meters / 1609.344;
    return mi >= 10 ? `${Math.round(mi)} mi` : `${mi.toFixed(1)} mi`;
  }
  const km = meters / 1000;
  return km >= 10 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}

export function formatElevation(meters: number | null | undefined, unit: DistanceUnit): string {
  if (meters == null || Number.isNaN(meters)) return '--';
  if (unit === 'mi') return `${Math.round(meters * 3.28084)} ft`;
  return `${Math.round(meters)} m`;
}

export function formatHourLabel(iso: string, timeFormat: TimeFormat): string {
  const tIdx = iso.indexOf('T');
  if (tIdx === -1) return iso;
  const hh = parseInt(iso.slice(tIdx + 1, tIdx + 3), 10) || 0;
  const mm = iso.slice(tIdx + 4, tIdx + 6) || '00';
  if (timeFormat === '12h') {
    const suffix = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    return mm === '00' ? `${h12} ${suffix}` : `${h12}:${mm} ${suffix}`;
  }
  return `${hh.toString().padStart(2, '0')}:${mm}`;
}

export function formatClockFromIso(iso: string, timeFormat: TimeFormat): string {
  const tIdx = iso.indexOf('T');
  if (tIdx === -1) return '--:--';
  const hh = parseInt(iso.slice(tIdx + 1, tIdx + 3), 10) || 0;
  const mm = iso.slice(tIdx + 4, tIdx + 6) || '00';
  if (timeFormat === '12h') {
    const suffix = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    return `${h12}:${mm} ${suffix}`;
  }
  return `${hh.toString().padStart(2, '0')}:${mm}`;
}

export function formatLocalCityTime(utcOffsetSeconds: number, timeFormat: TimeFormat): string {
  const nowUtcMs = Date.now();
  const cityMs = nowUtcMs + utcOffsetSeconds * 1000;
  const d = new Date(cityMs);
  const hh = d.getUTCHours();
  const mm = d.getUTCMinutes().toString().padStart(2, '0');
  if (timeFormat === '12h') {
    const suffix = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    return `${h12}:${mm} ${suffix}`;
  }
  return `${hh.toString().padStart(2, '0')}:${mm}`;
}

export function formatDayLabel(dateIso: string, index: number): string {
  if (index === 0) return 'Today';
  if (index === 1) return 'Tomorrow';
  const parts = dateIso.split('-');
  if (parts.length !== 3) return dateIso;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return WEEKDAYS_SHORT[d.getUTCDay()];
}

export function formatDateShort(dateIso: string): string {
  const parts = dateIso.split('-');
  if (parts.length !== 3) return dateIso;
  const month = MONTHS_SHORT[Number(parts[1]) - 1] ?? '';
  return `${month} ${Number(parts[2])}`;
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

export function formatRelativeAge(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 45) return 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}
