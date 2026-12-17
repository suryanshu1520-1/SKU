/**
 * The globe's glossary: every system, plate and biome as a short, linked entry, so a student
 * can hop from "Desert" to "Subtropical high" to "Hadley cell" the way they would on Wikipedia,
 * and switch on the layer that shows each one.
 */
import type { EarthSystemLayer as LayerKey } from '../../types/earthSystems';
import { BIOMES, BIOME_BY_NUM } from './globeBiomes';
import type { GeodataTectonicBoundary } from './geoMath';
import knowledgeBase from '../../data/earth-systems/knowledge-base.json';
import { AGENCY_SOURCES, CONCEPT_SOURCES, ncertFpgPdf } from '../../data/earth-systems/conceptSources';
import {
  ALL_52_PLATES,
  CHOKEPOINTS_AND_CORRIDORS,
  CORE_60_LANDFORMS,
  INDIA_AND_GLOBAL_HAZARDS,
  PLATE_KINEMATICS_BY_CODE,
  RING_OF_FIRE_SEGMENTS,
  VERIFIED_CROPS_MATRIX,
} from '../../data/earth-systems/verifiedAtlasCatalog';

export type ConceptKind = 'system' | 'plate' | 'biome' | 'boundary' | 'hazard' | 'place' | 'bloc' | 'crop';

export interface ConceptSource {
  title: string;
  url?: string;
  year?: number;
}

export interface Concept {
  id: string;
  title: string;
  kind: ConceptKind;
  body: string;
  /** Extra lines shown as a short list (examples, India links, exam notes). */
  points?: string[];
  related: string[];
  layers?: LayerKey[];
  nodeId?: string;
  flyTo?: [number, number, number?];
  /** How the exam frames this idea (from the 2026 research pass). */
  examAngle?: string;
  sources?: ConceptSource[];
}

/* Research entries (docs/globe/KNOWLEDGE_BASE_NOTES.md): fact-checked, with their sources. */
interface KbEntry extends Omit<Concept, 'related' | 'layers'> {
  related: string[];
  layers?: string[];
  /** Short label for its pin on the globe; entries without one get no pin. */
  pin?: string;
}
const KB = knowledgeBase as unknown as { concepts: KbEntry[]; plateIds: Record<string, string> };
const KB_BY_ID = new Map<string, Concept>(KB.concepts.map((c) => [c.id, { ...c, layers: c.layers as LayerKey[] | undefined }]));
/** Research plate entries keyed by PB2002 code, folded into the generated plate entries. */
const KB_PLATE = new Map<string, Concept>(
  Object.entries(KB.plateIds).flatMap(([kbId, code]) => {
    const c = KB_BY_ID.get(kbId);
    return c ? [[code, c] as const] : [];
  })
);
for (const kbId of Object.keys(KB.plateIds)) KB_BY_ID.delete(kbId);

/** Places and crops that have a story on the globe: the "why here?" pins. */
export function storyConcepts(): (Concept & { pin: string })[] {
  return KB.concepts.filter((c): c is KbEntry & { pin: string } => !!c.pin && !!c.flyTo).map((c) => ({ ...(KB_BY_ID.get(c.id) as Concept), pin: c.pin }));
}

type Base = Omit<Concept, 'id'>;

