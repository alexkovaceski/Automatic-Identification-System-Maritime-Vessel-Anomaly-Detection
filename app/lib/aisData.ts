import { VesselTrack, AISPoint, VesselType } from './types';

// Haversine distance in nautical miles
export function haversineNm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3440.065; // Earth radius in nm
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function generatePoints(
  startLat: number,
  startLon: number,
  baseSpeed: number,
  baseCourse: number,
  numPoints: number,
  intervalMin: number,
  jitter: number,
  courseChange: number = 0,
  keepOffshore: boolean = true
): AISPoint[] {
  const points: AISPoint[] = [];
  let lat = startLat;
  let lon = startLon;
  let course = baseCourse;
  const now = Date.now() - 1000 * 60 * 60 * 38; // start ~38 hours ago

  for (let i = 0; i < numPoints; i++) {
    const ts = now + i * intervalMin * 60 * 1000;
    const sog = Math.max(0.5, baseSpeed + (Math.random() - 0.5) * jitter);

    if (i > 0 && courseChange !== 0) {
      course = course + (Math.random() - 0.5) * courseChange;
    }

    // crude movement model
    const distNm = (sog * intervalMin) / 60;
    const dLat = (distNm / 60) * Math.cos((course * Math.PI) / 180);
    const dLon = (distNm / 60) * Math.sin((course * Math.PI) / 180) / Math.cos((lat * Math.PI) / 180);

    lat += dLat;
    lon += dLon;

    // Simple offshore bias for demo: gently push tracks away from the Australian mainland
    // (keeps most activity in the Arafura/Timor Sea and NW shelf, not on land)
    if (keepOffshore) {
      if (lat < -12.8) lat += 0.08;           // too far south
      if (lat > -10.2) lat -= 0.04;           // too far north (rare)
      if (lon < 125.5) lon += 0.06;           // too far west
      if (lon > 136.5) lon -= 0.05;           // too far east
    }

    points.push({
      lat: parseFloat(lat.toFixed(5)),
      lon: parseFloat(lon.toFixed(5)),
      ts,
      sog: parseFloat(sog.toFixed(1)),
      cog: Math.round(((course % 360) + 360) % 360),
    });
  }
  return points;
}

