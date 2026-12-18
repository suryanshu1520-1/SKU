import { useMemo, useState } from 'react';
import { ArrowLeft, ExternalLink, Play, X } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { LESSON_BY_ID } from '../../data/earth-systems/lessons';
import {
  PHENOMENA_BY_ID,
  PHENOMENA_CATALOGUE,
  PHENOMENON_GROUP_LABELS,
  type PhenomenonGroup,
  type PhenomenonRecord,
} from '../../data/earth-systems/phenomenaCatalogue';
import { LinkedText } from './conceptLinks';
import { showMeKind } from './phenomenonTools';
import { isShallowCitation, SHALLOW_CITATION_NOTE } from './sourceDepth';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';


const TOOL_LABEL: Record<string, string> = {
  living_flow: 'Living flow',
  sail_it_yourself: 'Sail it yourself',
  phase_dial: 'Phase dial',
  air_curtain: 'Air curtain',
  event_replay: 'Event replay',
  heat_and_pulse: 'Heat and pulse',
  tipping_board: 'Tipping board',
  orbit_sandbox: 'Orbit sandbox',
};

interface PhenomenaPanelProps {
  initialId?: string | null;
  onShowMe: (p: PhenomenonRecord) => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenConcept?: (id: string) => void;
  onClose: () => void;
}

/**
 * 87 named phenomena, from the volta do mar to the May 2024 solar storm: what each is, where and
 * when it happens, why India cares, the sources, and a "Show me" that sets the globe up for it.
 */
