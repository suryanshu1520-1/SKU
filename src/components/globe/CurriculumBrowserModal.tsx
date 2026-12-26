import { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRY_DOSSIER_REGISTRY, FEATURE_REGISTRY, HISTORICAL_ANCHOR_REGISTRY } from '../../data/earth-systems';
import { LESSON_BY_ID } from '../../data/earth-systems/lessons';
import { describeFeatureKind, LENSES, lensForLayer, nodeName, type LensKey } from './globeLenses';
import { ideasFor, LESSON_TOPIC } from './globeTopics';
import { FoldRow, OpenRow, PanelShell, SectionHead } from './globeUi';

interface CurriculumBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNode: (nodeId: string) => void;
  onSelectCountry: (iso3: string) => void;
  onOpenLesson: (id: string) => void;
  /** A phenomenon or an explainer. */
  onOpenIdea: (id: string) => void;
  phenomena: readonly { id: string; name: string }[];
}

interface Entry {
  id: string;
  label: string;
  note?: string;
  open: (id: string) => void;
}

const regionId = (lens: LensKey) => `globe-topic-list-${lens}`;

/** Everything on the globe as a plain list under the seven topics, for a device that cannot draw it. */
export default function CurriculumBrowserModal({ isOpen, onClose, onSelectNode, onSelectCountry, onOpenLesson, onOpenIdea, phenomena }: CurriculumBrowserModalProps) {
  const [topic, setTopic] = useState<LensKey | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector('button')?.focus();
    return () => opener?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const stops = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])');
      if (!stops?.length) return;
      const [first, last] = [stops[0], stops[stops.length - 1]];
      if (document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // A longer topic closing above can carry the one just opened out of sight
  useEffect(() => {
    if (topic) document.getElementById(regionId(topic))?.previousElementSibling?.scrollIntoView({ block: 'nearest' });
  }, [topic]);

  const groups = useMemo((): { heading: string; entries: Entry[] }[] => {
    if (!topic) return [];
    const lessons = Object.keys(LESSON_TOPIC).filter((id) => LESSON_TOPIC[id] === topic && LESSON_BY_ID[id]);
    const features = Object.values(FEATURE_REGISTRY).filter((f) => lensForLayer(f.layer) === topic);
    const anchors = topic === lensForLayer('historical_chokepoints') ? Object.values(HISTORICAL_ANCHOR_REGISTRY) : [];
    const countries = topic === 'people' ? Object.values(COUNTRY_DOSSIER_REGISTRY) : [];
    return [
      { heading: 'Read a story', entries: lessons.map((id) => ({ id, label: LESSON_BY_ID[id].title, open: onOpenLesson })) },
      ...ideasFor(topic, phenomena).map((g) => ({ heading: g.heading, entries: g.ideas.map((i) => ({ id: i.id, label: i.title, open: onOpenIdea })) })),
      {
        heading: 'Places and features',
        entries: [
          ...features.map((f) => ({ id: f.id, label: nodeName(f.id), note: describeFeatureKind(f), open: onSelectNode })),
          ...anchors.map((a) => ({ id: a.id, label: nodeName(a.id), open: onSelectNode })),
        ],
      },
      { heading: 'Countries', entries: countries.map((c) => ({ id: c.iso3, label: c.name, open: onSelectCountry })) },
    ].filter((g) => g.entries.length);
  }, [topic, phenomena, onOpenLesson, onOpenIdea, onSelectNode, onSelectCountry]);

  if (!isOpen) return null;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 bg-[rgba(5,11,26,0.86)] flex items-stretch md:items-center justify-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="globe-curriculum-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[820px] md:h-[88vh]">
        <PanelShell title={<span id="globe-curriculum-title">Everything, by topic</span>} sub="Open a topic, then pick something to read." onClose={onClose} closeLabel="Close topics">
          {LENSES.map((l) => (
            <FoldRow
              key={l.key}
              id={regionId(l.key)}
              testId={`topic-list-${l.key}`}
              label={l.label}
              note={l.question}
              open={topic === l.key}
              onToggle={() => setTopic(topic === l.key ? null : l.key)}
            >
              {groups.map((g) => (
                <div key={g.heading}>
                  <SectionHead>{g.heading}</SectionHead>
                  <div className="grid md:grid-cols-2 md:gap-x-8">
                    {g.entries.map((e) => (
                      <OpenRow
                        key={e.id}
                        label={e.label}
                        note={e.note}
                        onClick={() => {
                          e.open(e.id);
                          onClose();
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </FoldRow>
          ))}
        </PanelShell>
      </div>
    </div>
  );
}
