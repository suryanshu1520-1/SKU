import React, { useState, useEffect } from 'react';
import { ArrowRight, CircleAlert, Lock, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { calculateExamCountdown } from '../lib/candidatePreferences';
import { getOptionalSubject } from '../data/optional-subjects';
import type { TargetYear } from '../types';
import { AccuracyBar } from './shared';
import { Badge, Button, Dialog, Notice, Skeleton } from './ui';
import { examApi } from './exam/lib/examApi';
import { getLocalScorecards, type StoredScorecardSummary } from './exam/lib/scorecardStorage';
import { PAPER_SHORT_TITLES } from './exam/types';

export interface CandidateDossierModalProps {
  analystId: string;
  currentUserId?: string;
  onClose: () => void;
  onNavigateProfile?: () => void;
  onViewScorecard?: (attemptId: string) => void;
}

interface DossierData {
  userId: string;
  status: 'public' | 'private' | 'not_found';
  name: string;
  isPublic: boolean;
  membershipTier: 'free' | 'pro' | 'premium';
  contenderPoints: number;
  trophyCount: number;
  totalAssessments: number;
  averageAccuracy: number;
  joinedDate?: string;
  targetYear?: string;
  optionalSubjectId?: string;
  dailyMcqTarget?: number;
  dailyReadingMins?: number;
}

interface SubjectResult {
  name: string;
  correct: number;
  total: number;
  accuracy: number;
}

function Figure({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-panel px-4 py-3.5">
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold leading-none tabular-nums text-ink">{value}</dd>
    </div>
  );
}

/** What other candidates see when they open someone from the leaderboard. Everything on it is a real result. */
export default function CandidateDossierModal({ analystId, currentUserId, onClose, onNavigateProfile, onViewScorecard }: CandidateDossierModalProps) {
  const [dossier, setDossier] = useState<DossierData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [subjects, setSubjects] = useState<SubjectResult[]>([]);
  const [mockAttempts, setMockAttempts] = useState<StoredScorecardSummary[]>([]);
  const [isViewerPublic, setIsViewerPublic] = useState<boolean>(true);
  const [updatingViewerVisibility, setUpdatingViewerVisibility] = useState(false);

  const isOwnProfile = Boolean(currentUserId && analystId && currentUserId === analystId);

  // Main data acquisition
  useEffect(() => {
    let cancelled = false;

    async function loadCandidateDossier() {
      setLoading(true);
      setFailed(false);

      const isValidUuid = (id?: string) =>
        Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));

      if (!isValidUuid(analystId)) {
        if (!cancelled) {
          setDossier({
            userId: analystId,
            status: 'not_found',
            name: 'Candidate not found',
            isPublic: false,
            membershipTier: 'free',
            contenderPoints: 0,
            trophyCount: 0,
            totalAssessments: 0,
            averageAccuracy: 0,
          });
          setLoading(false);
        }
        return;
      }

      try {
        // 1. Check viewer's visibility status if logged in
        if (isValidUuid(currentUserId)) {
          try {
            const { data: viewerProf } = await supabase
              .from('user_profiles')
              .select('is_public')
              .eq('user_id', currentUserId as string)
              .maybeSingle();

            if (!cancelled && viewerProf) {
              setIsViewerPublic(viewerProf.is_public ?? false);
            }
          } catch (err) {
            console.warn('[CandidateDossier] Viewer profile query notice:', err);
          }
        }

        // 2. Query target profile directly from user_profiles (contains rich preferences & metadata)
        let directProfile: any = null;
        try {
          const { data: prof, error: profErr } = await supabase
            .from('user_profiles')
            .select('id, user_id, display_name, membership_tier, contender_points, trophy_count, is_public, preferences, created_at')
            .eq('user_id', analystId)
            .maybeSingle();

          if (!profErr && prof) {
            directProfile = prof;
          }
        } catch (err) {
          console.warn('[CandidateDossier] Direct profile lookup fallback:', err);
        }

        // 3. Query security-definer RPC for aggregated performance telemetry
        let rpcDossier: any = null;
        try {
          const { data: rpcData, error: rpcErr } = await supabase.rpc('get_analyst_dossier', {
            target_user_id: analystId,
          });
          if (!rpcErr && rpcData) {
            rpcDossier = rpcData;
          }
        } catch (err) {
          console.warn('[CandidateDossier] RPC lookup notice:', err);
        }

        if (cancelled) return;

        // Determine public status
        const isTargetPublic = directProfile?.is_public ?? (rpcDossier?.status === 'public');

        if (!isTargetPublic && !isOwnProfile) {
          setDossier({
            userId: analystId,
            status: 'private',
            name: directProfile?.display_name || 'Private candidate',
            isPublic: false,
            membershipTier: directProfile?.membership_tier || 'free',
            contenderPoints: directProfile?.contender_points ?? 0,
            trophyCount: directProfile?.trophy_count ?? 0,
            totalAssessments: 0,
            averageAccuracy: 0,
          });
          setLoading(false);
          return;
        }

        // 4. Synthesize complete candidate profile
        const preferences = directProfile?.preferences || {};
        const totalAssessments = rpcDossier?.total_assessments ?? 0;
        const averageAccuracy = rpcDossier?.average_accuracy ?? 0;
        const contenderPoints = directProfile?.contender_points ?? rpcDossier?.points ?? 0;
        const trophyCount = directProfile?.trophy_count ?? rpcDossier?.trophies ?? 0;

        const candidateRecord: DossierData = {
          userId: analystId,
          status: 'public',
          name: directProfile?.display_name || rpcDossier?.name || 'Unnamed candidate',
          isPublic: true,
          membershipTier: (directProfile?.membership_tier as any) || 'free',
          contenderPoints,
          trophyCount,
          totalAssessments,
          averageAccuracy,
          joinedDate: directProfile?.created_at,
          targetYear: preferences.targetYear,
          optionalSubjectId: preferences.optionalSubject,
          dailyMcqTarget: preferences.dailyMcqTarget,
          dailyReadingMins: preferences.dailyReadingMins,
        };

        setDossier(candidateRecord);

        // Subject results, where the viewer is allowed to read them
        let domainStats: Record<string, { correct: number; total: number }> = {};
        try {
          const { data: rawSessions } = await supabase
            .from('quiz_sessions')
            .select('subject_stats')
            .eq('user_id', analystId);

          if (rawSessions && rawSessions.length > 0) {
            rawSessions.forEach((session) => {
              if (session.subject_stats) {
                Object.entries(session.subject_stats).forEach(([domain, stats]: [string, any]) => {
                  if (!domainStats[domain]) domainStats[domain] = { correct: 0, total: 0 };
                  domainStats[domain].correct += stats.correct || 0;
                  domainStats[domain].total += stats.total || 0;
                });
              }
            });
          }
        } catch (err) {
          console.warn('[CandidateDossier] Session aggregation note:', err);
        }

        if (cancelled) return;
        setSubjects(
          Object.entries(domainStats)
            .filter(([, stats]) => stats.total > 0)
            .map(([name, stats]) => ({ name, ...stats, accuracy: Math.round((stats.correct / stats.total) * 100) }))
            .sort((x, y) => y.total - x.total)
            .slice(0, 8)
        );

        // Papers are private to the person who sat them, so they load only on your own card.
        try {
          const localMocks = getLocalScorecards();
          if (isOwnProfile && currentUserId) {
            try {
              const srv = await examApi.attempts();
              if (!cancelled && srv?.attempts) {
                const serverMapped: StoredScorecardSummary[] = srv.attempts.map((a) => {
                  const title = `GS-1 ${PAPER_SHORT_TITLES[a.paperCode] ?? a.paperCode}`;
                  const accuracy = a.questionCount > 0 ? Math.round((a.correct / a.questionCount) * 100) : 0;
                  return {
                    attemptId: a.attemptId,
                    paperCode: a.paperCode,
                    subject: a.subject,
                    paperTitle: title,
                    submittedAt: a.submittedAt,
                    durationSeconds: 0,
                    questionCount: a.questionCount,
                    correct: a.correct,
                    wrong: a.wrong,
                    blank: a.blank,
                    netHundredths: a.netHundredths,
                    maxHundredths: a.maxHundredths,
                    accuracy,
                    cpEarned: a.cpEarned,
                    cutoffCleared: a.cutoffCleared,
                  };
                });
                const map = new Map<string, StoredScorecardSummary>();
                serverMapped.forEach((m) => map.set(m.attemptId, m));
                localMocks.forEach((m) => {
                  if (!map.has(m.attemptId)) map.set(m.attemptId, m);
                });
                if (!cancelled) setMockAttempts(Array.from(map.values()));
              } else if (!cancelled) {
                setMockAttempts(localMocks);
              }
            } catch {
              if (!cancelled) setMockAttempts(localMocks);
            }
          }
        } catch (err) {
          console.warn('[CandidateDossier] Mock attempts fetch note:', err);
        }
      } catch (err) {
        console.error('[CandidateDossier] Unexpected fetch fault:', err);
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadCandidateDossier();

    return () => {
      cancelled = true;
    };
  }, [analystId, currentUserId, isOwnProfile]);

  const handleMakeViewerPublic = async () => {
    if (!currentUserId || updatingViewerVisibility) return;
    setUpdatingViewerVisibility(true);
    try {
      const { error } = await supabase
        .from('user_profiles')
        .update({ is_public: true })
        .eq('user_id', currentUserId);

      if (!error) {
        setIsViewerPublic(true);
      }
    } catch (err) {
      console.warn('Failed to update public status:', err);
    } finally {
      setUpdatingViewerVisibility(false);
    }
  };

  const isPublic = !loading && !failed && dossier?.status === 'public';
  const plan = dossier
    ? [
        dossier.targetYear && `Preparing for ${calculateExamCountdown(dossier.targetYear as TargetYear).label}`,
        dossier.optionalSubjectId && `optional in ${getOptionalSubject(dossier.optionalSubjectId).name}`,
      ].filter(Boolean).join(', ')
    : '';

  return (
    <Dialog
      isOpen
      onClose={onClose}
      size="md"
      title={
        <span className="flex flex-wrap items-center gap-2.5">
          {loading ? 'Loading' : failed ? 'This card did not load' : dossier?.name}
          {isPublic && isOwnProfile && <Badge tone="gold">You</Badge>}
          {isPublic && (dossier?.membershipTier === 'premium' || dossier?.membershipTier === 'pro') && <Badge>Founders Seat</Badge>}
        </span>
      }
      description={isPublic ? plan : undefined}
      footer={
        isOwnProfile && onNavigateProfile ? (
          <Button
            iconRight={ArrowRight}
            onClick={() => {
              onClose();
              onNavigateProfile();
            }}
          >
            Open your profile
          </Button>
        ) : undefined
      }
    >
      {loading ? (
        <div className="space-y-3 pb-4" role="status">
          <span className="sr-only">Loading this candidate</span>
          <Skeleton className="h-20" />
          <Skeleton className="h-32" />
        </div>
      ) : failed ? (
        <Notice tone="bad" icon={CircleAlert} role="alert">Something went wrong on our side. Close this and try again in a moment.</Notice>
      ) : dossier?.status === 'private' ? (
        <Notice icon={Lock}>This candidate keeps their results private.</Notice>
      ) : dossier?.status === 'not_found' ? (
        <Notice icon={CircleAlert}>We could not find a candidate here. They may have closed their account.</Notice>
      ) : dossier ? (
        <div className="space-y-7 pb-3">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-4">
            <Figure label="Points this week" value={dossier.contenderPoints} />
            <Figure label="Weeks won" value={<span className="inline-flex items-center gap-1.5">{dossier.trophyCount}{dossier.trophyCount > 0 && <Trophy className="size-4 text-gold" />}</span>} />
            <Figure label="Timed drills" value={dossier.totalAssessments} />
            <Figure label="Average accuracy" value={dossier.averageAccuracy > 0 ? `${Math.round(dossier.averageAccuracy)}%` : '–'} />
          </dl>

          {subjects.length > 0 && (
            <section>
              <h3 className="mb-3 text-sm font-semibold text-ink">Accuracy by subject</h3>
              <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {subjects.map((subject) => (
                  <AccuracyBar key={subject.name} label={subject.name} accuracy={subject.accuracy} correctCount={subject.correct} totalCount={subject.total} />
                ))}
              </div>
            </section>
          )}

          {isOwnProfile && mockAttempts.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-ink">Your papers</h3>
              <p className="mt-0.5 text-ui text-ink-3">Only you can see these.</p>
              <ul className="mt-2 divide-y divide-line border-y border-line">
                {mockAttempts.map((item) => (
                  <li key={item.attemptId} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{item.paperTitle}</span>
                      <span className="text-xs text-ink-3">
                        {new Date(item.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, {item.correct} right, {item.wrong} wrong
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-ink-3">
                      <span className="font-semibold text-ink">{(item.netHundredths / 100).toFixed(2)}</span> / {(item.maxHundredths / 100).toFixed(0)}
                    </span>
                    {onViewScorecard && (
                      <Button
                        size="sm"
                        variant="quiet"
                        onClick={() => {
                          onClose();
                          onViewScorecard(item.attemptId);
                        }}
                      >
                        Open
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(dossier.dailyMcqTarget || dossier.dailyReadingMins) && (
            <p className="text-sm text-ink-2">
              Daily plan: {[dossier.dailyMcqTarget && `${dossier.dailyMcqTarget} questions`, dossier.dailyReadingMins && `${dossier.dailyReadingMins} minutes of reading`].filter(Boolean).join(' and ')}.
            </p>
          )}

          {!isViewerPublic && !isOwnProfile && currentUserId && (
            <div className="flex flex-col gap-3 rounded-md border border-line-strong px-4 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-ink-2">Your own card is private, so other candidates cannot open it.</p>
              <Button size="sm" loading={updatingViewerVisibility} onClick={handleMakeViewerPublic} className="shrink-0">Make mine public</Button>
            </div>
          )}
        </div>
      ) : null}
    </Dialog>
  );
}
