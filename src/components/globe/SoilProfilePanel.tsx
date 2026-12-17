import { useEffect, useState } from 'react';
import { Eye, Shovel } from 'lucide-react';
import { SOILGRIDS_DOI } from '../../data/earth-systems/conceptSources';
import { loadSoil, loadSoilProfile, phWord, soilClassAt, type SoilClassAt, type SoilProfile, type SoilLegend } from './globeSoil';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e0d0ab]';
const CLAY = '#c86b4a';
const SILT = '#a7ae7a';
const SAND = '#ead08f';

/* One line on each WRB group in SoilGrids' 2006 legend, after the WRB's own descriptions. */
const WRB_NOTE: Record<string, string> = {
  Acrisols: 'strongly weathered, acid soils with clay washed into the subsoil; common in the humid tropics',
  Albeluvisols: 'cool-climate soils whose bleached upper layer tongues down into a clay-rich subsoil (now called Retisols)',
  Alisols: 'acid soils with clay in the subsoil and a lot of aluminium; low in nutrients',
  Andosols: 'young, light, fertile soils formed in volcanic ash',
  Arenosols: 'sandy soils: deep sands of deserts, dunes and old beaches',
  Calcisols: 'dryland soils where lime has gathered below the surface',
  Cambisols: 'young soils, only beginning to form horizons',
  Chernozems: 'deep, black, humus-rich grassland soils of the steppes; among the most fertile on Earth',
  Cryosols: 'permanently frozen soils (permafrost) of the polar regions and high mountains',
  Durisols: 'dryland soils cemented by silica into a hard layer',
  Ferralsols: 'very old, deeply weathered red and yellow soils of the wet tropics, rich in iron and aluminium',
  Fluvisols: 'young soils on fresh river, lake and sea deposits: floodplains and deltas',
  Gleysols: 'waterlogged soils, grey and blue-green from lack of oxygen',
  Gypsisols: 'desert soils with gypsum gathered below the surface',
  Histosols: 'peat and other soils made mostly of plant remains',
  Kastanozems: 'chestnut-brown soils of dry grasslands, with lime below',
  Leptosols: 'very thin or very stony soils over rock, common on mountains',
  Lixisols: 'weathered tropical soils with clay in the subsoil, less acid than Acrisols',
  Luvisols: 'fertile soils with clay washed into the subsoil; common under temperate forests',
  Nitisols: 'deep, well-drained, red tropical clays, often on volcanic rock and farmed intensively',
  Phaeozems: 'dark, humus-rich soils of wetter grasslands, without much lime',
  Planosols: 'soils with a pale, seasonally wet layer over dense clay',
  Plinthosols: 'tropical soils with iron-rich layers that harden on exposure (laterite)',
  Podzols: 'acid soils under conifers and heath, with a bleached layer over an iron-and-humus layer',
  Regosols: 'weakly developed soils in loose material that fit no other group',
  Solonchaks: 'salty soils where evaporation draws salt to the surface',
  Solonetz: 'soils with a dense, sodium-rich clay subsoil',
  Stagnosols: 'soils waterlogged for part of the year by rain held up on a dense layer',
  Umbrisols: 'acid soils with a dark, humus-rich topsoil, in cool, wet uplands',
  Vertisols: 'heavy clays that swell when wet and crack deeply when dry, like India’s black cotton soils',
};

/** Depth band labels to the thickness they cover, for the pit drawing. */
function thickness(depth: string): number {
  const m = depth.match(/(\d+)-(\d+)cm/);
  return m ? Number(m[2]) - Number(m[1]) : 10;
}

/**
 * The ground under a tapped point: the WRB group and topsoil texture, and a drawn soil pit
 * down to 2 m with the sand, silt and clay of each layer. All SoilGrids 2.0 estimates.
 */
