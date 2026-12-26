import { useCallback, useEffect, useState } from 'react';
import { fetchWithAuth } from '../../lib/api';
import { questionsIn, type TestRecord } from '../../lib/progress';
import type { ReviewItem, SessionReviewResponse } from '../../types';
import { longDate, marksText } from '../profile/format';
import { Dialog } from '../ui';
import { SessionReviewList } from './SessionReviewList';

interface SessionReviewDialogProps {
  test: TestRecord | null;
  onClose: () => void;
}

export function SessionReviewDialog({ test, onClose }: SessionReviewDialogProps) {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReview = useCallback(async (target: TestRecord) => {
    if (target.kind !== 'drill' && target.kind !== 'practice') return;
    setLoading(true);
    setError(null);
    setItems([]);

    try {
      const params = new URLSearchParams({
        sessionId: target.id,
        kind: target.kind,
      });
      const res = await fetchWithAuth(`/api/session-review?${params.toString()}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || body.error || `Could not load solutions (${res.status}).`);
      }
      const data = (await res.json()) as SessionReviewResponse;
      setItems(Array.isArray(data.reviewItems) ? data.reviewItems : []);
    } catch (err: any) {
      setError(err?.message || 'Could not load solutions for this session.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!test) return;
    void loadReview(test);
  }, [test, loadReview]);

  const description = test
    ? `${longDate(test.at)} · ${marksText(test.marks)} marks · ${test.correct} right, ${test.wrong} wrong, ${test.blank} blank (${questionsIn(test)} questions)`
    : undefined;

  return (
    <Dialog
      isOpen={test !== null}
      onClose={onClose}
      size="xl"
      title={test ? `${test.title} — Solutions` : 'Solutions'}
      description={description}
      scrollKey={test?.id}
    >
      <SessionReviewList
        items={items}
        loading={loading}
        error={error}
        onRetry={test ? () => void loadReview(test) : undefined}
        emptyMessage="No individual question attempts were saved for this session."
      />
    </Dialog>
  );
}