const SYSTEMS: Record<string, Base> = {
  latitude: {
    title: 'Latitude and the sun',
    kind: 'system',
    body: 'Near the equator the noon sun is high all year, so each square metre gets more energy. Towards the poles the same sunlight is spread over more ground and passes through more air. This is the first thing that sets a place’s climate.',
    points: ['Between the tropics the sun is overhead twice a year.', 'Beyond the Arctic and Antarctic circles there is at least one day without sunset and one without sunrise.'],
    related: ['hadley-cell', 'itcz', 'altitude'],
  },
  itcz: {
    title: 'ITCZ: the rain belt',
    kind: 'system',
    body: 'The Inter-Tropical Convergence Zone is where the trade winds of both hemispheres meet near the equator. The air rises, cools and drops heavy rain. The belt follows the overhead sun: north in July, south in January.',
    points: ['Its seasonal swing is what gives savannas a wet and a dry season.', 'Over South Asia it moves far north in summer and helps pull in the monsoon.'],
    related: ['trade-winds', 'hadley-cell', 'monsoon', 'convectional-rain'],
    layers: ['wind_belts'],
  },
  'convectional-rain': {
    title: 'Convectional rain',
    kind: 'system',
    body: 'Strong sun heats the ground, warm moist air rises, cools and condenses into towering clouds. In the tropics this gives the familiar afternoon thunderstorm.',
    related: ['itcz', 'latitude'],
  },
  'hadley-cell': {
    title: 'Hadley cell',
    kind: 'system',
    body: 'A loop of air in the tropics: it rises at the equator, flows poleward high up, sinks at about 30 degrees and returns along the surface as the trade winds. The Ferrel and polar cells continue the pattern towards the poles.',
    points: ['Rising limb: the ITCZ and the rainforests.', 'Sinking limb: the subtropical highs and the great deserts.'],
    related: ['itcz', 'subtropical-high', 'trade-winds', 'westerlies', 'polar-easterlies', 'jet-stream'],
    layers: ['wind_belts'],
  },
  'subtropical-high': {
    title: 'Subtropical high pressure',
    kind: 'system',
    body: 'Around 30 degrees north and south, air from the Hadley cell sinks. Sinking air warms and dries, so clouds cannot form. Most of the world’s hot deserts sit under these highs.',
    points: ['Sahara, Arabia, Thar, Kalahari and inland Australia.', 'In summer the high drifts poleward and brings the dry season to Mediterranean climates.'],
    related: ['hadley-cell', 'trade-winds', 'westerlies'],
    layers: ['wind_belts'],
  },
  adiabatic: {
    title: 'Adiabatic cooling and warming',
    kind: 'system',
    body: 'When air rises, the pressure around it falls, so it expands and cools, even though no heat is taken away. When air sinks, it is squeezed and warms. “Adiabatic” names exactly this: a change of temperature with no heat added or removed. Dry air changes by about 9.8 °C for every kilometre it rises or sinks. Once it is saturated and cloud is forming, the heat released by condensation slows the cooling (the moist adiabatic rate, which varies with temperature).',
    points: [
      'Air forced up a windward slope cools adiabatically until it reaches its dew point; cloud forms and rain falls (orographic rain).',
      'The same air, now dry, sinks down the leeward side and warms adiabatically. NCERT describes this warm, dry wind on the lee of mountains, which can melt snow in a short time; the Föhn of the Alps and the Chinook of the Rockies are examples.',
    ],
    related: ['subsidence', 'lapse-rate', 'orographic-rain', 'rain-shadow'],
    sources: CONCEPT_SOURCES['adiabatic'],
  },
  subsidence: {
    title: 'Subsidence: sinking air',
    kind: 'system',
    body: 'In weather, subsidence is air descending slowly over a wide area. As it sinks it is compressed and warms adiabatically, so its relative humidity falls and clouds evaporate. Broad subsidence under the subtropical highs is why the great hot deserts sit near 30 degrees, and why skies under a high are usually clear.',
    points: [
      'Sinking air can end up warmer than the air beneath it. That warm lid (a subsidence inversion) stops rising air and clouds from growing tall.',
      'In geology the word means something else: the ground itself sinking, as in Darwin’s explanation of coral atolls, or land settling where groundwater is over-pumped.',
    ],
    related: ['adiabatic', 'subtropical-high', 'hadley-cell', 'cold-current'],
    layers: ['wind_belts'],
    sources: CONCEPT_SOURCES['subsidence'],
  },
  'lapse-rate': {
    title: 'Lapse rate',
    kind: 'system',
    body: 'The rate at which temperature falls with height. In the lower atmosphere it averages about 6.5 °C for every 1,000 m, the normal lapse rate, which is why hill stations are cooler than the plains below them. A parcel of air that rises or sinks follows its own, adiabatic rate instead: about 9.8 °C per kilometre while it is dry.',
    points: [
      'On a long, clear, calm winter night the ground loses heat fast and the air touching it can become colder than the air above: an inversion of temperature, which traps fog and smoke in valleys.',
    ],
    related: ['altitude', 'adiabatic', 'subsidence'],
    sources: CONCEPT_SOURCES['lapse-rate'],
  },
  'soil-texture': {
    title: 'Soil texture',
    kind: 'system',
    body: 'The mix of sand, silt and clay particles in a soil. Under the USDA limits, sand grains are 0.05 to 2 mm across, silt 0.002 to 0.05 mm, and clay finer than 0.002 mm. The mix decides how fast water drains, how much the soil holds for plants and how easily it is worked: sandy soils drain fast and dry out, while clayey soils hold water and nutrients but can waterlog and crack.',
    points: [
      'The USDA texture triangle sorts any mix into twelve classes, from sand to clay; a loam is a balanced mix of all three.',
      'The soil layer on this globe colours each place by the texture class of its top 30 cm, worked out from SoilGrids’ modelled clay, sand and silt.',
    ],
    related: ['soil-profile', 'soil-groups'],
    sources: CONCEPT_SOURCES['soil-texture'],
  },
  'soil-profile': {
    title: 'Soil profile and horizons',
    kind: 'system',
    body: 'Dig a pit and a soil shows layers, called horizons. On top lies decaying leaf litter (O); then dark topsoil rich in humus and life (A); then the subsoil (B), where clay, iron and minerals washed down from above collect; then broken-up parent rock (C); and finally solid bedrock (R). A young soil has few or weak horizons; a mature one has them all.',
    points: [
      'NCERT lists five soil-forming factors: parent material, topography, climate, biological activity and time.',
      'The profile in the place reader shows modelled clay, sand and silt at six depths down to 2 m, with organic carbon and pH. It is an estimate for the area, not a dug pit.',
    ],
    related: ['soil-texture', 'soil-groups'],
    sources: CONCEPT_SOURCES['soil-profile'],
  },
  'soil-groups': {
    title: 'World soil groups (WRB)',
    kind: 'system',
    body: 'The World Reference Base for Soil Resources is the international soil classification of the International Union of Soil Sciences. It sorts soils into Reference Soil Groups by the horizons and properties seen in a profile, and each name hints at the story. Ferralsols are deeply weathered, iron-rich tropical soils; Vertisols are heavy clays that swell when wet and crack when dry; Chernozems are the black, humus-rich soils of the steppes; Podzols are bleached, acid soils under northern conifers; Arenosols are sands; Fluvisols are young river deposits.',
    points: [
      'The current (2022) edition has 32 groups. The globe uses SoilGrids’ map, which follows the 2006 edition’s 30 groups, so you will still see Albeluvisols (since renamed Retisols).',
      'India’s black cotton soils (regur) of the Deccan lava plateau are cracking clays of the kind WRB calls Vertisols.',
    ],
    related: ['soil-profile', 'soil-texture'],
    sources: CONCEPT_SOURCES['soil-groups'],
  },
  'trade-winds': {
    title: 'Trade winds',
    kind: 'system',
    body: 'Steady surface winds blowing from the subtropical highs towards the equator. The Coriolis effect turns them to blow from the north-east in the northern hemisphere and the south-east in the southern.',
    points: ['They push the warm surface water that drives El Niño and La Niña.', 'Sailing ships used them to cross the Atlantic westward.'],
    related: ['coriolis', 'hadley-cell', 'itcz', 'el-nino'],
    layers: ['wind_belts'],
  },
  westerlies: {
    title: 'Westerlies',
    kind: 'system',
    body: 'Winds blowing from the west between about 35 and 60 degrees. They carry the storms (temperate cyclones) that water western Europe and the north-west coasts of continents.',
    points: ['The "Roaring Forties" of the southern ocean are westerlies with no land to slow them.', 'Western disturbances that bring winter rain and snow to north India ride the westerlies.'],
    related: ['temperate-cyclones', 'jet-stream', 'coriolis', 'polar-front'],
    layers: ['wind_belts'],
  },
  'polar-easterlies': {
    title: 'Polar easterlies',
    kind: 'system',
    body: 'Cold, dense air flowing out of the polar highs, turned westward by the Coriolis effect. Where they meet the westerlies is the polar front.',
    related: ['polar-front', 'westerlies'],
    layers: ['wind_belts'],
  },
  'polar-front': {
    title: 'Polar front',
    kind: 'system',
    body: 'The boundary between cold polar air and warmer mid-latitude air. Waves on it grow into the low-pressure storms of temperate lands, and the polar jet stream runs above it.',
    related: ['jet-stream', 'temperate-cyclones', 'polar-easterlies'],
  },
  'jet-stream': {
    title: 'Jet streams',
    kind: 'system',
    body: 'Narrow rivers of fast wind about 9 to 12 km up, along the edges of the circulation cells. Airliners flying east ride them to save fuel and time.',
    points: ['The subtropical westerly jet sits south of the Himalaya in winter; its jump north in early summer helps the monsoon burst.'],
    related: ['polar-front', 'westerlies', 'monsoon'],
  },
  coriolis: {
    title: 'Coriolis effect',
    kind: 'system',
    body: 'Because the Earth spins, anything moving over it appears to curve: to the right in the northern hemisphere, to the left in the southern. It turns winds into belts and spins cyclones and ocean gyres.',
    points: ['It is zero at the equator, which is why cyclones do not form right on it.'],
    related: ['trade-winds', 'westerlies', 'ocean-gyre', 'tropical-cyclone'],
  },
  monsoon: {
    title: 'Monsoon',
    kind: 'system',
    body: 'A seasonal reversal of winds. In summer the land heats faster than the sea; low pressure over the land pulls in moist ocean air and the rains arrive. In winter the flow reverses and dry winds blow off the land.',
    points: ['South-west monsoon: June to September, most of India’s rain.', 'North-east monsoon: October to December, the main rains of Tamil Nadu.'],
    related: ['itcz', 'jet-stream', 'orographic-rain', 'rain-shadow'],
    layers: ['wind_belts', 'orographic'],
    nodeId: 'feat_sw_monsoon',
  },
  'orographic-rain': {
    title: 'Orographic (relief) rain',
    kind: 'system',
    body: 'When moist wind meets a mountain it is forced up, cools and rains on the windward side. The Western Ghats, Meghalaya and the Himalayan foothills get their heavy rain this way.',
    related: ['rain-shadow', 'monsoon', 'altitude'],
    layers: ['orographic', 'wind_belts'],
    nodeId: 'feat_western_ghats_barrier',
  },
  'rain-shadow': {
    title: 'Rain shadow',
    kind: 'system',
    body: 'Having lost its moisture on the windward slope, the air sinks down the far side, warming and drying. The land behind the mountain stays dry.',
    points: ['The Deccan plateau behind the Western Ghats.', 'Ladakh and Tibet behind the Himalaya.', 'Patagonia behind the Andes.'],
    related: ['orographic-rain', 'subtropical-high'],
    layers: ['orographic'],
  },
  continentality: {
    title: 'Continentality',
    kind: 'system',
    body: 'Far from the sea, there is little moisture and nothing to soften the temperature: summers are hot, winters bitterly cold, and the yearly range is huge. Coasts, by contrast, have a maritime climate.',
    points: ['Verkhoyansk in Siberia swings over 60 °C between winter and summer.', 'Delhi has a far larger range than Mumbai.'],
    related: ['latitude', 'westerlies'],
  },
  altitude: {
    title: 'Height (lapse rate)',
    kind: 'system',
    body: 'Air gets colder by about 6.5 °C for every kilometre you climb. That is why there is snow on equatorial mountains and why hill stations are cool.',
    related: ['latitude', 'orographic-rain'],
    layers: ['relief_bathymetry'],
  },
  'cold-current': {
    title: 'Cold ocean currents',
    kind: 'system',
    body: 'Currents flowing towards the equator along the west coasts of continents chill the air above them. Cool air holds little moisture and is stable, so it gives fog rather than rain. Coastal deserts form beside them.',
    points: ['Humboldt (Peru) current: Atacama desert.', 'Benguela current: Namib desert.', 'California and Canary currents.', 'Cold upwelling water is rich in nutrients, so these are great fishing grounds.'],
    related: ['ocean-gyre', 'el-nino', 'warm-current'],
    layers: ['ocean_currents'],
  },
  'warm-current': {
    title: 'Warm ocean currents',
    kind: 'system',
    body: 'Currents flowing poleward along the east coasts of continents carry tropical heat and moisture, giving rain and mild winters to the lands they pass.',
    points: ['The Gulf Stream and North Atlantic Drift keep north-western Europe mild.', 'The Kuroshio warms Japan.'],
    related: ['ocean-gyre', 'cold-current'],
    layers: ['ocean_currents'],
  },
  'ocean-gyre': {
    title: 'Ocean gyres',
    kind: 'system',
    body: 'Huge loops of surface current in each ocean basin, driven by the trade winds and westerlies and turned by the Coriolis effect. They run clockwise in the northern hemisphere and anticlockwise in the southern.',
    points: ['The Indian Ocean’s northern part is special: its currents reverse with the monsoon.'],
    related: ['coriolis', 'trade-winds', 'westerlies', 'warm-current', 'cold-current'],
    layers: ['ocean_currents'],
  },
  'el-nino': {
    title: 'El Niño and La Niña',
    kind: 'system',
    body: 'When the Pacific trade winds weaken, warm water sloshes east towards South America (El Niño) and the rain moves with it. When they strengthen, the cold upwelling off Peru intensifies (La Niña).',
    points: ['El Niño years often bring a weak Indian monsoon.'],
    related: ['trade-winds', 'cold-current', 'monsoon'],
    layers: ['ocean_currents'],
  },
  'temperate-cyclones': {
    title: 'Temperate cyclones',
    kind: 'system',
    body: 'Low-pressure storms born on the polar front and carried east by the westerlies. They bring rain at any season to the mid-latitudes.',
    points: ['Western disturbances bring winter rain to Punjab and snow to the western Himalaya: vital for the rabi wheat crop.'],
    related: ['polar-front', 'westerlies', 'jet-stream'],
  },
  'tropical-cyclone': {
    title: 'Tropical cyclones',
    kind: 'hazard',
    body: 'Storms that draw their energy from warm sea water (above about 27 °C), spun up by the Coriolis effect. Called hurricanes in the Atlantic, typhoons in the north-west Pacific and cyclones in the Indian Ocean.',
    points: ['The Bay of Bengal sees its worst cyclones in October and November, after the monsoon withdraws.', 'Mangroves blunt the storm surge.'],
    related: ['coriolis', 'monsoon', 'biome-14'],
  },
  permafrost: {
    title: 'Permafrost',
    kind: 'system',
    body: 'Ground that stays frozen for at least two years in a row. Only a thin top layer thaws in summer, so water cannot drain and the land turns boggy.',
    related: ['latitude', 'biome-11', 'biome-6'],
  },
  'river-floodplain': {
    title: 'Floodplains',
    kind: 'system',
    body: 'Flat land beside a river that floods in the wet season. Each flood leaves fresh silt behind, which is why floodplains and deltas are among the most fertile and crowded farmland on Earth.',
    related: ['monsoon', 'tides-deltas'],
    layers: ['rivers_basins'],
  },
  'tides-deltas': {
    title: 'Deltas and tides',
    kind: 'system',
    body: 'Where a river meets a calm sea it drops its silt and builds a delta. Tides push salt water up the channels twice a day, which is the world of mangroves.',
    related: ['river-floodplain', 'biome-14'],
    layers: ['rivers_basins'],
  },
  'plate-tectonics': {
    title: 'Plate tectonics',
    kind: 'system',
    body: 'The Earth’s outer shell is broken into plates that move a few centimetres a year over the softer mantle. Most earthquakes, volcanoes and mountain ranges are found where they meet.',
    related: ['convergent', 'divergent', 'transform', 'ring-of-fire', 'plate-IN', 'plate-PA'],
    layers: ['tectonics'],
  },
  convergent: {
    title: 'Convergent boundaries',
    kind: 'boundary',
    body: 'Plates moving towards each other. Where an ocean plate meets another plate, it sinks (subduction), making deep trenches, volcano chains and big earthquakes. Where two continents meet, the crust crumples into great mountains.',
    points: ['India hitting Eurasia raised the Himalaya and the Tibetan plateau.', 'The Pacific sinking under Japan gives its volcanoes and tsunamis.'],
    related: ['plate-tectonics', 'subduction', 'ring-of-fire', 'divergent', 'transform'],
    layers: ['tectonics'],
  },
  divergent: {
    title: 'Divergent boundaries',
    kind: 'boundary',
    body: 'Plates moving apart. Magma wells up to fill the gap and makes new crust, usually along mid-ocean ridges, sometimes on land as a rift valley.',
    points: ['The Mid-Atlantic Ridge; Iceland sits on top of it.', 'The East African Rift is a continent beginning to split.'],
    related: ['plate-tectonics', 'convergent', 'transform'],
    layers: ['tectonics'],
    nodeId: 'feat_east_african_rift',
  },
  transform: {
    title: 'Transform boundaries',
    kind: 'boundary',
    body: 'Plates sliding past each other sideways. No crust is made or destroyed, but the plates lock and slip, causing strong shallow earthquakes.',
    points: ['The San Andreas Fault in California.'],
    related: ['plate-tectonics', 'convergent', 'divergent'],
    layers: ['tectonics'],
  },
  subduction: {
    title: 'Subduction',
    kind: 'system',
    body: 'A heavier ocean plate dives beneath another plate into the mantle. Water driven out of the sinking slab melts the rock above, feeding chains of explosive volcanoes; the locked contact produces the largest earthquakes.',
    related: ['convergent', 'ring-of-fire', 'tsunami'],
    layers: ['tectonics'],
  },
  'ring-of-fire': {
    title: 'Pacific Ring of Fire',
    kind: 'hazard',
    body: 'A horseshoe of trenches, volcanoes and earthquake zones around the Pacific, where the Pacific Plate and its neighbours sink under the plates around them. It holds most of the world’s active volcanoes.',
    points: ['Plates involved include the Pacific, Nazca, Cocos, Juan de Fuca, Philippine Sea, North American, South American, Eurasian and Australian plates.', 'Japan builds light, flexible timber houses and has strict quake codes because of it.'],
    related: ['plate-PA', 'plate-NZ', 'plate-CO', 'plate-PS', 'plate-JF', 'subduction', 'tsunami'],
    layers: ['tectonics'],
    flyTo: [15, 160, 3.4],
  },
  tsunami: {
    title: 'Tsunamis',
    kind: 'hazard',
    body: 'Long sea waves set off when the sea floor suddenly moves, usually in a big subduction earthquake. In deep water they are low and fast; near the coast they slow down and pile up into walls of water.',
    points: ['2004 Indian Ocean tsunami: the Indian Plate slipped under the Burma Plate off Sumatra.', '2011 Tōhoku, Japan.'],
    related: ['subduction', 'ring-of-fire', 'plate-BU'],
    layers: ['tectonics'],
  },
};

