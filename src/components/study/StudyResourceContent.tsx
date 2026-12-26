import type { ReactNode } from 'react';
import type { MainsBlueprint } from '../../data/subject-pillars-data';
import type { StudyResource } from '../../lib/study-library';
import ConceptExplorer from './ConceptExplorer';
import ReferenceExplorer from './ReferenceExplorer';

const lead = 'max-w-[62ch] font-serif text-lg leading-relaxed text-ink';

function List({ items }: { items: string[] }) {
  return <ul className="mt-2 max-w-[65ch] list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-2 marker:text-ink-3">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-6"><h3 className="text-base font-semibold text-ink">{title}</h3>{children}</section>;
}

function AnswerOutline({ outline }: { outline: MainsBlueprint }) {
  const { introduction, bodyArguments, balancedConclusion, statutoryAnchors } = outline.structure;
  const text = 'mt-2 max-w-[65ch] text-sm leading-relaxed text-ink-2';
  return (
    <>
      <p className="text-sm text-ink-2">For {outline.marks} marks. One way to build the answer, not an official marking scheme.</p>
      <Part title="Opening"><p className={text}>{introduction}</p></Part>
      {bodyArguments.map((argument) => <Part key={argument.heading} title={argument.heading}><List items={argument.points} /></Part>)}
      <Part title="Conclusion"><p className={text}>{balancedConclusion}</p></Part>
      {statutoryAnchors.length > 0 && <Part title="Worth citing"><List items={statutoryAnchors} /></Part>}
    </>
  );
}

export default function StudyResourceContent({ resource }: { resource: StudyResource }) {
  switch (resource.kind) {
    case 'note':
      return (
        <>
          <p className={lead}>{resource.content.coreTheory}</p>
          {resource.content.criticalProvisions.length > 0 && <Part title="Key details"><List items={resource.content.criticalProvisions} /></Part>}
          {resource.content.examinerPerspective && <Part title="What gets tested"><p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-ink-2">{resource.content.examinerPerspective}</p></Part>}
        </>
      );
    case 'exam-note':
      return <p className={lead}>{resource.content.examinerTrap}</p>;
    case 'map':
      return <ConceptExplorer map={resource.content} />;
    case 'reference':
      return (
        <ReferenceExplorer
          matrix={{
            ...resource.content,
            title: resource.title,
            headers: resource.content.headers.map((header) => header.replace('Ecological / High-Yield Significance', 'Ecological significance')),
          }}
        />
      );
    case 'answer':
      return <AnswerOutline outline={resource.content} />;
  }
}
