import React, { useCallback, useEffect, useState } from 'react';
import { CircleAlert, Info, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { EmptyState } from './shared';
import { Badge, Button, Dialog, Notice, PageHeader, Skeleton } from './ui';

interface LeaderboardEntry {
  id: string;
  name: string | null;
  contender_points: number;
  trophy_count: number;
  is_public: boolean;
  user_id: string;
}

interface LeaderboardProps {
  onAnalystClick: (userId: string) => void;
  onTakeTest?: () => void;
  currentUserId?: string;
}

const DRILL_RULES: Array<[string, string]> = [
  ['+3', 'for every right answer'],
  ['−1', 'for every wrong answer. Blanks cost nothing.'],
  ['+15', 'when you get 80% or more right'],
];

const PAPER_RULES: Array<[string, string]> = [
  ['Full', 'Your net marks, and 25 more at 88 marks or better'],
  ['Half', '60% of your net marks, and 15 more when you get 80% right'],
  ['Section', '40% of your net marks, and 10 more when you get 85% right'],
];

function RuleList({ rules }: { rules: Array<[string, string]> }) {
  return (
    <dl className="mt-2 divide-y divide-line border-y border-line">
      {rules.map(([points, rule]) => (
        <div key={points} className="flex items-baseline gap-4 py-2.5 text-sm">
          <dt className="w-14 shrink-0 font-semibold tabular-nums text-gold">{points}</dt>
          <dd className="text-ink-2">{rule}</dd>
        </div>
      ))}
    </dl>
  );
}

const nameOf = (entry: LeaderboardEntry) => entry.name || 'Unnamed candidate';

function Trophies({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex items-center gap-1 text-ui tabular-nums text-gold">
      <Trophy className="size-3.5" />
      {count}
      <span className="sr-only">{count === 1 ? 'week won' : 'weeks won'}</span>
    </span>
  );
}

export default function Leaderboard({ onAnalystClick, onTakeTest, currentUserId }: LeaderboardProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    setEntries(null);
    const { data, error } = await supabase.from('public_leaderboard').select('*');
    if (error) {
      console.error('[Leaderboard] Fetch error:', error);
      setFailed(true);
    } else {
      setEntries((data as LeaderboardEntry[]) || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const mine = entries?.findIndex((entry) => !!currentUserId && entry.user_id === currentUserId) ?? -1;
  const leader = entries?.[0]?.contender_points || 1;

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        title="Leaderboard"
        description="Points from ranked tests this week. It starts again every Sunday at 2 pm, and the leader keeps a trophy."
        meta={mine >= 0 ? <>You are <strong className="font-semibold text-ink">number {mine + 1}</strong> of {entries!.length} with {entries![mine].contender_points} points.</> : undefined}
        actions={<Button icon={Info} onClick={() => setShowRules(true)}>How points work</Button>}
      />

      {failed ? (
        <Notice tone="bad" icon={CircleAlert} role="alert">
          The leaderboard didn't load. <button type="button" onClick={load} className="text-cyan hover:underline cursor-pointer">Try again</button>
        </Notice>
      ) : entries === null ? (
        <div className="space-y-2" role="status">
          <span className="sr-only">Loading the leaderboard</span>
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-14" />)}
        </div>
      ) : entries.length === 0 ? (
        <EmptyState icon={Trophy} title="No one has scored this week" description="Finish a timed drill or a paper in the exam hall to take the first place." actionText={onTakeTest && 'Go to the Test Arena'} onAction={onTakeTest} />
      ) : (
        <ol className="overflow-hidden rounded-lg border border-line bg-panel">
          {entries.map((entry, index) => {
            const isMe = index === mine;
            const top = index < 3;
            return (
              <li key={entry.id} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  onClick={() => onAnalystClick(entry.user_id)}
                  aria-current={isMe ? 'true' : undefined}
                  className={`flex w-full items-center gap-4 px-4 text-left transition-colors duration-150 cursor-pointer focus-visible:-outline-offset-2 md:gap-6 md:px-6 ${top ? 'py-4' : 'py-3'} ${isMe ? 'bg-gold/10' : 'hover:bg-raised/40'}`}
                >
                  <span className={`w-7 shrink-0 tabular-nums ${top ? 'font-serif text-2xl font-medium text-gold' : 'text-sm text-ink-3'}`}>{index + 1}</span>
                  <span className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className={`truncate font-medium text-ink ${top ? 'text-base' : 'text-sm'}`}>{nameOf(entry)}</span>
                    {isMe && <Badge tone="gold">You</Badge>}
                    <Trophies count={entry.trophy_count} />
                  </span>
                  <span className="hidden h-1 w-32 shrink-0 overflow-hidden rounded-full bg-raised sm:block" aria-hidden="true">
                    <span className="block h-full rounded-full bg-gold/60" style={{ width: `${Math.max(2, (entry.contender_points / leader) * 100)}%` }} />
                  </span>
                  <span className="w-20 shrink-0 text-right text-sm tabular-nums text-ink-3">
                    <span className={`font-semibold text-ink ${top ? 'text-lg' : 'text-base'}`}>{entry.contender_points}</span> pts
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      <Dialog isOpen={showRules} onClose={() => setShowRules(false)} title="How points work" description="Timed drills and papers in the exam hall earn points. Practice doesn't.">
        <h3 className="text-sm font-semibold text-ink">Timed drills</h3>
        <RuleList rules={DRILL_RULES} />
        <h3 className="mt-6 text-sm font-semibold text-ink">Exam hall</h3>
        <RuleList rules={PAPER_RULES} />
        <p className="mt-5 text-sm leading-relaxed text-ink-2">
          Our servers do the marking. The board clears every Sunday at 2 pm Indian time, and whoever is on top keeps a trophy for good.
        </p>
      </Dialog>
    </div>
  );
}
