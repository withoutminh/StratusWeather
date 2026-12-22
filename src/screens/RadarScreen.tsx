import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { IconArrowDir, IconRefresh, WeatherCodeIcon } from '../components/Icons';
import { DataRow, SegmentedTabs, SurfaceCard } from '../components/Primitives';
import { useLocations, useSettings, useTheme, useWeather } from '../context/AppContext';
import { fetchNearbyGrid, fetchRainViewerMaps } from '../services/weatherApi';
import { DATA_COLORS } from '../theme/palettes';
import { NearbyGridPoint, RainViewerMaps } from '../types/weather';
import {
  calcCloudBaseMeters,
  degreesToCompass,
  findCurrentHourlyIndex,
} from '../utils/physics';
import {
  buildOsmBaseTileUrl,
  buildRadarTileUrl,
  getRadarGridTiles,
} from '../utils/radar';
import { formatTemp, formatWind } from '../utils/units';

type RadarLayer = 'precip' | 'satellite';

export function RadarScreen({ isActiveTab }: { isActiveTab: boolean }) {
  const theme = useTheme();
  const { settings, isLiteMode } = useSettings();
  const { activeLocation } = useLocations();
  const { bundle } = useWeather();

  const [layer, setLayer] = useState<RadarLayer>('precip');
  const [zoom, setZoom] = useState(6);
  const [playing, setPlaying] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [maps, setMaps] = useState<RainViewerMaps | null>(null);
  const [mapsLoading, setMapsLoading] = useState(false);
  const [mapsError, setMapsError] = useState<string | null>(null);

  const [grid, setGrid] = useState<NearbyGridPoint[]>([]);
  const [gridLoading, setGridLoading] = useState(false);
  const [gridSpacing, setGridSpacing] = useState(55);
  const [mapWidth, setMapWidth] = useState(320);

  const loadMaps = useCallback(async () => {
    setMapsLoading(true);
    setMapsError(null);
    try {
      const data = await fetchRainViewerMaps();
      setMaps(data);
      const past = data.radarPast;
      if (past.length > 0) setFrameIdx(past.length - 1);
    } catch {
      setMapsError('Radar tile feed temporarily unavailable.');
    } finally {
      setMapsLoading(false);
    }
  }, []);

  const loadGrid = useCallback(async () => {
    setGridLoading(true);
    try {
      const pts = await fetchNearbyGrid(activeLocation.latitude, activeLocation.longitude, gridSpacing);
      setGrid(pts);
    } catch {
      // Keep previous grid silently
    } finally {
      setGridLoading(false);
    }
  }, [activeLocation.latitude, activeLocation.longitude, gridSpacing]);

  useEffect(() => {
    if (!isActiveTab) {
      setPlaying(false);
      return;
    }
    if (!maps && !mapsLoading) {
      loadMaps();
    }
  }, [isActiveTab, maps, mapsLoading, loadMaps]);

  useEffect(() => {
    if (!isActiveTab) return;
    loadGrid();
  }, [isActiveTab, activeLocation.id, gridSpacing, loadGrid]);

  const activeFrames = useMemo(() => {
    if (!maps) return [];
    if (layer === 'satellite') return maps.satelliteInfrared;
    return [...maps.radarPast, ...maps.radarNowcast];
  }, [maps, layer]);

  useEffect(() => {
    if (activeFrames.length > 0 && frameIdx >= activeFrames.length) {
      setFrameIdx(activeFrames.length - 1);
    }
  }, [activeFrames.length, frameIdx]);

  // Low-CPU playback loop: gentle 650ms (1.5 fps) or 1000ms in Lite mode
  useEffect(() => {
    if (!playing || !isActiveTab || activeFrames.length < 2) return;
    const interval = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % activeFrames.length);
    }, isLiteMode ? 1100 : 680);
    return () => clearInterval(interval);
  }, [playing, isActiveTab, activeFrames.length, isLiteMode]);

  const currentFrame = activeFrames[frameIdx];
  const pastCount = maps?.radarPast.length ?? 0;
  const isNowcast = layer === 'precip' && frameIdx >= pastCount && pastCount > 0;

  const gridSize = isLiteMode ? 1 : 3;
  const tileLayout = useMemo(
    () => getRadarGridTiles(activeLocation.latitude, activeLocation.longitude, zoom, gridSize),
    [activeLocation.latitude, activeLocation.longitude, zoom, gridSize]
  );

  const mapHeight = 280;
  // Guarantee 3x3 grid completely covers viewport at any lat/lon fractional offset (0..1)
  const tilePx =
    gridSize === 1
      ? Math.max(mapWidth, mapHeight)
      : Math.max(Math.ceil(mapWidth / 2) + 2, Math.ceil(mapHeight / 2) + 2);
  const gridTotalPx = tilePx * gridSize;

  // Position the 3x3 tile sheet so the exact user lat/lon sits dead-center under the crosshair
  const centerTileIdx = gridSize === 1 ? 0 : 1;
  const userXInSheet = (centerTileIdx + tileLayout.centerOffsetX) * tilePx;
  const userYInSheet = (centerTileIdx + tileLayout.centerOffsetY) * tilePx;
  const sheetLeft = mapWidth / 2 - userXInSheet;
  const sheetTop = mapHeight / 2 - userYInSheet;

  const onMapLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 100 && Math.abs(w - mapWidth) > 2) setMapWidth(w);
  };

  const formatFrameTime = (unixSec: number) => {
    const d = new Date(unixSec * 1000);
    const hh = d.getHours().toString().padStart(2, '0');
    const mm = d.getMinutes().toString().padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const curIdx = bundle ? findCurrentHourlyIndex(bundle) : 0;
  const curHour = bundle?.hourly[curIdx];
  const cloudBase = bundle ? calcCloudBaseMeters(bundle.current.temperature, bundle.current.dewPoint) : 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.screenTitle, { color: theme.text }]}>Radar & wind</Text>
          <Text style={[styles.screenSub, { color: theme.textSecondary }]}>
            {activeLocation.name} · Lightweight tile radar
          </Text>
        </View>
        <Pressable
          onPress={() => {
            loadMaps();
            loadGrid();
          }}
          style={[styles.refreshBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <IconRefresh size={16} color={theme.text} />
        </Pressable>
      </View>

      <View style={{ marginVertical: 12 }}>
        <SegmentedTabs<RadarLayer>
          items={[
            { key: 'precip', label: 'Precipitation Radar' },
            { key: 'satellite', label: 'IR Satellite' },
          ]}
          selected={layer}
          onSelect={(k) => {
            setLayer(k);
            setPlaying(false);
          }}
        />
      </View>

      {/* Zero-SDK Lightweight Tile Radar Viewport */}
      <SurfaceCard style={{ padding: 0, overflow: 'hidden', marginBottom: 14 }}>
        <View style={[styles.mapViewport, { height: mapHeight }]} onLayout={onMapLayout}>
          <View
            style={{
              position: 'absolute',
              left: sheetLeft,
              top: sheetTop,
              width: gridTotalPx,
              height: gridTotalPx,
            }}
          >
            {tileLayout.tiles.map((t) => {
              const baseUrl = buildOsmBaseTileUrl(t);
              const overlayUrl =
                maps && currentFrame
                  ? buildRadarTileUrl(
                      maps.host,
                      currentFrame.path,
                      t,
                      layer === 'satellite' ? 0 : 2,
                      layer === 'satellite' ? '0_0' : '1_1'
                    )
                  : null;
              return (
                <View
                  key={`${t.z}-${t.x}-${t.y}`}
                  style={{
                    position: 'absolute',
                    left: t.col * tilePx,
                    top: t.row * tilePx,
                    width: tilePx,
                    height: tilePx,
                  }}
                >
                  <Image
                    source={{ uri: baseUrl }}
                    style={{ width: tilePx, height: tilePx }}
                    resizeMode="cover"
                  />
                  {/* Subtle dark tint so radar echoes pop cleanly against OSM streets on low CPU */}
                  <View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: 'rgba(10, 20, 34, 0.56)' },
                    ]}
                  />
                  {overlayUrl ? (
                    <Image
                      source={{ uri: overlayUrl }}
                      style={[
                        StyleSheet.absoluteFill,
                        { opacity: layer === 'satellite' ? 0.65 : 0.84 },
                      ]}
                      resizeMode="cover"
                    />
                  ) : null}
                </View>
              );
            })}
          </View>

          {/* Center Pin Crosshair */}
          <View pointerEvents="none" style={styles.crosshairWrap}>
            <View style={[styles.crosshairRing, { borderColor: theme.accent }]} />
            <View style={[styles.crosshairDot, { backgroundColor: theme.accent }]} />
          </View>

          {/* Floating frame badge */}
          <View style={styles.mapBadge}>
            <Text style={styles.mapBadgeText}>
              {currentFrame ? formatFrameTime(currentFrame.time) : 'Loading...'}
              {isNowcast ? ' · Forecast' : layer === 'satellite' ? ' · IR Cloud' : ' · Live'}
            </Text>
          </View>

          {/* Zoom Controls */}
          <View style={styles.zoomCol}>
            <Pressable
              onPress={() => setZoom((z) => Math.min(8, z + 1))}
              style={styles.zoomBtn}
            >
              <Text style={styles.zoomTxt}>+</Text>
            </Pressable>
            <Pressable
              onPress={() => setZoom((z) => Math.max(4, z - 1))}
              style={styles.zoomBtn}
            >
              <Text style={styles.zoomTxt}>−</Text>
            </Pressable>
          </View>

          {mapsLoading ? (
            <View style={styles.mapLoader}>
              <ActivityIndicator color={theme.accent} />
            </View>
          ) : null}
        </View>

        {/* Playback Controls */}
        <View style={[styles.playerBar, { borderTopColor: theme.border }]}>
          <Pressable
            onPress={() => setPlaying((p) => !p)}
            style={[styles.playBtn, { backgroundColor: theme.accent }]}
          >
            <Text style={styles.playBtnTxt}>{playing ? 'Pause' : 'Play'}</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setPlaying(false);
              setFrameIdx((i) => Math.max(0, i - 1));
            }}
            style={[styles.stepBtn, { backgroundColor: theme.surfaceElevated }]}
          >
            <Text style={{ color: theme.text, fontWeight: '600' }}>‹</Text>
          </Pressable>

          <View style={styles.timelineTrack}>
            {activeFrames.map((f, idx) => (
              <Pressable
                key={f.time}
                onPress={() => {
                  setPlaying(false);
                  setFrameIdx(idx);
                }}
                style={styles.timelineTickHit}
              >
                <View
                  style={[
                    styles.timelineTick,
                    {
                      backgroundColor:
                        idx === frameIdx
                          ? theme.accent
                          : layer === 'precip' && idx >= pastCount
                            ? 'rgba(89,179,240,0.45)'
                            : 'rgba(255,255,255,0.22)',
                      height: idx === frameIdx ? 12 : 6,
                    },
                  ]}
                />
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={() => {
              setPlaying(false);
              setFrameIdx((i) => Math.min(Math.max(0, activeFrames.length - 1), i + 1));
            }}
            style={[styles.stepBtn, { backgroundColor: theme.surfaceElevated }]}
          >
            <Text style={{ color: theme.text, fontWeight: '600' }}>›</Text>
          </Pressable>
        </View>

        {mapsError ? (
          <Text style={styles.errNote}>{mapsError}</Text>
        ) : (
          <View style={styles.legendWrap}>
            <Text style={[styles.legendLabel, { color: theme.textMuted }]}>Intensity:</Text>
            {[
              { c: '#48A9F8', t: 'Light' },
              { c: '#2ED573', t: 'Mod' },
              { c: '#FFA502', t: 'Heavy' },
              { c: '#FF4757', t: 'Severe' },
            ].map((item) => (
              <View key={item.t} style={styles.legItem}>
                <View style={[styles.legSwatch, { backgroundColor: item.c }]} />
                <Text style={[styles.legendLabel, { color: theme.textSecondary }]}>{item.t}</Text>
              </View>
            ))}
            <Text style={[styles.legendLabel, { color: theme.textMuted, marginLeft: 'auto' }]}>
              z{zoom}{isLiteMode ? ' · 1-tile' : ''}
            </Text>
          </View>
        )}
      </SurfaceCard>

      {/* Regional 3x3 Live Weather Grid (Single Batched API Request!) */}
      <View style={styles.sectionHeadRow}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Surrounding conditions (±{gridSpacing} km)
        </Text>
        <View style={styles.spacingToggle}>
          {[35, 55, 110].map((km) => (
            <Pressable
              key={km}
              onPress={() => setGridSpacing(km)}
              style={[
                styles.spaceChip,
                {
                  backgroundColor: gridSpacing === km ? theme.accentSoft : theme.surface,
                  borderColor: gridSpacing === km ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '600',
                  color: gridSpacing === km ? theme.accent : theme.textSecondary,
                }}
              >
                {km}km
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {gridLoading && grid.length === 0 ? (
        <SurfaceCard style={{ alignItems: 'center', paddingVertical: 28 }}>
          <ActivityIndicator color={theme.accent} />
          <Text style={{ color: theme.textSecondary, fontSize: 12.5, marginTop: 8 }}>
            Sampling 9 regional stations...
          </Text>
        </SurfaceCard>
      ) : (
        <View style={styles.gridMatrix}>
          {grid.map((pt) => {
            const isCenter = pt.label === 'You';
            return (
              <View
                key={pt.label}
                style={[
                  styles.matrixCell,
                  {
                    backgroundColor: isCenter ? theme.surfaceElevated : theme.surface,
                    borderColor: isCenter ? theme.accent : theme.border,
                  },
                ]}
              >
                <View style={styles.matrixTop}>
                  <Text
                    style={[
                      styles.matrixLabel,
                      { color: isCenter ? theme.accent : theme.textMuted },
                    ]}
                  >
                    {pt.label}
                  </Text>
                  <WeatherCodeIcon code={pt.weatherCode} isDay={pt.isDay} size={17} color={theme.text} />
                </View>

                <Text style={[styles.matrixTemp, { color: theme.text }]}>
                  {formatTemp(pt.temperature, settings.tempUnit)}
                </Text>

                <View style={styles.matrixWind}>
                  <IconArrowDir degrees={pt.windDirection} size={11} color={DATA_COLORS.wind} />
                  <Text style={[styles.matrixWindTxt, { color: theme.textSecondary }]}>
                    {Math.round(pt.windSpeed)} {degreesToCompass(pt.windDirection)}
                  </Text>
                </View>

                <Text style={[styles.matrixMeta, { color: pt.precipitation > 0 ? DATA_COLORS.rain : theme.textMuted }]}>
                  {pt.precipitation > 0 ? `${pt.precipitation.toFixed(1)} mm` : `${Math.round(pt.pressureMsl)} hPa`}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Storm & Cloud Ceiling Panel */}
      {bundle ? (
        <SurfaceCard style={{ marginTop: 14 }}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 4 }]}>
            Storm & flight ceiling metrics
          </Text>
          <DataRow
            label="Estimated cloud base (LCL)"
            value={`${cloudBase.toLocaleString()} m`}
            subvalue={`${Math.round(cloudBase * 3.28084).toLocaleString()} ft AGL`}
          />
          <DataRow
            label="Convective energy (CAPE)"
            value={`${Math.round(curHour?.cape ?? 0)} J/kg`}
            color={(curHour?.cape ?? 0) >= 1000 ? DATA_COLORS.warning : theme.text}
          />
          <DataRow
            label="Surface wind"
            value={formatWind(bundle.current.windSpeed, settings.windUnit)}
            subvalue={`Gusting ${formatWind(bundle.current.windGusts, settings.windUnit)}`}
          />
          <DataRow
            label="Pressure gradient"
            value={`${Math.round(bundle.current.pressureMsl)} hPa`}
            last
          />
        </SurfaceCard>
      ) : null}

      <Text style={[styles.attribution, { color: theme.textMuted }]}>
        Tiles via RainViewer & OpenStreetMap/CARTO · Zero heavy map SDK for low CPU usage
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  mapViewport: {
    width: '100%',
    backgroundColor: '#0E1722',
    overflow: 'hidden',
    position: 'relative',
  },
  crosshairWrap: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 24,
    height: 24,
    marginLeft: -12,
    marginTop: -12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crosshairRing: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    position: 'absolute',
  },
  crosshairDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  mapBadge: {
    position: 'absolute',
    left: 10,
    top: 10,
    backgroundColor: 'rgba(10,16,26,0.82)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  mapBadgeText: {
    color: '#F2F6FA',
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  zoomCol: {
    position: 'absolute',
    right: 10,
    top: 10,
    gap: 6,
  },
  zoomBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(10,16,26,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomTxt: {
    color: '#F2F6FA',
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 20,
  },
  mapLoader: {
    position: 'absolute',
    right: 12,
    bottom: 12,
  },
  playerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  playBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 8,
  },
  playBtnTxt: {
    color: '#0D1724',
    fontSize: 12.5,
    fontWeight: '700',
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineTrack: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 24,
  },
  timelineTickHit: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  timelineTick: {
    width: 4,
    borderRadius: 2,
  },
  legendWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  legItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legSwatch: {
    width: 10,
    height: 6,
    borderRadius: 2,
  },
  legendLabel: {
    fontSize: 11,
  },
  errNote: {
    color: '#F2B880',
    fontSize: 12,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '600',
  },
  spacingToggle: {
    flexDirection: 'row',
    gap: 4,
  },
  spaceChip: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1,
  },
  gridMatrix: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  matrixCell: {
    width: '31.5%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 9,
  },
  matrixTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  matrixLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  matrixTemp: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  matrixWind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  matrixWindTxt: {
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  matrixMeta: {
    fontSize: 10.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  attribution: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 14,
  },
});
