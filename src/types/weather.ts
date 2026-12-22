export type TempUnit = 'C' | 'F';
export type WindUnit = 'kmh' | 'mph' | 'ms' | 'kt';
export type PressureUnit = 'hPa' | 'inHg' | 'mmHg';
export type PrecipUnit = 'mm' | 'in';
export type DistanceUnit = 'km' | 'mi';
export type TimeFormat = '24h' | '12h';
export type AqiStandard = 'us' | 'eu';
export type PerformanceMode = 'auto' | 'full' | 'lite';

export interface UserSettings {
  tempUnit: TempUnit;
  windUnit: WindUnit;
  pressureUnit: PressureUnit;
  precipUnit: PrecipUnit;
  distanceUnit: DistanceUnit;
  timeFormat: TimeFormat;
  aqiStandard: AqiStandard;
  performanceMode: PerformanceMode;
}

export interface SavedLocation {
  id: string;
  name: string;
  admin1?: string;
  country: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  elevation?: number;
  isCurrentGps?: boolean;
  addedAt: number;
}

export interface GeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  timezone?: string;
  country: string;
  country_code?: string;
  admin1?: string;
  population?: number;
}

export interface CurrentWeather {
  time: string;
  temperature: number;
  apparentTemperature: number;
  relativeHumidity: number;
  dewPoint: number;
  precipitation: number;
  rain: number;
  showers: number;
  snowfall: number;
  weatherCode: number;
  cloudCover: number;
  pressureMsl: number;
  surfacePressure: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  isDay: boolean;
  visibility: number;
  uvIndex: number;
}

export interface MinutelyPoint {
  time: string;
  precipitation: number;
  rain: number;
  weatherCode: number;
  temperature: number;
}

export interface HourlyPoint {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  dewPoint: number;
  precipProbability: number;
  precipitation: number;
  rain: number;
  snowfall: number;
  weatherCode: number;
  pressureMsl: number;
  surfacePressure: number;
  cloudCover: number;
  cloudCoverLow: number;
  cloudCoverMid: number;
  cloudCoverHigh: number;
  visibility: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  uvIndex: number;
  isDay: boolean;
  cape: number;
  shortwaveRadiation: number;
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  apparentTempMax: number;
  apparentTempMin: number;
  sunrise: string;
  sunset: string;
  daylightDuration: number; // seconds
  sunshineDuration: number; // seconds
  uvIndexMax: number;
  precipSum: number;
  rainSum: number;
  showersSum: number;
  snowfallSum: number;
  precipHours: number;
  precipProbMax: number;
  windSpeedMax: number;
  windGustsMax: number;
  windDirectionDominant: number;
  shortwaveRadiationSum: number;
  et0Evapotranspiration: number;
}

export interface AirQualityData {
  time: string;
  usAqi: number | null;
  europeanAqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
  carbonMonoxide: number | null;
  nitrogenDioxide: number | null;
  sulphurDioxide: number | null;
  ozone: number | null;
  dust: number | null;
  ammonia: number | null;
  uvIndex: number | null;
  uvIndexClearSky: number | null;
  pollen: {
    alder: number | null;
    birch: number | null;
    grass: number | null;
    mugwort: number | null;
    olive: number | null;
    ragweed: number | null;
  };
  hourly: Array<{
    time: string;
    usAqi: number | null;
    europeanAqi: number | null;
    pm2_5: number | null;
    ozone: number | null;
    uvIndex: number | null;
    uvIndexClearSky: number | null;
  }>;
}

export interface MarineData {
  available: boolean;
  time: string | null;
  waveHeight: number | null;
  waveDirection: number | null;
  wavePeriod: number | null;
  windWaveHeight: number | null;
  swellWaveHeight: number | null;
  swellWavePeriod: number | null;
  seaSurfaceTemperature: number | null;
}

export interface WeatherBundle {
  locationId: string;
  fetchedAt: number;
  latitude: number;
  longitude: number;
  elevation: number;
  timezone: string;
  timezoneAbbreviation: string;
  utcOffsetSeconds: number;
  current: CurrentWeather;
  yesterdayTempMax: number | null;
  yesterdayTempMin: number | null;
  yesterdayCurrentTemp: number | null;
  minutely: MinutelyPoint[];
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  airQuality: AirQualityData | null;
  marine: MarineData | null;
}

export interface CitySummary {
  locationId: string;
  temperature: number;
  weatherCode: number;
  isDay: boolean;
  tempMax: number;
  tempMin: number;
  precipProb: number;
  windSpeed: number;
  humidity: number;
  timezone: string;
  utcOffsetSeconds: number;
  fetchedAt: number;
}

export interface NearbyGridPoint {
  label: string;
  row: number;
  col: number;
  latitude: number;
  longitude: number;
  temperature: number;
  windSpeed: number;
  windDirection: number;
  precipitation: number;
  weatherCode: number;
  pressureMsl: number;
  cloudCover: number;
  isDay: boolean;
}

export interface RadarFrame {
  time: number;
  path: string;
}

export interface RainViewerMaps {
  host: string;
  generated: number;
  radarPast: RadarFrame[];
  radarNowcast: RadarFrame[];
  satelliteInfrared: RadarFrame[];
}

export type WeatherIconKey =
  | 'sun'
  | 'moon'
  | 'partly-day'
  | 'partly-night'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy-rain'
  | 'snow'
  | 'sleet'
  | 'storm';

export type SkyMood =
  | 'clear-day'
  | 'clear-night'
  | 'dusk'
  | 'overcast'
  | 'rain'
  | 'storm'
  | 'snow'
  | 'fog';

export type AdvisorySeverity = 'info' | 'caution' | 'warning' | 'danger';

export interface WeatherAdvisory {
  id: string;
  title: string;
  summary: string;
  detail: string;
  severity: AdvisorySeverity;
  metricTag: string;
}

export type TabKey = 'today' | 'forecast' | 'radar' | 'air' | 'cities';

export type MetricModalKey =
  | 'wind'
  | 'uv'
  | 'humidity'
  | 'pressure'
  | 'visibility'
  | 'clouds'
  | 'rain'
  | 'sun'
  | 'moon'
  | null;
