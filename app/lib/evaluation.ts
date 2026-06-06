import { VesselTrack, AnomalyFlag, VesselAnomaly } from './types';
import { generateSampleTracks } from './aisData';
import { runAnomalyDetection } from './anomalyDetection';

export interface GroundTruth {
  mmsi: string;
  isAnomalous: boolean;
  anomalyTypes: AnomalyFlag[];
}

export interface EvaluationMetrics {
  precision: number;
  recall: number;
  f1: number;
  accuracy: number;
  totalVessels: number;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  trueNegatives: number;
  perType: Record<AnomalyFlag, {
    precision: number;
    recall: number;
    f1: number;
    support: number;
  }>;
}

export interface EvaluationResult {
  metrics: EvaluationMetrics;
  flaggedVessels: VesselAnomaly[];
  groundTruth: GroundTruth[];
  examples: {
    truePositives: { mmsi: string; name: string; detectedTypes: AnomalyFlag[] }[];
    falsePositives: { mmsi: string; name: string; detectedTypes: AnomalyFlag[] }[];
    falseNegatives: { mmsi: string; name: string; expectedTypes: AnomalyFlag[] }[];
  };
}

/**
 * Generate a synthetic dataset with explicit ground truth anomalies injected.
 * This gives us controlled labels for proper accuracy measurement.
 */
export function generateSyntheticLabeledDataset(
  numVessels: number = 42,
  anomalyRate: number = 0.32
): { tracks: VesselTrack[]; groundTruth: GroundTruth[] } {
  // Start from the base generator but we will selectively inject and label
  const baseTracks = generateSampleTracks().slice(0, numVessels);

  const tracks: VesselTrack[] = [];
  const groundTruth: GroundTruth[] = [];

  const anomalyTypes: AnomalyFlag[] = ['AIS_SPOOF', 'DARK_ACTIVITY', 'RENDEZVOUS', 'LOITERING', 'TRAJECTORY_DEVIATION'];

  baseTracks.forEach((track, index) => {
    const shouldBeAnomalous = Math.random() < anomalyRate;
    const injectedTypes: AnomalyFlag[] = [];

    let modifiedTrack = { ...track, points: [...track.points] };

    if (shouldBeAnomalous) {
      // Inject 1-2 anomaly types with some correlation
      const numTypes = Math.random() > 0.6 ? 2 : 1;
      const shuffled = [...anomalyTypes].sort(() => Math.random() - 0.5);

      for (let i = 0; i < numTypes; i++) {
        const type = shuffled[i];
        injectedTypes.push(type);

        // Perform light injections to make the detector more likely to catch them
        if (type === 'AIS_SPOOF' && modifiedTrack.points.length > 10) {
          const idx = Math.floor(modifiedTrack.points.length * 0.4);
          modifiedTrack.points[idx + 1].lat += 0.9 + Math.random() * 0.6;
          modifiedTrack.points[idx + 1].lon += 0.7 + Math.random() * 0.5;
          modifiedTrack.points[idx + 1].sog = Math.max(12, modifiedTrack.points[idx + 1].sog);
        }
        if (type === 'DARK_ACTIVITY' && modifiedTrack.points.length > 8) {
          const idx = Math.floor(modifiedTrack.points.length * 0.35);
          // Simulate gap by shifting later timestamps
          const gapMs = 1000 * 60 * (200 + Math.random() * 140);
          for (let j = idx + 1; j < modifiedTrack.points.length; j++) {
            modifiedTrack.points[j].ts += gapMs;
          }
        }
        if (type === 'LOITERING' && modifiedTrack.points.length > 12) {
          const start = Math.floor(modifiedTrack.points.length * 0.45);
          for (let k = 0; k < 6 && start + k < modifiedTrack.points.length; k++) {
            const p = modifiedTrack.points[start + k];
            p.sog = 1.8 + Math.random() * 1.2;
            p.cog = (p.cog + 45 + k * 30) % 360;
          }
        }
        if (type === 'TRAJECTORY_DEVIATION' && modifiedTrack.points.length > 10) {
          for (let k = 3; k < modifiedTrack.points.length; k += 3) {
            modifiedTrack.points[k].sog = Math.max(1, modifiedTrack.points[k].sog * (0.3 + Math.random() * 1.6));
            modifiedTrack.points[k].cog = (modifiedTrack.points[k].cog + (Math.random() - 0.5) * 110) % 360;
          }
        }
        // RENDEZVOUS is harder to inject in single track — we leave it to the detector's co-location logic
        // and mark a few pairs manually in ground truth below
      }
    }

    // Special handling for rendezvous pairs in the later part of the set
    if (index >= numVessels - 4 && index % 2 === 0) {
      // Mark these as rendezvous
      if (!injectedTypes.includes('RENDEZVOUS')) injectedTypes.push('RENDEZVOUS');
    }

    tracks.push(modifiedTrack);

    groundTruth.push({
      mmsi: track.mmsi,
      isAnomalous: injectedTypes.length > 0,
      anomalyTypes: injectedTypes,
    });
  });

  return { tracks, groundTruth };
}

/**
 * Run the detector and compute rigorous metrics against ground truth.
 */
