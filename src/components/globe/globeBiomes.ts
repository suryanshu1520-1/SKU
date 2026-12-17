/**
 * Biomes: the climate made visible. Each of the 14 WWF/RESOLVE biomes is explained as the
 * meeting point of the systems the globe already draws (pressure belts, winds, currents,
 * mountains, latitude, height), plus what grows there and why.
 *
 * Map data: public/assets/globe/biomes.png (R = map class 1-16: the 14 RESOLVE biomes, plus 15 dry scrub and 16 monsoon forest split out of biomes 13 and 1 by ecoregion name; G*256+B = ecoregion index) and
 * biomes.json (ecoregion names), from RESOLVE Ecoregions 2017 (Dinerstein et al.), CC-BY 4.0.
 * Built by scripts/globe/build_biomes.py.
 */
import * as THREE from 'three';
import { loadRaster, rasterTexture, type RasterSampler } from './globeRaster';
import type { EarthSystemLayer as LayerKey } from '../../types/earthSystems';

export interface BiomeDef {
  num: number;
  name: string;
  short: string;
  colour: string;
  /** What the climate is like, in one or two sentences. */
  climate: string;
  /** The systems that make it: concept ids (see globeConcepts.ts). */
  systems: string[];
  /** Layers that show those systems on the globe. */
  layers: LayerKey[];
  where: string;
  india?: string;
  grows: string;
  examHook: string;
  /** For a finer class split out of a RESOLVE biome: that biome's number. */
  parent?: number;
}

