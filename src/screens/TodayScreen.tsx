import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ListRenderItemInfo,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MiniBarChart, MoonGlyph, MultiLineChart, ProgressMeter, SunArc, WindCompass } from '../components/Charts';
import {
  IconChevron,
  IconDroplet,
  IconGps,
  IconRefresh,
  IconSearch,
  WeatherCodeIcon,
} from '../components/Icons';
import { MetricDetailSheet } from '../components/MetricDetailSheet';
import {
  BottomSheetModal,
  SectionHeader,
  SurfaceCard,
  getSeverityColor,
} from '../components/Primitives';
import { getWeatherInfo } from '../constants/weatherCodes';
import { useLocations, useSettings, useTheme, useWeather } from '../context/AppContext';
import { DATA_COLORS } from '../theme/palettes';
import { HourlyPoint, MetricModalKey, WeatherAdvisory } from '../types/weather';
import {
  buildAdvisories,
  degreesToCompass,
  findCurrentHourlyIndex,
  findCurrentMinutelyIndex,
  getBeaufortScale,
  getHumidityComfort,
  getMoonPhase,
  getPressureTrend,
  getSunProgress,
  getUvInfo,
  getVisibilityLabel,
  summarizeNext2HoursRain,
} from '../utils/physics';
import {
  convertTemp,
  convertWind,
  formatClockFromIso,
  formatDayLabel,
  formatDuration,
  formatHourLabel,
  formatLocalCityTime,
  formatPrecip,
  formatPressure,
  formatRelativeAge,
  formatTemp,
  formatTempDelta,
  formatVisibility,
  formatWind,
} from '../utils/units';

type HourlyMetric = 'temp' | 'rain' | 'wind' | 'uv' | 'humidity' | 'pressure' | 'cloud';

const HOURLY_METRICS: Array<{ key: HourlyMetric; label: string }> = [
  { key: 'temp', label: 'Temp' },
  { key: 'rain', label: 'Rain' },
  { key: 'wind', label: 'Wind' },
  { key: 'uv', label: 'UV' },
  { key: 'humidity', label: 'Humid' },
  { key: 'pressure', label: 'Press' },
  { key: 'cloud', label: 'Cloud' },
];

const HOURLY_ITEM_WIDTH = 66;

const HourlyCell = React.memo(function HourlyCell({
  item,
  index,
  metric,
  tempUnit,
  windUnit,
  pressureUnit,
  timeFormat,
  textColor,
  mutedColor,
  accentColor,
  borderColor,
}: {
  item: HourlyPoint;
  index: number;
  metric: HourlyMetric;
  tempUnit: 'C' | 'F';
  windUnit: 'kmh' | 'mph' | 'ms' | 'kt';
  pressureUnit: 'hPa' | 'inHg' | 'mmHg';
  timeFormat: '12h' | '24h';
  textColor: string;
  mutedColor: string;
  accentColor: string;
  borderColor: string;
}) {
  let primaryVal = '';
  let subVal = '';
  let subColor = mutedColor;

  switch (metric) {
    case 'temp':
      primaryVal = formatTemp(item.temperature, tempUnit);
      subVal = item.precipProbability >= 15 ? `${Math.round(item.precipProbability)}%` : '';
      subColor = DATA_COLORS.rain;
      break;
    case 'rain':
      primaryVal = `${Math.round(item.precipProbability)}%`;
      subVal = item.precipitation > 0 ? `${item.precipitation.toFixed(1)}mm` : '0';
      subColor = item.precipitation > 0 ? DATA_COLORS.rain : mutedColor;
      break;
    case 'wind':
      primaryVal = `${Math.round(convertWind(item.windSpeed, windUnit))}`;
      subVal = degreesToCompass(item.windDirection);
      subColor = DATA_COLORS.wind;
      break;
    case 'uv':
      primaryVal = item.uvIndex.toFixed(1);
      subVal = getUvInfo(item.uvIndex).label.split(' ')[0];
      subColor = getUvInfo(item.uvIndex).color;
      break;
    case 'humidity':
      primaryVal = `${Math.round(item.humidity)}%`;
      subVal = formatTemp(item.dewPoint, tempUnit);
      subColor = DATA_COLORS.cool;
      break;
    case 'pressure':
      primaryVal =
        pressureUnit === 'inHg'
          ? (item.pressureMsl * 0.02953).toFixed(1)
          : Math.round(
              pressureUnit === 'mmHg' ? item.pressureMsl * 0.75006 : item.pressureMsl
            ).toString();
      subVal = pressureUnit;
      break;
    case 'cloud':
      primaryVal = `${Math.round(item.cloudCover)}%`;
      subVal = item.cloudCover >= 75 ? 'Over' : item.cloudCover >= 35 ? 'Part' : 'Clear';
      break;
  }

  return (
    <View
      style={[
        styles.hourCell,
        index === 0 ? { borderColor: accentColor, backgroundColor: 'rgba(255,255,255,0.08)' } : { borderColor: 'transparent' },
      ]}
    >
      <Text style={[styles.hourTime, { color: index === 0 ? accentColor : mutedColor }]}>
        {index === 0 ? 'Now' : formatHourLabel(item.time, timeFormat)}
      </Text>
      <View style={styles.hourIconWrap}>
        <WeatherCodeIcon code={item.weatherCode} isDay={item.isDay} size={22} color={textColor} />
      </View>
      <Text style={[styles.hourVal, { color: textColor }]}>{primaryVal}</Text>
      <Text numberOfLines={1} style={[styles.hourSub, { color: subColor }]}>
        {subVal || ' '}
      </Text>
    </View>
  );
});