// More realistic "coastal shelf following" route generator.
// Vessels follow plausible routes along the northern Australian continental shelf / Timor Sea shipping areas
// with some natural variation. This produces tracks that look like real maritime traffic rather than random walks.
function generateShelfRoutePoints(
  start: [number, number],
  baseSpeed: number,
  numPoints: number,
  intervalMin: number,
  vesselType: VesselType,
  isAnomalous: boolean = false
): AISPoint[] {
  const points: AISPoint[] = [];
  const now = Date.now() - 1000 * 60 * 60 * 38;

  // Define several realistic "shelf" route templates for the northern region (Timor Sea / Arafura / NW Shelf).
  // These roughly follow common shipping lanes and fishing grounds, staying well offshore.
  const routeTemplates: [number, number][][] = [
    // Route 1: Timor Sea east-west shelf run
    [[-11.1, 128.8], [-11.3, 130.2], [-11.5, 131.8], [-11.7, 133.4], [-11.4, 134.9]],
    // Route 2: Arafura Sea north-south
    [[-10.4, 130.1], [-11.2, 130.4], [-12.0, 130.6], [-12.7, 130.9]],
    // Route 3: NW Shelf to Darwin approach (more coastal shelf)
    [[-12.8, 127.2], [-12.1, 128.5], [-11.4, 129.7], [-10.9, 131.0]],
    // Route 4: Open Timor Sea loop / patrol style
    [[-11.6, 129.5], [-11.2, 131.2], [-12.0, 132.5], [-12.6, 131.0], [-12.2, 129.3]],
    // Route 5: Fishing grounds meander (more variable)
    [[-11.8, 130.0], [-11.5, 130.3], [-11.9, 130.8], [-12.1, 130.4], [-11.7, 129.9]],
  ];

  // Pick a route based on type (fishing more variable, cargo more direct)
  let templateIndex = 0;
  if (vesselType === 'Fishing') templateIndex = 4;
  else if (vesselType === 'Patrol' || vesselType === 'Research') templateIndex = 3;
  else templateIndex = Math.floor(Math.random() * 3);

  let waypoints = routeTemplates[templateIndex];

  // For anomalous vessels, occasionally use a more erratic or crossing route
  if (isAnomalous && Math.random() > 0.5) {
    waypoints = routeTemplates[(templateIndex + 2) % routeTemplates.length];
  }

  // Interpolate along the waypoints
  let currentWp = 0;
  let progress = 0; // 0 to 1 between current and next waypoint

  for (let i = 0; i < numPoints; i++) {
    const ts = now + i * intervalMin * 60 * 1000;

    if (currentWp >= waypoints.length - 1) {
      currentWp = waypoints.length - 2;
      progress = 1;
    }

    const wp1 = waypoints[currentWp];
    const wp2 = waypoints[currentWp + 1];

    // Linear interpolation with some noise
    let lat = wp1[0] + (wp2[0] - wp1[0]) * progress;
    let lon = wp1[1] + (wp2[1] - wp1[1]) * progress;

    // Add natural variation (more for fishing, less for cargo)
    const noise = vesselType === 'Fishing' ? 0.12 : (vesselType === 'Cargo' || vesselType === 'Bulk' ? 0.04 : 0.07);
    lat += (Math.random() - 0.5) * noise;
    lon += (Math.random() - 0.5) * noise * 1.2;

    // Speed variation
    const speedNoise = vesselType === 'Fishing' ? 2.8 : 1.6;
    const sog = Math.max(3, baseSpeed + (Math.random() - 0.5) * speedNoise);

    // Course points roughly toward next waypoint
    const dLat = wp2[0] - lat;
    const dLon = wp2[1] - lon;
    let cog = Math.atan2(dLon, dLat) * (180 / Math.PI);
    if (cog < 0) cog += 360;

    // Add some course jitter for realism
    const jitter = vesselType === 'Fishing' ? 22 : 8;
    cog = (cog + (Math.random() - 0.5) * jitter) % 360;

    // For loitering anomalous, slow down and circle in place at certain points
    let finalSog = sog;
    if (isAnomalous && Math.random() < 0.15) {
      finalSog = Math.max(1.2, sog * 0.35);
      cog = (cog + 35) % 360;
    }

    points.push({
      lat: parseFloat(lat.toFixed(5)),
      lon: parseFloat(lon.toFixed(5)),
      ts,
      sog: parseFloat(finalSog.toFixed(1)),
      cog: Math.round(cog),
    });

    // Advance along route
    const step = 0.018 + (Math.random() - 0.5) * 0.006; // controls how fast we move between waypoints
    progress += step;

    if (progress >= 1) {
      currentWp++;
      progress = 0;
    }

    // Occasionally reverse direction for more interesting routes (especially fishing/patrol)
    if (currentWp >= waypoints.length - 1 && Math.random() < 0.25) {
      waypoints = [...waypoints].reverse();
      currentWp = 0;
      progress = 0.1;
    }
  }

  return points;
}

