import { useState } from 'react';
import { HIGH_YIELD_TOPICS } from '../../data/observatory';
import { Button, Panel, SectionHeading, fieldClass } from '../ui';

const SUBJECTS = ['All', ...Array.from(new Set(HIGH_YIELD_TOPICS.map((topic) => topic.subject)))];

export default function TopicList({ onPractice }: { onPractice?: (subject: string) => void }) {
  const [subject, setSubject] = useState('All');
  const topics = HIGH_YIELD_TOPICS.filter((topic) => subject === 'All' || topic.subject === subject);
  return (
    <section>
      <SectionHeading
        title="Topics that keep coming back"
        description="The ten asked about most in Prelims since 2000, with the mistake each one invites."
        actions={
          <select aria-label="Subject" value={subject} onChange={(event) => setSubject(event.target.value)} className={`${fieldClass} !w-48`}>
            {SUBJECTS.map((name) => <option key={name} value={name}>{name === 'All' ? 'All subjects' : name}</option>)}
          </select>
        }
      />
      <Panel>
        <ol className="divide-y divide-line">
          {topics.map((topic) => (
            <li key={topic.id} className="grid gap-x-8 gap-y-4 p-5 md:grid-cols-[2.5rem_1fr_auto] md:p-6">
              <span className="hidden font-serif text-2xl tabular-nums leading-tight text-ink-3 md:block">{topic.rank}</span>
              <div className="min-w-0">
                <h3 className="text-base font-semibold leading-snug text-ink">{topic.topic}</h3>
                <p className="mt-0.5 text-ui tabular-nums text-ink-3">{topic.subject}, {topic.syllabusPaper}. Asked {topic.appearances} times, last in {topic.lastTested}.</p>
                <p className="mt-3 max-w-[68ch] text-sm leading-relaxed text-ink-2"><strong className="font-semibold text-ink">Watch for:</strong> {topic.commonTrap}</p>
                <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-ink-2"><strong className="font-semibold text-ink">Revise:</strong> {topic.keyConcepts.join('; ')}.</p>
              </div>
              {onPractice && <Button size="sm" className="justify-self-start md:justify-self-end" onClick={() => onPractice(topic.arenaCategory)}>Practise</Button>}
            </li>
          ))}
        </ol>
      </Panel>
    </section>
  );
}
