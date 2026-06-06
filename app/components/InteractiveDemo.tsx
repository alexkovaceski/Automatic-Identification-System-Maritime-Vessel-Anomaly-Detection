'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Play, Pause, RotateCcw, Download, Upload, Target, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

// Load MapView completely dynamically with no SSR (Leaflet is browser-only)
const MapView = dynamic(() => import('./MapView'), { ssr: false });
import { VesselTrack, VesselAnomaly, AnomalyFlag, VesselType, DemoState } from '../lib/types';
import { generateSampleTracks, tracksToGeoJSON, parseGeoJSONToTracks, parseCSVToTracks, parseAMSAZipToTracks } from '../lib/aisData';
import { runAnomalyDetection, getGlobalTimeRange, filterTracksToTime } from '../lib/anomalyDetection';
import { formatTimestamp, formatDuration, scoreToLabel, scoreToColor, downloadJSON } from '../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

// Pre-defined scenarios for quick demos
const SCENARIOS = [
  {
    id: 'spoof',
    label: 'AIS Spoofing Event',
    description: 'Pacific Star shows impossible position jump',
    mmsi: '503112233',
  },
  {
    id: 'dark',
    label: 'Dark Vessel Activity',
    description: 'Horizon Trader 4+ hour transmission gap',
    mmsi: '565998877',
  },
  {
    id: 'rendezvous',
    label: 'Rendezvous / STS Transfer',
    description: 'Silverfin + Blue Horizon co-located in remote area',
    mmsi: '503445566',
  },
  {
    id: 'loiter',
    label: 'Loitering Pattern',
    description: 'Prolonged station-keeping inconsistent with type',
    mmsi: '503445566',
  },
];

const ALL_FLAGS: AnomalyFlag[] = ['AIS_SPOOF', 'DARK_ACTIVITY', 'RENDEZVOUS', 'LOITERING', 'TRAJECTORY_DEVIATION'];
const FLAG_LABELS: Record<AnomalyFlag, string> = {
  AIS_SPOOF: 'AIS Spoof',
  DARK_ACTIVITY: 'Dark Activity',
  RENDEZVOUS: 'Rendezvous',
  LOITERING: 'Loitering',
  TRAJECTORY_DEVIATION: 'Deviation',
};

const ALL_TYPES: VesselType[] = ['Fishing', 'Cargo', 'Bulk', 'Tanker', 'Patrol', 'Research', 'Passenger'];