/** Notes for plates students meet in exams; the rest get a generic entry with their neighbours. */
const PLATE_NOTES: Record<string, { title?: string; body: string; flyTo?: [number, number, number?] }> = {
  IN: { title: 'Indian Plate', body: 'Carries peninsular India. Moving north at about 5 cm a year, it is still pushing into Eurasia, which raised the Himalaya and causes earthquakes along the mountain front.', flyTo: [20, 78, 2.6] },
  EU: { title: 'Eurasian Plate', body: 'The great plate under Europe and most of Asia. India and Arabia push into its southern edge; the Pacific and Philippine Sea plates sink beneath its eastern edge at Japan.' },
  PA: { title: 'Pacific Plate', body: 'The largest plate, almost all ocean floor. It sinks under its neighbours all around its edge, which makes the Ring of Fire. Hawaii sits in its middle, over a hotspot.', flyTo: [10, -160, 3.4] },
  NZ: { title: 'Nazca Plate', body: 'An ocean plate off western South America that sinks beneath the continent. Its subduction raised the Andes and causes Chile’s great earthquakes.', flyTo: [-20, -85, 2.8] },
  CO: { title: 'Cocos Plate', body: 'A small ocean plate sinking under Central America and Mexico, feeding its line of volcanoes.', flyTo: [10, -95, 2.6] },
  PS: { title: 'Philippine Sea Plate', body: 'An ocean plate between the Pacific and Eurasia. It sinks under Japan and Taiwan on one side, while the Pacific sinks beneath it at the Mariana Trench, the deepest place on Earth.', flyTo: [20, 135, 2.6] },
  JF: { title: 'Juan de Fuca Plate', body: 'A small plate sinking under the north-west USA and Canada, feeding the Cascade volcanoes such as Mount St Helens.', flyTo: [46, -128, 2.4] },
  AU: { title: 'Australian Plate', body: 'Carries Australia. Joined with the Indian Plate in many textbooks (the Indo-Australian Plate). Its northern edge sinks under Indonesia.' },
  SU: { title: 'Sunda Plate', body: 'Carries most of Southeast Asia: Indochina, Malaysia, Sumatra, Java and Borneo. The Australian and Indian plates sink beneath it along the Sunda Trench, making Indonesia’s volcanoes.' },
  BU: { title: 'Burma Plate', body: 'A sliver plate under the Andaman and Nicobar Islands and western Myanmar. The Indian Plate slipping beneath it caused the 2004 Indian Ocean earthquake and tsunami.', flyTo: [10, 94, 2.4] },
  AR: { title: 'Arabian Plate', body: 'Carries Arabia, moving away from Africa (opening the Red Sea) and pushing into Iran, where it raised the Zagros mountains.' },
  AF: { title: 'African Plate', body: 'Carries most of Africa. In the east it is slowly splitting along the East African Rift.' },
  SO: { title: 'Somali Plate', body: 'East Africa beyond the Rift Valley: a plate that is pulling away from the rest of Africa.' },
  NA: { title: 'North American Plate', body: 'Carries North America, Greenland and part of Siberia. The Pacific slides past it along the San Andreas Fault.' },
  SA: { title: 'South American Plate', body: 'Carries South America. The Nazca Plate sinks beneath its western edge; the Mid-Atlantic Ridge is its eastern edge.' },
  AN: { title: 'Antarctic Plate', body: 'Carries Antarctica and the surrounding ocean floor, ringed almost entirely by spreading ridges.' },
  CA: { title: 'Caribbean Plate', body: 'Under the Caribbean Sea and Central America’s eastern side; its edges give the volcanoes of the Lesser Antilles.' },
  OK: { title: 'Okhotsk Plate', body: 'Under northern Japan, Sakhalin and the Sea of Okhotsk. The Pacific Plate sinking beneath it caused the 2011 Tōhoku earthquake.' },
};