export default function SoilProfilePanel({
  lat,
  lon,
  onOpenConcept,
  soilsOn,
  onShowSoils,
}: {
  lat: number;
  lon: number;
  onOpenConcept?: (id: string) => void;
  soilsOn?: boolean;
  onShowSoils?: () => void;
}) {
  const [cls, setCls] = useState<SoilClassAt | null>(null);
  const [legend, setLegend] = useState<SoilLegend | null>(null);
  const [profile, setProfile] = useState<SoilProfile | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    setProfile(undefined);
    loadSoil()
      .then((d) => {
        if (cancelled) return;
        setLegend(d.legend);
        setCls(soilClassAt(d, lat, lon));
        return loadSoilProfile(lat, lon).then((p) => {
          if (!cancelled) setProfile(p);
        });
      })
      .catch(() => {
        if (!cancelled) setProfile(null);
      });
    return () => {
      cancelled = true;
    };
  }, [lat, lon]);

  if (profile === null || (profile === undefined && legend && !cls)) return null;

  const link = (id: string, text: string) =>
    onOpenConcept ? (
      <button
        type="button"
        onClick={() => onOpenConcept(id)}
        className={`inline text-[#9fdbe6] hover:text-[#d8f4f8] underline decoration-dotted decoration-[#5fc4d4]/70 underline-offset-[3px] cursor-help rounded-[2px] ${focusRing}`}
      >
        {text}
      </button>
    ) : (
      <>{text}</>
    );

  const total = profile ? profile.layers.reduce((s, l) => s + Math.sqrt(thickness(l.depth)), 0) : 1;
  const top = profile?.layers[0];

  return (
    <section data-testid="place-soil" className="mb-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-sans text-[13px] font-semibold text-[#e0d0ab] flex items-center gap-1.5">
          <Shovel className="w-3.5 h-3.5 text-[#5fc4d4]" aria-hidden="true" />
          The ground
        </h3>
        {onShowSoils && !soilsOn && (
          <button
            type="button"
            data-testid="place-soil-show-layer"
            onClick={onShowSoils}
            className={`h-7 px-2.5 rounded-full border border-[rgba(224,208,171,0.3)] hover:border-[#e0d0ab] font-sans text-[12px] text-[#e0d0ab] inline-flex items-center gap-1 cursor-pointer ${focusRing}`}
          >
            <Eye className="w-3 h-3" aria-hidden="true" />
            Soils on the globe
          </button>
        )}
      </div>
      {!profile && <p className="mt-2 font-serif text-[15px] text-[#8fa0b8]">Reading the soil map…</p>}
      {profile && (
        <>
          <p className="mt-2 font-serif text-[16px] leading-[1.5] text-[#f4ecd8]">
            {cls?.wrb && (
              <>
                Mostly {link('soil-groups', cls.wrb.name)}
                {WRB_NOTE[cls.wrb.name] ? `: ${WRB_NOTE[cls.wrb.name]}.` : '.'}{' '}
              </>
            )}
            {top?.usda && (
              <>
                The topsoil is a {link('soil-texture', top.usda.name.toLowerCase())}.
              </>
            )}
          </p>

          {/* The pit: each layer drawn to scale (square-root, so thin top layers stay readable) */}
          <div data-testid="place-soil-profile" className="mt-3 grid grid-cols-[58px_1fr] gap-x-3" role="img" aria-label="Soil profile from the surface to 2 metres">
            <div className="flex flex-col rounded-[6px] overflow-hidden border border-[rgba(224,208,171,0.18)]" style={{ height: 168 }}>
              {profile.layers.map((l, i) => (
                <div
                  key={l.depth}
                  title={`${l.depth.replace('cm', ' cm')}: ${l.usda?.name ?? ''}`}
                  style={{
                    flex: Math.sqrt(thickness(l.depth)) / total,
                    background: l.usda?.color ?? '#6e7d94',
                    // Topsoil darker with humus, fading with depth
                    boxShadow: `inset 0 0 0 999px rgba(20,12,6,${Math.max(0, 0.34 - i * 0.07)})`,
                  }}
                  className="border-b border-[rgba(5,11,26,0.35)] last:border-b-0"
                />
              ))}
            </div>
            <div className="flex flex-col" style={{ height: 168 }}>
              {profile.layers.map((l) => (
                <div key={l.depth} className="flex items-center gap-2 min-h-0" style={{ flex: Math.sqrt(thickness(l.depth)) / total }}>
                  <span className="w-[66px] shrink-0 whitespace-nowrap font-sans text-[11px] text-[#8fa0b8] tabular-nums">{l.depth.replace('-', '–').replace('cm', ' cm')}</span>
                  <div className="flex-1 h-[9px] rounded-full overflow-hidden flex" title={`Clay ${Math.round(l.clay)}%, silt ${Math.round(l.silt)}%, sand ${Math.round(l.sand)}%`}>
                    <span style={{ width: `${l.clay}%`, background: CLAY }} />
                    <span style={{ width: `${l.silt}%`, background: SILT }} />
                    <span style={{ width: `${l.sand}%`, background: SAND }} />
                  </div>
                  <span className="w-[84px] shrink-0 font-sans text-[11px] text-[#b5c1d1] truncate">{l.usda?.name}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-sans text-[12px] text-[#b5c1d1]">
            {top && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ background: CLAY }} />
                  Clay {Math.round(top.clay)}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ background: SILT }} />
                  Silt {Math.round(top.silt)}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ background: SAND }} />
                  Sand {Math.round(top.sand)}%
                </span>
                <span className="text-[#6e7d94]">in the top 5 cm</span>
              </>
            )}
          </div>
          {(profile.organicCarbon !== null || profile.phTop !== null) && (
            <p className="mt-2 font-serif text-[15px] leading-[1.5] text-[#dfe6ef]">
              {profile.organicCarbon !== null && <>Organic carbon in the top 5 cm: about {profile.organicCarbon} g per kg. </>}
              {profile.phTop !== null && (
                <>
                  pH {profile.phTop.toFixed(1)} ({phWord(profile.phTop)}) at the surface
                  {profile.phSub !== null && `, ${profile.phSub.toFixed(1)} (${phWord(profile.phSub)}) at 30–60 cm`}.
                </>
              )}
            </p>
          )}
          <p className="mt-2 font-sans text-[11.5px] leading-[1.45] text-[#6e7d94]">
            {link('soil-profile', 'How to read a soil profile')}. Model estimates for this ~25 km cell from{' '}
            <a href={legend?.source.url ?? SOILGRIDS_DOI} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-2 hover:text-[#b5c1d1] ${focusRing}`}>
              SoilGrids 2.0
            </a>{' '}
            (ISRIC, CC BY 4.0), not a dug pit; a field can differ.
          </p>
        </>
      )}
    </section>
  );
}
