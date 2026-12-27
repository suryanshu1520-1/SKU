-- supabase/migrations/20261101000000_reclassify_and_recompute_pyq_node_analytics.sql
--
-- Track B: Reclassify GS2.POL.CONSTITUTION fallback rows into canonical 137 syllabus_nodes
-- and recompute pyq_node_analytics directly from classified pyq_prelims and pyq_mains rows.
--
-- Key fixes:
-- 1. Moves unambiguous non-Polity Biology, Physics, Chemistry, Geography, History, Culture,
--    Economy, Environment, Science & Tech, and specific Polity sub-node rows out of the
--    GS2.POL.CONSTITUTION fallback bucket.
-- 2. Recomputes total_prelims_count, total_mains_count, total_marks_allocated, last_tested_year,
--    recurrence_interval_avg, is_drought_topic, volcano_index, and volcano_status across all 137 nodes.
-- 3. Computes dominant_operator and operator_distribution strictly from tagged (non-null)
--    pyq_prelims.primary_operator rows, setting dominant_operator = NULL and
--    operator_distribution = '{}'::jsonb when a node has zero tagged rows (eliminating the
--    99.3% PSY_01_INST_SWAP default).

-- ---------------------------------------------------------------------------
-- 1. Deterministic SQL reclassification pass on GS2.POL.CONSTITUTION fallback
-- ---------------------------------------------------------------------------
UPDATE public.pyq_prelims
SET node_id = CASE
    -- General Science (Prelims)
    WHEN stem ~* '\m(golgi apparatus|mitochondri(a|on)|ribosome|telomerase|cellular respiration|atp|photosynthesis|chlorophyll|xylem|phloem|meiosis|mitosis|endoplasmic reticulum|lysosome|enzyme)\M'
        THEN 'PRE.SCI.BIO'
    WHEN stem ~* '\m(tuberculosis|malaria|dengue|chikungunya|hepatitis|influenza|vaccine|immunization|polio|measles|kala-azar|leprosy|vitamin deficiency|scurvy|rickets|beriberi|pathogen)\M'
        THEN 'PRE.SCI.DISEASE'
    WHEN stem ~* '\m(angular velocity|rigid body|ohm.?s law|electromagnetic induction|total internal reflection|diffraction|doppler effect|thermodynamics|kinetic energy|potential energy|optical fibre|focal length)\M'
        THEN 'PRE.SCI.PHYS'
    WHEN stem ~* '\m(periodic table|atomic number|isotope|allotrope|covalent bond|ionic bond|ph scale|electrolysis|polymerization|vulcanization|hydrocarbon|saponification|noble gas|halogen)\M'
        THEN 'PRE.SCI.CHEM'

    -- Science & Tech (GS3)
    WHEN stem ~* '\m(isro|pslv|gslv|lvm3|chandrayaan|gaganyaan|aditya-l1|mangalyaan|navic|irnss|geostationary|sun-synchronous|lagrange point|exoplanet|black hole|cryogenic engine)\M'
        THEN 'GS3.SCI.SPACE'
    WHEN stem ~* '\m(crispr|cas9|gene editing|genetically modified|gm crop|bt cotton|stem cell|mrna vaccine|recombinant dna|genome sequencing|bioremediation|mitochondrial replacement)\M'
        THEN 'GS3.SCI.BIOTECH'
    WHEN stem ~* '\m(quantum computing|qubit|artificial intelligence|blockchain|cryptocurrency|internet of things|cloud computing|supercomputer|semiconductor mission)\M'
        THEN 'GS3.SCI.IT_COMP'
    WHEN stem ~* '\m(nuclear reactor|fast breeder|thorium|uranium-235|heavy water|nuclear fusion|tokamak|nuclear fission)\M'
        THEN 'GS3.SCI.NUCLEAR'

    -- History & Culture (GS1)
    WHEN stem ~* '\m(indus valley|harappa|mohenjo-daro|dholavira|lothal|rigveda|vedic period|mahajanapada|maurya|ashoka|arthashastra|kautilya|gupta empire|harshavardhana|sangam|satavahana|kushana|pallava|chalukya|chola|mattavilasa|araghatta|buddhism|jainism|tirthankara|bodhisattva|ancient ruler|ancient india)\M'
        THEN 'GS1.HIS.ANCIENT'
    WHEN stem ~* '\m(delhi sultanate|alauddin khilji|tughlaq|vijayanagara|krishnadevaraya|bahmani|mughal|babur|akbar|jahangir|shah jahan|aurangzeb|mansabdari|jagirdari|iqta|maratha|shivaji|bhakti movement|sufi|kabir|guru nanak)\M'
        THEN 'GS1.HIS.MEDIEVAL'
    WHEN stem ~* '\m(battle of plassey|battle of buxar|subsidiary alliance|doctrine of lapse|permanent settlement|ryotwari|mahalwari|santhal rebellion|cornwallis|wellesley|dalhousie|east india company)\M'
        THEN 'GS1.HIS.MODERN_EARLY'
    WHEN stem ~* '\m(revolt of 1857|indian national congress|swadeshi movement|partition of bengal|home rule league|lucknow pact|champaran|rowlatt|jallianwala bagh|non-cooperation|khilafat|simon commission|dandi march|civil disobedience|round table conference|poona pact|government of india act 1919|government of india act 1935|cripps mission|quit india|cabinet mission|indian national army|subhas chandra bose)\M'
        THEN 'GS1.HIS.FREEDOM'
    WHEN stem ~* '\m(nagara style|dravida style|vesara style|shikhara|vimana|gopuram|garbhagriha|ajanta|ellora|mahabalipuram|khajuraho|konark|sanchi stupa|gandhara|mathura school|chola bronze)\M'
        THEN 'GS1.CUL.ARCH'
    WHEN stem ~* '\m(hindustani classical|carnatic music|teen taal|bharatanatyam|kathak|kathakali|kuchipudi|odissi|manipuri|mohiniyattam|sattriya|yakshagana|koodiyattam|goncha festival|hornbill festival)\M'
        THEN 'GS1.CUL.PERFORM'
    WHEN stem ~* '\m(mural painting|miniature painting|madhubani|warli|pattachitra|kalamkari|kangra|pahari|kishangarh|tanjore painting)\M'
        THEN 'GS1.CUL.PAINT_CRAFT'

    -- Geography & Society (GS1)
    WHEN stem ~* '\m(plate tectonics|continental drift|glacial landform|hanging valley|moraine|karst topography|seismic wave|rift valley|fold mountain|igneous rock|sedimentary rock|metamorphic rock|volcanism)\M'
        THEN 'GS1.GEO.GEOMORPH'
    WHEN stem ~* '\m(monsoon|indian ocean dipole|el nino|la nina|western disturbance|jet stream|itcz|tropical cyclone|coriolis force|weather element|temperature inversion|koppen)\M'
        THEN 'GS1.GEO.CLIMATE'
    WHEN stem ~* '\m(ocean current|kuroshio|gulf stream|humboldt|salinity|continental shelf|abyssal plain|coral bleaching|spring tide|neap tide|polymetallic nodule)\M'
        THEN 'GS1.GEO.OCEAN'
    WHEN stem ~* '\m(himalaya|shiwalik|karakoram|western ghats|eastern ghats|deccan plateau|vindhya|satpura|aravalli|brahmaputra|godavari|krishna river|kaveri|narmada|mahanadi|indus river|mountain pass)\M'
        THEN 'GS1.GEO.IND_PHYS'
    WHEN stem ~* '\m(non-metallic mineral|metallic mineral|iron ore|bauxite|manganese|mica|coal reserve|gondwana coal|petroleum reserve|shale gas|lithium reserve|rare earth|critical mineral)\M'
        THEN 'GS1.GEO.RESOURCES'
    WHEN stem ~* '\m(alluvial soil|black cotton soil|laterite soil|red soil|soil erosion|agro-climatic|kharif|rabi|shifting cultivation|jhum)\M'
        THEN 'GS1.GEO.AGRI_GEO'
    WHEN stem ~* '\m(light industr|heavy industr|footloose industry|iron and steel|textile industry|cotton textile|jute industry|industrial location)\M'
        THEN 'GS1.GEO.INDUSTRY'
    WHEN stem ~* '\m(population density|rate of natural increase|demographic transition|negative population growth|sex ratio|urban sprawl|urban heat island)\M'
        THEN 'GS1.GEO.HUMAN'
    WHEN stem ~* '\m(national population policy|total fertility rate|demographic dividend|nfhs)\M'
        THEN 'GS1.SOC.POPULATION'

    -- Economy & Environment (GS3)
    WHEN stem ~* '\m(reserve bank of india|rbi|repo rate|reverse repo|marginal standing facility|standing deposit facility|cash reserve ratio|statutory liquidity ratio|open market operation|monetary policy committee|inflation targeting|money multiplier|cbdc)\M'
        THEN 'GS3.ECO.MONETARY'
    WHEN stem ~* '\m(non-performing asset|npa|basel iii|priority sector lending|small finance bank|payments bank|nbfc|dicgc|insolvency and bankruptcy|sarfaesi)\M'
        THEN 'GS3.ECO.BANKING'
    WHEN stem ~* '\m(fiscal deficit|revenue deficit|primary deficit|frbm act|consolidated fund|contingency fund|union budget|capital expenditure|disinvestment|ways and means advances)\M'
        THEN 'GS3.ECO.FISCAL'
    WHEN stem ~* '\m(goods and services tax|gst|direct tax|indirect tax|laffer curve|capital gains tax|equalization levy|double taxation)\M'
        THEN 'GS3.ECO.TAXATION'
    WHEN stem ~* '\m(balance of payments|current account deficit|capital account|foreign direct investment|foreign portfolio investment|forex reserve|special drawing rights|neer|reer|currency depreciation)\M'
        THEN 'GS3.ECO.EXTERNAL'
    WHEN stem ~* '\m(gross domestic product|gdp|gnp|gross value added|purchasing power parity|phillips curve|kuznets curve|human development index|stagflation)\M'
        THEN 'GS3.ECO.GROWTH'
    WHEN stem ~* '\m(minimum support price|msp|food corporation of india|public distribution system|national food security act|buffer stock|e-nam|apmc)\M'
        THEN 'GS3.AGRI.PDS'
    WHEN stem ~* '\m(national park|wildlife sanctuary|biosphere reserve|tiger reserve|project tiger|iucn red list|critically endangered|endemic species|invasive alien|biodiversity hotspot|cites|wildlife protection act)\M'
        THEN 'GS3.ENV.BIODIVERSITY'
    WHEN stem ~* '\m(ramsar|montreux record|wetland|mangrove|sundarbans|chilika|keoladeo|loktak|renuka wetland|coastal regulation zone)\M'
        THEN 'GS3.ENV.WETLANDS'
    WHEN stem ~* '\m(unfccc|paris agreement|kyoto protocol|greenhouse gas|carbon credit|carbon market|net zero|ipcc|ozone layer|montreal protocol|kigali amendment)\M'
        THEN 'GS3.ENV.CLIMATE'
    WHEN stem ~* '\m(air quality index|pm2\.5|eutrophication|biological oxygen demand|microplastic|e-waste|fly ash|acid rain|basel convention|stockholm convention)\M'
        THEN 'GS3.ENV.POLLUTION'
    WHEN stem ~* '\m(green hydrogen|international solar alliance|photovoltaic|ethanol blending|lithium-ion|fuel cell)\M'
        THEN 'GS3.ENV.ENERGY_TRANS'

    -- Specific Polity, Governance & IR Sub-Nodes (GS2)
    WHEN stem ~* '\m(lok sabha|rajya sabha|money bill|financial bill|article 110|speaker of (the )?lok sabha|anti-defection|tenth schedule|parliamentary privilege|no-confidence motion|adjournment motion|public accounts committee|estimates committee|joint sitting)\M'
        THEN 'GS2.POL.PARLIAMENT'
    WHEN stem ~* '\m(fundamental right|article 14|article 19|article 20|article 21|article 25|article 32|habeas corpus|mandamus|certiorari|quo warranto|writ jurisdiction|right to privacy|directive principles|dpsp|uniform civil code|article 44|fundamental dut(y|ies)|article 51a)\M'
        THEN 'GS2.POL.FUND_RIGHTS'
    WHEN stem ~* '\m(supreme court|high court|collegium|judicial review|public interest litigation|article 124|article 142|article 226|contempt of court|lok adalat|bharatiya sakshya|bharatiya nyaya|bharatiya nagarik)\M'
        THEN 'GS2.POL.JUDICIARY'
    WHEN stem ~* '\m(president of india|vice-president|prime minister|council of ministers|governor|article 72|article 74|article 123|article 200|article 213|ordinance-making|pardoning power|attorney general)\M'
        THEN 'GS2.POL.UNION_EXEC'
    WHEN stem ~* '\m(schedule vii|seventh schedule|7th schedule|union list|state list|concurrent list|inter-state council|article 356|sarkaria commission|gst council|fifth schedule|sixth schedule)\M'
        THEN 'GS2.POL.FEDERALISM'
    WHEN stem ~* '\m(panchayati raj|73rd amendment|74th amendment|gram sabha|municipality|pesa act|eleventh schedule|twelfth schedule)\M'
        THEN 'GS2.POL.LOCAL_GOV'
    WHEN stem ~* '\m(election commission of india|comptroller and auditor general|cag|article 148|union public service commission|finance commission|article 280)\M'
        THEN 'GS2.POL.CONST_BODIES'
    WHEN stem ~* '\m(niti aayog|nhrc|central vigilance commission|central information commission|lokpal|competition commission|national green tribunal)\M'
        THEN 'GS2.POL.NON_CONST'
    WHEN stem ~* '\m(representation of the people act|model code of conduct|electoral bond|vvpat|delimitation commission)\M'
        THEN 'GS2.POL.ELECTIONS'
    WHEN stem ~* '\m(one nation one ration card|mgnrega|pm-kisan|ayushman bharat|ujjwala yojana|jan dhan|swachh bharat|jal jeevan mission|postmen|india post payments bank)\M'
        THEN 'GS2.SOCJ.SCHEMES'
    WHEN stem ~* '\m(united nations|unsc|brics|g20|quad|shanghai cooperation|asean|bimstec|saarc|wto|imf|world bank|fatf|iaea|nato|european union)\M'
        THEN 'GS2.IR.MULTILATERAL'
    ELSE node_id
