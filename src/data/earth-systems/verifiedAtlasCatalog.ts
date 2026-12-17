/**
 * Verified Knowledge Base Catalog integrating Workstreams B.2 (26 UPSC crops),
 * C.1 (52 PB2002 / NNR-MORVEL56 plate kinematics), C.2 (12 Ring of Fire segments),
 * C.3 (6 Hazard layers incl. IS 1893:2016 reinstatement), C.4 (60 Core UPSC Landforms),
 * E.3 (Chokepoints, Indian degree channels & strategic corridors), F.1 (India borders & Survey of India policy),
 * and F.3 (Flagship overseas development projects).
 */

export interface VerifiedCropEntry {
  id: string;
  name: string;
  tempC: string;
  rainCm: string;
  soil: string;
  frostTolerance: string;
  indiaSeason: string;
  globalTop: string[];
  indiaStanding: string;
  indiaTopStates: string;
  enablingSystems: string[];
  sourceNote: string;
}

export const VERIFIED_CROPS_MATRIX: VerifiedCropEntry[] = [
  { id: 'crop-rice', name: 'Rice', tempC: '22–32 °C', rainCm: '100–300 cm', soil: 'Deep clayey / alluvial loam', frostTolerance: 'None', indiaSeason: 'Kharif (plus Aus–Aman–Boro in E/S India)', globalTop: ['India (26.5% 2024)', 'China', 'Bangladesh', 'Indonesia', 'Vietnam'], indiaStanding: '#1 globally (150.18 Mt milled 2024–25; NCERT legacy cites China #1)', indiaTopStates: 'UP > Telangana > West Bengal (2024–25 Final Est.)', enablingSystems: ['monsoon', 'river-floodplain'], sourceNote: 'FAOSTAT 2024 / MoAFW' },
  { id: 'crop-wheat', name: 'Wheat', tempC: '10–15 °C sow, 21–26 °C harvest', rainCm: '50–75 cm', soil: 'Fertile alluvial loam', frostTolerance: 'Vegetative tolerant; flowering sensitive', indiaSeason: 'Rabi (Oct–May)', globalTop: ['China (18%)', 'India (14.2%)', 'Russia (10%)', 'USA', 'France/Canada'], indiaStanding: '#2 globally (117.95 Mt 2024–25)', indiaTopStates: 'UP > MP > Punjab', enablingSystems: ['westerlies', 'temperate-cyclones'], sourceNote: 'FAOSTAT 2024 / MoAFW' },
  { id: 'crop-maize', name: 'Maize', tempC: '21–27 °C', rainCm: '50–100 cm', soil: 'Well-drained old alluvial / red loam', frostTolerance: 'Low', indiaSeason: 'Kharif + Rabi (Bihar) + Zaid', globalTop: ['USA', 'China (24%)', 'Brazil', 'Argentina', 'India (3.3%, #5)'], indiaStanding: '#5 globally', indiaTopStates: 'MP (6.64 Mt) > Karnataka > Bihar', enablingSystems: ['monsoon', 'continentality', 'warm-current'], sourceNote: 'FAOSTAT 2024 / MoAFW' },
  { id: 'crop-jowar', name: 'Jowar (Sorghum)', tempC: '26–33 °C', rainCm: '30–65 cm', soil: 'Black / red / alluvial loams', frostTolerance: 'None', indiaSeason: 'Kharif & Rabi (Deccan)', globalTop: ['USA (14%)', 'Nigeria (11%)', 'India (8.4%, #3)', 'Mexico (8%)'], indiaStanding: '#3 globally', indiaTopStates: 'Maharashtra > Karnataka > Rajasthan', enablingSystems: ['rain-shadow', 'subtropical-high'], sourceNote: 'FAOSTAT / MoAFW' },
  { id: 'crop-bajra', name: 'Bajra (Pearl Millet)', tempC: '25–35 °C', rainCm: '40–50 cm (drought-hardy)', soil: 'Sandy & shallow black soils', frostTolerance: 'None', indiaSeason: 'Kharif', globalTop: ['India (#1 all millets)', 'Niger', 'China', 'Mali', 'Nigeria'], indiaStanding: '#1 millets globally (18.59 Mt 2024–25)', indiaTopStates: 'Rajasthan > UP > Haryana', enablingSystems: ['subtropical-high', 'rain-shadow'], sourceNote: 'FAOSTAT / PIB Apr 2026' },
  { id: 'crop-ragi', name: 'Ragi (Finger Millet)', tempC: '20–30 °C', rainCm: '50–100 cm', soil: 'Red, black & lateritic loams', frostTolerance: 'Low', indiaSeason: 'Kharif (plus Rabi in S India)', globalTop: ['India (#1 aggregated millets)', 'East Africa'], indiaStanding: '#1 India led by Karnataka', indiaTopStates: 'Karnataka > Tamil Nadu > Uttarakhand', enablingSystems: ['rain-shadow'], sourceNote: 'MoAFW 2024–25' },
  { id: 'crop-pulses', name: 'Pulses (Total)', tempC: '20–27 °C', rainCm: '25–60 cm', soil: 'Dry light sandy-loam', frostTolerance: 'Low–moderate', indiaSeason: 'Rabi (Gram/Lentil) & Kharif (Tur/Moong/Urad)', globalTop: ['India (~25%, #1)', 'Canada', 'China', 'Myanmar', 'Brazil'], indiaStanding: '#1 globally (25.68 Mt 2024–25)', indiaTopStates: 'MP > Maharashtra > Rajasthan', enablingSystems: ['subtropical-high', 'monsoon'], sourceNote: 'FAOSTAT 2024 / MoAFW' },
  { id: 'crop-sugarcane', name: 'Sugarcane', tempC: '21–27 °C', rainCm: '75–150 cm', soil: 'Deep fertile alluvium / black regur', frostTolerance: 'Frost-sensitive', indiaSeason: 'Annual (10–18 mo)', globalTop: ['Brazil (39%)', 'India (24%)', 'China', 'Pakistan', 'Thailand'], indiaStanding: '#2 globally (454.61 Mt 2024–25)', indiaTopStates: 'UP > Maharashtra > Karnataka', enablingSystems: ['monsoon', 'river-floodplain'], sourceNote: 'FAOSTAT / MoAFW' },
  { id: 'crop-cotton', name: 'Cotton', tempC: '21–30 °C', rainCm: '50–100 cm', soil: 'Black volcanic regur & alluvium', frostTolerance: 'Requires ≥210 frost-free days', indiaSeason: 'Kharif (6–8 mo)', globalTop: ['China', 'India (#2)', 'USA', 'Brazil', 'Pakistan'], indiaStanding: '#2 globally (32.5M bales)', indiaTopStates: 'Maharashtra (7.37M) > Gujarat (7.16M) > Telangana', enablingSystems: ['monsoon', 'rain-shadow'], sourceNote: 'FAOSTAT / MoAFW 2024–25' },
  { id: 'crop-jute', name: 'Jute', tempC: '24–35 °C', rainCm: '150–250 cm', soil: 'New deltaic flood alluvium', frostTolerance: 'None', indiaSeason: 'Kharif (Mar–Sep)', globalTop: ['India & Bangladesh (>90% global)'], indiaStanding: '#1/#2 incl. mesta (9.25M bales)', indiaTopStates: 'West Bengal (79.9%) > Bihar > Assam', enablingSystems: ['river-floodplain', 'tides-deltas', 'monsoon'], sourceNote: 'FAOSTAT / MoAFW' },
  { id: 'crop-tea', name: 'Tea', tempC: '20–30 °C', rainCm: '150–300 cm (well-distributed)', soil: 'Acidic humus-rich sloping soils (no waterlogging)', frostTolerance: 'Tender flush sensitive', indiaSeason: 'Perennial', globalTop: ['China (#1)', 'India (#2)', 'Kenya', 'Sri Lanka', 'Türkiye'], indiaStanding: '#2 globally', indiaTopStates: 'Assam (50.2%) > West Bengal (30.0%) > Tamil Nadu', enablingSystems: ['orographic-rain', 'monsoon'], sourceNote: 'Tea Board / PIB 2025' },
  { id: 'crop-coffee', name: 'Coffee', tempC: '15–28 °C', rainCm: '150–250 cm under shade', soil: 'Humus red/lateritic hill soil', frostTolerance: 'Intolerant', indiaSeason: 'Perennial (70% Robusta / 30% Arabica)', globalTop: ['Brazil (35.2%)', 'Vietnam (17.7%)', 'Colombia', 'Indonesia', 'Ethiopia'], indiaStanding: '#7 producer / #5 exporter', indiaTopStates: 'Karnataka (69%) > Kerala (22%) > Tamil Nadu', enablingSystems: ['orographic-rain', 'monsoon'], sourceNote: 'Coffee Board 2025–26 / USDA FAS' },
  { id: 'crop-rubber', name: 'Natural Rubber', tempC: '>25 °C', rainCm: '>200 cm evenly spread', soil: 'Deep well-drained lateritic hill slopes', frostTolerance: 'None', indiaSeason: 'Perennial', globalTop: ['Thailand (~33%)', 'Indonesia', 'Vietnam', 'Côte d’Ivoire', 'China'], indiaStanding: '#6 globally (875–905 kt)', indiaTopStates: 'Kerala (>74%) > Tripura > Karnataka', enablingSystems: ['itcz', 'orographic-rain'], sourceNote: 'Rubber Board 2024–26 / FAOSTAT' },
  { id: 'crop-oil-palm', name: 'Oil Palm', tempC: '24–32 °C', rainCm: '200–300 cm (or heavy irrigation)', soil: 'Moist alluvial / volcanic loam', frostTolerance: 'None', indiaSeason: 'Perennial', globalTop: ['Indonesia (49.3% area)', 'Malaysia (17.5%)', 'Thailand', 'Nigeria', 'Colombia'], indiaStanding: 'Minor (~3.80 lakh t CPO; #1 global importer)', indiaTopStates: 'Andhra Pradesh (>80%) > Telangana > Kerala', enablingSystems: ['itcz', 'hadley-cell'], sourceNote: 'FAOSTAT / NMEO-OP (Native to West Africa)' },
  { id: 'crop-coconut', name: 'Coconut', tempC: '25–30 °C', rainCm: '150–250 cm', soil: 'Coastal sandy / alluvial / lateritic', frostTolerance: 'None', indiaSeason: 'Perennial', globalTop: ['Indonesia', 'Philippines', 'India (#3 weight / #1 nuts)', 'Brazil', 'Vietnam'], indiaStanding: '#1 globally by nut count (~21.3B)', indiaTopStates: 'Karnataka > Tamil Nadu > Kerala', enablingSystems: ['monsoon', 'warm-current'], sourceNote: 'Coconut Development Board / PIB 2026' },
  { id: 'crop-black-pepper', name: 'Black Pepper', tempC: '20–30 °C', rainCm: '200+ cm humid shade', soil: 'Lateritic hill loam', frostTolerance: 'None', indiaSeason: 'Perennial', globalTop: ['Vietnam (262 kt)', 'India (126 kt, #2)', 'Brazil', 'Burkina Faso', 'Indonesia'], indiaStanding: '#2 globally', indiaTopStates: 'Karnataka (63.4 kt) > Kerala (29.5 kt)', enablingSystems: ['orographic-rain', 'monsoon'], sourceNote: 'Spices Board 2024–25 / FAOSTAT' },
  { id: 'crop-cardamom', name: 'Cardamom (Small & Large)', tempC: '15–30 °C', rainCm: '150–250 cm cool forest shade', soil: 'Forest humus loam', frostTolerance: 'Low', indiaSeason: 'Perennial', globalTop: ['Guatemala', 'India'], indiaStanding: 'Small led by Kerala; Large led by Sikkim', indiaTopStates: 'Kerala (Small) / Sikkim (Large)', enablingSystems: ['orographic-rain', 'altitude'], sourceNote: 'Spices Board India 2024–25' },
  { id: 'crop-saffron', name: 'Saffron', tempC: 'Dry summer / snowy winter', rainCm: '35–50 cm (winter Western Disturbances)', soil: 'Lacustrine Karewa silt', frostTolerance: 'Hardy to -15 °C', indiaSeason: 'Autumn corm', globalTop: ['Iran', 'India (Kashmir)', 'Spain'], indiaStanding: 'GI-protected Pampore Karewas', indiaTopStates: 'Jammu & Kashmir (Pampore)', enablingSystems: ['temperate-cyclones', 'altitude'], sourceNote: 'Spices Board / GoI' },
  { id: 'crop-grapes', name: 'Grapes', tempC: '15–35 °C', rainCm: '50–80 cm (dry ripening)', soil: 'Well-drained loamy / calcareous', frostTolerance: 'Spring buds sensitive', indiaSeason: 'Perennial vine', globalTop: ['China', 'Italy', 'France', 'USA', 'Spain'], indiaStanding: 'Top-10 producer; major table grape exporter', indiaTopStates: 'Maharashtra (Nashik) > Karnataka (Vijayapura)', enablingSystems: ['subtropical-high', 'cold-current', 'rain-shadow'], sourceNote: 'FAOSTAT / APEDA' },
  { id: 'crop-olives', name: 'Olives', tempC: '15–30 °C (needs 5–10 °C chill)', rainCm: '40–70 cm', soil: 'Calcareous, rocky dry soils', frostTolerance: 'Sensitive <-7 °C', indiaSeason: 'Perennial Mediterranean', globalTop: ['Spain (#1)', 'Türkiye', 'Italy', 'Portugal', 'Greece'], indiaStanding: 'Indo-Israeli arid trials in Rajasthan', indiaTopStates: 'Rajasthan (niche commercial)', enablingSystems: ['subtropical-high', 'westerlies'], sourceNote: 'FAOSTAT' },
  { id: 'crop-almonds', name: 'Almonds', tempC: 'Hot dry summer / cool wet winter', rainCm: 'Irrigated mountain snowmelt', soil: 'Deep sandy loam', frostTolerance: 'Feb blossom vulnerable to spring frost', indiaSeason: 'Perennial temperate nut', globalTop: ['USA (51%)', 'Australia', 'Spain', 'Türkiye', 'Morocco'], indiaStanding: 'Top global importer; domestic orchards rejuvenated', indiaTopStates: 'Jammu & Kashmir, Himachal Pradesh', enablingSystems: ['cold-current', 'subtropical-high', 'orographic-rain'], sourceNote: 'FAOSTAT 2024 / PIB 2026' },
  { id: 'crop-apples', name: 'Apples', tempC: '21–24 °C summer (1,000–1,500 hrs <7 °C chill)', rainCm: '100–125 cm', soil: 'Deep loamy hill soils', frostTolerance: 'Dormant hardy; blossom sensitive', indiaSeason: 'Harvest Aug–Oct', globalTop: ['China', 'USA', 'Türkiye', 'Poland', 'India (#5)'], indiaStanding: '#5 globally (~2.5 Mt/yr)', indiaTopStates: 'Jammu & Kashmir > Himachal Pradesh > Uttarakhand', enablingSystems: ['altitude', 'temperate-cyclones'], sourceNote: 'FAOSTAT / MoAFW' },
  { id: 'crop-dates', name: 'Dates', tempC: '30–45 °C ripening', rainCm: '<25 cm (rain spoils fruit)', soil: 'Sandy oasis / alluvial soils', frostTolerance: 'Sensitive <-5 °C', indiaSeason: 'Perennial oasis palm', globalTop: ['Saudi Arabia', 'Egypt', 'Algeria', 'Iran', 'Pakistan'], indiaStanding: 'Net importer; oasis/arid belt clusters', indiaTopStates: 'Gujarat (Kutch) & Rajasthan (Jaisalmer/Barmer)', enablingSystems: ['subtropical-high', 'river-floodplain'], sourceNote: 'FAOSTAT' },
  { id: 'crop-cocoa', name: 'Cocoa', tempC: '21–32 °C', rainCm: '150–250 cm shaded humid', soil: 'Deep organic-rich loam', frostTolerance: 'None (strictly 20°N–20°S)', indiaSeason: 'Intercrop under coconut/arecanut', globalTop: ['Côte d’Ivoire (36.1%)', 'Indonesia (12.1%)', 'Ghana', 'Ecuador', 'Nigeria'], indiaStanding: '#15 globally (~32.9 kt)', indiaTopStates: 'Andhra Pradesh, Kerala, Karnataka, Tamil Nadu', enablingSystems: ['itcz', 'warm-current'], sourceNote: 'FAOSTAT 2024 / PIB 2025' },
  { id: 'crop-cassava', name: 'Cassava (Tapioca)', tempC: '25–30 °C', rainCm: '100–150 cm (drought-tolerant root)', soil: 'Weathered red / lateritic sandy loam', frostTolerance: 'None', indiaSeason: 'Annual / perennial tuber', globalTop: ['Nigeria (~20%)', 'DR Congo', 'Thailand', 'Ghana', 'Brazil'], indiaStanding: '6.3–7.0 Mt (Salem sago belt)', indiaTopStates: 'Tamil Nadu & Kerala (~92% output)', enablingSystems: ['itcz', 'monsoon'], sourceNote: 'FAOSTAT / ASG 2024–25' },
  { id: 'crop-soybean', name: 'Soybean', tempC: '26–30 °C', rainCm: '60–90 cm', soil: 'Black regur / loamy soil', frostTolerance: 'Frost-sensitive', indiaSeason: 'Kharif', globalTop: ['Brazil', 'USA', 'Argentina', 'China', 'India (#5)'], indiaStanding: '#5 globally (Maharashtra overtook MP in 2024–25 Final Est.)', indiaTopStates: 'Maharashtra (48.3%) > MP > Rajasthan', enablingSystems: ['monsoon', 'rain-shadow'], sourceNote: 'FAOSTAT 2024 / MoAFW 2024–25' },
];

