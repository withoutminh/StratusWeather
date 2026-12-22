import { SkyMood } from '../types/weather';

export interface ThemePalette {
  mood: SkyMood;
  bg: string;
  bgTop: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  tabBarBg: string;
}

export const DATA_COLORS = {
  warm: '#F09A57',
  hot: '#E86B6B',
  cool: '#59B3F0',
  rain: '#53B4F5',
  wind: '#5CC8B8',
  uv: '#F2C14E',
  good: '#5EC28A',
  caution: '#F2C14E',
  warning: '#F09A57',
  danger: '#E86B6B',
  info: '#6EB5F0',
  cloudLow: '#93B7D6',
  cloudMid: '#6E93B8',
  cloudHigh: '#4D6D8F',
};

export const SKY_PALETTES: Record<SkyMood, ThemePalette> = {
  'clear-day': {
    mood: 'clear-day',
    bg: '#133759',
    bgTop: '#1B5182',
    surface: '#19426A',
    surfaceElevated: '#204E7B',
    border: '#2F6599',
    text: '#F5F8FC',
    textSecondary: '#C2D6E9',
    textMuted: '#8FAEC9',
    accent: '#F5C45E',
    accentSoft: 'rgba(245, 196, 94, 0.18)',
    tabBarBg: '#102C47',
  },
  'clear-night': {
    mood: 'clear-night',
    bg: '#0E1A2B',
    bgTop: '#142640',
    surface: '#15253B',
    surfaceElevated: '#1C304C',
    border: '#2B4568',
    text: '#EFF4FA',
    textSecondary: '#B3C6DC',
    textMuted: '#7F99B5',
    accent: '#78B7F5',
    accentSoft: 'rgba(120, 183, 245, 0.16)',
    tabBarBg: '#0B1522',
  },
  dusk: {
    mood: 'dusk',
    bg: '#382230',
    bgTop: '#5E3443',
    surface: '#442838',
    surfaceElevated: '#523144',
    border: '#6E455B',
    text: '#FAF4F0',
    textSecondary: '#DBC3C8',
    textMuted: '#B3939B',
    accent: '#F2B880',
    accentSoft: 'rgba(242, 184, 128, 0.18)',
    tabBarBg: '#2B1924',
  },
  overcast: {
    mood: 'overcast',
    bg: '#212D3B',
    bgTop: '#314254',
    surface: '#283647',
    surfaceElevated: '#314256',
    border: '#44586E',
    text: '#F0F4F8',
    textSecondary: '#B9C7D6',
    textMuted: '#899BB0',
    accent: '#82BCE6',
    accentSoft: 'rgba(130, 188, 230, 0.16)',
    tabBarBg: '#19232E',
  },
  rain: {
    mood: 'rain',
    bg: '#1A2736',
    bgTop: '#243A50',
    surface: '#213144',
    surfaceElevated: '#283C52',
    border: '#3A536E',
    text: '#EEF4FA',
    textSecondary: '#B2C8DD',
    textMuted: '#829CB5',
    accent: '#59B3F0',
    accentSoft: 'rgba(89, 179, 240, 0.18)',
    tabBarBg: '#131E29',
  },
  storm: {
    mood: 'storm',
    bg: '#171E29',
    bgTop: '#252E3F',
    surface: '#1F2836',
    surfaceElevated: '#273244',
    border: '#39465D',
    text: '#F2F4F8',
    textSecondary: '#B6C0D1',
    textMuted: '#8592A8',
    accent: '#F0B654',
    accentSoft: 'rgba(240, 182, 84, 0.18)',
    tabBarBg: '#11161F',
  },
  snow: {
    mood: 'snow',
    bg: '#24394A',
    bgTop: '#355269',
    surface: '#2C4559',
    surfaceElevated: '#355269',
    border: '#4B6B85',
    text: '#F4F8FB',
    textSecondary: '#C5D6E3',
    textMuted: '#92AABF',
    accent: '#9ED8F5',
    accentSoft: 'rgba(158, 216, 245, 0.18)',
    tabBarBg: '#1B2C3A',
  },
  fog: {
    mood: 'fog',
    bg: '#28333D',
    bgTop: '#394754',
    surface: '#303C47',
    surfaceElevated: '#394754',
    border: '#4D5E6D',
    text: '#F1F4F7',
    textSecondary: '#BEC9D4',
    textMuted: '#8E9CA9',
    accent: '#9EC2D9',
    accentSoft: 'rgba(158, 194, 217, 0.16)',
    tabBarBg: '#1E272F',
  },
};
