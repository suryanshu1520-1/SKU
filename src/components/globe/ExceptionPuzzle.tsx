import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { SOURCES } from '../../data/earth-systems/sources';
import { EXCEPTION_PUZZLES, dailyException, loadDistricts, puzzleChart, type District, type DistrictData, type PuzzleChart } from '../../data/earth-systems/districts';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';

/** The pattern as a cloud of districts. The four on offer are named only once the student has guessed. */
function Scatter({ chart, xLabel, yLabel, marks, answer }: { chart: PuzzleChart; xLabel: string; yLabel: string; marks: District[]; answer: number }) {
  const w = 346;
  const h = 210;
  const L = 30;
  const B = 32;
  const xs = chart.points.filter((_, i) => i % 2 === 0);
  const ys = chart.points.filter((_, i) => i % 2 === 1);
  const x0 = Math.floor(Math.min(...xs) / 10) * 10;
  const x1 = Math.ceil(Math.max(...xs) / 10) * 10;
  const y1 = Math.ceil((Math.max(...ys) + 1) / 10) * 10;
  const X = (v: number) => L + ((v - x0) / (x1 - x0)) * (w - L - 10);
  const Y = (v: number) => 10 + (1 - v / y1) * (h - B - 10);
  const clampY = (v: number) => Math.min(y1, Math.max(0, v));
  const big = xs.length < 60;
  return (
    <svg data-testid="exception-chart" viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" role="img" aria-label={`${yLabel} against ${xLabel}, one dot per district, with the overall trend line`}>
      {xs.map((x, i) => (
        <circle key={i} cx={X(x)} cy={Y(ys[i])} r={big ? 3.4 : 1.8} fill="#5fc4d4" opacity={big ? 0.5 : 0.28} />
      ))}
      <line x1={X(x0)} x2={X(x1)} y1={Y(clampY(chart.intercept + chart.slope * x0))} y2={Y(clampY(chart.intercept + chart.slope * x1))} stroke="#e0d0ab" strokeWidth={1.6} strokeLinecap="round" opacity={0.75} />
      {marks.map((d) => {
        const p = chart.xy(d);
        if (!p) return null;
        const hit = d.code === answer;
        const left = X(p[0]) > w * 0.62;
        return (
          <g key={d.code}>
            <circle cx={X(p[0])} cy={Y(p[1])} r={hit ? 6 : 4.5} fill={hit ? '#fbbf24' : '#f4ecd8'} stroke="#050b1a" strokeWidth={1.5} />
            {/* Only the exception is named on the chart; the rest are listed below it, where labels cannot collide */}
            {hit && (
              <text x={X(p[0]) + (left ? -10 : 10)} y={Y(p[1]) + 4} textAnchor={left ? 'end' : 'start'} fontSize={12} fontWeight={600} fill="#fbbf24" stroke="#050b1a" strokeWidth={3} paintOrder="stroke" className="font-sans">
                {d.name}
              </text>
            )}
          </g>
        );
      })}
      {[x0, x1].map((v) => (
        <text key={v} x={X(v)} y={h - B + 14} textAnchor={v === x0 ? 'start' : 'end'} fontSize={11} fill="#8fa0b8" className="font-sans">{v}</text>
      ))}
      {[0, y1].map((v) => (
        <text key={v} x={L - 5} y={Y(v) + 4} textAnchor="end" fontSize={11} fill="#8fa0b8" className="font-sans">{v}</text>
      ))}
      <text x={(w + L) / 2} y={h - 4} textAnchor="middle" fontSize={11} fill="#b5c1d1" className="font-sans">{xLabel}</text>
      <text x={L + 4} y={9} fontSize={11} fill="#b5c1d1" className="font-sans">{yLabel}</text>
    </svg>
  );
}