export const BIOMES: BiomeDef[] = [
  {
    num: 1,
    name: 'Tropical and subtropical moist broadleaf forests',
    short: 'Tropical moist forest',
    colour: '#2f8a4c',
    climate: 'Hot and wet in every month, with little or no dry season. The forest stays green all year.',
    systems: ['itcz', 'convectional-rain', 'trade-winds', 'orographic-rain', 'warm-current'],
    layers: ['wind_belts', 'orographic'],
    where: 'The Amazon, the Congo basin, Southeast Asia and Indonesia, and the windward slopes of tropical mountains.',
    india: 'The Western Ghats, the North-East and the Andaman and Nicobar Islands.',
    grows: 'Rubber, oil palm, cocoa, spices such as pepper and cardamom, and bananas: crops that want heat and rain all year.',
    examHook: 'Tropical evergreen forests: layered canopy, high biodiversity, and laterite soils leached by heavy rain.',
  },
  {
    num: 2,
    name: 'Tropical and subtropical dry broadleaf forests',
    short: 'Dry forest',
    colour: '#8aa83e',
    climate: 'Warm all year, but most rain comes in one season. Many trees drop their leaves in the dry months.',
    systems: ['monsoon', 'itcz', 'rain-shadow'],
    layers: ['wind_belts', 'orographic'],
    where: 'Peninsular and central India, mainland Southeast Asia, western Madagascar and Mexico’s Pacific coast.',
    india: 'Most of the Deccan plateau and central India: teak and sal country, in the lee of the Western Ghats.',
    grows: 'Cotton on the black soils, millets, pulses and oilseeds. Teak and sal are the timber trees.',
    examHook: 'Tropical deciduous (monsoon) forests are the most widespread forest type in India.',
  },
  {
    num: 3,
    name: 'Tropical and subtropical coniferous forests',
    short: 'Tropical pine',
    colour: '#4f9a6a',
    climate: 'Warm-latitude mountains and uplands with a marked dry season, where pines handle poor soils and fire.',
    systems: ['altitude', 'monsoon'],
    layers: ['relief_bathymetry'],
    where: 'The highlands of Mexico and Central America, the Himalayan foothills, and parts of the Caribbean and Southeast Asia.',
    india: 'Chir pine forests on the Himalayan foothills.',
    grows: 'Timber and pine resin; maize and beans on cleared slopes in Mexico.',
    examHook: 'Chir pine resin (turpentine) is a classic Himalayan forest product.',
  },
  {
    num: 4,
    name: 'Temperate broadleaf and mixed forests',
    short: 'Temperate forest',
    colour: '#79b07a',
    climate: 'Four seasons, with rain spread through the year. Trees such as oak, beech and maple lose their leaves in winter.',
    systems: ['westerlies', 'temperate-cyclones', 'latitude'],
    layers: ['wind_belts'],
    where: 'Western and central Europe, the eastern United States, eastern China, Korea and Japan.',
    india: 'The middle hills of the Himalaya: oak and rhododendron forests.',
    grows: 'Wheat, maize, apples and other temperate fruit, and dairy farming.',
    examHook: 'Brown forest soils. In the Himalaya, temperate forests occur between about 1,500 and 3,000 m.',
  },
  {
    num: 5,
    name: 'Temperate conifer forests',
    short: 'Temperate conifer',
    colour: '#2f7d76',
    climate: 'Cool and often very wet: westerly winds dump rain on the windward side of mountains, where needle-leaved trees thrive.',
    systems: ['westerlies', 'orographic-rain', 'altitude'],
    layers: ['wind_belts', 'orographic'],
    where: 'The Pacific Northwest of North America, the Alps and the high Himalaya.',
    india: 'Deodar, fir and spruce forests of the western Himalaya.',
    grows: 'Timber and, in sheltered valleys, apples and other temperate fruit.',
    examHook: 'Softwoods: easy to work, so they feed the pulp, paper and timber industries.',
  },
  {
    num: 6,
    name: 'Boreal forests and taiga',
    short: 'Taiga',
    colour: '#3f6f86',
    climate: 'Long, bitter winters and short, mild summers in the interiors of the northern continents, far from the sea.',
    systems: ['continentality', 'latitude', 'polar-front'],
    layers: ['wind_belts'],
    where: 'A belt across Siberia, Scandinavia, Canada and Alaska, roughly 50 to 70 degrees north.',
    grows: 'Little farming; it is a timber and pulpwood region, with fur trapping in the past.',
    examHook: 'The largest land biome. Acidic podzol soils, and permafrost in the north.',
  },
  {
    num: 7,
    name: 'Tropical and subtropical grasslands, savannas and shrublands',
    short: 'Savanna',
    colour: '#d6b84a',
    climate: 'A wet summer and a long dry winter, as the rain belt swings north and south across the tropics. Grass with scattered trees, kept open by fire and grazing.',
    systems: ['itcz', 'subtropical-high', 'trade-winds'],
    layers: ['wind_belts'],
    where: 'The Sudan and Sahel belt and East Africa, Brazil’s cerrado, northern Australia and the Llanos.',
    grows: 'Maize, sorghum, groundnuts and cattle; Brazil’s cerrado is now a major soybean region.',
    examHook: '"Sudan type" climate: the home of Africa’s great herds and of the Maasai herders.',
  },
  {
    num: 8,
    name: 'Temperate grasslands, savannas and shrublands',
    short: 'Steppe and prairie',
    colour: '#c4c27a',
    climate: 'Too dry for forest, too wet for desert: continental interiors and rain-shadow plains with hot summers and cold winters.',
    systems: ['continentality', 'rain-shadow', 'westerlies'],
    layers: ['wind_belts', 'orographic'],
    where: 'The Prairies of North America, the steppes of Eurasia, the Pampas, the South African veld and the Australian downs.',
    grows: 'Wheat and maize on deep black soils, and cattle. These are the "granaries of the world".',
    examHook: 'Chernozem (black earth) soils. Know the local names: prairie, steppe, pampas, veld, downs.',
  },
  {
    num: 9,
    name: 'Flooded grasslands and savannas',
    short: 'Flooded grassland',
    colour: '#5fb3b8',
    climate: 'Low, flat land that floods each wet season and dries out in the dry season.',
    systems: ['monsoon', 'river-floodplain'],
    layers: ['rivers_basins'],
    where: 'The Pantanal, the Sudd on the White Nile, the Okavango delta and the Rann of Kutch.',
    india: 'The Rann of Kutch: salt flats that flood with seawater and rain in the monsoon.',
    grows: 'Rice in floodplains, cattle grazing in the dry season, and salt pans in the Rann.',
    examHook: 'Wetlands and Ramsar sites: the Rann is home to the wild ass and flamingo breeding grounds.',
  },
  {
    num: 10,
    name: 'Montane grasslands and shrublands',
    short: 'Mountain grassland',
    colour: '#b49a7e',
    climate: 'High above the treeline: cold, thin air, strong sunshine and wind. Temperature falls about 6.5 °C for every kilometre of height.',
    systems: ['altitude', 'rain-shadow'],
    layers: ['relief_bathymetry', 'orographic'],
    where: 'The Tibetan plateau, the high Andes, the Ethiopian highlands and alpine meadows worldwide.',
    india: 'Alpine meadows (bugyals and margs) of the high Himalaya, and the cold desert edges of Ladakh.',
    grows: 'Barley and potatoes in the Andes; yak, sheep and llama herding; transhumance in the Himalaya.',
    examHook: 'Transhumance: Gujjars and Bakarwals move their herds up to alpine pastures each summer.',
  },
  {
    num: 11,
    name: 'Tundra',
    short: 'Tundra',
    colour: '#a9b8c4',
    climate: 'Too cold for trees: the ground is frozen most of the year, with a short, cool summer.',
    systems: ['latitude', 'polar-easterlies', 'permafrost'],
    layers: ['wind_belts'],
    where: 'The Arctic coasts of Russia, Canada, Alaska and Greenland, and ice-free parts of Antarctica.',
    grows: 'No crops; mosses, lichens and dwarf shrubs. Reindeer herding by the Sami and Nenets.',
    examHook: 'Permafrost: thawing releases methane, a feedback in climate change.',
  },
  {
    num: 12,
    name: 'Mediterranean forests, woodlands and scrub',
    short: 'Mediterranean',
    colour: '#cf8f4e',
    climate: 'Rain falls in the mild winter; summers are hot and dry. Found on the west coasts of continents, about 30 to 45 degrees from the equator.',
    systems: ['subtropical-high', 'westerlies', 'cold-current'],
    layers: ['wind_belts', 'ocean_currents'],
    where: 'Around the Mediterranean Sea, California, central Chile, the Cape of South Africa and south-western Australia.',
    grows: 'Grapes for wine, olives, citrus, figs and almonds. They suit dry summers and need irrigation where rain is short: California’s almonds rely on it.',
    examHook: 'Why winter rain: in summer the subtropical high moves poleward over these coasts; in winter it retreats and westerly storms arrive.',
  },
  {
    num: 13,
    name: 'Deserts and xeric shrublands: true deserts',
    short: 'Desert',
    colour: '#e8c98f',
    climate: 'Less than about 250 mm of rain a year. Air that sinks, cool water offshore, mountains or sheer distance from the sea keep the rain away.',
    systems: ['subtropical-high', 'cold-current', 'rain-shadow', 'continentality'],
    layers: ['wind_belts', 'ocean_currents', 'orographic'],
    where: 'The Sahara, Arabia, the Thar, the Atacama, the Namib, the Gobi and Taklamakan, and inland Australia.',
    india: 'The Thar in Rajasthan, and the cold desert of Ladakh behind the Himalaya.',
    grows: 'Dates in oases, and bajra and pulses in the Thar. With canal water, wheat and cotton (the Indira Gandhi Canal).',
    examHook: 'Four routes to a desert: the subtropical high (Sahara, Thar), a cold current (Atacama, Namib), a rain shadow (Patagonia, Ladakh) and distance from the sea (Gobi).',
  },
  {
    num: 14,
    name: 'Mangroves',
    short: 'Mangroves',
    colour: '#c25b8f',
    climate: 'Warm tropical coasts where tides mix salt and fresh water in deltas and lagoons.',
    systems: ['tides-deltas', 'warm-current'],
    layers: ['rivers_basins'],
    where: 'The Sundarbans, the coasts of Indonesia, Malaysia, Brazil and West Africa, and northern Australia.',
    india: 'The Sundarbans (Ganga–Brahmaputra delta), Bhitarkanika, Pichavaram, the Godavari–Krishna delta and the Andamans.',
    grows: 'Fisheries and shrimp, honey and timber; the forest itself is a barrier against cyclone storm surges.',
    examHook: 'Sundarbans: the largest mangrove forest in the world and home of the Royal Bengal tiger.',
  },
  {
    num: 15,
    parent: 13,
    name: 'Deserts and xeric shrublands: dry scrub and thorn forest',
    short: 'Dry scrub and thorn forest',
    colour: '#c9a86a',
    climate: 'Semi-arid rather than desert: a short, unreliable rainy season and a long dry one. Rain shadows and the edges of the subtropical highs make it.',
    systems: ['rain-shadow', 'monsoon', 'subtropical-high'],
    layers: ['orographic', 'wind_belts'],
    where: 'Inland Deccan and the Aravallis, the Karoo in South Africa, the matorral of Mexico, the shrub steppe of the Great Basin and the mulga of Australia.',
    india: 'The Deccan thorn scrub of interior Maharashtra, Karnataka, Telangana and Andhra Pradesh, in the rain shadow of the Western Ghats, and the Aravalli and north-western thorn scrub of Rajasthan, Gujarat and Haryana.',
    grows: 'Thorny trees and shrubs such as babul (acacia), ber and khejri, with grasses. Farming is mostly rain-fed: jowar, bajra, pulses and oilseeds, and cotton on the black soils; sugarcane only with irrigation.',
    examHook: 'RESOLVE files these with deserts because they are dry for most of the year; NCERT calls the Indian ones tropical thorn forests. Maharashtra is not a desert: its interior is semi-arid scrub because it lies in the rain shadow of the Western Ghats.',
  },
  {
    num: 16,
    parent: 1,
    name: 'Tropical and subtropical moist broadleaf forests: moist deciduous (monsoon) forest',
    short: 'Monsoon forest',
    colour: '#5c9a45',
    climate: 'Plenty of rain, but nearly all of it in the monsoon months; trees shed their leaves in the dry season to save water.',
    systems: ['monsoon', 'itcz'],
    layers: ['wind_belts'],
    where: 'The Gangetic plains, the eastern Deccan and the slopes of the Western Ghats in India, and lowland Myanmar, Thailand and Laos.',
    india: 'The Upper and Lower Gangetic plains, the East Deccan (Odisha, Chhattisgarh, Jharkhand) and the moist deciduous belts of the Western Ghats.',
    grows: 'Sal and teak are the timber trees. Most of the original forest on the plains was cleared long ago for rice, wheat, sugarcane and, in Bengal, jute.',
    examHook: 'NCERT\'s tropical moist deciduous forest: the commonest forest type in India, leafless for a few weeks before the monsoon.',
  },
];

