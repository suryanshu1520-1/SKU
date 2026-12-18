import type { LicenceClass } from '../../types/earthSystems';

export type DepictionToolKey =
  | 'living_flow'
  | 'sail_it_yourself'
  | 'phase_dial'
  | 'air_curtain'
  | 'event_replay'
  | 'heat_and_pulse'
  | 'tipping_board'
  | 'orbit_sandbox';

export const DEPICTION_TOOL_KEYS: readonly DepictionToolKey[] = [
  'living_flow',
  'sail_it_yourself',
  'phase_dial',
  'air_curtain',
  'event_replay',
  'heat_and_pulse',
  'tipping_board',
  'orbit_sandbox',
];

export interface DepictionToolDatasetRef {
  name: string;
  licence_status: LicenceClass;
  attribution_text?: string;
  bundled_in_repo: boolean;
  source_id: string;
}

export interface DepictionToolSpec {
  key: DepictionToolKey;
  name: string;
  summary: string;
  primary_datasets: DepictionToolDatasetRef[];
  controls: string[];
  licence_notes: string;
}

/**
 * Eight reusable globe depiction engines powering all 87 Earth phenomena
 * (docs/globe/GLOBE_DEPTH_ROADMAP.md §5).
 */
export const DEPICTION_TOOLS: Record<DepictionToolKey, DepictionToolSpec> = {
  living_flow: {
    key: 'living_flow',
    name: 'Living Flow',
    summary:
      'Particles streaming on real monthly climatological wind and ocean-current fields, allowing the month slider to reverse the Somali Current and South Asian monsoon in front of the student.',
    primary_datasets: [
      {
        name: 'NOAA PSL NCEP/NCAR Reanalysis 1 Monthly Surface & 250 hPa Winds (1991–2020 LTM)',
        licence_status: 'public_domain',
        bundled_in_repo: true,
        source_id: 'src_ncep_winds_ltm',
      },
      {
        name: 'Copernicus Marine Service Global Ocean Physics Reanalysis (manifest reference)',
        licence_status: 'cc_by',
        attribution_text: 'Generated using E.U. Copernicus Marine Service Information',
        bundled_in_repo: false,
        source_id: 'src_ph_copernicus_marine_phy',
      },
      {
        name: 'Copernicus C3S ERA5 Monthly Reanalysis (manifest reference)',
        licence_status: 'cc_by',
        attribution_text: 'Generated using Copernicus Climate Change Service information (ERA5, CC BY 4.0)',
        bundled_in_repo: false,
        source_id: 'src_ph_era5_copernicus',
      },
    ],
    controls: ['month_slider', 'layer_toggle_wind_vs_current', 'particle_density', 'region_focus'],
    licence_notes:
      'Bundled 5° wind and ocean-wind manifest uses U.S. Public Domain NCEP/NCAR Reanalysis 1; ERA5 and Copernicus Marine are CC BY attribution-only manifests.',
  },
  sail_it_yourself: {
    key: 'sail_it_yourself',
    name: 'Sail It Yourself',
    summary:
      'Interactive caravel and dhow heading simulator on real monthly wind fields so learners discover the Atlantic volta do mar and the Arabian Sea monsoon crossings.',
    primary_datasets: [
      {
        name: 'NOAA PSL NCEP/NCAR Reanalysis 1 Monthly Surface Winds (1991–2020 LTM)',
        licence_status: 'public_domain',
        bundled_in_repo: true,
        source_id: 'src_ncep_winds_ltm',
      },
    ],
    controls: ['heading_compass', 'departure_month', 'tack_or_heave_to', 'wake_loop_overlay'],
    licence_notes:
      'Uses bundled U.S. Government Public Domain NCEP/NCAR surface wind climatology and public-domain/cited historical voyage logs.',
  },
  phase_dial: {
    key: 'phase_dial',
    name: 'Phase Dial',
    summary:
      'Circular climate-mode dial cycling ENSO, El Niño Modoki, IOD, MJO (Phases 1–8), PDO, NAO/AO, SAM, and QBO to reveal sea-surface temperature shifts and Indian monsoon response.',
    primary_datasets: [
      {
        name: 'NOAA CPC ONI / Niño-3.4 & RONI Monthly Series (1950–2025)',
        licence_status: 'public_domain',
        bundled_in_repo: true,
        source_id: 'src_ph_noaa_cpc_ensofaq',
      },
      {
        name: 'NOAA CPC AAO (SAM), NAO, AO & MJO Indices',
        licence_status: 'public_domain',
        bundled_in_repo: false,
        source_id: 'src_ph_noaa_cpc_aao',
      },
      {
        name: 'NASA GSFC QBO Stratospheric Wind Series',
        licence_status: 'cc0',
        bundled_in_repo: false,
        source_id: 'src_ph_nasa_gsfc_qbo',
      },
    ],
    controls: ['enso_phase_dial', 'iod_phase_dial', 'mjo_phase_1_to_8', 'extended_mode_selector'],
    licence_notes:
      'Paid-tier safe via NOAA Public Domain and NASA CC0 series. Australian BoM IOD/SAM and RAPID AMOC raw series are strictly excluded.',
  },
  air_curtain: {
    key: 'air_curtain',
    name: 'Air Curtain',
    summary:
      'Vertical atmospheric cross-section pulled up from surface to stratosphere (1000–10 hPa) showing jet-stream jumps across the Himalaya, monsoon troughs, inversions, and polar vortex splits.',
    primary_datasets: [
      {
        name: 'NOAA PSL NCEP/NCAR Reanalysis 1 250 hPa Jet Climatology (5° grid)',
        licence_status: 'public_domain',
        bundled_in_repo: true,
        source_id: 'src_ncep_winds_ltm',
      },
      {
        name: 'Copernicus ERA5 Pressure-Level Reanalysis (manifest reference)',
        licence_status: 'cc_by',
        attribution_text: 'Generated using Copernicus Climate Change Service information (ERA5, CC BY 4.0)',
        bundled_in_repo: false,
        source_id: 'src_ph_era5_copernicus',
      },
    ],
    controls: ['altitude_pressure_slice', 'month_slider', 'transect_longitude', 'inversion_lid_overlay'],
    licence_notes:
      '250 hPa climatology bundled from U.S. Public Domain NCEP/NCAR; pressure-level ERA5 referenced with CC BY 4.0 attribution only.',
  },
  event_replay: {
    key: 'event_replay',
    name: 'Event Replay',
    summary:
      'Time-ladder replay of dated physical and space-weather events—such as the 2023 South Lhonak GLOF, 2022–23 Joshimath subsidence, 2024 Wayanad landslide, cyclone rapid intensification, and the May 2024 G5 storm.',
    primary_datasets: [
      {
        name: 'ISRO / NRSC Satellite Event Summaries (South Lhonak, Wayanad)',
        licence_status: 'india_ndsap',
        bundled_in_repo: false,
        source_id: 'src_ph_isro_south_lhonak',
      },
      {
        name: 'NASA & NOAA SWPC May 2024 Gannon Storm & OVATION Metadata',
        licence_status: 'public_domain',
        bundled_in_repo: false,
        source_id: 'src_ph_nasa_gannon_2024',
      },
    ],
    controls: ['event_timeline_scrubber', 'track_and_hazard_markers', 'source_drawer'],
    licence_notes:
      'Event coordinates and timelines are curated from ISRO/NRSC, IMD, NASA CC0, and NOAA SWPC PD reports; IBTrACS/OISST/Cartosat raw grids are not bundled.',
  },
  heat_and_pulse: {
    key: 'heat_and_pulse',
    name: 'Heat and Pulse',
    summary:
      'Surface thermal, moisture, and oxygen-stress glow showing marine heatwaves, coral bleaching stress, urban heat islands (day vs night), wet-bulb survivability hotspots, hypoxic dead zones, Loo, and IMD heat/cold waves.',
    primary_datasets: [
      {
        name: 'NASA POWER 20-Year Monthly Temperature & Extremes Climatology',
        licence_status: 'public_domain',
        bundled_in_repo: true,
        source_id: 'src_nasa_power_climatology',
      },
      {
        name: 'NOAA Coral Reef Watch & PSL Marine Heatwave Threshold Metadata',
        licence_status: 'public_domain',
        bundled_in_repo: false,
        source_id: 'src_ph_noaa_crw_bleaching',
      },
    ],
    controls: ['day_night_toggle', 'anomaly_threshold_slider', 'wet_bulb_or_sst_mode'],
    licence_notes:
      'Station heat baselines use bundled NASA POWER (PD/CC0); unverified-licence OISST/MODIS/CRW raw rasters are excluded from repo bundles.',
  },
  tipping_board: {
    key: 'tipping_board',
    name: 'Tipping Board',
    summary:
      'Interactive threshold gauges for Earth-system tipping elements (AMOC, permafrost, ice sheets, coral reefs, 1.5°C exceedance, carbon sinks, Arctic amplification), explicitly surfacing confidence levels and scientific debates.',
    primary_datasets: [
      {
        name: 'NOAA GML CO2 & NASA GISS GISTEMP Modern Series (1950–2025)',
        licence_status: 'public_domain',
        bundled_in_repo: true,
        source_id: 'src_ph_wmo_c3s_2024_15c',
      },
      {
        name: 'Global Carbon Budget 2024 (Friedlingstein et al. 2025, ESSD)',
        licence_status: 'cc_by',
        attribution_text: 'Friedlingstein et al. (2025), Global Carbon Budget 2024, ESSD (CC BY 4.0)',
        bundled_in_repo: false,
        source_id: 'src_ph_gcb_2024_essd',
      },
    ],
    controls: ['warming_level_slider_1_to_3c', 'contested_evidence_toggle', 'tipping_element_pin'],
    licence_notes:
      'Strictly excludes RAPID-MOCHA raw series (All rights reserved); uses NOAA GML/NASA GISS PD modern series and CC BY / cited peer-reviewed thresholds.',
  },
  orbit_sandbox: {
    key: 'orbit_sandbox',
    name: 'Orbit Sandbox',
    summary:
      'Planetary-scale sliders for Earth orbital eccentricity, axial obliquity, precession, Chandler wobble, and Solar Cycle 25 activity, coupled to the Ice Age sea-level slider.',
    primary_datasets: [
      {
        name: 'NASA Milankovitch Orbital Parameters & NOAA ETOPO 2022 Sea-Level Baseline',
        licence_status: 'cc0',
        bundled_in_repo: false,
        source_id: 'src_ph_nasa_milankovitch',
      },
      {
        name: 'NOAA SWPC Solar Cycle 25 & NASA JPL Chandler Wobble Metadata',
        licence_status: 'public_domain',
        bundled_in_repo: false,
        source_id: 'src_ph_nasa_solar_cycle_25',
      },
    ],
    controls: ['eccentricity_slider', 'obliquity_slider', 'precession_dial', 'ice_age_sea_level_sync'],
    licence_notes:
      'Analytical orbital and solar parameters derived from NASA CC0 and NOAA SWPC Public Domain sources.',
  },
};

export const DEPICTION_TOOL_LIST: readonly DepictionToolSpec[] = DEPICTION_TOOL_KEYS.map(
  (k) => DEPICTION_TOOLS[k]
);

export function getDepictionTool(key: DepictionToolKey): DepictionToolSpec {
  return DEPICTION_TOOLS[key];
}
