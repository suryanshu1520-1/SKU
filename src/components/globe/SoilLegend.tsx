import { useEffect, useState } from 'react';
import { LinkedText } from './conceptLinks';
import { focusRing } from './globeUi';
import { loadSoil, type SoilLegend as Legend } from './globeSoil';

/** The key to the soil colours on the globe: twelve texture classes, from clay to sand. */
export default function SoilLegend({ onOpenConcept }: { onOpenConcept: (id: string) => void }) {
  const [legend, setLegend] = useState<Legend | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadSoil()
      .then((d) => {
        if (!cancelled) setLegend(d.legend);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  if (!legend) return <p className="font-sans text-[14px] text-[#b5c1d1]">{failed ? 'The soil key did not load.' : 'Loading the soil key…'}</p>;
  return (
    <div data-testid="soil-legend">
      <p className="font-serif text-[16px] leading-snug text-[#dfe6ef]">
        <LinkedText text="Soil texture of the top 30 cm. Tap the land for its profile." onOpen={onOpenConcept} />
      </p>
      <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
        {legend.usda.map((u) => (
          <li key={u.id} className="flex items-center gap-2 font-sans text-[14px] text-[#dfe6ef]">
            <span aria-hidden="true" className="w-3 h-3 rounded-[3px] shrink-0" style={{ background: u.color }} />
            {u.name}
          </li>
        ))}
      </ul>
      <p className="mt-2.5 font-sans text-[12px] leading-snug text-[#a3b1c4]">
        <a href={legend.source.url} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-2 hover:text-[#f4ecd8] rounded-[2px] ${focusRing}`}>
          SoilGrids 2.0
        </a>{' '}
        model estimates (ISRIC, CC BY 4.0), about 25 km per cell.
      </p>
    </div>
  );
}
