import type { LicenceClass } from '../../types/earthSystems';

/* ------------------------------------------------------------------ */
/* Deep-Time Plate Reconstruction (GPlates Web Service, MULLER2022)    */
/* ------------------------------------------------------------------ */

export interface DeepTimeStop {
  ma: number;
  label: string;
  plate_notes: string;
  india_lat_lon_approx: [number, number];
  source_id: string;
}

export interface DeepTimeStopGeometry extends Omit<DeepTimeStop, 'source_id'> {
  india_ref_points: Record<string, [number, number]>;
  polygon_count: number;
  /** Flat [lon, lat, lon, lat, ...] simplified coastline rings. */
  coastline_rings: number[][];
}

export interface DeepTimePlatesData {
  meta: {
    source: string;
    source_id: string;
    model: string;
    licence: string;
    licence_class: LicenceClass;
    attribution: string;
    url: string;
    stops_ma: number[];
    ring_format: string;
    rdp_tolerance_deg: number;
    min_area_deg2: number;
  };
  stops: DeepTimeStopGeometry[];
}

export const DEEP_TIME_STOPS: readonly DeepTimeStop[] = [
  {
    ma: 200,
    label: '200 Ma · Pangaea Breakup',
    plate_notes:
      'India sits attached to East Gondwana (Africa–Antarctica–Madagascar–Australia) in the southern hemisphere, before the opening of the Indian Ocean.',
    india_lat_lon_approx: [-45.99, 34.49],
    source_id: 'src_gplates_muller2022',
  },
  {
    ma: 140,
    label: '140 Ma · Early Cretaceous Drift',
    plate_notes:
      'Eastern Gondwana fragments; Greater India begins rifting away from Antarctica and Australia as the proto-Indian Ocean widens.',
    india_lat_lon_approx: [-50.05, 38.71],
    source_id: 'src_gplates_muller2022',
  },
  {
    ma: 100,
    label: '100 Ma · Mid-Cretaceous Northward Sprint',
    plate_notes:
      'India separates from Madagascar (~90–84 Ma) and accelerates rapidly northward across the Tethys Ocean.',
    india_lat_lon_approx: [-39.1, 43.76],
    source_id: 'src_gplates_muller2022',
  },
  {
    ma: 66,
    label: '66 Ma · Deccan Traps & K–Pg Passage',
    plate_notes:
      'Indian Plate crosses the Réunion mantle plume near the southern tropics, erupting the Deccan flood basalts at ~66 Ma.',
    india_lat_lon_approx: [-18.64, 56.08],
    source_id: 'src_gplates_muller2022',
  },
  {
    ma: 50,
    label: '50 Ma · Initial India–Eurasia Collision',
    plate_notes:
      'Northern Greater India makes initial contact with the Eurasian margin, closing the Neo-Tethys and initiating Himalayan uplift.',
    india_lat_lon_approx: [0.18, 64.86],
    source_id: 'src_gplates_muller2022',
  },
  {
    ma: 20,
    label: '20 Ma · Miocene Himalayan Orogeny',
    plate_notes:
      'Continued convergence raises the Himalaya and Tibetan Plateau high enough to reorganize South Asian atmospheric circulation and intensify the monsoon.',
    india_lat_lon_approx: [14.49, 71.92],
    source_id: 'src_gplates_muller2022',
  },
  {
    ma: 0,
    label: '0 Ma · Present Continents',
    plate_notes:
      'India continues indenting Eurasia at ~4–5 cm/year, driving ongoing seismicity along the Himalayan frontal thrust and Indo-Gangetic foredeep.',
    india_lat_lon_approx: [21.15, 79.09],
    source_id: 'src_gplates_muller2022',
  },
];

let deepTimePromise: Promise<DeepTimePlatesData> | null = null;
export function loadDeepTimePlates(): Promise<DeepTimePlatesData> {
  if (!deepTimePromise) {
    deepTimePromise = fetch('/assets/globe/deep_time_plates.json').then((r) => {
      if (!r.ok) throw new Error(`deep_time_plates.json ${r.status}`);
      return r.json() as Promise<DeepTimePlatesData>;
    });
    deepTimePromise.catch(() => {
      deepTimePromise = null;
    });
  }
  return deepTimePromise;
}

/* ------------------------------------------------------------------ */
/* Modern Series (1950–2025: NOAA CPC Niño 3.4, NOAA GML CO2, GISTEMP) */
/* ------------------------------------------------------------------ */

export interface ModernSeriesSourceMeta {
  id: string;
  name: string;
  url: string;
  publisher: string;
  licence: string;
  licence_class: LicenceClass;
}

export interface ModernSeriesRegistry {
  title: string;
  range_years: [number, number];
  asset_path: string;
  licence: string;
  licence_class: LicenceClass;
  attribution: string;
  sources: ModernSeriesSourceMeta[];
}