function plateTitle(code: string, name: string) {
  return PLATE_NOTES[code]?.title ?? `${name} Plate`;
}

let plateNames: Record<string, string> = {};
/** Called once plates.json has loaded, so plate entries and links have names. */
export function setPlateNames(names: Record<string, string>) {
  plateNames = names;
}

export function plateName(code: string): string {
  return plateTitle(code, plateNames[code] ?? code);
}

const BOUNDARY_WORD = { convergent: 'colliding', divergent: 'pulling apart', transform: 'sliding past' } as const;

/* Where each hand-written system is taught: NCERT Class XI Fundamentals of Physical Geography,
   chapters checked by searching the 2026-27 reprint PDFs for the term (17 Dec 2026). */
const NCERT_CHAPTER: Record<number, string> = {
  3: 'Ch. 3 Interior of the Earth (earthquakes and tsunamis)',
  4: 'Ch. 4 Distribution of Oceans and Continents',
  6: 'Ch. 6 Landforms and their Evolution',
  8: 'Ch. 8 Solar Radiation, Heat Balance and Temperature',
  9: 'Ch. 9 Atmospheric Circulation and Weather Systems',
  10: 'Ch. 10 Water in the Atmosphere',
  11: 'Ch. 11 World Climate and Climate Change',
  12: 'Ch. 12 Water (Oceans)',
};
const SYSTEM_CHAPTERS: Record<string, number[]> = {
  latitude: [8],
  itcz: [9],
  'convectional-rain': [10],
  'hadley-cell': [9],
  'subtropical-high': [9],
  westerlies: [9],
  'polar-easterlies': [9],
  coriolis: [9],
  monsoon: [9, 11],
  'orographic-rain': [10],
  'rain-shadow': [10],
  continentality: [8],
  altitude: [8],
  'cold-current': [12],
  'warm-current': [12],
  'el-nino': [9],
  'temperate-cyclones': [9],
  'tropical-cyclone': [9],
  permafrost: [11],
  'river-floodplain': [6],
  'tides-deltas': [6],
  'plate-tectonics': [4],
  convergent: [4],
  divergent: [4],
  transform: [4],
  subduction: [4],
  tsunami: [3],
};
function ncertSources(id: string): ConceptSource[] | undefined {
  if (AGENCY_SOURCES[id]) return AGENCY_SOURCES[id];
  const ch = SYSTEM_CHAPTERS[id];
  if (!ch) return undefined;
  return ch.map((n) => ({
    title: `NCERT, Fundamentals of Physical Geography (Class XI), ${NCERT_CHAPTER[n]}`,
    url: ncertFpgPdf(n),
  }));
}