export interface PlateKinematics {
  code: string;
  name: string;
  tier: 'Major' | 'Minor' | 'Small' | 'Micro';
  speedMmYr: number;
  direction: string;
  neighboursAndClasses: string;
  keyLandformAndHazard: string;
}

/** Complete 52 PB2002 Plates with NNR-MORVEL56 RMS velocities (Argus, Gordon & DeMets 2011; Bird 2003). */
export const ALL_52_PLATES: PlateKinematics[] = [
  { code: 'AF', name: 'Africa (Nubia)', tier: 'Major', speedMmYr: 29.2, direction: 'NE', neighboursAndClasses: 'SA/NA (OSR Mid-Atl), EU (CCB/SUB Med), SO (CRB E African Rift), AR (OSR Red Sea)', keyLandformAndHazard: 'East African Rift, Atlas Mts; 2023 Morocco Mw 6.8' },
  { code: 'AN', name: 'Antarctica', tier: 'Major', speedMmYr: 15.2, direction: 'N', neighboursAndClasses: 'PA/AU/AF/SA/NZ (OSR ridges), SC/SL (OTF/SUB)', keyLandformAndHazard: 'Transantarctic Mts, Mt. Erebus; 1998 Balleny Mw 8.1' },
  { code: 'AR', name: 'Arabia', tier: 'Minor', speedMmYr: 47.6, direction: 'NE', neighboursAndClasses: 'AF (OSR Red Sea), SO (OSR Gulf of Aden), EU (CCB Zagros), AT (CTF), IN (OTF Owen FZ)', keyLandformAndHazard: 'Zagros Mts, Red Sea Rift; 2023 Türkiye–Syria Mw 7.8' },
  { code: 'AU', name: 'Australia', tier: 'Major', speedMmYr: 63.1, direction: 'NNE', neighboursAndClasses: 'SU (SUB Java Trench), PA (SUB/CTF NZ), AN (OSR SE Indian Ridge), IN (diffuse OCB)', keyLandformAndHazard: 'Sunda Arc, Southern Alps (NZ), Great Dividing Range' },
  { code: 'CA', name: 'Caribbean', tier: 'Minor', speedMmYr: 14.9, direction: 'NE', neighboursAndClasses: 'CO (SUB Middle America), NA (OTF Cayman / SUB Puerto Rico), SA (CTF/SUB Antilles)', keyLandformAndHazard: 'Puerto Rico Trench (8,376 m), Lesser Antilles Arc; 2010 Haiti Mw 7.0' },
  { code: 'CO', name: 'Cocos', tier: 'Minor', speedMmYr: 74.6, direction: 'NE', neighboursAndClasses: 'PA/NZ (OSR), NA/CA (SUB Middle America), RI (OTF)', keyLandformAndHazard: 'Middle America Trench, Popocatépetl; 1985 Mexico Mw 8.0' },
  { code: 'EU', name: 'Eurasia', tier: 'Major', speedMmYr: 22.8, direction: 'E', neighboursAndClasses: 'NA (OSR Mid-Atl), AF/AR/IN (CCB Alpine–Himalayan), AM/OK/SU/AT (CCB/CTF)', keyLandformAndHazard: 'Alps, Himalayas, Tibetan Plateau; 1950 Assam Mw 8.6' },
  { code: 'IN', name: 'India', tier: 'Major', speedMmYr: 57.6, direction: 'NE', neighboursAndClasses: 'EU (CCB Himalaya 45 mm/yr), BU (SUB Andaman), SO (OSR Carlsberg Ridge), AU (diffuse)', keyLandformAndHazard: 'Himalayas, Carlsberg Ridge; 2001 Bhuj Mw 7.7, 2015 Nepal Mw 7.8' },
  { code: 'JF', name: 'Juan de Fuca', tier: 'Minor', speedMmYr: 17.4, direction: 'NE', neighboursAndClasses: 'NA (SUB Cascadia), PA (OSR / OTF Blanco)', keyLandformAndHazard: 'Cascade Volcanic Arc (Mt. St. Helens); 1700 Cascadia Mw 9.0' },
  { code: 'NA', name: 'North America', tier: 'Major', speedMmYr: 19.8, direction: 'WSW', neighboursAndClasses: 'EU/AF (OSR Mid-Atl), PA (CTF San Andreas / SUB Aleutians), JF/CO (SUB)', keyLandformAndHazard: 'Rockies, San Andreas Fault, Aleutian Arc; 1964 Alaska Mw 9.2' },
  { code: 'NZ', name: 'Nazca', tier: 'Minor', speedMmYr: 70.0, direction: 'E', neighboursAndClasses: 'SA/AP/ND (SUB Peru–Chile 72.5 mm/yr), PA/CO/AN (OSR)', keyLandformAndHazard: 'Andes, Peru–Chile Trench (8,055 m); 1960 Valdivia Mw 9.5' },
  { code: 'PA', name: 'Pacific', tier: 'Major', speedMmYr: 65.5, direction: 'WNW', neighboursAndClasses: 'NZ/CO/AN (OSR), NA/OK/PS/MA/TO/KE/AU (SUB/CTF)', keyLandformAndHazard: 'Ring of Fire, Mariana Trench, Hawaii; 2011 Tohoku Mw 9.0, 2025 Kamchatka Mw 8.8' },
  { code: 'PS', name: 'Philippine Sea', tier: 'Minor', speedMmYr: 52.6, direction: 'WNW', neighboursAndClasses: 'PA (SUB Izu–Bonin), OK (oblique SUB Sagami Trough 47.6 mm/yr), AM (SUB Nankai), SU/ON (SUB)', keyLandformAndHazard: 'Philippine Trench (10,540 m), Nankai & Sagami Troughs; 1923 Kantō' },
  { code: 'SA', name: 'South America', tier: 'Major', speedMmYr: 10.6, direction: 'NNW', neighboursAndClasses: 'AF (OSR Mid-Atl), NZ (SUB Andes), CA/SC/SW (OTF/SUB), AN (OTF)', keyLandformAndHazard: 'Andes, Amazon foreland basin, Mid-Atlantic Ridge; 2010 Maule Mw 8.8' },
  { code: 'AM', name: 'Amur', tier: 'Small', speedMmYr: 28.1, direction: 'ESE', neighboursAndClasses: 'EU (CRB Baikal Rift), OK (OCB), PS (SUB Nankai), YZ (CCB)', keyLandformAndHazard: 'Lake Baikal Rift (1,640 m), SW Japan; 1995 Kobe Mw 6.9' },
  { code: 'AP', name: 'Altiplano', tier: 'Micro', speedMmYr: 16.9, direction: 'NE', neighboursAndClasses: 'NZ (SUB), SA (CCB Sub-Andean thrust), ND', keyLandformAndHazard: 'Bolivian–Peruvian Altiplano, Lake Titicaca, Lithium Salars' },
  { code: 'AS', name: 'Aegean Sea', tier: 'Micro', speedMmYr: 13.7, direction: 'SSE', neighboursAndClasses: 'AF (SUB Hellenic Trench), EU (CRB), AT (CTF N Anatolian)', keyLandformAndHazard: 'Hellenic Volcanic Arc (Santorini); 365 CE Crete Mw 8.5' },
  { code: 'AT', name: 'Anatolia', tier: 'Micro', speedMmYr: 14.0, direction: 'NNE', neighboursAndClasses: 'EU (CTF North Anatolian), AR (CTF East Anatolian), AF (SUB Cyprus Arc)', keyLandformAndHazard: 'Anatolian Plateau; 1999 İzmit Mw 7.6, 2023 Kahramanmaraş Mw 7.8' },
  { code: 'BH', name: 'Birds Head', tier: 'Micro', speedMmYr: 66.2, direction: 'WNW', neighboursAndClasses: 'CL (SUB New Guinea Trench), BS/MS/MO (CTF/SUB)', keyLandformAndHazard: 'Western New Guinea, Sorong Fault; 2009 Papua Mw 7.7' },
  { code: 'BR', name: 'Balmoral Reef', tier: 'Micro', speedMmYr: 44.1, direction: 'WNW', neighboursAndClasses: 'PA (OTF), AU/NH/CR/FT (OSR/OTF)', keyLandformAndHazard: 'North Fiji Basin back-arc ridges' },
  { code: 'BS', name: 'Banda Sea', tier: 'Micro', speedMmYr: 33.1, direction: 'NE', neighboursAndClasses: 'SU/TI/BH/MS (SUB Banda Arc / OTF)', keyLandformAndHazard: 'Banda 180° curved arc, Weber Deep (~7,440 m); 1938 Mw 8.5' },
  { code: 'BU', name: 'Burma', tier: 'Micro', speedMmYr: 40.3, direction: 'NE', neighboursAndClasses: 'IN (oblique SUB Andaman–Sumatra), SU (CTF Sagaing / OSR Andaman)', keyLandformAndHazard: 'Andaman & Nicobar, Barren Island volcano; 2004 Mw 9.1, 2025 Myanmar Mw 7.7' },
  { code: 'CL', name: 'Caroline', tier: 'Small', speedMmYr: 67.3, direction: 'WNW', neighboursAndClasses: 'PA (OSR/OTF), PS (SUB Yap/Palau), BH/NB/MO (SUB)', keyLandformAndHazard: 'Yap Trench (8,940 m), Palau Trench (8,050 m)' },
  { code: 'CR', name: 'Conway Reef', tier: 'Micro', speedMmYr: 33.9, direction: 'N', neighboursAndClasses: 'AU (OTF), NH (OSR), BR (OSR)', keyLandformAndHazard: 'Southern North Fiji Basin' },
  { code: 'EA', name: 'Easter', tier: 'Micro', speedMmYr: 44.9, direction: 'N', neighboursAndClasses: 'PA (OSR), NZ (OSR)', keyLandformAndHazard: 'East Pacific Rise rotating microplate near Rapa Nui' },
  { code: 'FT', name: 'Futuna', tier: 'Micro', speedMmYr: 41.9, direction: 'NNW', neighboursAndClasses: 'PA (OTF), AU/BR/NI (OSR/OTF)', keyLandformAndHazard: 'Wallis & Futuna volcanic islands' },
  { code: 'GP', name: 'Galápagos', tier: 'Micro', speedMmYr: 55.9, direction: 'ENE', neighboursAndClasses: 'PA, CO, NZ (triple-junction OSR)', keyLandformAndHazard: 'Galápagos Triple Junction (Hess Deep)' },
  { code: 'JZ', name: 'Juan Fernandez', tier: 'Micro', speedMmYr: 86.8, direction: 'NE', neighboursAndClasses: 'PA, NZ, AN (triple-junction OSR)', keyLandformAndHazard: 'Fast-rotating microplate (~22.4°/Myr)' },
  { code: 'KE', name: 'Kermadec', tier: 'Micro', speedMmYr: 45.4, direction: 'ENE', neighboursAndClasses: 'PA (SUB Kermadec Trench), AU (OSR Havre Trough)', keyLandformAndHazard: 'Kermadec Trench (10,047 m), White Island' },
  { code: 'MA', name: 'Mariana', tier: 'Micro', speedMmYr: 26.7, direction: 'NNW', neighboursAndClasses: 'PA (SUB Mariana Trench), PS (OSR back-arc)', keyLandformAndHazard: 'Mariana Challenger Deep (10,925–10,994 m)' },
  { code: 'MN', name: 'Manus', tier: 'Micro', speedMmYr: 55.8, direction: 'SSW', neighboursAndClasses: 'NB, SB (OSR/OTF Bismarck Sea)', keyLandformAndHazard: 'Smallest PB2002 plate; hydrothermal vents' },
  { code: 'MO', name: 'Maoke', tier: 'Micro', speedMmYr: 64.4, direction: 'NNE', neighboursAndClasses: 'AU (CCB New Guinea Highlands), BH/WL/CL', keyLandformAndHazard: 'Puncak Jaya (4,884 m), Grasberg copper-gold belt' },
  { code: 'MS', name: 'Molucca Sea', tier: 'Micro', speedMmYr: 20.9, direction: 'ESE', neighboursAndClasses: 'SU (SUB Sangihe Arc), PS/BH (SUB Halmahera Arc)', keyLandformAndHazard: 'Inverted-U double diverging subduction; Mt. Ruang' },
  { code: 'NB', name: 'North Bismarck', tier: 'Micro', speedMmYr: 69.0, direction: 'WNW', neighboursAndClasses: 'PA (OCB Manus Trench), SB/MN/SS/CL', keyLandformAndHazard: 'Admiralty Islands, Bismarck Sea Lineation' },
  { code: 'ND', name: 'North Andes', tier: 'Micro', speedMmYr: 9.6, direction: 'NNE', neighboursAndClasses: 'NZ (SUB), CA/PM (CCB/CTF), SA (CCB)', keyLandformAndHazard: 'Northern Andes, Cotopaxi, Tungurahua' },
  { code: 'NH', name: 'New Hebrides', tier: 'Micro', speedMmYr: 84.0, direction: 'WNW', neighboursAndClasses: 'AU (SUB New Hebrides Trench), BR/CR/PA (OSR)', keyLandformAndHazard: 'Vanuatu volcanic arc; 2024 Port Vila Mw 7.3' },
  { code: 'NI', name: 'Niuafo’ou', tier: 'Micro', speedMmYr: 86.2, direction: 'E', neighboursAndClasses: 'PA (OTF), TO (OSR Lau Basin), AU/FT', keyLandformAndHazard: 'Lau Back-Arc Basin, Niuafo’ou caldera' },
  { code: 'OK', name: 'Okhotsk', tier: 'Small', speedMmYr: 25.0, direction: 'SE', neighboursAndClasses: 'PA (SUB Kuril–Japan), PS (oblique SUB Sagami Trough 47.6 mm/yr), AM (OCB), NA (CCB)', keyLandformAndHazard: 'Kamchatka, Kurils, northern Honshu; 2011 Tohoku Mw 9.0, 2025 Kamchatka Mw 8.8' },
  { code: 'ON', name: 'Okinawa', tier: 'Micro', speedMmYr: 61.8, direction: 'SE', neighboursAndClasses: 'PS (SUB Ryukyu Trench), YZ (OSR Okinawa Trough)', keyLandformAndHazard: 'Ryukyu Islands back-arc trough' },
  { code: 'PM', name: 'Panama', tier: 'Micro', speedMmYr: 21.6, direction: 'NE', neighboursAndClasses: 'CO (SUB), CA (CCB), ND (CCB), NZ (OTF)', keyLandformAndHazard: 'Isthmus of Panama (closed ~3 Ma, rerouting thermohaline currents)' },
  { code: 'RI', name: 'Rivera', tier: 'Micro', speedMmYr: 11.8, direction: 'NE', neighboursAndClasses: 'NA (SUB Middle America N), PA (OSR/OTF), CO (OTF)', keyLandformAndHazard: 'Colima Volcano, western Mexico' },
  { code: 'SB', name: 'South Bismarck', tier: 'Micro', speedMmYr: 20.6, direction: 'ENE', neighboursAndClasses: 'SS (SUB New Britain Trench), NB/MN (OSR), AU/WL', keyLandformAndHazard: 'New Britain Arc (Rabaul caldera)' },
  { code: 'SC', name: 'Scotia', tier: 'Small', speedMmYr: 16.2, direction: 'NE', neighboursAndClasses: 'SA/AN (OTF N & S Scotia Ridges), SW (OSR), SL', keyLandformAndHazard: 'Drake Passage — ACC Southern Ocean gateway' },
  { code: 'SL', name: 'Shetland', tier: 'Micro', speedMmYr: 4.6, direction: 'NNW', neighboursAndClasses: 'AN (OSR Bransfield Strait), SC', keyLandformAndHazard: 'South Shetland Islands, Deception Island caldera' },
  { code: 'SO', name: 'Somalia', tier: 'Small', speedMmYr: 31.0, direction: 'NE', neighboursAndClasses: 'AF (CRB East African Rift), AR (OSR Gulf of Aden), IN (OSR Carlsberg Ridge)', keyLandformAndHazard: 'East African Rift Valley, Afar Triple Junction, Carlsberg Ridge' },
  { code: 'SS', name: 'Solomon Sea', tier: 'Micro', speedMmYr: 87.6, direction: 'N', neighboursAndClasses: 'SB (SUB New Britain Trench 9,140 m), PA (SUB), WL (OSR)', keyLandformAndHazard: 'New Britain & San Cristobal Trenches' },
  { code: 'SU', name: 'Sunda', tier: 'Small', speedMmYr: 32.2, direction: 'ESE', neighboursAndClasses: 'AU (SUB Java Trench 67.9 mm/yr), BU (CTF/OSR), PS (SUB Philippine 100.9 mm/yr)', keyLandformAndHazard: 'Sumatra–Java–Borneo, Tambora 1815, Krakatau 1883' },
  { code: 'SW', name: 'Sandwich', tier: 'Micro', speedMmYr: 72.6, direction: 'ENE', neighboursAndClasses: 'SA (SUB South Sandwich Trench 8,266 m), SC (OSR), AN', keyLandformAndHazard: 'South Sandwich Volcanic Arc' },
  { code: 'TI', name: 'Timor', tier: 'Micro', speedMmYr: 54.7, direction: 'N', neighboursAndClasses: 'AU (CCB Timor Trough), BS (CCB Wetar Thrust), SU', keyLandformAndHazard: 'Timor-Leste arc–continent collision' },
  { code: 'TO', name: 'Tonga', tier: 'Micro', speedMmYr: 87.3, direction: 'E', neighboursAndClasses: 'PA (SUB Tonga Trench — world’s fastest subduction), NI (OSR Lau Basin), KE', keyLandformAndHazard: 'Tonga Trench Horizon Deep (10,882 m), Hunga Tonga (Jan 2022, VEI about 5.8)' },
  { code: 'WL', name: 'Woodlark', tier: 'Micro', speedMmYr: 78.5, direction: 'NNE', neighboursAndClasses: 'AU (OSR Woodlark Basin propagating continental rift), SS (SUB), MO/SB', keyLandformAndHazard: 'World’s fastest active continental breakup analog' },
  { code: 'YZ', name: 'Yangtze', tier: 'Small', speedMmYr: 36.6, direction: 'ESE', neighboursAndClasses: 'EU (CCB Longmenshan), AM/ON/SU/PS', keyLandformAndHazard: 'South China Block, Sichuan Basin; 2008 Wenchuan Mw 7.9' },
];

