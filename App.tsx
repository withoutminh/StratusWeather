import React, { Component, useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  IconAir,
  IconCities,
  IconForecast,
  IconRadar,
  IconToday,
} from './src/components/Icons';
import { LocationSearchModal } from './src/components/LocationSearchModal';
import { AppProvider, useTheme } from './src/context/AppContext';
import { AirSkyScreen } from './src/screens/AirSkyScreen';
import { CitiesScreen } from './src/screens/CitiesScreen';
import { ForecastScreen } from './src/screens/ForecastScreen';
import { RadarScreen } from './src/screens/RadarScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { TabKey } from './src/types/weather';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'forecast', label: 'Forecast' },
  { key: 'radar', label: 'Radar' },
  { key: 'air', label: 'Air & Sky' },
  { key: 'cities', label: 'Cities' },
];

class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorFallback}>
          <Text style={styles.errorTitle}>Display interrupted</Text>
          <Text style={styles.errorSub}>
            A view encountered an unexpected error. Tap below to reload.
          </Text>
          <Pressable
            onPress={() => this.setState({ hasError: false })}
            style={styles.errorBtn}
          >
            <Text style={{ color: '#0E1A2B', fontWeight: '700' }}>Reload app</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

function TabIcon({ tab, color }: { tab: TabKey; color: string }) {
  switch (tab) {
    case 'today': return <IconToday size={20} color={color} />;
    case 'forecast': return <IconForecast size={20} color={color} />;
    case 'radar': return <IconRadar size={20} color={color} />;
    case 'air': return <IconAir size={20} color={color} />;
    case 'cities': return <IconCities size={20} color={color} />;
  }
}

function AppShell() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [visitedTabs, setVisitedTabs] = useState<Record<TabKey, boolean>>({
    today: true,
    forecast: false,
    radar: false,
    air: false,
    cities: false,
  });
  const [searchOpen, setSearchOpen] = useState(false);

  const switchTab = useCallback((tab: TabKey) => {
    setActiveTab(tab);
    setVisitedTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
  }, []);

  // Android hardware back returns from secondary tabs to Today
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (searchOpen) {
        setSearchOpen(false);
        return true;
      }
      if (activeTab !== 'today') {
        setActiveTab('today');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab, searchOpen]);

  return (
    <View style={[styles.root, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Center max-width container keeps tablet & desktop web views crisp while full-width on phones */}
      <View style={styles.mainStage}>
        <View style={activeTab === 'today' ? styles.screenVisible : styles.screenHidden}>
          <TodayScreen
            onOpenSearch={() => setSearchOpen(true)}
            onJumpForecast={() => switchTab('forecast')}
            onJumpAir={() => switchTab('air')}
          />
        </View>

        {visitedTabs.forecast ? (
          <View style={activeTab === 'forecast' ? styles.screenVisible : styles.screenHidden}>
            <ForecastScreen />
          </View>
        ) : null}

        {visitedTabs.radar ? (
          <View style={activeTab === 'radar' ? styles.screenVisible : styles.screenHidden}>
            <RadarScreen isActiveTab={activeTab === 'radar'} />
          </View>
        ) : null}

        {visitedTabs.air ? (
          <View style={activeTab === 'air' ? styles.screenVisible : styles.screenHidden}>
            <AirSkyScreen />
          </View>
        ) : null}

        {visitedTabs.cities ? (
          <View style={activeTab === 'cities' ? styles.screenVisible : styles.screenHidden}>
            <CitiesScreen
              onOpenSearch={() => setSearchOpen(true)}
              onSelectCity={() => switchTab('today')}
            />
          </View>
        ) : null}
      </View>

      {/* Zero-overhead crisp Bottom Tab Bar */}
      <View
        style={[
          styles.tabBar,
          {
            backgroundColor: theme.tabBarBg,
            borderTopColor: theme.border,
            paddingBottom: Math.max(insets.bottom, 8),
          },
        ]}
      >
        <View style={styles.tabInner}>
          {TABS.map((t) => {
            const focused = t.key === activeTab;
            const col = focused ? theme.accent : theme.textMuted;
            return (
              <Pressable
                key={t.key}
                onPress={() => switchTab(t.key)}
                style={styles.tabBtn}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
              >
                <TabIcon tab={t.key} color={col} />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    { color: col, fontWeight: focused ? '600' : '500' },
                  ]}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <LocationSearchModal
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
        onPicked={() => switchTab('today')}
      />
    </View>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  mainStage: {
    flex: 1,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  screenVisible: {
    flex: 1,
  },
  screenHidden: {
    display: 'none',
  },
  tabBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  tabInner: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  tabLabel: {
    fontSize: 11,
  },
  errorFallback: {
    flex: 1,
    backgroundColor: '#0E1A2B',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  errorTitle: {
    color: '#F2F6FA',
    fontSize: 20,
    fontWeight: '600',
  },
  errorSub: {
    color: '#9EB4CC',
    fontSize: 14,
    textAlign: 'center',
  },
  errorBtn: {
    marginTop: 8,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#78B7F5',
  },
});
