# Sovereign Maritime Vessel Anomaly Detection

**Interactive demo website showcasing AI-powered detection of suspicious maritime vessel behaviour using public Australian AIS data.**

Built as a sovereign Australian capability demonstration for maritime domain awareness — supporting Australian Border Force, Defence, AMSA, and fisheries enforcement priorities.

## Features

- Full interactive Leaflet map with vessel tracks over Australian waters (focus: Northern Australia / Arafura & Timor Sea)
- Client-side anomaly detection engine (AIS spoofing, dark vessels, rendezvous/STS, loitering, trajectory deviation)
- Time-scrubbing playback with variable speed + live filtering
- Detailed explainability panel with feature attribution for every flagged vessel
- One-click scenario loaders for rapid stakeholder walkthroughs
- Exportable GeoJSON sample dataset + machine-readable anomaly reports
- Professional dark ocean theme suitable for government / Defence audiences

## Tech Stack

- Next.js 16 (App Router) + TypeScript
- Tailwind + custom sovereign maritime design system
- Leaflet + react-leaflet (dynamic import, SSR-safe)
- Framer Motion + Sonner for polished UX
- 100% client-side deterministic detection (no external services required)

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:3000

All anomaly detection, clustering logic, and scoring runs entirely in the browser.

## Data & Ingestion

The demo supports three ingestion methods:

1. **Built-in synthetic data** (starts automatically — high quality, offline)
2. **GeoJSON / CSV upload** — export from the demo or prepare your own
3. **Real AMSA monthly shapefiles** — use the **"Load Real AMSA Shapefile (.zip)"** button

**Important: Update frequency**

The public AMSA Vessel Tracking Data (the shapefiles on the Digital Data portal) is released **once per month**.

- New files (e.g. "Vessel Traffic Data May 2026") are published in the first week or so of the following month.
- Each ZIP contains the full Search & Rescue Region for that calendar month (+ optional higher-density sub-area files).
- Raw AIS is much higher frequency, but the **public product** is the monthly extract (often thinned).

Real AMSA data portal:  
https://www.operations.amsa.gov.au/Spatial/DataServices/DigitalData

There is also an offline converter script at `scripts/convert-amsa-shapefile.ts` for processing full months outside the browser.

## Sovereign Positioning

- Fully locally hostable (static export or containerised)
- Demo performs zero exfiltration — all processing stays on-device
- Explainable outputs with per-alert feature attribution
- Extremely low barrier to PoC using only public data
- Aligned with AUKUS Pillar 2 advanced capabilities discussions and GovAI use cases

## Disclaimer

This is a demonstration and technical evaluation tool only. Not intended for operational decision-making.