END
WHERE node_id = 'GS2.POL.CONSTITUTION';

-- ---------------------------------------------------------------------------
-- 2. Deterministic RPC to recompute pyq_node_analytics from live PYQ tables
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recompute_pyq_node_analytics()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    -- Ensure all 137 syllabus nodes exist in pyq_node_analytics
    INSERT INTO public.pyq_node_analytics (node_id)
    SELECT id FROM public.syllabus_nodes
    ON CONFLICT (node_id) DO NOTHING;

    WITH prelims_agg AS (
        SELECT
            p.node_id,
            COUNT(*)::INT AS prelims_count,
            MAX(p.year)::INT AS last_prelims_year,
            CASE
                WHEN COUNT(DISTINCT p.year) >= 2 THEN
                    ROUND(((MAX(p.year) - MIN(p.year))::NUMERIC / (COUNT(DISTINCT p.year) - 1)::NUMERIC), 2)::FLOAT
                ELSE NULL
            END AS prelims_interval_avg,
            COUNT(*) FILTER (WHERE p.primary_operator IS NOT NULL)::INT AS tagged_op_count,
            COUNT(*) FILTER (
                WHERE p.primary_operator = 'PSY_02_QUAL_POLARITY'
                  AND p.qualifiers IS NOT NULL
                  AND jsonb_typeof(p.qualifiers) = 'array'
                  AND jsonb_array_length(p.qualifiers) > 0
            )::INT AS qual_trap_count,
            COUNT(*) FILTER (
                WHERE p.qualifiers IS NOT NULL
                  AND jsonb_typeof(p.qualifiers) = 'array'
                  AND jsonb_array_length(p.qualifiers) > 0
            )::INT AS qual_total_count
        FROM public.pyq_prelims p
        GROUP BY p.node_id
    ),
    mains_agg AS (
        SELECT
            m.node_id,
            COUNT(*)::INT AS mains_count,
            COALESCE(SUM(m.marks), 0)::INT AS mains_marks,
            MAX(m.year)::INT AS last_mains_year
        FROM public.pyq_mains m
        GROUP BY m.node_id
    ),
    operator_counts AS (
        SELECT
            p.node_id,
            p.primary_operator,
            COUNT(*)::INT AS op_cnt
        FROM public.pyq_prelims p
        WHERE p.primary_operator IS NOT NULL
        GROUP BY p.node_id, p.primary_operator
    ),
    operator_agg AS (
        SELECT
            oc.node_id,
            (
                SELECT oc2.primary_operator
                FROM operator_counts oc2
                WHERE oc2.node_id = oc.node_id
                ORDER BY oc2.op_cnt DESC, oc2.primary_operator ASC
                LIMIT 1
            ) AS dominant_operator,
            jsonb_object_agg(
                oc.primary_operator::TEXT,
                ROUND((oc.op_cnt::NUMERIC / NULLIF(tot.total_tagged, 0)::NUMERIC), 3)
            ) AS operator_distribution
        FROM operator_counts oc
        JOIN (
            SELECT node_id, SUM(op_cnt)::INT AS total_tagged
            FROM operator_counts
            GROUP BY node_id
        ) tot ON tot.node_id = oc.node_id
        GROUP BY oc.node_id
    ),
    article_counts AS (
        SELECT
            COALESCE(ca.node_id, pc.node_id) AS node_id,
            COUNT(*)::INT AS cnt_2026
        FROM public.current_affairs ca
        LEFT JOIN public.policy_chains pc ON ca.chain_id = pc.chain_id
        WHERE (ca.node_id IS NOT NULL OR pc.node_id IS NOT NULL)
          AND ca.published_at >= '2026-01-01T00:00:00Z'
        GROUP BY COALESCE(ca.node_id, pc.node_id)
    ),
    merged AS (
        SELECT
            sn.id AS node_id,
            COALESCE(pa.prelims_count, 0) AS total_prelims_count,
            COALESCE(ma.mains_count, 0) AS total_mains_count,
            (COALESCE(pa.prelims_count, 0) * 2 + COALESCE(ma.mains_marks, 0))::INT AS total_marks_allocated,
            NULLIF(GREATEST(COALESCE(pa.last_prelims_year, 0), COALESCE(ma.last_mains_year, 0)), 0) AS last_tested_year,
            pa.prelims_interval_avg AS recurrence_interval_avg,
            oa.dominant_operator,
            COALESCE(oa.operator_distribution, '{}'::jsonb) AS operator_distribution,
            CASE
                WHEN COALESCE(pa.qual_total_count, 0) > 0 AND COALESCE(pa.tagged_op_count, 0) > 0
                    THEN ROUND((pa.qual_trap_count::NUMERIC / pa.qual_total_count::NUMERIC), 3)::FLOAT
                ELSE 0.0
            END AS extreme_qualifier_false_rate,
            COALESCE(ac.cnt_2026, 0) AS news_count_2026
        FROM public.syllabus_nodes sn
        LEFT JOIN prelims_agg pa ON pa.node_id = sn.id
        LEFT JOIN mains_agg ma ON ma.node_id = sn.id
        LEFT JOIN operator_agg oa ON oa.node_id = sn.id
        LEFT JOIN article_counts ac ON ac.node_id = sn.id
    )
    UPDATE public.pyq_node_analytics a
    SET
        total_prelims_count = m.total_prelims_count,
        total_mains_count = m.total_mains_count,
        total_marks_allocated = m.total_marks_allocated,
        last_tested_year = m.last_tested_year,
        recurrence_interval_avg = m.recurrence_interval_avg,
        -- Drought only applies to nodes with historical testing records dormant >= 6 years
        is_drought_topic = (m.last_tested_year IS NOT NULL AND (2025 - m.last_tested_year) >= 6),
        dominant_operator = m.dominant_operator,
        operator_distribution = m.operator_distribution,
        extreme_qualifier_false_rate = m.extreme_qualifier_false_rate,
        news_count_2026 = m.news_count_2026,
        volcano_index = CASE
            WHEN m.news_count_2026 = 0 OR m.last_tested_year IS NULL THEN 0.0
            ELSE ROUND(
                (
                    (
                        (2026.0 - m.last_tested_year::FLOAT)
                        / GREATEST(1.0, COALESCE(m.recurrence_interval_avg, 2.5)::FLOAT)
                    ) * LN(1.0 + 2.0 * m.news_count_2026::FLOAT)
                )::NUMERIC,
                2
            )::FLOAT
        END,
        volcano_status = CASE
            WHEN m.news_count_2026 = 0 OR m.last_tested_year IS NULL THEN 'STABLE'
            WHEN (
                (2026.0 - m.last_tested_year::FLOAT)
                / GREATEST(1.0, COALESCE(m.recurrence_interval_avg, 2.5)::FLOAT)
            ) * LN(1.0 + 2.0 * m.news_count_2026::FLOAT) > 8.0 THEN 'ERUPTING'
            WHEN (
                (2026.0 - m.last_tested_year::FLOAT)
                / GREATEST(1.0, COALESCE(m.recurrence_interval_avg, 2.5)::FLOAT)
            ) * LN(1.0 + 2.0 * m.news_count_2026::FLOAT) > 4.0 THEN 'HEATING'
            ELSE 'STABLE'
        END
    FROM merged m
    WHERE a.node_id = m.node_id;
END;
$$;

-- Execute recomputation immediately during migration
SELECT public.recompute_pyq_node_analytics();
