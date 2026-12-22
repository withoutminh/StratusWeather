import React from 'react';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
import { getWeatherIcon } from '../constants/weatherCodes';
import { WeatherIconKey } from '../types/weather';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export const WeatherGlyph = React.memo(function WeatherGlyph({
  icon,
  size = 24,
  color = '#F5F8FC',
}: {
  icon: WeatherIconKey;
  size?: number;
  color?: string;
}) {
  switch (icon) {
    case 'sun':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={4.5} fill="#F5C45E" stroke="#F5C45E" strokeWidth={1.5} />
          <Path
            d="M12 2.5v2.5M12 19v2.5M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2.5 12H5M19 12h2.5M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"
            stroke="#F5C45E"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'moon':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M20 14.5A8 8 0 019.5 4a8.2 8.2 0 1010.5 10.5z"
            fill="#9CC5F0"
            fillOpacity={0.25}
            stroke="#B6D6F7"
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          <Circle cx={17} cy={6} r={1} fill="#D9ECFF" />
        </Svg>
      );
    case 'partly-day':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={16} cy={8} r={3.5} fill="#F5C45E" />
          <Path d="M16 2.5V4M21.5 8H20M19.8 4.2l-1 1" stroke="#F5C45E" strokeWidth={1.6} strokeLinecap="round" />
          <Path
            d="M7 18.5h9.5a3.5 3.5 0 00.3-7A5 5 0 007.2 10.3 4 4 0 007 18.5z"
            fill={color}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'partly-night':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M20.5 9.8A4.2 4.2 0 0114.8 4a4.5 4.5 0 105.7 5.8z"
            fill="#9CC5F0"
            fillOpacity={0.35}
            stroke="#B6D6F7"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <Path
            d="M6.8 18.8h9.5a3.4 3.4 0 00.3-6.8 4.9 4.9 0 00-9.5-1.1 3.9 3.9 0 00-.3 7.9z"
            fill={color}
            fillOpacity={0.2}
            stroke={color}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'cloud':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M7 18h10.5a3.8 3.8 0 00.3-7.6 5.4 5.4 0 00-10.4-1.3A4.3 4.3 0 007 18z"
            fill={color}
            fillOpacity={0.2}
            stroke={color}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'fog':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 9h14M6 13h14M4 17h12"
            stroke={color}
            strokeOpacity={0.85}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'drizzle':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M7 14.5h10a3.3 3.3 0 00.3-6.6 4.8 4.8 0 00-9.2-1.1 3.8 3.8 0 00-1.1 7.7z"
            fill={color}
            fillOpacity={0.18}
            stroke={color}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Path
            d="M9 17.5l-.6 2M13 17.5l-.6 2M17 17.5l-.6 2"
            stroke="#59B3F0"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'rain':
    case 'heavy-rain':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M6.5 14h10.5a3.3 3.3 0 00.3-6.6 4.8 4.8 0 00-9.2-1.1A3.8 3.8 0 006.5 14z"
            fill={color}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Path
            d={icon === 'heavy-rain' ? 'M7.5 16.8L6 21M11.5 16.8L10 21M15.5 16.8L14 21' : 'M8.5 17L7.3 20.5M12.5 17l-1.2 3.5M16.5 17l-1.2 3.5'}
            stroke="#59B3F0"
            strokeWidth={icon === 'heavy-rain' ? 2.1 : 1.8}
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'snow':
    case 'sleet':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M6.5 14h10.5a3.3 3.3 0 00.3-6.6 4.8 4.8 0 00-9.2-1.1A3.8 3.8 0 006.5 14z"
            fill={color}
            fillOpacity={0.18}
            stroke={color}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Circle cx={8.5} cy={18} r={1.2} fill="#B8E4FF" />
          <Circle cx={12.5} cy={20} r={1.2} fill="#B8E4FF" />
          <Circle cx={16} cy={17.8} r={1.2} fill="#B8E4FF" />
          {icon === 'sleet' && <Path d="M10.5 17l-.8 2.5" stroke="#59B3F0" strokeWidth={1.7} strokeLinecap="round" />}
        </Svg>
      );
    case 'storm':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M6.5 13.5h10.5a3.3 3.3 0 00.3-6.6 4.8 4.8 0 00-9.2-1.1 3.8 3.8 0 00-1.6 7.7z"
            fill={color}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Polyline
            points="13,13.5 10,17.8 13,17.8 11,22"
            stroke="#F2C14E"
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
  }
});