// Generate a single realistic track, optionally with anomaly injection
function createVessel(
  mmsi: string,
  name: string,
  type: VesselType,
  start: [number, number],
  baseSpeed: number,
  baseCourse: number,
  numPoints: number,
  intervalMin: number,
  options?: {
    spoofJumpAt?: number;     // index
    gapAfterIndex?: number;   // create gap
    loiterStart?: number;
    loiterDuration?: number;
    erratic?: boolean;
  }
): VesselTrack {
  // Use the improved shelf-following route generator for more realistic maritime paths
  // (vessels now tend to follow plausible continental shelf / Timor Sea routes)
  let points = generateShelfRoutePoints(
    start,
    baseSpeed,
    numPoints,
    intervalMin,
    type,
    !!options // treat presence of options as "isAnomalous" for route variation
  );

  // Still apply specific anomaly injections (jumps, gaps, loitering) on top of the realistic route
  if (options?.spoofJumpAt && options.spoofJumpAt < points.length - 3) {
    const idx = options.spoofJumpAt;
    const jumpLat = points[idx].lat + (Math.random() > 0.5 ? 0.95 : -0.75);
    const jumpLon = points[idx].lon + (Math.random() > 0.5 ? 0.7 : -0.85);
    for (let i = idx + 1; i < points.length; i++) {
      const rel = i - idx;
      points[i].lat = parseFloat((jumpLat + rel * 0.011).toFixed(5));
      points[i].lon = parseFloat((jumpLon + rel * 0.017).toFixed(5));
    }
  }

  if (options?.gapAfterIndex && options.gapAfterIndex < points.length - 5) {
    const gapIdx = options.gapAfterIndex;
    const gapDuration = 1000 * 60 * (210 + Math.random() * 95);
    const after = points.slice(gapIdx + 1);
    for (let i = 0; i < after.length; i++) {
      after[i].ts += gapDuration;
    }
    points = [...points.slice(0, gapIdx + 1), ...after];
  }

  if (options?.loiterStart !== undefined) {
    const startIdx = Math.min(options.loiterStart, points.length - 8);
    const duration = options.loiterDuration || 7;
    let lLat = points[startIdx].lat;
    let lLon = points[startIdx].lon;
    let heading = 55;

    for (let i = 0; i < duration && startIdx + i < points.length; i++) {
      const p = points[startIdx + i];
      heading += 32 + Math.random() * 16;
      const slow = 1.5 + Math.random() * 1.0;
      p.sog = parseFloat(slow.toFixed(1));
      p.cog = Math.round(heading % 360);

      const d = 0.0075 * Math.cos((heading * Math.PI) / 180);
      const e = 0.008 * Math.sin((heading * Math.PI) / 180);
      lLat += d;
      lLon += e;
      p.lat = parseFloat(lLat.toFixed(5));
      p.lon = parseFloat(lLon.toFixed(5));
    }
  }

  if (options?.erratic) {
    for (let i = 5; i < points.length; i += 2) {
      points[i].sog = parseFloat((points[i].sog * (0.35 + Math.random() * 1.7)).toFixed(1));
      points[i].cog = (points[i].cog + (Math.random() - 0.5) * 85) % 360;
      if (points[i].cog < 0) points[i].cog += 360;
    }
  }

  return { mmsi, name, type, points };
}

export function generateSampleTracks(): VesselTrack[] {
  const base = Date.now() - 1000 * 60 * 60 * 38;

  // Region focus: Northern Australia / Arafura & Timor Sea (well offshore)
  // Increased number of vessels for better visual density and statistics
  const tracks: VesselTrack[] = [
    // Normal vessels
    createVessel('503123456', 'Coral Venture', 'Fishing', [-11.35, 131.15], 7.8, 285, 46, 48),
    createVessel('503987654', 'Southern Pride', 'Fishing', [-11.95, 129.85], 6.4, 105, 51, 42),
    createVessel('565432109', 'MV Cape York', 'Cargo', [-12.55, 132.95], 14.2, 265, 42, 55),
    createVessel('563210987', 'Pacific Bulk', 'Bulk', [-10.55, 128.65], 12.8, 155, 38, 52),
    createVessel('503556677', 'HMAS Vigilant', 'Patrol', [-10.95, 131.55], 18.5, 310, 34, 38, { erratic: false }),
    createVessel('503778899', 'Ocean Sentinel', 'Research', [-13.65, 127.35], 9.1, 35, 29, 60),
    createVessel('503112244', 'Arafura Trader', 'Cargo', [-11.65, 133.15], 13.5, 240, 41, 50),
    createVessel('503998877', 'Timor Spirit', 'Tanker', [-12.15, 129.15], 11.9, 175, 39, 48),

    // Anomalous vessels
    createVessel('503112233', 'Pacific Star', 'Fishing', [-11.05, 129.95], 7.1, 95, 48, 47, {
      spoofJumpAt: 19,
    }),
    createVessel('565998877', 'Horizon Trader', 'Tanker', [-11.45, 128.25], 11.5, 215, 39, 50, {
      gapAfterIndex: 13,
    }),
    createVessel('503445566', 'Silverfin', 'Fishing', [-11.15, 130.55], 7.6, 265, 47, 45, {
      loiterStart: 21,
      loiterDuration: 9,
    }),
    createVessel('503667788', 'Blue Horizon', 'Fishing', [-11.35, 130.75], 7.9, 85, 46, 46, {
      loiterStart: 22,
      loiterDuration: 9,
    }),
    createVessel('503334455', 'Arafura Dawn', 'Cargo', [-10.25, 131.85], 13.2, 190, 40, 49, {
      erratic: true,
    }),
    createVessel('503221133', 'Ghost Runner', 'Fishing', [-12.25, 132.15], 6.8, 310, 44, 45, {
      gapAfterIndex: 18,
    }),
  ];

  return tracks;
}