export const PLATE_KINEMATICS_BY_CODE: Record<string, PlateKinematics> = Object.fromEntries(
  ALL_52_PLATES.map((p) => [p.code, p])
);

export interface RingOfFireSegment {
  id: number;
  segment: string;
  plates: string;
  trenchDepth: string;
  volcanicArc: string;
  largestQuake: string;
  largestEruption: string;
}

/** C.2 Pacific Ring of Fire: all 12 segments (~40,000 km). */
export const RING_OF_FIRE_SEGMENTS: RingOfFireSegment[] = [
  { id: 1, segment: 'Aleutians', plates: 'PA under NA', trenchDepth: 'Aleutian Trench (7,823–7,890 m)', volcanicArc: 'Shishaldin, Pavlof, Okmok', largestQuake: '1965 Rat Islands Mw 8.7 / 1957 Andreanof Mw 8.6', largestEruption: 'Okmok (100 BCE / 2008)' },
  { id: 2, segment: 'Kamchatka–Kurils', plates: 'PA under OK', trenchDepth: 'Kuril–Kamchatka (9,604–9,710 m)', volcanicArc: 'Klyuchevskoy, Shiveluch', largestQuake: '1952 Severo-Kurilsk Mw 9.0 & 29 Jul 2025 Kamchatka Mw 8.8', largestEruption: 'Ksudach (1907 VEI 5)' },
  { id: 3, segment: 'Japan Trench', plates: 'PA under OK', trenchDepth: 'Japan Trench (8,412 m)', volcanicArc: 'NE Honshu Arc, Mt. Fuji near triple junction', largestQuake: '11 Mar 2011 Tōhoku Mw 9.0', largestEruption: 'Mt. Fuji 1707 Hōei (VEI 5)' },
  { id: 4, segment: 'Izu–Bonin–Marianas', plates: 'PA under PS & MA', trenchDepth: 'Mariana Challenger Deep (10,925–10,994 m)', volcanicArc: 'Nishinoshima, Pagan', largestQuake: '2015 Bonin Mw 7.8 (deep 664 km)', largestEruption: 'Pagan (1981 VEI 4)' },
  { id: 5, segment: 'Philippines', plates: 'PS under SU (E) / SU under PS (W)', trenchDepth: 'Philippine Trench (10,540 m) & Manila Trench', volcanicArc: 'Mt. Pinatubo, Mayon, Taal', largestQuake: '1976 Moro Gulf Mw 8.0', largestEruption: '1991 Mt. Pinatubo (VEI 6, cooled Earth ~0.5 °C)' },
  { id: 6, segment: 'Indonesia (Sunda Arc extension)', plates: 'AU/IN under SU & BU', trenchDepth: 'Java Trench (7,192 m)', volcanicArc: 'Tambora, Krakatau, Toba, Barren Island', largestQuake: '26 Dec 2004 Sumatra–Andaman Mw 9.1', largestEruption: '1815 Tambora (VEI 7, Year Without a Summer)' },
  { id: 7, segment: 'Tonga–Kermadec', plates: 'PA under TO & KE', trenchDepth: 'Tonga Horizon Deep (10,882 m)', volcanicArc: 'Hunga Tonga–Hunga Haʻapai', largestQuake: '2021 Kermadec Mw 8.1', largestEruption: 'Jan 2022 Hunga Tonga (VEI about 5.8, global atmospheric shockwave)' },
  { id: 8, segment: 'New Zealand', plates: 'PA under AU / Alpine Fault', trenchDepth: 'Hikurangi Trough / Puysegur (6,300 m)', volcanicArc: 'Taupō Zone, White Island, Mt. Taranaki', largestQuake: '1855 Wairarapa Mw 8.2', largestEruption: '232 CE Taupō Hatepe (VEI 7)' },
  { id: 9, segment: 'Andes (Chile & Peru)', plates: 'NZ under SA/AP/ND', trenchDepth: 'Peru–Chile Richards Deep (8,055–8,060 m)', volcanicArc: 'Cotopaxi, Tungurahua, Villarrica', largestQuake: '22 May 1960 Valdivia Mw 9.5 (largest recorded)', largestEruption: '1600 Huaynaputina (VEI 6)' },
  { id: 10, segment: 'Central America', plates: 'CO under CA & NA', trenchDepth: 'Middle America Trench (~6,669 m)', volcanicArc: 'Fuego, Popocatépetl, Arenal', largestQuake: '2017 Chiapas Mw 8.2 / 1985 Michoacán Mw 8.0', largestEruption: '1902 Santa María (VEI 6)' },
  { id: 11, segment: 'Cascades', plates: 'JF under NA', trenchDepth: 'Cascadia Subduction Zone (sediment-buried)', volcanicArc: 'Mt. St. Helens, Rainier, Crater Lake', largestQuake: '26 Jan 1700 Cascadia Mw 8.7–9.2 (Orphan Tsunami)', largestEruption: '18 May 1980 Mt. St. Helens (VEI 5)' },
  { id: 12, segment: 'Alaska', plates: 'PA under NA', trenchDepth: 'Eastern Aleutian Trench (~7,500 m)', volcanicArc: 'Novarupta–Katmai, Redoubt', largestQuake: '27 Mar 1964 Alaska Mw 9.2 (2nd largest recorded)', largestEruption: '1912 Novarupta (VEI 6, largest of 20th c.)' },
];

