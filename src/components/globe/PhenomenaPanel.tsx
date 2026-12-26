import { SOURCES } from '../../data/earth-systems/sources';
import { LESSON_BY_ID } from '../../data/earth-systems/lessons';
import { PHENOMENA_BY_ID, type PhenomenonRecord } from '../../data/earth-systems/phenomenaCatalogue';
import { LinkedText } from './conceptLinks';
import { focusRing, mainButton, OpenRow, PanelShell, SectionHead } from './globeUi';
import { showMeKind } from './phenomenonTools';
import { isShallowCitation, SHALLOW_CITATION_NOTE } from './sourceDepth';

interface PhenomenaPanelProps {
  id: string;
  onShowMe: (p: PhenomenonRecord) => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenConcept: (id: string) => void;
  onClose: () => void;
}

/**
 * One named phenomenon: what it is, a "Show me" that sets the globe up for it, where and when it
 * happens, why India cares, and the sources.
 */
export default function PhenomenaPanel({ id, onShowMe, onOpenLesson, onOpenConcept, onClose }: PhenomenaPanelProps) {
  const p = PHENOMENA_BY_ID[id];
  if (!p) return null;
  const isTool = showMeKind(p) === 'tool';
  const lessons = p.linked_lesson_ids.map((l) => LESSON_BY_ID[l]).filter(Boolean);
  const sources = p.source_ids.map((s) => SOURCES[s]).filter(Boolean);
  // Only exam mentions from a named compilation are shown, and always as unverified
  const examRefs = p.pyq_refs.filter((r) => r.verification_status === 'official_verified' || r.verification_status === 'coaching_compiled_unverified');

  return (
    // Keyed so the next phenomenon starts from its top
    <PanelShell key={p.id} testId="phenomena-panel" title={p.name} onClose={onClose} closeTestId="phenomena-close">
      <div data-testid="phenomenon-card">
        <p className="font-serif text-[17px] leading-relaxed text-[#dfe6ef]">
          <LinkedText text={p.definition} onOpen={onOpenConcept} />
        </p>
        <button type="button" data-testid="phenomenon-show-me" onClick={() => onShowMe(p)} className={`mt-4 w-full ${mainButton}`}>
          {p.tool === 'sail_it_yourself' ? 'Show me: sail it yourself' : isTool ? 'Show me' : 'Show me where'}
        </button>
        {!isTool && (
          <p className="mt-2 font-sans text-[13px] leading-snug text-[#a3b1c4]">This takes you to the place and season. Its moving picture is not built yet.</p>
        )}

        <dl className="mt-5 grid grid-cols-[56px_1fr] gap-x-2 gap-y-2 font-sans text-[14px] leading-snug">
          <dt className="text-[#a3b1c4]">Where</dt>
          <dd className="text-[#dfe6ef]">{p.where}</dd>
          <dt className="text-[#a3b1c4]">When</dt>
          <dd className="text-[#dfe6ef]">{p.when}</dd>
        </dl>

        <SectionHead>Why India cares</SectionHead>
        <p className="mt-1 font-serif text-[16px] leading-relaxed text-[#f4ecd8]">
          <LinkedText text={p.why_india_cares} onOpen={onOpenConcept} />
        </p>

        {lessons.length > 0 && (
          <>
            <SectionHead>Stories it turns up in</SectionHead>
            {lessons.map((l) => (
              <OpenRow key={l.id} label={l.short_name} onClick={() => onOpenLesson(l.id)} />
            ))}
          </>
        )}

        {examRefs.length > 0 && (
          <div data-testid="phenomenon-exam">
            <SectionHead>In the exam</SectionHead>
            <ul className="mt-1 space-y-1.5">
              {examRefs.map((r) => (
                <li key={`${r.year}-${r.note}`} className="font-sans text-[14px] leading-snug text-[#dfe6ef]">
                  {r.year ? `${r.year}${r.paper ? ` ${r.paper}` : ''}: ` : ''}
                  {r.note}
                  {r.verification_status !== 'official_verified' && (
                    <span className="block text-[13px] text-[#fbbf24]">From a coaching compilation; not yet checked against UPSC’s own paper.</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <SectionHead>Sources</SectionHead>
        {p.source_quality !== 'primary_authoritative' && (
          <p className="mt-1 font-sans text-[13px] leading-snug text-[#fbbf24]">
            {p.source_quality === 'needs_primary_source'
              ? 'This card still needs a primary source. Treat it as a pointer, not a fact to quote.'
              : 'Some of this card rests on a secondary source such as an encyclopedia.'}
          </p>
        )}
        <ul>
          {sources.map((s) => (
            <li key={s.id} className="font-sans text-[13px] leading-snug text-[#a3b1c4]">
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer" className={`min-h-11 inline-flex items-center underline decoration-[rgba(163,177,196,0.4)] underline-offset-2 hover:text-[#f4ecd8] ${focusRing}`}>
                  {s.publisher}
                </a>
              ) : (
                <span className="min-h-11 inline-flex items-center">{s.publisher}</span>
              )}
              {s.url && isShallowCitation(s.url) && <span className="block pb-2 text-[12px] text-[#fbbf24]">{SHALLOW_CITATION_NOTE}</span>}
            </li>
          ))}
        </ul>
      </div>
    </PanelShell>
  );
}