/**
 * Named examples to label on the map, one or more per biome. Each point was checked
 * against the biome raster (see globe-knowledge.test.ts), so a label never sits on the
 * wrong colour.
 */
export const BIOME_REGIONS: { name: string; lat: number; lon: number; biome: number }[] = [
  { name: 'Amazon rainforest', lat: -4, lon: -63, biome: 1 },
  { name: 'Congo rainforest', lat: 0, lon: 22, biome: 1 },
  { name: 'Borneo rainforest', lat: 0.5, lon: 114, biome: 1 },
  { name: 'Western Ghats rainforest', lat: 12, lon: 75.5, biome: 1 },
  { name: 'Deccan dry forest', lat: 19, lon: 78, biome: 2 },
  { name: 'Deccan thorn scrub', lat: 19.5, lon: 76, biome: 15 },
  { name: 'Karoo scrub', lat: -31.5, lon: 22, biome: 15 },
  { name: 'Gangetic monsoon forest', lat: 26.5, lon: 82, biome: 16 },
  { name: 'Mexican pine-oak forest', lat: 20, lon: -102, biome: 3 },
  { name: 'European broadleaf forest', lat: 50, lon: 10, biome: 4 },
  { name: 'Appalachian forest', lat: 38, lon: -82, biome: 4 },
  { name: 'Pacific Northwest conifers', lat: 47, lon: -122, biome: 5 },
  { name: 'Siberian taiga', lat: 62, lon: 105, biome: 6 },
  { name: 'Canadian boreal forest', lat: 56, lon: -95, biome: 6 },
  { name: 'Serengeti savanna', lat: -2.5, lon: 35, biome: 7 },
  { name: 'Sahel', lat: 13, lon: 10, biome: 7 },
  { name: 'Cerrado', lat: -14, lon: -48, biome: 7 },
  { name: 'Northern Australian savanna', lat: -16, lon: 134, biome: 7 },
  { name: 'Great Plains', lat: 40, lon: -100, biome: 8 },
  { name: 'Pampas', lat: -35, lon: -61, biome: 8 },
  { name: 'Kazakh steppe', lat: 51, lon: 70, biome: 8 },
  { name: 'Patagonian steppe', lat: -46, lon: -69, biome: 8 },
  { name: 'Pantanal', lat: -17.5, lon: -57, biome: 9 },
  { name: 'Okavango Delta', lat: -19.3, lon: 22.8, biome: 9 },
  { name: 'Tibetan Plateau', lat: 33, lon: 88, biome: 10 },
  { name: 'Ethiopian Highlands', lat: 9, lon: 39, biome: 10 },
  { name: 'Arctic tundra', lat: 70, lon: -110, biome: 11 },
  { name: 'Siberian tundra', lat: 71, lon: 140, biome: 11 },
  { name: 'Mediterranean scrub', lat: 37.5, lon: 15, biome: 12 },
  { name: 'California chaparral', lat: 36, lon: -120, biome: 12 },
  { name: 'Sahara', lat: 23, lon: 12, biome: 13 },
  { name: 'Arabian Desert', lat: 22, lon: 47, biome: 13 },
  { name: 'Kalahari', lat: -23, lon: 22, biome: 15 },
  { name: 'Taklamakan', lat: 39, lon: 83, biome: 13 },
  { name: 'Simpson Desert', lat: -25, lon: 137, biome: 13 },
  { name: 'Central Ranges scrub', lat: -25, lon: 132, biome: 15 },
  { name: 'Sundarbans mangroves', lat: 21.9, lon: 89.2, biome: 14 },
];

