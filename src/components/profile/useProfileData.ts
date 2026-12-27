import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchWithAuth } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import { fromAttempt, fromSession, type TestRecord } from '../../lib/progress';
import type { MistakesResponse, QuizSession, SavedInsight } from '../../types';
import type { CurrentAffairsItem } from '../CurrentAffairs';
import { examApi } from '../exam/lib/examApi';

export interface SavedArticle {
  id: string;
  article_id: string;
  created_at: string;
  current_affairs: Partial<CurrentAffairsItem> & {
    id: string;
    headline: string;
    url: string;
    source: string;
    ministry: string;
    created_at: string;
  };
}

interface Account {
  isMember: boolean;
  isPublic: boolean;
}

/** Null while loading, 'failed' when it did not arrive. */
export type Loaded<T> = T | null | 'failed';

export function useProfileData(userId: string | undefined) {
  const [drills, setDrills] = useState<Loaded<TestRecord[]>>(null);
  const [practice, setPractice] = useState<TestRecord[]>([]);
  const [exams, setExams] = useState<TestRecord[]>([]);
  const [notes, setNotes] = useState<Loaded<SavedInsight[]>>(null);
  const [articles, setArticles] = useState<Loaded<SavedArticle[]>>(null);
  const [mistakes, setMistakes] = useState<Loaded<MistakesResponse>>(null);
  const [account, setAccount] = useState<Account | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setDrills(null);
    setMistakes(null);
    const own = (table: string, columns = '*') => supabase.from(table).select(columns).eq('user_id', userId).order('created_at', { ascending: false });
    const sessions = async (table: string, kind: 'drill' | 'practice') => {
      const { data, error } = await own(table);
      if (error) throw error;
      return ((data ?? []) as unknown as QuizSession[]).map((session) => fromSession(session, kind));
    };
    const fetchMistakes = async (): Promise<MistakesResponse> => {
      const res = await fetchWithAuth('/api/mistakes');
      if (!res.ok) throw new Error(`Failed to load mistakes (${res.status})`);
      return (await res.json()) as MistakesResponse;
    };
    // Practice and exam papers add to the picture, but the page still works without them.
    const [practiceRows, examRows, noteRows, articleRows, profile, mistakesResult] = await Promise.allSettled([
      sessions('training_sessions', 'practice'),
      examApi.attempts().then(({ attempts }) => attempts.map(fromAttempt)),
      own('saved_insights'),
      own('saved_articles', 'id, article_id, created_at, current_affairs(*)'),
      supabase.from('user_profiles').select('membership_tier, is_public').eq('user_id', userId).maybeSingle(),
      fetchMistakes(),
    ]);
    if (practiceRows.status === 'fulfilled') setPractice(practiceRows.value);
    if (examRows.status === 'fulfilled') setExams(examRows.value);
    setNotes(noteRows.status === 'fulfilled' && !noteRows.value.error ? (noteRows.value.data as unknown as SavedInsight[]) : 'failed');
    setArticles(
      articleRows.status === 'fulfilled' && !articleRows.value.error
        ? (articleRows.value.data as unknown as SavedArticle[]).filter((saved) => saved.current_affairs)
        : 'failed'
    );
    setMistakes(mistakesResult.status === 'fulfilled' ? mistakesResult.value : 'failed');
    const row = profile.status === 'fulfilled' ? profile.value.data : null;
    setAccount({ isMember: row?.membership_tier === 'pro' || row?.membership_tier === 'premium', isPublic: row?.is_public ?? false });
    try {
      setDrills(await sessions('quiz_sessions', 'drill'));
    } catch (err) {
      console.error('Could not load tests:', err);
      setDrills('failed');
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const tests = useMemo<Loaded<TestRecord[]>>(
    () => (Array.isArray(drills) ? [...drills, ...practice, ...exams].sort((a, b) => b.at.localeCompare(a.at)) : drills),
    [drills, practice, exams]
  );

  const removeNote = async (id: string) => {
    const { error } = await supabase.from('saved_insights').delete().eq('id', id);
    if (error) throw error;
    setNotes((previous) => (Array.isArray(previous) ? previous.filter((note) => note.id !== id) : previous));
  };
  const removeArticle = async (id: string) => {
    const { error } = await supabase.from('saved_articles').delete().eq('id', id);
    if (error) throw error;
    setArticles((previous) => (Array.isArray(previous) ? previous.filter((article) => article.id !== id) : previous));
  };
  const setPublic = async (isPublic: boolean) => {
    const { error } = await supabase.from('user_profiles').update({ is_public: isPublic }).eq('user_id', userId as string);
    if (error) throw error;
    setAccount((previous) => previous && { ...previous, isPublic });
  };

  return { tests, notes, articles, mistakes, account, reload: load, removeNote, removeArticle, setPublic };
}
