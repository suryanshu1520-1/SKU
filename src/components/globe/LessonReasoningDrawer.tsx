import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookCheck, CheckCircle2, ChevronDown, Clock, ExternalLink, Library, Scale, ShieldAlert, X } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { ALL_MASTERCLASSES, FOLLOW_ON_TOPICS, LESSON_LIBRARY } from '../../data/earth-systems/lessons';
import { CHINA_INDIA_MONSOON_NOTE } from './reasoningHelpers';
import { PREDICTION_ANSWERS, breakTheEarth, evaluatePrediction, type MasteryLedger, type PredictionEvaluation } from './reasoningEngine';
import type { Discipline, HydrographPoint, LessonDefinition, MonthlySeries, Scene } from '../../types/earthSystems';
import { MONTH_NAMES } from './geoMath';
import { LinkedText } from './conceptLinks';
import { isShallowCitation, SHALLOW_CITATION_NOTE } from './sourceDepth';

const DISCIPLINE_COLOR: Record<Discipline, { dot: string; text: string; label: string }> = {
  physical: { dot: 'bg-[#5fc4d4]', text: 'text-[#7fd6e4]', label: 'Physical' },
  history: { dot: 'bg-[#e0d0ab]', text: 'text-[#e0d0ab]', label: 'History' },
  polity: { dot: 'bg-[#a78bfa]', text: 'text-[#c4b5fd]', label: 'Polity' },
  economy: { dot: 'bg-[#34d399]', text: 'text-[#6ee7b7]', label: 'Economy' },
};

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const fmt = (n: number) => n.toLocaleString('en-IN');

interface LessonReasoningDrawerProps {
  lesson: LessonDefinition;
  sceneIndex: number;
  onSelectLesson: (lessonId: string) => void;
  onSelectScene: (idx: number) => void;
  onClose: () => void;
  brokenNodeIds: string[];
  onToggleBreakNode: (nodeId: string) => void;
  onResetBreaks: () => void;
  lastPickedCoords: [number, number] | null;
  masteryLedger: MasteryLedger;
  onRecordProgress: (update: { sceneId?: string; misconceptionConceptId?: string; mainsLessonId?: string }) => void;
  /** Opens a glossary explainer for a linked term in the narration. */
  onOpenConcept?: (id: string) => void;
  /** Draw-line prompts: the student's line, and (after checking) the true one, for the globe to draw. */
  /** Fly the camera to a point (follow-on topics). */
  onFlyTo?: (lat: number, lon: number) => void;
  onLessonLine?: (line: { drawn: [number, number][]; truth: [number, number][] | null } | null) => void;
  onNavigateLibrary?: () => void;
  onNavigateObservatory?: () => void;
  onNavigateArena?: () => void;
}

/** The subjects a lesson runs through, in a fixed order. */
function lessonDisciplines(l: LessonDefinition): Discipline[] {
  const present = new Set(l.nodes.map((n) => n.discipline));
  return (['physical', 'history', 'polity', 'economy'] as const).filter((d) => present.has(d));
}

/**
 * A sourced value for each month, revealed after the student shades their guess. Their shaded
 * months are outlined, so the gap between guess and data is visible at a glance.
 */
function MonthlySeriesChart({ series, shaded }: { series: MonthlySeries; shaded: number[] }) {
  const w = 340;
  const h = 150;
  const top = 12;
  const bottom = 20;
  const innerH = h - top - bottom;
  const max = Math.max(...series.values, series.threshold?.value ?? 0) * 1.08;
  const slot = (w - 8) / 12;
  const y = (v: number) => top + innerH * (1 - v / max);
  const src = SOURCES[series.source_id];
  return (
    <figure data-testid="lesson-monthly-series" className="mt-3 rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.16)] p-3">
      <p className="font-sans text-[12px] font-semibold text-[#e0d0ab]">{series.label}</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 w-full h-auto block" role="img" aria-label={series.label}>
        {series.values.map((v, i) => {
          const x = 4 + i * slot + 2;
          const bw = slot - 4;
          const over = series.threshold ? v > series.threshold.value : false;
          const guessed = shaded.includes(i + 1);
          return (
            <g key={i}>
              <title>{`${MONTH_NAMES[i]}: ${fmt(v)}`}</title>
              <rect x={x} y={y(v)} width={bw} height={top + innerH - y(v)} rx={3} fill={over ? '#f87171' : '#5fc4d4'} opacity={over ? 0.9 : 0.55} />
              {guessed && <rect x={x - 1.5} y={top - 2} width={bw + 3} height={innerH + 4} rx={4} fill="none" stroke="#e0d0ab" strokeWidth={1.4} strokeDasharray="3 2" />}
              <text x={x + bw / 2} y={h - 6} textAnchor="middle" fill="#8fa0b8" fontSize="9" fontFamily="inherit">
                {MONTH_NAMES[i].slice(0, 1)}
              </text>
            </g>
          );
        })}
        {series.threshold && (
          <line x1={4} x2={w - 4} y1={y(series.threshold.value)} y2={y(series.threshold.value)} stroke="#f4ecd8" strokeDasharray="4 3" strokeWidth={1.1} opacity={0.8} />
        )}
      </svg>
      <ul className="mt-1.5 space-y-0.5 font-sans text-[12px] text-[#b5c1d1]">
        {series.threshold && (
          <li className="flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-[#f4ecd8]" />
            {series.threshold.label}
          </li>
        )}
        <li className="flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-[2px] border border-dashed border-[#e0d0ab]" />
          Months you shaded
        </li>
      </ul>
      <figcaption className="mt-2 font-sans text-[12px] leading-snug text-[#8fa0b8]">
        {series.caption}
        {src && <> Source: {src.publisher}.</>}
      </figcaption>
    </figure>
  );
}

