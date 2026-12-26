import { MAP_PROJECTIONS, type MapProjection } from './globeFlat';
import { NAME_LAYERS, type NameKey } from './globeAtlas';
import { MONTH_NAMES } from './geoMath';
import { questionsFor, type GuessQuestion } from './globeGuesses';
import { LENS_BY_KEY } from './globeLenses';
import { THEME_LAYERS } from './globeTopics';
import { CheckRow, OpenRow, PanelShell, SectionHead, SegRow, mainButton, plainButton } from './globeUi';
import { toggleLayer, type GlobeView } from './globeView';
import type { ViewMode } from './EarthGlobeCanvas';

interface DayNight {
  on: boolean;
  hourUtc: number;
}

export interface MapToolsSheetProps {
  mode: ViewMode;
  projection: MapProjection;
  onProjection: (p: MapProjection) => void;
  outline: boolean;
  onOutline: (on: boolean) => void;
  measuring: boolean;
  onMeasure: () => void;
  dayNight: DayNight;
  onDayNight: (v: DayNight) => void;
  /** Snap the day-and-night line to this moment (real month and UTC time). */
  onNow: () => void;
  names: Record<NameKey, boolean>;
  onName: (key: NameKey, on: boolean) => void;
  view: GlobeView;
  onView: (patch: Partial<GlobeView>) => void;
  onAsk: (q: GuessQuestion) => void;
  onClose: () => void;
}

const SHAPES = MAP_PROJECTIONS.map((p) => ({
  key: p.key,
  label: p.key === 'equalArea' ? 'True area' : p.label,
  testId: `map-projection-${p.key}`,
}));

const MAP_QUESTIONS = questionsFor('map');

function shapeNote(projection: MapProjection) {
  const p = MAP_PROJECTIONS.find((m) => m.key === projection) ?? MAP_PROJECTIONS[0];
  return `Keeps ${p.keeps[0].toLowerCase()}${p.keeps.slice(1)} ${p.bends}`;
}

function clock(h: number) {
  const m = Math.round((((h % 24) + 24) % 24) * 60);
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function seasonNote(month: number) {
  if (month >= 5 && month <= 8) return 'Northern summer: the Arctic stays lit all day, Antarctica stays dark.';
  if (month >= 11 || month <= 2) return 'Northern winter: the Arctic stays dark, Antarctica gets the midnight sun.';
  if (month === 3 || month === 9) return 'Near an equinox: day and night are close to equal everywhere.';
  return month === 4 ? 'The days are growing longer in the north and shorter in the south.' : 'The days are growing shorter in the north and longer in the south.';
}

function HourControl({ month, hourUtc, onHour, onNow }: { month: number; hourUtc: number; onHour: (h: number) => void; onNow: () => void }) {
  return (
    <div className="pl-8 pb-2 font-sans text-[13px] leading-snug">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="map-daynight-hour" className="text-[#a3b1c4]">
          <span className="font-semibold text-[#f4ecd8]">{clock(hourUtc)} UTC</span>, {clock(hourUtc + 5.5)} in India
        </label>
        <button type="button" data-testid="map-daynight-now" onClick={onNow} className={plainButton}>
          Now
        </button>
      </div>
      <input
        id="map-daynight-hour"
        data-testid="map-daynight-hour"
        type="range"
        min={0}
        max={24}
        step={0.25}
        value={hourUtc}
        onChange={(e) => onHour(Number(e.target.value))}
        className="block w-full h-11 accent-[#e0d0ab] cursor-pointer"
      />
      <p className="text-[#a3b1c4]">{seasonNote(month)}</p>
    </div>
  );
}

/** Everything about the map itself, as opposed to a topic: its shape, its names, and layers borrowed from other topics. */
export default function MapToolsSheet(props: MapToolsSheetProps) {
  const { mode, projection, outline, measuring, dayNight, names, view, onView } = props;
  // The outline is drawn on the flat map only
  const outlined = outline && mode === 'map';
  const borrowed = THEME_LAYERS.filter((t) => t.lens !== view.lens);

  return (
    <PanelShell title="Map tools" testId="map-tools-panel" closeTestId="map-tools-close" closeLabel="Close map tools" onClose={props.onClose}>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <button type="button" data-testid="map-style-political" aria-pressed={outlined} onClick={() => props.onOutline(!outlined)} className={outlined ? mainButton : plainButton}>
          Outline map
        </button>
        <button type="button" data-testid="map-tool-measure" aria-pressed={measuring} onClick={props.onMeasure} className={measuring ? mainButton : plainButton}>
          Measure
        </button>
      </div>
      <p className="mt-2 font-sans text-[13px] leading-snug text-[#a3b1c4]">Coasts and borders only, to test yourself.</p>

      <SectionHead>Shape of the flat map</SectionHead>
      <div className="mt-2">
        <SegRow label="Shape of the flat map" options={SHAPES} value={mode === 'map' ? projection : null} onChange={props.onProjection} />
      </div>
      <p className="mt-2 font-sans text-[13px] leading-snug text-[#a3b1c4]">
        {mode === 'map' ? shapeNote(projection) : 'Picking one opens the flat map.'}
      </p>

      <SectionHead>Names and lines</SectionHead>
      {NAME_LAYERS.map((n) => (
        <CheckRow key={n.key} label={n.label} hint={n.hint} on={names[n.key]} onToggle={() => props.onName(n.key, !names[n.key])} testId={`map-layer-${n.key}`} />
      ))}

      <SectionHead>Also show, from other topics</SectionHead>
      {borrowed.map((t) => (
        <CheckRow
          key={t.key}
          label={t.label}
          swatch={LENS_BY_KEY[t.lens].swatch}
          on={view.layers[t.key]}
          onToggle={() => onView(toggleLayer(view, t.key))}
          testId={`map-system-${t.key}`}
        />
      ))}
      <CheckRow label="Clouds" hint="Only on the globe, and they clear as you zoom in" on={view.clouds} onToggle={() => onView({ clouds: !view.clouds })} testId="map-layer-clouds" />
      <CheckRow
        label="City lights"
        hint="On the dark side of the globe. The flat map needs day and night on too"
        on={view.nightLights}
        onToggle={() => onView({ nightLights: !view.nightLights })}
        testId="map-layer-nightLights"
      />
      <CheckRow
        label="Day and night"
        hint={`Only on the flat map: where the sun is up, mid-${MONTH_NAMES[view.month - 1]}`}
        on={dayNight.on}
        onToggle={() => props.onDayNight({ ...dayNight, on: !dayNight.on })}
        testId="map-tool-daynight"
      />
      {dayNight.on && <HourControl month={view.month} hourUtc={dayNight.hourUtc} onHour={(hourUtc) => props.onDayNight({ on: true, hourUtc })} onNow={props.onNow} />}

      {/* The answers span half the world, which a phone cannot show beside a sheet */}
      <div className="max-md:hidden">
        <SectionHead>Try a question</SectionHead>
        {MAP_QUESTIONS.map((q) => (
          <OpenRow key={q.id} label={q.ask} onClick={() => props.onAsk(q)} testId={`ask-${q.id}`} />
        ))}
      </div>
    </PanelShell>
  );
}