export function getConcept(id: string, boundaries?: GeodataTectonicBoundary[] | null): Concept | null {
  const s = SYSTEMS[id];
  if (s) return { id, ...s, sources: s.sources ?? ncertSources(id) };
  const kb = KB_BY_ID.get(id);
  if (kb) return kb;
  if (id.startsWith('biome-')) {
    const b = BIOME_BY_NUM[Number(id.slice(6))];
    if (!b) return null;
    return {
      id,
      title: b.name,
      kind: 'biome',
      body: b.climate,
      points: [`Where: ${b.where}`, ...(b.india ? [`In India: ${b.india}`] : []), `What grows: ${b.grows}`, `Exam hook: ${b.examHook}`],
      related: b.systems,
      layers: b.layers,
    };
  }
  if (id.startsWith('plate-')) {
    const code = id.slice(6);
    const name = plateNames[code];
    if (!name && !PLATE_NOTES[code]) return null;
    const note = PLATE_NOTES[code];
    // Neighbours and how they meet, from the plate-boundary data
    const meets = new Map<string, Set<string>>();
    for (const b of boundaries ?? []) {
      const m = /^([A-Z]{2})[-\\/]([A-Z]{2})$/.exec(b.name);
      if (!m) continue;
      const other = m[1] === code ? m[2] : m[2] === code ? m[1] : null;
      if (!other) continue;
      const set = meets.get(other) ?? new Set<string>();
      set.add(b.type);
      meets.set(other, set);
    }
    const points = [...meets.entries()]
      .sort((a, b) => plateName(a[0]).localeCompare(plateName(b[0])))
      .map(([o, types]) => `Meets the ${plateName(o)}: ${[...types].map((t) => BOUNDARY_WORD[t as keyof typeof BOUNDARY_WORD] ?? t).join(', ')}.`);
    const types = new Set([...meets.values()].flatMap((t) => [...t]));
    const extra = KB_PLATE.get(code);
    const kin = PLATE_KINEMATICS_BY_CODE[code];
    const kinPoints = kin
      ? [
          `NNR-MORVEL56 motion: ${kin.speedMmYr} mm/yr RMS (${kin.direction}) · PB2002 ${kin.tier} plate.`,
          `Boundary classes: ${kin.neighboursAndClasses}.`,
          `Key landforms & hazards: ${kin.keyLandformAndHazard}.`,
        ]
      : [];
    const related = [...[...meets.keys()].map((o) => `plate-${o}`), ...[...types].filter((t) => t in SYSTEMS), 'plate-tectonics'];
    for (const r of extra?.related ?? []) if (!related.includes(r) && r !== id) related.push(r);
    return {
      id,
      title: plateTitle(code, name ?? kin?.name ?? code),
      kind: 'plate',
      body: note?.body ?? extra?.body ?? `${kin?.name ?? name ?? code} Plate (${kin?.tier ?? 'PB2002'} tier), drifting ${kin ? `${kin.speedMmYr} mm/yr ${kin.direction}` : ''} within the 52-plate PB2002 global kinematic network.`,
      points: [...kinPoints, ...(extra?.points ?? []), ...points],
      related,
      layers: ['tectonics'],
      flyTo: note?.flyTo ?? extra?.flyTo,
      examAngle: extra?.examAngle,
      sources: extra?.sources ?? [{ title: 'Bird (2003) PB2002 & Argus et al. (2011) NNR-MORVEL56', year: 2011 }],
    };
  }
  const cat = CATALOG_CONCEPTS.get(id);
  if (cat) return cat;
  return null;
}

