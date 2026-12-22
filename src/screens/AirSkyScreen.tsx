import React, { useMemo } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MiniBarChart, MultiLineChart, ProgressMeter } from '../components/Charts';
import { DataRow, SegmentedTabs, SurfaceCard } from '../components/Primitives';
import { useLocations, useSettings, useTheme, useWeather } from '../context/AppContext';
import { DATA_COLORS } from '../theme/palettes';
import { AqiStandard } from '../types/weather';
import {
  calcAbsoluteHumidity,
  calcAirDensity,
  calcCloudBaseMeters,
  calcVpdKpa,
  calcWetBulbC,
  degreesToCompass,
  getAqiInfo,
  getUvInfo,
} from '../utils/physics';
import { formatHourLabel, formatTemp } from '../utils/units';

interface PollutantSpec {
  key: string;
  name: string;
  formula: string;
  value: number | null;
  limit: number;
  unit: string;
  note: string;
}

export function AirSkyScreen() {
  const theme = useTheme();
  const { settings, updateSettings } = useSettings();
  const { activeLocation } = useLocations();
  const { bundle, refreshing, refreshWeather } = useWeather();

  const aq = bundle?.airQuality ?? null;
  const standard = settings.aqiStandard;
  const mainAqi = standard === 'eu' ? aq?.europeanAqi ?? null : aq?.usAqi ?? null;
  const aqiInfo = useMemo(() => getAqiInfo(mainAqi, standard), [mainAqi, standard]);

  const hourlyAq = useMemo(() => {
    if (!aq?.hourly.length) return [];
    const curHour = aq.time.slice(0, 13);
    const idx = Math.max(0, aq.hourly.findIndex((h) => h.time.slice(0, 13) >= curHour));
    return aq.hourly.slice(idx, idx + 24);
  }, [aq]);

  if (!bundle) {
    return (
      <View style={[styles.empty, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.textSecondary }}>Load a location to inspect air quality & physics.</Text>
      </View>
    );
  }

  const cur = bundle.current;
  const pollutants: PollutantSpec[] = aq
    ? [
        { key: 'pm25', name: 'Fine particles', formula: 'PM2.5', value: aq.pm2_5, limit: 15, unit: 'µg/m³', note: 'WHO 24h guide: 15 µg/m³' },
        { key: 'pm10', name: 'Coarse dust', formula: 'PM10', value: aq.pm10, limit: 45, unit: 'µg/m³', note: 'WHO 24h guide: 45 µg/m³' },
        { key: 'o3', name: 'Ozone', formula: 'O₃', value: aq.ozone, limit: 100, unit: 'µg/m³', note: '8h guide: 100 µg/m³' },
        { key: 'no2', name: 'Nitrogen dioxide', formula: 'NO₂', value: aq.nitrogenDioxide, limit: 25, unit: 'µg/m³', note: 'Traffic & combustion indicator' },
        { key: 'so2', name: 'Sulphur dioxide', formula: 'SO₂', value: aq.sulphurDioxide, limit: 40, unit: 'µg/m³', note: 'Industrial emissions indicator' },
        { key: 'co', name: 'Carbon monoxide', formula: 'CO', value: aq.carbonMonoxide, limit: 4000, unit: 'µg/m³', note: 'WHO 24h guide: 4000 µg/m³' },
        { key: 'dust', name: 'Mineral dust', formula: 'Dust', value: aq.dust, limit: 100, unit: 'µg/m³', note: 'Airborne sand / soil aerosols' },
        { key: 'nh3', name: 'Ammonia', formula: 'NH₃', value: aq.ammonia, limit: 100, unit: 'µg/m³', note: 'Agricultural precursor gas' },
      ]
    : [];

  const pollenItems = aq
    ? [
        { label: 'Alder', value: aq.pollen.alder },
        { label: 'Birch', value: aq.pollen.birch },
        { label: 'Grass', value: aq.pollen.grass },
        { label: 'Mugwort', value: aq.pollen.mugwort },
        { label: 'Olive', value: aq.pollen.olive },
        { label: 'Ragweed', value: aq.pollen.ragweed },
      ]
    : [];
  const hasPollen = pollenItems.some((p) => p.value != null);

  const wetBulb = calcWetBulbC(cur.temperature, cur.relativeHumidity);
  const vpd = calcVpdKpa(cur.temperature, cur.relativeHumidity);
  const absHum = calcAbsoluteHumidity(cur.temperature, cur.relativeHumidity);
  const cloudBase = calcCloudBaseMeters(cur.temperature, cur.dewPoint);
  const airDensity = calcAirDensity(cur.temperature, cur.pressureMsl, cur.relativeHumidity);
  const uvInfo = getUvInfo(cur.uvIndex);

  const aqiSeries = hourlyAq.map((h) => (standard === 'eu' ? h.europeanAqi ?? 0 : h.usAqi ?? 0));
  const aqiColors = aqiSeries.map((v) => getAqiInfo(v, standard).color);
  const aqLabels = hourlyAq.map((h, i) => (i === 0 ? 'Now' : formatHourLabel(h.time, settings.timeFormat)));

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
      <Text style={[styles.screenTitle, { color: theme.text }]}>Air & atmosphere</Text>
      <Text style={[styles.screenSub, { color: theme.textSecondary }]}>
        {activeLocation.name} · Quality, UV, marine & physics
      </Text>

      <View style={{ marginVertical: 14 }}>
        <SegmentedTabs<AqiStandard>
          items={[
            { key: 'us', label: 'US AQI (EPA)' },
            { key: 'eu', label: 'European AQI' },
          ]}
          selected={standard}
          onSelect={(val) => updateSettings({ aqiStandard: val })}
        />
      </View>

      {/* AQI Hero */}
      <SurfaceCard style={{ marginBottom: 14 }}>
        <View style={styles.aqiTop}>
          <View>
            <Text style={[styles.aqiNum, { color: aqiInfo.color }]}>
              {mainAqi != null ? Math.round(mainAqi) : '--'}
            </Text>
            <Text style={[styles.aqiCat, { color: theme.text }]}>{aqiInfo.label}</Text>
          </View>
          <View style={{ flex: 1, paddingLeft: 16 }}>
            <Text style={[styles.aqiAdvice, { color: theme.textSecondary }]}>{aqiInfo.advice}</Text>
          </View>
        </View>
        <View style={{ marginTop: 12 }}>
          <ProgressMeter
            value={mainAqi ?? 0}
            max={aqiInfo.maxScale}
            color={aqiInfo.color}
            height={8}
          />
          <View style={styles.scaleRow}>
            <Text style={[styles.scaleTxt, { color: theme.textMuted }]}>Good</Text>
            <Text style={[styles.scaleTxt, { color: theme.textMuted }]}>Moderate</Text>
            <Text style={[styles.scaleTxt, { color: theme.textMuted }]}>Unhealthy</Text>
          </View>
        </View>

        {hourlyAq.length > 0 ? (
          <View style={{ marginTop: 16 }}>
            <Text style={[styles.cardHead, { color: theme.text }]}>
              Next 24h {standard.toUpperCase()} AQI trend
            </Text>
            <MiniBarChart
              values={aqiSeries}
              labels={aqLabels}
              colors={aqiColors}
              height={88}
              textColor={theme.textMuted}
            />
          </View>
        ) : null}
      </SurfaceCard>

      {/* Pollutants */}
      {pollutants.length > 0 ? (
        <SurfaceCard style={{ marginBottom: 14 }}>
          <Text style={[styles.cardHead, { color: theme.text, marginBottom: 10 }]}>
            Pollutants & particulates
          </Text>
          <View style={{ gap: 12 }}>
            {pollutants.map((p) => {
              const ratio = p.value != null ? p.value / p.limit : 0;
              const col =
                ratio > 1.5
                  ? DATA_COLORS.danger
                  : ratio > 1.0
                    ? DATA_COLORS.warning
                    : ratio > 0.65
                      ? DATA_COLORS.caution
                      : DATA_COLORS.good;
              return (
                <View key={p.key}>
                  <View style={styles.pollHeader}>
                    <Text style={[styles.pollName, { color: theme.text }]}>
                      {p.formula}{' '}
                      <Text style={{ color: theme.textMuted, fontWeight: '400' }}>
                        {p.name}
                      </Text>
                    </Text>
                    <Text style={[styles.pollVal, { color: p.value != null ? col : theme.textMuted }]}>
                      {p.value != null ? `${p.value.toFixed(p.value < 10 ? 1 : 0)} ${p.unit}` : 'N/A'}
                    </Text>
                  </View>
                  <ProgressMeter
                    value={p.value ?? 0}
                    max={p.limit * 2}
                    color={col}
                    height={5}
                  />
                  <Text style={[styles.pollNote, { color: theme.textMuted }]}>{p.note}</Text>
                </View>
              );
            })}
          </View>
        </SurfaceCard>
      ) : null}

      {/* UV & Clear Sky */}
      <SurfaceCard style={{ marginBottom: 14 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardHead, { color: theme.text }]}>UV & solar irradiance</Text>
          <Text style={{ color: uvInfo.color, fontWeight: '600', fontSize: 13 }}>
            UV {cur.uvIndex.toFixed(1)} · {uvInfo.label}
          </Text>
        </View>
        <Text style={[styles.subNote, { color: theme.textSecondary, marginBottom: 10 }]}>
          {uvInfo.advice}
        </Text>
        {hourlyAq.length > 0 ? (
          <MultiLineChart
            series={[
              {
                values: hourlyAq.slice(0, 18).map((h) => h.uvIndex ?? 0),
                color: DATA_COLORS.uv,
                label: 'Actual UV',
              },
              {
                values: hourlyAq.slice(0, 18).map((h) => h.uvIndexClearSky ?? 0),
                color: theme.textMuted,
                dashed: true,
                label: 'Clear-sky UV',
              },
            ]}
            labels={aqLabels.slice(0, 18)}
            minOverride={0}
            height={118}
            textColor={theme.textMuted}
          />
        ) : null}
      </SurfaceCard>

      {/* Pollen Tracker */}
      <SurfaceCard style={{ marginBottom: 14 }}>
        <Text style={[styles.cardHead, { color: theme.text, marginBottom: 6 }]}>
          Pollen counts (grains/m³)
        </Text>
        {hasPollen ? (
          <View style={styles.pollenGrid}>
            {pollenItems.map((p) => {
              const v = p.value;
              const col = v == null ? theme.textMuted : v >= 50 ? DATA_COLORS.danger : v >= 15 ? DATA_COLORS.caution : DATA_COLORS.good;
              return (
                <View
                  key={p.label}
                  style={[styles.pollenCell, { borderColor: theme.border, backgroundColor: 'rgba(0,0,0,0.14)' }]}
                >
                  <Text style={[styles.pollenLabel, { color: theme.textSecondary }]}>{p.label}</Text>
                  <Text style={[styles.pollenVal, { color: col }]}>
                    {v != null ? Math.round(v) : '—'}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={[styles.subNote, { color: theme.textMuted }]}>
            Regional pollen sensors are not currently broadcasting for {activeLocation.name}. Open-Meteo pollen coverage is strongest across Europe.
          </Text>
        )}
      </SurfaceCard>

      {/* Marine & Coastal */}
      {bundle.marine?.available ? (
        <SurfaceCard style={{ marginBottom: 14 }}>
          <Text style={[styles.cardHead, { color: theme.text, marginBottom: 4 }]}>
            Marine & coastal conditions
          </Text>
          <DataRow
            label="Sea surface temperature"
            value={
              bundle.marine.seaSurfaceTemperature != null
                ? formatTemp(bundle.marine.seaSurfaceTemperature, settings.tempUnit, true)
                : '--'
            }
            color={DATA_COLORS.cool}
          />
          <DataRow
            label="Wave height & period"
            value={
              bundle.marine.waveHeight != null
                ? `${bundle.marine.waveHeight.toFixed(2)} m · ${bundle.marine.wavePeriod?.toFixed(1) ?? '--'} s`
                : '--'
            }
          />
          <DataRow
            label="Wave direction"
            value={
              bundle.marine.waveDirection != null
                ? `${degreesToCompass(bundle.marine.waveDirection)} (${Math.round(bundle.marine.waveDirection)}°)`
                : '--'
            }
          />
          <DataRow
            label="Swell height & period"
            value={
              bundle.marine.swellWaveHeight != null
                ? `${bundle.marine.swellWaveHeight.toFixed(2)} m · ${bundle.marine.swellWavePeriod?.toFixed(1) ?? '--'} s`
                : '--'
            }
          />
          <DataRow
            label="Wind wave height"
            value={
              bundle.marine.windWaveHeight != null
                ? `${bundle.marine.windWaveHeight.toFixed(2)} m`
                : '--'
            }
            last
          />
        </SurfaceCard>
      ) : null}

      {/* Atmospheric Physics Lab */}
      <SurfaceCard>
        <Text style={[styles.cardHead, { color: theme.text, marginBottom: 4 }]}>
          Atmospheric physics
        </Text>
        <DataRow
          label="Wet-bulb temperature"
          value={formatTemp(wetBulb, settings.tempUnit, true)}
          subvalue="Evaporative cooling threshold"
        />
        <DataRow
          label="Vapor pressure deficit (VPD)"
          value={`${vpd.toFixed(2)} kPa`}
          subvalue={vpd < 0.8 ? 'Low drying power' : vpd < 1.6 ? 'Moderate drying' : 'High drying stress'}
        />
        <DataRow
          label="Absolute humidity"
          value={`${absHum.toFixed(1)} g/m³`}
          subvalue="Actual water mass per cubic meter"
        />
        <DataRow
          label="Cloud base estimate (LCL)"
          value={`${cloudBase.toLocaleString()} m`}
          subvalue="Lifting condensation level"
        />
        <DataRow
          label="Moist air density"
          value={`${airDensity.toFixed(3)} kg/m³`}
          subvalue="Affects drag, flight lift & wind power"
          last
        />
      </SurfaceCard>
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
  aqiTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  aqiNum: {
    fontSize: 48,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
    lineHeight: 52,
  },
  aqiCat: {
    fontSize: 16,
    fontWeight: '600',
  },
  aqiAdvice: {
    fontSize: 13,
    lineHeight: 19,
  },
  scaleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  scaleTxt: {
    fontSize: 10.5,
  },
  cardHead: {
    fontSize: 15,
    fontWeight: '600',
  },
  pollHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  pollName: {
    fontSize: 13,
    fontWeight: '600',
  },
  pollVal: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  pollNote: {
    fontSize: 11,
    marginTop: 3,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  subNote: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  pollenGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  pollenCell: {
    width: '31%',
    flexGrow: 1,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    alignItems: 'center',
  },
  pollenLabel: {
    fontSize: 11.5,
  },
  pollenVal: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
});
