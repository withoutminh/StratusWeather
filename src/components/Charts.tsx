import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Line,
  Path,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { DATA_COLORS } from '../theme/palettes';

/**
 * Low-CPU SVG charts:
 * - Coordinates rounded to 0.5px precision
 * - No per-frame animations or expensive SVG gradients
 * - React.memo on every chart component
 */

export interface LineSeries {
  values: number[];
  color: string;
  dashed?: boolean;
  label?: string;
}

export const MultiLineChart = React.memo(function MultiLineChart({
  series,
  labels,
  width = 320,
  height = 130,
  unit = '',
  textColor = '#9FB5CB',
  gridColor = 'rgba(255,255,255,0.1)',
  showArea = true,
  minOverride,
  maxOverride,
}: {
  series: LineSeries[];
  labels?: string[];
  width?: number;
  height?: number;
  unit?: string;
  textColor?: string;
  gridColor?: string;
  showArea?: boolean;
  minOverride?: number;
  maxOverride?: number;
}) {
  const padL = 34;
  const padR = 10;
  const padT = 12;
  const padB = labels ? 22 : 10;
  const innerW = Math.max(40, width - padL - padR);
  const innerH = Math.max(30, height - padT - padB);

  const computed = useMemo(() => {
    let min = minOverride ?? Infinity;
    let max = maxOverride ?? -Infinity;
    let count = 0;

    for (const s of series) {
      if (s.values.length > count) count = s.values.length;
      if (minOverride == null || maxOverride == null) {
        for (const v of s.values) {
          if (Number.isFinite(v)) {
            if (minOverride == null && v < min) min = v;
            if (maxOverride == null && v > max) max = v;
          }
        }
      }
    }

    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      min = 0;
      max = 10;
    }
    if (max - min < 1) {
      min -= 1;
      max += 1;
    } else {
      const margin = (max - min) * 0.1;
      if (minOverride == null) min -= margin;
      if (maxOverride == null) max += margin;
    }

    const xFor = (i: number) => padL + (count <= 1 ? 0 : (i / (count - 1)) * innerW);
    const yFor = (v: number) => padT + innerH - ((v - min) / (max - min)) * innerH;
    const r = (n: number) => Math.round(n * 2) / 2;

    const lines = series.map((s) => {
      const pts = s.values
        .map((v, i) => `${r(xFor(i))},${r(yFor(v))}`)
        .join(' ');
      let area = '';
      if (showArea && s.values.length > 1) {
        const firstX = r(xFor(0));
        const lastX = r(xFor(s.values.length - 1));
        const baseY = r(padT + innerH);
        area = `M${firstX},${baseY} L${s.values
          .map((v, i) => `${r(xFor(i))},${r(yFor(v))}`)
          .join(' L')} L${lastX},${baseY} Z`;
      }
      return { pts, area, color: s.color, dashed: s.dashed };
    });

    const ticks = [0, 0.5, 1].map((t) => ({
      y: r(padT + innerH * t),
      val: max - (max - min) * t,
    }));

    return { lines, ticks, count, xFor, r };
  }, [series, width, height, showArea, minOverride, maxOverride, innerW, innerH]);

  const xLabelIndices = useMemo(() => {
    const n = labels?.length ?? 0;
    if (n === 0) return new Set<number>();
    if (n <= 5) return new Set(Array.from({ length: n }, (_, i) => i));
    const maxLabels = 5;
    const set = new Set<number>();
    for (let k = 0; k < maxLabels; k++) {
      set.add(Math.round((k * (n - 1)) / (maxLabels - 1)));
    }
    return set;
  }, [labels]);

  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {computed.ticks.map((t, idx) => (
          <React.Fragment key={idx}>
            <Line
              x1={padL}
              y1={t.y}
              x2={width - padR}
              y2={t.y}
              stroke={gridColor}
              strokeWidth={1}
              strokeDasharray="3,4"
            />
            <SvgText
              x={padL - 6}
              y={t.y + 3.5}
              fill={textColor}
              fontSize={9.5}
              textAnchor="end"
            >
              {`${Math.round(t.val)}${unit}`}
            </SvgText>
          </React.Fragment>
        ))}

        {computed.lines.map((line, i) => (
          <React.Fragment key={i}>
            {showArea && i === 0 && line.area ? (
              <Path d={line.area} fill={line.color} fillOpacity={0.14} />
            ) : null}
            <Polyline
              points={line.pts}
              fill="none"
              stroke={line.color}
              strokeWidth={line.dashed ? 1.6 : 2.1}
              strokeDasharray={line.dashed ? '4,4' : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </React.Fragment>
        ))}

        {labels &&
          labels.map((lbl, i) => {
            if (!xLabelIndices.has(i)) return null;
            return (
              <SvgText
                key={i}
                x={computed.r(computed.xFor(i))}
                y={height - 5}
                fill={textColor}
                fontSize={9.5}
                textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'}
              >
                {lbl}
              </SvgText>
            );
          })}
      </Svg>

      {series.some((s) => s.label) ? (
        <View style={styles.legendRow}>
          {series
            .filter((s) => s.label)
            .map((s, i) => (
              <View key={i} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: s.color }]} />
                <Text style={[styles.legendText, { color: textColor }]}>{s.label}</Text>
              </View>
            ))}
        </View>
      ) : null}
    </View>
  );
});