export interface ModernSeriesAnnualPoint {
  year: number;
  nino34_ann_c: number | null;
  nino34_djf_c: number | null;
  nino34_jjas_c: number | null;
  nino34_son_c: number | null;
  enso_state: 'el_nino' | 'la_nina' | 'neutral' | 'unknown';
  co2_ppm: number | null;
  co2_unc_ppm: number | null;
  gistemp_jd_c: number | null;
  gistemp_djf_c: number | null;
  gistemp_mam_c: number | null;
  gistemp_jja_c: number | null;
  gistemp_son_c: number | null;
}

export interface ModernSeriesMonthlyPoint {
  ym: string;
  year: number;
  month: number;
  nino34_anom_c: number | null;
  co2_ppm: number | null;
  gistemp_c: number | null;
}

export interface ModernSeriesData {
  meta: Omit<ModernSeriesRegistry, 'asset_path'>;
  annual: ModernSeriesAnnualPoint[];
  monthly: ModernSeriesMonthlyPoint[];
}

export const MODERN_SERIES_META: ModernSeriesRegistry = {
  title: 'Modern Earth-System Time Series (1950–2025)',
  range_years: [1950, 2025],
  asset_path: '/assets/globe/modern_series.json',
  licence: 'US Government Public Domain / CC0',
  licence_class: 'public_domain',
  attribution:
    'NOAA Climate Prediction Center (CPC), NOAA Global Monitoring Laboratory (GML), and NASA Goddard Institute for Space Studies (GISS)',
  sources: [
    {
      id: 'src_noaa_cpc_nino34',
      name: 'NOAA CPC Detrended Niño 3.4 Index (1950–present)',
      url: 'https://www.cpc.ncep.noaa.gov/data/indices/detrend.nino34.ascii.txt',
      publisher: 'NOAA Climate Prediction Center',
      licence: 'US Government Public Domain',
      licence_class: 'public_domain',
    },
    {
      id: 'src_noaa_gml_co2',
      name: 'NOAA GML Mauna Loa Atmospheric CO2 (ppm)',
      url: 'https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.txt',
      publisher: 'NOAA Global Monitoring Laboratory',
      licence: 'US Government Public Domain',
      licence_class: 'public_domain',
    },
    {
      id: 'src_nasa_giss_gistemp',
      name: 'NASA GISS Surface Temperature Analysis (GISTEMP v4, 1951–1980 baseline)',
      url: 'https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv',
      publisher: 'NASA Goddard Institute for Space Studies',
      licence: 'CC0 / US Government Public Domain',
      licence_class: 'cc0',
    },
  ],
};

let modernSeriesPromise: Promise<ModernSeriesData> | null = null;
export function loadModernSeries(): Promise<ModernSeriesData> {
  if (!modernSeriesPromise) {
    modernSeriesPromise = fetch('/assets/globe/modern_series.json').then((r) => {
      if (!r.ok) throw new Error(`modern_series.json ${r.status}`);
      return r.json() as Promise<ModernSeriesData>;
    });
    modernSeriesPromise.catch(() => {
      modernSeriesPromise = null;
    });
  }
  return modernSeriesPromise;
}

/* ------------------------------------------------------------------ */
/* 250 hPa Jet Climatology & Ocean/Wind Bulk Dataset Manifest (X7/X8)  */
/* ------------------------------------------------------------------ */

export interface BulkDatasetManifestEntry {
  id: string;
  name: string;
  tool: 'air_curtain' | 'sail_it_yourself' | 'living_flow';
  roadmap_item: 'X7' | 'X8';
  bundled: boolean;
  bundled_asset?: string;
  licence: string;
  licence_class: LicenceClass;
  valid_until?: string;
  attribution: string;
  url: string;
  variables: string[];
  grid?: string;
  notes: string;
}

export interface OceanWindClimatologyRef {
  source: string;
  source_id: string;
  asset_path: string;
  level_hpa: number;
  units: string;
  licence: string;
  licence_class: LicenceClass;
  attribution: string;
  url: string;
  bulk_datasets_manifest: BulkDatasetManifestEntry[];
}

export interface OceanWindClimatologyMonth {
  u: number[][];
  v: number[][];
}

export interface OceanWindClimatologyData {
  meta: Omit<OceanWindClimatologyRef, 'asset_path' | 'bulk_datasets_manifest'>;
  lats: number[];
  lons: number[];
  months: OceanWindClimatologyMonth[];
  bulk_datasets_manifest: BulkDatasetManifestEntry[];
}