export function TodayScreen({
  onOpenSearch,
  onJumpForecast,
  onJumpAir,
}: {
  onOpenSearch: () => void;
  onJumpForecast: () => void;
  onJumpAir: () => void;
}) {
  const theme = useTheme();
  const { settings, isLiteMode } = useSettings();
  const { activeLocation, locateCurrentGps, gpsLoading } = useLocations();
  const { bundle, loading, refreshing, error, isStale, refreshWeather } = useWeather();

  const [hourlyMetric, setHourlyMetric] = useState<HourlyMetric>('temp');
  const [selectedMetric, setSelectedMetric] = useState<MetricModalKey>(null);
  const [selectedAdvisory, setSelectedAdvisory] = useState<WeatherAdvisory | null>(null);

  const curIdx = useMemo(() => (bundle ? findCurrentHourlyIndex(bundle) : 0), [bundle]);
  const hourlySlice = useMemo(
    () => (bundle ? bundle.hourly.slice(curIdx, curIdx + (isLiteMode ? 24 : 36)) : []),
    [bundle, curIdx, isLiteMode]
  );

  const minutelySlice = useMemo(() => {
    if (!bundle?.minutely.length) return [];
    const start = findCurrentMinutelyIndex(bundle);
    return bundle.minutely.slice(start, start + 8);
  }, [bundle]);

  const rainSummary = useMemo(() => summarizeNext2HoursRain(minutelySlice), [minutelySlice]);
  const advisories = useMemo(
    () => (bundle ? buildAdvisories(bundle, settings.aqiStandard) : []),
    [bundle, settings.aqiStandard]
  );
  const moon = useMemo(() => getMoonPhase(new Date()), []);

  const renderHourlyItem = useCallback(
    ({ item, index }: ListRenderItemInfo<HourlyPoint>) => (
      <HourlyCell
        item={item}
        index={index}
        metric={hourlyMetric}
        tempUnit={settings.tempUnit}
        windUnit={settings.windUnit}
        pressureUnit={settings.pressureUnit}
        timeFormat={settings.timeFormat}
        textColor={theme.text}
        mutedColor={theme.textMuted}
        accentColor={theme.accent}
        borderColor={theme.border}
      />
    ),
    [hourlyMetric, settings, theme]
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<HourlyPoint> | null | undefined, index: number) => ({
      length: HOURLY_ITEM_WIDTH,
      offset: HOURLY_ITEM_WIDTH * index,
      index,
    }),
    []
  );

  const keyExtractor = useCallback((item: HourlyPoint) => item.time, []);

  // Sparkline data derived from hourly slice (first 18 pts to stay ultra-light)
  const sparkData = useMemo(() => {
    const pts = hourlySlice.slice(0, isLiteMode ? 12 : 18);
    if (!pts.length) return null;
    const labels = pts.map((h, i) => (i === 0 ? 'Now' : formatHourLabel(h.time, settings.timeFormat)));
    switch (hourlyMetric) {
      case 'rain':
        return { values: pts.map((h) => h.precipProbability), color: DATA_COLORS.rain, unit: '%', labels, min: 0, max: 100 };
      case 'wind':
        return { values: pts.map((h) => convertWind(h.windSpeed, settings.windUnit)), color: DATA_COLORS.wind, unit: '', labels, min: 0 };
      case 'uv':
        return { values: pts.map((h) => h.uvIndex), color: DATA_COLORS.uv, unit: '', labels, min: 0 };
      case 'humidity':
        return { values: pts.map((h) => h.humidity), color: DATA_COLORS.cool, unit: '%', labels, min: 0, max: 100 };
      case 'pressure':
        return { values: pts.map((h) => h.pressureMsl), color: DATA_COLORS.info, unit: '', labels };
      case 'cloud':
        return { values: pts.map((h) => h.cloudCover), color: DATA_COLORS.cloudLow, unit: '%', labels, min: 0, max: 100 };
      default:
        return { values: pts.map((h) => convertTemp(h.temperature, settings.tempUnit)), color: theme.accent, unit: '°', labels };
    }
  }, [hourlySlice, hourlyMetric, isLiteMode, settings, theme.accent]);

  if (loading && !bundle) {
    return (
      <View style={[styles.centerState, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.accent} />
        <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
          Reading live atmosphere for {activeLocation.name}...
        </Text>
      </View>
    );
  }

  if (!bundle) {
    return (
      <View style={[styles.centerState, { backgroundColor: theme.bg }]}>
        <Text style={[styles.errTitle, { color: theme.text }]}>Weather unavailable</Text>
        <Text style={[styles.loadingText, { color: theme.textSecondary, textAlign: 'center' }]}>
          {error ?? 'Check your connection and retry.'}
        </Text>
        <Pressable
          onPress={() => refreshWeather(true)}
          style={[styles.retryBtn, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}
        >
          <Text style={{ color: theme.text, fontWeight: '600' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const cur = bundle.current;
  const info = getWeatherInfo(cur.weatherCode);
  const today = bundle.daily[0];
  const curHourObj = bundle.hourly[curIdx];
  const pressureTrend = getPressureTrend(bundle);
  const humidityComfort = getHumidityComfort(cur.dewPoint);
  const uvInfo = getUvInfo(cur.uvIndex);
  const visInfo = getVisibilityLabel(cur.visibility);
  const beaufort = getBeaufortScale(cur.windSpeed);
  const sunProg = today ? getSunProgress(cur.time, today.sunrise, today.sunset) : null;
  const aqiVal = settings.aqiStandard === 'eu' ? bundle.airQuality?.europeanAqi : bundle.airQuality?.usAqi;
  const yestDelta =
    bundle.yesterdayCurrentTemp != null ? cur.temperature - bundle.yesterdayCurrentTemp : null;

  const weekPreview = bundle.daily.slice(0, 7);
  const weekMin = Math.min(...weekPreview.map((d) => d.tempMin));
  const weekMax = Math.max(...weekPreview.map((d) => d.tempMax));
  const weekSpan = Math.max(1, weekMax - weekMin);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => refreshWeather(true)}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable onPress={onOpenSearch} style={styles.locTrigger}>
            <View style={styles.locTitleRow}>
              {activeLocation.isCurrentGps ? <IconGps size={14} color={theme.accent} /> : null}
              <Text numberOfLines={1} style={[styles.locName, { color: theme.text }]}>
                {activeLocation.name}
              </Text>
              <IconChevron size={14} color={theme.textMuted} direction="down" />
            </View>
            <Text numberOfLines={1} style={[styles.locSub, { color: theme.textSecondary }]}>
              {[activeLocation.country, formatLocalCityTime(bundle.utcOffsetSeconds, settings.timeFormat)]
                .filter(Boolean)
                .join('  ·  ')}
            </Text>
          </Pressable>

          <View style={styles.topActions}>
            <Pressable
              onPress={() => locateCurrentGps(true)}
              disabled={gpsLoading}
              style={[styles.iconCircle, { backgroundColor: theme.surface, borderColor: theme.border }]}
              hitSlop={6}
            >
              {gpsLoading ? (
                <ActivityIndicator size="small" color={theme.accent} />
              ) : (
                <IconGps size={16} color={theme.text} />
              )}
            </Pressable>
            <Pressable
              onPress={onOpenSearch}
              style={[styles.iconCircle, { backgroundColor: theme.surface, borderColor: theme.border }]}
              hitSlop={6}
            >
              <IconSearch size={16} color={theme.text} />
            </Pressable>
          </View>
        </View>

        {/* Cache / Offline notice */}
        {(error || isStale) ? (
          <Pressable
            onPress={() => refreshWeather(true)}
            style={[styles.statusStrip, { backgroundColor: 'rgba(240,154,87,0.14)', borderColor: 'rgba(240,154,87,0.4)' }]}
          >
            <IconRefresh size={13} color={DATA_COLORS.warning} />
            <Text style={styles.statusStripText}>
              {error ?? `Saved data from ${formatRelativeAge(bundle.fetchedAt)} — tap to update`}
            </Text>
          </Pressable>
        ) : null}

        {/* Hero Block */}
        <View style={[styles.hero, { backgroundColor: theme.bgTop, borderColor: theme.border }]}>
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTemp, { color: theme.text }]}>
                {formatTemp(cur.temperature, settings.tempUnit)}
              </Text>
              <Text style={[styles.heroCondition, { color: theme.text }]}>{info.label}</Text>
            </View>
            <View style={styles.heroIconCol}>
              <WeatherCodeIcon code={cur.weatherCode} isDay={cur.isDay} size={74} color={theme.text} />
              <Text style={[styles.freshMeta, { color: theme.textMuted }]}>
                Updated {formatRelativeAge(bundle.fetchedAt)}
                {isLiteMode ? ' · Lite' : ''}
              </Text>
            </View>
          </View>

          <View style={[styles.heroMetaRow, { borderTopColor: 'rgba(255,255,255,0.12)' }]}>
            <Text style={[styles.heroMetaText, { color: theme.textSecondary }]}>
              Feels {formatTemp(cur.apparentTemperature, settings.tempUnit)}
            </Text>
            {today ? (
              <Text style={[styles.heroMetaText, { color: theme.textSecondary }]}>
                H {formatTemp(today.tempMax, settings.tempUnit)}  L {formatTemp(today.tempMin, settings.tempUnit)}
              </Text>
            ) : null}
            {yestDelta != null ? (
              <Text style={[styles.heroMetaText, { color: theme.accent }]}>
                {formatTempDelta(yestDelta, settings.tempUnit)} vs yesterday
              </Text>
            ) : null}
          </View>
        </View>

        {/* Active Advisories */}
        {advisories.length > 0 ? (
          <View style={styles.advisoryWrap}>
            {advisories.slice(0, 2).map((adv) => {
              const col = getSeverityColor(adv.severity);
              return (
                <Pressable
                  key={adv.id}
                  onPress={() => setSelectedAdvisory(adv)}
                  style={[
                    styles.advisoryCard,
                    { backgroundColor: theme.surface, borderLeftColor: col, borderColor: theme.border },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.advTitle, { color: col }]}>{adv.title}</Text>
                    <Text numberOfLines={1} style={[styles.advSummary, { color: theme.textSecondary }]}>
                      {adv.summary}
                    </Text>
                  </View>
                  <View style={[styles.advTag, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                    <Text style={[styles.advTagText, { color: theme.text }]}>{adv.metricTag}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* Next 2 Hours Hyper-local Rain */}
        <SurfaceCard onPress={() => setSelectedMetric('rain')} style={styles.blockGap}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>{rainSummary.headline}</Text>
              <Text style={[styles.cardSub, { color: theme.textSecondary }]}>{rainSummary.subline}</Text>
            </View>
            <IconDroplet size={18} color={rainSummary.hasRain ? DATA_COLORS.rain : theme.textMuted} />
          </View>
          <View style={{ marginTop: 10 }}>
            <MiniBarChart
              values={minutelySlice.map((m) => m.precipitation)}
              labels={minutelySlice.map((m, i) => (i === 0 ? 'Now' : `+${i * 15}m`))}
              color={DATA_COLORS.rain}
              maxOverride={Math.max(1.5, rainSummary.peakMm * 1.2)}
              height={62}
              textColor={theme.textMuted}
            />
          </View>
        </SurfaceCard>

        {/* Hourly Forecast with Metric Switcher */}
        <View style={styles.blockGap}>
          <SectionHeader title="Hourly forecast" rightText={isLiteMode ? 'Next 24h' : 'Next 36h'} />
          <SurfaceCard style={{ paddingHorizontal: 10, paddingVertical: 12 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {HOURLY_METRICS.map((m) => {
                const active = m.key === hourlyMetric;
                return (
                  <Pressable
                    key={m.key}
                    onPress={() => setHourlyMetric(m.key)}
                    style={[
                      styles.metricChip,
                      active
                        ? { backgroundColor: theme.accentSoft, borderColor: theme.accent }
                        : { backgroundColor: 'rgba(0,0,0,0.16)', borderColor: 'transparent' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.metricChipText,
                        { color: active ? theme.accent : theme.textSecondary },
                      ]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <FlatList
              horizontal
              data={hourlySlice}
              keyExtractor={keyExtractor}
              renderItem={renderHourlyItem}
              getItemLayout={getItemLayout}
              initialNumToRender={7}
              maxToRenderPerBatch={8}
              windowSize={3}
              removeClippedSubviews
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingTop: 10, paddingBottom: 4 }}
            />

            {sparkData && !isLiteMode ? (
              <View style={{ marginTop: 6 }}>
                <MultiLineChart
                  series={[{ values: sparkData.values, color: sparkData.color }]}
                  labels={sparkData.labels}
                  unit={sparkData.unit}
                  height={98}
                  minOverride={sparkData.min}
                  maxOverride={sparkData.max}
                  textColor={theme.textMuted}
                />
              </View>
            ) : null}
          </SurfaceCard>
        </View>

        {/* Atmospheric Details Grid */}
        <View style={styles.blockGap}>
          <SectionHeader title="Conditions" rightText="Tap any tile" />
          <View style={styles.gridRow}>
            <SurfaceCard style={styles.gridTile} onPress={() => setSelectedMetric('wind')}>
              <Text style={[styles.tileLabel, { color: theme.textMuted }]}>Wind</Text>
              <View style={styles.windTileBody}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.tileValue, { color: theme.text }]}>
                    {formatWind(cur.windSpeed, settings.windUnit)}
                  </Text>
                  <Text style={[styles.tileNote, { color: theme.textSecondary }]}>
                    Gusts {formatWind(cur.windGusts, settings.windUnit)}
                  </Text>
                  <Text style={[styles.tileSmall, { color: DATA_COLORS.wind }]}>
                    {degreesToCompass(cur.windDirection)} · Bft {beaufort.force}
                  </Text>
                </View>
                <WindCompass degrees={cur.windDirection} size={62} ringColor={theme.border} textColor={theme.textMuted} />
              </View>
            </SurfaceCard>

            <SurfaceCard style={styles.gridTile} onPress={() => setSelectedMetric('uv')}>
              <Text style={[styles.tileLabel, { color: theme.textMuted }]}>UV index</Text>
              <Text style={[styles.tileValue, { color: uvInfo.color }]}>
                {cur.uvIndex.toFixed(1)}
              </Text>
              <Text style={[styles.tileNote, { color: theme.text }]}>{uvInfo.label}</Text>
              <View style={{ marginTop: 8, marginBottom: 4 }}>
                <ProgressMeter value={cur.uvIndex} max={12} color={uvInfo.color} />
              </View>
              <Text numberOfLines={1} style={[styles.tileSmall, { color: theme.textSecondary }]}>
                Peak {today ? today.uvIndexMax.toFixed(1) : '--'} today
              </Text>
            </SurfaceCard>
          </View>

          <View style={styles.gridRow}>
            <SurfaceCard style={styles.gridTile} onPress={() => setSelectedMetric('humidity')}>
              <Text style={[styles.tileLabel, { color: theme.textMuted }]}>Humidity</Text>
              <Text style={[styles.tileValue, { color: theme.text }]}>
                {Math.round(cur.relativeHumidity)}%
              </Text>
              <Text style={[styles.tileNote, { color: humidityComfort.color }]}>
                {humidityComfort.label}
              </Text>
              <Text style={[styles.tileSmall, { color: theme.textMuted }]}>
                Dew point {formatTemp(cur.dewPoint, settings.tempUnit, true)}
              </Text>
            </SurfaceCard>

            <SurfaceCard style={styles.gridTile} onPress={() => setSelectedMetric('pressure')}>
              <Text style={[styles.tileLabel, { color: theme.textMuted }]}>Pressure</Text>
              <Text style={[styles.tileValue, { color: theme.text }]}>
                {formatPressure(cur.pressureMsl, settings.pressureUnit)}
              </Text>
              <Text
                style={[
                  styles.tileNote,
                  {
                    color:
                      pressureTrend.trend === 'Falling'
                        ? DATA_COLORS.warning
                        : pressureTrend.trend === 'Rising'
                          ? DATA_COLORS.good
                          : theme.textSecondary,
                  },
                ]}
              >
                {pressureTrend.trend} ({pressureTrend.delta3h >= 0 ? '+' : ''}
                {pressureTrend.delta3h.toFixed(1)})
              </Text>
              <Text style={[styles.tileSmall, { color: theme.textMuted }]}>
                Surface {Math.round(cur.surfacePressure)} hPa
              </Text>
            </SurfaceCard>
          </View>

          <View style={styles.gridRow}>
            <SurfaceCard style={styles.gridTile} onPress={() => setSelectedMetric('visibility')}>
              <Text style={[styles.tileLabel, { color: theme.textMuted }]}>Visibility</Text>
              <Text style={[styles.tileValue, { color: theme.text }]}>
                {formatVisibility(cur.visibility, settings.distanceUnit)}
              </Text>
              <Text style={[styles.tileNote, { color: visInfo.color }]}>{visInfo.label}</Text>
              <Text style={[styles.tileSmall, { color: theme.textMuted }]}>Horizontal sight</Text>
            </SurfaceCard>

            <SurfaceCard style={styles.gridTile} onPress={() => setSelectedMetric('clouds')}>
              <Text style={[styles.tileLabel, { color: theme.textMuted }]}>Cloud cover</Text>
              <Text style={[styles.tileValue, { color: theme.text }]}>
                {Math.round(cur.cloudCover)}%
              </Text>
              <View style={styles.layerMiniRow}>
                <Text style={[styles.tileSmall, { color: DATA_COLORS.cloudLow }]}>
                  L {Math.round(curHourObj?.cloudCoverLow ?? 0)}%
                </Text>
                <Text style={[styles.tileSmall, { color: DATA_COLORS.cloudMid }]}>
                  M {Math.round(curHourObj?.cloudCoverMid ?? 0)}%
                </Text>
                <Text style={[styles.tileSmall, { color: DATA_COLORS.cloudHigh }]}>
                  H {Math.round(curHourObj?.cloudCoverHigh ?? 0)}%
                </Text>
              </View>
              <Text style={[styles.tileSmall, { color: theme.textMuted }]}>Low · Mid · High</Text>
            </SurfaceCard>
          </View>

          {/* Sun & Moon Row */}
          <View style={styles.gridRow}>
            <SurfaceCard style={styles.gridTile} onPress={() => setSelectedMetric('sun')}>
              <Text style={[styles.tileLabel, { color: theme.textMuted }]}>Daylight</Text>
              {sunProg && today ? (
                <>
                  <SunArc
                    progress={sunProg.progress}
                    isDaytime={sunProg.isDaytime}
                    textColor={theme.textMuted}
                    accentColor={theme.accent}
                  />
                  <View style={styles.rowBetween}>
                    <Text style={[styles.tileSmall, { color: theme.textSecondary }]}>
                      ↑ {formatClockFromIso(today.sunrise, settings.timeFormat)}
                    </Text>
                    <Text style={[styles.tileSmall, { color: theme.textSecondary }]}>
                      ↓ {formatClockFromIso(today.sunset, settings.timeFormat)}
                    </Text>
                  </View>
                  <Text style={[styles.tileSmall, { color: theme.textMuted, marginTop: 2 }]}>
                    {formatDuration(today.daylightDuration)}
                  </Text>
                </>
              ) : null}
            </SurfaceCard>

            <SurfaceCard style={styles.gridTile} onPress={() => setSelectedMetric('moon')}>
              <Text style={[styles.tileLabel, { color: theme.textMuted }]}>Moon phase</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 }}>
                <MoonGlyph phase={moon.phase} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.tileValue, { color: theme.text, fontSize: 18 }]}>
                    {moon.illumination}%
                  </Text>
                  <Text numberOfLines={2} style={[styles.tileSmall, { color: theme.textSecondary }]}>
                    {moon.name}
                  </Text>
                </View>
              </View>
              <Text style={[styles.tileSmall, { color: theme.textMuted }]}>
                {aqiVal != null ? `Air quality: ${Math.round(aqiVal)}` : 'Tap for lunar cycle'}
              </Text>
            </SurfaceCard>
          </View>
        </View>

        {/* Air Quality Quick Strip */}
        {bundle.airQuality ? (
          <SurfaceCard onPress={onJumpAir} style={styles.blockGap}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={[styles.tileLabel, { color: theme.textMuted }]}>
                  Air quality ({settings.aqiStandard.toUpperCase()} AQI)
                </Text>
                <Text style={[styles.cardTitle, { color: theme.text, marginTop: 2 }]}>
                  {aqiVal != null ? `${Math.round(aqiVal)} · PM2.5 ${bundle.airQuality.pm2_5?.toFixed(1) ?? '--'} µg/m³` : 'View air report'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ color: theme.accent, fontSize: 12.5, fontWeight: '600' }}>Details</Text>
                <IconChevron size={14} color={theme.accent} />
              </View>
            </View>
          </SurfaceCard>
        ) : null}

        {/* 7-Day Preview */}
        <View style={styles.blockGap}>
          <SectionHeader title="7-day forecast" rightText="14-day outlook" onRightPress={onJumpForecast} />
          <SurfaceCard style={{ paddingVertical: 6 }}>
            {weekPreview.map((day, i) => {
              const leftPct = ((day.tempMin - weekMin) / weekSpan) * 100;
              const widthPct = Math.max(8, ((day.tempMax - day.tempMin) / weekSpan) * 100);
              return (
                <Pressable
                  key={day.date}
                  onPress={onJumpForecast}
                  style={[
                    styles.dayRow,
                    i < weekPreview.length - 1
                      ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }
                      : null,
                  ]}
                >
                  <Text style={[styles.dayName, { color: theme.text }]}>
                    {formatDayLabel(day.date, i)}
                  </Text>
                  <View style={styles.dayIconWrap}>
                    <WeatherCodeIcon code={day.weatherCode} isDay size={22} color={theme.text} />
                    {day.precipProbMax >= 20 ? (
                      <Text style={styles.dayProb}>{Math.round(day.precipProbMax)}%</Text>
                    ) : null}
                  </View>
                  <Text style={[styles.dayTempLow, { color: theme.textMuted }]}>
                    {formatTemp(day.tempMin, settings.tempUnit)}
                  </Text>
                  <View style={styles.rangeTrack}>
                    <View
                      style={[
                        styles.rangeFill,
                        {
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          backgroundColor: theme.accent,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.dayTempHigh, { color: theme.text }]}>
                    {formatTemp(day.tempMax, settings.tempUnit)}
                  </Text>
                </Pressable>
              );
            })}
          </SurfaceCard>
        </View>

        <Text style={[styles.footerNote, { color: theme.textMuted }]}>
          Today rainfall: {today ? formatPrecip(today.precipSum, settings.precipUnit) : '--'}  ·  Elevation {Math.round(bundle.elevation)} m  ·  {bundle.timezoneAbbreviation}
        </Text>
      </ScrollView>

      <MetricDetailSheet
        metric={selectedMetric}
        bundle={bundle}
        onClose={() => setSelectedMetric(null)}
      />

      <BottomSheetModal
        visible={selectedAdvisory != null}
        title={selectedAdvisory?.title ?? ''}
        subtitle={selectedAdvisory?.metricTag}
        onClose={() => setSelectedAdvisory(null)}
      >
        {selectedAdvisory ? (
          <SurfaceCard>
            <Text style={{ color: getSeverityColor(selectedAdvisory.severity), fontWeight: '600', marginBottom: 6 }}>
              {selectedAdvisory.summary}
            </Text>
            <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 21 }}>
              {selectedAdvisory.detail}
            </Text>
          </SurfaceCard>
        ) : null}
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  errTitle: {
    fontSize: 19,
    fontWeight: '600',
  },
  retryBtn: {
    marginTop: 6,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  locTrigger: {
    flex: 1,
    paddingRight: 10,
  },
  locTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locName: {
    fontSize: 21,
    fontWeight: '600',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  locSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  statusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  statusStripText: {
    color: '#F6CFA8',
    fontSize: 12,
    flex: 1,
  },
  hero: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    marginBottom: 14,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTemp: {
    fontSize: 72,
    fontWeight: '200',
    letterSpacing: -3,
    fontVariant: ['tabular-nums'],
    lineHeight: 78,
  },
  heroCondition: {
    fontSize: 17,
    fontWeight: '500',
    marginTop: 2,
  },
  heroIconCol: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  freshMeta: {
    fontSize: 11,
  },
  heroMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 12,
    paddingTop: 10,
    gap: 8,
  },
  heroMetaText: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  advisoryWrap: {
    gap: 8,
    marginBottom: 14,
  },
  advisoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  advTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  advSummary: {
    fontSize: 12,
    marginTop: 1,
  },
  advTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  advTagText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  blockGap: {
    marginBottom: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  cardSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  chipRow: {
    gap: 6,
    paddingHorizontal: 2,
  },
  metricChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 9,
    borderWidth: 1,
  },
  metricChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  hourCell: {
    width: HOURLY_ITEM_WIDTH,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  hourTime: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  hourIconWrap: {
    height: 26,
    justifyContent: 'center',
  },
  hourVal: {
    fontSize: 13.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  hourSub: {
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  gridTile: {
    flex: 1,
    padding: 13,
  },
  tileLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  tileValue: {
    fontSize: 21,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  tileNote: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  tileSmall: {
    fontSize: 11.5,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  windTileBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  layerMiniRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 8,
  },
  dayName: {
    width: 72,
    fontSize: 13.5,
    fontWeight: '500',
  },
  dayIconWrap: {
    width: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dayProb: {
    fontSize: 11,
    color: DATA_COLORS.rain,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dayTempLow: {
    width: 32,
    fontSize: 13,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  rangeTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  rangeFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 3,
  },
  dayTempHigh: {
    width: 32,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  footerNote: {
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 4,
  },
});