export interface HazardLayerSummary {
  id: string;
  name: string;
  primarySource: string;
  keyFacts: string;
  updateNote: string;
}

/** C.3 Six Hazard Layers for Globe Integration (with 2025–2026 updates). */
export const INDIA_AND_GLOBAL_HAZARDS: HazardLayerSummary[] = [
  { id: 'haz_seismic_india', name: 'Seismic Zones of India (BIS IS 1893:2016)', primarySource: 'BIS / data.gov.in', keyFacts: 'Four zones: II (0.10), III (0.16), IV (0.24), V (0.36); ~59% of landmass moderate-to-high (Zones III–V). No Zone I since 2002.', updateNote: 'Nov 2025 BIS Zone VI revision was formally withdrawn on 3 March 2026, reinstating IS 1893:2016 as the active legal standard.' },
  { id: 'haz_nio_cyclones', name: 'North Indian Ocean Cyclone Tracks', primarySource: 'IMD RSMC New Delhi + NOAA IBTrACS', keyFacts: 'Bimodal peak (May pre-monsoon, Oct–Nov post-monsoon); NDMA: about 76% of the legacy 7,516.6 km coastline is prone to cyclones and tsunamis.', updateNote: 'Bay of Bengal spawns stronger landfalling cyclones than Arabian Sea due to warm SST >28 °C and low wind shear in Oct–Nov.' },
  { id: 'haz_landslides', name: 'Landslide-Prone Areas of India', primarySource: 'ISRO NRSC Landslide Atlas (2023) / GSI Bhukosh', keyFacts: '12.6% of landmass (0.42M km²) excl. snow; of mapped landslides, 66.5% are in the NW Himalaya, 18.8% in the NE Himalaya and 14.7% in the Western Ghats (2024 Wayanad).', updateNote: 'Rudraprayag & Tehri (Uttarakhand) lead national district exposure.' },
  { id: 'haz_floods', name: 'Flood-Prone Basins of India', primarySource: 'NDMA / CWC / ISRO-Bhuvan', keyFacts: '>40 Mha (~12% of landmass) flood-prone; chronic belts in Brahmaputra valley, North Bihar (Kosi–Gandak avulsion), E UP, WB, Mahanadi–Godavari–Krishna deltas.', updateNote: '~73% of Bihar is flood-prone due to low gradient & Himalayan silt load.' },
  { id: 'haz_drought', name: 'Drought-Prone Cultivations', primarySource: 'IMD SPI / ICAR-CRIDA', keyFacts: '~68% of cultivable area drought-vulnerable across Thar, Gujarat, Marathwada/Vidarbha rain shadow, Rayalaseema & interior Karnataka.', updateNote: 'Linked closely to El Niño & positive IOD / MJO break phases.' },
  { id: 'haz_volcanoes', name: 'Holocene & India Tectonic Volcanism', primarySource: 'USGS / Public Domain coordinates (GVP restricted commercial noted in DATA_SOURCES.md)', keyFacts: 'Subduction arcs concentrate strato-volcanoes (Andaman Barren Island — India’s only active volcano; Baratang is a non-magmatic methane mud diapir).', updateNote: 'Nov 2025 East African Rift Hayli Gubbi eruption & Pacific Ring of Fire arcs.' },
];