export const OCEAN_WIND_CLIMATOLOGY_MANIFEST: OceanWindClimatologyRef = {
  source: 'NCEP/NCAR Reanalysis 1, 250 hPa monthly long-term mean 1991–2020, NOAA PSL',
  source_id: 'src_ncep_250hpa_ltm',
  asset_path: '/assets/globe/ocean_wind_climatology.json',
  level_hpa: 250,
  units: 'm/s',
  licence: 'US Government Public Domain',
  licence_class: 'public_domain',
  attribution: 'NCEP/NCAR Reanalysis 1 data provided by the NOAA PSL, Boulder, Colorado, USA.',
  url: 'https://psl.noaa.gov/data/gridded/data.ncep.reanalysis.derived.pressure.html',
  bulk_datasets_manifest: [
    {
      id: 'manifest_ncep_250hpa_ltm',
      name: 'NOAA PSL NCEP/NCAR Reanalysis 1 (250 hPa Monthly LTM 1991–2020)',
      tool: 'air_curtain',
      roadmap_item: 'X8',
      bundled: true,
      bundled_asset: '/assets/globe/ocean_wind_climatology.json',
      licence: 'US Government Public Domain',
      licence_class: 'public_domain',
      attribution:
        'NCEP/NCAR Reanalysis 1 data provided by the NOAA Physical Sciences Laboratory (PSL), Boulder, Colorado, USA.',
      url: 'https://psl.noaa.gov/data/gridded/data.ncep.reanalysis.derived.pressure.html',
      variables: ['uwnd (250 hPa, m/s)', 'vwnd (250 hPa, m/s)'],
      grid: '5 deg (31 lats x 72 lons x 12 months)',
      notes:
        'Captures Subtropical Westerly Jet (STJ), Polar-Front Jet, and Tropical Easterly Jet (TEJ) seasonal migration across the Himalaya.',
    },
    {
      id: 'manifest_ncep_surface_winds',
      name: 'NOAA PSL NCEP/NCAR Reanalysis 1 (Surface Sigma 0.995 Monthly LTM 1991–2020)',
      tool: 'sail_it_yourself',
      roadmap_item: 'X7',
      bundled: true,
      bundled_asset: '/assets/globe/winds.json',
      licence: 'US Government Public Domain',
      licence_class: 'public_domain',
      attribution:
        'NCEP/NCAR Reanalysis 1 data provided by the NOAA Physical Sciences Laboratory (PSL), Boulder, Colorado, USA.',
      url: 'https://psl.noaa.gov/data/gridded/data.ncep.reanalysis.derived.surface.html',
      variables: ['uwnd (sigma 0.995, m/s)', 'vwnd (sigma 0.995, m/s)'],
      grid: '5 deg (29 lats x 72 lons x 12 months)',
      notes:
        'Already bundled in winds.json for Sail it yourself and Living flow surface wind baseline.',
    },
    {
      id: 'manifest_era5_monthly_reanalysis',
      name: 'Copernicus Climate Change Service (C3S) ERA5 Monthly & Hourly Reanalysis',
      tool: 'living_flow',
      roadmap_item: 'X7',
      bundled: false,
      licence: 'CC BY 4.0 (Copernicus / ECMWF)',
      licence_class: 'cc_by',
      attribution:
        'Contains modified Copernicus Climate Change Service information; neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains.',
      url: 'https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels-monthly-means',
      variables: ['10m u-component of wind (u10)', '10m v-component of wind (v10)', '250 hPa u/v wind'],
      notes:
        'Bulk multi-GB archive documented here without raw repo bundling; paid-tier safe under CC BY 4.0 with mandatory attribution.',
    },
    {
      id: 'manifest_copernicus_marine_glorys',
      name: 'Copernicus Marine Service Global Ocean Physics Reanalysis (GLORYS12V1)',
      tool: 'living_flow',
      roadmap_item: 'X7',
      bundled: false,
      licence: 'Free with mandatory attribution until 2028-06-30 (Copernicus Marine Service Terms)',
      licence_class: 'cc_by',
      valid_until: '2028-06-30',
      attribution:
        'Generated using E.U. Copernicus Marine Service Information (https://doi.org/10.48670/moi-00021).',
      url: 'https://data.marine.copernicus.eu/product/GLOBAL_MULTIYEAR_PHY_001_030/description',
      variables: ['eastward_sea_water_velocity (uo)', 'northward_sea_water_velocity (vo)'],
      notes:
        "Bulk global ocean current archive for Living flow (Somali Current reversal, Agulhas, Gulf Stream, Kuroshio, ACC, Indonesian Throughflow). Explicitly replaces restricted RAPID AMOC array.",
    },
  ],
};

let oceanWindPromise: Promise<OceanWindClimatologyData> | null = null;
export function loadOceanWindClimatology(): Promise<OceanWindClimatologyData> {
  if (!oceanWindPromise) {
    oceanWindPromise = fetch('/assets/globe/ocean_wind_climatology.json').then((r) => {
      if (!r.ok) throw new Error(`ocean_wind_climatology.json ${r.status}`);
      return r.json() as Promise<OceanWindClimatologyData>;
    });
    oceanWindPromise.catch(() => {
      oceanWindPromise = null;
    });
  }
  return oceanWindPromise;
}