export const BIOME_BY_NUM: Record<number, BiomeDef> = Object.fromEntries(BIOMES.map((b) => [b.num, b]));

/* ------------------------------------------------------------------ */
/* Data: lookup image + names                                          */
/* ------------------------------------------------------------------ */

export interface BiomeData {
  width: number;
  height: number;
  eco: [string, number, string][];
  texture: THREE.Texture;
  /** One-pixel lookups into biomes.png, so a hover or a tap never decodes the whole map. */
  raster: RasterSampler;
}

let biomePromise: Promise<BiomeData> | null = null;

export function loadBiomes(): Promise<BiomeData> {
  if (!biomePromise) {
    const names = fetch('/assets/globe/biomes.json').then((r) => {
      if (!r.ok) throw new Error(`biomes.json ${r.status}`);
      return r.json() as Promise<{ eco: [string, number, string][] }>;
    });
    biomePromise = Promise.all([loadRaster('/assets/globe/biomes.png'), names]).then(([raster, { eco }]) => ({
      width: raster.width,
      height: raster.height,
      eco,
      texture: rasterTexture(raster),
      raster,
    }));
    biomePromise.catch(() => {
      biomePromise = null;
    });
  }
  return biomePromise;
}

/** The biome and ecoregion under a point, or null at sea / on ice. */
export function biomeAt(data: BiomeData | null, lat: number, lon: number): { biome: BiomeDef; ecoregion: string; realm: string } | null {
  if (!data) return null;
  const [b, g, bl] = data.raster.at(lat, lon);
  const eco = g * 256 + bl;
  const biome = BIOME_BY_NUM[b];
  if (!biome) return null;
  const e = data.eco[eco - 1];
  return { biome, ecoregion: e?.[0] ?? '', realm: e?.[2] ?? '' };
}