export default function PhenomenaPanel({ initialId, onShowMe, onOpenLesson, onOpenConcept, onClose }: PhenomenaPanelProps) {
  const [openId, setOpenId] = useState<string | null>(initialId ?? null);
  const [group, setGroup] = useState<PhenomenonGroup | 'all'>('all');
  const p = openId ? PHENOMENA_BY_ID[openId] : null;
  const groups = Object.keys(PHENOMENON_GROUP_LABELS) as PhenomenonGroup[];
  const list = useMemo(() => PHENOMENA_CATALOGUE.filter((x) => group === 'all' || x.group === group), [group]);
  // Only exam mentions from a named compilation are shown, and always as unverified
  const examRefs = p ? p.pyq_refs.filter((r) => r.verification_status === 'official_verified' || r.verification_status === 'coaching_compiled_unverified') : [];

  return (
    <section
      data-testid="phenomena-panel"
      aria-label="Phenomena"
      className="pointer-events-auto w-full md:absolute md:left-0 md:top-0 md:w-[380px] md:max-h-[calc(100%-8px)] md:overflow-y-auto custom-scrollbar bg-[#071630]/95 backdrop-blur-sm border border-[rgba(224,208,171,0.18)] rounded-[10px] text-[#f4ecd8] max-md:max-h-[52vh] max-md:overflow-y-auto motion-safe:animate-[tark-fade-in_220ms_ease-out]"
    >
      <header className="flex items-start gap-2 px-4 pt-3.5">
        {p && (
          <button
            type="button"
            onClick={() => setOpenId(null)}
            aria-label="Back to all phenomena"
            className={`w-8 h-8 -ml-1.5 shrink-0 rounded-[7px] text-[#8fa0b8] hover:text-[#f4ecd8] inline-flex items-center justify-center cursor-pointer ${focusRing}`}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#7fd6e4]">
            {p ? PHENOMENON_GROUP_LABELS[p.group] : `Phenomena · ${PHENOMENA_CATALOGUE.length}`}
          </p>
          <h2 className="mt-0.5 font-serif text-[20px] leading-tight">{p ? p.name : 'Named things the planet does'}</h2>
        </div>
        <button
          type="button"
          data-testid="phenomena-close"
          onClick={onClose}
          aria-label="Close phenomena"
          className={`w-8 h-8 -mr-1.5 shrink-0 rounded-[7px] text-[#8fa0b8] hover:text-[#f4ecd8] inline-flex items-center justify-center cursor-pointer ${focusRing}`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </header>

      {!p && (
        <div className="px-4 pt-2 pb-4">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Group">
            {(['all', ...groups] as const).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={group === g}
                onClick={() => setGroup(g)}
                className={`h-8 px-2.5 rounded-[7px] font-sans text-[12px] cursor-pointer ${focusRing} ${
                  group === g ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'bg-[#050b1a] text-[#b5c1d1] hover:text-[#f4ecd8]'
                }`}
              >
                {g === 'all' ? 'All' : PHENOMENON_GROUP_LABELS[g]}
              </button>
            ))}
          </div>
          <ul className="mt-3 space-y-1">
            {list.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  data-testid={`phenomenon-${x.id}`}
                  onClick={() => setOpenId(x.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-[7px] hover:bg-[rgba(224,208,171,0.06)] cursor-pointer ${focusRing}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-serif text-[15px] text-[#f4ecd8]">{x.name}</span>
                    {showMeKind(x) === 'tool' && (
                      <span className="shrink-0 font-sans text-[12px] text-[#eca058]">{TOOL_LABEL[x.tool]}</span>
                    )}
                  </span>
                  <span className="block mt-0.5 font-sans text-[12px] leading-snug text-[#8fa0b8] line-clamp-2">{x.definition}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {p && (
        <div data-testid="phenomenon-card" className="px-4 pt-2 pb-4 space-y-3">
          <p className="font-serif text-[16px] leading-relaxed text-[#dfe6ef]">
            <LinkedText text={p.definition} onOpen={onOpenConcept} />
          </p>
          <dl className="grid grid-cols-[64px_1fr] gap-x-2 gap-y-1.5 font-sans text-[13px] leading-snug">
            <dt className="text-[#8fa0b8]">Where</dt>
            <dd className="text-[#dfe6ef]">{p.where}</dd>
            <dt className="text-[#8fa0b8]">When</dt>
            <dd className="text-[#dfe6ef]">{p.when}</dd>
          </dl>
          <div className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.14)] p-3">
            <p className="font-sans text-[12px] font-semibold text-[#eca058]">Why India cares</p>
            <p className="mt-1 font-serif text-[15px] leading-snug text-[#f4ecd8]">
              <LinkedText text={p.why_india_cares} onOpen={onOpenConcept} />
            </p>
          </div>

          <button
            type="button"
            data-testid="phenomenon-show-me"
            onClick={() => onShowMe(p)}
            className={`w-full h-10 rounded-[7px] bg-[#e0d0ab] text-[#050b1a] font-sans text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${focusRing}`}
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            {showMeKind(p) === 'tool' ? `Show me: ${TOOL_LABEL[p.tool]}` : 'Show me where'}
          </button>
          {showMeKind(p) === 'scene' && (
            <p className="font-sans text-[12px] leading-snug text-[#8fa0b8]">
              This takes you to the place and season. Its moving picture ({TOOL_LABEL[p.tool]}) is not built yet.
            </p>
          )}

          {p.linked_lesson_ids.some((id) => LESSON_BY_ID[id]) && (
            <div>
              <p className="font-sans text-[12px] font-semibold text-[#e0d0ab]">Lessons it turns up in</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {p.linked_lesson_ids
                  .filter((id) => LESSON_BY_ID[id])
                  .map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onOpenLesson(id)}
                      className={`h-8 px-2.5 rounded-[7px] border border-[#5fc4d4]/40 font-sans text-[13px] text-[#7fd6e4] hover:bg-[#0a2148] cursor-pointer ${focusRing}`}
                    >
                      {LESSON_BY_ID[id].short_name}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {examRefs.length > 0 && (
            <div data-testid="phenomenon-exam">
              <p className="font-sans text-[12px] font-semibold text-[#e0d0ab]">In the exam</p>
              <ul className="mt-1 space-y-1">
                {examRefs.map((r) => (
                  <li key={`${r.year}-${r.note}`} className="font-sans text-[13px] leading-snug text-[#dfe6ef]">
                    {r.year ? `${r.year}${r.paper ? ` ${r.paper}` : ''}: ` : ''}
                    {r.note}
                    {r.verification_status !== 'official_verified' && (
                      <span className="block text-[12px] text-[#fbbf24]">From a coaching compilation; not yet checked against UPSC’s own paper.</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {p.source_quality !== 'primary_authoritative' && (
            <p className="font-sans text-[12px] leading-snug text-[#fbbf24]">
              {p.source_quality === 'needs_primary_source'
                ? 'This card still needs a primary source. Treat it as a pointer, not a fact to quote.'
                : 'Some of this card rests on a secondary source such as an encyclopedia.'}
            </p>
          )}

          <ul className="space-y-0.5">
            {p.source_ids
              .map((id) => SOURCES[id])
              .filter(Boolean)
              .map((s) => (
                <li key={s.id} className="font-sans text-[12px] leading-snug text-[#8fa0b8]">
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noreferrer" className={`inline-flex items-start gap-1 hover:text-[#dfe6ef] hover:underline underline-offset-2 ${focusRing}`}>
                      <ExternalLink className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                      {s.publisher}
                    </a>
                  ) : (
                    s.publisher
                  )}
                  {s.url && isShallowCitation(s.url) && <span className="block text-[#fbbf24]/90">{SHALLOW_CITATION_NOTE}</span>}
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  );
}
