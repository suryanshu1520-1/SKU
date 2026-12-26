import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Swords,
  Flame,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpen,
  GitFork,
  X,
  Target,
  Crosshair,
  Shield,
  Zap
} from 'lucide-react';
import {
  TIERS,
  type RippleChain,
  type EntityRecord,
} from './policy-ripple-types';
import {
  getBossMcqForChain,
  type BossMcqDefinition,
} from '../../lib/policy-ripple-radar-shared';
import { computeCalibrated5050EV } from '../../lib/examiner_psyche';
import RadarV2Panel from './radar-v2/RadarV2Panel';
import './PolicyRippleRadar.css';

export const RING_META: Record<number, { label: string; desc: string }> = {
  0: { label: 'R0 · Sovereign Origin', desc: 'Cabinet, CCEA, Parliament, or Apex Court trigger' },
  1: { label: 'R1 · Statutory Architecture', desc: 'Statutory rules, Master Directions, Gazette notifications' },
  2: { label: 'R2 · Inter-Ministerial Execution', desc: 'Executing SPVs, Special Missions, Ministry MoUs' },
  3: { label: 'R3 · Grassroots / Federal Rollout', desc: 'State adoption, terminal enforcement, citizen impact' },
};

export default function PolicyRippleRadar() {
  const [view, setView] = useState<'ripple' | 'entities' | 'lineage'>(() => {
    if (typeof window !== 'undefined') {
      const v = new URLSearchParams(window.location.search).get('view');
      if (v === 'entities' || v === 'lineage') return v;
    }
    return 'ripple';
  });
  const [chains, setChains] = useState<RippleChain[]>([]);
  const [entities, setEntities] = useState<EntityRecord[]>([]);
  const [radarStatus, setRadarStatus] = useState<'loading' | 'empty' | 'ready'>('loading');
  const [chainIndex, setChainIndex] = useState<number>(0);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [tracing, setTracing] = useState<boolean>(false);
  const [hoverStep, setHoverStep] = useState<number>(-1);
  const [pathOpen, setPathOpen] = useState<boolean>(false);
  const [refsOpen, setRefsOpen] = useState<boolean>(false);
  const [entitySearch, setEntitySearch] = useState<string>('');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [entityAuthority, setEntityAuthority] = useState<string>('');

  // Full-Chain Boss MCQ Interactive State
  const [bossMcqOpen, setBossMcqOpen] = useState<boolean>(false);
  const [bossSelectedOption, setBossSelectedOption] = useState<number | null>(null);
  const [bossStruckOptions, setBossStruckOptions] = useState<Set<number>>(new Set());
  const [bossSubmitted, setBossSubmitted] = useState<boolean>(false);

  // Background Edge Hydration: updates with fresh live dispatches if online
  useEffect(() => {
    let isMounted = true;
    async function hydrateLiveRadar() {
      try {
        const res = await fetch('/api/policy-radar');
        if (res.ok) {
          const liveData = await res.json();
          if (isMounted) {
            const nextChains = Array.isArray(liveData?.chains) ? liveData.chains : [];
            const nextEntities = Array.isArray(liveData?.entities) ? liveData.entities : [];
            setChains(nextChains);
            setEntities(nextEntities);
            if (nextEntities.length > 0) {
              setEntityAuthority(nextEntities[0].authority || '');
            }
            if (typeof window !== 'undefined') {
              const params = new URLSearchParams(window.location.search);
              const target = params.get('chain') || params.get('program');
              if (target) {
                const targetLower = target.toLowerCase();
                const found = nextChains.findIndex((c: RippleChain) => {
                  if (c.chain_id.toLowerCase() === targetLower) return true;
                  const cWords = c.chain_id.toLowerCase().split('_');
                  const tWords = targetLower.split(/[-_]/);
                  return tWords.some((w) => w.length > 3 && c.chain_id.toLowerCase().includes(w)) ||
                         c.title.toLowerCase().includes(targetLower);
                });
                if (found !== -1) setChainIndex(found);
              }
            }
            setRadarStatus(nextChains.length > 0 ? 'ready' : 'empty');
          }
        } else {
          if (isMounted) setRadarStatus('empty');
        }
      } catch {
        if (isMounted) setRadarStatus('empty');
      }
    }
    hydrateLiveRadar();
    return () => {
      isMounted = false;
    };
  }, []);

  const traceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const TRACE_MS = 1800;

  const currentChain: RippleChain | undefined = chains.length > 0 ? (chains[chainIndex] || chains[0]) : undefined;
  const steps = currentChain?.nodes_flow || [];
  const n = steps.length;
  const currentStepIndex = Math.min(activeStep, Math.max(0, n - 1));
  const currentStep = steps[currentStepIndex];

  // 4-Ring Deterministic Radar Polar Coordinate Geometry (r0..r3)
  const geometry = useMemo(() => {
    if (steps.length === 0) {
      return { points: [], links: [] };
    }
    const points = steps.map((node, i) => {
      const ringDepth = node.ring_depth;
      const radius =
        typeof ringDepth === 'number'
          ? ringDepth === 0
            ? 0
            : 75 + ringDepth * 65 // r1: 140, r2: 205, r3: 270
          : i === 0
          ? 0
          : 112 + ((i - 1) * 136) / Math.max(1, n - 2);

      const spread = Math.min(320, (n - 2) * 100);
      const angle = -90 + ((i - 1) * spread) / Math.max(1, n - 2);
      const t = (angle * Math.PI) / 180;
      return {
        x: 320 + Math.cos(t) * radius,
        y: 320 + Math.sin(t) * radius,
        radius,
        angle,
      };
    });

    const links = points.slice(1).map((p, i) => {
      const q = points[i];
      const L = Math.hypot(p.x - q.x, p.y - q.y);
      const dx = (p.x - q.x) / L;
      const dy = (p.y - q.y) / L;
      const inset = i === 0 ? 48 : 24;
      const x1 = q.x + dx * inset;
      const y1 = q.y + dy * inset;
      const x2 = p.x - dx * 24;
      const y2 = p.y - dy * 24;
      return {
        x1,
        y1,
        x2,
        y2,
        len: Math.hypot(x2 - x1, y2 - y1),
        deg: (Math.atan2(dy, dx) * 180) / Math.PI,
      };
    });

    return { points, links };
  }, [steps, n]);

  // 360-degree ticks
  const ticks = useMemo(() => {
    const arr = [];
    for (let d = 0; d < 360; d += 10) {
      const t = (d * Math.PI) / 180;
      const major = d % 30 === 0;
      const r1 = 280;
      const r2 = major ? 270 : 275;
      arr.push({
        x1: 320 + Math.cos(t) * r1,
        y1: 320 + Math.sin(t) * r1,
        x2: 320 + Math.cos(t) * r2,
        y2: 320 + Math.sin(t) * r2,
        w: major ? 1.25 : 1,
      });
    }
    return arr;
  }, []);

  // Tracing auto-advance schedule
  useEffect(() => {
    if (!tracing || view !== 'ripple') {
      if (traceTimerRef.current) clearInterval(traceTimerRef.current);
      return;
    }

    traceTimerRef.current = setTimeout(() => {
      setActiveStep((prev) => {
        if (prev >= n - 1) {
          setTracing(false);
          return prev;
        }
        return prev + 1;
      });
    }, TRACE_MS);

    return () => {
      if (traceTimerRef.current) clearTimeout(traceTimerRef.current);
    };
  }, [tracing, activeStep, n, view]);

  // Filtered authorities list
  const filteredEntities = useMemo(() => {
    const q = entitySearch.trim().toLowerCase();
    return entities.filter((e) => {
      const matchSearch =
        !q ||
        `${e.authority} ${e.tier_description} ${e.neutralized_trap} ${e.parent_ministry || ''} ${e.entity_slug || ''}`
          .toLowerCase()
          .includes(q);
      const matchTier =
        tierFilter === 'all' || e.tier_number === Number(tierFilter);
      return matchSearch && matchTier;
    });
  }, [entities, entitySearch, tierFilter]);

  const selectedEntity: EntityRecord | undefined = useMemo(() => {
    return (
      filteredEntities.find((e) => e.authority === entityAuthority) ||
      filteredEntities[0] ||
      entities[0]
    );
  }, [entities, filteredEntities, entityAuthority]);

  const handleSelectChain = (idx: number) => {
    setTracing(false);
    setActiveStep(0);
    setChainIndex(idx);
    setPathOpen(false);
    setRefsOpen(false);
    setHoverStep(-1);
    setBossMcqOpen(false);
    setBossSubmitted(false);
    setBossSelectedOption(null);
    setBossStruckOptions(new Set());
    if (typeof window !== 'undefined' && chains[idx]) {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'ripple');
      url.searchParams.set('chain', chains[idx].chain_id);
      url.searchParams.delete('program');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleViewChange = (newView: 'ripple' | 'entities' | 'lineage') => {
    setTracing(false);
    setView(newView);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'ripple');
      url.searchParams.set('view', newView);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleSelectStep = (stepIdx: number) => {
    setTracing(false);
    setActiveStep(stepIdx);
  };

  const toggleTrace = () => {
    if (tracing) {
      setTracing(false);
    } else {
      if (n === 0) return;
      if (activeStep >= n - 1) setActiveStep(0);
      setTracing(true);
    }
  };

  const activePoint = geometry.points[currentStepIndex] || { x: 320, y: 320, angle: -90 };

  return (
    <div className="w-full text-ink font-sans space-y-6">
      {/* ══════════════════════════════════════════════════════════════════
          HERO & SUB-NAV: RADAR VS LEGAL TIERS
          ══════════════════════════════════════════════════════════════════ */}
      <div className="flex flex-wrap justify-between items-start gap-4 pb-5 border-b border-line">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-gold/10 text-gold border border-line-strong text-xs tabular-nums font-semibold">
              Sovereign Knowledge Web
            </span>
            {chains.length > 0 && (
              <span className="text-xs text-ink-3 tabular-nums">
                {chains.length} Chains
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-medium text-gold tracking-tight">
            Policy Ripple Radar
          </h2>
          <p className="text-xs sm:text-sm text-ink-2 leading-relaxed max-w-2xl">
            Trace how a single Union policy trigger cascades across collaborating ministries, and verify the exact constitutional parentage of every authority behind the action.
          </p>
        </div>

        {/* View Switcher: Radar vs Legal Tiers vs Lineage */}
        <div className="flex items-center gap-1.5 bg-well p-1 rounded-md border border-line shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => handleViewChange('ripple')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-all duration-150 ${
              view === 'ripple'
                ? 'bg-gold text-on-gold'
                : 'text-ink-3 hover:text-ink'
            }`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="6" />
              <circle cx="12" cy="12" r="2" />
            </svg>
            <span>Ripple Radar</span>
          </button>
          <button
            type="button"
            onClick={() => handleViewChange('entities')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-all duration-150 ${
              view === 'entities'
                ? 'bg-gold text-on-gold'
                : 'text-ink-3 hover:text-ink'
            }`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
              <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
              <path d="M7 21h10" />
              <path d="M12 3v18" />
              <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
            </svg>
            <span>5 Legal Tiers</span>
          </button>
          <button
            type="button"
            onClick={() => handleViewChange('lineage')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-all duration-150 ${
              view === 'lineage'
                ? 'bg-gold text-on-gold'
                : 'text-ink-3 hover:text-ink'
            }`}
          >
            <GitFork className="w-3.5 h-3.5" />
            <span>Lineage Lanes</span>
          </button>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          VIEW 1: RADAR RIPPLE SIMULATOR
          ══════════════════════════════════════════════════════════════════ */}
      {view === 'ripple' && (
        radarStatus === 'loading' ? (
          <div className="p-12 text-center rounded-md bg-well border border-line text-ink-3">
            <p className="text-sm tabular-nums text-gold">Loading policy radar...</p>
          </div>
        ) : !currentChain || chains.length === 0 ? (
          <div className="p-12 text-center rounded-md bg-well border border-line text-ink-3">
            <p className="text-sm tabular-nums text-gold">No source-backed policy chains yet</p>
            <p className="text-xs text-ink-3 mt-1">Observed policy dispatches will appear here once verified.</p>
          </div>
        ) : (
          <div className="space-y-6">
          {/* Chain Selection Ribbon */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-md bg-well border border-line">
            <div className="flex items-center gap-3 flex-1 min-w-[240px]">
              <label htmlFor="chain-selector" className="text-xs tabular-nums text-gold font-semibold shrink-0">
                Policy Chain:
              </label>
              <select
                id="chain-selector"
                value={chainIndex}
                onChange={(e) => handleSelectChain(Number(e.target.value))}
                className="w-full max-w-xl py-2 px-3 rounded-md bg-panel border border-line-strong text-xs sm:text-sm text-ink focus:outline-none focus:border-gold cursor-pointer"
              >
                {chains.map((c, i) => (
                  <option key={c.chain_id} value={i} className="bg-well text-ink">
                    {String(i + 1).padStart(2, '0')} · {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={chainIndex === 0}
                onClick={() => handleSelectChain(chainIndex - 1)}
                className="p-2 rounded-md bg-panel border border-line-strong text-gold hover:bg-gold hover:text-on-gold disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="Previous Policy Chain"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <button
                type="button"
                disabled={chainIndex === chains.length - 1}
                onClick={() => handleSelectChain(chainIndex + 1)}
                className="p-2 rounded-md bg-panel border border-line-strong text-gold hover:bg-gold hover:text-on-gold disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="Next Policy Chain"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </div>
          </div>

          {/* Active Chain Title & Badges */}
          <div className="space-y-1">
            <h3 className="text-xl sm:text-2xl font-serif font-medium text-ink">
              {currentChain.title}
            </h3>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-teal/15 text-cyan border border-cyan/40 text-xs tabular-nums font-semibold">
                {currentChain.primary_pillar}
              </span>
              {currentChain.node_id && (
                <span className="px-2 py-0.5 rounded-md bg-gold/10 text-gold border border-line-strong text-xs tabular-nums font-semibold" title="Master Syllabus Link">
                  Syllabus: {currentChain.node_id}
                </span>
              )}
              {currentChain.has_sync_debt && (
                <span className="px-2 py-0.5 rounded-md bg-warn/15 text-warn border border-warn/40 text-xs tabular-nums font-semibold flex items-center gap-1" title="Downstream fact mutation / Sync debt detected">
                  <span className="w-1.5 h-1.5 rounded-full bg-warn animate-pulse" />
                  Sync Debt Active
                </span>
              )}
              {currentChain.historical_twin_pyq_id && (
                <span className="px-2 py-0.5 rounded-md bg-iris/15 text-iris border border-iris/40 text-xs tabular-nums">
                  Twin PYQ: {currentChain.historical_twin_pyq_id}
                </span>
              )}
              <span className="text-xs text-ink-3">
                {steps.length} sequential checkpoints
              </span>
            </div>
          </div>

          {/* Radar Main Console: Left Radar Display + Right Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 bg-well border border-line rounded-md overflow-hidden">
            {/* LEFT COLUMN: SONAR RADAR CANVAS (Cols 1-7) */}
            <div className="lg:col-span-7 flex flex-col justify-between p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-line relative">
              {/* Radar status telemetry header */}
              <div className="flex items-center justify-between gap-3 text-xs text-ink-2 pb-2 border-b border-line">
                <div className="flex items-center gap-4 flex-wrap text-xs">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-gold" />
                    <span>Origin Trigger</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-ink-2" />
                    <span>Propagation Vector</span>
                  </span>
                </div>
                <div className="flex items-center gap-2 tabular-nums text-xs text-gold">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      tracing ? 'bg-good animate-ping' : 'bg-gold'
                    }`}
                  />
                  <span>
                    {tracing ? 'Tracing Active' : `${n - 1} Downstream Ripples`}
                  </span>
                </div>
              </div>

              {/* The Interactive SVG Radar Viewport */}
              <div className="relative w-full max-w-[560px] mx-auto aspect-square my-4 select-none">
                <svg
                  viewBox="0 0 640 640"
                  className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
                >
                  <defs>
                    <radialGradient id="ripple-sector-fill" cx="320" cy="320" r="270" gradientUnits="userSpaceOnUse">
                      <stop offset="0.15" stopColor="#e0d0ab" stopOpacity="0" />
                      <stop offset="1" stopColor="#e0d0ab" stopOpacity="0.12" />
                    </radialGradient>
                  </defs>

                  {/* Center Crosshairs */}
                  <line x1="320" y1="40" x2="320" y2="600" stroke="rgba(224,208,171,0.16)" strokeDasharray="3 7" />
                  <line x1="40" y1="320" x2="600" y2="320" stroke="rgba(224,208,171,0.16)" strokeDasharray="3 7" />

                  {/* Outer Sonar Boundary Ring */}
                  <circle cx="320" cy="320" r="280" fill="none" stroke="rgba(224,208,171,0.16)" />

                  {/* 360-degree ticks */}
                  {ticks.map((t, i) => (
                    <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="rgba(224,208,171,0.22)" strokeWidth={t.w} />
                  ))}

                  {/* Concentric 4-Ring Taxonomy Boundary Rings (r1: 140px, r2: 205px, r3: 270px) */}
                  {[
                    { r: 140, depth: 1 },
                    { r: 205, depth: 2 },
                    { r: 270, depth: 3 },
                  ].map(({ r, depth }) => {
                    const isRingActive = currentStep.ring_depth === depth;
                    return (
                      <circle
                        key={`ring-depth-${depth}`}
                        cx="320"
                        cy="320"
                        r={r}
                        fill="none"
                        stroke={isRingActive ? '#e0d0ab' : 'rgba(224,208,171,0.18)'}
                        strokeWidth={isRingActive ? 1.5 : 1}
                        strokeDasharray={isRingActive ? 'none' : '2 5'}
                        className="transition-all duration-300"
                      />
                    );
                  })}

                  {/* Active Sector Wedge pointing towards selected contact */}
                  {currentStepIndex > 0 && (
                    <path
                      d="M 320 320 L 585.9 273.1 A 270 270 0 0 1 585.9 366.9 Z"
                      fill="url(#ripple-sector-fill)"
                      style={{
                        transformOrigin: '320px 320px',
                        transform: `rotate(${activePoint.angle}deg)`,
                        transition: 'transform 450ms cubic-bezier(.3,.7,.2,1)',
                      }}
                    />
                  )}

                  {/* Propagation Vector Lines & Arrowheads */}
                  {geometry.links.map((l, i) => {
                    const isTraced = i < currentStepIndex;
                    return (
                      <g key={`link-${i}`}>
                        {/* Background guide dotted line */}
                        <line
                          x1={l.x1}
                          y1={l.y1}
                          x2={l.x2}
                          y2={l.y2}
                          stroke="#b5c1d1"
                          strokeOpacity="0.35"
                          strokeWidth="1.25"
                          strokeDasharray="4 5"
                        />
                        {/* Active glowing connection line */}
                        {isTraced && (
                          <line
                            x1={l.x1}
                            y1={l.y1}
                            x2={l.x2}
                            y2={l.y2}
                            stroke="#e0d0ab"
                            strokeOpacity="0.9"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        )}
                        {/* Directional arrowhead */}
                        <path
                          d="M -6 -3.5 L 1 0 L -6 3.5 Z"
                          fill={isTraced ? '#e0d0ab' : '#b5c1d1'}
                          fillOpacity={isTraced ? 1 : 0.4}
                          transform={`translate(${l.x2} ${l.y2}) rotate(${l.deg})`}
                        />
                      </g>
                    );
                  })}

                  {/* Origin Central Hub Circle */}
                  <circle cx="320" cy="320" r="44" fill="#071630" stroke="#e0d0ab" strokeWidth="1.5" />
                </svg>

                {/* Rotating Sonar Conic Gradient Sweep Line */}
                {tracing && (
                  <div
                    className="absolute inset-[6.25%] w-[87.5%] h-[87.5%] rounded-full pointer-events-none radar-sweep-spinning"
                    style={{
                      background:
                        'conic-gradient(from 0deg, rgba(224,208,171,0) 0deg 290deg, rgba(224,208,171,0.08) 352deg, rgba(224,208,171,0.3) 359.4deg, rgba(224,208,171,0) 360deg)',
                    }}
                  />
                )}

                {/* Interactive Contact Buttons Layer */}
                {steps.map((st, i) => {
                  const p = geometry.points[i];
                  const isOrigin = i === 0;
                  const isActive = i === currentStepIndex;
                  const isTraced = i < currentStepIndex;
                  const isHov = hoverStep === i;
                  const isLit = isActive || (isHov && !isOrigin);
                  const align = p.x < 130 ? 'start' : p.x > 510 ? 'end' : 'center';

                  return (
                    <button
                      key={`contact-${i}`}
                      type="button"
                      onClick={() => handleSelectStep(i)}
                      onMouseEnter={() => setHoverStep(i)}
                      onMouseLeave={() => setHoverStep(-1)}
                      className="absolute flex items-center justify-center cursor-pointer -translate-x-1/2 -translate-y-1/2 group"
                      style={{
                        left: `${(p.x / 640) * 100}%`,
                        top: `${(p.y / 640) * 100}%`,
                        width: isOrigin ? 60 : 44,
                        height: isOrigin ? 60 : 44,
                        zIndex: isHov || isActive ? 20 : 10,
                      }}
                      title={`${isOrigin ? 'Trigger' : `Step ${i}`}: ${st.ministry}`}
                    >
                      {/* Active Contact Target Ping */}
                      {isActive && (
                        <span className="absolute inset-0 rounded-full border border-gold radar-node-ping pointer-events-none" />
                      )}

                      {/* Blip Circle */}
                      <span
                        className={`rounded-full flex items-center justify-center tabular-nums font-semibold transition-all duration-200 text-xs ${
                          isOrigin
                            ? 'w-11 h-11 bg-panel text-gold border-2 border-gold'
                            : isLit
                            ? 'w-8 h-8 bg-gold text-on-gold border border-gold scale-110 shadow-pop'
                            : isTraced
                            ? 'w-7 h-7 bg-well text-gold border border-gold'
                            : 'w-7 h-7 bg-well text-ink-3 border border-line group-hover:border-gold'
                        }`}
                      >
                        {isOrigin ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <circle cx="12" cy="12" r="6" />
                            <circle cx="12" cy="12" r="2" />
                          </svg>
                        ) : (
                          String(i).padStart(2, '0')
                        )}
                      </span>

                      {/* Ministry Floating Label */}
                      <span
                        className={`absolute top-full mt-1 w-32 text-xs leading-tight font-medium bg-well px-1.5 py-0.5 rounded-md border border-line-strong pointer-events-none transition-colors duration-150 ${
                          align === 'start'
                            ? 'left-0 text-left'
                            : align === 'end'
                            ? 'right-0 text-right'
                            : 'left-1/2 -translate-x-1/2 text-center'
                        } ${
                          isActive || isHov
                            ? 'text-gold border-gold/60'
                            : 'text-ink-3'
                        }`}
                      >
                        {st.ministry}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sub-radar explanatory footer */}
              <div className="flex justify-between items-center text-xs text-ink-3 pt-2 border-t border-line">
                <span>4 concentric rings: Hub (R0 Sovereign) → Inner (R1 Regulatory) → Middle (R2 Inter-Ministerial) → Outer (R3 Rollout)</span>
                <span className="tabular-nums">Tark 2026 Executive Intelligence</span>
              </div>
            </div>

            {/* RIGHT COLUMN: INSPECTION SIDEBAR (Cols 8-12) */}
            <div className="lg:col-span-5 p-5 sm:p-6 bg-panel flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                {/* Current Position & Counter */}
                <div className="flex items-center justify-between text-xs">
                  <span className="tabular-nums font-semibold text-gold">
                    {currentStepIndex === 0
                      ? 'Policy Trigger Point'
                      : currentStepIndex === n - 1
                      ? 'Terminal Executive Step'
                      : `Downstream Ripple ${currentStepIndex}`}
                  </span>
                  <span className="tabular-nums text-ink-3">
                    Step {currentStepIndex + 1} of {n}
                  </span>
                </div>

                {/* Horizontal Segment Progress Bar */}
                <div className="flex items-center gap-1">
                  {steps.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSelectStep(i)}
                      className={`h-1.5 flex-1 rounded-md transition-all cursor-pointer ${
                        i <= currentStepIndex
                          ? 'bg-gold'
                          : 'bg-gold/15 hover:bg-gold/40'
                      }`}
                      title={`Jump to step ${i + 1}`}
                    />
                  ))}
                </div>

                {/* Active Ministry & Action Card */}
                <div className="p-4 rounded-md bg-well border border-line-strong space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs tabular-nums text-cyan font-semibold block">
                      Executing Authority / Ministry
                    </span>
                    {typeof currentStep.ring_depth === 'number' && (
                      <span className="px-1.5 py-0.5 rounded-md bg-gold/10 border border-line-strong text-xs tabular-nums text-gold font-semibold">
                        {RING_META[currentStep.ring_depth]?.label || `Ring ${currentStep.ring_depth}`}
                      </span>
                    )}
                  </div>
                  <h4 className="text-lg sm:text-xl font-sans font-semibold text-ink leading-snug">
                    {currentStep.ministry}
                  </h4>
                  <p className="text-xs sm:text-sm text-ink-2 leading-relaxed pt-1 border-t border-line">
                    {currentStep.action}
                  </p>
                  {currentStep.mutates_prior_fact && (
                    <div className="p-2 rounded-md bg-warn/10 border border-warn/40 text-xs text-warn flex items-center gap-1.5">
                      <span className="text-warn font-semibold">⚠️ Sync Debt:</span>
                      <span>This step mutates an earlier baseline fact or target in the chain.</span>
                    </div>
                  )}
                  {currentStep.examiner_operator && (
                    <div className="text-xs tabular-nums text-ink-3 pt-1">
                      Examiner Trap: <span className="text-gold">{currentStep.examiner_operator}</span>
                    </div>
                  )}
                </div>

                {/* Step Navigation Controls */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={currentStepIndex === 0}
                    onClick={() => handleSelectStep(currentStepIndex - 1)}
                    className="p-2.5 rounded-md bg-well border border-line-strong text-left hover:border-gold disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
                  >
                    <span className="block text-xs text-ink-3 tabular-nums">← Previous</span>
                    <strong className="block text-xs text-gold truncate">
                      {currentStepIndex > 0 ? steps[currentStepIndex - 1].ministry : 'Origin'}
                    </strong>
                  </button>

                  <button
                    type="button"
                    disabled={currentStepIndex === n - 1}
                    onClick={() => handleSelectStep(currentStepIndex + 1)}
                    className="p-2.5 rounded-md bg-well border border-line-strong text-right hover:border-gold disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
                  >
                    <span className="block text-xs text-ink-3 tabular-nums">Next Ripple →</span>
                    <strong className="block text-xs text-gold truncate">
                      {currentStepIndex < n - 1 ? steps[currentStepIndex + 1].ministry : 'Terminal'}
                    </strong>
                  </button>
                </div>

                {/* Trace Automated Player Buttons */}
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={toggleTrace}
                    className="flex-1 py-2.5 px-4 rounded-md bg-gold hover:bg-ink text-on-gold font-sans font-semibold text-xs transition-all duration-150 shadow-pop flex items-center justify-center gap-2 cursor-pointer relative overflow-hidden"
                  >
                    {tracing ? (
                      <>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                          <rect x="6" y="4" width="4" height="16" />
                          <rect x="14" y="4" width="4" height="16" />
                        </svg>
                        <span>Pause Trace</span>
                      </>
                    ) : (
                      <>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                          <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                        <span>
                          {currentStepIndex === n - 1 ? 'Replay Chain' : 'Trace Chain'}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectStep(0)}
                    disabled={currentStepIndex === 0 && !tracing}
                    className="p-2.5 rounded-md bg-well border border-line-strong text-gold hover:border-gold disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    title="Reset to Policy Trigger (Step 0)"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Lead Policy Catalyst Callout */}
              <div className="p-3.5 rounded-md bg-well border border-line space-y-1 text-xs">
                <span className="text-xs tabular-nums text-gold font-semibold block">
                  Lead Policy Catalyst:
                </span>
                <p className="text-ink-2 text-xs leading-relaxed">
                  {currentChain.lead_driver}
                </p>
              </div>

              {/* Fight Full-Chain Boss MCQ CTA */}
              {(steps.length >= 3 || currentChain.boss_mcq) && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBossMcqOpen(!bossMcqOpen);
                      setBossSubmitted(false);
                      setBossSelectedOption(null);
                      setBossStruckOptions(new Set());
                    }}
                    className="w-full py-2.5 px-4 rounded-md bg-gradient-to-r from-gold via-ink to-gold hover:brightness-110 active:scale-[0.99] text-on-gold tabular-nums font-semibold text-xs transition-all duration-150 shadow-pop flex items-center justify-center gap-2 cursor-pointer border border-gold"
                  >
                    <Swords className="w-4 h-4 text-on-gold" />
                    <span>[FIGHT FULL-CHAIN BOSS MCQ (+2.00 / −0.66)]</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Full-Chain Boss MCQ Drawer */}
          {bossMcqOpen && (() => {
            const boss = getBossMcqForChain(currentChain);
            if (!boss) return null;
            const keyMap: Record<string, number> = { a: 0, b: 1, c: 2, d: 3 };
            const correctIdx = keyMap[boss.official_key] ?? 0;
            const isCorrect = bossSelectedOption === correctIdx;
            const is5050 = bossStruckOptions.size === 2;
            const op = boss.primary_operator || 'PSY_01_INST_SWAP';
            const evMetrics = is5050
              ? computeCalibrated5050EV(op, isCorrect ? 1 : 0, 4, isCorrect ? 0.30 : 0.76)
              : null;

            return (
              <div className="rounded-md bg-canvas border-2 border-gold/60 p-5 sm:p-6 space-y-5 shadow-pop relative my-4">
                {/* Header Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-gold text-on-gold tabular-nums text-xs font-semibold flex items-center gap-1">
                        <Swords className="w-3 h-3 text-on-gold" />
                        FULL-CHAIN BOSS MCQ // MULTI-RING
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-good/10 text-good border border-good/40 tabular-nums text-xs font-semibold">
                        FACT HALF-LIFE: T_1/2 = {boss.claim_half_life_days.toFixed(1)} DAYS
                      </span>
                    </div>
                    <div className="text-xs text-ink-3 tabular-nums">
                      r0 Origin Mandate + r1 Statutory Swap [PSY_01] + r2 Legal Tier Trap [PSY_03]
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBossMcqOpen(false)}
                    className="p-1.5 rounded-md bg-panel border border-line-strong text-ink-3 hover:text-ink cursor-pointer"
                    title="Close Boss MCQ"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Stem & Statements */}
                <div className="space-y-3 font-serif text-ink text-sm sm:text-base leading-relaxed">
                  <p className="font-semibold">{boss.stem}</p>
                  <div className="space-y-2.5 pl-2 sm:pl-4 border-l-2 border-cyan/40">
                    {boss.statements.map((stmt, sIdx) => (
                      <p key={sIdx} className="text-sm text-ink leading-relaxed">
                        {stmt}
                      </p>
                    ))}
                  </div>
                  <p className="text-xs tabular-nums font-semibold text-gold pt-1">
                    How many of the above statements are correct?
                  </p>
                </div>

                {/* Options List */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {(['a', 'b', 'c', 'd'] as const).map((optKey, optIdx) => {
                    const isSelected = bossSelectedOption === optIdx;
                    const isStruck = bossStruckOptions.has(optIdx);
                    const optText = boss.options[optKey];

                    return (
                      <div
                        key={optKey}
                        className={`p-3 rounded-md border flex items-center justify-between gap-3 transition-all ${
                          bossSubmitted
                            ? optIdx === correctIdx
                              ? 'bg-good/10 border-good/60 text-good'
                              : isSelected
                              ? 'bg-bad/10 border-bad/60 text-bad'
                              : 'bg-panel/60 border-line opacity-50'
                            : isSelected
                            ? 'bg-gold/15 border-gold text-ink'
                            : isStruck
                            ? 'bg-panel/60 border-dashed border-bad/40 text-bad line-through opacity-60'
                            : 'bg-panel border-line-strong text-ink hover:border-gold/60'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={bossSubmitted}
                          onClick={() => {
                            if (!isStruck) setBossSelectedOption(optIdx);
                          }}
                          className="flex-1 text-left flex items-center gap-2 cursor-pointer font-sans text-xs sm:text-sm font-medium"
                        >
                          <span className="tabular-nums text-xs font-semibold text-gold">
                            ({optKey})
                          </span>
                          <span className={isStruck ? 'line-through text-bad' : ''}>
                            {optText}
                          </span>
                        </button>

                        {!bossSubmitted && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const next = new Set(bossStruckOptions);
                              if (next.has(optIdx)) {
                                next.delete(optIdx);
                              } else {
                                if (bossSelectedOption === optIdx) setBossSelectedOption(null);
                                next.add(optIdx);
                              }
                              setBossStruckOptions(next);
                            }}
                            className={`p-1 rounded-md text-xs tabular-nums border transition-colors cursor-pointer shrink-0 ${
                              isStruck
                                ? 'bg-bad/25 text-bad border-bad/40 hover:bg-bad/40'
                                : 'bg-well text-ink-3 border-line-strong hover:text-ink'
                            }`}
                            title="Strike out option (Elimination)"
                          >
                            {isStruck ? 'Undo Strike' : 'Strike'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Submit / Retake Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
                  <div className="text-xs tabular-nums text-ink-3">
                    {bossStruckOptions.size === 2 ? (
                      <span className="text-iris font-semibold">
                        ★ 50:50 PROTOCOL ACTIVE (2 Options Eliminated)
                      </span>
                    ) : (
                      <span>Tip: Strike out 2 options to compute your Calibrated 50:50 EV</span>
                    )}
                  </div>

                  {!bossSubmitted ? (
                    <button
                      type="button"
                      disabled={bossSelectedOption === null}
                      onClick={() => setBossSubmitted(true)}
                      className="px-5 py-2 rounded-md bg-gold hover:bg-ink text-on-gold tabular-nums text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      Lock In Answer
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setBossSubmitted(false);
                        setBossSelectedOption(null);
                        setBossStruckOptions(new Set());
                      }}
                      className="px-4 py-1.5 rounded-md bg-panel border border-line-strong text-gold hover:text-ink tabular-nums text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Re-fight Boss MCQ</span>
                    </button>
                  )}
                </div>

                {/* Instant Forensic BAY_02 Dissection & BAY_03 Synthesis */}
                {bossSubmitted && (
                  <div className="pt-4 border-t border-line space-y-4">
                    {/* Verdict Banner */}
                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-md bg-well border border-line-strong">
                      <div className="flex items-center gap-3">
                        <span className={`text-3xl tabular-nums font-semibold ${isCorrect ? 'text-good' : 'text-bad'}`}>
                          {isCorrect ? '+2.00' : '−0.66'}
                        </span>
                        <div>
                          <span className={`text-xs font-semibold tabular-nums block ${isCorrect ? 'text-good' : 'text-bad'}`}>
                            {isCorrect ? 'FULL-CHAIN SYNTHESIS VALIDATED' : 'TRAPPED IN MULTI-RING DECEPTION'}
                          </span>
                          <span className="text-xs tabular-nums text-ink-3">
                            Official Key: <strong>({boss.official_key})</strong> • Primary Operator: <strong>{boss.primary_operator}</strong>
                          </span>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-gold/10 border border-line-strong text-gold tabular-nums text-xs font-semibold">
                        BAY_02 AUTOPSY
                      </span>
                    </div>

                    {/* Statement Dissection Grid */}
                    <div className="space-y-2">
                      <span className="text-xs tabular-nums text-gold font-semibold block">
                        Statement-by-Statement Ring Dissection:
                      </span>
                      {boss.statement_dissection.map((sd) => (
                        <div
                          key={sd.stmt_num}
                          className={`p-3 rounded-md border text-xs tabular-nums space-y-1 ${
                            sd.is_true
                              ? 'bg-good/10 border-good/40 text-good'
                              : 'bg-bad/10 border-bad/40 text-bad'
                          }`}
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span>Statement {sd.stmt_num}: {sd.is_true ? 'TRUE (Sovereign Anchor)' : 'FALSE (Examiner Trap)'}</span>
                            {sd.operator && (
                              <span className="px-1.5 py-0.2 rounded-md bg-bad/10 text-bad text-xs">
                                {sd.operator}
                              </span>
                            )}
                          </div>
                          {sd.anchor && (
                            <div className="text-xs text-ink font-sans">
                              <strong>Anchor:</strong> {sd.anchor}
                            </div>
                          )}
                          {sd.marked_trap && (
                            <div className="text-xs font-sans text-bad">
                              <span className="line-through text-bad font-semibold">{sd.marked_trap}</span> &rarr; Truth: <strong className="text-good">{sd.truth_key}</strong>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>


                    {/* Calibrated 50:50 EV Degradation Ledger */}
                    {is5050 && evMetrics && (
                      evMetrics.isEvInverted ? (
                        <div className="p-3.5 rounded-md bg-bad/10 border border-bad/60 text-bad space-y-1">
                          <div className="tabular-nums text-xs font-semibold text-bad flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-bad" />
                            <span>EV INVERSION ALERT [{evMetrics.operator}]: STRICT ABSTENTION</span>
                          </div>
                          <p className="font-sans text-xs text-bad m-0 leading-relaxed">
                            Your calibrated 50:50 accuracy on {op} is {(evMetrics.empiricalAccuracy * 100).toFixed(1)}% (EV: {evMetrics.calibratedEvPerCall > 0 ? `+${evMetrics.calibratedEvPerCall}` : evMetrics.calibratedEvPerCall} marks/call). Continuous trap attraction exceeds the 75.2% breakeven horizon. Protocol: <strong>STRICT ABSTENTION</strong>.
                          </p>
                        </div>
                      ) : (
                        <div className="p-3 rounded-md tabular-nums text-xs border bg-iris/10 border-iris/40 text-iris space-y-1">
                          <div>
                            <strong>CALIBRATED 50:50 EV [{evMetrics.operator}]:</strong> {evMetrics.calibratedEvPerCall > 0 ? `+${evMetrics.calibratedEvPerCall}` : evMetrics.calibratedEvPerCall} marks/call (Naive: +0.67 marks).
                          </div>
                          <div className="text-xs text-iris">
                            Protocol: <strong>{evMetrics.protocol}</strong> • Projected 15 Calls: {evMetrics.cumulativeEv15Calls > 0 ? `+${evMetrics.cumulativeEv15Calls}` : evMetrics.cumulativeEv15Calls} marks.
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Collapsible Section 1: Full Propagation Path Timeline */}
          <div className="rounded-md bg-well border border-line overflow-hidden">
            <button
              type="button"
              onClick={() => setPathOpen(!pathOpen)}
              className="w-full p-4 flex items-center justify-between text-left text-xs sm:text-sm font-semibold text-gold hover:bg-panel cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2">
                <span>View Full Chronological Propagation Vector</span>
                <span className="text-xs tabular-nums px-2 py-0.5 rounded-md bg-gold/10 text-gold border border-line-strong">
                  {steps.length} Steps
                </span>
              </span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`transition-transform duration-200 ${pathOpen ? 'rotate-180' : ''}`}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {pathOpen && (
              <div className="p-4 pt-1 space-y-2 border-t border-line">
                {steps.map((st, i) => (
                  <div
                    key={i}
                    onClick={() => handleSelectStep(i)}
                    className={`p-3 rounded-md flex items-start gap-3 cursor-pointer transition-colors ${
                      i === currentStepIndex
                        ? 'bg-gold/15 border border-gold/60'
                        : 'bg-panel hover:bg-panel border border-transparent'
                    }`}
                  >
                    <span className="tabular-nums text-xs font-semibold text-gold shrink-0 w-6 pt-0.5">
                      {i === 0 ? 'TRG' : String(i).padStart(2, '0')}
                    </span>
                    <div className="space-y-0.5 text-xs">
                      <strong className={`block ${i === currentStepIndex ? 'text-gold' : 'text-ink'}`}>
                        {st.ministry}
                      </strong>
                      <p className="text-ink-2 leading-relaxed">
                        {st.action}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Collapsible Section 2: Compendium References */}
          <div className="rounded-md bg-well border border-line overflow-hidden">
            <button
              type="button"
              onClick={() => setRefsOpen(!refsOpen)}
              className="w-full p-4 flex items-center justify-between text-left text-xs sm:text-sm font-semibold text-gold hover:bg-panel cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2">
                <span>Associated PIB Compendium Dossiers</span>
                <span className="text-xs tabular-nums px-2 py-0.5 rounded-md bg-teal/15 text-cyan border border-cyan/40">
                  {currentChain.linked_dispatches.length} Sources
                </span>
              </span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`transition-transform duration-200 ${refsOpen ? 'rotate-180' : ''}`}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {refsOpen && (
              <div className="p-4 pt-1 space-y-2 border-t border-line text-xs">
                <p className="text-ink-3 text-xs pb-1">
                  Primary source releases filed in the 2026 Master Chronicle grounding this ripple chain:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {currentChain.linked_dispatches.map((ref, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-md bg-panel border border-line text-ink tabular-nums text-xs"
                    >
                      {ref}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ))}

      {/* ══════════════════════════════════════════════════════════════════
          VIEW 2: 5 LEGAL TIERS ENTITY DISAMBIGUATION MATRIX
          ══════════════════════════════════════════════════════════════════ */}
      {view === 'entities' && (
        <div className="space-y-6">
          {/* Header intro */}
          <div className="space-y-1">
            <h3 className="text-xl sm:text-2xl font-serif font-medium text-ink">
              Know the Authority Behind the Action
            </h3>
            <p className="text-xs sm:text-sm text-ink-2 leading-relaxed max-w-3xl">
              UPSC Prelims repeatedly tests whether an entity is a <strong>Constitutional organ</strong>, a <strong>Statutory regulator</strong>, an <strong>Executive division</strong>, or a <strong>Registered society</strong>. Use this matrix to instantly eliminate institutional swap traps.
            </p>
          </div>

          {/* Search & Tier Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 rounded-md bg-well border border-line">
            <div className="sm:col-span-8 relative">
              <input
                type="search"
                value={entitySearch}
                onChange={(e) => setEntitySearch(e.target.value)}
                placeholder="Search authority name, parent Act, or trap keyword (e.g. 'Article 324', 'SEBI', 'ISM')..."
                className="w-full py-2.5 px-3 rounded-md bg-panel border border-line-strong text-xs sm:text-sm text-ink focus:outline-none focus:border-gold"
              />
            </div>

            <div className="sm:col-span-4">
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="w-full py-2.5 px-3 rounded-md bg-panel border border-line-strong text-xs sm:text-sm text-ink focus:outline-none focus:border-gold cursor-pointer"
              >
                <option value="all">All 5 Legal Tiers</option>
                {TIERS.map((t, i) => (
                  <option key={i} value={String(i + 1)}>
                    Tier {i + 1} · {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Entity Grid: Left List + Right Detail with 5-Tier Ladder */}
          {filteredEntities.length === 0 ? (
            <div className="p-10 rounded-md bg-well border border-line text-center space-y-3">
              <p className="text-sm text-ink-2">No authorities match your query.</p>
              <button
                type="button"
                onClick={() => {
                  setEntitySearch('');
                  setTierFilter('all');
                }}
                className="text-xs text-cyan hover:text-gold underline cursor-pointer font-medium"
              >
                Reset Search Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Authority Selector List (Cols 1-5) */}
              <div className="lg:col-span-5 space-y-2 max-h-[580px] overflow-y-auto pr-1">
                <span className="text-xs tabular-nums text-ink-3 block pb-1">
                  Showing {filteredEntities.length} Authorities
                </span>
                {filteredEntities.map((ent) => {
                  const isSelected = selectedEntity?.authority === ent.authority;
                  return (
                    <button
                      key={ent.authority}
                      type="button"
                      onClick={() => setEntityAuthority(ent.authority)}
                      className={`w-full p-3.5 rounded-md text-left transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-panel border-gold'
                          : 'bg-well border-line hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className={`text-xs sm:text-sm font-semibold truncate ${isSelected ? 'text-gold' : 'text-ink'}`}>
                          {ent.authority}
                        </strong>
                        <span className="text-xs tabular-nums px-1.5 py-0.5 rounded-md bg-raised text-gold shrink-0 font-semibold">
                          Tier {ent.tier_number}
                        </span>
                      </div>
                      <span className="text-xs text-ink-3 block pt-1">
                        {ent.tier_name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Authority Dossier & 5-Tier Ladder (Cols 6-12) */}
              {selectedEntity ? (
                <div className="lg:col-span-7 p-6 rounded-md bg-well border border-line-strong space-y-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-gold/10 text-gold border border-line-strong text-xs tabular-nums font-semibold">
                      Tier {selectedEntity.tier_number} · {selectedEntity.tier_name}
                    </span>
                    <span className="text-xs tabular-nums text-ink-3">
                      {selectedEntity.appearances_count} Compendium Mentions
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-serif font-medium text-ink pt-1">
                    {selectedEntity.authority}
                  </h3>
                </div>

                {/* THE 5-TIER VERTICAL LADDER (Interactive visual ladder) */}
                <div className="p-4 rounded-md bg-panel border border-line space-y-2">
                  <span className="text-xs tabular-nums text-cyan font-semibold block pb-1">
                    Constitutional & Legal Hierarchy
                  </span>
                  <div className="space-y-2">
                    {TIERS.map((tName, idx) => {
                      const tNum = idx + 1;
                      const isCurrentTier = selectedEntity.tier_number === tNum;
                      return (
                        <div
                          key={tNum}
                          className={`flex items-center gap-3 p-2 rounded-md transition-all ${
                            isCurrentTier
                              ? 'bg-gold/15 border-l-2 border-gold'
                              : 'opacity-50'
                          }`}
                        >
                          <span
                            className={`tabular-nums text-xs font-semibold w-6 ${
                              isCurrentTier ? 'text-gold' : 'text-ink-3'
                            }`}
                          >
                            T{tNum}
                          </span>
                          <span
                            className={`h-1.5 rounded-md transition-all ${
                              isCurrentTier ? 'w-10 bg-gold' : 'w-4 bg-gold/25'
                            }`}
                          />
                          <span
                            className={`text-xs ${
                              isCurrentTier ? 'font-semibold text-ink' : 'text-ink-3'
                            }`}
                          >
                            {tName}
                          </span>
                          {isCurrentTier && (
                            <span className="ml-auto text-xs tabular-nums text-gold font-semibold">
                              ← ACTIVE
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Administrative Parentage & Statutory Grounding */}
                {(selectedEntity.parent_ministry || selectedEntity.parent_statute_or_article) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {selectedEntity.parent_ministry && (
                      <div className="p-2.5 rounded-md bg-panel border border-line">
                        <span className="text-xs tabular-nums text-ink-3 block">Nodal Ministry</span>
                        <span className="text-ink font-medium">{selectedEntity.parent_ministry}</span>
                      </div>
                    )}
                    {selectedEntity.parent_statute_or_article && (
                      <div className="p-2.5 rounded-md bg-panel border border-line">
                        <span className="text-xs tabular-nums text-ink-3 block">Parent Statute / Article</span>
                        <span className="text-gold tabular-nums font-semibold">{selectedEntity.parent_statute_or_article}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Legal Origin & Mandate */}
                <div className="space-y-1.5">
                  <h4 className="text-xs tabular-nums text-gold font-semibold">
                    Legal Origin & Constitutional Grounding
                  </h4>
                  <p className="text-xs sm:text-sm text-ink-2 leading-relaxed p-3.5 rounded-md bg-panel border border-line">
                    {selectedEntity.tier_description}
                  </p>
                </div>

                {/* Neutralized UPSC Trap */}
                <div className="p-3.5 rounded-md bg-bad/10 border border-bad/40 space-y-1.5 text-xs">
                  <span className="text-bad font-semibold block text-xs tabular-nums">
                    Examiner Trap Neutralized:
                  </span>
                  <p className="text-bad text-xs leading-relaxed font-semibold">
                    {selectedEntity.neutralized_trap}
                  </p>
                  {selectedEntity.trap_explanation && (
                    <p className="text-bad text-xs leading-relaxed pt-1.5 border-t border-bad/25">
                      {selectedEntity.trap_explanation}
                    </p>
                  )}
                </div>
              </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          VIEW 3: LINEAGE LANES & RADAR V2 HARNESS
          ══════════════════════════════════════════════════════════════════ */}
      {view === 'lineage' && (
        <div className="pt-2">
          <RadarV2Panel />
        </div>
      )}
    </div>
  );
}