const CATALOG_CONCEPTS = new Map<string, Concept>();

for (const crop of VERIFIED_CROPS_MATRIX) {
  if (KB_BY_ID.has(crop.id)) continue;
  CATALOG_CONCEPTS.set(crop.id, {
    id: crop.id,
    title: `${crop.name}: agro-climatic belt`,
    kind: 'crop',
    body: `${crop.name} grows across ${crop.soil} regions with ${crop.tempC} temperature and ${crop.rainCm} rainfall (${crop.indiaSeason}). Global top producers: ${crop.globalTop.join(', ')}.`,
    points: [
      `India standing: ${crop.indiaStanding}`,
      `Top Indian states: ${crop.indiaTopStates}`,
      `Frost tolerance: ${crop.frostTolerance}`,
    ],
    related: crop.enablingSystems,
    layers: ['wind_belts', 'rivers_basins'],
    sources: [{ title: crop.sourceNote, year: 2025 }],
  });
}

for (const lf of CORE_60_LANDFORMS) {
  const id = `landform-${lf.id}`;
  CATALOG_CONCEPTS.set(id, {
    id,
    title: `${lf.name} (${lf.geneticType})`,
    kind: 'place',
    body: lf.processChain,
    related: ['plate-tectonics', 'orographic-rain'],
    layers: ['relief_bathymetry', 'tectonics'],
    flyTo: [lf.lat, lf.lon, 2.3],
    sources: [{ title: 'NCERT Physical Geography / USGS / NASA Earth Observatory Synthesis', year: 2025 }],
  });
}

