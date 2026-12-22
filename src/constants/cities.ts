import { SavedLocation } from '../types/weather';

export const DEFAULT_LOCATION: SavedLocation = {
  id: 'default-hanoi',
  name: 'Hanoi',
  admin1: 'Hanoi',
  country: 'Vietnam',
  countryCode: 'VN',
  latitude: 21.0285,
  longitude: 105.8542,
  timezone: 'Asia/Bangkok',
  elevation: 10,
  addedAt: 0,
};

export const POPULAR_CITIES: Omit<SavedLocation, 'addedAt'>[] = [
  { id: 'pop-tokyo', name: 'Tokyo', admin1: 'Tokyo', country: 'Japan', countryCode: 'JP', latitude: 35.6762, longitude: 139.6503, timezone: 'Asia/Tokyo' },
  { id: 'pop-london', name: 'London', admin1: 'England', country: 'United Kingdom', countryCode: 'GB', latitude: 51.5072, longitude: -0.1276, timezone: 'Europe/London' },
  { id: 'pop-nyc', name: 'New York', admin1: 'New York', country: 'United States', countryCode: 'US', latitude: 40.7128, longitude: -74.006, timezone: 'America/New_York' },
  { id: 'pop-hcmc', name: 'Ho Chi Minh City', admin1: 'Ho Chi Minh', country: 'Vietnam', countryCode: 'VN', latitude: 10.8231, longitude: 106.6297, timezone: 'Asia/Ho_Chi_Minh' },
  { id: 'pop-singapore', name: 'Singapore', country: 'Singapore', countryCode: 'SG', latitude: 1.3521, longitude: 103.8198, timezone: 'Asia/Singapore' },
  { id: 'pop-paris', name: 'Paris', admin1: 'Île-de-France', country: 'France', countryCode: 'FR', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris' },
  { id: 'pop-sydney', name: 'Sydney', admin1: 'New South Wales', country: 'Australia', countryCode: 'AU', latitude: -33.8688, longitude: 151.2093, timezone: 'Australia/Sydney' },
  { id: 'pop-seoul', name: 'Seoul', admin1: 'Seoul', country: 'South Korea', countryCode: 'KR', latitude: 37.5665, longitude: 126.978, timezone: 'Asia/Seoul' },
  { id: 'pop-reykjavik', name: 'Reykjavik', country: 'Iceland', countryCode: 'IS', latitude: 64.1466, longitude: -21.9426, timezone: 'Atlantic/Reykjavik' },
  { id: 'pop-sanfrancisco', name: 'San Francisco', admin1: 'California', country: 'United States', countryCode: 'US', latitude: 37.7749, longitude: -122.4194, timezone: 'America/Los_Angeles' },
];
