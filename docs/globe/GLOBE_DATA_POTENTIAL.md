# How data-rich can the globe get?

*23 December 2026. Research and a feasibility test. Steps 1–3 are now built as a trial for Punjab, Odisha and Meghalaya: see [Trial: what was built](#trial-what-was-built). Updated 24 December: districts now cover all India, and jobs, small businesses, listed products, night lights and world trade are in: see [Second batch](#second-batch-24-december).*

## The answer

**Data supply is not the limit. Licences, matching district names, and keeping the screen simple are.**

- One open catalogue of Indian map data alone holds 133 releases, about 190 GB.
- In a test, 58 real numbers per district, across five sources, compressed to about **70 KB**. That is smaller than one of our globe pictures. District outlines are extra and not yet measured.
- The globe today is rich on land, climate, soil and history. It is thin on economy, and has almost nothing below state level.

**Recommendation: build district profiles first.** They fill the biggest gap, no other source on the globe covers them, and the test below shows they work.

## What the globe holds now

| Subject | Today | Gap |
|---|---|---|
| Land, climate, soil, rivers, biomes | Strong | Little |
| History | Who held a place, 3400 BCE to 2024, plus evidence points | Moderate |
| Economy | World Bank figures and goods trade for about 195 countries; district jobs and small businesses | Energy, prices |
| Politics | Constitution and treaty notes | Elections, institutions over time |
| Geopolitics | Straits, blocs, a few lessons | Trade dependence, conflict, sea zones |
| Districts | 784, with health, jobs, work, crops, groundwater | Schools, poverty, trends over time |

## What we can plug in

✅ = I read the licence on the publisher's own page. 🟡 = stated by a catalogue or mirror; check before shipping. ⛔ = do not use in a paid product without a separate licence.

### Districts

| Data | Covers | Licence |
|---|---|---|
| District outlines with official LGD codes | about 783–792 districts | 🟡 CC0 or CC BY, varies by copy |
| Health and nutrition (NFHS-5, 2019–21) | 707 districts | 🟡 CC BY |
| Health and nutrition (NFHS-6, 2023–24) | 715 districts, released Aug 2026 | 🟡 **Waiting on you:** the download form asks for a name, mobile number and email |
| Jobs: participation, unemployment, NEET (PLFS) | 734 of our districts, 230 of them sharing one figure with others | ✅ In. Survey reports are open and free under MoSPI’s May 2026 guidelines, which do not mention commercial reuse of reports |
| Small unincorporated businesses (ASUSE 2025) | 728 of our districts; no figures for Delhi | ✅ In. Same terms as PLFS |
| Groundwater stress (CGWB 2025) | 709 districts | 🟡 CC BY |
| Crops, area and yield | 1997–98 to 2022–23. Use the season table: the totals table leaves out rice and wheat for Punjab | 🟡 ODC-By |
| MGNREGA work and wages | 739 districts, 2025–26 | 🟡 GODL |
| Schools, pupils per teacher | 603 districts in 30 states matched; school year not stated | ⛔ Not used: year unverified |
| One District One Product | 761 districts | 🟡 In. Publisher terms not found |
| Night lights | 346 districts unchanged since 2011, 2018 against 2025 | ✅ In. CC BY 4.0 for the satellite product |
| Multidimensional poverty (NITI) | 707 districts, in a PDF | ⛔ Not used yet: NITI Aayog asks for permission by email first |
| SHRUG | Villages up | ⛔ Non-commercial |

**Two things to plan around**
- **Census 2027** counts people in February 2027. Until results come out, district population and caste figures rest on 2011. Every such number must show its year.
- **District GDP** has a uniform national method only since June 2026. Do not rank districts across states on older state-made figures.

### World economy and trade

| Data | Use | Licence |
|---|---|---|
| BACI (CEPII) | In: top partners and goods for each country, 2024 | ✅ Etalab 2.0, any use with credit |
| World Bank | In for every country, with inequality and poverty | ✅ CC BY 4.0 |
| WRI power plants | Seven Indian stations only, checked by hand. The database is from 2021 and unreliable: it lists 3.6 GW of wind for India, a tenth of the real figure, and puts some stations in the wrong place | ✅ CC BY 4.0 |
| IMF PortWatch | Ships through 28 chokepoints, daily | ⛔ Reported to need IMF permission for commercial reuse |

### Politics and geopolitics

| Data | Use | Licence |
|---|---|---|
| V-Dem v16 | Democracy measures since 1789 | ✅ CC BY-SA: derived data must be shared alike |
| UCDP v26.1 | Conflict events with places and dates | ✅ CC BY. Replaces ACLED, which we excluded |
| Marine Regions | Sea zones (EEZs) | ✅ CC BY |
| 2024 Lok Sabha results | Seat results | 🟡 Varies by file |
| TCPD / Lok Dhaba | Elections since 1962 | ⛔ until TCPD confirms; one of its files is non-commercial |
| UN votes, sanctions, arms transfers | Alignment between states | Not checked |

## What I tested

I downloaded real district files and tried to join them to one list of 783 LGD districts.

| Source | Result |
|---|---|
| MGNREGA, One District One Product | Carry official codes. Every one matched. |
| NFHS-5 (707) | 606 exact name matches, 43 close, **58 failed** |
| Groundwater (709) | 606 exact, 64 close, **39 failed** |
| Census 2011 migration (640) | 528 exact, 41 close, **71 failed** |

Many failures are renamings (Gurgaon/Gurugram, Belgaum/Belagavi, Mewat/Nuh). Others are districts that were split, where old numbers do not describe the new area. **A hand-checked name and split table comes first.** Close matches are guesses until someone checks them.

NFHS-5 also flags 251 values as based on small samples. We should show that flag, not hide it.

### Exploring it already produces good questions

These use exact name matches only, and are leads, not causes.

- **A pattern:** districts where more women are literate have less child stunting (605 districts, correlation −0.53).
- **The exception that teaches:** West Khasi Hills, Meghalaya has 87% female literacy and 59% stunting, the furthest above the line of all 706 districts with both figures. *Why?* is a Mains-grade question. These figures are for the district before Eastern West Khasi Hills was cut from it in November 2021.
- **Look-alikes across state lines:** on eight measures, Kalahandi (Odisha) is closest to Vikarabad and Nirmal (Telangana) and Mandla (Madhya Pradesh). An earlier version of this list used the unverified schools table and has been replaced.

## How students would explore it

More data must not mean more panels. Each idea fits a place we already have.

1. **District profile** *(Place Reader)*. Tap a district and see five lines: people, work, land and water, health, government. Each shows its year and how it compares with the state. Tap a line to go deeper.
2. **"Places like this"** *(Place Reader)*. Its closest look-alikes in other states, and where they differ.
3. **Guess, then see** *(Lesson)*. "Shade the districts where groundwater is over-drawn." Then reveal. The student meets their own wrong picture of India.
4. **Find the exception** *(daily puzzle)*. Show a pattern, ask which district breaks it, then ask why.
5. **One question, two maps** *(lens)*. "Does poverty follow rainfall?" Slide between two maps. Two only, never a layer stack.
6. **Follow the thing** *(Lesson)*. Trace oil, fertiliser or chips from source to India through the straits, then close one.
7. **Same place, through time** *(time ladder)*. Night lights 1992–2025, crops since 1997, democracy since 1789.

The strongest idea joins what others keep apart: **Sangrur's soil → rice → free power → falling water table → farm politics**, with a district number wherever one exists and a cited source for the rest.

## Rules

- Every number shows source, year and level (district, state or country). Never pass a state figure off as a district one.
- No overall district score or "best and worst" list. It would hide what the measures mean.
- India's outer boundary must follow the Survey of India's, as the 2021 geospatial guidelines require. Check any imported outline against it.
- Elections: results and turnout only, no commentary.
- Caste and religion: only published official figures, with their year, and with your sign-off.
- For shipping, take numbers from the original publisher. I used a third-party catalogue for the test only.

## Build order

| Step | What | Why here |
|---|---|---|
| 1 | District outlines, codes, checked name and split table | Everything else depends on it |
| 2 | Profile from health, groundwater, crops, MGNREGA | All tested or listed as open |
| 3 | "Places like this" and Find the exception | Cheap once step 2 exists |
| 4 | ~~PLFS jobs, ASUSE businesses~~ done; NFHS-6 waits for the download | New in 2026 |
| 5 | ~~BACI trade~~ done, then "Follow the thing" | Best geopolitics lesson material |
| 6 | V-Dem, UCDP, sea zones | Clear licences |
| 7 | Census 2027 | When published |

**Start small:** steps 1–3 for Punjab, Odisha and Meghalaya, then all of India if it teaches well.

## Trial: what was built

65 districts, 181 KB, built by `scripts/globe/build_district_profiles.py`.

- **Place Reader:** the district in five lines, each with its year, plus the middle district of its state. Look-alikes and sources fold underneath.
- **Where on Earth?:** "Find the exception", three puzzles that take turns by day.

**Checked**
- 504 health values for the trial states match the original fact-sheet PDFs. So do seven health measures for all 100 look-alike districts.
- Punjab's groundwater blocks add up to 153, with 111 over-drawn, as in our earlier audit.
- Every name is an exact match or on a hand-checked list. The build stops on anything else.
- Outlines agree with the globe's own state shapes to within about 3–6% of area.

**Left out or limited**
- Schools, because the year is not stated.
- Malerkotla and Eastern West Khasi Hills have no health figures. They were created after the survey, and the panel says so. They and their parent districts get no look-alikes.
- Look-alikes search 444 of about 780 districts: those with a safe name match and no redrawn border.
- The Fifth Schedule order names the districts of 1977. Matching them to today's is our reading.

**Before launch:** confirm terms with the original publishers for NFHS-5, groundwater, crops, MGNREGA and outlines. The catalogue's stated licences are not enough. Check the outlines against the Survey of India's boundary.

## Second batch, 24 December

Built by `scripts/globe/build_district_profiles.py` and `scripts/globe/build_country_economy.py`.

- **District reading:** a Jobs line, and a "How people earn" fold with small businesses, the listed product and night lights.
- **Any country, under "Go deeper here":** what it sells and buys, its main partners, and eight World Bank numbers.
- **Country atlas, Trade:** partners and shares now come from BACI, replacing our own draft lists. India also gets a power station card.

**Choices worth knowing**
- PLFS gives small districts one figure between several. Each says which others it is shared with, and shared figures stay out of the state's middle.
- Values the surveys mark as weak are left out: a standard error of 40% or more for jobs, above 30% for businesses.
- Rajasthan undid nine districts in December 2024. Both surveys used the old map, so 12 Rajasthan districts have no jobs or business figures.
- Night lights are one ratio beside India's, not a yearly line: the series jumps in 2017 and changes version in 2022.

**Checked:** figures for Visakhapatnam, Guntur, Gaya, Kangra and Prayagraj match the printed reports. World Bank values match our earlier 36-country file. World exports and imports balance.

## Your decisions

1. Districts first, as recommended, or world trade and geopolitics first?
2. Will the globe be behind a paywall? If it stays free, some ⛔ sources may open up, but only after reading their terms.
3. Should we ask TCPD (elections) and the IMF (ship transits) for permission?

## Sources

- [PLFS district press note, NSO, 18 Sep 2026](https://www.mospi.gov.in/uploads/latestReleases/latest_release_1789723473975_48f4df72-a0d8-462a-bda5-7bdf84bb1704_PLFS_district_PressNote_1709.2026.pdf)
- [ASUSE district press note, Sep 2026](https://www.mospi.gov.in/uploads/latestReleases/latest_release_1789035138998_a5c9e7a1-007e-43d5-97a7-efa59a676e81_Press_Note_District_Report_ASUSE_English.pdf) (read through search summaries, not in full)
- [NFHS-6 release details](https://www.nfhsiips.in/nfhsuser/release-details.php)
- [Census 2027, PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2255461&reg=48&lang=2)
- [District GDP guideline, MoSPI](https://www.mospi.gov.in/uploads/NssReports/Guideline%20for%20compilation%20of%20DDP%20estimates.pdf) (read through search summaries)
- [India Geodata catalogue](https://yashveeeeeeer.github.io/india-geodata/) and [Bharatlas districts](https://bharatlas.com/view/lgd_districts)
- [SHRUG licence](https://www.devdatalab.org/shrug)
- [BACI](https://www.cepii.fr/DATA_DOWNLOAD/baci/doc/baci_webpage.html), [V-Dem](https://www.v-dem.net/data/the-v-dem-dataset/), [UCDP](https://ucdp.uu.se/downloads/), [Marine Regions](https://www.marineregions.org/disclaimer.php)
- [PortWatch terms, as described by a DataHub mirror](https://datahub.io/core/shipping-chokepoints)
- [Lok Dhaba](https://lokdhaba.ashoka.edu.in)
- [NITI poverty index 2023](https://www.niti.gov.in/sites/default/files/2023-08/India-National-Multidimentional-Poverty-Index-2023.pdf)
- [Survey of India geospatial guidelines](https://onlinemaps.surveyofindia.gov.in/GeospatialGuidelines.aspx)
