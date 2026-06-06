/**
 * Offline converter: AMSA monthly shapefile ZIP → GeoJSON (compatible with this demo)
 *
 * Usage (recommended for large months):
 *
 *   1. Download a monthly ZIP from:
 *      https://www.operations.amsa.gov.au/Spatial/DataServices/DigitalData
 *      (e.g. "Vessel Traffic Data May 2026.zip")
 *
 *   2. Install deps if needed:
 *      npm install shapefile jszip
 *
 *   3. Run:
 *      npx tsx scripts/convert-amsa-shapefile.ts "path/to/Vessel Traffic Data May 2026.zip" output.geojson
 *
 *   4. In the website demo, use the normal "Upload Your Data (GeoJSON/CSV)" button
 *      or the dedicated AMSA .zip button.
 *
 * This script keeps more points than the in-browser version because it runs in Node.
 */

import * as fs from 'fs';
import * as path from 'path';
import JSZip from 'jszip';
import * as shapefile from 'shapefile';

type VesselType = 'Fishing' | 'Cargo' | 'Bulk' | 'Tanker' | 'Patrol' | 'Research' | 'Passenger';

interface AISPoint {
  lat: number;
  lon: number;
  ts: number;
  sog: number;
  cog: number;
}

interface VesselTrack {
  mmsi: string;
  name: string;
  type: VesselType;
  points: AISPoint[];
}

async function convert(zipPath: string, outPath: string, maxPointsPerVessel = 400) {
  console.log(`Reading ${zipPath}...`);
  const zipBuffer = fs.readFileSync(zipPath);
  const zip = await JSZip.loadAsync(zipBuffer);

  let shpEntry: any = null;
  let dbfEntry: any = null;

  zip.forEach((relativePath, entry) => {
    const lower = relativePath.toLowerCase();
    if (lower.endsWith('.shp') && !lower.includes('__macosx')) shpEntry = entry;
    if (lower.endsWith('.dbf') && !lower.includes('__macosx')) dbfEntry = entry;
  });

  if (!shpEntry || !dbfEntry) {
    throw new Error('Could not locate .shp and .dbf inside the ZIP');
  }

  const shpBuffer = await shpEntry.async('arraybuffer');
  const dbfBuffer = await dbfEntry.async('arraybuffer');

  const source = await shapefile.open(shpBuffer, dbfBuffer);

  const trackMap = new Map<string, { mmsi: string; name: string; type: VesselType; points: AISPoint[] }>();

  let record: any;
  let totalPoints = 0;

  while ((record = await source.read()).done === false) {
    const feature = record.value;
    if (!feature?.geometry || feature.geometry.type !== 'Point') continue;

    const props = feature.properties || {};
    const [lon, lat] = feature.geometry.coordinates;

    const mmsiRaw = props.MMSI ?? props.mmsi ?? props.CRAFT_ID;
    if (!mmsiRaw) continue;
    const mmsi = String(mmsiRaw).trim();

    const name = String(props.NAME ?? props.VESSEL_NAME ?? props.Name ?? `MMSI-${mmsi.slice(-4)}`).trim();

    const typeRaw = String(props.TYPE ?? props.VESSEL_TYPE ?? 'Cargo');
    const type: VesselType = (['Fishing','Cargo','Bulk','Tanker','Patrol','Research','Passenger'] as const)
      .includes(typeRaw as any) ? (typeRaw as VesselType) : 'Cargo';

    const timeVal = props.BaseDateTime ?? props.TIMESTAMP ?? props.DateTime;
    const ts = timeVal ? new Date(timeVal).getTime() : Date.now() - totalPoints * 60000;

    const sog = Number(props.SOG ?? props.sog ?? 0);
    const cog = Number(props.COG ?? props.cog ?? 0);

    if (typeof lat !== 'number' || typeof lon !== 'number') continue;

    if (!trackMap.has(mmsi)) {
      trackMap.set(mmsi, { mmsi, name, type, points: [] });
    }

    trackMap.get(mmsi)!.points.push({
      lat: Number(lat),
      lon: Number(lon),
      ts,
      sog: isNaN(sog) ? 0 : sog,
      cog: isNaN(cog) ? 0 : cog,
    });

    totalPoints++;
    if (totalPoints % 100000 === 0) {
      console.log(`  Processed ${totalPoints.toLocaleString()} points...`);
    }
  }

  console.log(`Extracted ${trackMap.size} vessels, ${totalPoints.toLocaleString()} raw points.`);

  const tracks: VesselTrack[] = [];

  trackMap.forEach((entry) => {
    let pts = entry.points.sort((a, b) => a.ts - b.ts);

    // Downsample if too many points
    if (pts.length > maxPointsPerVessel) {
      const step = Math.ceil(pts.length / maxPointsPerVessel);
      pts = pts.filter((_, i) => i % step === 0).slice(0, maxPointsPerVessel);
    }

    if (pts.length >= 2) {
      tracks.push({ ...entry, points: pts });
    }
  });

  const geojson = {
    type: 'FeatureCollection',
    features: tracks.flatMap(track => {
      const coords = track.points.map(p => [p.lon, p.lat]);
      return [
        {
          type: 'Feature',
          properties: {
            mmsi: track.mmsi,
            name: track.name,
            vesselType: track.type,
          },
          geometry: { type: 'LineString', coordinates: coords },
        },
        ...track.points.slice(0, 20).map(p => ({   // light point sample
          type: 'Feature',
          properties: { mmsi: track.mmsi, name: track.name, ts: p.ts, sog: p.sog, cog: p.cog },
          geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
        })),
      ];
    }),
  };

  fs.writeFileSync(outPath, JSON.stringify(geojson, null, 2));
  console.log(`\n✅ Wrote ${tracks.length} vessels to ${outPath}`);
  console.log(`   You can now upload this file in the demo UI.`);
}

const [, , zipArg, outArg] = process.argv;
if (!zipArg || !outArg) {
  console.error('Usage: tsx scripts/convert-amsa-shapefile.ts "path/to/am sa-data.zip" output.geojson');
  process.exit(1);
}

convert(path.resolve(zipArg), path.resolve(outArg)).catch(err => {
  console.error(err);
  process.exit(1);
});
