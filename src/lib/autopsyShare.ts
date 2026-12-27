/** A result in plain words, for the person to send on. It carries no name, address or account. */
export function buildAutopsyShareText(result: { title: string; correct: number; incorrect: number; unattempted: number }): string {
  const total = result.correct + result.incorrect + result.unattempted;
  const net = result.correct * 2 - result.incorrect * 0.66;
  return [
    `${result.title} on Tark: ${net.toFixed(2)} out of ${total * 2}`,
    `${result.correct} right, ${result.incorrect} wrong, ${result.unattempted} skipped`,
    'https://www.tark.live/arena',
  ].join('\n');
}
