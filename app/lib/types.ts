export type VesselType = 
  | 'Fishing' 
  | 'Cargo' 
  | 'Bulk' 
  | 'Tanker' 
  | 'Passenger' 
  | 'Patrol' 
  | 'Research';

export interface AISPoint {
  lat: number;
  lon: number;
  ts: number;        // unix ms
  sog: number;       // speed over ground (knots)
  cog: number;       // course over ground (degrees)
}

export interface VesselTrack {
  mmsi: string;
  name: string;
  type: VesselType;
  points: AISPoint[];
}

export type AnomalyFlag = 
  | 'AIS_SPOOF' 
  | 'DARK_ACTIVITY' 
  | 'RENDEZVOUS' 
  | 'LOITERING' 
  | 'TRAJECTORY_DEVIATION';

export interface FeatureAttribution {
  feature: string;
  contribution: number; // 0-1
  description: string;
}

export interface VesselAnomaly {
  mmsi: string;
  name: string;
  type: VesselType;
  anomalyScore: number;      // 0-1
  flags: AnomalyFlag[];
  attributions: FeatureAttribution[];
  // Highlighted event windows for the UI
  events: {
    type: AnomalyFlag | 'JUMP' | 'GAP' | 'MEET';
    startTs: number;
    endTs: number;
    lat?: number;
    lon?: number;
    description: string;
  }[];
}

export interface DemoState {
  tracks: VesselTrack[];
  anomalies: VesselAnomaly[];
  selectedMmsi: string | null;
  timeRange: [number, number]; // [startTs, endTs] of visible window
  minScore: number;
  enabledFlags: AnomalyFlag[];
  enabledTypes: VesselType[];
}