for (const seg of RING_OF_FIRE_SEGMENTS) {
  const id = `rof-${seg.id}`;
  CATALOG_CONCEPTS.set(id, {
    id,
    title: `Ring of Fire · ${seg.segment}`,
    kind: 'hazard',
    body: `Subduction geometry: ${seg.plates} along ${seg.trenchDepth}, feeding the ${seg.volcanicArc} volcanic chain.`,
    points: [`Largest recorded earthquake: ${seg.largestQuake}`, `Major historical eruption: ${seg.largestEruption}`],
    related: ['ring-of-fire', 'subduction', 'tsunami'],
    layers: ['tectonics'],
    sources: [{ title: 'USGS / Bird (2003) PB2002 Subduction Segments', year: 2025 }],
  });
}

for (const haz of INDIA_AND_GLOBAL_HAZARDS) {
  CATALOG_CONCEPTS.set(haz.id, {
    id: haz.id,
    title: haz.name,
    kind: 'hazard',
    body: `${haz.keyFacts} ${haz.updateNote}`,
    related: ['plate-tectonics', 'tropical-cyclone', 'tsunami'],
    layers: ['tectonics', 'wind_belts'],
    sources: [{ title: haz.primarySource, year: 2026 }],
  });
}

for (const cp of CHOKEPOINTS_AND_CORRIDORS) {
  CATALOG_CONCEPTS.set(cp.id, {
    id: cp.id,
    title: cp.name,
    kind: 'place',
    body: `${cp.connects}. Throughput/scale: ${cp.metric}. ${cp.geopoliticalNote}`,
    related: ['ocean-gyre', 'monsoon'],
    layers: ['historical_chokepoints', 'ocean_currents'],
    flyTo: [cp.lat, cp.lon, 2.4],
    sources: [{ title: 'EIA / MEA Strategic Corridors & Maritime Chokepoints Register', year: 2026 }],
  });
}

