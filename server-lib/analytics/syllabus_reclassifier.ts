/**
 * server-lib/analytics/syllabus_reclassifier.ts
 *
 * Deterministic, Zero-Hallucination syllabus reclassification engine for UPSC PYQs.
 * Scores a question's stem + options against the 137 canonical syllabus nodes
 * (server-lib/cron/ingest/syllabus/nodes.ts) using curated domain/leaf rules and
 * canonical node entity matching.
 *
 * Guardrails:
 * - Never invents, paraphrases, or alters any PYQ year, wording, or official answer key.
 * - Routes ambiguous, low-confidence, or non-matching items to
 *   `verification_status: "needs_human_key_check"` for staging under
 *   `content/staging/pyq-research/`.
 */

import { NODES } from "../cron/ingest/syllabus/nodes.js";

export interface ReclassifiableQuestion {
  id: string;
  year?: number | null;
  paper?: string | null;
  stem: string;
  options?: Record<string, string> | string[] | null;
  node_id?: string | null;
  official_key?: string | null;
}

export interface ReclassificationResult {
  questionId: string;
  previousNodeId: string | null;
  decision: "reclassified" | "needs_human_key_check";
  verification_status: "verified" | "needs_human_key_check";
  nodeId: string | null;
  candidateNodeId: string | null;
  confidence: number;
  score: number;
  secondBestScore: number;
  matchedSignals: string[];
  reason: string;
}

export interface StagedPyqResearchItem {
  id: string;
  year: number | null;
  paper: string | null;
  previous_node_id: string | null;
  candidate_node_id: string | null;
  confidence: number;
  verification_status: "needs_human_key_check";
  reason: string;
  matched_signals: string[];
  stem_preview: string;
}

const CANONICAL_NODE_MAP = new Map(NODES.map((n) => [n.id, n]));
export const CANONICAL_SYLLABUS_NODE_IDS = new Set(NODES.map((n) => n.id));

interface LeafRule {
  nodeId: string;
  /** High-precision domain phrases (weight = 5) */
  strong: RegExp[];
  /** Supporting domain terms (weight = 2) */
  support?: RegExp[];
}

/**
 * Curated deterministic leaf rules aligned strictly to the 137 canonical syllabus nodes.
 * Every nodeId here is validated against CANONICAL_SYLLABUS_NODE_IDS at module load.
 */