/** Find the exception: meet a pattern, guess which district breaks it, then ask why. */
export default function ExceptionPuzzle({ onShow, onRead }: { onShow: (at: [number, number]) => void; onRead: (at: [number, number]) => void }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<DistrictData | null>(null);
  const [failed, setFailed] = useState(false);
  const [idx, setIdx] = useState(() => dailyException(new Date()));
  const [guess, setGuess] = useState<number | null>(null);
  const [why, setWhy] = useState(false);
  const p = EXCEPTION_PUZZLES[idx];

  useEffect(() => {
    if (!open || data) return;
    let alive = true;
    setFailed(false);
    loadDistricts()
      .then((d) => alive && setData(d))
      .catch((e) => {
        console.warn('[globe] districts load warning:', e);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [open, data]);

  const chart = useMemo(() => (data ? puzzleChart(data, p.chart) : null), [data, p]);
  const options = useMemo(() => (data ? p.choices.map((c) => data.districts.find((d) => d.code === c)).filter((d): d is District => !!d) : []), [data, p]);
  const answer = options.find((d) => d.code === p.answer);

  return (
    <div data-testid="find-exception" className="px-4 py-4 border-t border-[rgba(224,208,171,0.1)]">
      <button
        type="button"
        data-testid="exception-toggle"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between gap-2 text-left cursor-pointer rounded-[6px] ${focusRing}`}
      >
        <span>
          <span className="block font-serif text-[20px] leading-tight">Find the exception</span>
          <span className="block mt-0.5 font-sans text-[13px] text-[#8fa0b8]">One pattern, and the district that breaks it</span>
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-[#8fa0b8] transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && !data && <p className="mt-3 font-sans text-[13px] text-[#8fa0b8]">{failed ? 'The district data did not load. Close this and try again.' : 'Loading…'}</p>}

      {open && data && chart && answer && (
        <div className="mt-3 space-y-3 motion-safe:animate-[tark-fade-in_200ms_ease-out]">
          <p className="font-serif text-[15px] leading-snug text-[#dfe6ef]">{p.pattern}</p>
          <Scatter chart={chart} xLabel={p.xLabel} yLabel={p.yLabel} marks={guess === null ? [] : options} answer={p.answer} />
          <p className="font-sans text-[14px] font-semibold text-[#f4ecd8]">{p.question}</p>
          <div className="grid grid-cols-2 gap-2">
            {options.map((d) => {
              const v = chart.xy(d);
              const right = d.code === p.answer;
              return (
                <button
                  key={d.code}
                  type="button"
                  data-testid={`exception-choice-${d.code}`}
                  disabled={guess !== null}
                  onClick={() => {
                    setGuess(d.code);
                    onShow(answer.at);
                  }}
                  className={`min-h-11 px-3 py-2 rounded-[7px] border text-left font-sans text-[13px] font-semibold ${focusRing} ${
                    guess === null
                      ? 'cursor-pointer border-[rgba(224,208,171,0.3)] hover:bg-[#0a2148] text-[#f4ecd8]'
                      : right
                        ? 'border-[#fbbf24] text-[#fbbf24]'
                        : `border-[rgba(224,208,171,0.14)] ${guess === d.code ? 'text-[#f4ecd8]' : 'text-[#8fa0b8]'}`
                  }`}
                >
                  {d.name}
                  {guess === d.code && <span className="font-normal text-[12px]"> · your pick</span>}
                  <span className="block font-normal text-[12px] text-[#8fa0b8]">
                    {guess === null || !v ? d.state : `${Math.round(v[0])}% ${p.xShort}, ${Math.round(v[1])}% ${p.yShort}`}
                  </span>
                </button>
              );
            })}
          </div>

          {guess !== null && (
            <div data-testid="exception-result" className="rounded-[8px] bg-[#050b1a] border border-[rgba(224,208,171,0.14)] p-3 space-y-2 motion-safe:animate-[tark-fade-in_200ms_ease-out]">
              <p className={`font-sans text-[14px] font-semibold ${guess === p.answer ? 'text-[#6ee7b7]' : 'text-[#fbbf24]'}`}>
                {guess === p.answer ? 'You found it.' : `It is ${answer.name}.`}
              </p>
              <p className="font-serif text-[15px] leading-snug text-[#dfe6ef]">{p.reveal}</p>
              {answer.also_covers?.health && (
                <p className="font-sans text-[12px] text-[#8fa0b8]">Figures are for the district as it was before it was divided in 2021.</p>
              )}
              {!why ? (
                <button type="button" data-testid="exception-why" onClick={() => setWhy(true)} className={`w-full h-10 rounded-[7px] bg-[#e0d0ab] text-[#050b1a] font-sans text-[14px] font-semibold cursor-pointer ${focusRing}`}>
                  Why might that be?
                </button>
              ) : (
                <div data-testid="exception-leads" className="space-y-2 motion-safe:animate-[tark-fade-in_200ms_ease-out]">
                  <ul className="space-y-1.5">
                    {p.why.map((t) => (
                      <li key={t} className="font-serif text-[15px] leading-snug text-[#dfe6ef]">{t}</li>
                    ))}
                  </ul>
                  <p className="font-sans text-[13px] leading-snug text-[#e0d0ab]">
                    <span className="font-semibold">Practise (our question):</span> {p.write}
                  </p>
                  <ul className="space-y-0.5">
                    {p.source_ids.map((id) => {
                      const s = SOURCES[id];
                      return s ? (
                        <li key={id} className="font-sans text-[12px] leading-snug">
                          <a href={s.url} target="_blank" rel="noopener noreferrer" className={`text-[#7fd6e4] hover:underline ${focusRing}`}>{s.attribution_text ?? s.title}</a>
                        </li>
                      ) : null;
                    })}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <button type="button" data-testid="exception-read" onClick={() => onRead(answer.at)} className={`inline-flex items-center gap-1 font-sans text-[13px] text-[#7fd6e4] hover:underline cursor-pointer ${focusRing}`}>
                  Read this district
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="exception-next"
                  onClick={() => {
                    setIdx((i) => (i + 1) % EXCEPTION_PUZZLES.length);
                    setGuess(null);
                    setWhy(false);
                  }}
                  className={`font-sans text-[13px] text-[#7fd6e4] hover:underline cursor-pointer ${focusRing}`}
                >
                  Try another
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