const KNOWN_PLATE_CODES = ALL_52_PLATES.map((p) => p.code);

/** Everything the search box can find in the glossary. */
export function conceptIndex(): { id: string; title: string; kind: ConceptKind }[] {
  const plateCodes = Object.keys(plateNames).length > 0 ? Object.keys(plateNames) : KNOWN_PLATE_CODES;
  return [
    ...Object.entries(SYSTEMS).map(([id, s]) => ({ id, title: s.title, kind: s.kind })),
    ...BIOMES.map((b) => ({ id: `biome-${b.num}`, title: b.name, kind: 'biome' as const })),
    ...plateCodes.map((code) => ({ id: `plate-${code}`, title: plateName(code), kind: 'plate' as const })),
    ...[...KB_BY_ID.values()].map((c) => ({ id: c.id, title: c.title, kind: c.kind })),
    ...[...CATALOG_CONCEPTS.values()].map((c) => ({ id: c.id, title: c.title, kind: c.kind })),
  ];
}

export function conceptTitle(id: string): string {
  return (
    SYSTEMS[id]?.title ??
    KB_BY_ID.get(id)?.title ??
    CATALOG_CONCEPTS.get(id)?.title ??
    (id.startsWith('biome-') ? BIOME_BY_NUM[Number(id.slice(6))]?.short : null) ??
    (id.startsWith('plate-') ? plateName(id.slice(6)) : id)
  );
}
