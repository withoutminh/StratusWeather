/**
 * Lightweight Web Mercator tile math for RainViewer radar & IR satellite.
 * Zero heavy map SDKs required — pure 3x3 Image tile grid for maximum FPS on low-CPU phones.
 */

export interface TileCoord {
  x: number;
  y: number;
  z: number;
  row: number;
  col: number;
}

export function latLonToTileFloat(lat: number, lon: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const x = ((lon + 180) / 360) * n;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

export function getRadarGridTiles(
  lat: number,
  lon: number,
  zoom: number,
  gridSize: 1 | 3 = 3
): { tiles: TileCoord[]; centerOffsetX: number; centerOffsetY: number } {
  const n = Math.pow(2, zoom);
  const float = latLonToTileFloat(lat, lon, zoom);
  const cx = Math.floor(float.x);
  const cy = Math.floor(float.y);
  const radius = gridSize === 1 ? 0 : 1;
  const tiles: TileCoord[] = [];

  for (let row = -radius; row <= radius; row++) {
    for (let col = -radius; col <= radius; col++) {
      const wrappedX = (((cx + col) % n) + n) % n;
      const clampedY = Math.max(0, Math.min(n - 1, cy + row));
      tiles.push({ x: wrappedX, y: clampedY, z: zoom, row: row + radius, col: col + radius });
    }
  }

  return {
    tiles,
    centerOffsetX: float.x - cx, // 0..1 within center tile
    centerOffsetY: float.y - cy, // 0..1 within center tile
  };
}

export function buildRadarTileUrl(
  host: string,
  framePath: string,
  tile: TileCoord,
  colorScheme = 2,
  options = '1_1'
): string {
  return `${host}${framePath}/256/${tile.z}/${tile.x}/${tile.y}/${colorScheme}/${options}.png`;
}

export function buildOsmBaseTileUrl(tile: TileCoord): string {
  return `https://tile.openstreetmap.org/${tile.z}/${tile.x}/${tile.y}.png`;
}

export function buildCartoDarkTileUrl(tile: TileCoord): string {
  return `https://basemaps.cartocdn.com/dark_all/${tile.z}/${tile.x}/${tile.y}.png`;
}

export function getNearbyOffsets(lat: number, lon: number, kmSpacing = 55) {
  const dLat = kmSpacing / 111.32;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLon = kmSpacing / (111.32 * cosLat);

  const labels = [
    ['NW', 'N', 'NE'],
    ['W', 'You', 'E'],
    ['SW', 'S', 'SE'],
  ];

  const points: Array<{ label: string; row: number; col: number; latitude: number; longitude: number }> = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      points.push({
        label: labels[r][c],
        row: r,
        col: c,
        latitude: Number((lat + (1 - r) * dLat).toFixed(4)),
        longitude: Number((lon + (c - 1) * dLon).toFixed(4)),
      });
    }
  }
  return points;
}
