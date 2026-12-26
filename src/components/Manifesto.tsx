import { X } from 'lucide-react';
import SupportTark from './SupportTark';
import { SUPPORT_OPEN } from '../lib/support';
import { IconButton, PageHeader } from './ui';

export default function Manifesto({ onClose }: { onClose: () => void }) {
  const text = 'mt-3 text-base leading-relaxed text-ink-2 md:text-lg md:leading-relaxed';

  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-6 md:pt-10">
      <div className="flex justify-end"><IconButton label="Close" icon={X} onClick={onClose} /></div>
      <PageHeader title="Why Tark" className="mt-2" />

      <article className="space-y-10">
        <section>
          <h2 className="font-serif text-2xl font-medium leading-snug text-gold md:text-3xl">“I lost Prelims by 1.32 marks because I read the PIB release on Green Hydrogen, and still fell for the ministry swap.”</h2>
          <p className={text}>Like every serious repeater, I spent two hours each morning highlighting 120-page monthly compilations. I knew the SIGHT programme inside out. I knew the outlays.</p>
          <p className={text}>Then, in the hall, two 50:50 guesses went the wrong way. The examiner had swapped the Ministry of New and Renewable Energy for the Ministry of Petroleum and Natural Gas, and slipped in an absolute mandate. Two wrong bubbles on an OMR sheet, and another year was gone.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium leading-snug text-ink">Reading the news and spotting a trap are different skills</h2>
          <p className={text}>A 100-page booklet feels like progress. So we went through 25 years of Prelims papers, from 2000 to 2025, to see what the exam rewards.</p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-relaxed text-ink-2 marker:text-gold md:text-lg">
            <li><strong className="font-semibold text-ink">70%</strong> of what the magazines print never maps to a testable part of the syllabus.</li>
            <li><strong className="font-semibold text-ink">78.4%</strong> of statements built on “only”, “all”, “never” or “solely” are traps.</li>
            <li><strong className="font-semibold text-ink">64%</strong> of lost marks come from swapped ministries and unchecked thresholds.</li>
          </ul>
          <p className={text}>Marks are rarely lost because you didn’t read enough. They are lost because nobody trained you against the trap.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium leading-snug text-ink">So Tark trains you against it</h2>
          <p className={text}>Read briefs from official sources, then move straight into the live Test Arena for timed current affairs and topic drills marked +2 and −0.66 as in the exam. Get a question wrong, and you see why the trap worked while your scores are tracked over time.</p>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-medium leading-snug text-ink">No ads, and free for everyone</h2>
          <p className={text}>We don’t sell your attention or your data. Everything on Tark is open to anyone preparing for the exam, whether or not they can pay.{SUPPORT_OPEN && ' If it helps you, you can help keep it running with any amount you like.'}</p>
        </section>
      </article>

      {SUPPORT_OPEN && <SupportTark className="mt-10" />}
    </div>
  );
}
