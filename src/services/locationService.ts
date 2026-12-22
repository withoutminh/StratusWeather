import * as Location from 'expo-location';
import { SavedLocation } from '../types/weather';
import { reverseGeocode } from './weatherApi';

export interface GpsResult {
  location?: SavedLocation;
  error?: string;
  permissionDenied?: boolean;
}

export async function getCurrentGpsLocation(): Promise<GpsResult> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        permissionDenied: true,
        error: 'Location permission denied. Enable it in settings or search for a city manually.',
      };
    }

    // Use Balanced accuracy for faster lock & much lower battery/CPU drain on mobile
    let coords: { latitude: number; longitude: number } | null = null;
    try {
      const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
      if (last?.coords) {
        coords = { latitude: last.coords.latitude, longitude: last.coords.longitude };
      }
    } catch {
      // Fallback to fresh fix
    }

    if (!coords) {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
    }

    const place = await reverseGeocode(coords.latitude, coords.longitude);
    return {
      location: {
        id: 'gps-current',
        name: place.name,
        admin1: place.admin1,
        country: place.country,
        countryCode: place.countryCode,
        latitude: coords.latitude,
        longitude: coords.longitude,
        isCurrentGps: true,
        addedAt: Date.now(),
      },
    };
  } catch {
    return {
      error: 'Unable to get GPS position right now. Check that location services are on.',
    };
  }
}