export default function InteractiveDemo() {
  // Core data
  const [baseTracks, setBaseTracks] = useState<VesselTrack[]>(() => generateSampleTracks());
  const [baseAnomalies, setBaseAnomalies] = useState<VesselAnomaly[]>(() => 
    runAnomalyDetection(generateSampleTracks())
  );

  const [timeRange, setTimeRange] = useState<[number, number]>(() => getGlobalTimeRange(baseTracks));
  const [currentWindow, setCurrentWindow] = useState<[number, number]>(() => getGlobalTimeRange(baseTracks));

  const [selectedMmsi, setSelectedMmsi] = useState<string | null>(null);
  const [minScore, setMinScore] = useState(0.25);
  const [enabledFlags, setEnabledFlags] = useState<AnomalyFlag[]>([...ALL_FLAGS]);
  const [enabledTypes, setEnabledTypes] = useState<VesselType[]>([...ALL_TYPES]);
  const [showDensity, setShowDensity] = useState(true);
  const [showEEZ, setShowEEZ] = useState(true);
  const [showBathymetry, setShowBathymetry] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState(1);

  // Derived filtered data
  const filteredTracks = useMemo(() => {
    const windowed = filterTracksToTime(baseTracks, currentWindow[0], currentWindow[1]);
    return windowed.filter((t) => enabledTypes.includes(t.type));
  }, [baseTracks, currentWindow, enabledTypes]);

  const filteredAnomalies = useMemo(() => {
    return baseAnomalies
      .filter((a) => a.anomalyScore >= minScore)
      .filter((a) => enabledTypes.includes(a.type))
      .filter((a) => {
        if (enabledFlags.length === 0) return true;
        // Show vessel if it has any of the enabled flags or has low score (normal)
        if (a.anomalyScore < 0.22) return true;
        return a.flags.some((f) => enabledFlags.includes(f));
      });
  }, [baseAnomalies, minScore, enabledTypes, enabledFlags]);

  const selectedAnomaly = useMemo(() => 
    filteredAnomalies.find((a) => a.mmsi === selectedMmsi) || null, 
    [filteredAnomalies, selectedMmsi]
  );

  const sortedAnomalies = useMemo(() => {
    return [...filteredAnomalies].sort((a, b) => b.anomalyScore - a.anomalyScore);
  }, [filteredAnomalies]);

  // Time controls
  const [globalStart, globalEnd] = timeRange;
  const totalDuration = globalEnd - globalStart;
  const windowDuration = currentWindow[1] - currentWindow[0];
  const windowProgress = ((currentWindow[0] - globalStart) / totalDuration) * 100;

  // Playback
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setCurrentWindow(([start, end]) => {
          const step = (totalDuration * 0.012) * playSpeed;
          let newStart = start + step;
          let newEnd = end + step;

          if (newEnd > globalEnd) {
            newEnd = globalEnd;
            newStart = Math.max(globalStart, newEnd - windowDuration);
            setIsPlaying(false);
          }
          return [newStart, newEnd];
        });
      }, 110);
    }
    return () => { if (interval) clearInterval(interval); };
  }, [isPlaying, playSpeed, totalDuration, globalStart, globalEnd, windowDuration]);

  function resetTime() {
    setCurrentWindow(timeRange);
    setIsPlaying(false);
  }

  function togglePlay() {
    if (currentWindow[1] >= globalEnd - 1000 * 60) {
      setCurrentWindow([globalStart, globalStart + windowDuration]);
    }
    setIsPlaying(!isPlaying);
  }

  function scrubTo(percent: number) {
    const newStart = globalStart + (totalDuration * percent) / 100;
    const newEnd = Math.min(globalEnd, newStart + windowDuration);
    setCurrentWindow([newStart, newEnd]);
    setIsPlaying(false);
  }

  // Selection + scenarios
  function selectVessel(mmsi: string | null) {
    setSelectedMmsi(mmsi);
    if (mmsi) {
      // Auto-adjust time window to include interesting parts of this vessel
      const track = baseTracks.find((t) => t.mmsi === mmsi);
      if (track) {
        const mid = track.points[Math.floor(track.points.length * 0.55)]?.ts || track.points[0].ts;
        const halfWin = windowDuration / 2;
        const ns = Math.max(globalStart, mid - halfWin * 0.7);
        const ne = Math.min(globalEnd, ns + windowDuration);
        setCurrentWindow([ns, ne]);
      }
    }
  }

  function loadScenario(scenario: typeof SCENARIOS[0]) {
    const anomaly = baseAnomalies.find((a) => a.mmsi === scenario.mmsi);
    if (!anomaly) return;

    selectVessel(scenario.mmsi);

    // Focus time around first interesting event or mid-track
    const track = baseTracks.find((t) => t.mmsi === scenario.mmsi)!;
    const focusTs = anomaly.events[0]?.startTs || track.points[Math.floor(track.points.length * 0.48)].ts;

    const half = (totalDuration * 0.18);
    const ns = Math.max(globalStart, focusTs - half);
    const ne = Math.min(globalEnd, ns + windowDuration * 0.9);
    setCurrentWindow([ns, ne]);

    // Make sure relevant flags are enabled
    if (anomaly.flags.length) {
      setEnabledFlags((prev) => Array.from(new Set([...prev, ...anomaly.flags])));
    }

    toast.success(`Loaded: ${scenario.label}`, { description: scenario.description });
  }

  // Filters
  function toggleFlag(flag: AnomalyFlag) {
    setEnabledFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  }

  function toggleType(type: VesselType) {
    setEnabledTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  }

  function resetFilters() {
    setMinScore(0.25);
    setEnabledFlags([...ALL_FLAGS]);
    setEnabledTypes([...ALL_TYPES]);
    setShowDensity(true);
  }

  // Data actions
  function handleExportGeoJSON() {
    const geo = tracksToGeoJSON(baseTracks);
    downloadJSON(geo, 'amsa-sample-tracks.geojson');
    toast.success('Exported GeoJSON', { description: 'Sample AMSA-style vessel tracks downloaded' });
  }

  function handleExportReport() {
    const report = {
      generated: new Date().toISOString(),
      summary: {
        totalVessels: baseTracks.length,
        flagged: baseAnomalies.filter((a) => a.anomalyScore > 0.35).length,
        high: baseAnomalies.filter((a) => a.anomalyScore > 0.72).length,
      },
      vessels: baseAnomalies.map((a) => ({
        mmsi: a.mmsi,
        name: a.name,
        type: a.type,
        anomalyScore: a.anomalyScore,
        flags: a.flags,
        topFeatures: a.attributions.slice(0, 2),
      })),
    };
    downloadJSON(report, 'maritime-anomaly-report.json');
    toast.success('Report exported');
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      let newTracks: VesselTrack[] = [];

      if (file.name.endsWith('.geojson') || file.name.endsWith('.json')) {
        const parsed = JSON.parse(text);
        newTracks = parseGeoJSONToTracks(parsed);
      } else if (file.name.endsWith('.csv')) {
        newTracks = parseCSVToTracks(text);
      } else {
        toast.error('Unsupported format. Please upload .geojson, .json or .csv');
        e.target.value = '';
        return;
      }

      if (newTracks.length === 0) {
        throw new Error('No valid vessel tracks found in file');
      }

      const newAnomalies = runAnomalyDetection(newTracks);
      const newTimeRange = getGlobalTimeRange(newTracks);

      setBaseTracks(newTracks);
      setBaseAnomalies(newAnomalies);
      setTimeRange(newTimeRange);
      setCurrentWindow(newTimeRange);
      setSelectedMmsi(null);
      setIsPlaying(false);

      toast.success(`Ingested ${newTracks.length} vessels`, {
        description: `Found ${newAnomalies.filter(a => a.anomalyScore > 0.35).length} anomalies. Detection re-run automatically.`,
      });
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to ingest file', { description: err?.message || 'Check console for details' });
    }
    e.target.value = '';
  }

  // Special handler for real AMSA monthly shapefile ZIPs
  async function handleAMSAZipUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.zip')) {
      toast.error('Please upload the AMSA .zip file (the one containing .shp + .dbf)');
      e.target.value = '';
      return;
    }

    const toastId = toast.loading('Parsing AMSA shapefile (this can take 10-30s for large months)...');

    try {
      const newTracks = await parseAMSAZipToTracks(file, {
        maxPointsPerVessel: 90,
        sampleEvery: 4,
      });

      if (newTracks.length === 0) {
        throw new Error('No vessel tracks could be extracted. The file may use unexpected attribute names.');
      }

      const newAnomalies = runAnomalyDetection(newTracks);
      const newTimeRange = getGlobalTimeRange(newTracks);

      setBaseTracks(newTracks);
      setBaseAnomalies(newAnomalies);
      setTimeRange(newTimeRange);
      setCurrentWindow(newTimeRange);
      setSelectedMmsi(null);
      setIsPlaying(false);

      toast.success(`Loaded real AMSA data: ${newTracks.length} vessels`, {
        id: toastId,
        description: `${newAnomalies.filter(a => a.anomalyScore > 0.35).length} anomalies detected. Data has been thinned for browser performance.`,
      });
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to parse AMSA shapefile', {
        id: toastId,
        description: err?.message || String(err),
      });
    }
    e.target.value = '';
  }

  function resetDemo() {
    const fresh = generateSampleTracks();
    const freshAnoms = runAnomalyDetection(fresh);
    setBaseTracks(fresh);
    setBaseAnomalies(freshAnoms);
    const tr = getGlobalTimeRange(fresh);
    setTimeRange(tr);
    setCurrentWindow(tr);
    setSelectedMmsi(null);
    setMinScore(0.25);
    setEnabledFlags([...ALL_FLAGS]);
    setEnabledTypes([...ALL_TYPES]);
    setIsPlaying(false);
    setShowDensity(true);
    toast('Demo reset to original sample data');
  }

  return (
    <div className="space-y-4">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Target className="w-4 h-4 text-[#38bdf8]" />
            LIVE DEMO — Client-side Detection
          </div>
          <div className="text-xs px-2 py-0.5 rounded bg-[#162a44] text-[#94a3b8] border border-[#1e3a5f]">
            {filteredTracks.length} vessels • {filteredAnomalies.filter((a) => a.anomalyScore > 0.35).length} flagged
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={resetDemo} className="btn btn-sm btn-secondary flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" /> Reload Original Sample
          </button>
          <label className="btn btn-sm btn-secondary flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Upload Your Data (GeoJSON/CSV)
            <input type="file" accept=".json,.geojson,.csv" onChange={handleFileUpload} className="hidden" />
          </label>
          <label className="btn btn-sm btn-secondary flex items-center gap-1.5 cursor-pointer border border-[#38bdf8]/60" title="Download a monthly ZIP from AMSA first, then upload here">
            <Upload className="w-3.5 h-3.5" /> Load Real AMSA Shapefile (.zip)
            <input type="file" accept=".zip" onChange={handleAMSAZipUpload} className="hidden" />
          </label>
          <button onClick={handleExportGeoJSON} className="btn btn-sm btn-secondary flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export GeoJSON
          </button>
          <button onClick={handleExportReport} className="btn btn-sm btn-primary flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export Report
          </button>
        </div>
      </div>

      {/* Scenario Quick Loads */}
      <div className="flex flex-wrap gap-2">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            onClick={() => loadScenario(s)}
            className="btn btn-sm btn-ghost border border-[#1e3a5f] hover:border-[#38bdf8]/60 text-xs"
          >
            {s.label}
          </button>
        ))}
        <button onClick={() => { setSelectedMmsi(null); resetTime(); }} className="btn btn-sm btn-ghost text-xs">
          Clear Selection
        </button>
      </div>

      {/* Download latest AMSA sample helper */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#1e3a5f] bg-[#111f36] px-3 py-2 text-xs">
        <a
          href="https://www.operations.amsa.gov.au/Spatial/DataServices/DigitalData"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-sm btn-secondary flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" /> Download Latest AMSA Monthly Sample
        </a>
        <div className="text-[#94a3b8]">
          New monthly release published early in the following month (e.g. May 2026 data appears in June).
          Download the main ZIP → use the <span className="font-medium text-white">"Load Real AMSA Shapefile (.zip)"</span> button above.
        </div>
      </div>

      {/* How the pipeline works */}
      <div className="text-xs bg-[#111f36] border border-[#1e3a5f] rounded-lg p-3 text-[#94a3b8]">
        <span className="text-[#38bdf8] font-medium">Pipeline:</span> <strong>Ingest</strong> (synthetic / GeoJSON / CSV / real AMSA .zip shapefile) → <strong>Detect</strong> (client-side rules) → <strong>Visualise</strong>. 
        Full months are automatically thinned for browser use.
      </div>

      {/* Main Demo Grid */}
      <div className="demo-grid grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* MAP + Time Scrubber - wrapped as one cohesive block for better border alignment */}
        <div className="lg:col-span-8">
          <div className="card p-2 overflow-hidden" style={{ height: '560px' }}>
            <div className="h-full flex flex-col">
              <div className="flex-1 min-h-0">
                <MapView
                  tracks={filteredTracks}
                  anomalies={filteredAnomalies}
                  selectedMmsi={selectedMmsi}
                  onSelectVessel={selectVessel}
                  timeStart={currentWindow[0]}
                  timeEnd={currentWindow[1]}
                  enabledFlags={enabledFlags}
                  showDensity={showDensity}
                  showEEZ={showEEZ}
                  showBathymetry={showBathymetry}
                />
              </div>

              {/* Time Scrubber integrated inside the map card for tighter borders */}
              <div className="mt-2 pt-3 border-t border-[#1e3a5f]">
                <div className="flex items-center justify-between mb-1.5 px-1 text-xs uppercase tracking-widest text-[#94a3b8]">
                  <div>TIME WINDOW — {formatTimestamp(currentWindow[0])} → {formatTimestamp(currentWindow[1])}</div>
                  <div className="font-mono text-[10px]">{formatDuration(windowDuration)} window</div>
                </div>

                <div className="flex items-center gap-3 px-1">
                  <button
                    onClick={togglePlay}
                    className="btn btn-primary h-8 w-8 p-0 flex items-center justify-center rounded-full"
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                  </button>

                  <button onClick={resetTime} className="btn btn-secondary h-8 px-2.5 text-xs">RESET</button>

                  <div className="flex-1 relative h-2 bg-[#111f36] rounded-full cursor-pointer"
                       onClick={(e) => {
                         const rect = e.currentTarget.getBoundingClientRect();
                         const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                         scrubTo(pct);
                       }}>
                    <div
                      className="absolute h-2 bg-[#38bdf8] rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, windowProgress))}%` }}
                    />
                    <div
                      className="absolute top-1/2 -mt-1 h-3.5 w-3.5 rounded-full bg-white shadow ring-2 ring-[#38bdf8]"
                      style={{ left: `calc(${Math.min(100, Math.max(0, windowProgress))}% - 7px)` }}
                    />
                  </div>

                  <div className="flex items-center gap-1 text-xs text-[#94a3b8]">
                    <span>Speed</span>
                    <select 
                      value={playSpeed} 
                      onChange={(e) => setPlaySpeed(parseFloat(e.target.value))}
                      className="select h-7 py-0 text-xs w-14"
                    >
                      <option value={0.6}>0.6×</option>
                      <option value={1}>1×</option>
                      <option value={1.8}>1.8×</option>
                      <option value={3}>3×</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SIDE PANEL: Controls + Vessel List + Explain */}
        <div className="lg:col-span-4 space-y-4">
          {/* Detection Controls */}
          <div className="card p-4">
            <div className="font-semibold mb-3 flex items-center gap-2 text-sm">
              <AlertTriangle className="w-4 h-4 text-[#f59e0b]" /> ANOMALY FILTERS
            </div>

            <div className="space-y-4">
              {/* Score threshold */}
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <div>Min. Anomaly Score</div>
                  <div className="font-mono text-[#38bdf8]">{minScore.toFixed(2)}</div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.01}
                  value={minScore}
                  onChange={(e) => setMinScore(parseFloat(e.target.value))}
                  className="slider w-full accent-[#38bdf8]"
                />
              </div>

              {/* Flag toggles */}
              <div>
                <div className="text-xs mb-1.5 text-[#94a3b8]">ANOMALY TYPES</div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_FLAGS.map((flag) => {
                    const active = enabledFlags.includes(flag);
                    return (
                      <button
                        key={flag}
                        onClick={() => toggleFlag(flag)}
                        className={`tag text-xs px-2.5 py-px cursor-pointer transition-all ${active ? 'tag-' + flag.toLowerCase().split('_')[0] : 'opacity-50'}`}
                      >
                        {FLAG_LABELS[flag]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vessel types */}
              <div>
                <div className="text-xs mb-1.5 text-[#94a3b8]">VESSEL TYPES</div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_TYPES.map((t) => (
                    <button
                      key={t}
                      onClick={() => toggleType(t)}
                      className={`tag text-xs px-2.5 py-px cursor-pointer ${enabledTypes.includes(t) ? '' : 'opacity-40 line-through'}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showDensity}
                    onChange={(e) => setShowDensity(e.target.checked)}
                    className="accent-[#38bdf8]"
                  />
                  Show traffic density
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showEEZ}
                    onChange={(e) => setShowEEZ(e.target.checked)}
                    className="accent-[#38bdf8]"
                  />
                  EEZ boundary
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showBathymetry}
                    onChange={(e) => setShowBathymetry(e.target.checked)}
                    className="accent-[#38bdf8]"
                  />
                  Shelf contours
                </label>
                <button onClick={resetFilters} className="ml-auto text-xs text-[#64748b] hover:text-white">Reset filters</button>
              </div>
            </div>
          </div>

          {/* Flagged Vessels */}
          <div className="card p-4 flex flex-col h-[272px]">
            <div className="font-semibold mb-2 text-sm flex justify-between">
              <span>FLAGGED VESSELS</span>
              <span className="text-[#94a3b8] font-mono text-xs">{sortedAnomalies.length}</span>
            </div>
            <div className="overflow-auto flex-1 scroll-thin -mx-1 pr-1 space-y-1">
              {sortedAnomalies.length === 0 && (
                <div className="text-xs text-[#64748b] py-4">No vessels match current filters.</div>
              )}
              {sortedAnomalies.map((a) => {
                const isSel = selectedMmsi === a.mmsi;
                const color = scoreToColor(a.anomalyScore);
                return (
                  <button
                    key={a.mmsi}
                    onClick={() => selectVessel(a.mmsi)}
                    className={`w-full text-left px-3 py-2 rounded-lg border transition-all flex flex-col gap-0.5 ${isSel ? 'border-[#38bdf8] bg-[#111f36]' : 'border-[#1e3a5f] hover:bg-[#111f36]'}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-medium text-sm truncate pr-2">{a.name}</div>
                      <div className="font-mono text-[10px] tabular-nums" style={{ color }}>
                        {(a.anomalyScore * 100).toFixed(0)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#64748b]">{a.type}</span>
                      <span className="text-[#64748b]">•</span>
                      <span className={`badge badge-${a.anomalyScore > 0.72 ? 'high' : a.anomalyScore > 0.38 ? 'medium' : 'normal'}`}>
                        {scoreToLabel(a.anomalyScore)}
                      </span>
                      {a.flags.length > 0 && (
                        <span className="text-[#64748b] text-[10px]">{a.flags.length} signals</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Explainability Panel */}
          <div className="card p-4 min-h-[218px]">
            <div className="font-semibold mb-2.5 text-sm">EXPLAINABILITY</div>

            <AnimatePresence mode="wait">
              {!selectedAnomaly ? (
                <div className="text-[#64748b] text-sm py-6">
                  Select a vessel from the list or click a track on the map to see why it was flagged.
                </div>
              ) : (
                <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <div className="text-xl font-semibold tracking-tighter" style={{ color: scoreToColor(selectedAnomaly.anomalyScore) }}>
                        {(selectedAnomaly.anomalyScore * 100).toFixed(0)}%
                      </div>
                      <div className="text-sm text-[#94a3b8]">{selectedAnomaly.name}</div>
                    </div>
                    <div className="text-xs text-[#64748b]">{selectedAnomaly.type} • MMSI {selectedAnomaly.mmsi}</div>
                  </div>

                  {/* Flags */}
                  <div className="flex flex-wrap gap-1">
                    {selectedAnomaly.flags.length ? selectedAnomaly.flags.map((f) => (
                      <span key={f} className={`tag tag-${f.toLowerCase().split('_')[0]}`}>{FLAG_LABELS[f]}</span>
                    )) : <span className="tag">No strong flags</span>}
                  </div>

                  {/* Feature attributions */}
                  <div>
                    <div className="text-xs uppercase tracking-widest text-[#64748b] mb-1.5">CONTRIBUTING FACTORS</div>
                    <div className="space-y-2">
                      {selectedAnomaly.attributions.slice(0, 4).map((attr, idx) => (
                        <div key={idx}>
                          <div className="flex justify-between text-xs mb-0.5">
                            <div>{attr.feature}</div>
                            <div className="font-mono text-[#38bdf8]">{(attr.contribution * 100).toFixed(0)}%</div>
                          </div>
                          <div className="feature-bar">
                            <div style={{ width: `${attr.contribution * 100}%` }} />
                          </div>
                          <div className="text-[11px] text-[#94a3b8] mt-0.5">{attr.description}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Recent events */}
                  {selectedAnomaly.events.length > 0 && (
                    <div className="pt-1">
                      <div className="text-xs uppercase tracking-widest text-[#64748b] mb-1">KEY EVENTS</div>
                      <div className="text-xs space-y-1 text-[#cbd5e1]">
                        {selectedAnomaly.events.slice(0, 3).map((ev, i) => (
                          <div key={i} className="flex gap-2">
                            <span className="font-mono text-[#64748b] whitespace-nowrap">{formatTimestamp(ev.startTs, false)}</span>
                            <span>{ev.description}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Bottom note */}
      <div className="text-[10px] text-[#64748b] px-1">
        All anomaly scoring, clustering logic, and feature attribution runs entirely in your browser using deterministic rules + statistical methods. No data leaves the page.
      </div>
    </div>
  );
}
