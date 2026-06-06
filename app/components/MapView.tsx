'use client';

import React, { useMemo } from 'react';
import { VesselTrack, VesselAnomaly, AnomalyFlag } from '../lib/types';

// We import leaflet + react-leaflet only inside the browser
// This component is already dynamically imported with ssr:false from parent

let L: any;
let MapContainer: any;
let TileLayer: any;
let Polyline: any;
let Polygon: any;
let CircleMarker: any;
let Popup: any;

if (typeof window !== 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  L = require('leaflet');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const RL = require('react-leaflet');
  MapContainer = RL.MapContainer;
  TileLayer = RL.TileLayer;
  Polyline = RL.Polyline;
  Polygon = RL.Polygon;
  CircleMarker = RL.CircleMarker;
  Popup = RL.Popup;

  // Fix default icons (only in browser)
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  });
}

interface MapViewProps {
  tracks: VesselTrack[];
  anomalies: VesselAnomaly[];
  selectedMmsi: string | null;
  onSelectVessel: (mmsi: string | null) => void;
  timeStart: number;
  timeEnd: number;
  enabledFlags: AnomalyFlag[];
  showDensity: boolean;
  showEEZ?: boolean;
  showBathymetry?: boolean;
}

function getVesselColor(mmsi: string, anomalies: VesselAnomaly[]): string {
  const a = anomalies.find((x) => x.mmsi === mmsi);
  if (!a) return '#22c55e';
  if (a.anomalyScore > 0.72) return '#ef4444';
  if (a.anomalyScore > 0.38) return '#f59e0b';
  return '#22c55e';
}

function getTrackOpacity(mmsi: string, anomalies: VesselAnomaly[], selected: string | null): number {
  if (selected && selected !== mmsi) return 0.28;
  const a = anomalies.find((x) => x.mmsi === mmsi);
  if (!a) return 0.75;
  if (a.anomalyScore > 0.72) return 0.95;
  if (a.anomalyScore > 0.38) return 0.88;
  return 0.75;
}

function getVisiblePoints(track: VesselTrack, start: number, end: number) {
  return track.points.filter((p) => p.ts >= start && p.ts <= end);
}

