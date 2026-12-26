# How the globe and map are navigated

Status: built on 25 December 2026, not committed. The teaching order and the items under "Needs a person" are still open.
Clickable prototype: "Globe navigation redesign" (private design canvas).

A student should be able to explain it in one breath:
**"Pick a topic. It asks you something. Tap anywhere to read about it."**

## What was wrong

Measured on the running page:

- 46 clickable things at first load on desktop, 34 on a phone. The rebuilt page has 37 and 28.
- 12 of 19 map layers already on at the start.
- Five ways of organising the same material on the globe (Globe/Map, topics, layer list, Time menu, Learn menu), six on the flat map (Map tools).
- 83 things the page can do, many reachable from two or three places under different names.

There is no single surplus button. A student has to learn five or six systems before the first lesson.

## Rules

1. **One way of organising.** Seven topics hold all the material. Each item has one home, plus "Also in" links.
2. **A topic or a question sets the whole view**: month, dials, age, sea level and theme layers, through one function. Opening something to read never changes the topic, the month or a dial. Story pins and phenomena that name a season count as questions, so they do set the month.
3. **One control at a time.** Each topic shows its most useful control. The rest is behind "More on ...".
4. **Quiet until asked.** Names appear by distance. Clouds and city lights start off.

A topic tap never touches names, lines, Globe/Map, map shape or an open measurement. With a place open it keeps the place and camera and opens that topic's row. If it cleared something the student had set, "Back to my view" is offered until their next action.

## The screen

| Part | Desktop | Phone |
|---|---|---|
| Search | "Find a place or topic" | Same, shorter placeholder |
| View | Globe / Map | The same two words |
| Daily puzzle | Top right | In empty search, and in the strip on return |
| Map tools | Top right | Top right |
| Strip | Bottom: question, one control, "More on ...", topics. An arrow folds it to the question and topics | Same |
| Zoom | + and − | + and −, hidden while a sheet is open |
| Pill | Only when something unusual is on, with one undo | Same |

The camera must centre its subject in the space **above** the strip, not in the whole window. The prototype showed this: Chennai sat behind the card that was explaining Chennai.

## Topics

| Topic (phone label) | Question | One control | Behind "More on ..." |
|---|---|---|---|
| Land | Why is the land shaped this way? | Age: Now, Ice Age, then 20, 50, 66, 100, 200 million years | Mountain height, plates, volcanoes |
| Climate | Why does it rain here and not there? | Month, with rain bars for a place | Rain-shadow slices, climate since 1950. Ideas under Monsoon and rain, Heat and cold, Storms, Changing climate, Sun and space weather |
| Oceans | How do the oceans move heat around the planet? | La Niña / Normal / El Niño, then "Now look at India" | Indian Ocean Dipole, past years, Sail it yourself |
| Rivers | Where does the water go? | Follow a river, Ganga first | Tributaries, river stories |
| Soil & plants (Soil) | What grows here, and why? | Soil / Plants / Crops | One biome at a time, soil key |
| People & trade (People) | What does each country sell, and who buys it? | Country (India first), Sells to / Buys from | Country atlas, groups such as BRICS, district figures |
| History | Why did history happen here? | Dated stops: 268 BCE, 1025, 1325, 1605, 1858, 1947, Now | Passes, straits and trade towns; borders and treaties |

Every "More on ..." sheet has the same order: Try a question, Read a story, Other controls, Ideas in this topic. A section with nothing in it is not shown. Ideas are listed A to Z until someone who knows the syllabus has put them in a teaching order.

Dashed rings in History show approximate reach and cover India only. Trade lines cover every country with 2024 figures; the strip says so when a country has none. The country atlas covers 12.

## Map tools

Outline map and Measure as plain buttons, then shape of the flat map, names and lines, and "Also show, from other topics". Anything that only works on the flat map switches to it by itself.

## Reading a place

- Tapping a name opens that thing. Bare ground reads the spot. This does not depend on zoom.
- One panel, rows with one open. What was searched for wins; otherwise the current topic's row opens first.
- If the age is not Now, the panel says "This describes the place as it is now".
- The two questions that span half the world (Greenland and India, Delhi to New York) are left off phones, where the answer does not fit beside a sheet.
- On a phone the topics hide, the strip becomes one control line on top of the sheet, and the sheet opens at about half height.

## First visit and return

First: "Most of India gets its heaviest rain around July. When does Chennai?" Any answer moves the month to November, turns the winds and shows the month control. Turning the globe does not dismiss it. This teaches the whole pattern.

Return: "Carry on: ..." with the lesson and scene. The last lesson and scene are saved in the browser.

## Going away

- The "All" topic. Its job is done by "Also show".
- "This Month", which never set the month.
- The second search box.
- The crosshair button. Enter still reads the centre, and the button shows on keyboard focus.
- The "Mountains & sea floor" switch. **This is the one real loss**: nobody will be able to turn that layer off by itself.

The topic list for devices without 3D stays, regrouped under the seven topics.

## Faults in the old page this fixed

- The Chennai pin explains November rain while the globe shows July winds (`handleOpenConcept` in `EarthSystemsGlobe.tsx` never sets a month).
- El Niño stays on after leaving Oceans, with no control on screen to clear it.
- Reset clears only some of what a student can change.
- "Lessons" always opens Farakka, whatever was read last.
- On a phone, Layers, Time and Search are icons without words.

## Build order (steps 1 to 7 are done)

Each step leaves a working page and updates the browser checks with it. Keep test ids, `window.__TARK_GLOBE_DEBUG__`, URL sync and `HISTORY_YEAR_STOPS` at 7.

0. Save the current work as a baseline commit (the owner does this).
1. One view object and one `setView`. The riskiest step; nothing should look different.
2. Quiet defaults, and separate saved settings for names/lines and for topics.
3. The strip and the seven topics.
4. Search with all 784 districts and everyday words.
5. Time menu, layer list and map tools folded in; the pill.
6. Questions, carry on, daily puzzle.
7. Place rows.
8. Teaching order, topic by topic.

## Needs a person, not code

- The teaching order inside each topic.
- Two questions for People & trade, which has none.
- Checking the everyday soil names used in the soil key.

## Honest limit

The number of buttons falls only modestly. The gain is going from five or six systems to one. Whether that is enough has to be tested with a few students who have never opened the globe: ask each to find why Chennai rains in November, and to get back to where they started.