export interface CoreLandformEntry {
  id: number;
  name: string;
  geneticType: string;
  processChain: string;
  lat: number;
  lon: number;
}

/** C.4 Complete 60 Core UPSC Landforms (process chain + verified coordinates). */
export const CORE_60_LANDFORMS: CoreLandformEntry[] = [
  { id: 1, name: 'Himalayas', geneticType: 'Young Fold Mountain', processChain: 'IN–EU continental collision (45 mm/yr) thrusting Tethys sediments upward', lat: 28.0, lon: 86.93 },
  { id: 2, name: 'Andes Cordillera', geneticType: 'Fold–Volcanic Mountain', processChain: 'NZ ocean–continent subduction under SA + flux-melted magma arcs', lat: -32.65, lon: -70.01 },
  { id: 3, name: 'Alps', geneticType: 'Young Fold Mountain', processChain: 'Africa/Adria convergence closing Alpine Tethys + Pleistocene glacial sculpting', lat: 45.83, lon: 6.87 },
  { id: 4, name: 'Rockies', geneticType: 'Fold–Laramide Mountain', processChain: 'Shallow flat-slab Farallon subduction transmitting compression far inland', lat: 40.34, lon: -105.68 },
  { id: 5, name: 'Aravalli Range', geneticType: 'Relict Fold Mountain', processChain: 'Precambrian Proterozoic fold belt worn down over >1.5 Ga (Guru Shikhar 1,722 m)', lat: 24.65, lon: 72.78 },
  { id: 6, name: 'Vindhya & Satpura', geneticType: 'Block Mountains (Horsts)', processChain: 'Crustal tension uplifting horst blocks beside Narmada–Tapi grabens', lat: 22.47, lon: 78.43 },
  { id: 7, name: 'Black Forest & Vosges', geneticType: 'Block Mountains', processChain: 'Rhine dome extension dropping central block into Rhine Graben', lat: 48.0, lon: 8.15 },
  { id: 8, name: 'East African Rift Valley', geneticType: 'Continental Rift (CRB)', processChain: 'Afar mantle plume doming & splitting Somalia from Africa', lat: -3.0, lon: 36.0 },
  { id: 9, name: 'Narmada–Tapi Rift Valley', geneticType: 'Intracratonic Graben', processChain: 'Reactivated SONATA fault zone channels west-flowing rivers into Arabian Sea', lat: 22.7, lon: 77.7 },
  { id: 10, name: 'Mid-Atlantic Ridge', geneticType: 'Oceanic Spreading Ridge (OSR)', processChain: 'Mantle upwelling separating NA/SA from EU/AF (~25 mm/yr)', lat: 64.25, lon: -21.12 },
  { id: 11, name: 'Deccan Traps', geneticType: 'Flood Basalt Plateau', processChain: '~66 Ma passage of Indian Plate over Réunion plume erupting regur parent basalt', lat: 19.0, lon: 75.5 },
  { id: 12, name: 'Western Ghats Escarpment', geneticType: 'Fault Scarp / Passive Margin', processChain: '~65 Ma India–Seychelles rifting uplifted western scarp across 6 Indian states', lat: 17.92, lon: 73.66 },
  { id: 13, name: 'Shillong (Meghalaya) Plateau', geneticType: 'Detached Peninsular Horst', processChain: 'Peninsular block separated by Malda/Garo–Rajmahal Fault & uplifted', lat: 25.57, lon: 91.88 },
  { id: 14, name: 'Tibetan Plateau', geneticType: 'Tectonic Intermontane Plateau', processChain: 'IN–EU collision doubling continental crust (~70 km) + monsoon heat dome', lat: 32.5, lon: 88.5 },
  { id: 15, name: 'Chota Nagpur Plateau', geneticType: 'Uplifted Peneplain / Shield', processChain: 'Archaean craton uplifted in Cenozoic steps with Gondwana coal rift troughs', lat: 23.35, lon: 85.33 },
  { id: 16, name: 'Eastern Ghats', geneticType: 'Dissected Residual Hills', processChain: 'Precambrian orogen dissected by east-flowing peninsular rivers', lat: 18.97, lon: 84.37 },
  { id: 17, name: 'Barren Island', geneticType: 'Subduction Stratovolcano', processChain: 'Oblique IN oceanic subduction beneath Burma microplate; India’s only active volcano', lat: 12.28, lon: 93.86 },
  { id: 18, name: 'Hawaiian Shield Volcanoes', geneticType: 'Intraplate Hotspot Shield', processChain: 'Fixed mantle plume piercing moving Pacific Plate erupting fluid basalt', lat: 19.47, lon: -155.6 },
  { id: 19, name: 'Mt. Fuji / Mt. Pinatubo', geneticType: 'Composite Stratovolcano', processChain: 'Viscous andesitic lava & ash layers built above subducting slabs', lat: 35.36, lon: 138.73 },
  { id: 20, name: 'Lake Toba / Yellowstone', geneticType: 'Supervolcano Caldera', processChain: 'Explosive evacuation of magma chamber causing roof collapse', lat: 2.68, lon: 98.88 },
  { id: 21, name: 'Lonar Crater, Maharashtra', geneticType: 'Hyper-Velocity Impact Crater', processChain: 'Meteorite impact into Deccan Trap basalt about 570,000 years ago (Ar–Ar date, Jourdan et al. 2011), now a saline, alkaline lake', lat: 19.98, lon: 76.51 },
  { id: 22, name: 'Baratang Mud Volcanoes', geneticType: 'Tectonic Mud Diapir', processChain: 'Overpressured clay & methane squeezed up Andaman accretionary prism (non-magmatic)', lat: 12.13, lon: 92.79 },
  { id: 23, name: 'Mariana Trench', geneticType: 'Oceanic Subduction Trench', processChain: 'Dense Jurassic Pacific lithosphere sinking beneath Mariana Plate (10,925–10,994 m)', lat: 11.37, lon: 142.59 },
  { id: 24, name: 'Grand Canyon', geneticType: 'Fluvial Incised Canyon', processChain: 'Colorado Plateau uplift + vertical Colorado River incision', lat: 36.1, lon: -112.11 },
  { id: 25, name: 'Gandikota Canyon, AP', geneticType: 'Fluvial Gorge', processChain: 'Pennar River carving horizontal quartzite beds of Erramala Hills', lat: 14.81, lon: 78.29 },
  { id: 26, name: 'Dihang / Tsangpo Gorge', geneticType: 'Antecedent Syntaxial Gorge', processChain: 'Brahmaputra incised through rapidly uplifting Namcha Barwa syntaxis', lat: 29.77, lon: 95.08 },
  { id: 27, name: 'Bhedaghat / Dhuandhar Falls', geneticType: 'Knickpoint Waterfall', processChain: 'Narmada plunging over resistant marble ledge inside rift valley', lat: 23.12, lon: 79.81 },
  { id: 28, name: 'Jog Falls, Karnataka', geneticType: 'Escarpment Waterfall', processChain: 'Sharavati River dropping 253 m off the faulted Western Ghats scarp', lat: 14.23, lon: 74.81 },
  { id: 29, name: 'Ganga–Brahmaputra Delta', geneticType: 'Arcuate–Tide-Dominated Delta', processChain: 'Huge Himalayan silt load deposited on gentle Bay of Bengal shelf (~80,000 km²)', lat: 22.0, lon: 89.5 },
  { id: 30, name: 'Mississippi Delta', geneticType: 'Bird’s-Foot Delta', processChain: 'Fine sediment load outpacing weak Gulf micro-tides', lat: 29.15, lon: -89.25 },
  { id: 31, name: 'Narmada / Tapi Estuaries', geneticType: 'Funnel-Shaped Estuary', processChain: 'Steep rift gradient, hard basalt bed & Khambhat tides flush silt', lat: 21.65, lon: 72.6 },
  { id: 32, name: 'Majuli Island, Assam', geneticType: 'Braided Riverine Island', processChain: 'Extreme Brahmaputra silt deposition & channel shifting inside tectonic valley', lat: 26.95, lon: 94.17 },
  { id: 33, name: 'Kanwar Taal (Kabar), Bihar', geneticType: 'Oxbow Lake', processChain: 'Cutoff meander loop abandoned by the Burhi Gandak River (not Gandak mainstem)', lat: 25.62, lon: 86.14 },
  { id: 34, name: 'Kosi Alluvial Megafan', geneticType: 'Inland Alluvial Fan', processChain: 'Slope break at Bihar plain forces Kosi silt dumping & 133 km westward avulsion', lat: 26.1, lon: 86.8 },
  { id: 35, name: 'Bhabar & Terai Belts', geneticType: 'Piedmont Alluvial Belts', processChain: 'Porous Shiwalik gravels lose streams (Bhabar); fine silt springs re-emerge (Terai)', lat: 29.2, lon: 79.5 },
  { id: 36, name: 'Chambal Badlands', geneticType: 'Gully-Eroded Badlands', processChain: 'Monsoon gully erosion into thick uplifted alluvium', lat: 26.65, lon: 77.9 },
  { id: 37, name: 'Duns (Dehra Dun)', geneticType: 'Structural Intermontane Valley', processChain: 'Synclinal valleys between Lesser Himalaya and Shiwaliks filled by gravel fans', lat: 30.32, lon: 78.03 },
  { id: 38, name: 'Karewas, Kashmir', geneticType: 'Glacio-Fluvio-Lacustrine Terraces', processChain: 'Uplifted Pleistocene lake terraces famous for Zafran saffron', lat: 34.02, lon: 74.93 },
  { id: 39, name: 'Norwegian Fjords', geneticType: 'Submergent Glacial Trough', processChain: 'Over-deepened U-shaped glacial troughs flooded by Holocene sea rise', lat: 62.1, lon: 7.09 },
  { id: 40, name: 'Matterhorn / Shivling', geneticType: 'Glacial Horn & Arêtes', processChain: 'Intersecting cirque headwall erosion carving pyramidal peaks', lat: 45.98, lon: 7.66 },
  { id: 41, name: 'South Lhonak Moraine Lake', geneticType: 'Proglacial Moraine-Dammed Lake', processChain: 'Glacial retreat behind loose moraine dam posing acute GLOF risk', lat: 27.91, lon: 88.2 },
  { id: 42, name: 'Eskers & Drumlins', geneticType: 'Glacio-Fluvial & Till Deposits', processChain: 'Subglacial meltwater gravel ridges (eskers) & ice-molded till hills (drumlins)', lat: 61.5, lon: 24.5 },
  { id: 43, name: 'Dinaric / Guilin Karst', geneticType: 'Limestone Karst Topography', processChain: 'Acidic carbonic rainwater dissolving jointed limestone into towers & sinkholes', lat: 25.27, lon: 110.29 },
  { id: 44, name: 'Borra & Krem Liat Prah Caves', geneticType: 'Subterranean Karst Caverns', processChain: 'Groundwater solution along Meghalaya/Eastern Ghats limestone joints', lat: 25.33, lon: 92.37 },
  { id: 45, name: 'Thar Barchan & Seif Dunes', geneticType: 'Aeolian Sand Dunes', processChain: 'Unidirectional winds carve crescent barchans; shifting winds align seif ridges', lat: 26.83, lon: 70.52 },
  { id: 46, name: 'Loess Plateau, China', geneticType: 'Aeolian Silt Blanket', processChain: 'Winter NW winds carried >100 m porous Gobi silt into the Yellow River basin', lat: 36.5, lon: 109.5 },
  { id: 47, name: 'Yardangs & Mushroom Rocks', geneticType: 'Aeolian Abrasion Landforms', processChain: 'Near-ground sand blasting undercutting softer strata below resistant caps', lat: 40.5, lon: 93.0 },
  { id: 48, name: 'Sambhar Playa / Bolson', geneticType: 'Desert Ephemeral Salt Lake', processChain: 'Internal centripetal drainage into closed Aravalli basin', lat: 26.93, lon: 75.09 },
  { id: 49, name: 'Rann of Kutch', geneticType: 'Emergent Tectonic Salt Marsh', processChain: 'Repeated sea-level falls & tectonic fault uplift (1819 Allah Bund) exposed mudflats', lat: 24.0, lon: 70.0 },
  { id: 50, name: 'Great Barrier Reef', geneticType: 'Barrier Coral Reef', processChain: 'Warm shallow clear shelf carbonate reef ecosystems threatened by thermal bleaching', lat: -18.28, lon: 147.7 },
  { id: 51, name: 'Lakshadweep Atolls', geneticType: 'Coral Atolls (Darwin Subsidence)', processChain: 'Fringing reefs enclosing lagoons around subsiding volcanic seamounts', lat: 10.57, lon: 72.64 },
  { id: 52, name: 'Chilika & Pulicat Lagoons', geneticType: 'Coastal Barrier-Spit Lagoons', processChain: 'Longshore drift sandbars sealing brackish coastal lagoons (Pulicat spans AP & TN)', lat: 19.72, lon: 85.32 },
  { id: 53, name: 'Konkan Ria & Dalmatian Coasts', geneticType: 'Submergent Tectonic Coasts', processChain: 'Sea-level rise drowning river valleys (rias) & coast-parallel ridges', lat: 16.99, lon: 73.3 },
  { id: 54, name: 'Malabar Kayals (Vembanad)', geneticType: 'Emergent Coastal Backwaters', processChain: 'Sandbar accretion & coastal emergence trapping monsoon rivers behind barrier spits', lat: 9.6, lon: 76.4 },
  { id: 55, name: 'Adam’s Bridge (Ram Setu)', geneticType: 'Marine Limestone Shoal Chain', processChain: 'Shallow carbonate sandbanks linking Pamban to Mannar across Palk Strait (exposed at LGM -120 m)', lat: 9.12, lon: 79.52 },
  { id: 56, name: 'Twelve Apostles / Sea Stacks', geneticType: 'Marine Wave-Erosion Stacks', processChain: 'Wave refraction cutting sea caves → arches → collapsed isolated stacks', lat: -38.67, lon: 143.1 },
  { id: 57, name: 'Laterite Duricrust (W Ghats)', geneticType: 'Chemical Weathering Crust', processChain: 'Heavy monsoon rain + dry heat leach silica, leaving hard Fe/Al oxides for cashew/tapioca', lat: 12.5, lon: 75.0 },
  { id: 58, name: 'Tors & Exfoliation Domes (Hampi)', geneticType: 'Granitic Mechanical Weathering', processChain: 'Unloading joints + spheroidal weathering exposing stacked Dharwar granite tors', lat: 15.33, lon: 76.46 },
  { id: 59, name: 'Guyots & Seamounts (Emperor)', geneticType: 'Submarine Volcanic Guyots', processChain: 'Wave-planed volcanic islands subsided below sea level as lithosphere cooled', lat: 41.0, lon: 170.0 },
  { id: 60, name: 'Swatch of No Ground', geneticType: 'Submarine Margin Canyon', processChain: 'Turbidity currents & LGM low-stand Ganga–Brahmaputra incision feeding Bengal Fan', lat: 21.4, lon: 89.55 },
];

