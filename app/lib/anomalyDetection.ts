import { VesselTrack, VesselAnomaly, AnomalyFlag, AISPoint } from './types';
import { haversineNm } from './aisData';

const NM = 1; // nautical miles

function median(arr: number[]): number {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function stddev(arr: number[], mean: number): number {
  if (arr.length < 2) return 0;
  const variance = arr.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function detectJumps(points: AISPoint[]): { idx: number; distance: number; timeGapMin: number }[] {
  const jumps: { idx: number; distance: number; timeGapMin: number }[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const dtMin = (curr.ts - prev.ts) / 60000;
    if (dtMin < 1) continue;
    const dist = haversineNm(prev.lat, prev.lon, curr.lat, curr.lon);
    const impliedSpeed = dist / (dtMin / 60);
    // Unrealistic jump: > 22 knots implied or > 18nm displacement in short time
    if (dist > 18 || impliedSpeed > 22) {
      jumps.push({ idx: i, distance: dist, timeGapMin: dtMin });
    }
  }
  return jumps;
}

function detectGaps(points: AISPoint[]): { startIdx: number; endIdx: number; gapMin: number }[] {
  const gaps: { startIdx: number; endIdx: number; gapMin: number }[] = [];
  for (let i = 1; i < points.length; i++) {
    const dtMin = (points[i].ts - points[i - 1].ts) / 60000;
    if (dtMin > 180) { // 3 hours+
      gaps.push({ startIdx: i - 1, endIdx: i, gapMin: dtMin });
    }
  }
  return gaps;
}

function detectLoitering(points: AISPoint[], windowSize = 7): boolean {
  let lowSpeedTurns = 0;
  for (let i = windowSize; i < points.length; i++) {
    const slice = points.slice(i - windowSize, i);
    const avgSog = slice.reduce((s, p) => s + p.sog, 0) / slice.length;
    const courseChanges = slice.slice(1).reduce((sum, p, j) => {
      const diff = Math.abs(p.cog - slice[j].cog);
      return sum + Math.min(diff, 360 - diff);
    }, 0);
    if (avgSog < 4.5 && courseChanges / (windowSize - 1) > 35) {
      lowSpeedTurns++;
    }
  }
  return lowSpeedTurns >= 3;
}

function detectRendezvous(tracks: VesselTrack[]): Map<string, { partner: string; startTs: number; endTs: number; distNm: number }[]> {
  const meetings = new Map<string, any[]>();

  for (let a = 0; a < tracks.length; a++) {
    for (let b = a + 1; b < tracks.length; b++) {
      const t1 = tracks[a];
      const t2 = tracks[b];
      let currentMeetStart: number | null = null;
      let lastMeetTs = 0;

      // Simple temporal alignment by nearest timestamp
      let i = 0, j = 0;
      while (i < t1.points.length && j < t2.points.length) {
        const p1 = t1.points[i];
        const p2 = t2.points[j];

        if (p1.ts < p2.ts - 1000 * 60 * 9) { i++; continue; }
        if (p2.ts < p1.ts - 1000 * 60 * 9) { j++; continue; }

        const dist = haversineNm(p1.lat, p1.lon, p2.lat, p2.lon);
        const timeClose = Math.abs(p1.ts - p2.ts) < 1000 * 60 * 22;

        if (dist < 3.8 && timeClose) {
          if (!currentMeetStart) currentMeetStart = Math.min(p1.ts, p2.ts);
          lastMeetTs = Math.max(p1.ts, p2.ts);
        } else {
          if (currentMeetStart && lastMeetTs - currentMeetStart > 1000 * 60 * 38) {
            const rec = { partner: t2.mmsi, startTs: currentMeetStart, endTs: lastMeetTs, distNm: dist };
            if (!meetings.has(t1.mmsi)) meetings.set(t1.mmsi, []);
            if (!meetings.has(t2.mmsi)) meetings.set(t2.mmsi, []);
            meetings.get(t1.mmsi)!.push(rec);
            meetings.get(t2.mmsi)!.push({ ...rec, partner: t1.mmsi });
            currentMeetStart = null;
          }
        }
        i++;
        j++;
      }
    }
  }
  return meetings;
}

export function runAnomalyDetection(tracks: VesselTrack[]): VesselAnomaly[] {
  const rendezvousMap = detectRendezvous(tracks);

  return tracks.map((track): VesselAnomaly => {
    const points = track.points;
    const flags: AnomalyFlag[] = [];
    const attributions: { feature: string; contribution: number; description: string }[] = [];
    const events: VesselAnomaly['events'] = [];

    // 1. Position jumps / spoofing
    const jumps = detectJumps(points);
    if (jumps.length > 0) {
      flags.push('AIS_SPOOF');
      const worst = jumps.reduce((a, b) => (b.distance > a.distance ? b : a));
      attributions.push({
        feature: 'Position jump',
        contribution: Math.min(0.95, 0.55 + Math.min(worst.distance / 55, 0.4)),
        description: `Sudden ${worst.distance.toFixed(1)} nm displacement in ${worst.timeGapMin.toFixed(0)} min`,
      });
      events.push({
        type: 'JUMP',
        startTs: points[Math.max(0, worst.idx - 1)].ts,
        endTs: points[Math.min(points.length - 1, worst.idx + 1)].ts,
        lat: points[worst.idx].lat,
        lon: points[worst.idx].lon,
        description: `AIS position jump of ${worst.distance.toFixed(1)} nm`,
      });
    }

    // 2. Dark / long signal loss
    const gaps = detectGaps(points);
    if (gaps.length > 0) {
      flags.push('DARK_ACTIVITY');
      const worstGap = gaps.reduce((a, b) => (b.gapMin > a.gapMin ? b : a));
      attributions.push({
        feature: 'Transponder gap',
        contribution: Math.min(0.9, 0.5 + Math.min((worstGap.gapMin - 180) / 320, 0.45)),
        description: `${Math.round(worstGap.gapMin / 60)} hour transponder silence`,
      });
      events.push({
        type: 'GAP',
        startTs: points[worstGap.startIdx].ts,
        endTs: points[worstGap.endIdx].ts,
        lat: points[worstGap.startIdx].lat,
        lon: points[worstGap.startIdx].lon,
        description: `${Math.round(worstGap.gapMin)} minute transmission gap`,
      });
    }

    // 3. Loitering
    const isLoitering = detectLoitering(points);
    if (isLoitering) {
      flags.push('LOITERING');
      attributions.push({
        feature: 'Loitering pattern',
        contribution: 0.62,
        description: 'Prolonged low-speed course changes inconsistent with declared activity',
      });
      // find rough window
      const mid = Math.floor(points.length / 2);
      events.push({
        type: 'LOITERING',
        startTs: points[Math.max(0, mid - 9)].ts,
        endTs: points[Math.min(points.length - 1, mid + 6)].ts,
        lat: points[mid].lat,
        lon: points[mid].lon,
        description: 'Extended station-keeping / circling behaviour',
      });
    }

    // 4. Rendezvous / ship-to-ship
    const meets = rendezvousMap.get(track.mmsi) || [];
    if (meets.length > 0) {
      flags.push('RENDEZVOUS');
      const m = meets[0];
      attributions.push({
        feature: 'Vessel co-location',
        contribution: 0.78,
        description: `Proximity < 3.8 nm with ${m.partner} for ${(m.endTs - m.startTs) / 60000} min`,
      });
      events.push({
        type: 'MEET',
        startTs: m.startTs,
        endTs: m.endTs,
        lat: points[Math.floor(points.length / 2)].lat,
        lon: points[Math.floor(points.length / 2)].lon,
        description: `Rendezvous / possible STS transfer with vessel ${m.partner}`,
      });
    }

    // 5. Trajectory deviation (erratic speed/course)
    const speeds = points.map((p) => p.sog);
    const medSpeed = median(speeds);
    const speedDev = stddev(speeds, medSpeed);
    const highVariation = speedDev > 5.8 || speeds.some((s, idx) => idx > 3 && Math.abs(s - speeds[idx - 1]) > 7.5);

    const courseJitter = points.slice(1).reduce((sum, p, i) => {
      const diff = Math.abs(p.cog - points[i].cog);
      return sum + Math.min(diff, 360 - diff);
    }, 0) / Math.max(1, points.length - 1);

    if (highVariation || courseJitter > 42) {
      flags.push('TRAJECTORY_DEVIATION');
      attributions.push({
        feature: 'Path instability',
        contribution: highVariation ? 0.71 : 0.48,
        description: highVariation
          ? 'Extreme speed variance inconsistent with vessel type'
          : 'Erratic course changes in open water',
      });
    }

    // Base score from number + strength of signals
    let score = 0.06;
    if (flags.includes('AIS_SPOOF')) score += 0.34;
    if (flags.includes('DARK_ACTIVITY')) score += 0.29;
    if (flags.includes('RENDEZVOUS')) score += 0.27;
    if (flags.includes('LOITERING')) score += 0.22;
    if (flags.includes('TRAJECTORY_DEVIATION')) score += 0.18;

    // Boost from attribution strength
    const attrBoost = attributions.reduce((s, a) => s + a.contribution * 0.18, 0);
    score = Math.min(0.98, Math.max(0.03, score + attrBoost));

    // If very clean track, keep low
    if (flags.length === 0) score = Math.min(score, 0.11);

    // Sort attributions by contribution desc
    attributions.sort((a, b) => b.contribution - a.contribution);

    return {
      mmsi: track.mmsi,
      name: track.name,
      type: track.type,
      anomalyScore: parseFloat(score.toFixed(2)),
      flags,
      attributions: attributions.length ? attributions : [{ 
        feature: 'Normal regime', 
        contribution: 0.1, 
        description: 'Consistent with historical traffic patterns for vessel class' 
      }],
      events,
    };
  });
}

// Helper: get time bounds of all tracks
export function getGlobalTimeRange(tracks: VesselTrack[]): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  tracks.forEach((t) => {
    t.points.forEach((p) => {
      if (p.ts < min) min = p.ts;
      if (p.ts > max) max = p.ts;
    });
  });
  return [min, max];
}

// Filter tracks to a time window (inclusive)
export function filterTracksToTime(tracks: VesselTrack[], start: number, end: number): VesselTrack[] {
  return tracks.map((t) => ({
    ...t,
    points: t.points.filter((p) => p.ts >= start && p.ts <= end),
  })).filter((t) => t.points.length > 1);
}