const LEAF_RULES: LeafRule[] = [
  // --- PRELIMS GENERAL SCIENCE ---
  {
    nodeId: "PRE.SCI.BIO",
    strong: [
      /\b(?:golgi apparatus|mitochondri(?:a|on)|ribosome|telomerase|cellular respiration|atp synthesis|photosynthesis|chlorophyll|xylem|phloem|chromosom|meiosis|mitosis|dna replication|rna polymerase|endoplasmic reticulum|lysosome|osmosis|homeostasis|enzyme|plant hormone|auxin|gibberellin|bryophyte|pteridophyte|gymnosperm|angiosperm)\b/i,
    ],
    support: [/\b(?:cell wall|cytoplasm|nucleus|prokaryot|eukaryot|vertebrate|invertebrate|mammal|amphibian|photosynthetic|pollination|transpiration)\b/i],
  },
  {
    nodeId: "PRE.SCI.DISEASE",
    strong: [
      /\b(?:tuberculosis|malaria|dengue|chikungunya|hepatitis|hiv|aids|influenza|coronavirus|covid-19|antimicrobial resistance|vaccine|immunization|polio|measles|kala-azar|filariasis|leprosy|vitamin deficiency|scurvy|rickets|beriberi|anaemia|diabetes|hypertension|pathogen|zoonotic)\b/i,
    ],
    support: [/\b(?:virus|bacteria|fungal|protozoa|antibody|antigen|epidemic|pandemic|vector-borne|communicable disease)\b/i],
  },
  {
    nodeId: "PRE.SCI.PHYS",
    strong: [
      /\b(?:angular velocity|rigid body|newton(?:'s)? law|ohm(?:'s)? law|faraday|electromagnetic induction|refraction|total internal reflection|diffraction|polarization|doppler effect|thermodynamics|entropy|kinetic energy|potential energy|gravitational|magnetic field|semiconductor diode|transistor|photoelectric|optical fibre|ultrasonic|decibel|focal length|convex lens|concave mirror)\b/i,
    ],
    support: [/\b(?:velocity|acceleration|momentum|torque|wavelength|frequency|voltage|resistance|capacitance|specific heat|latent heat|pressure|buoyancy)\b/i],
  },
  {
    nodeId: "PRE.SCI.CHEM",
    strong: [
      /\b(?:periodic table|atomic number|isotope|allotrope|covalent bond|ionic bond|ph scale|acid rain|neutralization|electrolysis|polymerization|vulcanization|hydrocarbon|alkane|alkene|esterification|saponification|noble gas|halogen|lanthanide|catalyst|oxidation state|molarity|avogadro)\b/i,
    ],
    support: [/\b(?:alkali|hydroxide|carbonate|sulphate|nitrate|ammonia|methane|ethanol|acetic acid|sodium bicarbonate|bleaching powder|alloy|brass|bronze)\b/i],
  },

  // --- GS3 SCIENCE & TECHNOLOGY ---
  {
    nodeId: "GS3.SCI.SPACE",
    strong: [
      /\b(?:isro|pslv|gslv|lvm3|chandrayaan|gaganyaan|aditya-l1|mangalyaan|navic|irnss|geostationary|sun-synchronous|lagrange point|exoplanet|black hole|gravitational wave|james webb|voyager|cryogenic engine|satellite launch|orbiting)\b/i,
    ],
    support: [/\b(?:satellite|spacecraft|astronaut|asteroid|comet|nebula|pulsar|quasar|telescope|rocket)\b/i],
  },
  {
    nodeId: "GS3.SCI.BIOTECH",
    strong: [
      /\b(?:crispr|cas9|gene editing|genetically modified|gm crop|bt cotton|stem cell|cloning|mrna vaccine|recombinant dna|pcr|polymerase chain reaction|genome sequencing|bioremediation|biofortification|car-t|mitochondrial replacement|transgenic)\b/i,
    ],
    support: [/\b(?:biotechnology|genetic engineering|biopharmaceutical|biosimilar|synthetic biology)\b/i],
  },
  {
    nodeId: "GS3.SCI.IT_COMP",
    strong: [
      /\b(?:quantum computing|qubit|artificial intelligence|machine learning|blockchain|cryptocurrency|5g|6g|internet of things|iot|cloud computing|edge computing|augmented reality|virtual reality|supercomputer|semiconductor mission|web 3|deepfake|large language model)\b/i,
    ],
    support: [/\b(?:algorithm|microprocessor|encryption|protocol|bandwidth|spectrum|fiber optic|digital twin)\b/i],
  },
  {
    nodeId: "GS3.SCI.NUCLEAR",
    strong: [
      /\b(?:nuclear reactor|fast breeder|thorium|uranium-235|plutonium|heavy water|nuclear fusion|tokamak|iter|three-stage nuclear|pressurized heavy water|nuclear fission|radioactive decay|enrich(?:ed|ment) uranium)\b/i,
    ],
  },
  {
    nodeId: "GS3.SCI.DEFENCE",
    strong: [
      /\b(?:drdo|brahmos|agni missile|prithvi|akash missile|tejas|ins vikrant|arihant|ballistic missile|cruise missile|hypersonic|s-400|rafale|anti-tank|stealth frigate|nuclear submarine)\b/i,
    ],
  },
  {
    nodeId: "GS3.SCI.IPR",
    strong: [
      /\b(?:intellectual property|patent act|evergreening|compulsory licensing|trips agreement|geographical indication|gi tag|copyright act|trademark|wipo|plant varieties)\b/i,
    ],
  },
  {
    nodeId: "GS3.SCI.NANO",
    strong: [
      /\b(?:nanotechnology|nanoparticle|carbon nanotube|graphene|quantum dot|nanomedicine|nano urea)\b/i,
    ],
  },

  // --- GS1 HISTORY & CULTURE ---
  {
    nodeId: "GS1.HIS.ANCIENT",
    strong: [
      /\b(?:indus valley|harappa|mohenjo-daro|dholavira|lothal|rigveda|vedic period|mahajanapada|maurya|ashoka|arthashastra|kautilya|chandragupta|gupta empire|samudragupta|harshavardhana|sangam age|satavahana|kushana|kanishka|pallava|chalukya|chola|mattavilasa|vichitrachitta|gunabhara|araghatta|buddhism|jainism|tirthankara|bodhisattva|stupa|rock edict|pillar edict|megalith|neolithic|chalcolithic)\b/i,
    ],
    support: [/\b(?:ancient india|ancient ruler|inscription|copper plate|brahmi|kharosthi|prakrit|pali)\b/i],
  },
  {
    nodeId: "GS1.HIS.MEDIEVAL",
    strong: [
      /\b(?:delhi sultanate|alauddin khilji|muhammad bin tughlaq|balban|iltutmish|vijayanagara|krishnadevaraya|bahmani|mughal|babur|akbar|jahangir|shah jahan|aurangzeb|mansabdari|jagirdari|zabt|iqta|maratha|shivaji|peshwa|ashtapradhan|bhakti movement|sufi|kabir|guru nanak|chaitanya|mirabai|alvars|nayanars|ibn battuta|al-biruni|abdul razzaq|nicolo conti)\b/i,
    ],
    support: [/\b(?:medieval india|sultanate|faujdar|subahdar|diwan-i-|khalsa|zimmis)\b/i],
  },
  {
    nodeId: "GS1.HIS.MODERN_EARLY",
    strong: [
      /\b(?:battle of plassey|battle of buxar|subsidiary alliance|doctrine of lapse|permanent settlement|ryotwari|mahalwari|regulating act 1773|pitt(?:'s)? india act|charter act 1813|charter act 1833|santhal rebellion|sanyasi rebellion|paika rebellion|cornwallis|wellesley|dalhousie|bentinck|east india company|carnatic war|anglo-mysore|anglo-maratha)\b/i,
    ],
  },
  {
    nodeId: "GS1.HIS.FREEDOM",
    strong: [
      /\b(?:revolt of 1857|indian national congress|swadeshi movement|partition of bengal|surat split|home rule league|lucknow pact|champaran|kheda|rowlatt|jallianwala bagh|non-cooperation|khilafat|chauri chaura|simon commission|nehru report|dandi march|civil disobedience|round table conference|poona pact|government of india act 1919|government of india act 1935|montagu-chelmsford|morley-minto|august offer|cripps mission|quit india|cabinet mission|indian national army|subhas chandra bose|bhagat singh|gadar party|anushilan samiti|mountbatten plan)\b/i,
    ],
    support: [/\b(?:mahatma gandhi|bal gangadhar tilak|gopal krishna gokhale|dadabhai naoroji|lala lajpat rai|annie besant|moderates|extremists|satyagraha|diarchy|dyarchy)\b/i],
  },
  {
    nodeId: "GS1.HIS.POST_INDEP",
    strong: [
      /\b(?:states reorganisation act|princely states|instrument of accession|operation polo|bhoodan|panchsheel|non-aligned movement|tashkent agreement|shimla agreement|green revolution|emergency of 1975)\b/i,
    ],
  },
  {
    nodeId: "GS1.HIS.WORLD",
    strong: [
      /\b(?:industrial revolution|french revolution|american revolution|world war i|world war ii|treaty of versailles|league of nations|cold war|decolonization|russian revolution|bolshevik|meiji restoration|renaissance|reformation)\b/i,
    ],
  },
  {
    nodeId: "GS1.CUL.ARCH",
    strong: [
      /\b(?:nagara style|dravida style|vesara style|shikhara|vimana|gopuram|garbhagriha|mandapa|panchayatana|ajanta|ellora|elephanta|mahabalipuram|khajuraho|konark|brihadisvara|sanchi stupa|gandhara|mathura school|amaravati school|chola bronze|indo-islamic|pietra dura|rock-cut cave)\b/i,
    ],
  },
  {
    nodeId: "GS1.CUL.PERFORM",
    strong: [
      /\b(?:hindustani classical|carnatic music|teen taal|raga|tala|khali|matra|dhrupad|khayal|thumri|bharatanatyam|kathak|kathakali|kuchipudi|odissi|manipuri|mohiniyattam|sattriya|yakshagana|koodiyattam|theyya?m|chhau|kalbelia|puppetry|goncha festival|hornbill festival|bihu|pongal|onam|bastar)\b/i,
    ],
    support: [/\b(?:classical dance|folk dance|folk theatre|musical instrument|sangeet natak)\b/i],
  },
  {
    nodeId: "GS1.CUL.PAINT_CRAFT",
    strong: [
      /\b(?:mural painting|miniature painting|madhubani|warli|pattachitra|kalamkari|kangra|pahari|kishangarh|bani thani|tanjore painting|phad painting|pashmina|chanderi|kanjeevaram|ikkat|patola|bidriware|dokra)\b/i,
    ],
  },
  {
    nodeId: "GS1.CUL.LIT_PHIL",
    strong: [
      /\b(?:upanishad|vedanta|samkhya|nyaya|vaisheshika|mimamsa|advaita|vishishtadvaita|dvaita|charvaka|lokayata|ajivika|tripitaka|abhidhamma|jataka|sangam literature|tolkappiyam|silappadikaram|kalidasa|banabhatta|natyashastra|classical language|unesco world heritage)\b/i,
    ],
  },

  // --- GS1 GEOGRAPHY ---
  {
    nodeId: "GS1.GEO.GEOMORPH",
    strong: [
      /\b(?:plate tectonics|continental drift|glacial landform|hanging valley|moraine|cirque|karst topography|stalactite|seismic wave|p-wave|s-wave|epicentre|rift valley|fold mountain|block mountain|igneous rock|sedimentary rock|metamorphic rock|basalt|granite|weathering|volcanism|caldera|asthenosphere|lithosphere)\b/i,
    ],
  },
  {
    nodeId: "GS1.GEO.CLIMATE",
    strong: [
      /\b(?:monsoon|indian ocean dipole|el nino|la nina|enso|western disturbance|jet stream|itcz|inter-tropical convergence|tropical cyclone|anticyclone|coriolis force|trade wind|westerlies|troposphere|stratosphere|temperature inversion|weather element|relative humidity|dew point|isobar|isotherm|koppen|madden-julian)\b/i,
    ],
  },
  {
    nodeId: "GS1.GEO.OCEAN",
    strong: [
      /\b(?:ocean current|kuroshio|gulf stream|humboldt|benguela|agulhas|thermohaline|salinity|continental shelf|abyssal plain|mid-oceanic ridge|mariana trench|coral bleaching|atoll|spring tide|neap tide|polymetallic nodule)\b/i,
    ],
  },
  {
    nodeId: "GS1.GEO.IND_PHYS",
    strong: [
      /\b(?:himalaya|shiwalik|karakoram|pir panjal|western ghats|eastern ghats|deccan plateau|chota nagpur|vindhya|satpura|aravalli|indo-gangetic|brahmaputra|godavari|krishna river|kaveri|narmada|tapi|mahanadi|indus river|tributary|watershed|mountain pass|nathu la|zoji la|shipki la|andaman|nicobar|lakshadweep|estuary|delta)\b/i,
    ],
  },
  {
    nodeId: "GS1.GEO.RESOURCES",
    strong: [
      /\b(?:non-metallic mineral|metallic mineral|iron ore|bauxite|manganese|mica|copper ore|coal reserve|gondwana coal|lignite|petroleum reserve|shale gas|coal bed methane|lithium reserve|rare earth|critical mineral|uranium deposit|monazite|thorium sand)\b/i,
    ],
  },
  {
    nodeId: "GS1.GEO.AGRI_GEO",
    strong: [
      /\b(?:alluvial soil|black cotton soil|regur|laterite soil|red soil|saline soil|soil erosion|contour ploughing|agro-climatic|kharif|rabi|zaid|shifting cultivation|jhum|cropping pattern|rainfed)\b/i,
    ],
  },
  {
    nodeId: "GS1.GEO.INDUSTRY",
    strong: [
      /\b(?:light industr|heavy industr|footloose industry|iron and steel|textile industry|cotton textile|jute industry|sugar industry|industrial location|freight corridor|industrial corridor|special economic zone)\b/i,
    ],
  },
  {
    nodeId: "GS1.GEO.HUMAN",
    strong: [
      /\b(?:population density|rate of natural increase|demographic transition|crude birth rate|crude death rate|population growth|sex ratio|urban sprawl|urban heat island|primate city|conurbation|migration corridor|census 2011|negative population growth)\b/i,
    ],
  },

  // --- GS1 SOCIETY ---
  {
    nodeId: "GS1.SOC.POPULATION",
    strong: [
      /\b(?:national population policy|total fertility rate|replacement level|demographic dividend|ageing population|nfhs|dependency ratio|sample registration system)\b/i,
    ],
  },
  {
    nodeId: "GS1.SOC.WOMEN",
    strong: [
      /\b(?:female labour force|self-help group|gender budgeting|pocso|maternity benefit|beti bachao|women(?:'s)? reservation|mahila|gender parity)\b/i,
    ],
  },
  {
    nodeId: "GS1.SOC.POVERTY",
    strong: [
      /\b(?:multidimensional poverty|tendulkar committee|rangarajan committee|poverty line|gini coefficient|lorenz curve|below poverty line|malnutrition|stunting|wasting)\b/i,
    ],
  },

  // --- GS2 POLITY & CONSTITUTION ---
  {
    nodeId: "GS2.POL.PARLIAMENT",
    strong: [
      /\b(?:lok sabha|rajya sabha|money bill|financial bill|article 110|speaker of (?:the )?lok sabha|deputy speaker|anti-defection|tenth schedule|10th schedule|parliamentary privilege|no-confidence motion|adjournment motion|censure motion|cut motion|zero hour|question hour|public accounts committee|estimates committee|joint sitting|article 108|prorogation|dissolution|whip|quorum)\b/i,
    ],
  },
  {
    nodeId: "GS2.POL.FUND_RIGHTS",
    strong: [
      /\b(?:fundamental right|article 14|article 15|article 16|article 17|article 19|article 20|article 21|article 22|article 25|article 32|habeas corpus|mandamus|prohibition|certiorari|quo warranto|writ jurisdiction|right to privacy|puttaswamy|preventive detention|directive principles|dpsp|uniform civil code|article 44|fundamental dut(?:y|ies)|article 51a)\b/i,
    ],
  },
  {
    nodeId: "GS2.POL.JUDICIARY",
    strong: [
      /\b(?:supreme court|high court|collegium|judicial review|judicial activism|public interest litigation|article 124|article 131|article 136|article 142|article 143|article 226|contempt of court|curative petition|tribunal|article 323a|gram nyayalaya|lok adalat|bharatiya sakshya|bharatiya nyaya|bharatiya nagarik|criminal procedure|indian penal code|evidence act)\b/i,
    ],
  },
  {
    nodeId: "GS2.POL.UNION_EXEC",
    strong: [
      /\b(?:president of india|vice-president|prime minister|council of ministers|cabinet committee|governor|article 72|article 74|article 75|article 123|article 163|article 200|article 201|article 213|ordinance-making|pardoning power|pocket veto|suspensive veto|attorney general|advocate general)\b/i,
    ],
  },
  {
    nodeId: "GS2.POL.FEDERALISM",
    strong: [
      /\b(?:schedule vii|seventh schedule|7th schedule|union list|state list|concurrent list|residuary power|inter-state council|article 263|zonal council|article 356|president(?:'s)? rule|sarkaria commission|punchhi commission|gst council|article 279a|cooperative federalism|asymmetric federalism|article 371|fifth schedule|sixth schedule)\b/i,
    ],
  },
  {
    nodeId: "GS2.POL.LOCAL_GOV",
    strong: [
      /\b(?:panchayati raj|73rd amendment|74th amendment|gram sabha|gram panchayat|municipality|municipal corporation|pesa act|eleventh schedule|twelfth schedule|state finance commission|state election commission|balwant rai mehta|ashok mehta)\b/i,
    ],
  },
  {
    nodeId: "GS2.POL.CONST_BODIES",
    strong: [
      /\b(?:election commission of india|comptroller and auditor general|cag|article 148|upsc|union public service commission|finance commission|article 280|national commission for scheduled|article 338|special officer for linguistic)\b/i,
    ],
  },
  {
    nodeId: "GS2.POL.NON_CONST",
    strong: [
      /\b(?:niti aayog|nhrc|national human rights commission|central vigilance commission|cvc|central information commission|lokpal|lokayukta|competition commission|national green tribunal|law commission|sebi|trai)\b/i,
    ],
  },
  {
    nodeId: "GS2.POL.ELECTIONS",
    strong: [
      /\b(?:representation of the people act|model code of conduct|electoral bond|evm|vvpat|delimitation commission|first past the post|proportional representation|nota|disqualification of mp|simultaneous elections|one nation one election)\b/i,
    ],
  },
  {
    nodeId: "GS2.POL.CONSTITUTION",
    strong: [
      /\b(?:constituent assembly|preamble|basic structure|kesavananda bharati|minerva mills|article 368|constitutional amendment|42nd amendment|44th amendment|86th amendment|citizenship act|single citizenship|constitutional morality|borrowed features of (?:the )?constitution)\b/i,
    ],
    support: [/\b(?:constitution of india|constitutional provision|constitutionalism|sovereign socialist secular)\b/i],
  },

  // --- GS2 GOVERNANCE, SOCIAL JUSTICE & IR ---
  {
    nodeId: "GS2.GOV.E_GOV",
    strong: [
      /\b(?:e-governance|digital india|aadhaar|digilocker|umang|unified payments interface|upi|india stack|direct benefit transfer|dbt|jam trinity|digital public infrastructure)\b/i,
    ],
  },
  {
    nodeId: "GS2.GOV.TRANSPARENCY",
    strong: [
      /\b(?:right to information|rti act|citizen(?:'s)? charter|social audit|sevottam|whistleblower|grievance redressal|cpgrams)\b/i,
    ],
  },
  {
    nodeId: "GS2.SOCJ.SCHEMES",
    strong: [
      /\b(?:one nation one ration card|mgnrega|pm-kisan|ayushman bharat|pm-jay|ujjwala yojana|jan dhan|pm awas|swachh bharat|jal jeevan mission|mid-day meal|pm poshan|icds|india post payments bank|dakpay|postmen|financial inclusion scheme|mission amrit sarovar|atal pension|mudra yojana)\b/i,
    ],
  },
  {
    nodeId: "GS2.SOCJ.HEALTH",
    strong: [
      /\b(?:national health mission|national health policy|universal health coverage|maternal mortality|infant mortality|asha worker|anganwadi|tele-manas|mission indradhanush)\b/i,
    ],
  },
  {
    nodeId: "GS2.SOCJ.EDUCATION",
    strong: [
      /\b(?:national education policy|nep 2020|right to education|rte act|sarva shiksha|samagra shiksha|gross enrolment ratio|parakh|nipun bharat|higher education commission)\b/i,
    ],
  },
  {
    nodeId: "GS2.IR.MULTILATERAL",
    strong: [
      /\b(?:united nations|unsc|brics|g20|g7|quad|sco|shanghai cooperation|asean|bimstec|saarc|gulf cooperation council|oecd|wto|imf|world bank|asian development bank|aiib|new development bank|fatf|iaea|interpol|icj|international criminal court|nato|european union|african union|commonwealth)\b/i,
    ],
  },
  {
    nodeId: "GS2.IR.MARITIME",
    strong: [
      /\b(?:unclos|exclusive economic zone|indo-pacific|strait of hormuz|strait of malacca|bab el-mandeb|suez canal|south china sea|chabahar|gwadar|sagar doctrine|maritime security)\b/i,
    ],
  },
  {
    nodeId: "GS2.IR.NEIGHBOURHOOD",
    strong: [
      /\b(?:indus waters treaty|teesta|kalapani|doklam|line of actual control|cpec|neighbourhood first|gujral doctrine|india-bangladesh|india-nepal|india-sri lanka|india-bhutan|india-pakistan|india-china)\b/i,
    ],
  },

  // --- GS3 ECONOMY & AGRICULTURE ---
  {
    nodeId: "GS3.ECO.MONETARY",
    strong: [
      /\b(?:reserve bank of india|rbi|repo rate|reverse repo|marginal standing facility|msf|standing deposit facility|sdf|cash reserve ratio|crr|statutory liquidity ratio|slr|open market operation|monetary policy committee|inflation targeting|cpi|wpi|money multiplier|broad money|m3|narrow money|m1|cbdc|liquidity adjustment facility|sterilization|quantitative easing)\b/i,
    ],
  },
  {
    nodeId: "GS3.ECO.BANKING",
    strong: [
      /\b(?:non-performing asset|npa|basel iii|capital adequacy|priority sector lending|scheduled commercial bank|regional rural bank|small finance bank|payments bank|nbfc|dicgc|insolvency and bankruptcy|ibc|sarfaesi|bad bank|narcl|prompt corrective action|cooperative bank)\b/i,
    ],
  },
  {
    nodeId: "GS3.ECO.FISCAL",
    strong: [
      /\b(?:fiscal deficit|revenue deficit|primary deficit|frbm act|consolidated fund|contingency fund|public account|union budget|capital expenditure|revenue expenditure|disinvestment|monetization of deficit|crowding out|public debt|treasury bill|ways and means advances)\b/i,
    ],
  },
  {
    nodeId: "GS3.ECO.TAXATION",
    strong: [
      /\b(?:goods and services tax|gst|direct tax|indirect tax|progressive tax|regressive tax|laffer curve|corporate tax|capital gains tax|equalization levy|gaar|beps|double taxation|angel tax|windfall tax|cess|surcharge|tax buoyancy|tax-to-gdp)\b/i,
    ],
  },
  {
    nodeId: "GS3.ECO.EXTERNAL",
    strong: [
      /\b(?:balance of payments|current account deficit|capital account|foreign direct investment|fdi|foreign portfolio investment|fpi|fii|forex reserve|special drawing rights|sdr|exchange rate|neer|reer|currency depreciation|devaluation|external commercial borrowing|convertibility|remittance)\b/i,
    ],
  },
  {
    nodeId: "GS3.ECO.CAPITAL_MKT",
    strong: [
      /\b(?:stock exchange|bond yield|sovereign gold bond|masala bond|green bond|participatory note|p-note|mutual fund|venture capital|angel investor|initial public offering|ipo|derivative|futures|options contract|commercial paper|certificate of deposit|debenture|g-sec)\b/i,
    ],
  },
  {
    nodeId: "GS3.ECO.GROWTH",
    strong: [
      /\b(?:gross domestic product|gdp|gnp|net national product|gva|gross value added|purchasing power parity|ppp|phillips curve|kuznets curve|icor|incremental capital output|human development index|inclusive growth|base year|gdp deflator|stagflation|recession|business cycle)\b/i,
    ],
  },
  {
    nodeId: "GS3.ECO.TRADE",
    strong: [
      /\b(?:free trade agreement|fta|rcep|dumping|anti-dumping duty|countervailing duty|most favoured nation|mfn|amber box|green box|blue box|peace clause|tariff|non-tariff barrier|export promotion|rules of origin)\b/i,
    ],
  },
  {
    nodeId: "GS3.ECO.INFRA",
    strong: [
      /\b(?:pm gati shakti|bharatmala|sagarmala|dedicated freight corridor|national infrastructure pipeline|ppp model|bot|ham|viability gap funding|invit|reit|smart cities mission|national logistics policy)\b/i,
    ],
  },
  {
    nodeId: "GS3.AGRI.PDS",
    strong: [
      /\b(?:minimum support price|msp|cacp|food corporation of india|fci|public distribution system|pds|national food security act|buffer stock|fair and remunerative price|frp|e-nam|apmc|shanta kumar committee)\b/i,
    ],
  },
  {
    nodeId: "GS3.AGRI.CROPPING",
    strong: [
      /\b(?:zero budget natural farming|system of rice intensification|direct seeded rice|precision farming|hydroponics|aeroponics|crop diversification|intercropping|mixed cropping|bio-fertilizer|urea|neem-coated|micro-irrigation|drip irrigation|sprinkler|fertigation)\b/i,
    ],
  },

  // --- GS3 ENVIRONMENT & ECOLOGY ---
  {
    nodeId: "GS3.ENV.BIODIVERSITY",
    strong: [
      /\b(?:national park|wildlife sanctuary|biosphere reserve|tiger reserve|project tiger|project elephant|iucn red list|critically endangered|endemic species|invasive alien species|biodiversity hotspot|cites|cbd|nagoya protocol|cartagena protocol|wildlife protection act|schedule i|cheetah|gharial|dugong|great indian bustard|snow leopard|red panda|lion-tailed macaque|nilgiri tahr)\b/i,
    ],
  },
  {
    nodeId: "GS3.ENV.WETLANDS",
    strong: [
      /\b(?:ramsar|montreux record|wetland|mangrove|sundarbans|chilika|keoladeo|loktak|renuka wetland|deepor beel|bhoj wetland|coastal regulation zone|crz|mishti scheme|blue carbon)\b/i,
    ],
  },
  {
    nodeId: "GS3.ENV.CLIMATE",
    strong: [
      /\b(?:unfccc|paris agreement|kyoto protocol|cop2|cop3|greenhouse gas|carbon credit|carbon market|carbon border adjustment|cbam|net zero|panchamrit|ipcc|ozone layer|montreal protocol|kigali amendment|chlorofluorocarbon|hfc|global warming potential|loss and damage|nationally determined contribution|ndc|green climate fund)\b/i,
    ],
  },
  {
    nodeId: "GS3.ENV.POLLUTION",
    strong: [
      /\b(?:air quality index|aqi|pm2\.5|pm10|eutrophication|biological oxygen demand|bod|chemical oxygen demand|microplastic|e-waste|fly ash|biomedical waste|smog|photochemical|acid rain|arsenic|fluoride|mercury|minamata|basel convention|stockholm convention|rotterdam convention|persistent organic pollutant)\b/i,
    ],
  },
  {
    nodeId: "GS3.ENV.ECOLOGY",
    strong: [
      /\b(?:ecosystem|trophic level|food web|ecological pyramid|ecological succession|keystone species|indicator species|ecotone|edge effect|nitrogen cycle|carbon cycle|phosphorus cycle|biome|taiga|tundra|savanna|symbiotic|mycorrhiza|lichen|biogeochemical)\b/i,
    ],
  },
  {
    nodeId: "GS3.ENV.FORESTS",
    strong: [
      /\b(?:forest conservation act|forest rights act|india state of forest report|isfr|campa|compensatory afforestation|eco-sensitive zone|joint forest management|social forestry|tropical evergreen|deciduous forest|shola forest)\b/i,
    ],
  },
  {
    nodeId: "GS3.ENV.ENERGY_TRANS",
    strong: [
      /\b(?:green hydrogen|solar alliance|international solar alliance|photovoltaic|wind energy|geothermal|tidal energy|biofuel|ethanol blending|compressed biogas|battery energy storage|lithium-ion|fuel cell|fame india|national green hydrogen)\b/i,
    ],
  },
  {
    nodeId: "GS3.ENV.GOVERNANCE",
    strong: [
      /\b(?:environmental impact assessment|eia|environment protection act 1986|polluter pays|precautionary principle|national biodiversity authority|genetic engineering appraisal committee|geac|central pollution control board|cpcb)\b/i,
    ],
  },

  // --- GS3 INTERNAL SECURITY & DISASTER ---
  {
    nodeId: "GS3.SEC.CYBER",
    strong: [
      /\b(?:cert-in|ransomware|phishing|malware|zero-day|botnet|ddos|cyber security|budapest convention|critical information infrastructure|ncIIPC)\b/i,
    ],
  },
  {
    nodeId: "GS3.SEC.TERROR",
    strong: [
      /\b(?:uapa|pmla|money laundering|terror financing|nia|national investigation agency|afspa|naxalism|left-wing extremism)\b/i,
    ],
  },
  {
    nodeId: "GS3.DIS.FRAMEWORK",
    strong: [
      /\b(?:ndma|ndrf|disaster management act|sendai framework|cdri|coalition for disaster resilient|heatwave|glacial lake outburst|glof|landslide|tsunami early warning)\b/i,
    ],
  },

  // --- CSAT ---
  {
    nodeId: "CSAT.RC",
    strong: [
      /\b(?:most logical(?:ly)? (?:corollary|inference|assumption)|crucial message conveyed by the passage|based on the above passage|author of the passage|implied by the passage)\b/i,
    ],
  },
  {
    nodeId: "CSAT.QUAN",
    strong: [
      /\b(?:remainder when|divisible by|unit digit|permutations|combinations|compound interest|simple interest|pipes and cisterns|time and work|average speed|ratio and proportion|hcf|lcm|natural numbers|prime numbers)\b/i,
    ],
  },
  {
    nodeId: "CSAT.REAS",
    strong: [
      /\b(?:syllogism|blood relation|seating arrangement|coding-decoding|direction sense|statement i and statement ii|data sufficiency|calendar|mirror image|clock hands)\b/i,
    ],
  },

  // --- PRELIMS STATIC & MAPPING ---
  {
    nodeId: "PRE.STAT.MAPPING_WLD",
    strong: [
      /\b(?:bordering countries|caspian sea|black sea|mediterranean sea|red sea|persian gulf|horn of africa|sahel|levant|balkans|mekong|danube|nile|amazon|andes|alps|ural|golan heights|nagorno-karabakh|donbas|sinai)\b/i,
    ],
  },
  {
    nodeId: "PRE.STAT.REPORTS",
    strong: [
      /\b(?:world economic outlook|global competitiveness|ease of doing business|global hunger index|global gender gap|world press freedom|corruption perceptions index|climate change performance index|living planet report|emissions gap report|world development report)\b/i,
    ],
  },
];

// Validate all rule nodeIds against the canonical 137-node graph
for (const rule of LEAF_RULES) {
  if (!CANONICAL_SYLLABUS_NODE_IDS.has(rule.nodeId)) {
    throw new Error(`Invalid syllabus nodeId in LEAF_RULES: ${rule.nodeId}`);
  }
}

function normalizeQuestionText(q: ReclassifiableQuestion): string {
  const optValues = Array.isArray(q.options)
    ? q.options
    : q.options && typeof q.options === "object"
      ? Object.values(q.options)
      : [];
  const cleanOpts = optValues
    .filter((v): v is string => typeof v === "string" && !/^\s*(?:\(?[a-d]\)?\s*)?option\s*[a-d]\s*$/i.test(v))
    .join(" ");
  return `${q.stem || ""} ${cleanOpts}`.replace(/\s+/g, " ").trim();
}

/**
 * Deterministically classify a single question into one of the 137 canonical syllabus nodes,
 * or route it to `needs_human_key_check` when confidence or margin is insufficient.
 */
export function reclassifyQuestion(q: ReclassifiableQuestion): ReclassificationResult {
  const text = normalizeQuestionText(q);
  const previousNodeId = q.node_id ?? null;

  if (text.length < 15) {
    return {
      questionId: q.id,
      previousNodeId,
      decision: "needs_human_key_check",
      verification_status: "needs_human_key_check",
      nodeId: null,
      candidateNodeId: null,
      confidence: 0,
      score: 0,
      secondBestScore: 0,
      matchedSignals: [],
      reason: "Question stem is too short or corrupted for deterministic classification.",
    };
  }

  const scores = new Map<string, { score: number; signals: string[] }>();

  const addScore = (nodeId: string, weight: number, signal: string) => {
    const entry = scores.get(nodeId) ?? { score: 0, signals: [] };
    entry.score += weight;
    if (!entry.signals.includes(signal)) entry.signals.push(signal);
    scores.set(nodeId, entry);
  };

  // 1. Apply curated high-precision leaf rules
  for (const rule of LEAF_RULES) {
    for (const rx of rule.strong) {
      const m = text.match(rx);
      if (m) addScore(rule.nodeId, 5, `strong:${m[0].toLowerCase()}`);
    }
    if (rule.support) {
      for (const rx of rule.support) {
        const m = text.match(rx);
        if (m) addScore(rule.nodeId, 2, `support:${m[0].toLowerCase()}`);
      }
    }
  }

  // 2. Apply canonical node entity matches from the 137-node ontology (leaf nodes only)
  const lower = text.toLowerCase();
  for (const node of NODES) {
    if (!node.parent) continue; // prefer leaf nodes
    for (const entity of node.entities) {
      const e = entity.trim().toLowerCase();
      if (e.length < 4) continue;
      const escaped = e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`\\b${escaped}\\b`, "i").test(lower)) {
        addScore(node.id, 3, `entity:${e}`);
      }
    }
  }

  // Rank candidates
  const ranked = Array.from(scores.entries()).sort((a, b) => {
    if (b[1].score !== a[1].score) return b[1].score - a[1].score;
    return a[0].localeCompare(b[0]);
  });

  if (ranked.length === 0) {
    return {
      questionId: q.id,
      previousNodeId,
      decision: "needs_human_key_check",
      verification_status: "needs_human_key_check",
      nodeId: null,
      candidateNodeId: null,
      confidence: 0,
      score: 0,
      secondBestScore: 0,
      matchedSignals: [],
      reason: "No deterministic syllabus taxonomy signals matched.",
    };
  }

  const [bestId, bestData] = ranked[0];
  const secondScore = ranked.length > 1 ? ranked[1][1].score : 0;
  const margin = bestData.score - secondScore;
  const totalTopTwo = bestData.score + secondScore;
  const confidence = totalTopTwo > 0 ? Number((bestData.score / totalTopTwo).toFixed(2)) : 0;

  // Require at least one strong/entity match (score >= 5) and a clear margin over runner-up
  const isHighConfidence = bestData.score >= 5 && (secondScore === 0 || margin >= 3 || confidence >= 0.65);

  if (!isHighConfidence || !CANONICAL_NODE_MAP.has(bestId)) {
    return {
      questionId: q.id,
      previousNodeId,
      decision: "needs_human_key_check",
      verification_status: "needs_human_key_check",
      nodeId: null,
      candidateNodeId: bestId,
      confidence,
      score: bestData.score,
      secondBestScore: secondScore,
      matchedSignals: bestData.signals.slice(0, 6),
      reason:
        bestData.score < 5
          ? `Insufficient signal strength (score=${bestData.score}, threshold=5).`
          : `Ambiguous top candidates (${bestId}=${bestData.score} vs ${ranked[1]?.[0]}=${secondScore}).`,
    };
  }

  return {
    questionId: q.id,
    previousNodeId,
    decision: "reclassified",
    verification_status: "verified",
    nodeId: bestId,
    candidateNodeId: bestId,
    confidence,
    score: bestData.score,
    secondBestScore: secondScore,
    matchedSignals: bestData.signals.slice(0, 6),
    reason: `Deterministic match to ${bestId} (${CANONICAL_NODE_MAP.get(bestId)?.gloss.slice(0, 80)}...)`,
  };
}

export function reclassifyBatch(questions: ReclassifiableQuestion[]): {
  reclassified: ReclassificationResult[];
  staged: StagedPyqResearchItem[];
  summary: {
    totalEvaluated: number;
    reclassifiedCount: number;
    retainedInConstitutionCount: number;
    movedOutOfConstitutionCount: number;
    stagedForHumanCheckCount: number;
    targetDistribution: Record<string, number>;
  };
} {
  const reclassified: ReclassificationResult[] = [];
  const staged: StagedPyqResearchItem[] = [];
  const targetDistribution: Record<string, number> = {};
  let retainedInConstitutionCount = 0;
  let movedOutOfConstitutionCount = 0;

  for (const q of questions) {
    const res = reclassifyQuestion(q);
    if (res.decision === "reclassified" && res.nodeId) {
      reclassified.push(res);
      targetDistribution[res.nodeId] = (targetDistribution[res.nodeId] || 0) + 1;
      if (res.nodeId === "GS2.POL.CONSTITUTION") {
        retainedInConstitutionCount++;
      } else {
        movedOutOfConstitutionCount++;
      }
    } else {
      staged.push({
        id: q.id,
        year: q.year ?? null,
        paper: q.paper ?? null,
        previous_node_id: q.node_id ?? null,
        candidate_node_id: res.candidateNodeId,
        confidence: res.confidence,
        verification_status: "needs_human_key_check",
        reason: res.reason,
        matched_signals: res.matchedSignals,
        stem_preview: (q.stem || "").replace(/\s+/g, " ").trim().slice(0, 180),
      });
    }
  }

  return {
    reclassified,
    staged,
    summary: {
      totalEvaluated: questions.length,
      reclassifiedCount: reclassified.length,
      retainedInConstitutionCount,
      movedOutOfConstitutionCount,
      stagedForHumanCheckCount: staged.length,
      targetDistribution,
    },
  };
}