export interface ChokepointOrCorridor {
  id: string;
  name: string;
  connects: string;
  metric: string;
  geopoliticalNote: string;
  lat: number;
  lon: number;
}

/** E.3 Maritime Chokepoints, Indian Degree Channels & Strategic Corridors. */
export const CHOKEPOINTS_AND_CORRIDORS: ChokepointOrCorridor[] = [
  { id: 'cp_malacca', name: 'Strait of Malacca', connects: 'Andaman Sea ↔ South China Sea', metric: '22.8–23.2 Mb/d oil (~29% seaborne); narrowest 2.7 km', geopoliticalNote: 'World’s busiest oil chokepoint; flanked near India’s Andaman & Nicobar Command.', lat: 1.25, lon: 103.65 },
  { id: 'cp_hormuz', name: 'Strait of Hormuz', connects: 'Persian Gulf ↔ Gulf of Oman / Arabian Sea', metric: '20.9 Mb/d oil (~20% global oil & LNG)', geopoliticalNote: 'Active 2026 tanker risk zone affecting energy imports for India and East Asia.', lat: 26.57, lon: 56.25 },
  { id: 'cp_suez', name: 'Suez Canal + SUMED', connects: 'Red Sea ↔ Mediterranean Sea', metric: '4.9–5.4 Mb/d (halved vs ~9 Mb/d in 2023 due to diversions)', geopoliticalNote: 'Red Sea crisis diverts Europe–Asia shipping around Cape of Good Hope (+10–14 days).', lat: 30.58, lon: 32.27 },
  { id: 'cp_bab_el_mandeb', name: 'Bab el-Mandeb', connects: 'Red Sea ↔ Gulf of Aden (split by Perim Island)', metric: '4.2 Mb/d; ~26 km wide', geopoliticalNote: 'Southern maritime gate to Suez; Perim Island divides eastern/western navigation lanes.', lat: 12.58, lon: 43.33 },
  { id: 'cp_turkish_straits', name: 'Turkish Straits (Bosporus + Dardanelles)', connects: 'Black Sea ↔ Sea of Marmara ↔ Mediterranean', metric: '2.9–3.7 Mb/d; >45,000 vessels/yr', geopoliticalNote: 'Governed by the 1936 Montreux Convention regulating warship transit.', lat: 41.12, lon: 29.08 },
  { id: 'cp_panama', name: 'Panama Canal', connects: 'Atlantic / Caribbean ↔ Pacific (80 km)', metric: '2.3 Mb/d liquids (~3% global oil)', geopoliticalNote: '2023–24 El Niño drought cut Gatun Lake locks capacity before 2025 recovery.', lat: 9.08, lon: -79.68 },
  { id: 'cp_lombok_sunda', name: 'Lombok & Sunda Straits', connects: 'Indian Ocean ↔ Java / Makassar Seas', metric: 'Deep-draft >25 m VLCC Malacca bypass', geopoliticalNote: 'Lombok avoids Sunda’s shallow Krakatau volcanic sill at +1,000 nmi distance.', lat: -8.65, lon: 115.72 },
  { id: 'cp_six_nine_ten_eight', name: 'Indian Ocean Degree Channels (6°, 8°, 9°, 10°)', connects: '6° Great Nicobar–Sumatra | 8° Minicoy–Maldives | 9° Lakshadweep–Minicoy | 10° Andaman–Nicobar', metric: '~40 nmi from East–West global SLOC', geopoliticalNote: 'Core Indian maritime gates; INS Jatayu commissioned on Minicoy (2024).', lat: 8.3, lon: 73.05 },
  { id: 'corr_instc', name: 'INSTC Corridor', connects: 'Mumbai → Chabahar/Bandar Abbas → Caspian → Russia', metric: '7,200 km multimodal sea–rail–road', geopoliticalNote: 'India–Iran–Russia corridor cutting Suez transit ~30–40%, facing sanctions/Iran friction.', lat: 25.3, lon: 60.61 },
  { id: 'corr_imec', name: 'IMEC Corridor', connects: 'India (Mundra/JNPA) → UAE → Saudi Arabia → Jordan → Haifa → Greece', metric: 'Launched Sept 2023 New Delhi G20', geopoliticalNote: 'Dual rail–shipping–hydrogen–cable arc delayed by West Asia conflict.', lat: 24.45, lon: 54.38 },
  { id: 'corr_kaladan', name: 'Kaladan Multi-Modal (KMTTP)', connects: 'Kolkata → Sittwe Port (539 km) → Kaladan River → Paletwa → Zorinpui (Mizoram)', metric: 'Avoids Siliguri Chicken’s Neck corridor', geopoliticalNote: 'Sittwe Port operated by IPGL, land road stalled by Myanmar Chin/Arakan conflict.', lat: 20.15, lon: 92.9 },
  { id: 'corr_imt', name: 'IMT Trilateral Highway', connects: 'Moreh (Manipur) → Tamu–Mandalay (Myanmar) → Mae Sot (Thailand)', metric: '~1,400 km land link to ASEAN', geopoliticalNote: 'Core Act East overland artery paused along Myanmar segments.', lat: 24.25, lon: 94.31 },
  { id: 'corr_cpec_bri', name: 'BRI & CPEC (India Position)', connects: 'Kashgar (Xinjiang) → Khunjerab → Gilgit-Baltistan → Gwadar Port', metric: 'Opposed by India on sovereignty grounds', geopoliticalNote: 'Passes through Pakistan-occupied Kashmir (Gilgit-Baltistan), violating India’s territorial integrity.', lat: 35.92, lon: 74.3 },
];