// Export a static GeoJSON version for download
export function tracksToGeoJSON(tracks: VesselTrack[]) {
  const features: any[] = [];

  tracks.forEach((track) => {
    const coords = track.points.map((p) => [p.lon, p.lat]);
    features.push({
      type: 'Feature',
      properties: {
        mmsi: track.mmsi,
        name: track.name,
        vesselType: track.type,
        pointCount: track.points.length,
        startTime: new Date(track.points[0].ts).toISOString(),
        endTime: new Date(track.points[track.points.length - 1].ts).toISOString(),
      },
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
    });

    // Also emit points as a separate layer (thinned)
    track.points.forEach((p, idx) => {
      if (idx % 4 === 0) {
        features.push({
          type: 'Feature',
          properties: {
            mmsi: track.mmsi,
            name: track.name,
            ts: p.ts,
            sog: p.sog,
            cog: p.cog,
          },
          geometry: {
            type: 'Point',
            coordinates: [p.lon, p.lat],
          },
        });
      }
    });
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Parse an uploaded GeoJSON file (our exported format or simple AIS-derived)
 * into VesselTrack[] that the demo can use.
 */
export function parseGeoJSONToTracks(geojson: any): VesselTrack[] {
  if (!geojson || geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) {
    throw new Error('Invalid GeoJSON: expected FeatureCollection');
  }

  const trackMap = new Map<string, {
    mmsi: string;
    name: string;
    type: VesselType;
    pointMap: Map<number, AISPoint>; // use ts as key for dedup
  }>();

  for (const feature of geojson.features) {
    const props = feature.properties || {};
    const geom = feature.geometry;

    if (!geom) continue;

    // Try to extract identity
    const mmsi: string = props.mmsi || props.MMSI || props.vesselId || 'unknown';
    const name: string = props.name || props.vesselName || `Vessel ${mmsi.slice(-4)}`;
    const rawType = (props.vesselType || props.type || props.shipType || 'Cargo') as string;
    const type: VesselType = (['Fishing', 'Cargo', 'Bulk', 'Tanker', 'Patrol', 'Research', 'Passenger'] as const)
      .includes(rawType as any) ? (rawType as VesselType) : 'Cargo';

    if (!trackMap.has(mmsi)) {
      trackMap.set(mmsi, { mmsi, name, type, pointMap: new Map() });
    }
    const trackEntry = trackMap.get(mmsi)!;

    if (geom.type === 'Point') {
      const [lon, lat] = geom.coordinates;
      const ts = props.ts || props.timestamp || props.time || Date.now();
      const sog = Number(props.sog ?? props.speed ?? 8);
      const cog = Number(props.cog ?? props.course ?? 0);

      if (typeof lat === 'number' && typeof lon === 'number') {
        trackEntry.pointMap.set(Number(ts), {
          lat: Number(lat),
          lon: Number(lon),
          ts: Number(ts),
          sog: isNaN(sog) ? 8 : sog,
          cog: isNaN(cog) ? 0 : cog,
        });
      }
    }

    if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
      // If we have no point data yet, synthesize points along the line
      // (timestamps will be faked relative to now)
      const coords = geom.coordinates as number[][];
      if (coords.length > 1 && trackEntry.pointMap.size === 0) {
        const baseTs = Date.now() - 1000 * 60 * 60 * 30;
        const interval = 1000 * 60 * 45; // ~45 min spacing as fallback
        coords.forEach((c, i) => {
          const [lon, lat] = c;
          if (typeof lat === 'number' && typeof lon === 'number') {
            trackEntry.pointMap.set(baseTs + i * interval, {
              lat: Number(lat),
              lon: Number(lon),
              ts: baseTs + i * interval,
              sog: 8 + (i % 3),
              cog: 90 + (i % 5) * 10,
            });
          }
        });
      }
    }
  }

  // Convert to final tracks, sorted by time
  const tracks: VesselTrack[] = [];
  trackMap.forEach((entry) => {
    const points = Array.from(entry.pointMap.values()).sort((a, b) => a.ts - b.ts);
    if (points.length >= 2) {
      tracks.push({
        mmsi: entry.mmsi,
        name: entry.name,
        type: entry.type,
        points,
      });
    }
  });

  return tracks;
}

/**
 * Very simple CSV parser for AIS-like data.
 * Expected headers (case-insensitive): mmsi, lat, lon, [ts|timestamp], [sog|speed], [cog|course], [name], [type]
 */
export function parseCSVToTracks(csvText: string): VesselTrack[] {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) throw new Error('CSV appears empty');

  const header = lines[0].toLowerCase().split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const getIdx = (names: string[]) => header.findIndex(h => names.includes(h));

  const mmsiIdx = getIdx(['mmsi', 'mmsi_id', 'id']);
  const latIdx = getIdx(['lat', 'latitude']);
  const lonIdx = getIdx(['lon', 'long', 'longitude']);
  const tsIdx = getIdx(['ts', 'timestamp', 'time', 'datetime']);
  const sogIdx = getIdx(['sog', 'speed', 'speed_knots']);
  const cogIdx = getIdx(['cog', 'course', 'heading']);
  const nameIdx = getIdx(['name', 'vessel_name']);
  const typeIdx = getIdx(['type', 'vessel_type', 'ship_type']);

  if (mmsiIdx === -1 || latIdx === -1 || lonIdx === -1) {
    throw new Error('CSV must have at least mmsi, lat, lon columns');
  }

  const trackMap = new Map<string, { mmsi: string; name: string; type: VesselType; points: AISPoint[] }>();

  for (let i = 1; i < lines.length; i++) {
    const row = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    if (!row[mmsiIdx]) continue;

    const mmsi = row[mmsiIdx];
    const lat = parseFloat(row[latIdx]);
    const lon = parseFloat(row[lonIdx]);
    if (isNaN(lat) || isNaN(lon)) continue;

    const ts = tsIdx >= 0 ? parseInt(row[tsIdx], 10) || (Date.now() - (lines.length - i) * 1000 * 60 * 30) : (Date.now() - (lines.length - i) * 1000 * 60 * 30);
    const sog = sogIdx >= 0 ? parseFloat(row[sogIdx]) || 7 : 7;
    const cog = cogIdx >= 0 ? parseFloat(row[cogIdx]) || 0 : 0;
    const name = nameIdx >= 0 ? row[nameIdx] : `Vessel-${mmsi.slice(-4)}`;
    const typeRaw = typeIdx >= 0 ? row[typeIdx] : 'Cargo';
    const type: VesselType = (['Fishing','Cargo','Bulk','Tanker','Patrol','Research','Passenger'] as const)
      .includes(typeRaw as any) ? typeRaw as VesselType : 'Cargo';

    if (!trackMap.has(mmsi)) {
      trackMap.set(mmsi, { mmsi, name, type, points: [] });
    }
    trackMap.get(mmsi)!.points.push({ lat, lon, ts, sog, cog });
  }

  const tracks: VesselTrack[] = [];
  trackMap.forEach(entry => {
    const sorted = entry.points.sort((a, b) => a.ts - b.ts);
    if (sorted.length >= 2) {
      tracks.push({ ...entry, points: sorted });
    }
  });

  return tracks;
}

/**
 * Parse an AMSA monthly Vessel Traffic Data shapefile ZIP in the browser.
 * Expects a .zip containing .shp + .dbf (standard ESRI shapefile).
 * 
 * The parser is aggressive about thinning because a full month can contain
 * millions of points. It keeps a representative sample per vessel.
 */
export async function parseAMSAZipToTracks(zipFile: File, options?: {
  maxPointsPerVessel?: number;
  sampleEvery?: number; // e.g. keep every Nth point
}): Promise<VesselTrack[]> {
  const JSZip = (await import('jszip')).default;
  const shapefile = await import('shapefile');

  const maxPerVessel = options?.maxPointsPerVessel ?? 120; // keep demo responsive
  const sampleEvery = options?.sampleEvery ?? 5;

  const zip = await JSZip.loadAsync(zipFile);

  // Find the .shp and .dbf files (case-insensitive)
  let shpEntry: any = null;
  let dbfEntry: any = null;

  zip.forEach((relativePath, entry) => {
    const lower = relativePath.toLowerCase();
    if (lower.endsWith('.shp') && !lower.includes('__macosx')) shpEntry = entry;
    if (lower.endsWith('.dbf') && !lower.includes('__macosx')) dbfEntry = entry;
  });

  if (!shpEntry || !dbfEntry) {
    throw new Error('Could not find .shp and .dbf files inside the ZIP. Make sure you uploaded the full AMSA shapefile ZIP.');
  }

  const shpBuffer = await shpEntry.async('arraybuffer');
  const dbfBuffer = await dbfEntry.async('arraybuffer');

  const source = await shapefile.open(shpBuffer, dbfBuffer);

  const trackMap = new Map<string, {
    mmsi: string;
    name: string;
    type: VesselType;
    rawPoints: AISPoint[];
  }>();

  let record: any;
  let count = 0;

  // Read all features
  while ((record = await source.read()).done === false) {
    const feature = record.value;
    if (!feature || !feature.geometry || feature.geometry.type !== 'Point') continue;

    const props = feature.properties || {};
    const [lon, lat] = feature.geometry.coordinates;

    // Common AMSA / CTS field names (they vary slightly by release)
    const mmsiRaw = props.MMSI ?? props.mmsi ?? props.Mmsi ?? props.IMO ?? props.imo ?? props.CRAFT_ID ?? props.craft_id;
    if (!mmsiRaw) continue;

    const mmsi = String(mmsiRaw).trim();

    const name = String(props.NAME ?? props.VESSEL_NAME ?? props.vessel_name ?? props.Name ?? `MMSI-${mmsi.slice(-4)}`).trim();

    const typeRaw = (props.TYPE ?? props.VESSEL_TYPE ?? props.SHIP_TYPE ?? props.vessel_type ?? 'Cargo').toString();
    const type: VesselType = (['Fishing','Cargo','Bulk','Tanker','Patrol','Research','Passenger'] as const)
      .includes(typeRaw as any) ? typeRaw as VesselType : 'Cargo';

    // Timestamp — AMSA usually has BaseDateTime or TIMESTAMP or similar
    let ts: number;
    const timeVal = props.BaseDateTime ?? props.TIMESTAMP ?? props.timestamp ?? props.TIME ?? props.DateTime ?? props.datetime;
    if (timeVal) {
      ts = new Date(timeVal).getTime();
    } else {
      ts = Date.now() - (count * 1000 * 60 * 30); // fallback synthetic time
    }

    const sog = Number(props.SOG ?? props.sog ?? props.SPEED ?? props.speed ?? 0);
    const cog = Number(props.COG ?? props.cog ?? props.COURSE ?? props.course ?? 0);

    if (typeof lat !== 'number' || typeof lon !== 'number' || isNaN(lat) || isNaN(lon)) continue;

    if (!trackMap.has(mmsi)) {
      trackMap.set(mmsi, { mmsi, name, type, rawPoints: [] });
    }

    trackMap.get(mmsi)!.rawPoints.push({
      lat: Number(lat),
      lon: Number(lon),
      ts: isNaN(ts) ? Date.now() : ts,
      sog: isNaN(sog) ? 6 : sog,
      cog: isNaN(cog) ? 0 : cog,
    });

    count++;
    // Safety break for extremely large files in browser
    if (count > 800000) break;
  }

  // Convert to final tracks with thinning
  const tracks: VesselTrack[] = [];

  trackMap.forEach((entry) => {
    let points = entry.rawPoints.sort((a, b) => a.ts - b.ts);

    // Thin the data
    if (sampleEvery > 1) {
      points = points.filter((_, i) => i % sampleEvery === 0);
    }

    if (points.length > maxPerVessel) {
      const step = Math.ceil(points.length / maxPerVessel);
      points = points.filter((_, i) => i % step === 0).slice(0, maxPerVessel);
    }

    if (points.length >= 2) {
      tracks.push({
        mmsi: entry.mmsi,
        name: entry.name || `Vessel ${entry.mmsi.slice(-4)}`,
        type: entry.type,
        points,
      });
    }
  });

  return tracks;
}
