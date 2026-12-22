import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { POPULAR_CITIES } from '../constants/cities';
import { useLocations, useTheme } from '../context/AppContext';
import { searchLocations } from '../services/weatherApi';
import { GeocodingResult, SavedLocation } from '../types/weather';
import { IconClose, IconGps, IconSearch } from './Icons';

export const LocationSearchModal = React.memo(function LocationSearchModal({
  visible,
  onClose,
  onPicked,
}: {
  visible: boolean;
  onClose: () => void;
  onPicked?: () => void;
}) {
  const theme = useTheme();
  const { addLocation, locateCurrentGps, gpsLoading, gpsError, dismissGpsError } = useLocations();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setResults([]);
      setSearchError(null);
      abortRef.current?.abort();
      return;
    }
  }, [visible]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setSearching(true);
      setSearchError(null);
      try {
        const list = await searchLocations(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setResults(list);
          setSearching(false);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setSearchError('Could not search locations. Check connection and try again.');
          setSearching(false);
        }
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectGeo = (item: GeocodingResult) => {
    addLocation(
      {
        id: `geo-${item.id}`,
        name: item.name,
        admin1: item.admin1,
        country: item.country,
        countryCode: item.country_code,
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone,
        elevation: item.elevation,
      },
      true
    );
    onPicked?.();
    onClose();
  };

  const handleSelectPopular = (city: Omit<SavedLocation, 'addedAt'>) => {
    addLocation(city, true);
    onPicked?.();
    onClose();
  };

  const handleGps = async () => {
    const ok = await locateCurrentGps(true);
    if (ok) {
      onPicked?.();
      onClose();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>Find location</Text>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={[styles.closeBtn, { backgroundColor: theme.surfaceElevated }]}
          >
            <IconClose size={18} color={theme.text} />
          </Pressable>
        </View>

        <View style={styles.searchWrap}>
          <View
            style={[
              styles.inputBox,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <IconSearch size={18} color={theme.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search city, town, or district..."
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { color: theme.text }]}
              autoFocus
              returnKeyType="search"
              autoCorrect={false}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <IconClose size={15} color={theme.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            onPress={handleGps}
            disabled={gpsLoading}
            style={[
              styles.gpsBtn,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {gpsLoading ? (
              <ActivityIndicator size="small" color={theme.accent} />
            ) : (
              <IconGps size={16} color={theme.accent} />
            )}
            <Text style={[styles.gpsText, { color: theme.text }]}>
              {gpsLoading ? 'Locating via GPS...' : 'Use current GPS location'}
            </Text>
          </Pressable>

          {gpsError ? (
            <Pressable
              onPress={dismissGpsError}
              style={[styles.errorBanner, { borderColor: '#E86B6B' }]}
            >
              <Text style={styles.errorText}>{gpsError}</Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
        >
          {searching ? (
            <View style={styles.centerRow}>
              <ActivityIndicator size="small" color={theme.accent} />
              <Text style={{ color: theme.textSecondary, fontSize: 13 }}>Searching global stations...</Text>
            </View>
          ) : searchError ? (
            <Text style={[styles.emptyText, { color: '#F09A57' }]}>{searchError}</Text>
          ) : query.trim().length >= 2 ? (
            results.length > 0 ? (
              results.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => handleSelectGeo(item)}
                  style={({ pressed }) => [
                    styles.row,
                    { borderBottomColor: theme.border, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cityName, { color: theme.text }]}>{item.name}</Text>
                    <Text style={[styles.cityMeta, { color: theme.textSecondary }]}>
                      {[item.admin1, item.country].filter(Boolean).join(', ')}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.coords, { color: theme.textMuted }]}>
                      {item.latitude.toFixed(2)}°, {item.longitude.toFixed(2)}°
                    </Text>
                    {item.elevation != null ? (
                      <Text style={[styles.coords, { color: theme.textMuted }]}>
                        {Math.round(item.elevation)} m elev
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              ))
            ) : (
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No places matched &quot;{query.trim()}&quot;. Try a nearby city name.
              </Text>
            )
          ) : (
            <>
              <Text style={[styles.groupLabel, { color: theme.textMuted }]}>Quick jump cities</Text>
              {POPULAR_CITIES.map((city) => (
                <Pressable
                  key={city.id}
                  onPress={() => handleSelectPopular(city)}
                  style={({ pressed }) => [
                    styles.row,
                    { borderBottomColor: theme.border, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cityName, { color: theme.text }]}>{city.name}</Text>
                    <Text style={[styles.cityMeta, { color: theme.textSecondary }]}>
                      {[city.admin1, city.country].filter(Boolean).join(', ')}
                    </Text>
                  </View>
                  <Text style={[styles.coords, { color: theme.textMuted }]}>
                    {city.countryCode}
                  </Text>
                </Pressable>
              ))}
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    paddingTop: 48,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: 18,
    paddingTop: 14,
    gap: 10,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 46,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 8,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  gpsText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  errorBanner: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: 'rgba(232,107,107,0.12)',
  },
  errorText: {
    color: '#F5B5B5',
    fontSize: 12.5,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 32,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cityName: {
    fontSize: 15,
    fontWeight: '600',
  },
  cityMeta: {
    fontSize: 12.5,
    marginTop: 2,
  },
  coords: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 28,
  },
  emptyText: {
    fontSize: 13.5,
    textAlign: 'center',
    paddingVertical: 28,
  },
});