export const MiniBarChart = React.memo(function MiniBarChart({
  values,
  labels,
  color = DATA_COLORS.rain,
  colors,
  maxOverride,
  height = 84,
  width = 320,
  textColor = '#9FB5CB',
  emptyText,
}: {
  values: number[];
  labels?: string[];
  color?: string;
  colors?: string[];
  maxOverride?: number;
  height?: number;
  width?: number;
  textColor?: string;
  emptyText?: string;
}) {
  const padB = labels ? 18 : 4;
  const padT = 8;
  const chartH = Math.max(20, height - padB - padT);
  const maxVal = maxOverride ?? Math.max(...values, 0.5);
  const n = Math.max(1, values.length);
  const gap = n > 16 ? 2 : 4;
  const barW = Math.max(3, (width - gap * (n - 1)) / n);
  const labelIndices = useMemo(() => {
    const len = labels?.length ?? 0;
    if (len === 0) return new Set<number>();
    if (len <= 5) return new Set(Array.from({ length: len }, (_, i) => i));
    const set = new Set<number>();
    const maxLabels = 5;
    for (let k = 0; k < maxLabels; k++) {
      set.add(Math.round((k * (len - 1)) / (maxLabels - 1)));
    }
    return set;
  }, [labels]);

  if (values.length === 0) {
    return (
      <View style={[styles.emptyChart, { height }]}>
        <Text style={{ color: textColor, fontSize: 12 }}>{emptyText ?? 'No data'}</Text>
      </View>
    );
  }

  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      <Line
        x1={0}
        y1={padT + chartH}
        x2={width}
        y2={padT + chartH}
        stroke="rgba(255,255,255,0.12)"
        strokeWidth={1}
      />
      {values.map((v, i) => {
        const clamped = Math.max(0, v);
        const h = clamped <= 0 ? 2 : Math.max(3, Math.round((clamped / maxVal) * chartH));
        const x = Math.round(i * (barW + gap) * 2) / 2;
        const y = padT + chartH - h;
        const fill = colors?.[i] ?? (clamped <= 0 ? 'rgba(255,255,255,0.12)' : color);
        return (
          <Rect
            key={i}
            x={x}
            y={y}
            width={Math.round(barW * 2) / 2}
            height={h}
            rx={2}
            fill={fill}
          />
        );
      })}
      {labels &&
        labels.map((lbl, i) => {
          if (!labelIndices.has(i)) return null;
          const x = Math.round((i * (barW + gap) + barW / 2) * 2) / 2;
          return (
            <SvgText
              key={i}
              x={x}
              y={height - 3}
              fill={textColor}
              fontSize={9}
              textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'}
            >
              {lbl}
            </SvgText>
          );
        })}
    </Svg>
  );
});

