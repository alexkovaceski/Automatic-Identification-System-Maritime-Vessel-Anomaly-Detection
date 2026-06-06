'use client';

import React from 'react';
import { 
  Shield, Target, Anchor, AlertTriangle, Users, Download, 
  MapPin, Clock, TrendingUp, Lock, Award 
} from 'lucide-react';
import EfficacyReport from './components/EfficacyReport';
import InteractiveDemo from './components/InteractiveDemo';
import { motion } from 'framer-motion';

export default function SovereignAISDemo() {
  const scrollToDemo = () => {
    const el = document.getElementById('demo');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#0a1628] text-white selection:bg-[#38bdf8] selection:text-[#0a1628]">
      {/* Top Nav */}
      <nav className="sticky top-0 z-50 border-b border-[#1e3a5f] bg-[#0a1628]/95 backdrop-blur supports-[backdrop-filter]:bg-[#0a1628]/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-[#38bdf8] flex items-center justify-center">
              <Shield className="w-4.5 h-4.5 text-[#0a1628]" />
            </div>
            <div>
              <div className="font-semibold tracking-[-0.3px] text-lg">SOVEREIGN AIS</div>
              <div className="text-[10px] text-[#64748b] -mt-1">MARITIME DOMAIN AWARENESS</div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <a href="#challenge" className="px-3 py-1.5 text-[#94a3b8] hover:text-white transition">Challenge</a>
            <a href="#solution" className="px-3 py-1.5 text-[#94a3b8] hover:text-white transition">Solution</a>
            <a href="#demo" className="px-3 py-1.5 text-[#94a3b8] hover:text-white transition">Demo</a>
            <a href="#efficacy" className="px-3 py-1.5 text-[#94a3b8] hover:text-white transition">Efficacy Report</a>
            <a href="#architecture" className="px-3 py-1.5 text-[#94a3b8] hover:text-white transition">Architecture</a>
            <a href="#impact" className="px-3 py-1.5 text-[#94a3b8] hover:text-white transition">Impact</a>
            <button 
              onClick={scrollToDemo}
              className="ml-3 btn btn-primary text-sm h-9 px-5"
            >
              Explore Demo
            </button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <header className="relative border-b border-[#1e3a5f] overflow-hidden">
        <div className="max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#162a44] border border-[#1e3a5f] text-xs tracking-[1px] mb-6">
            AUSTRALIAN SOVEREIGN CAPABILITY
          </div>

          <h1 className="text-6xl md:text-[68px] leading-[1.02] font-semibold tracking-[-2.8px] mb-6">
            Detecting the Invisible.<br />AI-Powered Maritime<br />Anomaly Detection for Australia’s Borders.
          </h1>

          <p className="max-w-2xl mx-auto text-xl text-[#94a3b8] mb-10">
            Turning public AIS data into actionable intelligence for fisheries enforcement, 
            sanctions evasion monitoring, and border security.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={scrollToDemo} className="btn btn-primary h-12 px-8 text-base">
              Explore the Interactive Demo
            </button>
            <a 
              href="#solution" 
              className="btn btn-secondary h-12 px-8 text-base"
            >
              See the Quant Finance Transfer
            </a>
            <button 
              onClick={() => {
                const el = document.getElementById('whitepaper');
                el?.scrollIntoView({ behavior: 'smooth' });
              }} 
              className="btn btn-ghost h-12 px-6 text-base"
            >
              Download Whitepaper / PoC
            </button>
          </div>

          <div className="mt-12 flex justify-center">
            <div className="text-xs text-[#64748b] flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
              DEMO USES PUBLIC AMSA-DERIVED DATA • ALL PROCESSING CLIENT-SIDE
            </div>
          </div>
        </div>

        {/* Subtle hero map hint */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[920px] h-[180px] opacity-30 pointer-events-none hero-glow">
          <div className="w-full h-full bg-[radial-gradient(#1e3a5f_0.6px,transparent_1px)] bg-[length:3px_3px]" />
        </div>
      </header>

      {/* TRUST BAR */}
      <div className="border-b border-[#1e3a5f] py-3">
        <div className="max-w-5xl mx-auto px-6 flex flex-wrap justify-center gap-x-10 gap-y-1 text-xs text-[#64748b] tracking-wide">
          <div>AUSTRALIAN BORDER FORCE</div>
          <div>DEFENCE</div>
          <div>AMSA</div>
          <div>AUSTRALIAN FISHERIES MANAGEMENT AUTHORITY</div>
          <div>AUKUS PILLAR 2 ALIGNMENT</div>
        </div>
      </div>

      {/* THE CHALLENGE */}
      <section id="challenge" className="max-w-5xl mx-auto px-6 pt-16 pb-12">
        <div className="grid md:grid-cols-12 gap-x-12">
          <div className="md:col-span-5">
            <div className="uppercase text-xs tracking-[2px] text-[#38bdf8] mb-3">THE PROBLEM</div>
            <h2 className="section-title">Maritime threats are evolving faster than our visibility.</h2>
          </div>
          <div className="md:col-span-7 mt-6 md:mt-2 text-lg text-[#cbd5e1] space-y-5">
            <p>
              Illegal, unreported and unregulated (IUU) fishing, sanctions evasion, people smuggling and drug trafficking 
              increasingly rely on sophisticated tactics: AIS spoofing, identity rotation, going “dark”, and rendezvous 
              at sea for ship-to-ship transfers.
            </p>
            <p>
              Existing commercial solutions are almost exclusively foreign-hosted, prohibitively expensive, and give 
              away sovereign control of highly sensitive vessel movement data.
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 text-base">
              <div className="flex gap-3"><AlertTriangle className="mt-1 w-5 h-5 text-[#f59e0b] shrink-0" /> AIS spoofing &amp; identity manipulation</div>
              <div className="flex gap-3"><AlertTriangle className="mt-1 w-5 h-5 text-[#f59e0b] shrink-0" /> Dark fleets (transponder off)</div>
              <div className="flex gap-3"><AlertTriangle className="mt-1 w-5 h-5 text-[#f59e0b] shrink-0" /> Rendezvous &amp; ship-to-ship transfers</div>
              <div className="flex gap-3"><AlertTriangle className="mt-1 w-5 h-5 text-[#f59e0b] shrink-0" /> Loitering &amp; anomalous route deviation</div>
            </div>
          </div>
        </div>
      </section>

      {/* OUR SOLUTION */}
      <section id="solution" className="bg-[#111f36] border-y border-[#1e3a5f] py-16">
        <div className="max-w-5xl mx-auto px-6">
          <div className="max-w-3xl">
            <div className="uppercase text-xs tracking-[2px] text-[#38bdf8] mb-3">THE TRANSFER</div>
            <h2 className="section-title mb-4">Anomaly Detection AI/ML IP — Built for Financial Markets, Reapplied to Maritime.</h2>
            <p className="text-lg text-[#94a3b8]">
              Core anomaly detection and behavioural regime identification capabilities, originally developed to surface 
              manipulation, spoofing, and structural breaks in high-frequency financial markets, have been successfully 
              transferred and adapted to public AIS vessel tracking data for sovereign maritime domain awareness.
            </p>
          </div>

          <div className="mt-10 grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: "AIS Spoofing", desc: "Position jump and identity manipulation detection methods proven on market spoofing and quote-stuffing patterns", icon: Target },
              { title: "Dark Vessels", desc: "Signal loss and prolonged silence detection techniques transferred from liquidity evaporation and disappearance models", icon: Clock },
              { title: "Rendezvous / STS", desc: "Co-location and meeting detection, adapted from anomalous clustering and flow concentration methods used in market surveillance", icon: Users },
              { title: "Trajectory Deviation", desc: "Route and behaviour deviation detection, leveraging regime-shift and path anomaly identification developed for price series", icon: TrendingUp },
            ].map((item, i) => (
              <div key={i} className="card p-6 card-hover">
                <item.icon className="w-5 h-5 text-[#38bdf8] mb-4" />
                <div className="font-semibold mb-1.5">{item.title}</div>
                <div className="text-sm text-[#94a3b8]">{item.desc}</div>
              </div>
            ))}
          </div>

          <div className="mt-8 text-sm text-[#94a3b8]">
            The core IP is highly portable across domains — from tick-level and 1-minute financial market data to AIS position reports 
            (often every 5–30 seconds). Outputs are fully explainable with feature attribution — essential for operational decision support and stakeholder confidence.
          </div>
        </div>
      </section>

      {/* DATA SOURCES */}
      <section className="max-w-5xl mx-auto px-6 py-16">
        <div className="grid md:grid-cols-12 gap-x-12">
          <div className="md:col-span-5">
            <div className="uppercase text-xs tracking-[2px] text-[#38bdf8] mb-3">DATA</div>
            <h2 className="section-title">Built on public AMSA data — monthly releases.</h2>
          </div>
          <div className="md:col-span-7 mt-6 md:mt-1">
            <div className="space-y-5 text-[#cbd5e1]">
              <div>
                <div className="font-semibold text-white">Primary — AMSA Vessel Tracking Data (Craft Tracking System)</div>
                <div className="text-sm mt-1">
                  Public monthly zipped shapefiles from AMSA’s Craft Tracking System (CTS). 
                  Each release contains AIS-derived vessel tracks for the previous calendar month across Australia’s entire Search &amp; Rescue Region.
                  <a href="https://www.operations.amsa.gov.au/Spatial/DataServices/DigitalData" target="_blank" className="ml-1 text-[#38bdf8] underline">Open AMSA Digital Data Portal →</a>
                </div>
              </div>

              <div className="text-sm">
                <strong>Update frequency:</strong> <span className="text-[#f59e0b]">Once per month</span>. New files (e.g. “Vessel Traffic Data May 2026”) are typically published in the first week of the following month. 
                Higher-density “Sub-areas” files are also released for Bass Strait, Great Australian Bight, and North West.
                <br /><br />
                Raw AIS is transmitted every few seconds to minutes, but the <strong>public downloadable product</strong> is the monthly extract (points are often thinned).
              </div>

              <div className="pt-2">
                <a
                  href="https://www.operations.amsa.gov.au/Spatial/DataServices/DigitalData"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-secondary inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download Latest AMSA Monthly Sample
                </a>
                <div className="mt-2 text-xs bg-[#111f36] inline-block px-3 py-1.5 rounded border border-[#1e3a5f]">
                  This demo starts with high-quality synthetic tracks. Download the latest monthly ZIP from AMSA and upload it directly using the <strong>“Load Real AMSA Shapefile (.zip)”</strong> button in the demo below. The UI parses, thins, detects anomalies, and visualises automatically.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE DEMO — THE STAR */}
      <section id="demo" className="border-y border-[#1e3a5f] bg-[#0b1424] py-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-end justify-between mb-6">
            <div>
              <div className="uppercase tracking-[2px] text-xs text-[#38bdf8]">INTERACTIVE DEMONSTRATION</div>
              <h2 className="section-title mt-1">Explore real-time anomaly detection on Australian waters.</h2>
            </div>
            <div className="hidden md:block text-right text-sm text-[#64748b] max-w-[260px]">
              Click vessels • scrub time • toggle anomaly types. Everything runs locally in your browser.
            </div>
          </div>

          <InteractiveDemo />
        </div>
      </section>

      {/* EFFICACY REPORT — NEW MAJOR SECTION */}
      <section id="efficacy" className="bg-[#0a1628]">
        <EfficacyReport />
      </section>

      {/* EXAMPLE BEHAVIOURS */}
      <section className="max-w-5xl mx-auto px-6 py-16">
        <div className="text-center mb-9">
          <div className="uppercase text-xs tracking-[2px] text-[#38bdf8]">ANOMALY REFERENCE</div>
          <h3 className="section-title mt-1">Common patterns this system is designed to surface</h3>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { title: "Sudden Position Jumps", desc: "Impossible vessel displacement between consecutive reports — classic AIS spoofing.", tag: "AIS_SPOOF" },
            { title: "Long Transmission Gaps", desc: "Multi-hour silence in areas where coverage should be reliable — dark vessel behaviour.", tag: "DARK_ACTIVITY" },
            { title: "Loitering & Station Keeping", desc: "Slow-speed, high course change patterns in remote locations inconsistent with declared activity.", tag: "LOITERING" },
            { title: "Rendezvous / STS", desc: "Two or more vessels remaining in close proximity for extended periods far from ports.", tag: "RENDEZVOUS" },
            { title: "Path Instability", desc: "Erratic speed/course changes suggestive of evasive manoeuvres or possible identity rotation.", tag: "TRAJECTORY_DEVIATION" },
          ].map((ex, idx) => (
            <div key={idx} className="card p-5">
              <div className="tag mb-3">{ex.tag}</div>
              <div className="font-semibold mb-1.5">{ex.title}</div>
              <div className="text-sm text-[#94a3b8]">{ex.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* TECHNICAL ARCHITECTURE */}
      <section id="architecture" className="bg-[#111f36] border-y border-[#1e3a5f] py-16">
        <div className="max-w-5xl mx-auto px-6">
          <div className="max-w-2xl">
            <div className="uppercase text-xs tracking-[2px] text-[#38bdf8] mb-2">TECHNICAL APPROACH</div>
            <h2 className="section-title">Streaming ingestion + unsupervised regime detection + behavioural classifiers.</h2>
          </div>

          <div className="mt-10 grid md:grid-cols-3 gap-5">
            {[
              { step: "01", title: "Ingestion", desc: "AIS position reports ingested as high-frequency event stream (seconds resolution). Normalisation, deduplication, and geospatial indexing via PostGIS." },
              { step: "02", title: "Regime Detection", desc: "UMAP dimensionality reduction + HDBSCAN clustering on trajectory features (speed, course change, spatial density, temporal gaps) to identify behavioural regimes." },
              { step: "03", title: "Behavioural Classifiers", desc: "Rule + statistical overlays from market microstructure literature: jump detection, gap analysis, co-location clustering, and deviation scoring." },
            ].map((item) => (
              <div key={item.step} className="card p-6">
                <div className="text-[#38bdf8] font-mono text-xs tracking-[3px] mb-3">{item.step}</div>
                <div className="font-semibold text-lg mb-2">{item.title}</div>
                <div className="text-[#94a3b8] text-sm leading-relaxed">{item.desc}</div>
              </div>
            ))}
          </div>

          <div className="mt-8 text-sm text-[#94a3b8]">
            Output is always <span className="text-white">alerts with attribution</span>, never automated interdiction decisions. 
            Designed for integration into existing maritime common operating pictures (COP).
          </div>
        </div>
      </section>

      {/* POLICY & IMPACT */}
      <section id="impact" className="max-w-5xl mx-auto px-6 py-16">
        <div className="grid md:grid-cols-12 gap-x-12">
          <div className="md:col-span-5">
            <div className="uppercase text-xs tracking-[2px] text-[#38bdf8] mb-3">WHY IT MATTERS</div>
            <h2 className="section-title">Sovereign control. Explainable outputs. Rapid path to production.</h2>
          </div>
          <div className="md:col-span-7">
            <div className="space-y-6 text-[#cbd5e1]">
              <p>
                This capability directly supports Australian Border Force Maritime Border Command, 
                Defence, AMSA, and the Australian Fisheries Management Authority in protecting Australia’s 
                vast maritime domain.
              </p>
              <ul className="space-y-3 text-sm">
                <li className="flex gap-3"><Lock className="mt-0.5 w-4 h-4 text-[#22c55e]" /> Fully locally hostable — data never leaves Australian sovereign infrastructure.</li>
                <li className="flex gap-3"><Lock className="mt-0.5 w-4 h-4 text-[#22c55e]" /> DISP-aligned security posture and explainable AI outputs suitable for operational use.</li>
                <li className="flex gap-3"><Lock className="mt-0.5 w-4 h-4 text-[#22c55e]" /> Dramatically lower cost than foreign commercial platforms while retaining full data ownership.</li>
                <li className="flex gap-3"><Lock className="mt-0.5 w-4 h-4 text-[#22c55e]" /> Aligns with AUKUS Pillar 2 advanced capabilities and federal GovAI priorities.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* DIFFERENTIATION */}
      <section className="border-t border-[#1e3a5f] py-16 bg-[#0b1424]">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-10">
            <div className="uppercase tracking-[2px] text-xs text-[#38bdf8]">THE DIFFERENCE</div>
            <h3 className="section-title mt-2">Why this approach is uniquely powerful for Australia.</h3>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {[
              { icon: Award, title: "Quant Finance Heritage", desc: "Battle-tested regime detection and outlier methods from high-frequency trading and crypto market surveillance, not generic ML." },
              { icon: Target, title: "Public Data → Fast PoC", desc: "4–12 week path to a working, explainable prototype using only open AMSA data. No expensive commercial feeds required to prove value." },
              { icon: Shield, title: "Sovereign by Design", desc: "Locally deployable, no foreign dependency, full auditability of every score and attribution. Ready for classified environments." },
            ].map((item, i) => (
              <div key={i} className="card p-6">
                <item.icon className="w-5 h-5 mb-4 text-[#38bdf8]" />
                <div className="font-semibold mb-2">{item.title}</div>
                <div className="text-sm text-[#94a3b8]">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHITEPAPER / CONTACT CTA */}
      <section id="whitepaper" className="max-w-3xl mx-auto px-6 py-16 text-center">
        <h2 className="text-3xl font-semibold tracking-tight mb-3">Ready to discuss a sovereign deployment?</h2>
        <p className="text-[#94a3b8] mb-8 max-w-md mx-auto">
          This site demonstrates a production-grade proof of concept. The underlying techniques scale to full 
          national maritime domain awareness.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a 
            href="https://www.operations.amsa.gov.au/Spatial/DataServices/DigitalData" 
            target="_blank"
            className="btn btn-secondary"
          >
            Access AMSA Data Portal
          </a>
          <button 
            onClick={() => alert('In a real deployment this would open a contact form or email client. For this demo, thank you for exploring.')}
            className="btn btn-primary"
          >
            Request Technical Briefing
          </button>
        </div>

        <div className="mt-12 text-xs text-[#64748b]">
          This is a demonstration using synthetic but realistic data modelled on public AMSA AIS characteristics.<br />
          Not for operational use. Designed to support stakeholder evaluation and technical discussion.
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#1e3a5f] py-10 text-xs text-[#64748b]">
        <div className="max-w-5xl mx-auto px-6 flex flex-col md:flex-row gap-y-4 justify-between">
          <div>
            Sovereign Maritime Anomaly Detection Demo • Built for Australian maritime domain awareness stakeholders
          </div>
          <div className="flex gap-x-6">
            <a href="https://www.operations.amsa.gov.au/Spatial/DataServices/DigitalData" target="_blank" className="hover:text-white">AMSA Data Services</a>
            <a href="#demo" className="hover:text-white">Interactive Demo</a>
            <span>© {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
