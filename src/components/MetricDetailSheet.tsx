import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSettings, useTheme } from '../context/AppContext';
import { DATA_COLORS } from '../theme/palettes';
import { MetricModalKey, WeatherBundle } from '../types/weather';
import {
  calcAirDensity,
  calcCloudBaseMeters,
  calcVpdKpa,
  calcWetBulbC,
  degreesToCompass,
  findCurrentHourlyIndex,
  getBeaufortScale,
  getHumidityComfort,
  getMoonPhase,
  getPressureTrend,
  getSunProgress,
  getUvInfo,
  getVisibilityLabel,
} from '../utils/physics';
import {
  convertTemp,
  convertWind,
  formatClockFromIso,
  formatDuration,
  formatHourLabel,
  formatPrecip,
  formatPressure,
  formatTemp,
  formatVisibility,
  formatWind,
  windUnitLabel,
} from '../utils/units';
import { MiniBarChart, MoonGlyph, MultiLineChart, ProgressMeter, SunArc, WindCompass } from './Charts';
import { BottomSheetModal, DataRow, SurfaceCard } from './Primitives';

export const MetricDetailSheet = React.memo(function MetricDetailSheet({
  metric,
  bundle,
  onClose,
}: {
  metric: MetricModalKey;
  bundle: WeatherBundle | null;
  onClose: () => void;
}) {
  const { settings } = useSettings();
  const theme = useTheme();

  if (!metric || !bundle) return null;

  const cur = bundle.current;
  const today = bundle.daily[0];
  const idx = findCurrentHourlyIndex(bundle);
  const next24 = bundle.hourly.slice(idx, idx + 24);
  const labels = next24.map((h) => formatHourLabel(h.time, settings.timeFormat));

  if (metric === 'wind') {
    const bf = getBeaufortScale(cur.windSpeed);
    const windVals = next24.map((h) => Math.round(convertWind(h.windSpeed, settings.windUnit)));
    const gustVals = next24.map((h) => Math.round(convertWind(h.windGusts, settings.windUnit)));
    return (
      <BottomSheetModal
        visible
        title="Wind & gusts"
        subtitle={`Beaufort ${bf.force} (${bf.label})`}
        onClose={onClose}
      >
        <View style={styles.centerTop}>
          <WindCompass degrees={cur.windDirection} size={118} ringColor={theme.border} textColor={theme.textSecondary} />
          <Text style={[styles.bigReadout, { color: theme.text }]}>
            {formatWind(cur.windSpeed, settings.windUnit)}
          </Text>
          <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
            From {degreesToCompass(cur.windDirection)} ({Math.round(cur.windDirection)}°) · {bf.description}
          </Text>
        </View>
        <SurfaceCard>
          <DataRow label="Sustained wind" value={formatWind(cur.windSpeed, settings.windUnit)} />
          <DataRow label="Current gusts" value={formatWind(cur.windGusts, settings.windUnit)} color={DATA_COLORS.warm} />
          <DataRow label="Today peak wind" value={today ? formatWind(today.windSpeedMax, settings.windUnit) : '--'} />
          <DataRow label="Today peak gusts" value={today ? formatWind(today.windGustsMax, settings.windUnit) : '--'} last />
        </SurfaceCard>
        <SurfaceCard>
          <Text style={[styles.cardHead, { color: theme.text }]}>Next 24 hours ({windUnitLabel(settings.windUnit)})</Text>
          <MultiLineChart
            series={[
              { values: windVals, color: DATA_COLORS.wind, label: 'Wind' },
              { values: gustVals, color: DATA_COLORS.warm, dashed: true, label: 'Gusts' },
            ]}
            labels={labels}
            textColor={theme.textMuted}
            minOverride={0}
          />
        </SurfaceCard>
      </BottomSheetModal>
    );
  }

  if (metric === 'uv') {
    const uv = getUvInfo(cur.uvIndex);
    const maxUv = Math.max(today?.uvIndexMax ?? 0, cur.uvIndex, 1);
    const uvVals = next24.slice(0, 16).map((h) => h.uvIndex);
    const uvLabels = next24.slice(0, 16).map((h) => formatHourLabel(h.time, settings.timeFormat));
    return (
      <BottomSheetModal visible title="UV index & radiation" subtitle={uv.label} onClose={onClose}>
        <SurfaceCard>
          <Text style={[styles.bigReadout, { color: uv.color }]}>{cur.uvIndex.toFixed(1)}</Text>
          <Text style={{ color: theme.textSecondary, fontSize: 13, marginBottom: 10 }}>{uv.advice}</Text>
          <ProgressMeter value={cur.uvIndex} max={12} color={uv.color} height={8} />
          <View style={styles.scaleRow}>
            <Text style={[styles.scaleText, { color: theme.textMuted }]}>0 Low</Text>
            <Text style={[styles.scaleText, { color: theme.textMuted }]}>6 High</Text>
            <Text style={[styles.scaleText, { color: theme.textMuted }]}>11+ Extreme</Text>
          </View>
        </SurfaceCard>
        <SurfaceCard>
          <DataRow label="Today peak UV" value={maxUv.toFixed(1)} color={getUvInfo(maxUv).color} />
          <DataRow
            label="Clear-sky UV now"
            value={bundle.airQuality?.uvIndexClearSky?.toFixed(1) ?? '--'}
          />
          <DataRow
            label="Solar energy today"
            value={today ? `${today.shortwaveRadiationSum.toFixed(1)} MJ/m²` : '--'}
          />
          <DataRow
            label="Evapotranspiration (ET₀)"
            value={today ? formatPrecip(today.et0Evapotranspiration, settings.precipUnit) : '--'}
            last
          />
        </SurfaceCard>
        <SurfaceCard>
          <Text style={[styles.cardHead, { color: theme.text }]}>Next 16 hours UV</Text>
          <MiniBarChart
            values={uvVals}
            labels={uvLabels}
            colors={uvVals.map((v) => getUvInfo(v).color)}
            maxOverride={Math.max(10, Math.ceil(maxUv))}
            textColor={theme.textMuted}
          />
        </SurfaceCard>
      </BottomSheetModal>
    );
  }

  if (metric === 'humidity') {
    const comfort = getHumidityComfort(cur.dewPoint);
    const wetBulb = calcWetBulbC(cur.temperature, cur.relativeHumidity);
    const vpd = calcVpdKpa(cur.temperature, cur.relativeHumidity);
    return (
      <BottomSheetModal visible title="Humidity & moisture" subtitle={comfort.label} onClose={onClose}>
        <SurfaceCard>
          <Text style={[styles.bigReadout, { color: comfort.color }]}>{Math.round(cur.relativeHumidity)}%</Text>
          <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{comfort.detail}</Text>
        </SurfaceCard>
        <SurfaceCard>
          <DataRow label="Dew point" value={formatTemp(cur.dewPoint, settings.tempUnit, true)} />
          <DataRow label="Wet-bulb temperature" value={formatTemp(wetBulb, settings.tempUnit, true)} subvalue="Stull empirical estimate" />
          <DataRow label="Vapor pressure deficit" value={`${vpd.toFixed(2)} kPa`} />
          <DataRow label="Estimated cloud base" value={`${calcCloudBaseMeters(cur.temperature, cur.dewPoint)} m`} last />
        </SurfaceCard>
        <SurfaceCard>
          <Text style={[styles.cardHead, { color: theme.text }]}>Humidity vs dew point (24h)</Text>
          <MultiLineChart
            series={[
              { values: next24.map((h) => h.humidity), color: DATA_COLORS.cool, label: 'Humidity %' },
              { values: next24.map((h) => convertTemp(h.dewPoint, settings.tempUnit)), color: DATA_COLORS.wind, dashed: true, label: `Dew point (°${settings.tempUnit})` },
            ]}
            labels={labels}
            textColor={theme.textMuted}
          />
        </SurfaceCard>
      </BottomSheetModal>
    );
  }

  if (metric === 'pressure') {
    const pt = getPressureTrend(bundle);
    const airDensity = calcAirDensity(cur.temperature, cur.pressureMsl, cur.relativeHumidity);
    return (
      <BottomSheetModal visible title="Barometric pressure" subtitle={pt.trend} onClose={onClose}>
        <SurfaceCard>
          <Text style={[styles.bigReadout, { color: theme.text }]}>
            {formatPressure(cur.pressureMsl, settings.pressureUnit)}
          </Text>
          <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{pt.note}</Text>
        </SurfaceCard>
        <SurfaceCard>
          <DataRow label="Mean sea-level (MSL)" value={formatPressure(cur.pressureMsl, settings.pressureUnit)} />
          <DataRow label="Surface pressure" value={formatPressure(cur.surfacePressure, settings.pressureUnit)} />
          <DataRow label="3-hour delta" value={`${pt.delta3h >= 0 ? '+' : ''}${pt.delta3h.toFixed(1)} hPa`} />
          <DataRow label="Moist air density" value={`${airDensity.toFixed(3)} kg/m³`} last />
        </SurfaceCard>
        <SurfaceCard>
          <Text style={[styles.cardHead, { color: theme.text }]}>24-hour pressure curve (hPa)</Text>
          <MultiLineChart
            series={[{ values: next24.map((h) => h.pressureMsl), color: DATA_COLORS.info, label: 'MSL hPa' }]}
            labels={labels}
            textColor={theme.textMuted}
          />
        </SurfaceCard>
      </BottomSheetModal>
    );
  }

  if (metric === 'visibility') {
    const vInfo = getVisibilityLabel(cur.visibility);
    return (
      <BottomSheetModal visible title="Visibility & optical depth" subtitle={vInfo.label} onClose={onClose}>
        <SurfaceCard>
          <Text style={[styles.bigReadout, { color: vInfo.color }]}>
            {formatVisibility(cur.visibility, settings.distanceUnit)}
          </Text>
          <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
            Horizontal sight range calculated from boundary-layer moisture and aerosols.
          </Text>
        </SurfaceCard>
        <SurfaceCard>
          <Text style={[styles.cardHead, { color: theme.text }]}>Next 24 hours (km)</Text>
          <MultiLineChart
            series={[{ values: next24.map((h) => h.visibility / 1000), color: vInfo.color }]}
            labels={labels}
            unit="k"
            textColor={theme.textMuted}
            minOverride={0}
          />
        </SurfaceCard>
      </BottomSheetModal>
    );
  }

  if (metric === 'clouds') {
    const curHour = bundle.hourly[idx];
    const cloudBase = calcCloudBaseMeters(cur.temperature, cur.dewPoint);
    return (
      <BottomSheetModal visible title="Cloud cover & layers" subtitle={`${Math.round(cur.cloudCover)}% total sky`} onClose={onClose}>
        <SurfaceCard style={{ gap: 10 }}>
          <View>
            <DataRow label="High clouds (>6 km)" value={`${Math.round(curHour?.cloudCoverHigh ?? 0)}%`} last />
            <ProgressMeter value={curHour?.cloudCoverHigh ?? 0} max={100} color={DATA_COLORS.cloudHigh} height={8} />
          </View>
          <View>
            <DataRow label="Mid clouds (2–6 km)" value={`${Math.round(curHour?.cloudCoverMid ?? 0)}%`} last />
            <ProgressMeter value={curHour?.cloudCoverMid ?? 0} max={100} color={DATA_COLORS.cloudMid} height={8} />
          </View>
          <View>
            <DataRow label="Low clouds (<2 km)" value={`${Math.round(curHour?.cloudCoverLow ?? 0)}%`} last />
            <ProgressMeter value={curHour?.cloudCoverLow ?? 0} max={100} color={DATA_COLORS.cloudLow} height={8} />
          </View>
        </SurfaceCard>
        <SurfaceCard>
          <DataRow label="Estimated cloud base (LCL)" value={`${cloudBase.toLocaleString()} m`} />
          <DataRow label="CAPE instability now" value={`${Math.round(curHour?.cape ?? 0)} J/kg`} last />
        </SurfaceCard>
      </BottomSheetModal>
    );
  }

  if (metric === 'rain') {
    const rainVals = next24.map((h) => h.precipitation);
    const probVals = next24.map((h) => h.precipProbability);
    return (
      <BottomSheetModal
        visible
        title="Precipitation breakdown"
        subtitle={today ? `${today.precipProbMax}% max chance today` : undefined}
        onClose={onClose}
      >
        <SurfaceCard>
          <DataRow label="Total today" value={today ? formatPrecip(today.precipSum, settings.precipUnit) : '--'} color={DATA_COLORS.rain} />
          <DataRow label="Rain" value={today ? formatPrecip(today.rainSum, settings.precipUnit) : '--'} />
          <DataRow label="Showers" value={today ? formatPrecip(today.showersSum, settings.precipUnit) : '--'} />
          <DataRow label="Snowfall" value={today ? formatPrecip(today.snowfallSum, settings.precipUnit) : '--'} />
          <DataRow label="Rain hours today" value={today ? `${today.precipHours.toFixed(0)} hrs` : '--'} last />
        </SurfaceCard>
        <SurfaceCard>
          <Text style={[styles.cardHead, { color: theme.text }]}>Hourly volume (mm)</Text>
          <MiniBarChart values={rainVals} labels={labels} color={DATA_COLORS.rain} textColor={theme.textMuted} />
        </SurfaceCard>
        <SurfaceCard>
          <Text style={[styles.cardHead, { color: theme.text }]}>Precipitation probability (%)</Text>
          <MultiLineChart
            series={[{ values: probVals, color: DATA_COLORS.cool }]}
            labels={labels}
            unit="%"
            minOverride={0}
            maxOverride={100}
            textColor={theme.textMuted}
          />
        </SurfaceCard>
      </BottomSheetModal>
    );
  }

  if (metric === 'sun' && today) {
    const sp = getSunProgress(cur.time, today.sunrise, today.sunset);
    return (
      <BottomSheetModal visible title="Solar path & daylight" subtitle={formatDuration(today.daylightDuration) + ' of daylight'} onClose={onClose}>
        <SurfaceCard>
          <SunArc progress={sp.progress} isDaytime={sp.isDaytime} textColor={theme.textMuted} accentColor="#F5C45E" />
          <View style={styles.scaleRow}>
            <Text style={[styles.scaleText, { color: theme.text }]}>
              Rise {formatClockFromIso(today.sunrise, settings.timeFormat)}
            </Text>
            <Text style={[styles.scaleText, { color: theme.text }]}>
              Set {formatClockFromIso(today.sunset, settings.timeFormat)}
            </Text>
          </View>
        </SurfaceCard>
        <SurfaceCard>
          <DataRow label="Morning golden hour" value={sp.goldenMorning} color="#F2B880" />
          <DataRow label="Evening golden hour" value={sp.goldenEvening} color="#F2B880" />
          <DataRow label="Expected sunshine" value={formatDuration(today.sunshineDuration)} />
          <DataRow label="Shortwave radiation sum" value={`${today.shortwaveRadiationSum.toFixed(1)} MJ/m²`} last />
        </SurfaceCard>
      </BottomSheetModal>
    );
  }

  const moon = getMoonPhase(new Date());
  return (
    <BottomSheetModal visible title="Moon phase" subtitle={moon.name} onClose={onClose}>
      <SurfaceCard style={{ alignItems: 'center', gap: 10, paddingVertical: 20 }}>
        <MoonGlyph phase={moon.phase} size={86} />
        <Text style={[styles.bigReadout, { color: theme.text }]}>{moon.illumination}%</Text>
        <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
          {moon.name} · {moon.isWaxing ? 'Waxing (growing)' : 'Waning (shrinking)'}
        </Text>
      </SurfaceCard>
      <SurfaceCard>
        <DataRow label="Cycle progress" value={`${Math.round(moon.phase * 100)}%`} />
        <DataRow label="Lunar day" value={`Day ${(moon.phase * 29.53).toFixed(1)} of 29.5`} last />
      </SurfaceCard>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  centerTop: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  bigReadout: {
    fontSize: 34,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.8,
  },
  cardHead: {
    fontSize: 13.5,
    fontWeight: '600',
    marginBottom: 8,
  },
  scaleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  scaleText: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
});