export const WeatherCodeIcon = React.memo(function WeatherCodeIcon({
  code,
  isDay,
  size = 24,
  color = '#F5F8FC',
}: {
  code: number;
  isDay: boolean;
  size?: number;
  color?: string;
}) {
  return <WeatherGlyph icon={getWeatherIcon(code, isDay)} size={size} color={color} />;
});

export const IconToday = React.memo(({ size = 20, color = '#fff', strokeWidth = 1.8 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={4} stroke={color} strokeWidth={strokeWidth} />
    <Path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
  </Svg>
));

export const IconForecast = React.memo(({ size = 20, color = '#fff', strokeWidth = 1.8 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3.5} y={5} width={17} height={15} rx={3} stroke={color} strokeWidth={strokeWidth} />
    <Line x1={3.5} y1={10} x2={20.5} y2={10} stroke={color} strokeWidth={strokeWidth} />
    <Line x1={8} y1={3.5} x2={8} y2={6.5} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    <Line x1={16} y1={3.5} x2={16} y2={6.5} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
  </Svg>
));

export const IconRadar = React.memo(({ size = 20, color = '#fff', strokeWidth = 1.8 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={strokeWidth} />
    <Circle cx={12} cy={12} r={4.5} stroke={color} strokeWidth={strokeWidth} strokeOpacity={0.7} />
    <Line x1={12} y1={12} x2={18} y2={6} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    <Circle cx={12} cy={12} r={1.3} fill={color} />
  </Svg>
));

export const IconAir = React.memo(({ size = 20, color = '#fff', strokeWidth = 1.8 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 8h11a3 3 0 10-3-3M3 12h15a2.5 2.5 0 110 5h-1M3 16h8a2.5 2.5 0 11-2.5 2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
  </Svg>
));

export const IconCities = React.memo(({ size = 20, color = '#fff', strokeWidth = 1.8 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0113 0c0 5.3-6.5 11-6.5 11z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
    <Circle cx={12} cy={10} r={2.2} stroke={color} strokeWidth={strokeWidth} />
  </Svg>
));

export const IconSearch = React.memo(({ size = 18, color = '#fff', strokeWidth = 1.9 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={11} cy={11} r={6.5} stroke={color} strokeWidth={strokeWidth} />
    <Line x1={16} y1={16} x2={20.5} y2={20.5} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
  </Svg>
));

export const IconGps = React.memo(({ size = 16, color = '#fff', strokeWidth = 1.9 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={6.5} stroke={color} strokeWidth={strokeWidth} />
    <Circle cx={12} cy={12} r={2} fill={color} />
    <Path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
  </Svg>
));

export const IconRefresh = React.memo(({ size = 16, color = '#fff', strokeWidth = 1.9 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M20 12a8 8 0 11-2.3-5.7L20 8.5M20 4v4.5h-4.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
));

export const IconClose = React.memo(({ size = 18, color = '#fff', strokeWidth = 2 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
  </Svg>
));

export const IconChevron = React.memo(({ size = 16, color = '#fff', direction = 'right' }: { size?: number; color?: string; direction?: 'up' | 'down' | 'left' | 'right' }) => {
  const rotate = direction === 'down' ? 90 : direction === 'left' ? 180 : direction === 'up' ? 270 : 0;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ transform: [{ rotate: `${rotate}deg` }] }}>
      <Polyline points="9,6 15,12 9,18" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
});

export const IconDroplet = React.memo(({ size = 14, color = '#59B3F0' }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 3.5c3.5 5 6.5 8 6.5 11.5a6.5 6.5 0 01-13 0c0-3.5 3-6.5 6.5-11.5z" fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1.8} />
  </Svg>
));

export const IconArrowDir = React.memo(({ size = 16, color = '#5CC8B8', degrees = 0 }: { size?: number; color?: string; degrees?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ transform: [{ rotate: `${degrees + 180}deg` }] }}>
    <Path d="M12 4l6 15-6-3.5L6 19 12 4z" fill={color} />
  </Svg>
));
