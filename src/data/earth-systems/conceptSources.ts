/**
 * Citations for the glossary explainers the globe links its text to (see
 * src/components/globe/conceptLinks.tsx). Kept in the data layer, like sources.ts: these are
 * links a student follows to check a claim, never assets the globe loads.
 * Checked 17 Dec 2026 against the live pages and the NCERT 2026-27 reprint PDFs.
 */
export interface CitedSource {
  title: string;
  url?: string;
  year?: number;
}

/** NCERT Class XI, Fundamentals of Physical Geography, chapter n (file kegy2NN.pdf). */
export const ncertFpgPdf = (n: number) => `https://ncert.nic.in/textbook/pdf/kegy2${String(n).padStart(2, '0')}.pdf`;

export const CONCEPT_SOURCES: Record<string, CitedSource[]> = {
  adiabatic: [
    {
      title: 'American Meteorological Society, Glossary of Meteorology: “adiabatic lapse rate” (dry rate about 9.8 °C per km)',
      url: 'https://glossary.ametsoc.org/wiki/adiabatic-lapse-rate/',
    },
    {
      title: 'American Meteorological Society, Glossary of Meteorology: “adiabatic process”',
      url: 'https://glossary.ametsoc.org/wiki/adiabatic-process/',
    },
    {
      title: 'NCERT, Fundamentals of Physical Geography (Class XI), Ch. 9 Atmospheric Circulation and Weather Systems, p. 81',
      url: 'https://ncert.nic.in/textbook/pdf/kegy209.pdf',
    },
  ],
  subsidence: [
    {
      title: 'American Meteorological Society, Glossary of Meteorology: “subsidence”',
      url: 'https://glossary.ametsoc.org/wiki/subsidence/',
    },
    {
      title: 'American Meteorological Society, Glossary of Meteorology: “adiabatic lapse rate”',
      url: 'https://glossary.ametsoc.org/wiki/adiabatic-lapse-rate/',
    },
    {
      title: 'NCERT, Fundamentals of Physical Geography (Class XI), Ch. 9 Atmospheric Circulation and Weather Systems',
      url: 'https://ncert.nic.in/textbook/pdf/kegy209.pdf',
    },
  ],
  'lapse-rate': [
    {
      title:
        'NCERT, Fundamentals of Physical Geography (Class XI), Ch. 8 Solar Radiation, Heat Balance and Temperature (normal lapse rate 6.5 °C per 1,000 m; inversion)',
      url: 'https://ncert.nic.in/textbook/pdf/kegy208.pdf',
    },
    {
      title: 'American Meteorological Society, Glossary of Meteorology: “adiabatic lapse rate”',
      url: 'https://glossary.ametsoc.org/wiki/adiabatic-lapse-rate/',
    },
  ],
  'soil-texture': [
    {
      title: 'USDA Natural Resources Conservation Service, Soil Survey Manual (Handbook 18), Ch. 3: particle-size classes and the texture triangle',
      url: 'https://www.nrcs.usda.gov/resources/guides-and-instructions/soil-survey-manual',
      year: 2017,
    },
    {
      title: 'Poggio, L. et al., SoilGrids 2.0: producing soil information for the globe with quantified spatial uncertainty, SOIL 7, 217–240',
      url: 'https://doi.org/10.5194/soil-7-217-2021',
      year: 2021,
    },
  ],
  'soil-profile': [
    {
      title: 'NCERT, Fundamentals of Physical Geography (Class XI), Ch. 5 Geomorphic Processes: soil formation and soil-forming factors',
      url: 'https://ncert.nic.in/textbook/pdf/kegy205.pdf',
    },
    {
      title: 'USDA Natural Resources Conservation Service, Soil Survey Manual (Handbook 18), Ch. 3: horizon nomenclature',
      url: 'https://www.nrcs.usda.gov/resources/guides-and-instructions/soil-survey-manual',
      year: 2017,
    },
  ],
  'soil-groups': [
    {
      title: 'IUSS Working Group WRB, World Reference Base for Soil Resources, 4th edition (ISRIC)',
      url: 'https://wrb.isric.org/',
      year: 2022,
    },
    {
      title: 'ISRIC — World Soil Information, SoilGrids: most probable WRB group (2006 legend)',
      url: 'https://www.isric.org/explore/soilgrids',
    },
  ],
};

/* Systems the current NCERT reprint no longer covers, sourced to public agencies instead. */
const NOAA_CIRCULATION = {
  title: 'NOAA JetStream, Global Atmospheric Circulations',
  url: 'https://www.noaa.gov/jetstream/global/global-atmospheric-circulations',
};
const NOAA_JET = {
  title: 'NOAA JetStream, The Jet Stream',
  url: 'https://www.noaa.gov/jetstream/global/jet-stream',
};
export const AGENCY_SOURCES: Record<string, CitedSource[]> = {
  'trade-winds': [NOAA_CIRCULATION],
  'polar-front': [
    {
      title: 'NOAA National Weather Service Glossary: “Polar Front”',
      url: 'https://forecast.weather.gov/glossary.php?word=polar%20front',
    },
    NOAA_JET,
  ],
  'jet-stream': [NOAA_JET],
  'ocean-gyre': [
    {
      title: 'NOAA Ocean Service, What is a gyre?',
      url: 'https://oceanservice.noaa.gov/facts/gyre.html',
    },
  ],
  'ring-of-fire': [
    {
      title: 'U.S. Geological Survey, What is the “Ring of Fire”?',
      url: 'https://www.usgs.gov/faqs/what-ring-fire',
    },
  ],
};

export const SOILGRIDS_DOI = 'https://doi.org/10.5194/soil-7-217-2021';

/** A Cliopatria row's Wikipedia phrase as a link; a few rows name another language's Wikipedia by host. */
export function wikipediaUrl(phrase: string): string {
  if (/^[a-z-]+\.wikipedia\.org\//.test(phrase)) return `https://${phrase}`;
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(phrase.replace(/ /g, '_'))}`;
}
