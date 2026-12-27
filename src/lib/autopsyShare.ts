const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Plain-text diagnostic summary strictly free of PII, email addresses, or user IDs. */
export function buildAutopsyShareText(params: {
  title: string;
  correct: number;
  incorrect: number;
  unattempted: number;
  weakestSubject?: { name: string; accuracy: number } | null;
}): string {
  const total = params.correct + params.incorrect + params.unattempted;
  const net = params.correct * 2 - params.incorrect * 0.66;
  const accuracy = percent(params.correct, params.correct + params.incorrect);
  const lines = [
    `Tark UPSC Diagnostic — ${params.title}`,
    `Net marks: ${net.toFixed(2)} / ${total * 2} (${accuracy}% accuracy · ${params.correct} right, ${params.incorrect} wrong, ${params.unattempted} skipped)`,
  ];
  if (params.weakestSubject) {
    lines.push(`Weakest subject: ${params.weakestSubject.name} (${params.weakestSubject.accuracy}%)`);
  }
  lines.push('Practice at https://www.tark.live/arena');
  return lines.join('\n');
}