export interface IndiaBorderSummary {
  neighbour: string;
  lengthKmMha: number;
  statesOrUts: string[];
  lineAndForce: string;
  surveyOfIndiaPosition: string;
}

/** F.1 India Borders (15,106.7 km land frontier; 11,098.81 km coastline vs legacy 7,516.6 km) & SoI Policy. */
export const INDIA_BORDERS_POLICY: IndiaBorderSummary[] = [
  { neighbour: 'Bangladesh', lengthKmMha: 4096.7, statesOrUts: ['West Bengal (~2,216–2,509 km longest single state stretch)', 'Assam', 'Meghalaya', 'Tripura', 'Mizoram'], lineAndForce: 'Radcliffe Line · BSF', surveyOfIndiaPosition: 'Land enclaves settled via 100th Constitutional Amendment (2015); maritime boundary settled by 2014 PCA Award under UNCLOS.' },
  { neighbour: 'China', lengthKmMha: 3488.0, statesOrUts: ['Ladakh', 'Himachal Pradesh', 'Uttarakhand', 'Sikkim', 'Arunachal Pradesh'], lineAndForce: 'LAC / McMahon Line · ITBP', surveyOfIndiaPosition: 'Aksai Chin (UT of Ladakh) & Arunachal Pradesh shown as integral parts of India.' },
  { neighbour: 'Pakistan', lengthKmMha: 3323.0, statesOrUts: ['Gujarat', 'Rajasthan', 'Punjab', 'Jammu & Kashmir', 'Ladakh'], lineAndForce: 'Radcliffe IB / LoC (1972 Simla) / AGPL Siachen · BSF & Army', surveyOfIndiaPosition: 'PoK & Gilgit-Baltistan shown inside J&K and Ladakh UTs; Sir Creek asserts mid-channel Thalweg principle (only unsettled Indian maritime sector).' },
  { neighbour: 'Nepal', lengthKmMha: 1751.0, statesOrUts: ['Uttarakhand', 'Uttar Pradesh', 'Bihar', 'West Bengal', 'Sikkim'], lineAndForce: 'Open border (1950 Peace & Friendship Treaty) · SSB', surveyOfIndiaPosition: 'Kalapani–Lipulekh administered inside Pithoragarh, Uttarakhand; Nepal’s 2020 map amendment invokes Treaty of Sugauli reading.' },
  { neighbour: 'Myanmar', lengthKmMha: 1643.0, statesOrUts: ['Arunachal Pradesh', 'Nagaland', 'Manipur', 'Mizoram'], lineAndForce: '1967 Boundary Agreement · Assam Rifles', surveyOfIndiaPosition: 'Free Movement Regime (FMR) curtailed in 2024 with border fencing ongoing; maritime tri-junctions settled (1986–1993).' },
  { neighbour: 'Bhutan', lengthKmMha: 699.0, statesOrUts: ['Sikkim', 'West Bengal', 'Assam', 'Arunachal Pradesh'], lineAndForce: 'Open border (2007 Friendship Treaty) · SSB', surveyOfIndiaPosition: 'Demarcated; Doklam tri-junction remains closely monitored.' },
  { neighbour: 'Afghanistan', lengthKmMha: 106.0, statesOrUts: ['Ladakh (Wakhan Corridor contact)'], lineAndForce: 'Wakhan–Gilgit contact line', surveyOfIndiaPosition: 'Official Survey of India maps retain a 106 km boundary with Afghanistan’s Wakhan Corridor in Gilgit-Baltistan.' },
];