export const WindCompass = React.memo(function WindCompass({
  degrees,
  size = 78,
  color = DATA_COLORS.wind,
  ringColor = 'rgba(255,255,255,0.2)',
  textColor = '#9FB5CB',
}: {
  degrees: number;
  size?: number;
  color?: string;
  ringColor?: string;
  textColor?: string;
}) {
  const half = size / 2;
  const r = half - 8;
  // Meteorological wind direction is where wind blows FROM; arrow points where it blows TO
  const rad = ((degrees - 90) * Math.PI) / 180;
  const tailX = half + Math.cos(rad) * (r - 8);
  const tailY = half + Math.sin(rad) * (r - 8);
  const tipX = half - Math.cos(rad) * (r - 6);
  const tipY = half - Math.sin(rad) * (r - 6);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle cx={half} cy={half} r={r} stroke={ringColor} strokeWidth={1.5} strokeDasharray="2,3" fill="none" />
      <SvgText x={half} y={10} fill={textColor} fontSize={8.5} fontWeight="600" textAnchor="middle">N</SvgText>
      <SvgText x={half} y={size - 2} fill={textColor} fontSize={8} textAnchor="middle">S</SvgText>
      <SvgText x={size - 4} y={half + 3} fill={textColor} fontSize={8} textAnchor="middle">E</SvgText>
      <SvgText x={5} y={half + 3} fill={textColor} fontSize={8} textAnchor="middle">W</SvgText>
      <Line x1={tailX} y1={tailY} x2={tipX} y2={tipY} stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      <Circle cx={tailX} cy={tailY} r={3.2} fill="none" stroke={color} strokeWidth={1.8} />
      <Circle cx={tipX} cy={tipY} r={3.5} fill={color} />
    </Svg>
  );
});

export const SunArc = React.memo(function SunArc({
  progress,
  isDaytime,
  textColor = '#9FB5CB',
  accentColor = '#F5C45E',
}: {
  progress: number;
  isDaytime: boolean;
  textColor?: string;
  accentColor?: string;
}) {
  const w = 180;
  const h = 72;
  const cx = w / 2;
  const cy = 62;
  const rx = 74;
  const ry = 46;
  const angle = Math.PI - Math.max(0, Math.min(1, progress)) * Math.PI;
  const sunX = Math.round((cx + rx * Math.cos(angle)) * 2) / 2;
  const sunY = Math.round((cy - ry * Math.sin(angle)) * 2) / 2;

  return (
    <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
      {/* Horizon */}
      <Line x1={8} y1={cy} x2={w - 8} y2={cy} stroke="rgba(255,255,255,0.2)" strokeWidth={1} />
      {/* Full dashed path */}
      <Path
        d={`M${cx - rx},${cy} A${rx},${ry} 0 0,1 ${cx + rx},${cy}`}
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth={1.6}
        strokeDasharray="3,4"
      />
      {/* Progressed arc */}
      {progress > 0 ? (
        <Path
          d={`M${cx - rx},${cy} A${rx},${ry} 0 0,1 ${sunX},${sunY}`}
          fill="none"
          stroke={accentColor}
          strokeWidth={2.2}
        />
      ) : null}
      {/* Sun marker */}
      {isDaytime ? (
        <>
          <Circle cx={sunX} cy={sunY} r={9} fill={accentColor} fillOpacity={0.22} />
          <Circle cx={sunX} cy={sunY} r={4.5} fill={accentColor} />
        </>
      ) : (
        <Circle cx={progress <= 0 ? cx - rx : cx + rx} cy={cy} r={3.5} fill={textColor} />
      )}
    </Svg>
  );
});

export const MoonGlyph = React.memo(function MoonGlyph({
  phase,
  size = 44,
}: {
  phase: number; // 0..1
  size?: number;
}) {
  const r = size / 2 - 3;
  const c = size / 2;
  const k = Math.cos(2 * Math.PI * phase);
  const rx = Math.max(0.5, Math.abs(k) * r);
  const waxing = phase < 0.5;
  const isGibbous = phase > 0.25 && phase < 0.75;

  // Crisp 2-arc lit moon path
  const d = waxing
    ? `M${c},${c - r} A${r},${r} 0 0,1 ${c},${c + r} A${rx},${r} 0 0,${isGibbous ? 1 : 0} ${c},${c - r} Z`
    : `M${c},${c - r} A${r},${r} 0 0,0 ${c},${c + r} A${rx},${r} 0 0,${isGibbous ? 0 : 1} ${c},${c - r} Z`;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle cx={c} cy={c} r={r} fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.22)" strokeWidth={1.2} />
      <Path d={d} fill="#E6EEF7" />
    </Svg>
  );
});

export const ProgressMeter = React.memo(function ProgressMeter({
  value,
  max,
  color,
  height = 6,
  trackColor = 'rgba(255,255,255,0.12)',
}: {
  value: number;
  max: number;
  color: string;
  height?: number;
  trackColor?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(0.01, max)) * 100));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: trackColor, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
});

const styles = StyleSheet.create({
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
  },
  emptyChart: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
