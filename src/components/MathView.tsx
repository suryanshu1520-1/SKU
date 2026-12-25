import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathViewProps {
  math: string;
  className?: string;
}

export function InlineMath({ math, className = '' }: MathViewProps) {
  try {
    const html = katex.renderToString(math, {
      displayMode: false,
      throwOnError: false,
      output: 'htmlAndMathml',
    });
    return (
      <span
        className={`inline-katex font-serif text-gold ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch (e) {
    return <span className={`tabular-nums text-xs text-gold ${className}`}>{math}</span>;
  }
}

export function BlockMath({ math, className = '' }: MathViewProps) {
  try {
    const html = katex.renderToString(math, {
      displayMode: true,
      throwOnError: false,
      output: 'htmlAndMathml',
    });
    return (
      <div
        className={`block-katex my-3 overflow-x-auto py-2 px-3 rounded-md bg-panel border border-line text-center text-gold select-all scrollbar-thin ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch (e) {
    return (
      <pre className={`tabular-nums text-xs bg-panel p-3 rounded-md text-ink overflow-x-auto ${className}`}>
        {math}
      </pre>
    );
  }
}