/**
 * The treaty's 10-day sharing schedule, drawn flat (the research rule: 3D only for space and
 * scale; hydrographs and timelines read better in 2D). Every number comes from the lesson's
 * schedule, which is the treaty's own Annexure II; the caption says so.
 */
function SharingSchedule({ rows }: { rows: HydrographPoint[] }) {
  const max = 110000;
  const w = 340;
  const h = 150;
  const padL = 8;
  const padR = 8;
  const top = 10;
  const bottom = 22;
  const innerW = w - padL - padR;
  const innerH = h - top - bottom;
  const slot = innerW / rows.length;
  const barW = slot - 3;
  const y = (v: number) => top + innerH * (1 - v / max);
  const lines = [
    { v: 75000, label: '75,000: India takes its full 40,000 above this', color: '#e0d0ab' },
    { v: 50000, label: '50,000: emergency talks below this (Art. II(iii))', color: '#f87171' },
  ];
  return (
    <figure data-testid="lesson-sharing-schedule" className="mt-3 rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.16)] p-3">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" role="img" aria-label="Treaty sharing schedule at Farakka, 1 January to 31 May, by 10-day period">
        {rows.map((r, i) => {
          const x = padL + i * slot + 1.5;
          const yI = y(r.india_share);
          const yTotal = y(r.inbound_cusecs);
          return (
            <g key={r.label}>
              <title>{`${r.label}: ${fmt(r.inbound_cusecs)} cusecs · India ${fmt(r.india_share)} · Bangladesh ${fmt(r.bangladesh_share)}${
                r.guaranteed_to ? ` · 35,000 guaranteed to ${r.guaranteed_to === 'india' ? 'India' : 'Bangladesh'}` : ''
              }`}</title>
              {/* Bangladesh share on top, India share at the base */}
              <rect x={x} y={yTotal} width={barW} height={yI - yTotal} rx={2} fill="#38bdf8" opacity={0.85} />
              <rect x={x} y={yI} width={barW} height={top + innerH - yI} rx={2} fill="#e0d0ab" opacity={0.9} />
              {r.guaranteed_to && <circle cx={x + barW / 2} cy={yTotal - 4} r={1.8} fill={r.guaranteed_to === 'india' ? '#e0d0ab' : '#38bdf8'} />}
              {r.label.startsWith('1–') && (
                <text x={x + 1} y={h - 7} fill="#8fa0b8" fontSize="9" fontFamily="inherit">
                  {r.label.split(' ')[1]}
                </text>
              )}
            </g>
          );
        })}
        {/* Reference lines sit over the bars so both stay readable */}
        {lines.map((ln) => (
          <line key={ln.v} x1={padL} x2={w - padR} y1={y(ln.v)} y2={y(ln.v)} stroke={ln.color} strokeDasharray="4 3" strokeWidth="1.2" opacity={0.95} />
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-sans text-[12px] text-[#b5c1d1]">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[2px] bg-[#e0d0ab]" />India</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[2px] bg-[#38bdf8]" />Bangladesh</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#f4ecd8]" />35,000 guaranteed</span>
      </div>
      <ul className="mt-1.5 space-y-0.5 font-sans text-[12px] text-[#8fa0b8]">
        {lines.map((ln) => (
          <li key={ln.v} className="flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed" style={{ borderColor: ln.color }} />
            {ln.label}
          </li>
        ))}
      </ul>
      <figcaption className="mt-2 font-sans text-[12px] leading-snug text-[#8fa0b8]">
        Treaty Annexure II: 10-day averages of flow at Farakka, 1949–88, and each side’s share under the formula. An indicative
        schedule, not observed 2026 flows. The treaty shares nothing from June to December.
      </figcaption>
    </figure>
  );
}

const RECALL_KEY = (id: string) => `tark.globe.masterclass.${id}`;

/**
 * Masterclass: a harder Mains question with an answer structure, then three short recall
 * questions that come due 1, 3 and 7 days after the student first finishes the lesson.
 */
function MasterclassBox({ spec, unlocked }: { spec: (typeof ALL_MASTERCLASSES)[string]; unlocked: boolean }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<number[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const v = window.localStorage?.getItem(RECALL_KEY(spec.lesson_id));
    return v ? Number(v) : null;
  });
  useEffect(() => {
    if (!unlocked || startedAt) return;
    const now = Date.now();
    window.localStorage?.setItem(RECALL_KEY(spec.lesson_id), String(now));
    setStartedAt(now);
  }, [unlocked, startedAt, spec.lesson_id]);
  const daysSince = startedAt ? Math.floor((Date.now() - startedAt) / 86400000) : -1;
  return (
    <div data-testid="masterclass-box" className="rounded-[8px] border border-[#eca058]/35 bg-[#eca058]/[0.06] p-3.5 space-y-2.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between gap-2 text-left cursor-pointer ${focusRing}`}
      >
        <span className="font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#eca058]">Masterclass · go deeper</span>
        <ChevronDown className={`w-4 h-4 text-[#eca058] transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <>
          <p className="font-serif text-[15px] leading-[1.45] text-[#f4ecd8]">{spec.mains_prompt.question}</p>
          {spec.mains_prompt.model_structure && (
            <div>
              <p className="font-sans text-[12px] font-semibold text-[#e0d0ab]">How to structure it</p>
              <ol className="mt-1 space-y-1 list-decimal pl-4 font-sans text-[13px] leading-snug text-[#dfe6ef]">
                {spec.mains_prompt.model_structure.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ol>
            </div>
          )}
          <div className="pt-2 border-t border-[rgba(224,208,171,0.14)]">
            <p className="font-sans text-[12px] font-semibold text-[#e0d0ab]">Come back to remember it</p>
            {!startedAt && <p className="mt-1 font-sans text-[13px] text-[#8fa0b8]">Show the marking points above to start the recall clock.</p>}
            <ul className="mt-1.5 space-y-2">
              {spec.recall_prompts.map((r) => {
                const due = startedAt !== null && daysSince >= r.day;
                const isShown = shown.includes(r.day);
                return (
                  <li key={r.day} data-testid={`masterclass-recall-${r.day}`} className="font-sans text-[13px] leading-snug">
                    <span className={`font-semibold ${due ? 'text-[#34d399]' : 'text-[#8fa0b8]'}`}>
                      Day {r.day}
                      {startedAt ? (due ? ' · due now' : ` · in ${r.day - daysSince} day${r.day - daysSince === 1 ? '' : 's'}`) : ''}
                    </span>
                    {due && (
                      <>
                        <span className="block text-[#dfe6ef]">{r.question}</span>
                        {isShown ? (
                          <ul className="mt-1 space-y-0.5">
                            {r.key_points.map((k) => (
                              <li key={k} className="text-[#d1fae5]">✓ {k}</li>
                            ))}
                          </ul>
                        ) : (
                          <button type="button" onClick={() => setShown([...shown, r.day])} className={`mt-0.5 text-[#7fd6e4] hover:underline cursor-pointer ${focusRing}`}>
                            Check my memory
                          </button>
                        )}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

/** Where the lesson's family goes next: related places, each one tap away on the globe. */
function FollowOns({ family, onFlyTo }: { family: LessonDefinition['family']; onFlyTo?: (lat: number, lon: number) => void }) {
  const topics = FOLLOW_ON_TOPICS.filter((t) => t.family === family);
  if (!topics.length) return null;
  return (
    <div data-testid="lesson-follow-ons" className="rounded-[8px] border border-[rgba(224,208,171,0.16)] p-3.5">
      <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#e0d0ab]">Where this goes next</p>
      <ul className="mt-2 space-y-2.5">
        {topics.map((t) => (
          <li key={t.id} data-testid={`follow-on-${t.id}`}>
            <button
              type="button"
              onClick={() => onFlyTo?.(t.coords[0], t.coords[1])}
              className={`text-left font-serif text-[15px] leading-snug text-[#f4ecd8] hover:text-[#7fd6e4] cursor-pointer ${focusRing}`}
            >
              {t.title}
            </button>
            <p className="font-sans text-[12px] text-[#8fa0b8]">{t.key_dates}</p>
            <p className="mt-0.5 font-sans text-[13px] leading-snug text-[#b5c1d1]">{t.summary}</p>
            <p className="mt-0.5 font-sans text-[12px] text-[#8fa0b8]">
              {t.source_ids.map((id) => SOURCES[id]?.publisher).filter(Boolean).join(' · ')}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LessonReasoningDrawer({
  lesson,
  sceneIndex,
  onSelectLesson,
  onSelectScene,
  onClose,
  brokenNodeIds,
  onToggleBreakNode,
  onResetBreaks,
  lastPickedCoords,
  masteryLedger,
  onRecordProgress,
  onOpenConcept,
  onLessonLine,
  onFlyTo,
  onNavigateLibrary,
  onNavigateObservatory,
  onNavigateArena,
}: LessonReasoningDrawerProps) {
  const [tab, setTab] = useState<'scenes' | 'break'>('scenes');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [shadedMonths, setShadedMonths] = useState<number[]>([]);
  const [chosenNodeId, setChosenNodeId] = useState<string>('');
  const [indiaPct, setIndiaPct] = useState<number>(50);
  const [drawnLine, setDrawnLine] = useState<[number, number][]>([]);
  const lastPickRef = useRef<[number, number] | null>(lastPickedCoords);
  const [predictionResult, setPredictionResult] = useState<PredictionEvaluation | null>(null);
  const [mainsDraft, setMainsDraft] = useState('');
  const [mainsRevealed, setMainsRevealed] = useState(false);

  const scene: Scene = lesson.scenes[Math.min(sceneIndex, lesson.scenes.length - 1)];
  const isLast = sceneIndex === lesson.scenes.length - 1;

  const counterfactual = useMemo(() => breakTheEarth(brokenNodeIds, lesson.edges), [brokenNodeIds, lesson.edges]);
  const nodeLabel = useMemo(() => new Map(lesson.nodes.map((n) => [n.id, n.label])), [lesson.nodes]);

  // Every source this lesson's links cite, in first-cited order
  const lessonSources = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const e of lesson.edges) for (const ev of e.evidence ?? []) if (!seen.has(ev.source_id)) { seen.add(ev.source_id); out.push(ev.source_id); }
    return out.map((id) => SOURCES[id]).filter(Boolean);
  }, [lesson.edges]);

  // The schedule is the answer to the shade-months question, so it only appears once committed
  const showSchedule =
    Boolean(lesson.hydrograph?.length) &&
    (scene.prompt?.kind === 'shade-months' ? Boolean(predictionResult) : scene.prompt?.kind === 'allocate');
  const monthChoices = lesson.hydrograph?.length
    ? Array.from(new Set(lesson.hydrograph.map((r) => r.month)))
    : MONTH_NAMES.map((_, i) => i + 1);
  const allocFlow = 65000;
  const isDraw = scene.prompt?.kind === 'draw-line';
  const minLinePoints = Math.max(2, scene.prompt?.line_hint?.expected_points_min ?? 2);
  const canSubmit =
    scene.prompt?.kind === 'drop-pin' ? Boolean(lastPickedCoords) : isDraw ? drawnLine.length >= minLinePoints : true;
  // Farakka's allocate prompt splits a river between two countries; any other allocate is one share
  const isRiverSplit = scene.prompt?.kind === 'allocate' && Boolean(lesson.hydrograph?.length);

  // Draw-line: every click on the globe adds a point while the prompt is open
  useEffect(() => {
    if (lastPickedCoords === lastPickRef.current) return;
    lastPickRef.current = lastPickedCoords;
    if (!isDraw || !lastPickedCoords || predictionResult) return;
    setDrawnLine((prev) => [...prev, lastPickedCoords]);
  }, [lastPickedCoords, isDraw, predictionResult]);

  // Tell the globe what to draw: the student's line, then the true line once checked
  useEffect(() => {
    if (!onLessonLine) return;
    if (!isDraw) {
      onLessonLine(null);
      return;
    }
    const truth = predictionResult && scene.prompt ? (PREDICTION_ANSWERS[scene.prompt.answer_ref]?.line ?? null) : null;
    onLessonLine({ drawn: drawnLine, truth: truth as [number, number][] | null });
  }, [onLessonLine, isDraw, drawnLine, predictionResult, scene.prompt]);
  useEffect(() => () => onLessonLine?.(null), [onLessonLine]);

  const handleSceneChange = (nextIdx: number) => {
    setPredictionResult(null);
    setShadedMonths([]);
    setChosenNodeId('');
    setDrawnLine([]);
    onSelectScene(Math.max(0, Math.min(lesson.scenes.length - 1, nextIdx)));
  };

  const toggleMonth = (m: number) => {
    setShadedMonths((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m].sort((a, b) => a - b)));
  };

  const submitPrediction = () => {
    if (!scene.prompt) return;
    const res = evaluatePrediction(scene.prompt, {
      shadedMonths,
      chosenNodeId,
      pickedPin: lastPickedCoords ?? undefined,
      allocations: { indiaPct, bangladeshPct: 100 - indiaPct },
      drawnLine: isDraw ? drawnLine : undefined,
    });
    setPredictionResult(res);
    onRecordProgress({ sceneId: scene.id, misconceptionConceptId: res.misconceptionConceptId });
  };

  const wordsTyped = mainsDraft.trim() ? mainsDraft.trim().split(/\s+/).length : 0;

  return (
    <aside
      data-testid="lesson-reasoning-drawer"
      aria-label={`Lesson: ${lesson.title}`}
      className="h-full flex flex-col bg-[#071630] border-t md:border md:rounded-[10px] border-[rgba(224,208,171,0.22)] text-[#f4ecd8] motion-safe:animate-[tark-fade-in_200ms_ease-out]"
    >
      <header className="shrink-0 px-5 pt-4 pb-3 border-b border-[rgba(224,208,171,0.12)]">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="lesson-library-toggle"
            aria-expanded={libraryOpen}
            onClick={() => setLibraryOpen((o) => !o)}
            className={`h-8 px-2.5 rounded-[7px] border inline-flex items-center gap-1.5 font-sans text-[13px] cursor-pointer motion-safe:transition-colors ${focusRing} ${
              libraryOpen
                ? 'bg-[#0a2148] border-[rgba(224,208,171,0.45)] text-[#f4ecd8]'
                : 'bg-[#050b1a] border-[rgba(224,208,171,0.16)] text-[#e0d0ab] hover:text-[#f4ecd8]'
            }`}
          >
            <Library className="w-3.5 h-3.5 text-[#5fc4d4]" aria-hidden="true" />
            All lessons
            <ChevronDown className={`w-3.5 h-3.5 motion-safe:transition-transform ${libraryOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lesson drawer"
            className={`w-8 h-8 rounded-[7px] text-[#b5c1d1] hover:text-[#f4ecd8] hover:bg-[rgba(224,208,171,0.06)] inline-flex items-center justify-center cursor-pointer ${focusRing}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        {libraryOpen && (
          <div data-testid="lesson-library" className="mt-3 max-h-[46vh] overflow-y-auto overscroll-contain rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.16)] p-2 motion-safe:animate-[tark-fade-in_140ms_ease-out]">
            {LESSON_LIBRARY.map(({ family, lessons, sparks }) => (
              <section key={family.key} data-testid={`lesson-family-${family.key}`} className="mb-1 last:mb-0">
                <p className="px-2 pt-1.5 font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#e0d0ab]">{family.label}</p>
                <p className="px-2 pb-1 font-serif text-[14px] italic text-[#8fa0b8]">{family.question}</p>
                <ul>
                  {lessons.map((l) => {
                    const active = l.id === lesson.id;
                    return (
                      <li key={l.id}>
                        <button
                          type="button"
                          aria-pressed={active}
                          data-testid={`lesson-switch-${l.id}`}
                          onClick={() => {
                            setPredictionResult(null);
                            setTab('scenes');
                            setLibraryOpen(false);
                            onSelectLesson(l.id);
                          }}
                          className={`w-full min-h-11 px-2 py-1.5 rounded-[6px] text-left cursor-pointer motion-safe:transition-colors ${focusRing} ${
                            active ? 'bg-[#0a2148] ring-1 ring-[#e0d0ab]/40' : 'hover:bg-[rgba(224,208,171,0.06)]'
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className={`font-sans text-[14px] ${active ? 'text-[#f4ecd8] font-semibold' : 'text-[#dfe6ef]'}`}>{l.short_name}</span>
                            <span className="inline-flex items-center gap-1 font-sans text-[12px] text-[#8fa0b8]">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              {l.minutes} min · {l.scenes.length} scenes
                            </span>
                          </span>
                          <span className="mt-0.5 block font-sans text-[12px] leading-snug text-[#8fa0b8]">{l.region}</span>
                          <span className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5">
                            {lessonDisciplines(l).map((d) => (
                              <span key={d} className={`inline-flex items-center gap-1 font-sans text-[12px] ${DISCIPLINE_COLOR[d].text}`}>
                                <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${DISCIPLINE_COLOR[d].dot}`} />
                                {DISCIPLINE_COLOR[d].label}
                              </span>
                            ))}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {sparks.map((sp) => {
                    const active = sp.id === lesson.id;
                    return (
                      <li key={sp.id}>
                        <button
                          type="button"
                          aria-pressed={active}
                          data-testid={`lesson-switch-${sp.id}`}
                          onClick={() => {
                            setPredictionResult(null);
                            setTab('scenes');
                            setLibraryOpen(false);
                            onSelectLesson(sp.id);
                          }}
                          className={`w-full px-2 py-1 rounded-[6px] text-left cursor-pointer flex items-center justify-between gap-2 ${focusRing} ${
                            active ? 'bg-[#0a2148] ring-1 ring-[#e0d0ab]/40' : 'hover:bg-[rgba(224,208,171,0.06)]'
                          }`}
                        >
                          <span className="font-sans text-[13px] text-[#b5c1d1]">
                            <span className="font-semibold text-[#eca058]">Spark</span> · {sp.title}
                          </span>
                          <span className="shrink-0 font-sans text-[12px] text-[#8fa0b8]">{sp.minutes} min</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
        <h2 className="mt-3 font-serif text-[22px] leading-[1.15]">{lesson.title}</h2>
        <p className="mt-1 font-sans text-[13px] leading-snug text-[#b5c1d1]">{lesson.hook_stat}</p>

        <div role="tablist" aria-label="Lesson view" className="mt-3 flex gap-4 border-b border-transparent">
          {[
            { key: 'scenes' as const, label: 'Story' },
            { key: 'break' as const, label: brokenNodeIds.length ? `Break it · ${brokenNodeIds.length} off` : 'Break it' },
          ].map(({ key, label }) => {
            const on = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={on}
                data-testid={`lesson-tab-${key}`}
                onClick={() => setTab(key)}
                className={`pb-1.5 font-sans text-[13px] border-b-2 cursor-pointer ${focusRing} ${
                  on ? 'text-[#f4ecd8] border-[#e0d0ab] font-semibold' : 'text-[#8fa0b8] border-transparent hover:text-[#f4ecd8]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-5 py-4 space-y-4">
        {tab === 'scenes' && (
          <>
            {/* Where you are in the story */}
            <div className="flex items-center gap-1" aria-label={`Scene ${sceneIndex + 1} of ${lesson.scenes.length}`}>
              {lesson.scenes.map((sc, i) => {
                const done = masteryLedger.completedScenes.includes(sc.id);
                return (
                  <button
                    key={sc.id}
                    type="button"
                    data-testid={`scene-step-${i + 1}`}
                    aria-label={`Scene ${i + 1}: ${sc.title}`}
                    aria-current={i === sceneIndex ? 'step' : undefined}
                    onClick={() => handleSceneChange(i)}
                    className={`h-7 min-w-[28px] px-1.5 rounded-full font-sans text-[12px] tabular-nums cursor-pointer motion-safe:transition-colors ${focusRing} ${
                      i === sceneIndex
                        ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold'
                        : done
                        ? 'bg-[#0194a8]/25 text-[#7fd6e4]'
                        : 'text-[#8fa0b8] hover:text-[#f4ecd8] hover:bg-white/5'
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>

            <section data-testid="active-scene-card" className="space-y-3">
              <div>
                <h3 className="font-serif text-[20px] leading-snug text-[#f4ecd8]">{scene.title.replace(/^\d+\s*·\s*/, '')}</h3>
                {scene.time.year !== undefined && (
                  <p className="mt-0.5 font-sans text-[12px] text-[#7fd6e4]">
                    Globe set to {scene.time.month ? `${MONTH_NAMES[scene.time.month - 1]} ` : ''}
                    {scene.time.year < 0 ? `${-scene.time.year} BCE` : scene.time.year}
                  </p>
                )}
              </div>
              <p className="font-serif text-[16px] leading-[1.6] text-[#dfe6ef]">
                <LinkedText text={scene.narration} onOpen={onOpenConcept} />
              </p>

              {/* Predict before reveal: one question, then the evidence */}
              {scene.prompt && (
                <div data-testid="predict-prompt-box" className="rounded-[8px] bg-[#0a2148]/70 border border-[#5fc4d4]/30 p-3.5 space-y-3">
                  <p className="flex items-center gap-1.5 font-sans text-[12px] font-semibold text-[#7fd6e4]">
                    <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                    Predict first
                  </p>
                  <p className="font-sans text-[14px] leading-snug text-[#f4ecd8]">{scene.prompt.instruction}</p>

                  {scene.prompt.kind === 'shade-months' && (
                    <div className="flex flex-wrap gap-1.5">
                      {monthChoices.map((num) => {
                        const active = shadedMonths.includes(num);
                        return (
                          <button
                            key={num}
                            type="button"
                            aria-pressed={active}
                            data-testid={`predict-month-${num}`}
                            onClick={() => toggleMonth(num)}
                            className={`h-8 px-3 rounded-[7px] font-sans text-[13px] border cursor-pointer ${focusRing} ${
                              active
                                ? 'bg-[#e0d0ab] text-[#050b1a] border-[#e0d0ab] font-semibold'
                                : 'border-[rgba(224,208,171,0.2)] text-[#b5c1d1] hover:border-[#e0d0ab]/50'
                            }`}
                          >
                            {MONTH_NAMES[num - 1].slice(0, 3)}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {scene.prompt.kind === 'remove-node' && scene.prompt.options && (
                    <div className="space-y-1.5">
                      {scene.prompt.options.map((opt) => {
                        const on = chosenNodeId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={on}
                            data-testid={`predict-option-${opt.id}`}
                            onClick={() => setChosenNodeId(opt.id)}
                            className={`w-full text-left px-3 py-2 rounded-[7px] font-sans text-[13px] border cursor-pointer ${focusRing} ${
                              on
                                ? 'bg-[#e0d0ab] text-[#050b1a] border-[#e0d0ab] font-semibold'
                                : 'border-[rgba(224,208,171,0.2)] text-[#dfe6ef] hover:border-[#e0d0ab]/50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {scene.prompt.kind === 'allocate' && isRiverSplit && (
                    <label className="block font-sans text-[13px] text-[#dfe6ef] tabular-nums">
                      India <strong className="text-[#e0d0ab]">{fmt(Math.round((allocFlow * indiaPct) / 100))}</strong> · Bangladesh{' '}
                      <strong className="text-[#7fd6e4]">{fmt(Math.round((allocFlow * (100 - indiaPct)) / 100))}</strong> cusecs
                      <input
                        type="range"
                        min={15}
                        max={85}
                        step={1}
                        value={indiaPct}
                        data-testid="predict-allocate-slider"
                        aria-label="India's share of 65,000 cusecs"
                        onChange={(e) => setIndiaPct(Number(e.target.value))}
                        className="mt-2 w-full accent-[#e0d0ab] cursor-pointer"
                      />
                    </label>
                  )}

                  {scene.prompt.kind === 'allocate' && !isRiverSplit && (
                    <label className="block font-sans text-[13px] text-[#dfe6ef] tabular-nums">
                      Your answer: <strong className="text-[#e0d0ab]">{indiaPct}</strong> {scene.prompt.allocation_unit ?? '%'}
                      <input
                        type="range"
                        min={0}
                        max={scene.prompt.allocation_total ?? 100}
                        step={1}
                        value={indiaPct}
                        data-testid="predict-allocate-slider"
                        aria-label={scene.prompt.allocation_unit ?? 'Share'}
                        onChange={(e) => setIndiaPct(Number(e.target.value))}
                        className="mt-2 w-full accent-[#e0d0ab] cursor-pointer"
                      />
                    </label>
                  )}

                  {scene.prompt.kind === 'draw-line' && (
                    <div data-testid="predict-draw-line" className="space-y-2">
                      <p className="font-sans text-[13px] leading-snug text-[#b5c1d1]">
                        Click the globe to place points along your line
                        {scene.prompt.line_hint?.start_label ? `, starting near ${scene.prompt.line_hint.start_label}` : ''}
                        {scene.prompt.line_hint?.end_label ? ` and ending near ${scene.prompt.line_hint.end_label}` : ''}. At least {minLinePoints} points.
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="font-sans text-[13px] text-[#e0d0ab] tabular-nums">{drawnLine.length} placed</span>
                        <button
                          type="button"
                          data-testid="predict-line-undo"
                          disabled={!drawnLine.length || Boolean(predictionResult)}
                          onClick={() => setDrawnLine((p) => p.slice(0, -1))}
                          className={`h-8 px-2.5 rounded-[7px] border border-[rgba(224,208,171,0.2)] font-sans text-[13px] text-[#b5c1d1] hover:text-[#f4ecd8] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                        >
                          Undo
                        </button>
                        <button
                          type="button"
                          data-testid="predict-line-clear"
                          disabled={!drawnLine.length}
                          onClick={() => {
                            setDrawnLine([]);
                            setPredictionResult(null);
                          }}
                          className={`h-8 px-2.5 rounded-[7px] border border-[rgba(224,208,171,0.2)] font-sans text-[13px] text-[#b5c1d1] hover:text-[#f4ecd8] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                        >
                          Start over
                        </button>
                      </div>
                    </div>
                  )}

                  {scene.prompt.kind === 'drop-pin' && (
                    <p className="font-sans text-[13px] text-[#b5c1d1] tabular-nums">
                      {lastPickedCoords
                        ? `Your pin: ${lastPickedCoords[0].toFixed(2)}°, ${lastPickedCoords[1].toFixed(2)}°`
                        : 'Click the globe to drop your pin.'}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="predict-submit-btn"
                      onClick={submitPrediction}
                      disabled={!canSubmit}
                      className={`h-9 px-3.5 rounded-[7px] bg-[#0194a8] hover:bg-[#02a9bf] text-[#050b1a] font-sans text-[13px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                    >
                      Check my answer
                    </button>
                    {scene.active_break_node && predictionResult && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!brokenNodeIds.includes(scene.active_break_node!)) onToggleBreakNode(scene.active_break_node!);
                          setTab('break');
                        }}
                        className={`h-9 px-3 rounded-[7px] border border-[#f87171]/50 text-[#fca5a5] font-sans text-[13px] hover:bg-[#f87171]/10 cursor-pointer ${focusRing}`}
                      >
                        Switch it off and see
                      </button>
                    )}
                  </div>

                  {predictionResult && (
                    <div
                      data-testid="prediction-feedback"
                      role="status"
                      className={`rounded-[7px] p-3 border font-sans text-[13px] leading-snug space-y-1.5 ${
                        predictionResult.correct
                          ? 'bg-[#34d399]/10 border-[#34d399]/40 text-[#d1fae5]'
                          : 'bg-[#fbbf24]/10 border-[#fbbf24]/40 text-[#fef3c7]'
                      }`}
                    >
                      <p className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        {predictionResult.correct ? 'Right' : 'Not quite'} · {predictionResult.scorePct}%
                      </p>
                      <p>{predictionResult.truthSummary}</p>
                      {!predictionResult.correct && <p className="opacity-90">{predictionResult.gapNote}</p>}
                    </div>
                  )}
                </div>
              )}

              {showSchedule && lesson.hydrograph && <SharingSchedule rows={lesson.hydrograph} />}
              {lesson.monthly_series && scene.prompt?.kind === 'shade-months' && predictionResult && (
                <MonthlySeriesChart series={lesson.monthly_series} shaded={shadedMonths} />
              )}

              {/* Last scene: write it out, then compare with the marking points */}
              {isLast && (
                <div data-testid="mains-recall-box" className="rounded-[8px] bg-[#0a2148]/60 border border-[rgba(224,208,171,0.24)] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between font-sans text-[12px] text-[#e0d0ab]">
                    <span className="font-semibold flex items-center gap-1.5">
                      <BookCheck className="w-4 h-4" aria-hidden="true" />
                      Mains practice · {lesson.mains_prompt.word_limit} words
                    </span>
                    <span className="text-[#8fa0b8] tabular-nums">{wordsTyped} words</span>
                  </div>
                  <p className="font-serif text-[15px] leading-[1.45] text-[#f4ecd8]">{lesson.mains_prompt.question}</p>
                  <textarea
                    rows={4}
                    value={mainsDraft}
                    onChange={(e) => setMainsDraft(e.target.value)}
                    aria-label="Your answer"
                    placeholder="Physical cause, then history, then the law, then who pays…"
                    className="w-full rounded-[7px] bg-[#050b1a] border border-[rgba(224,208,171,0.2)] p-2.5 font-serif text-[15px] text-[#f4ecd8] focus:outline-none focus:border-[#5fc4d4]"
                  />
                  <button
                    type="button"
                    data-testid="mains-reveal-rubric-btn"
                    onClick={() => {
                      setMainsRevealed(true);
                      onRecordProgress({ sceneId: scene.id, mainsLessonId: lesson.id });
                    }}
                    className={`h-8 px-3 rounded-[7px] bg-[#e0d0ab] text-[#050b1a] font-sans text-[13px] font-semibold cursor-pointer ${focusRing}`}
                  >
                    Show the marking points
                  </button>
                  {mainsRevealed && (
                    <ul className="space-y-1.5 pt-2 border-t border-[rgba(224,208,171,0.14)]">
                      {lesson.mains_prompt.key_points.map((pt) => (
                        <li key={pt} className="font-sans text-[13px] leading-snug text-[#d1fae5] flex gap-2">
                          <span className="text-[#34d399]" aria-hidden="true">✓</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {isLast && ALL_MASTERCLASSES[lesson.id] && (
                <MasterclassBox spec={ALL_MASTERCLASSES[lesson.id]} unlocked={mainsRevealed} />
              )}

              {isLast && <FollowOns family={lesson.family} onFlyTo={onFlyTo} />}

              <div className="pt-1 flex items-center justify-between">
                <button
                  type="button"
                  disabled={sceneIndex === 0}
                  onClick={() => handleSceneChange(sceneIndex - 1)}
                  className={`h-9 px-3 rounded-[7px] border border-[rgba(224,208,171,0.22)] font-sans text-[13px] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer ${focusRing}`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  Back
                </button>
                <span className="font-sans text-[12px] text-[#8fa0b8] tabular-nums">
                  {sceneIndex + 1} of {lesson.scenes.length}
                </span>
                <button
                  type="button"
                  disabled={isLast}
                  data-testid="lesson-next-scene"
                  onClick={() => {
                    onRecordProgress({ sceneId: scene.id });
                    handleSceneChange(sceneIndex + 1);
                  }}
                  className={`h-9 px-3.5 rounded-[7px] bg-[#e0d0ab] text-[#050b1a] font-sans text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer ${focusRing}`}
                >
                  Next
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </section>

            {/* Sources stay one click away, not in the way */}
            <details data-testid="lesson-sources" className="group rounded-[8px] border border-[rgba(224,208,171,0.14)] px-3 py-2">
              <summary className={`cursor-pointer list-none font-sans text-[13px] text-[#b5c1d1] hover:text-[#f4ecd8] ${focusRing}`}>
                Sources for this lesson ({lessonSources.length})
              </summary>
              <ul className="mt-2 space-y-2">
                {lessonSources.map((src) => (
                  <li key={src.id} className="font-sans text-[12.5px] leading-snug text-[#b5c1d1]">
                    {src.url ? (
                      <a href={src.url} target="_blank" rel="noreferrer" className="text-[#dfe6ef] hover:text-[#7fd6e4] inline-flex gap-1">
                        <span>{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-[#dfe6ef]">{src.title}</span>
                    )}
                    <span className="block text-[#8fa0b8]">{src.publisher}</span>
                    {isShallowCitation(src.url) && <span className="block text-[12px] text-[#fbbf24]/90">{src.url ? SHALLOW_CITATION_NOTE : 'No link: a printed source.'}</span>}
                  </li>
                ))}
              </ul>
            </details>
          </>
        )}

        {tab === 'break' && (
          <section data-testid="break-earth-panel" className="space-y-3">
            <p className="font-sans text-[14px] leading-snug text-[#dfe6ef]">
              Switch a link off and follow what depends on it. A <em>necessary</em> link makes the next thing fail; a{' '}
              <em>contributing</em> one only weakens it.
            </p>
            <p className="flex items-start gap-2 font-sans text-[12px] leading-snug text-[#fecaca]/90">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#f87171]" aria-hidden="true" />
              {counterfactual.disclaimer}
            </p>

            <div className="flex items-center justify-between">
              <span className="font-sans text-[12px] text-[#8fa0b8]">Tap to switch off or restore</span>
              {brokenNodeIds.length > 0 && (
                <button type="button" onClick={onResetBreaks} className={`font-sans text-[13px] text-[#7fd6e4] hover:underline cursor-pointer ${focusRing}`}>
                  Restore all
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              {lesson.nodes.map((node) => {
                const isRemoved = brokenNodeIds.includes(node.id);
                const isFailed = counterfactual.failedNodeIds.includes(node.id);
                const isWeakened = counterfactual.weakenedNodeIds.includes(node.id);
                const disc = DISCIPLINE_COLOR[node.discipline];
                const state = isRemoved ? 'Off' : isFailed ? 'Fails' : isWeakened ? 'Weakens' : null;
                return (
                  <button
                    key={node.id}
                    type="button"
                    aria-pressed={isRemoved}
                    data-testid={`break-node-${node.id}`}
                    onClick={() => onToggleBreakNode(node.id)}
                    className={`w-full text-left rounded-[8px] px-3 py-2 border motion-safe:transition-colors cursor-pointer ${focusRing} ${
                      isRemoved
                        ? 'bg-[#ef4444]/15 border-[#ef4444]/60'
                        : isFailed
                        ? 'bg-[#f87171]/10 border-[#f87171]/40'
                        : isWeakened
                        ? 'bg-[#fbbf24]/10 border-[#fbbf24]/35'
                        : 'bg-[#050b1a]/70 border-[rgba(224,208,171,0.12)] hover:border-[rgba(224,208,171,0.35)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-sans text-[13px] font-medium text-[#f4ecd8]">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${disc.dot}`} title={disc.label} aria-hidden="true" />
                        {node.label}
                      </span>
                      {state && (
                        <span
                          className={`shrink-0 font-sans text-[12px] font-semibold ${
                            isRemoved ? 'text-[#fca5a5]' : isFailed ? 'text-[#fca5a5]' : 'text-[#fde68a]'
                          }`}
                        >
                          {state}
                        </span>
                      )}
                    </div>
                    {(isRemoved || isFailed || isWeakened) && (
                      <p className="mt-1 pl-4 font-sans text-[12.5px] text-[#94a3b8] leading-snug">{node.summary}</p>
                    )}
                  </button>
                );
              })}
            </div>

            {counterfactual.disruptedEdges.length > 0 && (
              <div className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.18)] p-3 space-y-2">
                <p className="font-sans text-[13px] font-semibold text-[#e0d0ab]">{counterfactual.summary}</p>
                {counterfactual.disruptedEdges.map((de) => {
                  const fullEdge = lesson.edges.find((e) => e.id === de.edgeId);
                  const ev = fullEdge?.evidence[0];
                  const src = ev ? SOURCES[ev.source_id] : undefined;
                  return (
                    <div key={de.edgeId} className="font-sans text-[12.5px] leading-snug text-[#cbd5e1] border-t border-white/5 pt-1.5">
                      <span className={de.effect === 'failed' ? 'text-[#fca5a5] font-semibold' : 'text-[#fde68a]'}>
                        {de.effect === 'failed' ? 'Fails' : 'Weakens'}
                      </span>{' '}
                      {nodeLabel.get(de.target) ?? de.target}
                      <span className="text-[#8fa0b8]"> · {de.strength} link</span>
                      {src && (
                        <span className="block text-[12px] text-[#8fa0b8]">
                          Source:{' '}
                          {src.url ? (
                            <a href={src.url} target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-[#7fd6e4]">
                              {src.title}
                            </a>
                          ) : (
                            src.title
                          )}
                          {ev?.span ? ` (${ev.span})` : ''}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* A real scientific disagreement, shown as such rather than as a switch */}
            {lesson.id === 'lesson_farakka' && (
              <details data-testid="contested-mechanism-note" className="rounded-[8px] border border-[rgba(224,208,171,0.18)] px-3 py-2">
                <summary className={`cursor-pointer list-none font-sans text-[13px] text-[#e0d0ab] ${focusRing}`}>
                  Contested: why do the Himalaya matter to the monsoon?
                </summary>
                <div className="mt-2 space-y-2 font-sans text-[13px] leading-snug text-[#b5c1d1]">
                  <p>
                    <span className="text-[#dfe6ef] font-semibold">Textbook view.</span> {CHINA_INDIA_MONSOON_NOTE.classicSummary}
                  </p>
                  <p>
                    <span className="text-[#dfe6ef] font-semibold">Boos and Kuang (Nature, 2010).</span> {CHINA_INDIA_MONSOON_NOTE.boosKuangSummary}
                  </p>
                </div>
              </details>
            )}
          </section>
        )}

        {(onNavigateArena || onNavigateLibrary || onNavigateObservatory) && (
          <nav
            aria-label="Next steps"
            className="mt-4 pt-3 border-t border-[rgba(224,208,171,0.16)] space-y-2"
          >
            <p className="font-sans text-[12px] font-semibold text-[#e0d0ab]">Continue studying</p>
            <div className="flex flex-wrap gap-2">
              {onNavigateArena && (
                <a
                  href="/arena"
                  onClick={(e) => {
                    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    onNavigateArena();
                  }}
                  className={`inline-flex items-center gap-1 rounded-[8px] border border-[rgba(224,208,171,0.28)] bg-[#050b1a] px-2.5 py-1.5 font-sans text-[12px] font-medium text-[#f4ecd8] hover:border-[#e0d0ab] hover:text-[#e0d0ab] ${focusRing}`}
                >
                  Practice in Test Arena <ArrowRight className="w-3.5 h-3.5" />
                </a>
              )}
              {onNavigateLibrary && (
                <a
                  href="/library"
                  onClick={(e) => {
                    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    onNavigateLibrary();
                  }}
                  className={`inline-flex items-center gap-1 rounded-[8px] border border-[rgba(224,208,171,0.18)] bg-[#050b1a]/70 px-2.5 py-1.5 font-sans text-[12px] text-[#cbd5e1] hover:border-[#e0d0ab]/60 hover:text-[#f4ecd8] ${focusRing}`}
                >
                  Study Library notes <ArrowRight className="w-3.5 h-3.5" />
                </a>
              )}
              {onNavigateObservatory && (
                <a
                  href="/observatory"
                  onClick={(e) => {
                    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    onNavigateObservatory();
                  }}
                  className={`inline-flex items-center gap-1 rounded-[8px] border border-[rgba(224,208,171,0.18)] bg-[#050b1a]/70 px-2.5 py-1.5 font-sans text-[12px] text-[#cbd5e1] hover:border-[#e0d0ab]/60 hover:text-[#f4ecd8] ${focusRing}`}
                >
                  PYQ Observatory <ArrowRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </nav>
        )}
      </div>
    </aside>
  );
}
