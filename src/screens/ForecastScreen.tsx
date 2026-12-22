import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MiniBarChart, MultiLineChart } from '../components/Charts';
import { IconChevron, IconDroplet, WeatherCodeIcon } from '../components/Icons';
import { DataRow, SegmentedTabs, SurfaceCard } from '../components/Primitives';
import { getWeatherInfo } from '../constants/weatherCodes';
import { useLocations, useSettings, useTheme, useWeather } from '../context/AppContext';
import { DATA_COLORS } from '../theme/palettes';
import { degreesToCompass, findCurrentHourlyIndex } from '../utils/physics';
import {
  convertTemp,
  convertWind,
  formatClockFromIso,
  formatDateShort,
  formatDayLabel,
  formatDuration,
  formatHourLabel,
  formatPrecip,
  formatTemp,
  formatWind,
  windUnitLabel,
} from '../utils/units';

type ForecastMode = '14day' | '72hour' | 'charts';

export function ForecastScreen() {
  const theme = useTheme();
  const { settings, isLiteMode } = useSettings();
  const { activeLocation } = useLocations();
  const { bundle, refreshing, refreshWeather } = useWeather();

  const [mode, setMode] = useState<ForecastMode>('14day');
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const curIdx = useMemo(() => (bundle ? findCurrentHourlyIndex(bundle) : 0), [bundle]);
  const next72 = useMemo(
    () => (bundle ? bundle.hourly.slice(curIdx, curIdx + (isLiteMode ? 48 : 72)) : []),
    [bundle, curIdx, isLiteMode]
  );

  // Sample every 3 hours for ultra-clean, low-node SVG charts on low-CPU phones
  const sampled = useMemo(() => next72.filter((_, i) => i % 3 === 0), [next72]);

  if (!bundle) {
    return (
      <View style={[styles.empty, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.textSecondary }}>Load a location on Today to inspect forecasts.</Text>
      </View>
    );
  }

  const globalMin = Math.min(...bundle.daily.map((d) => d.tempMin));
  const globalMax = Math.max(...bundle.daily.map((d) => d.tempMax));
  const globalSpan = Math.max(1, globalMax - globalMin);

  const sampleLabels = sampled.map((h, i) =>
    i === 0 ? 'Now' : formatHourLabel(h.time, settings.timeFormat)
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => refreshWeather(true)}
          tintColor={theme.accent}
        />
      }
    >
      <Text style={[styles.screenTitle, { color: theme.text }]}>Forecast</Text>
      <Text style={[styles.screenSub, { color: theme.textSecondary }]}>
        {activeLocation.name} · 14-day outlook & meteorological trends
      </Text>

      <View style={{ marginVertical: 14 }}>
        <SegmentedTabs<ForecastMode>
          items={[
            { key: '14day', label: '14-Day' },
            { key: '72hour', label: isLiteMode ? '48-Hour' : '72-Hour' },
            { key: 'charts', label: 'Charts' },
          ]}
          selected={mode}
          onSelect={setMode}
        />
      </View>

      {mode === '14day' ? (
        <View style={{ gap: 8 }}>
          {bundle.daily.map((day, i) => {
            const isOpen = expandedDate === day.date;
            const info = getWeatherInfo(day.weatherCode);
            const leftPct = ((day.tempMin - globalMin) / globalSpan) * 100;
            const widthPct = Math.max(7, ((day.tempMax - day.tempMin) / globalSpan) * 100);
            const dayHours = isOpen
              ? bundle.hourly.filter((h) => h.time.startsWith(day.date))
              : [];

            return (
              <SurfaceCard key={day.date} style={{ padding: 0, overflow: 'hidden' }}>
                <Pressable
                  onPress={() => setExpandedDate(isOpen ? null : day.date)}
                  style={styles.dayHeader}
                >
                  <View style={{ width: 78 }}>
                    <Text style={[styles.dayTitle, { color: theme.text }]}>
                      {formatDayLabel(day.date, i)}
                    </Text>
                    <Text style={[styles.dayDate, { color: theme.textMuted }]}>
                      {formatDateShort(day.date)}
                    </Text>
                  </View>

                  <View style={styles.dayIconCol}>
                    <WeatherCodeIcon code={day.weatherCode} isDay size={24} color={theme.text} />
                    {day.precipProbMax >= 15 ? (
                      <Text style={styles.rainProb}>{Math.round(day.precipProbMax)}%</Text>
                    ) : null}
                  </View>

                  <Text style={[styles.tempLow, { color: theme.textMuted }]}>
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
                  <Text style={[styles.tempHigh, { color: theme.text }]}>
                    {formatTemp(day.tempMax, settings.tempUnit)}
                  </Text>
                  <IconChevron
                    size={14}
                    color={theme.textMuted}
                    direction={isOpen ? 'up' : 'down'}
                  />
                </Pressable>

                {isOpen ? (
                  <View
                    style={[
                      styles.accordionBody,
                      { borderTopColor: theme.border, backgroundColor: 'rgba(0,0,0,0.14)' },
                    ]}
                  >
                    <Text style={[styles.condNote, { color: theme.textSecondary }]}>
                      {info.label} · Feels {formatTemp(day.apparentTempMin, settings.tempUnit)} to{' '}
                      {formatTemp(day.apparentTempMax, settings.tempUnit)}
                    </Text>

                    <DataRow
                      label="Precipitation"
                      value={formatPrecip(day.precipSum, settings.precipUnit)}
                      subvalue={`${day.precipProbMax}% max · ${day.precipHours.toFixed(0)}h wet`}
                      color={day.precipSum > 0 ? DATA_COLORS.rain : theme.text}
                    />
                    <DataRow
                      label="Wind & gusts"
                      value={`${formatWind(day.windSpeedMax, settings.windUnit)} / ${formatWind(day.windGustsMax, settings.windUnit)}`}
                      subvalue={`Dominant ${degreesToCompass(day.windDirectionDominant)}`}
                    />
                    <DataRow
                      label="UV max & solar"
                      value={`UV ${day.uvIndexMax.toFixed(1)}`}
                      subvalue={`${day.shortwaveRadiationSum.toFixed(1)} MJ/m²`}
                    />
                    <DataRow
                      label="Daylight & sunshine"
                      value={`${formatClockFromIso(day.sunrise, settings.timeFormat)} – ${formatClockFromIso(day.sunset, settings.timeFormat)}`}
                      subvalue={`${formatDuration(day.sunshineDuration)} bright sun`}
                    />
                    <DataRow
                      label="Evapotranspiration (ET₀)"
                      value={formatPrecip(day.et0Evapotranspiration, settings.precipUnit)}
                      last={dayHours.length === 0}
                    />

                    {dayHours.length >= 6 ? (
                      <View style={{ marginTop: 8 }}>
                        <Text style={[styles.miniHead, { color: theme.textMuted }]}>
                          24-hour temperature curve (°{settings.tempUnit})
                        </Text>
                        <MultiLineChart
                          series={[
                            {
                              values: dayHours.filter((_, k) => k % 2 === 0).map((h) => convertTemp(h.temperature, settings.tempUnit)),
                              color: theme.accent,
                            },
                          ]}
                          labels={dayHours
                            .filter((_, k) => k % 2 === 0)
                            .map((h) => formatHourLabel(h.time, settings.timeFormat))}
                          unit="°"
                          height={96}
                          textColor={theme.textMuted}
                        />
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </SurfaceCard>
            );
          })}
        </View>
      ) : null}

      {mode === '72hour' ? (
        <SurfaceCard style={{ paddingVertical: 6 }}>
          {next72.map((h, i) => {
            const info = getWeatherInfo(h.weatherCode);
            return (
              <View
                key={h.time}
                style={[
                  styles.hourRow,
                  i < next72.length - 1
                    ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }
                    : null,
                ]}
              >
                <View style={{ width: 64 }}>
                  <Text style={[styles.hourTime, { color: theme.text }]}>
                    {i === 0 ? 'Now' : formatHourLabel(h.time, settings.timeFormat)}
                  </Text>
                  <Text style={[styles.hourDay, { color: theme.textMuted }]}>
                    {formatDateShort(h.time.slice(0, 10))}
                  </Text>
                </View>

                <WeatherCodeIcon code={h.weatherCode} isDay={h.isDay} size={22} color={theme.text} />

                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text numberOfLines={1} style={[styles.hourCond, { color: theme.textSecondary }]}>
                    {info.shortLabel}
                  </Text>
                  <Text style={[styles.hourSubMeta, { color: theme.textMuted }]}>
                    {Math.round(h.humidity)}% · {formatWind(h.windSpeed, settings.windUnit)} {degreesToCompass(h.windDirection)}
                  </Text>
                </View>

                {h.precipProbability >= 10 || h.precipitation > 0 ? (
                  <View style={styles.hourRain}>
                    <IconDroplet size={12} color={DATA_COLORS.rain} />
                    <Text style={styles.rainProb}>{Math.round(h.precipProbability)}%</Text>
                  </View>
                ) : null}

                <Text style={[styles.hourTemp, { color: theme.text }]}>
                  {formatTemp(h.temperature, settings.tempUnit)}
                </Text>
              </View>
            );
          })}
        </SurfaceCard>
      ) : null}

      {mode === 'charts' ? (
        <View style={{ gap: 12 }}>
          <SurfaceCard>
            <Text style={[styles.chartTitle, { color: theme.text }]}>
              Temperature vs Feels Like (°{settings.tempUnit})
            </Text>
            <MultiLineChart
              series={[
                { values: sampled.map((h) => convertTemp(h.temperature, settings.tempUnit)), color: theme.accent, label: 'Actual' },
                { values: sampled.map((h) => convertTemp(h.apparentTemperature, settings.tempUnit)), color: DATA_COLORS.warm, dashed: true, label: 'Feels like' },
              ]}
              labels={sampleLabels}
              unit="°"
              height={138}
              textColor={theme.textMuted}
            />
          </SurfaceCard>

          <SurfaceCard>
            <Text style={[styles.chartTitle, { color: theme.text }]}>
              Precipitation probability (%)
            </Text>
            <MiniBarChart
              values={sampled.map((h) => h.precipProbability)}
              labels={sampleLabels}
              color={DATA_COLORS.rain}
              maxOverride={100}
              height={102}
              textColor={theme.textMuted}
            />
          </SurfaceCard>

          <SurfaceCard>
            <Text style={[styles.chartTitle, { color: theme.text }]}>
              Wind vs gusts ({windUnitLabel(settings.windUnit)})
            </Text>
            <MultiLineChart
              series={[
                { values: sampled.map((h) => convertWind(h.windSpeed, settings.windUnit)), color: DATA_COLORS.wind, label: 'Wind' },
                { values: sampled.map((h) => convertWind(h.windGusts, settings.windUnit)), color: DATA_COLORS.warm, dashed: true, label: 'Gusts' },
              ]}
              labels={sampleLabels}
              minOverride={0}
              height={130}
              textColor={theme.textMuted}
            />
          </SurfaceCard>

          <SurfaceCard>
            <Text style={[styles.chartTitle, { color: theme.text }]}>
              Barometric pressure trend (hPa)
            </Text>
            <MultiLineChart
              series={[{ values: sampled.map((h) => h.pressureMsl), color: DATA_COLORS.info, label: 'MSL hPa' }]}
              labels={sampleLabels}
              height={122}
              textColor={theme.textMuted}
            />
          </SurfaceCard>

          <SurfaceCard>
            <Text style={[styles.chartTitle, { color: theme.text }]}>
              Cloud layers (%)
            </Text>
            <MultiLineChart
              series={[
                { values: sampled.map((h) => h.cloudCoverLow), color: DATA_COLORS.cloudLow, label: 'Low (<2km)' },
                { values: sampled.map((h) => h.cloudCoverMid), color: DATA_COLORS.cloudMid, label: 'Mid (2–6km)' },
                { values: sampled.map((h) => h.cloudCoverHigh), color: DATA_COLORS.cloudHigh, dashed: true, label: 'High (>6km)' },
              ]}
              labels={sampleLabels}
              unit="%"
              minOverride={0}
              maxOverride={100}
              showArea={false}
              height={130}
              textColor={theme.textMuted}
            />
          </SurfaceCard>

          <SurfaceCard>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={[styles.chartTitle, { color: theme.text, marginBottom: 0 }]}>
                Convective instability (CAPE)
              </Text>
              <Text style={{ color: theme.textSecondary, fontSize: 12, fontVariant: ['tabular-nums'] }}>
                Peak {Math.round(Math.max(...sampled.map((h) => h.cape), 0))} J/kg
              </Text>
            </View>
            <MiniBarChart
              values={sampled.map((h) => h.cape)}
              labels={sampleLabels}
              colors={sampled.map((h) =>
                h.cape >= 1500 ? DATA_COLORS.danger : h.cape >= 500 ? DATA_COLORS.warning : DATA_COLORS.cool
              )}
              maxOverride={Math.max(500, ...sampled.map((h) => h.cape))}
              height={96}
              textColor={theme.textMuted}
            />
            <Text style={[styles.chartNote, { color: theme.textMuted }]}>
              Scale max: {Math.max(500, Math.round(Math.max(...sampled.map((h) => h.cape), 0)))} J/kg · 500–1500 isolated storms · 1500+ strong
            </Text>
          </SurfaceCard>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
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
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 8,
  },
  dayTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  dayDate: {
    fontSize: 11,
    marginTop: 1,
  },
  dayIconCol: {
    width: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rainProb: {
    fontSize: 11,
    color: DATA_COLORS.rain,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  tempLow: {
    width: 30,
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
  tempHigh: {
    width: 30,
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  accordionBody: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  condNote: {
    fontSize: 12.5,
    marginBottom: 6,
  },
  miniHead: {
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 4,
  },
  hourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 6,
  },
  hourTime: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  hourDay: {
    fontSize: 10.5,
  },
  hourCond: {
    fontSize: 13,
    fontWeight: '500',
  },
  hourSubMeta: {
    fontSize: 11.5,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  hourRain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginRight: 4,
  },
  hourTemp: {
    width: 36,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  chartNote: {
    fontSize: 11,
    marginTop: 6,
  },
});