export function evaluateAnomalyDetector(
  tracks: VesselTrack[],
  groundTruth: GroundTruth[]
): EvaluationResult {
  const detected = runAnomalyDetection(tracks);

  const gtMap = new Map(groundTruth.map(g => [g.mmsi, g]));

  let tp = 0, fp = 0, fn = 0, tn = 0;

  const perTypeSupport: Record<AnomalyFlag, { tp: number; fp: number; fn: number }> = {
    AIS_SPOOF: { tp: 0, fp: 0, fn: 0 },
    DARK_ACTIVITY: { tp: 0, fp: 0, fn: 0 },
    RENDEZVOUS: { tp: 0, fp: 0, fn: 0 },
    LOITERING: { tp: 0, fp: 0, fn: 0 },
    TRAJECTORY_DEVIATION: { tp: 0, fp: 0, fn: 0 },
  };

  const truePosExamples: any[] = [];
  const falsePosExamples: any[] = [];
  const falseNegExamples: any[] = [];

  detected.forEach(det => {
    const gt = gtMap.get(det.mmsi);
    if (!gt) return;

    const detectedAny = det.anomalyScore > 0.35 || det.flags.length > 0;
    const shouldBeAnomalous = gt.isAnomalous;

    if (detectedAny && shouldBeAnomalous) {
      tp++;
      truePosExamples.push({
        mmsi: det.mmsi,
        name: det.name,
        detectedTypes: det.flags,
      });
    } else if (detectedAny && !shouldBeAnomalous) {
      fp++;
      falsePosExamples.push({
        mmsi: det.mmsi,
        name: det.name,
        detectedTypes: det.flags,
      });
    } else if (!detectedAny && shouldBeAnomalous) {
      fn++;
      falseNegExamples.push({
        mmsi: det.mmsi,
        name: det.name,
        expectedTypes: gt.anomalyTypes,
      });
    } else {
      tn++;
    }

    // Per-type (multi-label style)
    gt.anomalyTypes.forEach(type => {
      const wasDetected = det.flags.includes(type);
      if (wasDetected) perTypeSupport[type].tp++;
      else perTypeSupport[type].fn++;
    });

    det.flags.forEach(type => {
      const wasExpected = gt.anomalyTypes.includes(type);
      if (!wasExpected) perTypeSupport[type].fp++;
    });
  });

  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const accuracy = (tp + tn) / (tp + tn + fp + fn);

  const perType: EvaluationMetrics['perType'] = {} as any;
  (Object.keys(perTypeSupport) as AnomalyFlag[]).forEach(type => {
    const s = perTypeSupport[type];
    const p = s.tp + s.fp > 0 ? s.tp / (s.tp + s.fp) : 0;
    const r = s.tp + s.fn > 0 ? s.tp / (s.tp + s.fn) : 0;
    const f = p + r > 0 ? (2 * p * r) / (p + r) : 0;
    perType[type] = {
      precision: parseFloat(p.toFixed(3)),
      recall: parseFloat(r.toFixed(3)),
      f1: parseFloat(f.toFixed(3)),
      support: s.tp + s.fn,
    };
  });

  return {
    metrics: {
      precision: parseFloat(precision.toFixed(3)),
      recall: parseFloat(recall.toFixed(3)),
      f1: parseFloat(f1.toFixed(3)),
      accuracy: parseFloat(accuracy.toFixed(3)),
      totalVessels: tracks.length,
      truePositives: tp,
      falsePositives: fp,
      falseNegatives: fn,
      trueNegatives: tn,
      perType,
    },
    flaggedVessels: detected.filter(d => d.anomalyScore > 0.35 || d.flags.length > 0),
    groundTruth,
    examples: {
      truePositives: truePosExamples.slice(0, 5),
      falsePositives: falsePosExamples.slice(0, 4),
      falseNegatives: falseNegExamples.slice(0, 4),
    },
  };
}

/**
 * Helper to evaluate the detector on any set of tracks (used for "real data" section).
 * Returns discovery statistics + comparison notes.
 */
export function evaluateOnUnlabeledData(tracks: VesselTrack[]) {
  const detected = runAnomalyDetection(tracks);
  const flagged = detected.filter(d => d.anomalyScore > 0.35 || d.flags.length > 0);

  const typeCounts: Record<AnomalyFlag, number> = {
    AIS_SPOOF: 0,
    DARK_ACTIVITY: 0,
    RENDEZVOUS: 0,
    LOITERING: 0,
    TRAJECTORY_DEVIATION: 0,
  };

  flagged.forEach(d => {
    d.flags.forEach(f => { typeCounts[f]++; });
  });

  return {
    totalVessels: tracks.length,
    flaggedCount: flagged.length,
    flagRate: parseFloat((flagged.length / tracks.length).toFixed(3)),
    typeBreakdown: typeCounts,
    highConfidence: flagged.filter(d => d.anomalyScore > 0.65).length,
    examples: flagged.slice(0, 6).map(d => ({
      name: d.name,
      mmsi: d.mmsi,
      score: d.anomalyScore,
      types: d.flags,
      topReason: d.attributions[0]?.description || 'Multiple contributing signals',
    })),
  };
}
