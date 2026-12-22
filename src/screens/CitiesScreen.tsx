import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  IconClose,
  IconGps,
  IconRefresh,
  IconSearch,
  WeatherCodeIcon,
} from '../components/Icons';
import { DataRow, SegmentedTabs, SurfaceCard } from '../components/Primitives';
import { useLocations, useSettings, useTheme, useWeather } from '../context/AppContext';
import { DATA_COLORS } from '../theme/palettes';
import {
  AqiStandard,
  DistanceUnit,
  PerformanceMode,
  PrecipUnit,
  PressureUnit,
  SavedLocation,
  TempUnit,
  TimeFormat,
  WeatherBundle,
  WindUnit,
} from '../types/weather';
import {
  formatDuration,
  formatLocalCityTime,
  formatPrecip,
  formatPressure,
  formatTemp,
  formatWind,
} from '../utils/units';

export function CitiesScreen({
  onOpenSearch,
  onSelectCity,
}: {
  onOpenSearch: () => void;
  onSelectCity: () => void;
}) {
  const theme = useTheme();
  const { settings, isLiteMode, updateSettings, clearCache } = useSettings();
  const {
    locations,
    activeLocation,
    summaries,
    gpsLoading,
    gpsError,
    selectLocation,
    removeLocation,
    moveLocation,
    locateCurrentGps,
    refreshSummaries,
    dismissGpsError,
  } = useLocations();
  const { getCachedOrFetchBundle } = useWeather();

  const [compareOpen, setCompareOpen] = useState(false);
  const [leftId, setLeftId] = useState<string>(locations[0]?.id ?? '');
  const [rightId, setRightId] = useState<string>(locations[1]?.id ?? locations[0]?.id ?? '');
  const [compareData, setCompareData] = useState<{ left: WeatherBundle | null; right: WeatherBundle | null }>({
    left: null,
    right: null,
  });
  const [compareLoading, setCompareLoading] = useState(false);
  const [cacheMsg, setCacheMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!locations.some((l) => l.id === leftId) && locations[0]) setLeftId(locations[0].id);
    if (!locations.some((l) => l.id === rightId)) setRightId((locations[1] ?? locations[0])?.id ?? '');
  }, [locations, leftId, rightId]);

  useEffect(() => {
    if (!compareOpen || locations.length < 2) return;
    const leftLoc = locations.find((l) => l.id === leftId);
    const rightLoc = locations.find((l) => l.id === rightId);
    if (!leftLoc || !rightLoc) return;

    let cancelled = false;
    setCompareLoading(true);
    Promise.all([getCachedOrFetchBundle(leftLoc), getCachedOrFetchBundle(rightLoc)])
      .then(([left, right]) => {
        if (!cancelled) setCompareData({ left, right });
      })
      .finally(() => {
        if (!cancelled) setCompareLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [compareOpen, leftId, rightId, locations, getCachedOrFetchBundle]);

  const handleClearCache = async () => {
    const removed = await clearCache();
    setCacheMsg(`Cleared ${removed} saved forecast${removed === 1 ? '' : 's'}.`);
    setTimeout(() => setCacheMsg(null), 3500);
  };

  const leftLoc = locations.find((l) => l.id === leftId);
  const rightLoc = locations.find((l) => l.id === rightId);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.screenTitle, { color: theme.text }]}>Cities & settings</Text>
          <Text style={[styles.screenSub, { color: theme.textSecondary }]}>
            {locations.length} saved · Batched low-battery updates
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={() => refreshSummaries()}
            style={[styles.iconBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <IconRefresh size={16} color={theme.text} />
          </Pressable>
          <Pressable
            onPress={onOpenSearch}
            style={[styles.iconBtn, { backgroundColor: theme.accent }]}
          >
            <IconSearch size={16} color="#0D1724" />
          </Pressable>
        </View>
      </View>

      {/* GPS CTA */}
      <Pressable
        onPress={async () => {
          const ok = await locateCurrentGps(true);
          if (ok) onSelectCity();
        }}
        disabled={gpsLoading}
        style={[
          styles.gpsCard,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        {gpsLoading ? (
          <ActivityIndicator size="small" color={theme.accent} />
        ) : (
          <IconGps size={18} color={theme.accent} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={[styles.gpsTitle, { color: theme.text }]}>
            {gpsLoading ? 'Getting GPS coordinates...' : 'Track my current location'}
          </Text>
          <Text style={[styles.gpsSub, { color: theme.textSecondary }]}>
            Balanced power mode for low battery & CPU usage
          </Text>
        </View>
      </Pressable>

      {gpsError ? (
        <Pressable
          onPress={dismissGpsError}
          style={[styles.errBox, { borderColor: DATA_COLORS.danger }]}
        >
          <Text style={{ color: '#F6C0C0', fontSize: 12.5 }}>{gpsError}</Text>
        </Pressable>
      ) : null}

      {/* Saved Locations List */}
      <View style={{ gap: 10, marginTop: 14 }}>
        {locations.map((loc: SavedLocation, idx: number) => {
          const s = summaries[loc.id];
          const isActive = loc.id === activeLocation.id;
          return (
            <SurfaceCard
              key={loc.id}
              elevated={isActive}
              style={{
                borderColor: isActive ? theme.accent : theme.border,
                padding: 13,
              }}
              onPress={() => {
                selectLocation(loc.id);
                onSelectCity();
              }}
            >
              <View style={styles.cityTop}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {loc.isCurrentGps ? <IconGps size={13} color={theme.accent} /> : null}
                    <Text numberOfLines={1} style={[styles.cityName, { color: theme.text }]}>
                      {loc.name}
                    </Text>
                    {isActive ? (
                      <View style={[styles.activeBadge, { backgroundColor: theme.accentSoft }]}>
                        <Text style={[styles.activeBadgeTxt, { color: theme.accent }]}>Active</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text numberOfLines={1} style={[styles.cityMeta, { color: theme.textSecondary }]}>
                    {[
                      loc.admin1 && loc.admin1 !== loc.name ? loc.admin1 : null,
                      loc.country,
                      s ? formatLocalCityTime(s.utcOffsetSeconds, settings.timeFormat) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>

                {s ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <WeatherCodeIcon code={s.weatherCode} isDay={s.isDay} size={28} color={theme.text} />
                    <Text style={[styles.cityTemp, { color: theme.text }]}>
                      {formatTemp(s.temperature, settings.tempUnit)}
                    </Text>
                  </View>
                ) : (
                  <Text style={{ color: theme.textMuted, fontSize: 13 }}>--</Text>
                )}
              </View>

              <View style={styles.cityBottom}>
                <Text style={[styles.cityStats, { color: theme.textMuted }]}>
                  {s
                    ? `H:${formatTemp(s.tempMax, settings.tempUnit)}  L:${formatTemp(s.tempMin, settings.tempUnit)}  ·  Rain ${Math.round(s.precipProb)}%  ·  ${Math.round(s.humidity)}% RH`
                    : `${loc.latitude.toFixed(2)}°, ${loc.longitude.toFixed(2)}°`}
                </Text>

                <View style={styles.cityActions}>
                  {idx > 0 ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        moveLocation(loc.id, 'up');
                      }}
                      hitSlop={6}
                      style={[styles.tinyBtn, { backgroundColor: 'rgba(255,255,255,0.08)' }]}
                    >
                      <Text style={{ color: theme.text, fontSize: 12 }}>↑</Text>
                    </Pressable>
                  ) : null}
                  {idx < locations.length - 1 ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        moveLocation(loc.id, 'down');
                      }}
                      hitSlop={6}
                      style={[styles.tinyBtn, { backgroundColor: 'rgba(255,255,255,0.08)' }]}
                    >
                      <Text style={{ color: theme.text, fontSize: 12 }}>↓</Text>
                    </Pressable>
                  ) : null}
                  {locations.length > 1 ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        removeLocation(loc.id);
                      }}
                      hitSlop={6}
                      style={[styles.tinyBtn, { backgroundColor: 'rgba(232,107,107,0.16)' }]}
                    >
                      <IconClose size={12} color="#F2A0A0" />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </SurfaceCard>
          );
        })}
      </View>

      {/* Side-by-Side Compare */}
      {locations.length >= 2 ? (
        <SurfaceCard style={{ marginTop: 18 }}>
          <Pressable
            onPress={() => setCompareOpen((o) => !o)}
            style={styles.compareHeader}
          >
            <View>
              <Text style={[styles.sectionHead, { color: theme.text }]}>
                Compare two locations
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                Side-by-side weather, wind, UV & air quality
              </Text>
            </View>
            <Text style={{ color: theme.accent, fontWeight: '600', fontSize: 13 }}>
              {compareOpen ? 'Hide' : 'Open'}
            </Text>
          </Pressable>

          {compareOpen ? (
            <View style={{ marginTop: 12, gap: 10 }}>
              <View style={styles.pickerRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {locations.map((l) => (
                    <Pressable
                      key={`L-${l.id}`}
                      onPress={() => setLeftId(l.id)}
                      style={[
                        styles.pickChip,
                        {
                          backgroundColor: leftId === l.id ? theme.accentSoft : 'rgba(0,0,0,0.16)',
                          borderColor: leftId === l.id ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: leftId === l.id ? theme.accent : theme.textSecondary, fontSize: 12 }}>
                        A: {l.name}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
              <View style={styles.pickerRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {locations.map((l) => (
                    <Pressable
                      key={`R-${l.id}`}
                      onPress={() => setRightId(l.id)}
                      style={[
                        styles.pickChip,
                        {
                          backgroundColor: rightId === l.id ? 'rgba(92,200,184,0.18)' : 'rgba(0,0,0,0.16)',
                          borderColor: rightId === l.id ? DATA_COLORS.wind : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: rightId === l.id ? DATA_COLORS.wind : theme.textSecondary, fontSize: 12 }}>
                        B: {l.name}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              {compareLoading ? (
                <ActivityIndicator color={theme.accent} style={{ marginVertical: 14 }} />
              ) : compareData.left && compareData.right ? (
                <View style={styles.compareTable}>
                  <CompareRow
                    label="Metric"
                    a={leftLoc?.name ?? 'A'}
                    b={rightLoc?.name ?? 'B'}
                    header
                  />
                  <CompareRow
                    label="Temperature"
                    a={formatTemp(compareData.left.current.temperature, settings.tempUnit, true)}
                    b={formatTemp(compareData.right.current.temperature, settings.tempUnit, true)}
                  />
                  <CompareRow
                    label="Feels like"
                    a={formatTemp(compareData.left.current.apparentTemperature, settings.tempUnit, true)}
                    b={formatTemp(compareData.right.current.apparentTemperature, settings.tempUnit, true)}
                  />
                  <CompareRow
                    label="Humidity"
                    a={`${Math.round(compareData.left.current.relativeHumidity)}%`}
                    b={`${Math.round(compareData.right.current.relativeHumidity)}%`}
                  />
                  <CompareRow
                    label="Wind"
                    a={formatWind(compareData.left.current.windSpeed, settings.windUnit)}
                    b={formatWind(compareData.right.current.windSpeed, settings.windUnit)}
                  />
                  <CompareRow
                    label="Pressure"
                    a={formatPressure(compareData.left.current.pressureMsl, settings.pressureUnit)}
                    b={formatPressure(compareData.right.current.pressureMsl, settings.pressureUnit)}
                  />
                  <CompareRow
                    label="UV index"
                    a={compareData.left.current.uvIndex.toFixed(1)}
                    b={compareData.right.current.uvIndex.toFixed(1)}
                  />
                  <CompareRow
                    label="Rain today"
                    a={formatPrecip(compareData.left.daily[0]?.precipSum ?? 0, settings.precipUnit)}
                    b={formatPrecip(compareData.right.daily[0]?.precipSum ?? 0, settings.precipUnit)}
                  />
                  <CompareRow
                    label="US AQI"
                    a={`${compareData.left.airQuality?.usAqi != null ? Math.round(compareData.left.airQuality.usAqi) : '--'}`}
                    b={`${compareData.right.airQuality?.usAqi != null ? Math.round(compareData.right.airQuality.usAqi) : '--'}`}
                  />
                  <CompareRow
                    label="Daylight"
                    a={formatDuration(compareData.left.daily[0]?.daylightDuration ?? 0)}
                    b={formatDuration(compareData.right.daily[0]?.daylightDuration ?? 0)}
                    last
                  />
                </View>
              ) : null}
            </View>
          ) : null}
        </SurfaceCard>
      ) : null}

      {/* Settings */}
      <Text style={[styles.settingsHeading, { color: theme.text }]}>Settings & performance</Text>

      <SurfaceCard style={{ gap: 14 }}>
        <View>
          <Text style={[styles.settingLabel, { color: theme.text }]}>
            Performance mode {isLiteMode ? '(Lite active)' : ''}
          </Text>
          <Text style={[styles.settingHint, { color: theme.textMuted }]}>
            Lite reduces radar tiles to 1×1, hides secondary sparklines, and trims list length for older CPUs.
          </Text>
          <SegmentedTabs<PerformanceMode>
            compact
            items={[
              { key: 'auto', label: 'Auto' },
              { key: 'full', label: 'Full' },
              { key: 'lite', label: 'Lite (Low CPU)' },
            ]}
            selected={settings.performanceMode}
            onSelect={(v) => updateSettings({ performanceMode: v })}
          />
        </View>

        <View>
          <Text style={[styles.settingLabel, { color: theme.text }]}>Temperature</Text>
          <SegmentedTabs<TempUnit>
            compact
            items={[
              { key: 'C', label: 'Celsius (°C)' },
              { key: 'F', label: 'Fahrenheit (°F)' },
            ]}
            selected={settings.tempUnit}
            onSelect={(v) => updateSettings({ tempUnit: v })}
          />
        </View>

        <View>
          <Text style={[styles.settingLabel, { color: theme.text }]}>Wind speed</Text>
          <SegmentedTabs<WindUnit>
            compact
            items={[
              { key: 'kmh', label: 'km/h' },
              { key: 'mph', label: 'mph' },
              { key: 'ms', label: 'm/s' },
              { key: 'kt', label: 'kt' },
            ]}
            selected={settings.windUnit}
            onSelect={(v) => updateSettings({ windUnit: v })}
          />
        </View>

        <View>
          <Text style={[styles.settingLabel, { color: theme.text }]}>Pressure</Text>
          <SegmentedTabs<PressureUnit>
            compact
            items={[
              { key: 'hPa', label: 'hPa' },
              { key: 'inHg', label: 'inHg' },
              { key: 'mmHg', label: 'mmHg' },
            ]}
            selected={settings.pressureUnit}
            onSelect={(v) => updateSettings({ pressureUnit: v })}
          />
        </View>

        <View style={styles.splitSetting}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingLabel, { color: theme.text }]}>Precipitation</Text>
            <SegmentedTabs<PrecipUnit>
              compact
              items={[
                { key: 'mm', label: 'mm' },
                { key: 'in', label: 'in' },
              ]}
              selected={settings.precipUnit}
              onSelect={(v) => updateSettings({ precipUnit: v })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingLabel, { color: theme.text }]}>Distance</Text>
            <SegmentedTabs<DistanceUnit>
              compact
              items={[
                { key: 'km', label: 'km' },
                { key: 'mi', label: 'mi' },
              ]}
              selected={settings.distanceUnit}
              onSelect={(v) => updateSettings({ distanceUnit: v })}
            />
          </View>
        </View>

        <View style={styles.splitSetting}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingLabel, { color: theme.text }]}>Clock format</Text>
            <SegmentedTabs<TimeFormat>
              compact
              items={[
                { key: '24h', label: '24-hour' },
                { key: '12h', label: '12-hour' },
              ]}
              selected={settings.timeFormat}
              onSelect={(v) => updateSettings({ timeFormat: v })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingLabel, { color: theme.text }]}>AQI standard</Text>
            <SegmentedTabs<AqiStandard>
              compact
              items={[
                { key: 'us', label: 'US' },
                { key: 'eu', label: 'EU' },
              ]}
              selected={settings.aqiStandard}
              onSelect={(v) => updateSettings({ aqiStandard: v })}
            />
          </View>
        </View>

        <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: 12 }}>
          <DataRow label="Weather source" value="Open-Meteo (Live)" />
          <DataRow label="Radar source" value="RainViewer Tiles" last />
          <Pressable
            onPress={handleClearCache}
            style={[
              styles.clearBtn,
              { borderColor: theme.border, backgroundColor: 'rgba(255,255,255,0.06)' },
            ]}
          >
            <Text style={{ color: theme.text, fontWeight: '600', fontSize: 13 }}>
              Clear cached forecasts
            </Text>
          </Pressable>
          {cacheMsg ? (
            <Text style={{ color: DATA_COLORS.good, fontSize: 12, textAlign: 'center', marginTop: 6 }}>
              {cacheMsg}
            </Text>
          ) : null}
        </View>
      </SurfaceCard>
    </ScrollView>
  );
}

function CompareRow({
  label,
  a,
  b,
  header = false,
  last = false,
}: {
  label: string;
  a: string;
  b: string;
  header?: boolean;
  last?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.cmpRow,
        !last ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border } : null,
      ]}
    >
      <Text style={[styles.cmpLabel, { color: header ? theme.textMuted : theme.textSecondary }]}>
        {label}
      </Text>
      <Text
        numberOfLines={1}
        style={[
          styles.cmpVal,
          { color: header ? theme.accent : theme.text, fontWeight: header ? '700' : '600' },
        ]}
      >
        {a}
      </Text>
      <Text
        numberOfLines={1}
        style={[
          styles.cmpVal,
          { color: header ? DATA_COLORS.wind : theme.text, fontWeight: header ? '700' : '600' },
        ]}
      >
        {b}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  screenTitle: {
    fontSize: 25,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  screenSub: {
    fontSize: 13,
    marginTop: 2,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  gpsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  gpsTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  gpsSub: {
    fontSize: 12,
    marginTop: 1,
  },
  errBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: 'rgba(232,107,107,0.12)',
  },
  cityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cityName: {
    fontSize: 16,
    fontWeight: '600',
    flexShrink: 1,
  },
  activeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activeBadgeTxt: {
    fontSize: 10,
    fontWeight: '700',
  },
  cityMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  cityTemp: {
    fontSize: 26,
    fontWeight: '400',
    fontVariant: ['tabular-nums'],
  },
  cityBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 8,
  },
  cityStats: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
    flex: 1,
  },
  cityActions: {
    flexDirection: 'row',
    gap: 6,
  },
  tinyBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHead: {
    fontSize: 15,
    fontWeight: '600',
  },
  pickerRow: {
    flexDirection: 'row',
  },
  pickChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  compareTable: {
    marginTop: 4,
  },
  cmpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },
  cmpLabel: {
    flex: 1.1,
    fontSize: 12.5,
  },
  cmpVal: {
    flex: 1,
    fontSize: 12.5,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  settingsHeading: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 22,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  settingLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  settingHint: {
    fontSize: 11.5,
    marginBottom: 8,
    lineHeight: 16,
  },
  splitSetting: {
    flexDirection: 'row',
    gap: 10,
  },
  clearBtn: {
    marginTop: 10,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
});