/** 32 x 1 colour table: class n at texel n. Alpha carries "focus" (1 = full, low = faded). */
const BIOME_LUT_SIZE = 32;

export function makeBiomeLut(): THREE.DataTexture {
  const data = new Uint8Array(BIOME_LUT_SIZE * 4);
  const tex = new THREE.DataTexture(data, BIOME_LUT_SIZE, 1, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  // Raw values, like the relief imagery it is mixed with: tagging it sRGB squared every
  // colour on the way in (the planet never converts back), crushing dark greens to black
  tex.colorSpace = THREE.NoColorSpace;
  paintBiomeLut(tex, 0);
  return tex;
}

export function paintBiomeLut(tex: THREE.DataTexture, focus: number) {
  const data = tex.image.data as Uint8Array;
  data.fill(0);
  for (const b of BIOMES) {
    const c = new THREE.Color(b.colour);
    const i = b.num * 4;
    data[i] = Math.round(c.r * 255);
    data[i + 1] = Math.round(c.g * 255);
    data[i + 2] = Math.round(c.b * 255);
    data[i + 3] = focus === 0 || focus === b.num ? 255 : 46;
  }
  tex.needsUpdate = true;
}

export const BIOME_GLSL_HEAD = /* glsl */ `
uniform sampler2D uBiomeTex;
uniform sampler2D uBiomeLut;
uniform vec2 uBiomeSize;
uniform float uBiomeMix;
uniform float uBiomeHover;
uniform float uBiomeFocusOn;
uniform float uBiomeTime;
`;

/**
 * Paints the land in its biome colour. The colour is flat and true to the legend: the
 * satellite image only adds a little texture, so dark rainforest does not turn black.
 * A chosen biome stays in full colour and breathes slowly; the rest fade to grey.
 * The biome under the pointer brightens, and peeks through even when faded.
 */
export const BIOME_GLSL_BODY = /* glsl */ `
if (uBiomeMix > 0.001) {
  vec3 bg = normalize(vGlobePos);
  vec2 buv = vec2(atan(-bg.z, bg.x) / (2.0 * PI) + 0.5, 0.5 + asin(clamp(bg.y, -1.0, 1.0)) / PI);
  // The raster holds biome ids, which cannot be filtered; blend the colours of the four
  // nearest cells instead, so edges are soft rather than stair-stepped when zoomed in
  vec2 bsz = uBiomeSize;
  vec2 bst = buv * bsz - 0.5;
  vec2 bf = smoothstep(0.0, 1.0, fract(bst));
  vec2 b0 = (floor(bst) + 0.5) / bsz;
  vec4 bacc = vec4(0.0);
  float bw = 0.0;
  float bh = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(float(k - (k / 2) * 2), float(k / 2));
    float wk = mix(1.0 - bf.x, bf.x, o.x) * mix(1.0 - bf.y, bf.y, o.y);
    float id = floor(texture2D(uBiomeTex, b0 + o / bsz).r * 255.0 + 0.5);
    if (id > 0.5) {
      bacc += texture2D(uBiomeLut, vec2((id + 0.5) / 32.0, 0.5)) * wk;
      bw += wk;
      bh += abs(id - uBiomeHover) < 0.5 ? wk : 0.0;
    }
  }
  if (bw > 0.001) {
    vec4 bc = bacc / bw;
    float hov = bh / bw;
    // Coasts: ease the colour out where the cells around are partly sea
    float bcov = smoothstep(0.0, 0.6, bw);
    float blum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    // A light touch of the imagery's texture, within a narrow band so no biome goes dark
    vec3 vivid = bc.rgb * mix(0.88, 1.1, smoothstep(0.04, 0.45, blum));
    // Lit: 1 for the chosen biome (or every biome when none is chosen), 0 when faded
    float lit = max(smoothstep(0.3, 0.95, bc.a), hov * 0.75);
    float breathe = uBiomeFocusOn * (0.5 + 0.5 * sin(uBiomeTime * 1.7));
    // A chosen biome lifts a little and breathes; the one under the pointer brightens
    vivid *= 1.0 + (0.1 + 0.14 * breathe) * uBiomeFocusOn * lit + 0.16 * hov;
    vec3 faded = vec3(blum * (0.5 - 0.15 * uBiomeFocusOn) + 0.05);
    vec3 col = mix(faded, vivid, lit);
    diffuseColor.rgb = mix(diffuseColor.rgb, col, uBiomeMix * mix(0.78, 0.95, lit) * bcov);
  }
}
`;