export default function MapView({
  tracks,
  anomalies,
  selectedMmsi,
  onSelectVessel,
  timeStart,
  timeEnd,
  enabledFlags,
  showDensity,
  showEEZ = true,
  showBathymetry = true,
}: MapViewProps) {
  const visibleTracks = useMemo(() => {
    return tracks
      .map((t) => ({
        ...t,
        points: getVisiblePoints(t, timeStart, timeEnd),
      }))
      .filter((t) => t.points.length >= 2);
  }, [tracks, timeStart, timeEnd]);

  const center: [number, number] = [-11.9, 130.2];

  const renderedTracks = useMemo(() => {
    return visibleTracks.map((track) => {
      const color = getVesselColor(track.mmsi, anomalies);
      const opacity = getTrackOpacity(track.mmsi, anomalies, selectedMmsi);
      const isSelected = selectedMmsi === track.mmsi;
      const coords: [number, number][] = track.points.map((p) => [p.lat, p.lon]);

      const anomaly = anomalies.find((a) => a.mmsi === track.mmsi);
      const eventPoints: any[] = [];
      if (anomaly) {
        anomaly.events.forEach((ev) => {
          if (ev.lat && ev.lon) {
            const relevant =
              enabledFlags.length === 0 ||
              (ev.type !== 'JUMP' && ev.type !== 'GAP' && enabledFlags.includes(ev.type as AnomalyFlag)) ||
              (ev.type === 'JUMP' && enabledFlags.includes('AIS_SPOOF')) ||
              (ev.type === 'GAP' && enabledFlags.includes('DARK_ACTIVITY'));

            if (relevant) {
              eventPoints.push({ lat: ev.lat, lon: ev.lon, type: ev.type });
            }
          }
        });
      }

      return {
        mmsi: track.mmsi,
        name: track.name,
        type: track.type,
        coords,
        color,
        opacity,
        isSelected,
        eventPoints,
        points: track.points,
      };
    });
  }, [visibleTracks, anomalies, selectedMmsi, enabledFlags]);

  const densityPoints = useMemo(() => {
    if (!showDensity) return [];
    const pts: { lat: number; lon: number }[] = [];
    tracks.forEach((t) => {
      t.points.forEach((p, i) => {
        if (i % 3 === 0) pts.push({ lat: p.lat, lon: p.lon });
      });
    });
    return pts;
  }, [tracks, showDensity]);

  // Server / build guard
  if (typeof window === 'undefined' || !MapContainer) {
    return (
      <div className="map-container w-full h-[520px] lg:h-[580px] flex items-center justify-center bg-[#0b1424] text-[#64748b] text-sm border border-[#1e3a5f] rounded-xl">
        <div className="text-center">
          <div className="mb-2">Loading maritime map…</div>
          <div className="text-[10px] text-[#475569]">Australian Search &amp; Rescue Region • AIS Tracks</div>
        </div>
      </div>
    );
  }

  return (
    <div className="map-container w-full h-[520px] lg:h-[580px] relative rounded-xl overflow-hidden border border-[#1e3a5f]">
      <MapContainer
        center={center}
        zoom={7.2}
        minZoom={5}
        maxZoom={13}
        style={{ height: '100%', width: '100%', background: '#0b1424' }}
        zoomControl
        attributionControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          subdomains={['a', 'b', 'c', 'd']}
          className="map-tiles"
        />

        {/* Faint EEZ (Exclusive Economic Zone) overlay - approximate northern Australian waters */}
        {showEEZ && (
          <Polygon
            positions={[
              [-9.2, 127.5], [-9.5, 135.0], [-10.8, 138.5], [-13.5, 138.2],
              [-15.0, 135.8], [-14.8, 127.0], [-13.0, 124.5], [-10.5, 125.0],
              [-9.2, 127.5]
            ]}
            pathOptions={{
              color: '#0ea5e9',
              weight: 1.5,
              opacity: 0.25,
              fillOpacity: 0.06,
              dashArray: '6 4',
            }}
          />
        )}

        {/* Faint bathymetry / continental shelf contours (approximate 200m shelf break) */}
        {showBathymetry && (
          <>
            {/* Shelf edge - Timor Sea / Arafura */}
            <Polyline
              positions={[
                [-10.8, 127.8], [-11.4, 129.2], [-11.9, 130.8], [-12.3, 132.6], [-12.1, 134.4]
              ]}
              pathOptions={{ color: '#22d3ee', weight: 1.25, opacity: 0.22, dashArray: '2 6' }}
            />
            {/* Deeper contour */}
            <Polyline
              positions={[
                [-11.3, 127.0], [-12.0, 128.6], [-12.6, 130.5], [-13.0, 132.8], [-12.7, 135.0]
              ]}
              pathOptions={{ color: '#67e8f9', weight: 1, opacity: 0.15, dashArray: '1 5' }}
            />
          </>
        )}

        {showDensity &&
          densityPoints.map((pt, idx) => (
            <CircleMarker
              key={`d-${idx}`}
              center={[pt.lat, pt.lon]}
              radius={2.5}
              pathOptions={{
                color: '#334155',
                fillColor: '#475569',
                fillOpacity: 0.18,
                weight: 0,
              }}
            />
          ))}

        {renderedTracks.map((rt) => (
          <Polyline
            key={rt.mmsi}
            positions={rt.coords}
            pathOptions={{
              color: rt.color,
              weight: rt.isSelected ? 5.5 : 3.5,
              opacity: rt.isSelected ? 0.95 : rt.opacity,
              lineCap: 'round',
              lineJoin: 'round',
            }}
            eventHandlers={{
              click: () => onSelectVessel(rt.mmsi),
            }}
          />
        ))}

        {renderedTracks.map((rt) => {
          const last = rt.points[rt.points.length - 1];
          if (!last) return null;

          const isHigh = rt.color === '#ef4444';
          return (
            <CircleMarker
              key={`marker-${rt.mmsi}`}
              center={[last.lat, last.lon]}
              radius={rt.isSelected ? 8.5 : isHigh ? 7 : 5.5}
              pathOptions={{
                color: '#0a1628',
                fillColor: rt.color,
                fillOpacity: 1,
                weight: rt.isSelected ? 3.5 : 2,
              }}
              eventHandlers={{
                click: () => onSelectVessel(rt.mmsi),
              }}
            >
              <Popup>
                <div className="text-sm min-w-[180px]">
                  <div className="font-semibold text-white">{rt.name}</div>
                  <div className="text-xs text-slate-400">{rt.type} • MMSI {rt.mmsi}</div>
                  <div className="mt-1.5 text-xs">
                    Last: {last.sog.toFixed(1)} kn @ {last.cog}°
                  </div>
                  <button
                    onClick={() => onSelectVessel(rt.mmsi)}
                    className="mt-2 text-xs px-2.5 py-1 rounded bg-[#38bdf8] text-[#0a1628] font-medium"
                  >
                    View in Explainability Panel →
                  </button>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}

        {renderedTracks.map((rt) =>
          rt.eventPoints.map((ev, i) => (
            <CircleMarker
              key={`ev-${rt.mmsi}-${i}`}
              center={[ev.lat, ev.lon]}
              radius={6.5}
              pathOptions={{
                color: '#0a1628',
                fillColor: ev.type === 'JUMP' || ev.type === 'GAP' ? '#f43f5e' : '#a78bfa',
                fillOpacity: 1,
                weight: 2.5,
              }}
              eventHandlers={{ click: () => onSelectVessel(rt.mmsi) }}
            >
              <Popup>
                <div className="text-xs">
                  <span className="font-semibold">{ev.type}</span>
                  <br />
                  {rt.name}
                </div>
              </Popup>
            </CircleMarker>
          ))
        )}
      </MapContainer>

      <div className="absolute bottom-3 right-3 z-[1000] bg-[#0a1628]/90 backdrop-blur px-3 py-1.5 rounded-lg border border-[#1e3a5f] text-[10px] text-slate-400 flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-px bg-[#22c55e]" /> Normal
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-px bg-[#f59e0b]" /> Medium
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-px bg-[#ef4444]" /> High
        </div>
        {(showEEZ || showBathymetry) && (
          <div className="flex items-center gap-1.5 border-l border-[#1e3a5f] pl-2">
            <div className="w-2 h-px bg-[#0ea5e9] opacity-60" /> EEZ / Shelf
          </div>
        )}
      </div>

      {/* Subtle map title + disclaimer */}
      <div className="absolute top-3 left-3 z-[1000] px-2.5 py-1 text-[10px] font-medium bg-[#0a1628]/80 backdrop-blur rounded text-[#94a3b8] border border-[#1e3a5f]">
        Australian Waters • AIS Vessel Tracks
      </div>
      <div className="absolute top-3 right-3 z-[1000] px-2 py-0.5 text-[9px] bg-[#0a1628]/70 text-[#64748b] rounded border border-[#1e3a5f]">
        Synthetic data (approximate offshore positions)
      </div>
    </div>
  );
}