export const INDIA_COASTLINE_STATS = {
  landFrontierKm: 15106.7,
  modernCoastlineKm: 11098.81,
  legacyCoastlineKm: 7516.6,
  reMeasurementNote: 'Re-measured at 11,098.81 km by Survey of India / MHA in 2023–24 via 1:250,000 GIS mapping vs. legacy 1970 / NCERT 7,516.6 km figure.',
};

export interface VerifiedProjectEntry {
  id: string;
  name: string;
  iso3: string;
  lat: number;
  lon: number;
  summary: string;
  sourceTitle: string;
}

/** F.3 Flagship Indian Overseas Development Projects (all verified MEA/PMO/APSEZ records). */
export const OVERSEAS_PROJECTS: VerifiedProjectEntry[] = [
  { id: 'pf-proj-chabahar', name: 'Chabahar Port — Shahid Beheshti Terminal (IPGL)', iso3: 'IRN', lat: 25.296, lon: 60.606, summary: 'India’s deep-water port gateway bypassing Pakistan toward Afghanistan and INSTC; US sanctions waiver ended April 2026.', sourceTitle: 'MEA Lok Sabha Reply / NMF 2026' },
  { id: 'pf-proj-kaladan-sittwe', name: 'Kaladan Multi-Modal Project — Sittwe Deep-Water Port', iso3: 'MMR', lat: 20.146, lon: 92.898, summary: 'Connects Kolkata via Bay of Bengal to Sittwe and inland up the Kaladan toward Mizoram as an Act East maritime-land link.', sourceTitle: 'MEA Annual Report 2025' },
  { id: 'pf-proj-salma-dam', name: 'Salma Dam (Afghan–India Friendship Dam, Herat)', iso3: 'AFG', lat: 34.33, lon: 63.825, summary: '42 MW hydropower & 75,000 ha irrigation grant project inaugurated in 2016.', sourceTitle: 'MEA Bilateral Profile' },
  { id: 'pf-proj-afghan-parliament', name: 'Afghan Parliament Building (Kabul)', iso3: 'AFG', lat: 34.477, lon: 69.115, summary: 'USD 90M grant civic infrastructure inaugurated Dec 2015.', sourceTitle: 'MEA Annual Report' },
  { id: 'pf-proj-jaffna-housing', name: 'Indian Housing Project & Jaffna Cultural Centre', iso3: 'LKA', lat: 9.662, lon: 80.026, summary: '50,000 grant houses built across Northern/Eastern/Plantation Sri Lanka.', sourceTitle: 'MEA Sri Lanka Profile' },
  { id: 'pf-proj-agalega', name: 'Agaléga Airstrip & St. James Jetty', iso3: 'MUS', lat: -10.37, lon: 56.605, summary: 'USD 87M grant infrastructure strengthening Western Indian Ocean hydrography & SAGAR maritime monitoring under Mauritian sovereignty.', sourceTitle: 'PMO India 2024' },
  { id: 'pf-proj-colombo-cwit', name: 'Colombo Port West Container Terminal (CWIT)', iso3: 'LKA', lat: 6.943, lon: 79.845, summary: 'Indian-consortium BOT container transshipment terminal expanded to 3.2M TEU.', sourceTitle: 'APSEZ Release Oct 2026' },
];
